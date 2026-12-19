import type { Specialty } from './types.js';

export const DEFAULT_LANGUAGE = 'mr-IN';
export const DEFAULT_TTS_PACE = 0.9;
export const MIN_TTS_PACE = 0.5;
export const MAX_TTS_PACE = 2.0;
export const MAX_TTS_TEXT_LENGTH = 2500;
export const MAX_AUDIO_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const EMERGENCY_NUMBER = '108' as const;

export const DEFAULT_EMERGENCY_MESSAGE_MR =
  'हे आणीबाणीचे लक्षण असू शकते! कृपया ताबडतोब 108 वर कॉल करून रुग्णवाहिका बोलवा किंवा जवळच्या रुग्णालयात जा.';

export const SPECIALTY_LABELS_MR: Record<Specialty, string> = {
  'General Physician': 'जनरल फिजिशियन (सामान्य डॉक्टर)',
  Orthopaedic: 'हाडांचे डॉक्टर (ऑर्थोपेडिक)',
  Ophthalmologist: 'डोळ्यांचे डॉक्टर',
  Cardiologist: 'हृदयरोग तज्ज्ञ',
  Dermatologist: 'त्वचारोग तज्ज्ञ',
  ENT: 'कान-नाक-घसा तज्ज्ञ (ENT)',
  Gynaecologist: 'स्त्रीरोग तज्ज्ञ',
  Paediatrician: 'बालरोग तज्ज्ञ',
  Dentist: 'दंतवैद्य (दात डॉक्टर)',
};

export const ACCEPTED_AUDIO_EXTENSIONS = new Set(['.wav', '.m4a', '.webm', '.mp4', '.ogg', '.aac']);

export const ACCEPTED_AUDIO_MIME_TYPES = new Set([
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'audio/aac',
  'audio/webm',
  'audio/ogg',
  'application/octet-stream', // React Native FormData occasionally sends generic type; validated with extension
]);

/**
 * Domain vocabulary hints passed to Sarvam saaras:v4 (max 50 terms, <= 64 chars each)
 * to improve accuracy on Marathi/Minglish elderly healthcare queries and Maharashtra cities.
 */
export const SARVAM_STT_KEYTERMS: string[] = [
  'छातीत दुखतंय',
  'श्वास घ्यायला त्रास',
  'चक्कर येते',
  'गुडघ्यात दुखत आहे',
  'सांधेदुखी',
  'कंबर दुखते',
  'डोळ्यांत जळजळ',
  'धूसर दिसते',
  'मोतीबिंदू',
  'कानात दुखते',
  'घसा खवखवतो',
  'दात दुखतो',
  'खाज येते',
  'पुरळ',
  'ताप',
  'खोकला',
  'सर्दी',
  'थकवा',
  'चक्कर',
  'बीपी',
  'शुगर',
  'fever',
  'cough',
  'cold',
  'bp',
  'sugar',
  'doctor',
  'पुणे',
  'मुंबई',
  'नाशिक',
  'नागपूर',
  'ठाणे',
  'कोल्हापूर',
  'औरंगाबाद',
  'छत्रपती संभाजीनगर',
  'सोलापूर',
  'सातारा',
  'कोथरूड',
  'दादर',
  'अंधेरी',
  'बाणेर',
  'हडपसर',
  'पिंपरी',
  'चिंचवड',
  'पुण्यात',
  'मुंबईत',
];

/**
 * Forbidden diagnostic/prescriptive terms used as a safety guardrail on any free-form text.
 * Dr Mama is strictly non-diagnostic: never diagnose conditions or suggest medicines.
 */
export const SARVAM_NON_DIAGNOSTIC_SYSTEM_PROMPT = `You are a strictly NON-DIAGNOSTIC triage routing assistant for "Dr Mama", a Marathi-first healthcare discovery app for elderly users in Maharashtra, India.

STRICT RULES:
1. NEVER diagnose any disease or medical condition.
2. NEVER suggest, name, or recommend any medicine, home remedy, dosage, or treatment.
3. ONLY map the user's spoken problem (Marathi, Minglish/code-mixed Marathi-English, or English) to the SINGLE most appropriate doctor specialty from this exact list:
   - "General Physician"
   - "Orthopaedic"
   - "Ophthalmologist"
   - "Cardiologist"
   - "Dermatologist"
   - "ENT"
   - "Gynaecologist"
   - "Paediatrician"
   - "Dentist"
4. Extract a Maharashtra city, town, or locality if explicitly mentioned (normalized cleanly, e.g. "Pune", "Mumbai", "Kothrud", "Nashik"), otherwise null.
5. Return ONLY a strict JSON object with no markdown fences and no extra text:
{"specialty":"<one of the 9 exact strings>","extractedLocation":"<string or null>","confidence":<number between 0 and 1>}`;
