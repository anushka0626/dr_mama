import path from 'node:path';
import express, { type NextFunction, type Request, type Response, type Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import {
  ACCEPTED_AUDIO_EXTENSIONS,
  ACCEPTED_AUDIO_MIME_TYPES,
  MAX_AUDIO_FILE_SIZE_BYTES,
  MAX_TTS_PACE,
  MAX_TTS_TEXT_LENGTH,
  MIN_TTS_PACE,
  SPECIALTY_LABELS_MR,
} from './constants.js';
import { clampPace, loadVoiceConfig } from './config.js';
import { checkEmergency, normalizeText } from './emergencyChecker.js';
import { createVoiceDependencies } from './providers/factory.js';
import { extractMaharashtraLocation } from './specialtyFallback.js';
import {
  VoiceProviderError,
  type AnalysisResult,
  type VoiceModuleDependencies,
} from './types.js';

const analyzeRequestSchema = z.object({
  text: z.string().trim().min(1, 'text is required').max(1500, 'text is too long'),
  language: z.string().trim().min(2).max(16).optional(),
});

const ttsRequestSchema = z.object({
  text: z.string().trim().min(1, 'text is required').max(MAX_TTS_TEXT_LENGTH, 'text is too long'),
  language: z.string().trim().min(2).max(16).optional(),
  pace: z.number().finite().min(MIN_TTS_PACE).max(MAX_TTS_PACE).optional(),
  speaker: z.string().trim().min(1).max(64).optional(),
  stream: z.boolean().optional(),
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_AUDIO_FILE_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, callback) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mime = (file.mimetype || '').toLowerCase();
    const isExtValid = ext.length > 0 && ACCEPTED_AUDIO_EXTENSIONS.has(ext);
    const isMimeValid = ACCEPTED_AUDIO_MIME_TYPES.has(mime);

    if (isExtValid && isMimeValid) {
      callback(null, true);
      return;
    }

    // Allow valid extension even if mobile client omits/sends unusual MIME type
    if (isExtValid && (mime === '' || mime === 'application/octet-stream')) {
      callback(null, true);
      return;
    }

    callback(
      new VoiceProviderError(
        `Unsupported audio format (${file.mimetype || 'unknown'} / ${ext || 'no extension'}). Accepted formats: wav, m4a, webm, mp4, ogg, aac.`,
        'upload',
        400
      )
    );
  },
});

const uploadSingleAudio = upload.fields([
  { name: 'audio', maxCount: 1 },
  { name: 'file', maxCount: 1 },
]);

function getUploadedFile(req: Request): Express.Multer.File | undefined {
  const files = req.files as Record<string, Express.Multer.File[]> | undefined;
  return files?.audio?.[0] ?? files?.file?.[0];
}

function handleError(error: unknown, res: Response): void {
  if (error instanceof multer.MulterError) {
    const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    res.status(status).json({ error: error.message });
    return;
  }

  if (error instanceof VoiceProviderError) {
    res.status(error.statusCode).json({ error: error.message, provider: error.provider });
    return;
  }

  const message = error instanceof Error ? error.message : 'Internal voice module error';
  res.status(500).json({ error: message });
}

