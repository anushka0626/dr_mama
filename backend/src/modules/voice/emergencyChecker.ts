import { DEFAULT_EMERGENCY_MESSAGE_MR, EMERGENCY_NUMBER } from './constants.js';
import type { EmergencyCheckResult, Specialty } from './types.js';

interface EmergencyRule {
  category: 'chest_pain' | 'breathing' | 'fainting' | 'heavy_bleeding' | 'stroke';
  suggestedSpecialty: Specialty;
  marathiPatterns: RegExp[];
  englishPatterns: RegExp[];
  marathiMessage: string;
}

const EMERGENCY_RULES: EmergencyRule[] = [
  {
    category: 'chest_pain',
    suggestedSpecialty: 'Cardiologist',
    marathiPatterns: [
      /छातीत\s*(खूप|भयंकर|तीव्र|असह्य|अचानक)?\s*दुख/,
      /छाती\s*(खूप|अचानक)?\s*दुख/,
      /छातीवर\s*(खूप|जड)?\s*(दाब|ओझे|भार)/,
      /हृदयविकार/,
      /हार्ट\s*अटॅक/,
      /डाव्या\s*हातात\s*वेदना/,
    ],
    englishPatterns: [
      /\bchest\s+pain\b/i,
      /\bpain\s+in\s+(my\s+)?chest\b/i,
      /\bchest\s+tightness\b/i,
      /\bchest\s+pressure\b/i,
      /\bchhatit\s+.*dukh/i,
      /\bheart\s+attack\b/i,
      /\bcardiac\s+arrest\b/i,
    ],
    marathiMessage:
      'छातीत दुखणे किंवा दाब येणे हे गंभीर आणीबाणीचे लक्षण असू शकते! कृपया वेळ न घालवता ताबडतोब 108 वर कॉल करा आणि रुग्णवाहिका बोलवा.',
  },
  {
    category: 'breathing',
    suggestedSpecialty: 'General Physician',
    marathiPatterns: [
      /श्वास\s*(घ्यायला|घेण्यास|घेता)\s*(खूप\s*)?(त्रास|कठीण|अडचण)/,
      /श्वास\s*(अडक|थांब|कमी|लाग)/,
      /दम\s*(लाग|अडक|कोंड)/,
      /धाप\s*लाग/,
      /गुदमर/,
    ],
    englishPatterns: [
      /\b(can'?t|cannot|difficulty|trouble|hard\s+to)\s+breath(e|ing)\b/i,
      /\bshortness\s+of\s+breath\b/i,
      /\bbreathless(ness)?\b/i,
      /\bsuffocat(ing|ion)\b/i,
      /\bshwas\s+.*(tras|problem|nahi)/i,
    ],
    marathiMessage:
      'श्वास घ्यायला त्रास होणे हे आणीबाणीचे लक्षण असू शकते! कृपया ताबडतोब 108 वर कॉल करून वैद्यकीय मदत मागवा.',
  },
  {
    category: 'fainting',
    suggestedSpecialty: 'General Physician',
    marathiPatterns: [
      /बेशुद्ध/,
      /शुद्ध\s*(हरप|गेली|राहिली\s*नाही)/,
      /चक्कर\s*येऊन\s*पड/,
      /कोसळ/,
      /आकडी\s*ये/,
      /फिट\s*ये/,
    ],
    englishPatterns: [
      /\bfaint(ed|ing)?\b/i,
      /\bunconscious\b/i,
      /\bpassed\s+out\b/i,
      /\bblack(ed)?\s*out\b/i,
      /\bcollapsed\b/i,
      /\bseizure(s)?\b/i,
      /\bbeshuddha\b/i,
    ],
    marathiMessage:
      'बेशुद्ध होणे किंवा चक्कर येऊन पडणे हे आणीबाणीचे लक्षण असू शकते! कृपया ताबडतोब 108 वर कॉल करून रुग्णवाहिका बोलवा.',
  },
  {
    category: 'heavy_bleeding',
    suggestedSpecialty: 'General Physician',
    marathiPatterns: [
      /(खूप|भरपूर|जास्त|अति|सतत)\s*रक्त(स्त्राव|स्राव)?/,
      /रक्त\s*(थांबत\s*नाही|वाहत\s*आहे|येतच\s*आहे|गळत\s*आहे)/,
      /रक्ताची\s*उलटी/,
      /रक्तस्त्राव/,
      /रक्तस्राव/,
    ],
    englishPatterns: [
      /\b(heavy|severe|excessive|uncontrolled)\s+bleeding\b/i,
      /\bbleeding\s+(heavily|profusely|won'?t\s+stop|not\s+stopping)\b/i,
      /\bvomiting\s+blood\b/i,
      /\bcoughing\s+(up\s+)?blood\b/i,
      /\bkhup\s+rakta\b/i,
    ],
    marathiMessage:
      'खूप रक्तस्त्राव होणे हे आणीबाणीचे लक्षण असू शकते! कृपया ताबडतोब 108 वर कॉल करा आणि जवळच्या रुग्णालयात संपर्क साधा.',
  },
  {
    category: 'stroke',
    suggestedSpecialty: 'General Physician',
    marathiPatterns: [
      /चेहरा\s*(वाकडा|जड|ओढ)/,
      /तोंड\s*(वाकडे|वाकडं|ओढ)/,
      /(हात|पाय|अंग)\s*(लुळ|लुळे|लुळा|बधिर|न\s*चाल|कमकुवत|पडले|पडला)/,
      /बोलता\s*(येत\s*नाही|अडखळ|जमत\s*नाही)/,
      /पक्षाघात/,
      /अर्धांगवायू/,
      /पॅरालिसिस/,
      /स्ट्रोक/,
    ],
    englishPatterns: [
      /\bstroke\b/i,
      /\bparalys(is|ed)\b/i,
      /\bface\s+(is\s+)?droop(ing|ed)?\b/i,
      /\bslurred\s+speech\b/i,
      /\bsudden\s+(numbness|weakness)\b/i,
      /\bcan'?t\s+(speak|talk|move\s+(my\s+)?(arm|leg|hand))\b/i,
      /\bhalf\s+body\s+(numb|weak|paralyz)/i,
    ],
    marathiMessage:
      'अचानक चेहरा वाकडा होणे, बोलता न येणे किंवा हातपाय लुळे पडणे हे स्ट्रोकचे आणीबाणीचे लक्षण असू शकते! कृपया ताबडतोब 108 वर कॉल करा.',
  },
];

export function normalizeText(text: string): string {
  return text
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Deterministic Marathi + Minglish + English red-flag checker.
 * Always runs BEFORE any LLM call so emergencies are caught immediately and reliably.
 */
export function checkEmergency(rawText: string): EmergencyCheckResult {
  const text = normalizeText(rawText);
  if (!text) {
    return {
      isEmergency: false,
      emergencyNumber: null,
      emergencyMessageMr: null,
      matchedKeywords: [],
      suggestedSpecialty: null,
    };
  }

  const matchedKeywords: string[] = [];
  let firstMatchedRule: EmergencyRule | null = null;

  for (const rule of EMERGENCY_RULES) {
    for (const pattern of rule.marathiPatterns) {
      const match = text.match(pattern);
      if (match?.[0]) {
        matchedKeywords.push(match[0]);
        if (!firstMatchedRule) firstMatchedRule = rule;
      }
    }
    for (const pattern of rule.englishPatterns) {
      const match = text.match(pattern);
      if (match?.[0]) {
        matchedKeywords.push(match[0]);
        if (!firstMatchedRule) firstMatchedRule = rule;
      }
    }
  }

  if (!firstMatchedRule) {
    return {
      isEmergency: false,
      emergencyNumber: null,
      emergencyMessageMr: null,
      matchedKeywords: [],
      suggestedSpecialty: null,
    };
  }

  return {
    isEmergency: true,
    emergencyNumber: EMERGENCY_NUMBER,
    emergencyMessageMr: firstMatchedRule.marathiMessage || DEFAULT_EMERGENCY_MESSAGE_MR,
    matchedKeywords: Array.from(new Set(matchedKeywords)),
    suggestedSpecialty: firstMatchedRule.suggestedSpecialty,
  };
}
