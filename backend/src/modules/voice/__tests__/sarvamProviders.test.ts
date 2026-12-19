import { describe, expect, it, vi } from 'vitest';
import { loadVoiceConfig } from '../config.js';
import {
  SarvamAnalysisProvider,
  SarvamSttProvider,
  SarvamTtsProvider,
} from '../providers/sarvamProviders.js';

describe('Sarvam provider adapters', () => {
  const liveConfig = loadVoiceConfig({
    VOICE_MOCK_MODE: 'false',
    SARVAM_API_KEY: 'test-sarvam-key',
    SARVAM_STT_MODEL: 'saaras:v4',
    SARVAM_STT_MODE: 'codemix',
    SARVAM_TTS_MODEL: 'bulbul:v3',
    SARVAM_TTS_SPEAKER: 'shubh',
    SARVAM_LLM_MODEL: 'sarvam-105b',
  });

  it('SarvamSttProvider posts multipart audio with saaras:v4, mr-IN, and keyterms', async () => {
    const mockFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          transcript: 'माझ्या गुडघ्यात दुखत आहे',
          language_code: 'mr-IN',
          language_probability: 0.96,
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    ) as unknown as typeof fetch;

    const provider = new SarvamSttProvider(liveConfig, mockFetch);
    const result = await provider.transcribe({
      buffer: Buffer.from('audio-bytes'),
      filename: 'recording.wav',
      mimeType: 'audio/wav',
      language: 'mr-IN',
    });

    expect(result).toEqual({
      transcript: 'माझ्या गुडघ्यात दुखत आहे',
      language: 'mr-IN',
      confidence: 0.96,
    });

    const [url, init] = (mockFetch as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(url).toBe('https://api.sarvam.ai/speech-to-text');
    expect(init.headers['api-subscription-key']).toBe('test-sarvam-key');
    const body = init.body as FormData;
    expect(body.get('model')).toBe('saaras:v4');
    expect(body.get('mode')).toBe('codemix');
    expect(body.get('language_code')).toBe('mr-IN');
    const parsedKeyterms = JSON.parse(String(body.get('keyterms')));
    expect(Array.isArray(parsedKeyterms)).toBe(true);
    expect(parsedKeyterms.length).toBeLessThanOrEqual(50);
  });

  it('SarvamTtsProvider posts JSON with bulbul:v3 and default pace 0.9', async () => {
    const mockFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          request_id: 'req_123',
          audios: ['UklGRg=='],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    ) as unknown as typeof fetch;

    const provider = new SarvamTtsProvider(liveConfig, mockFetch);
    const result = await provider.synthesize({
      text: 'कृपया विश्रांती घ्या.',
      language: 'mr-IN',
    });

    expect(result).toEqual({
      audioBase64: 'UklGRg==',
      mimeType: 'audio/wav',
      language: 'mr-IN',
      pace: 0.9,
      requestId: 'req_123',
    });

    const [url, init] = (mockFetch as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(url).toBe('https://api.sarvam.ai/text-to-speech');
    expect(init.headers['api-subscription-key']).toBe('test-sarvam-key');
    const payload = JSON.parse(init.body);
    expect(payload).toMatchObject({
      text: 'कृपया विश्रांती घ्या.',
      language_code: 'mr-IN',
      model: 'bulbul:v3',
      speaker: 'shubh',
      pace: 0.9,
    });
  });

  it('SarvamAnalysisProvider falls back to Marathi keyword map on upstream failure or invalid JSON', async () => {
    const failingFetch = vi.fn(async () => new Response('Server error', { status: 500 })) as unknown as typeof fetch;
    const providerOnError = new SarvamAnalysisProvider(liveConfig, failingFetch);
    const fallback1 = await providerOnError.mapSymptomToSpecialty('डोळ्यांत जळजळ होते');
    expect(fallback1.specialty).toBe('Ophthalmologist');

    const badJsonFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          choices: [{ message: { content: 'Take eye drops immediately!' } }],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    ) as unknown as typeof fetch;
    const providerOnBadJson = new SarvamAnalysisProvider(liveConfig, badJsonFetch);
    const fallback2 = await providerOnBadJson.mapSymptomToSpecialty('डोळ्यांत जळजळ होते');
    expect(fallback2.specialty).toBe('Ophthalmologist');
  });
});