export function createVoiceRouter(customDeps?: Partial<VoiceModuleDependencies>): Router {
  const config = loadVoiceConfig();
  const defaultDeps = createVoiceDependencies(config);
  const deps: VoiceModuleDependencies = {
    ...defaultDeps,
    ...customDeps,
  };

  const router = express.Router();
  router.use(express.json({ limit: '1mb' }));

  /**
   * POST /api/voice/stt
   * Accepts multipart audio (field: "audio" or "file") in wav/m4a/webm format.
   * Returns { transcript, language, confidence }.
   */
  router.post(
    '/stt',
    (req: Request, res: Response, next: NextFunction) => {
      uploadSingleAudio(req, res, (err: unknown) => {
        if (err) {
          handleError(err, res);
          return;
        }
        next();
      });
    },
    async (req: Request, res: Response) => {
      try {
        const file = getUploadedFile(req);
        if (!file || !file.buffer || file.buffer.length === 0) {
          res.status(400).json({
            error: 'Audio file is required in multipart form field "audio" or "file".',
          });
          return;
        }

        const language =
          typeof req.body?.language === 'string' && req.body.language.trim().length > 0
            ? req.body.language.trim()
            : deps.defaultLanguage;

        const result = await deps.sttProvider.transcribe({
          buffer: file.buffer,
          filename: file.originalname || 'recording.wav',
          mimeType: file.mimetype || 'audio/wav',
          language,
        });

        res.status(200).json({
          transcript: result.transcript,
          language: result.language,
          confidence: result.confidence,
        });
      } catch (error) {
        handleError(error, res);
      }
    }
  );

  /**
   * POST /api/voice/analyze
   * Non-diagnostic only:
   *  - Step A: Deterministic Marathi + English/Minglish emergency red-flag check (108).
   *  - Step B: Map symptoms to one of the 9 standard specialties via LLM + local keyword fallback.
   */
  router.post('/analyze', async (req: Request, res: Response) => {
    try {
      const parsed = analyzeRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: 'Invalid request body',
          details: parsed.error.flatten().fieldErrors,
        });
        return;
      }

      const originalText = normalizeText(parsed.data.text);
      const language = parsed.data.language || deps.defaultLanguage;

      // Step A: Deterministic emergency check runs first so red flags never wait on an LLM.
      const emergency = checkEmergency(originalText);
      if (emergency.isEmergency) {
        const specialty = emergency.suggestedSpecialty ?? 'General Physician';
        const responseBody: AnalysisResult = {
          originalText,
          isEmergency: true,
          emergencyNumber: emergency.emergencyNumber,
          emergencyMessageMr: emergency.emergencyMessageMr,
          specialty,
          specialtyMr: SPECIALTY_LABELS_MR[specialty],
          extractedLocation: extractMaharashtraLocation(originalText),
          confidence: 0.99,
        };
        res.status(200).json(responseBody);
        return;
      }

      // Step B: Symptom-to-specialty mapping (LLM with strict JSON + local keyword fallback).
      const mapping = await deps.analysisProvider.mapSymptomToSpecialty(originalText, language);
      const extractedLocation = mapping.extractedLocation ?? extractMaharashtraLocation(originalText);

      const responseBody: AnalysisResult = {
        originalText,
        isEmergency: false,
        emergencyNumber: null,
        emergencyMessageMr: null,
        specialty: mapping.specialty,
        specialtyMr: SPECIALTY_LABELS_MR[mapping.specialty],
        extractedLocation,
        confidence: mapping.confidence,
      };

      res.status(200).json(responseBody);
    } catch (error) {
      handleError(error, res);
    }
  });

  /**
   * POST /api/voice/tts
   * Accepts { text, language?, pace?, speaker?, stream? } (default pace: 0.9 for elderly clarity).
   * Returns JSON base64 audio by default, or raw audio/wav stream when ?stream=true / stream:true / Accept: audio/wav.
   */
  router.post('/tts', async (req: Request, res: Response) => {
    try {
      const parsed = ttsRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: 'Invalid request body',
          details: parsed.error.flatten().fieldErrors,
        });
        return;
      }

      const language = parsed.data.language || deps.defaultLanguage;
      const pace = clampPace(parsed.data.pace, deps.defaultTtsPace);
      const result = await deps.ttsProvider.synthesize({
        text: parsed.data.text,
        language,
        pace,
        speaker: parsed.data.speaker,
      });

      const wantsStream =
        parsed.data.stream === true ||
        req.query.stream === 'true' ||
        req.headers.accept === 'audio/wav';

      if (wantsStream) {
        const audioBuffer = Buffer.from(result.audioBase64, 'base64');
        res.status(200);
        res.setHeader('Content-Type', result.mimeType || 'audio/wav');
        res.setHeader('Content-Length', String(audioBuffer.length));
        res.setHeader('X-Voice-Language', result.language);
        res.setHeader('X-Voice-Pace', String(result.pace));
        res.send(audioBuffer);
        return;
      }

      res.status(200).json({
        audioBase64: result.audioBase64,
        mimeType: result.mimeType,
        language: result.language,
        pace: result.pace,
        ...(result.requestId ? { requestId: result.requestId } : {}),
      });
    } catch (error) {
      handleError(error, res);
    }
  });

  /**
   * Lightweight health endpoint indicating active providers and mock mode status.
   */
  router.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({
      status: 'ok',
      module: 'voice',
      providers: {
        stt: deps.sttProvider.name,
        tts: deps.ttsProvider.name,
        analysis: deps.analysisProvider.name,
      },
      defaultLanguage: deps.defaultLanguage,
      defaultTtsPace: deps.defaultTtsPace,
    });
  });

  return router;
}

/**
 * Default Express router instance configured from environment variables.
 * Mount in the main backend app with: app.use('/api/voice', voiceRouter);
 */
export const voiceRouter: Router = createVoiceRouter();
