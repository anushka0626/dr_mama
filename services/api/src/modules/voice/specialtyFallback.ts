import { SPECIALTIES, type LlmSymptomMapping, type Specialty } from './types.js';
import { normalizeText } from './emergencyChecker.js';

interface KeywordRule {
  specialty: Specialty;
  marathiKeywords: string[];
  englishKeywords: string[];
  weight?: number;
}

/**
 * Local Marathi + Minglish + English symptom-to-specialty keyword map.
 * Used in mock mode and as a resilient fallback when the LLM is unavailable or returns invalid output.
 */
const SPECIALTY_RULES: KeywordRule[] = [
  {
    specialty: 'Ophthalmologist',
    marathiKeywords: [
      'डोळ्यांत',
      'डोळ्यां',
      'डोळे',
      'डोळा',
      'नजर',
      'दिसत नाही',
      'धूसर',
      'अंधुक',
      'मोतीबिंदू',
      'चष्मा',
      'पाणी येते डोळ्या',
      'डोळे लाल',
    ],
    englishKeywords: [
      'eye',
      'eyes',
      'vision',
      'blurry',
      'blurred',
      'cataract',
      'spectacles',
      'glasses',
      'red eye',
      'itchy eye',
      'dolyat',
      'dola',
      'dole',
    ],
  },
  {
    specialty: 'Orthopaedic',
    marathiKeywords: [
      'गुडघ्यात',
      'गुडघा',
      'गुडघे',
      'सांधे',
      'सांधेदुखी',
      'हाड',
      'हाडे',
      'कंबर',
      'पाठदुखी',
      'पाठ दुख',
      'पाय दुख',
      'हात दुख',
      'खांदा',
      'मान दुख',
      'मुरगळ',
      'सूज',
      'फ्रॅक्चर',
      'पाठीत',
      'कमरेत',
      'सांध्यात',
      'टाच दुख',
    ],
    englishKeywords: [
      'knee',
      'joint',
      'joints',
      'bone',
      'bones',
      'fracture',
      'back pain',
      'lower back',
      'shoulder',
      'elbow',
      'ankle',
      'wrist',
      'sprain',
      'arthritis',
      'ortho',
      'orthopaedic',
      'orthopedic',
      'leg pain',
      'heel pain',
      'goodghyat',
      'gudghyat',
      'kambar',
      'sandhe',
    ],
  },
  {
    specialty: 'Cardiologist',
    marathiKeywords: [
      'छाती',
      'हृदय',
      'हृदया',
      'धडधड',
      'बीपी',
      'रक्तदाब',
      'ब्लड प्रेशर',
      'कोलेस्टेरॉल',
    ],
    englishKeywords: [
      'chest',
      'heart',
      'palpitation',
      'palpitations',
      'bp',
      'blood pressure',
      'hypertension',
      'cholesterol',
      'cardiac',
      'cardiologist',
      'chhati',
      'chhatit',
    ],
    weight: 1.2,
  },
  {
    specialty: 'Dermatologist',
    marathiKeywords: [
      'त्वचा',
      'खाज',
      'पुरळ',
      'चट्टे',
      'त्वचेवर',
      'अंगाला खाज',
      'गजकर्ण',
      'खरुज',
      'केस गळ',
      'कोंडा',
      'डाग',
      'मुरुम',
      'फोड',
      'अ‍ॅलर्जी',
      'अॅलर्जी',
      'एलर्जी',
    ],
    englishKeywords: [
      'skin',
      'rash',
      'rashes',
      'itch',
      'itching',
      'itchy',
      'eczema',
      'fungal',
      'allergy',
      'allergic',
      'acne',
      'pimple',
      'hair fall',
      'dandruff',
      'derma',
      'boil',
      'khaj',
      'pural',
    ],
  },
  {
    specialty: 'ENT',
    marathiKeywords: [
      'कानात',
      'कान दुख',
      'कान',
      'ऐकू',
      'बहिरेपणा',
      'नाकात',
      'नाक बंद',
      'नाक वाह',
      'घसा',
      'घशात',
      'टॉन्सिल',
      'सायनस',
      'आवाज बस',
      'शिंका',
    ],
    englishKeywords: [
      'ear',
      'ears',
      'earache',
      'hearing',
      'nose',
      'blocked nose',
      'sinus',
      'throat',
      'sore throat',
      'tonsil',
      'tonsils',
      'ent',
      'voice hoarse',
      'kanat',
      'ghasa',
    ],
  },
  {
    specialty: 'Dentist',
    marathiKeywords: [
      'दात',
      'दातांत',
      'दातात',
      'दाढ',
      'हिरड्या',
      'हिरडी',
      'दातांमधून रक्त',
      'तोंडात फोड',
      'जबडा',
    ],
    englishKeywords: [
      'tooth',
      'teeth',
      'toothache',
      'gum',
      'gums',
      'dental',
      'dentist',
      'cavity',
      'jaw pain',
      'molar',
      'daat',
      'daadh',
    ],
  },
  {
    specialty: 'Gynaecologist',
    marathiKeywords: [
      'मासिक पाळी',
      'पाळी',
      'गर्भधारणा',
      'गरोदर',
      'पोटात खालच्या बाजूला',
      'स्त्रियांचा त्रास',
      'प्रसूती',
      'ओटीपोट',
    ],
    englishKeywords: [
      'period',
      'periods',
      'menstrual',
      'pregnancy',
      'pregnant',
      'gynae',
      'gynecologist',
      'gynaecologist',
      'pcos',
      'pcod',
      'menopause',
      'uterus',
    ],
  },
  {
    specialty: 'Paediatrician',
    marathiKeywords: [
      'लहान मूल',
      'लहान मुला',
      'मुलाचा ताप',
      'मुलीचा ताप',
      'बाळाचा',
      'बाळाला',
      'बाळ',
      'नवजात',
      'लसीकरण',
      'मुलाला खोकला',
      'मुलीला खोकला',
    ],
    englishKeywords: [
      'child',
      'kid',
      'baby',
      'infant',
      'newborn',
      'toddler',
      'pediatrician',
      'paediatrician',
      'vaccination for baby',
      'my son',
      'my daughter',
      'baal',
    ],
  },
  {
    specialty: 'General Physician',
    marathiKeywords: [
      'ताप',
      'खोकला',
      'सर्दी',
      'थकवा',
      'अशक्तपणा',
      'डोकेदुखी',
      'डोकं दुख',
      'डोके दुख',
      'पोट दुख',
      'पोटात दुख',
      'उलटी',
      'जुलाब',
      'मळमळ',
      'चक्कर',
      'अंगदुखी',
      'थंडी वाजून',
      'शुगर',
      'मधुमेह',
      'थायरॉईड',
      'ॲसिडिटी',
      'अॅसिडिटी',
      'पचन',
      'भूक लागत नाही',
      'झोप येत नाही',
    ],
    englishKeywords: [
      'fever',
      'cough',
      'cold',
      'flu',
      'weakness',
      'tired',
      'fatigue',
      'headache',
      'stomach pain',
      'stomach ache',
      'acidity',
      'gas',
      'vomiting',
      'diarrhea',
      'loose motion',
      'nausea',
      'dizziness',
      'dizzy',
      'body pain',
      'body ache',
      'diabetes',
      'sugar',
      'thyroid',
      'viral',
      'infection',
      'taap',
      'khokla',
      'sardi',
    ],
    weight: 0.9,
  },
];

