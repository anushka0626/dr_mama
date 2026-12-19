import 'dotenv/config';
import express from 'express';
import { createVoiceRouter } from './router.js';
import { loadVoiceConfig } from './config.js';

/**
 * Standalone dev server so the Voice & AI module can be tested in isolation
 * without modifying the main backend entrypoint.
 */
const port = Number(process.env.PORT ?? 4000);
const config = loadVoiceConfig();

const app = express();
app.use('/api/voice', createVoiceRouter());

app.listen(port, () => {
  console.log(
    `[Dr Mama Voice] Listening on http://localhost:${port}/api/voice (mockMode=${config.mockMode}, stt=${config.sttProvider}, tts=${config.ttsProvider}, llm=${config.llmProvider})`
  );
});
