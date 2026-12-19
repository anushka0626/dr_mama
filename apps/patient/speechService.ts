// SDK 55 adaptation of ai-voice/mobile/src/services/speechService.ts
import {
  AudioModule,
  RecordingPresets,
  createAudioPlayer,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  type AudioRecorder,
} from "expo-audio";
import { File, Paths } from "expo-file-system";
import { Platform } from "react-native";
import { base } from "./directory";

export type Specialty =
  | "General Physician"
  | "Orthopaedic"
  | "Ophthalmologist"
  | "Cardiologist"
  | "Dermatologist"
  | "ENT"
  | "Gynaecologist"
  | "Paediatrician"
  | "Dentist";

export interface SttResponse {
  transcript: string;
  language: string;
  confidence: number;
}

export interface AnalysisResult {
  originalText: string;
  isEmergency: boolean;
  emergencyNumber: "108" | null;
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

const web = Platform.OS === "web";
const language = "mr-IN";

export class SpeechService {
  private recorder?: AudioRecorder;
  private player?: ReturnType<typeof createAudioPlayer>;
  private browserPlayer?: HTMLAudioElement;
  private audio?: File;
  private pending = new Set<AbortController>();
  private closed = false;
  private speechId = 0;

  private async post<T>(path: string, body: FormData | object): Promise<T> {
    if (this.closed) throw Error("Closed");
    const controller = new AbortController();
    this.pending.add(controller);
    const timeout = setTimeout(() => controller.abort(), 30000);
    try {
      const response = await fetch(base + "/api/voice/" + path, {
        method: "POST",
        signal: controller.signal,
        ...(body instanceof FormData
          ? { body }
          : {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            }),
      });
      if (!response.ok) throw Error("Voice service unavailable");
      return await response.json();
    } finally {
      clearTimeout(timeout);
      this.pending.delete(controller);
    }
  }
  async startRecording() {
    this.stopSpeaking();
    if (!web && !(await requestRecordingPermissionsAsync()).granted)
      throw Error("Permission");
    if (this.closed) return;
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    const preset = RecordingPresets.HIGH_QUALITY;
    // Expo SDK 55 exports the web constructor under a platform-specific name.
    const Recorder = web
      ? (
          AudioModule as unknown as {
            AudioRecorderWeb: typeof AudioModule.AudioRecorder;
          }
        ).AudioRecorderWeb
      : AudioModule.AudioRecorder;
    const recorder = new Recorder({
      ...preset,
      ...(web
        ? preset.web
        : Platform.OS === "ios"
          ? preset.ios
          : preset.android),
    });
    try {
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch (e) {
      recorder.release();
      await setAudioModeAsync({ allowsRecording: false });
      throw e;
    }
    this.recorder = recorder;
    if (this.closed) await this.finish(false);
  }
  private async finish(upload: boolean) {
    const recorder = this.recorder;
    this.recorder = undefined;
    if (!recorder) return;
    try {
      await recorder.stop();
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });
      const uri = recorder.uri;
      if (!upload || this.closed || !uri) return;
      const form = new FormData();
      if (web) {
        const blob = await (await fetch(uri)).blob();
        form.append(
          "audio",
          blob,
          blob.type.includes("mp4") ? "recording.mp4" : "recording.webm",
        );
      } else {
        form.append("audio", {
          uri,
          name: "recording.m4a",
          type: "audio/mp4",
        } as unknown as Blob);
      }
      form.append("language", language);
      return await this.post<SttResponse>("stt", form);
    } finally {
      const uri = recorder.uri;
      recorder.release();
      if (uri) {
        if (web) URL.revokeObjectURL(uri);
        else {
          const file = new File(uri);
          if (file.exists) file.delete();
        }
      }
    }
  }
  async stopAndTranscribe() {
    const result = await this.finish(true);
    if (!result?.transcript?.trim()) throw Error("Empty recording");
    return result.transcript.trim();
  }
  analyzeProblem(text: string) {
    return this.post<AnalysisResult>("analyze", { text, language });
  }
  stopSpeaking() {
    this.speechId++;
    this.browserPlayer?.pause();
    this.browserPlayer = undefined;
    this.player?.remove();
    this.player = undefined;
    if (this.audio?.exists) this.audio.delete();
    this.audio = undefined;
  }
  async speakMarathi(text: string) {
    this.stopSpeaking();
    const id = this.speechId;
    const data = await this.post<TtsResponse>("tts", {
      text,
      language,
      pace: 0.9,
    });
    if (this.closed || id !== this.speechId) return;
    if (web) {
      const audio = new Audio(
        "data:" + data.mimeType + ";base64," + data.audioBase64,
      );
      this.browserPlayer = audio;
      try {
        await audio.play();
      } catch (error) {
        // Leaving the screen or revising a search can interrupt pending playback.
        if (id === this.speechId) throw error;
      }
      return;
    }
    this.audio = new File(Paths.cache, "voice-" + Date.now() + ".wav");
    this.audio.write(data.audioBase64, { encoding: "base64" });
    const player = createAudioPlayer(this.audio.uri);
    this.player = player;
    player.addListener("playbackStatusUpdate", (status) => {
      if (status.didJustFinish && this.player === player) this.stopSpeaking();
    });
    player.play();
  }
  close() {
    this.closed = true;
    this.pending.forEach((controller) => controller.abort());
    this.stopSpeaking();
    void this.finish(false).catch(() => {});
  }
}
