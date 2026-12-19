export const SPECIALTIES = [
  'General Physician',
  'Orthopaedic',
  'Ophthalmologist',
  'Cardiologist',
  'Dermatologist',
  'ENT',
  'Gynaecologist',
  'Paediatrician',
  'Dentist',
] as const;

export type Specialty = (typeof SPECIALTIES)[number];

export type SupportedAudioMimeType =
  | 'audio/wav'
  | 'audio/wave'
  | 'audio/x-wav'
  | 'audio/mp4'
  | 'audio/m4a'
  | 'audio/x-m4a'
  | 'audio/aac'
  | 'audio/webm'
  | 'audio/ogg';

export type ProviderName = 'sarvam' | 'mock';

export interface SttAudioInput {
  buffer: Buffer;
  filename: string;
  mimeType: string;
  language?: string;
}

export interface SttResult {
  transcript: string;
  language: string;
  confidence: number;
}

export interface TtsRequestInput {
  text: string;
  language?: string;
  pace?: number;
  speaker?: string;
  sampleRate?: number;
}

export interface TtsResult {
  audioBase64: string;
  mimeType: string;
  language: string;
  pace: number;
  requestId?: string;
}

export interface LlmSymptomMapping {
  specialty: Specialty;
  extractedLocation: string | null;
  confidence: number;
}

export interface AnalysisResult {
  originalText: string;
  isEmergency: boolean;
  emergencyNumber: '108' | null;
  emergencyMessageMr: string | null;
  specialty: Specialty;
  specialtyMr: string;
  extractedLocation: string | null;
  confidence: number;
}

export interface EmergencyCheckResult {
  isEmergency: boolean;
  emergencyNumber: '108' | null;
  emergencyMessageMr: string | null;
  matchedKeywords: string[];
  suggestedSpecialty: Specialty | null;
}

/**
 * Provider adapter interface for Speech-to-Text.
 * Swap Sarvam for Bhashini or another provider by implementing this interface.
 */
export interface VoiceSttProvider {
  readonly name: string;
  transcribe(input: SttAudioInput): Promise<SttResult>;
}

/**
 * Provider adapter interface for Text-to-Speech.
 * Swap Sarvam for Bhashini or another provider by implementing this interface.
 */
export interface VoiceTtsProvider {
  readonly name: string;
  synthesize(input: TtsRequestInput): Promise<TtsResult>;
}

/**
 * Provider adapter interface for non-diagnostic symptom-to-specialty mapping.
 * Must NEVER return diagnoses or medicine suggestions.
 */
export interface SymptomAnalysisProvider {
  readonly name: string;
  mapSymptomToSpecialty(text: string, language?: string): Promise<LlmSymptomMapping>;
}

export interface VoiceModuleDependencies {
  sttProvider: VoiceSttProvider;
  ttsProvider: VoiceTtsProvider;
  analysisProvider: SymptomAnalysisProvider;
  defaultLanguage: string;
  defaultTtsPace: number;
}

export class VoiceProviderError extends Error {
  public readonly statusCode: number;
  public readonly provider: string;
  public readonly cause?: unknown;

  constructor(message: string, provider: string, statusCode = 502, cause?: unknown) {
    super(message);
    this.name = 'VoiceProviderError';
    this.provider = provider;
    this.statusCode = statusCode;
    this.cause = cause;
  }
}
