import {
  DEFAULT_LANGUAGE,
  DEFAULT_TTS_PACE,
  SARVAM_NON_DIAGNOSTIC_SYSTEM_PROMPT,
  SARVAM_STT_KEYTERMS,
} from '../constants.js';
import { clampPace, type VoiceModuleConfig } from '../config.js';
import { mapSymptomByKeywords, parseSpecialtyMappingJson } from '../specialtyFallback.js';
import {
  VoiceProviderError,
  type LlmSymptomMapping,
  type SttAudioInput,
  type SttResult,
  type SymptomAnalysisProvider,
  type TtsRequestInput,
  type TtsResult,
  type VoiceSttProvider,
  type VoiceTtsProvider,
} from '../types.js';

type FetchFn = typeof fetch;

interface SarvamSttApiResponse {
  transcript?: string;
  language_code?: string;
  language_probability?: number;
  confidence?: number;
}

interface SarvamTtsApiResponse {
  request_id?: string;
  audios?: string[];
}

interface SarvamChatApiResponse {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
}

function withTimeout(timeoutMs: number): { signal: AbortSignal; cleanup: () => void } {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return {
    signal: controller.signal,
    cleanup: () => clearTimeout(timer),
  };
}

export class SarvamSttProvider implements VoiceSttProvider {
  public readonly name = 'sarvam-stt';
  private readonly config: VoiceModuleConfig;
  private readonly fetchFn: FetchFn;

  constructor(config: VoiceModuleConfig, fetchFn: FetchFn = fetch) {
    this.config = config;
    this.fetchFn = fetchFn;
  }

  async transcribe(input: SttAudioInput): Promise<SttResult> {
    if (!this.config.sarvam.apiKey) {
      throw new VoiceProviderError('SARVAM_API_KEY is missing', this.name, 500);
    }

    const language = input.language || this.config.defaultLanguage || DEFAULT_LANGUAGE;
    const formData = new FormData();
    const audioBlob = new Blob([new Uint8Array(input.buffer)], {
      type: input.mimeType || 'audio/wav',
    });

    formData.append('file', audioBlob, input.filename || 'recording.wav');
    formData.append('model', this.config.sarvam.sttModel);
    formData.append('mode', this.config.sarvam.sttMode);
    formData.append('language_code', language);

    // keyterms prompting is supported exclusively on saaras:v4 (max 50 terms, <= 64 chars each)
    if (this.config.sarvam.sttModel === 'saaras:v4' && SARVAM_STT_KEYTERMS.length > 0) {
      formData.append('keyterms', JSON.stringify(SARVAM_STT_KEYTERMS.slice(0, 50)));
    }

    const url = `${this.config.sarvam.baseUrl}/speech-to-text`;
    const { signal, cleanup } = withTimeout(this.config.providerTimeoutMs);

    try {
      const response = await this.fetchFn(url, {
        method: 'POST',
        headers: {
          'api-subscription-key': this.config.sarvam.apiKey,
        },
        body: formData,
        signal,
      });

      if (!response.ok) {
        const errorBody = await response.text().catch(() => '');
        throw new VoiceProviderError(
          `Sarvam STT failed with status ${response.status}: ${errorBody.slice(0, 200)}`,
          this.name,
          502
        );
      }

      const data = (await response.json()) as SarvamSttApiResponse;
      const transcript = (data.transcript ?? '').trim();
      const rawConfidence =
        typeof data.confidence === 'number'
          ? data.confidence
          : typeof data.language_probability === 'number'
            ? data.language_probability
            : transcript.length > 0
              ? 0.9
              : 0;

      return {
        transcript,
        language: data.language_code || language,
        confidence: Number(Math.min(1, Math.max(0, rawConfidence)).toFixed(2)),
      };
    } catch (error) {
      if (error instanceof VoiceProviderError) throw error;
      throw new VoiceProviderError(
        error instanceof Error ? `Sarvam STT request error: ${error.message}` : 'Sarvam STT request error',
        this.name,
        502,
        error
      );
    } finally {
      cleanup();
    }
  }
}

export class SarvamTtsProvider implements VoiceTtsProvider {
  public readonly name = 'sarvam-tts';
  private readonly config: VoiceModuleConfig;
  private readonly fetchFn: FetchFn;

