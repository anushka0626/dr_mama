# Dr Mama — Voice & AI Module

Isolated, **non-diagnostic** voice module supporting Marathi (`mr-IN`) and Minglish speech-to-text, emergency red-flag detection (`108`), doctor specialty routing, and elderly-friendly text-to-speech (`pace: 0.9`).

## Mounting in the Main Backend

```ts
import { voiceRouter } from './modules/voice/index.js';

app.use('/api/voice', voiceRouter);
```

## Endpoints

| Method | Path | Description |
| :--- | :--- | :--- |
| `POST` | `/api/voice/stt` | Multipart audio (`audio` or `file`; `wav`/`m4a`/`webm`/`mp4`/`ogg`/`aac`) -> `{ transcript, language, confidence }` |
| `POST` | `/api/voice/analyze` | `{ text, language? }` -> Emergency check (`108`) + specialty mapping (`{ originalText, isEmergency, emergencyNumber, emergencyMessageMr, specialty, specialtyMr, extractedLocation, confidence }`) |
| `POST` | `/api/voice/tts` | `{ text, language?, pace?, stream? }` (default `pace: 0.9`) -> `{ audioBase64, mimeType, language, pace, requestId }` or raw `audio/wav` stream when `?stream=true` / `stream: true` |
| `GET` | `/api/voice/health` | Reports active provider adapters |

## Running Standalone

```bash
cd backend
cp .env.example .env
npm install
npm run dev
npm test
```

When `VOICE_MOCK_MODE=true` or `SARVAM_API_KEY` is empty, the module runs cleanly in mock/local mode with zero external API calls.

## Swapping Providers (e.g., Bhashini)

Implement `VoiceSttProvider`, `VoiceTtsProvider`, or `SymptomAnalysisProvider` from `types.ts` and register it in `providers/factory.ts`.