interface LocationEntry {
  canonical: string;
  marathi: string[];
  english: string[];
}

const MAHARASHTRA_LOCATIONS: LocationEntry[] = [
  { canonical: 'Kothrud', marathi: ['कोथरूड'], english: ['kothrud'] },
  { canonical: 'Baner', marathi: ['बाणेर'], english: ['baner'] },
  { canonical: 'Hadapsar', marathi: ['हडपसर'], english: ['hadapsar'] },
  { canonical: 'Shivajinagar', marathi: ['शिवाजीनगर'], english: ['shivajinagar'] },
  { canonical: 'Pimpri-Chinchwad', marathi: ['पिंपरी', 'चिंचवड'], english: ['pimpri', 'chinchwad', 'pcmc'] },
  { canonical: 'Dadar', marathi: ['दादर'], english: ['dadar'] },
  { canonical: 'Andheri', marathi: ['अंधेरी'], english: ['andheri'] },
  { canonical: 'Borivali', marathi: ['बोरिवली'], english: ['borivali'] },
  { canonical: 'Bandra', marathi: ['वांद्रे', 'बांद्रा'], english: ['bandra'] },
  { canonical: 'Dombivli', marathi: ['डोंबिवली'], english: ['dombivli'] },
  { canonical: 'Kalyan', marathi: ['कल्याण'], english: ['kalyan'] },
  { canonical: 'Vashi', marathi: ['वाशी'], english: ['vashi'] },
  { canonical: 'Navi Mumbai', marathi: ['नवी मुंबई'], english: ['navi mumbai'] },
  { canonical: 'Mumbai', marathi: ['मुंबई'], english: ['mumbai'] },
  { canonical: 'Pune', marathi: ['पुणे', 'पुण्या'], english: ['pune'] },
  { canonical: 'Thane', marathi: ['ठाणे', 'ठाण्या'], english: ['thane'] },
  { canonical: 'Nashik', marathi: ['नाशिक'], english: ['nashik', 'nasik'] },
  { canonical: 'Nagpur', marathi: ['नागपूर'], english: ['nagpur'] },
  { canonical: 'Kolhapur', marathi: ['कोल्हापूर'], english: ['kolhapur'] },
  { canonical: 'Chhatrapati Sambhajinagar', marathi: ['संभाजीनगर', 'औरंगाबाद'], english: ['sambhajinagar', 'aurangabad'] },
  { canonical: 'Solapur', marathi: ['सोलापूर'], english: ['solapur'] },
  { canonical: 'Satara', marathi: ['सातारा'], english: ['satara'] },
  { canonical: 'Sangli', marathi: ['सांगली'], english: ['sangli'] },
  { canonical: 'Jalgaon', marathi: ['जळगाव'], english: ['jalgaon'] },
  { canonical: 'Amravati', marathi: ['अमरावती'], english: ['amravati'] },
  { canonical: 'Ahmednagar', marathi: ['अहमदनगर', 'अहिल्यानगर'], english: ['ahmednagar', 'ahilyanagar'] },
  { canonical: 'Akola', marathi: ['अकोला'], english: ['akola'] },
  { canonical: 'Latur', marathi: ['लातूर'], english: ['latur'] },
  { canonical: 'Nanded', marathi: ['नांदेड'], english: ['nanded'] },
  { canonical: 'Ratnagiri', marathi: ['रत्नागिरी'], english: ['ratnagiri'] },
  { canonical: 'Panvel', marathi: ['पनवेल'], english: ['panvel'] },
];

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesAsciiPhrase(lowerText: string, phrase: string): boolean {
  const escaped = escapeRegExp(phrase.toLowerCase()).replace(/\s+/g, '\\s+');
  const pattern = new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, 'i');
  return pattern.test(lowerText);
}

