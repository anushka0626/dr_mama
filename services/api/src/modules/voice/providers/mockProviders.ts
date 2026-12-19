import { DEFAULT_LANGUAGE, DEFAULT_TTS_PACE } from '../constants.js';
import { clampPace } from '../config.js';
import { mapSymptomByKeywords } from '../specialtyFallback.js';
import type {
  LlmSymptomMapping,
  SttAudioInput,
  SttResult,
  SymptomAnalysisProvider,
  TtsRequestInput,
  TtsResult,
  VoiceSttProvider,
  VoiceTtsProvider,
} from '../types.js';

/**
 * Generates a minimal valid mono 16-bit PCM WAV buffer of silence
 * so mobile audio players (expo-av) and tests receive a decodable audio payload in mock mode.
 */
export function generateSilentWavBase64(durationMs = 250, sampleRate = 8000): string {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const numSamples = Math.max(1, Math.floor((sampleRate * durationMs) / 1000));
  const dataSize = numSamples * blockAlign;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // PCM chunk size
  buffer.writeUInt16LE(1, 20); // PCM format
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(byteRate, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(bitsPerSample, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  return buffer.toString('base64');
}

export class MockSttProvider implements VoiceSttProvider {
  public readonly name = 'mock-stt';

  async transcribe(input: SttAudioInput): Promise<SttResult> {
    const language = input.language || DEFAULT_LANGUAGE;
    const lowerName = input.filename.toLowerCase();

    let transcript = 'माझ्या गुडघ्यात खूप दुखत आहे, पुण्यात डॉक्टर सांगा.';
    if (lowerName.includes('emergency') || lowerName.includes('chest')) {
      transcript = 'छातीत खूप दुखत आहे आणि श्वास घ्यायला त्रास होतोय.';
    } else if (lowerName.includes('eye')) {
      transcript = 'डोळ्यांत जळजळ होते आणि धूसर दिसते.';
    } else if (lowerName.includes('minglish') || lowerName.includes('fever')) {
      transcript = 'मला 2 दिवसांपासून fever आणि cough आहे.';
    }

    return {
      transcript,
      language,
      confidence: 0.9,
    };
  }
}

export class MockTtsProvider implements VoiceTtsProvider {
  public readonly name = 'mock-tts';

  async synthesize(input: TtsRequestInput): Promise<TtsResult> {
    const language = input.language || DEFAULT_LANGUAGE;
    const pace = clampPace(input.pace, DEFAULT_TTS_PACE);
    const sampleRate = input.sampleRate ?? 8000;

    return {
      audioBase64: generateSilentWavBase64(250, sampleRate),
      mimeType: 'audio/wav',
      language,
      pace,
      requestId: `mock_tts_${Date.now()}`,
    };
  }
}

export class MockAnalysisProvider implements SymptomAnalysisProvider {
  public readonly name = 'mock-analysis';

  async mapSymptomToSpecialty(text: string): Promise<LlmSymptomMapping> {
    return mapSymptomByKeywords(text);
  }
}
