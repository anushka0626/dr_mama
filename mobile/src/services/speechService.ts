import { Audio, type AVPlaybackStatus } from 'expo-av';
import * as FileSystem from 'expo-file-system';
import { PermissionsAndroid, Platform } from 'react-native';

export type Specialty =
  | 'General Physician'
  | 'Orthopaedic'
  | 'Ophthalmologist'
  | 'Cardiologist'
  | 'Dermatologist'
  | 'ENT'
  | 'Gynaecologist'
  | 'Paediatrician'
  | 'Dentist';

export interface SttResponse {
  transcript: string;
  language: string;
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

export interface TtsResponse {
  audioBase64: string;
  mimeType: string;
  language: string;
  pace: number;
  requestId?: string;
}

export interface SpeechServiceConfig {
  /** Base backend URL without trailing slash (e.g. "http://10.0.2.2:4000" for Android emulator) */
  apiBaseUrl: string;
  defaultLanguage?: string;
  defaultPace?: number;
  getAuthHeaders?: () => Promise<Record<string, string>> | Record<string, string>;
}

const DEFAULT_API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '') || 'http://10.0.2.2:4000';

const DEFAULT_LANGUAGE = 'mr-IN';
const DEFAULT_ELDERLY_PACE = 0.9;

let serviceConfig: SpeechServiceConfig = {
  apiBaseUrl: DEFAULT_API_BASE_URL,
  defaultLanguage: DEFAULT_LANGUAGE,
  defaultPace: DEFAULT_ELDERLY_PACE,
};

let activeRecording: Audio.Recording | null = null;
let activeSound: Audio.Sound | null = null;
let activeTtsTempUri: string | null = null;

/**
 * Allows the mobile app to override the backend base URL, defaults, or auth headers at startup.
 */
export function configureSpeechService(config: Partial<SpeechServiceConfig>): void {
  serviceConfig = {
    ...serviceConfig,
    ...config,
    apiBaseUrl: (config.apiBaseUrl ?? serviceConfig.apiBaseUrl).replace(/\/+$/, ''),
  };
}

function getEndpoint(path: string): string {
  return `${serviceConfig.apiBaseUrl}/api/voice${path}`;
}

async function buildHeaders(extra: Record<string, string> = {}): Promise<Record<string, string>> {
  const authHeaders = serviceConfig.getAuthHeaders ? await serviceConfig.getAuthHeaders() : {};
  return { ...authHeaders, ...extra };
}

async function deleteFileSafely(uri: string | null): Promise<void> {
  if (!uri) return;
  try {
    const info = await FileSystem.getInfoAsync(uri);
    if (info.exists) {
      await FileSystem.deleteAsync(uri, { idempotent: true });
    }
  } catch {
    // Non-fatal cleanup failure
  }
}

async function ensureMicrophonePermission(): Promise<void> {
  if (Platform.OS === 'android') {
    const alreadyGranted = await PermissionsAndroid.check(
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO
    );
    if (!alreadyGranted) {
      const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO, {
        title: 'मायक्रोफोन परवानगी',
        message: 'तुमची समस्या आवाजात सांगण्यासाठी डॉ. मामा अॅपला मायक्रोफोनची परवानगी आवश्यक आहे.',
        buttonPositive: 'परवानगी द्या',
        buttonNegative: 'रद्द करा',
      });
      if (result !== PermissionsAndroid.RESULTS.GRANTED) {
        throw new Error('Microphone permission denied');
      }
    }
  }

  const expoPermission = await Audio.requestPermissionsAsync();
  if (!expoPermission.granted) {
    throw new Error('Microphone permission not granted');
  }
}

function guessAudioMeta(uri: string): { filename: string; mimeType: string } {
  const lower = uri.toLowerCase();
  if (lower.endsWith('.wav')) return { filename: 'recording.wav', mimeType: 'audio/wav' };
  if (lower.endsWith('.webm')) return { filename: 'recording.webm', mimeType: 'audio/webm' };
  if (lower.endsWith('.mp4')) return { filename: 'recording.mp4', mimeType: 'audio/mp4' };
  if (lower.endsWith('.ogg')) return { filename: 'recording.ogg', mimeType: 'audio/ogg' };
  if (lower.endsWith('.aac')) return { filename: 'recording.aac', mimeType: 'audio/aac' };
  return { filename: 'recording.m4a', mimeType: 'audio/m4a' };
}

/**
 * Stops and unloads any currently playing TTS audio.
 */
export async function stopSpeaking(): Promise<void> {
  const soundToStop = activeSound;
  const tempUriToDelete = activeTtsTempUri;
  activeSound = null;
  activeTtsTempUri = null;

  if (soundToStop) {
    try {
      const status = await soundToStop.getStatusAsync();
      if (status.isLoaded) {
        await soundToStop.stopAsync();
      }
      await soundToStop.unloadAsync();
    } catch {
      // Ignore already-unloaded sound errors
    }
  }

  await deleteFileSafely(tempUriToDelete);
}

/**
 * Requests Android/Expo microphone permissions and starts recording audio.
 * Automatically stops any ongoing TTS playback or stale recording first.
 */
