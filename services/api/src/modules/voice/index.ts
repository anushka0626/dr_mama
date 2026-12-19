export { createVoiceRouter, voiceRouter } from './router.js';
export { loadVoiceConfig, clampPace, type VoiceModuleConfig } from './config.js';
export {
  SPECIALTIES,
  VoiceProviderError,
  type AnalysisResult,
  type EmergencyCheckResult,
  type LlmSymptomMapping,
  type Specialty,
  type SttAudioInput,
  type SttResult,
  type SymptomAnalysisProvider,
  type TtsRequestInput,
  type TtsResult,
  type VoiceModuleDependencies,
  type VoiceSttProvider,
  type VoiceTtsProvider,
} from './types.js';
export {
  DEFAULT_EMERGENCY_MESSAGE_MR,
  DEFAULT_LANGUAGE,
  DEFAULT_TTS_PACE,
  EMERGENCY_NUMBER,
  SPECIALTY_LABELS_MR,
} from './constants.js';
export { checkEmergency } from './emergencyChecker.js';
export {
  extractMaharashtraLocation,
  isValidSpecialty,
  mapSymptomByKeywords,
  parseSpecialtyMappingJson,
} from './specialtyFallback.js';
export { createVoiceDependencies } from './providers/factory.js';
export {
  MockAnalysisProvider,
  MockSttProvider,
  MockTtsProvider,
} from './providers/mockProviders.js';
export {
  SarvamAnalysisProvider,
  SarvamSttProvider,
  SarvamTtsProvider,
} from './providers/sarvamProviders.js';
