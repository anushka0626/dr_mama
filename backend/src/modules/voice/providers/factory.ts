import type { VoiceModuleConfig } from '../config.js';
import type { VoiceModuleDependencies } from '../types.js';
import { MockAnalysisProvider, MockSttProvider, MockTtsProvider } from './mockProviders.js';
import { SarvamAnalysisProvider, SarvamSttProvider, SarvamTtsProvider } from './sarvamProviders.js';

/**
 * Factory creating voice & AI provider adapters from configuration.
 * Add new providers (e.g., Bhashini STT/TTS or another LLM) here without touching the router.
 */
export function createVoiceDependencies(config: VoiceModuleConfig): VoiceModuleDependencies {
  const sttProvider =
    config.mockMode || config.sttProvider === 'mock'
      ? new MockSttProvider()
      : new SarvamSttProvider(config);

  const ttsProvider =
    config.mockMode || config.ttsProvider === 'mock'
      ? new MockTtsProvider()
      : new SarvamTtsProvider(config);

  const analysisProvider =
    config.mockMode || config.llmProvider === 'mock'
      ? new MockAnalysisProvider()
      : new SarvamAnalysisProvider(config);

  return {
    sttProvider,
    ttsProvider,
    analysisProvider,
    defaultLanguage: config.defaultLanguage,
    defaultTtsPace: config.defaultTtsPace,
  };
}