export async function startRecording(): Promise<void> {
  await stopSpeaking();
  await ensureMicrophonePermission();

  if (activeRecording) {
    try {
      await activeRecording.stopAndUnloadAsync();
    } catch {
      // Ignore stale recording cleanup failure
    }
    activeRecording = null;
  }

  await Audio.setAudioModeAsync({
    allowsRecordingIOS: true,
    playsInSilentModeIOS: true,
    shouldDuckAndroid: true,
    playThroughEarpieceAndroid: false,
  });

  const { recording } = await Audio.Recording.createAsync(
    Audio.RecordingOptionsPresets.HIGH_QUALITY
  );
  activeRecording = recording;
}

/**
 * Stops the active recording, uploads the audio to POST /api/voice/stt,
 * and returns the transcribed Marathi/Minglish text and confidence score.
 */
export async function stopAndTranscribe(
  language?: string
): Promise<{ transcript: string; confidence: number }> {
  const recording = activeRecording;
  if (!recording) {
    throw new Error('No active recording to stop');
  }
  activeRecording = null;

  let uri: string | null = null;
  try {
    await recording.stopAndUnloadAsync();
    uri = recording.getURI();

    await Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      playsInSilentModeIOS: true,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
    });

    if (!uri) {
      throw new Error('Recording URI was not generated');
    }

    const { filename, mimeType } = guessAudioMeta(uri);
    const formData = new FormData();
    formData.append('audio', {
      uri,
      name: filename,
      type: mimeType,
    } as unknown as Blob);
    formData.append('language', language ?? serviceConfig.defaultLanguage ?? DEFAULT_LANGUAGE);

    const headers = await buildHeaders();
    const response = await fetch(getEndpoint('/stt'), {
      method: 'POST',
      headers,
      body: formData,
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      throw new Error(`STT request failed (${response.status}): ${errorText || 'Unknown error'}`);
    }

    const data = (await response.json()) as SttResponse;
    return {
      transcript: data.transcript,
      confidence: data.confidence,
    };
  } finally {
    await deleteFileSafely(uri);
  }
}

/**
 * Sends transcribed text to POST /api/voice/analyze.
 * Non-diagnostic: returns emergency red-flag info (108), mapped specialty, and extracted location.
 */
export async function analyzeProblem(text: string, language?: string): Promise<AnalysisResult> {
  const trimmed = text.trim();
  if (!trimmed) {
    throw new Error('Text is required for analysis');
  }

  const headers = await buildHeaders({ 'Content-Type': 'application/json' });
  const response = await fetch(getEndpoint('/analyze'), {
    method: 'POST',
    headers,
    body: JSON.stringify({
      text: trimmed,
      language: language ?? serviceConfig.defaultLanguage ?? DEFAULT_LANGUAGE,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(`Analyze request failed (${response.status}): ${errorText || 'Unknown error'}`);
  }

  return (await response.json()) as AnalysisResult;
}

/**
 * Fetches Marathi TTS audio from POST /api/voice/tts (default pace 0.9 for elderly clarity)
 * and plays it immediately. Stops and unloads any previously playing audio first.
 */
export async function speakMarathi(
  text: string,
  options?: { language?: string; pace?: number }
): Promise<void> {
  const trimmed = text.trim();
  if (!trimmed) return;

  // Stop any previous playback before requesting/playing new audio.
  await stopSpeaking();

  const headers = await buildHeaders({ 'Content-Type': 'application/json' });
  const response = await fetch(getEndpoint('/tts'), {
    method: 'POST',
    headers,
    body: JSON.stringify({
      text: trimmed,
      language: options?.language ?? serviceConfig.defaultLanguage ?? DEFAULT_LANGUAGE,
      pace: options?.pace ?? serviceConfig.defaultPace ?? DEFAULT_ELDERLY_PACE,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(`TTS request failed (${response.status}): ${errorText || 'Unknown error'}`);
  }

  const data = (await response.json()) as TtsResponse;
  if (!data.audioBase64) {
    throw new Error('TTS response did not include audio data');
  }

  const cacheDir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
  if (!cacheDir) {
    throw new Error('No writable cache directory available for audio playback');
  }

  const tempUri = `${cacheDir}dr_mama_tts_${Date.now()}.wav`;
  await FileSystem.writeAsStringAsync(tempUri, data.audioBase64, {
    encoding: FileSystem.EncodingType.Base64,
  });

  await Audio.setAudioModeAsync({
    allowsRecordingIOS: false,
    playsInSilentModeIOS: true,
    shouldDuckAndroid: true,
    playThroughEarpieceAndroid: false,
  });

  const { sound } = await Audio.Sound.createAsync({ uri: tempUri }, { shouldPlay: true });
  activeSound = sound;
  activeTtsTempUri = tempUri;

  sound.setOnPlaybackStatusUpdate((status: AVPlaybackStatus) => {
    if (status.isLoaded && status.didJustFinish) {
      if (activeSound === sound) {
        activeSound = null;
      }
      const uriToRemove = activeTtsTempUri === tempUri ? tempUri : null;
      if (uriToRemove) activeTtsTempUri = null;
      sound.unloadAsync().catch(() => undefined);
      deleteFileSafely(uriToRemove ?? tempUri).catch(() => undefined);
    }
  });
}

export const speechService = {
  configureSpeechService,
  startRecording,
  stopAndTranscribe,
  analyzeProblem,
  speakMarathi,
  stopSpeaking,
};

export default speechService;
