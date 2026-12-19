import express from 'express';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadVoiceConfig } from '../config.js';
import { createVoiceRouter } from '../router.js';
import type { SymptomAnalysisProvider } from '../types.js';

function createTestApp(customDeps?: Parameters<typeof createVoiceRouter>[0]) {
  const app = express();
  app.use('/api/voice', createVoiceRouter(customDeps));
  return app;
}

describe('Voice & AI Express router (/api/voice)', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    delete process.env.SARVAM_API_KEY;
    process.env.VOICE_MOCK_MODE = 'true';
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it('automatically enables mock mode when API keys are absent even if VOICE_MOCK_MODE=false', () => {
    const config = loadVoiceConfig({ VOICE_MOCK_MODE: 'false', SARVAM_API_KEY: '' });
    expect(config.mockMode).toBe(true);
    expect(config.sttProvider).toBe('mock');
    expect(config.ttsProvider).toBe('mock');
    expect(config.llmProvider).toBe('mock');
  });

  it('GET /api/voice/health reports mock providers when API key is missing', async () => {
    const app = createTestApp();
    const res = await request(app).get('/api/voice/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.providers).toEqual({
      stt: 'mock-stt',
      tts: 'mock-tts',
      analysis: 'mock-analysis',
    });
    expect(res.body.defaultTtsPace).toBe(0.9);
  });

  it('POST /api/voice/stt accepts multipart wav/m4a/webm audio and returns transcript', async () => {
    const app = createTestApp();
    const fakeAudio = Buffer.from('RIFF0000WAVEfmt ');

    const res = await request(app)
      .post('/api/voice/stt')
      .field('language', 'mr-IN')
      .attach('audio', fakeAudio, { filename: 'sample.wav', contentType: 'audio/wav' });

    expect(res.status).toBe(200);
    expect(typeof res.body.transcript).toBe('string');
    expect(res.body.transcript.length).toBeGreaterThan(0);
    expect(res.body.language).toBe('mr-IN');
    expect(typeof res.body.confidence).toBe('number');
  });

  it('POST /api/voice/stt also accepts "file" field name and m4a format', async () => {
    const app = createTestApp();
    const fakeAudio = Buffer.from('ftypM4A ');

    const res = await request(app)
      .post('/api/voice/stt')
      .attach('file', fakeAudio, { filename: 'minglish_fever.m4a', contentType: 'audio/m4a' });

    expect(res.status).toBe(200);
    expect(res.body.transcript).toContain('fever');
  });

  it('POST /api/voice/stt rejects missing file and unsupported formats', async () => {
    const app = createTestApp();

    const missing = await request(app).post('/api/voice/stt');
    expect(missing.status).toBe(400);

    const unsupported = await request(app)
      .post('/api/voice/stt')
      .attach('audio', Buffer.from('hello'), { filename: 'notes.txt', contentType: 'text/plain' });
    expect(unsupported.status).toBe(400);
  });

  it('POST /api/voice/analyze maps Marathi and Minglish symptoms accurately in mock mode', async () => {
    const app = createTestApp();

    const kneeRes = await request(app)
      .post('/api/voice/analyze')
      .send({ text: 'माझ्या गुडघ्यात दुखत आहे पुण्यात', language: 'mr-IN' });

    expect(kneeRes.status).toBe(200);
    expect(kneeRes.body).toMatchObject({
      originalText: 'माझ्या गुडघ्यात दुखत आहे पुण्यात',
      isEmergency: false,
      emergencyNumber: null,
      emergencyMessageMr: null,
      specialty: 'Orthopaedic',
      extractedLocation: 'Pune',
    });
    expect(kneeRes.body.specialtyMr).toBeTruthy();

    const eyeRes = await request(app)
      .post('/api/voice/analyze')
      .send({ text: 'डोळ्यांत जळजळ होते' });

    expect(eyeRes.status).toBe(200);
    expect(eyeRes.body.specialty).toBe('Ophthalmologist');

    const minglishRes = await request(app)
      .post('/api/voice/analyze')
      .send({ text: 'मला 2 दिवसांपासून fever आणि cough आहे' });

    expect(minglishRes.status).toBe(200);
    expect(minglishRes.body.specialty).toBe('General Physician');
  });

  it('POST /api/voice/analyze detects emergencies deterministically without calling the LLM', async () => {
    const spyProvider: SymptomAnalysisProvider = {
      name: 'spy-llm',
      mapSymptomToSpecialty: vi.fn(async () => ({
        specialty: 'General Physician' as const,
        extractedLocation: null,
        confidence: 0.5,
      })),
    };

    const app = createTestApp({ analysisProvider: spyProvider });

    const res = await request(app)
      .post('/api/voice/analyze')
      .send({ text: 'छातीत खूप दुखत आहे', language: 'mr-IN' });

    expect(res.status).toBe(200);
    expect(res.body.isEmergency).toBe(true);
    expect(res.body.emergencyNumber).toBe('108');
    expect(res.body.emergencyMessageMr).toContain('108');
    expect(res.body.specialty).toBe('Cardiologist');
    expect(spyProvider.mapSymptomToSpecialty).not.toHaveBeenCalled();
  });

  it('POST /api/voice/tts defaults to pace 0.9 and returns valid base64 WAV audio', async () => {
    const app = createTestApp();
    const res = await request(app)
      .post('/api/voice/tts')
      .send({ text: 'तुमच्यासाठी जवळचे डॉक्टर सापडले आहेत.' });

    expect(res.status).toBe(200);
    expect(res.body.pace).toBe(0.9);
    expect(res.body.language).toBe('mr-IN');
    expect(res.body.mimeType).toBe('audio/wav');

    const decoded = Buffer.from(res.body.audioBase64, 'base64');
    expect(decoded.subarray(0, 4).toString('ascii')).toBe('RIFF');
    expect(decoded.subarray(8, 12).toString('ascii')).toBe('WAVE');
  });

  it('POST /api/voice/tts streams binary audio/wav when stream=true', async () => {
    const app = createTestApp();
    const res = await request(app)
      .post('/api/voice/tts?stream=true')
      .send({ text: 'नमस्कार, मी डॉ. मामा आहे.', pace: 0.85 })
      .buffer(true)
      .parse((response, callback) => {
        const chunks: Buffer[] = [];
        response.on('data', (chunk: Buffer) => chunks.push(chunk));
        response.on('end', () => callback(null, Buffer.concat(chunks)));
      });

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('audio/wav');
    expect(res.headers['x-voice-pace']).toBe('0.85');
    expect((res.body as Buffer).subarray(0, 4).toString('ascii')).toBe('RIFF');
  });
});