export function extractMaharashtraLocation(rawText: string): string | null {
  const text = normalizeText(rawText);
  if (!text) return null;
  const lower = text.toLowerCase();

  for (const entry of MAHARASHTRA_LOCATIONS) {
    if (entry.marathi.some((term) => text.includes(term))) {
      return entry.canonical;
    }
    if (entry.english.some((term) => matchesAsciiPhrase(lower, term))) {
      return entry.canonical;
    }
  }
  return null;
}

export function mapSymptomByKeywords(rawText: string): LlmSymptomMapping {
  const text = normalizeText(rawText);
  const lower = text.toLowerCase();
  const extractedLocation = extractMaharashtraLocation(text);

  if (!text) {
    return {
      specialty: 'General Physician',
      extractedLocation: null,
      confidence: 0.4,
    };
  }

  let bestSpecialty: Specialty = 'General Physician';
  let bestScore = 0;

  for (const rule of SPECIALTY_RULES) {
    let hits = 0;
    for (const kw of rule.marathiKeywords) {
      if (text.includes(kw)) hits += 1;
    }
    for (const kw of rule.englishKeywords) {
      if (matchesAsciiPhrase(lower, kw)) hits += 1;
    }
    if (hits > 0) {
      const score = hits * (rule.weight ?? 1);
      if (score > bestScore) {
        bestScore = score;
        bestSpecialty = rule.specialty;
      }
    }
  }

  // Calibrated heuristic confidence for keyword-only fallback.
  const confidence =
    bestScore === 0
      ? 0.45
      : Number(Math.min(0.92, 0.72 + Math.min(bestScore - 1, 2) * 0.1).toFixed(2));

  return {
    specialty: bestSpecialty,
    extractedLocation,
    confidence,
  };
}

export function isValidSpecialty(value: unknown): value is Specialty {
  return typeof value === 'string' && (SPECIALTIES as readonly string[]).includes(value);
}

/**
 * Strictly parses and validates an LLM JSON response for symptom-to-specialty mapping.
 * Rejects anything outside the 9 allowed specialties and strips extraneous text
 * so no diagnostic or medication advice can ever pass through.
 */
export function parseSpecialtyMappingJson(rawContent: string): LlmSymptomMapping | null {
  if (!rawContent || typeof rawContent !== 'string') return null;

  const cleaned = rawContent
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();

  let jsonCandidate = cleaned;
  if (!jsonCandidate.startsWith('{')) {
    const start = jsonCandidate.indexOf('{');
    const end = jsonCandidate.lastIndexOf('}');
    if (start === -1 || end === -1 || end <= start) return null;
    jsonCandidate = jsonCandidate.slice(start, end + 1);
  }

  try {
    const parsed = JSON.parse(jsonCandidate) as Record<string, unknown>;
    if (!isValidSpecialty(parsed.specialty)) {
      return null;
    }

    const rawLocation = parsed.extractedLocation;
    const extractedLocation =
      typeof rawLocation === 'string' && rawLocation.trim().length > 0 && rawLocation.trim().toLowerCase() !== 'null'
        ? rawLocation.trim().slice(0, 64)
        : null;

    const rawConfidence = typeof parsed.confidence === 'number' ? parsed.confidence : 0.75;
    const confidence = Number(Math.min(1, Math.max(0, rawConfidence)).toFixed(2));

    return {
      specialty: parsed.specialty,
      extractedLocation,
      confidence,
    };
  } catch {
    return null;
  }
}
