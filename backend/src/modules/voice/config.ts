import { DEFAULT_LANGUAGE, DEFAULT_TTS_PACE, MAX_TTS_PACE, MIN_TTS_PACE } from './constants.js';
import type { ProviderName } from './types.js';

export type SarvamSttMode = 'transcribe' | 'translate' | 'verbatim' | 'translit' | 'codemix';

export interface VoiceModuleConfig {
  mockMode: boolean;
  sttProvider: ProviderName;
  ttsProvider: ProviderName;
  llmProvider: ProviderName;
  defaultLanguage: string;
  defaultTtsPace: number;
  providerTimeoutMs: number;
  sarvam: {
    apiKey: string;
    baseUrl: string;
    sttModel: string;
    sttMode: SarvamSttMode;
    ttsModel: string;
    ttsSpeaker: string;
    ttsSampleRate: number;
    llmModel: string;
  };
}

function parseBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value.trim() === '') return fallback;
  return ['true', '1', 'yes', 'on'].includes(value.trim().toLowerCase());
}

function parseNumber(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function parseProvider(value: string | undefined): ProviderName {
  if (value?.trim().toLowerCase() === 'mock') return 'mock';
  return 'sarvam';
}

function parseSttMode(value: string | undefined): SarvamSttMode {
  const allowed: SarvamSttMode[] = ['transcribe', 'translate', 'verbatim', 'translit', 'codemix'];
  const normalized = value?.trim().toLowerCase() as SarvamSttMode | undefined;
  return normalized && allowed.includes(normalized) ? normalized : 'codemix';
}

export function clampPace(pace: number | undefined, fallback = DEFAULT_TTS_PACE): number {
  const value = typeof pace === 'number' && Number.isFinite(pace) ? pace : fallback;
  return Math.min(MAX_TTS_PACE, Math.max(MIN_TTS_PACE, value));
}

export function loadVoiceConfig(env: NodeJS.ProcessEnv = process.env): VoiceModuleConfig {
  const apiKey = (env.SARVAM_API_KEY ?? '').trim();
  const explicitMockMode = parseBoolean(env.VOICE_MOCK_MODE, false);
  const mockMode = explicitMockMode || apiKey.length === 0;

  return {
    mockMode,
    sttProvider: mockMode ? 'mock' : parseProvider(env.VOICE_STT_PROVIDER),
    ttsProvider: mockMode ? 'mock' : parseProvider(env.VOICE_TTS_PROVIDER),
    llmProvider: mockMode ? 'mock' : parseProvider(env.VOICE_LLM_PROVIDER),
    defaultLanguage: (env.VOICE_DEFAULT_LANGUAGE ?? DEFAULT_LANGUAGE).trim() || DEFAULT_LANGUAGE,
    defaultTtsPace: clampPace(parseNumber(env.VOICE_DEFAULT_TTS_PACE, DEFAULT_TTS_PACE)),
    providerTimeoutMs: Math.max(1000, parseNumber(env.VOICE_PROVIDER_TIMEOUT_MS, 15000)),
    sarvam: {
      apiKey,
      baseUrl: (env.SARVAM_API_BASE_URL ?? 'https://api.sarvam.ai').trim().replace(/\/+$/, ''),
      sttModel: (env.SARVAM_STT_MODEL ?? 'saaras:v4').trim(),
      sttMode: parseSttMode(env.SARVAM_STT_MODE),
      ttsModel: (env.SARVAM_TTS_MODEL ?? 'bulbul:v3').trim(),
      ttsSpeaker: (env.SARVAM_TTS_SPEAKER ?? 'shubh').trim(),
      ttsSampleRate: parseNumber(env.SARVAM_TTS_SAMPLE_RATE, 22050),
      llmModel: (env.SARVAM_LLM_MODEL ?? 'sarvam-105b').trim(),
    },
  };
}