  constructor(config: VoiceModuleConfig, fetchFn: FetchFn = fetch) {
    this.config = config;
    this.fetchFn = fetchFn;
  }

  async synthesize(input: TtsRequestInput): Promise<TtsResult> {
    if (!this.config.sarvam.apiKey) {
      throw new VoiceProviderError('SARVAM_API_KEY is missing', this.name, 500);
    }

    const language = input.language || this.config.defaultLanguage || DEFAULT_LANGUAGE;
    const pace = clampPace(input.pace, this.config.defaultTtsPace ?? DEFAULT_TTS_PACE);
    const speaker = input.speaker || this.config.sarvam.ttsSpeaker;
    const sampleRate = input.sampleRate ?? this.config.sarvam.ttsSampleRate;

    const payload: Record<string, unknown> = {
      text: input.text,
      language_code: language,
      model: this.config.sarvam.ttsModel,
      pace,
      speech_sample_rate: sampleRate,
    };
    if (speaker) {
      payload.speaker = speaker;
    }

    const url = `${this.config.sarvam.baseUrl}/text-to-speech`;
    const { signal, cleanup } = withTimeout(this.config.providerTimeoutMs);

    try {
      const response = await this.fetchFn(url, {
        method: 'POST',
        headers: {
          'api-subscription-key': this.config.sarvam.apiKey,
          'content-type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal,
      });

      if (!response.ok) {
        const errorBody = await response.text().catch(() => '');
        throw new VoiceProviderError(
          `Sarvam TTS failed with status ${response.status}: ${errorBody.slice(0, 200)}`,
          this.name,
          502
        );
      }

      const data = (await response.json()) as SarvamTtsApiResponse;
      const audioBase64 = data.audios?.[0];
      if (!audioBase64) {
        throw new VoiceProviderError('Sarvam TTS response did not contain audio data', this.name, 502);
      }

      return {
        audioBase64,
        mimeType: 'audio/wav',
        language,
        pace,
        requestId: data.request_id,
      };
    } catch (error) {
      if (error instanceof VoiceProviderError) throw error;
      throw new VoiceProviderError(
        error instanceof Error ? `Sarvam TTS request error: ${error.message}` : 'Sarvam TTS request error',
        this.name,
        502,
        error
      );
    } finally {
      cleanup();
    }
  }
}

export class SarvamAnalysisProvider implements SymptomAnalysisProvider {
  public readonly name = 'sarvam-llm';
  private readonly config: VoiceModuleConfig;
  private readonly fetchFn: FetchFn;

  constructor(config: VoiceModuleConfig, fetchFn: FetchFn = fetch) {
    this.config = config;
    this.fetchFn = fetchFn;
  }

  async mapSymptomToSpecialty(text: string, language?: string): Promise<LlmSymptomMapping> {
    if (!this.config.sarvam.apiKey) {
      return mapSymptomByKeywords(text);
    }

    const url = `${this.config.sarvam.baseUrl}/v1/chat/completions`;
    const { signal, cleanup } = withTimeout(this.config.providerTimeoutMs);

    try {
      const response = await this.fetchFn(url, {
        method: 'POST',
        headers: {
          'api-subscription-key': this.config.sarvam.apiKey,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          model: this.config.sarvam.llmModel,
          temperature: 0,
          max_tokens: 120,
          messages: [
            { role: 'system', content: SARVAM_NON_DIAGNOSTIC_SYSTEM_PROMPT },
            {
              role: 'user',
              content: `Language hint: ${language || this.config.defaultLanguage}\nPatient statement: "${text}"`,
            },
          ],
        }),
        signal,
      });

      if (!response.ok) {
        return mapSymptomByKeywords(text);
      }

      const data = (await response.json()) as SarvamChatApiResponse;
      const content = data.choices?.[0]?.message?.content ?? '';
      const parsed = parseSpecialtyMappingJson(content);

      if (!parsed) {
        return mapSymptomByKeywords(text);
      }

      return parsed;
    } catch {
      // Graceful fallback to local Marathi/Minglish keyword map so elderly users are never blocked.
      return mapSymptomByKeywords(text);
    } finally {
      cleanup();
    }
  }
}
