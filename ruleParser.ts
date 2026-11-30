import type {
  BolsaathiExtraction,
  DailyInsightsResponse,
  LineItem,
  PaymentStatus,
  UiLanguage,
} from './src/types.ts';

interface TodayStatsInput {
  totalRevenue?: number;
  totalUdhaar?: number;
  recordCount?: number;
}

const DEVANAGARI_DIGITS: Record<string, string> = {
  '०': '0',
  '१': '1',
  '२': '2',
  '३': '3',
  '४': '4',
  '५': '5',
  '६': '6',
  '७': '7',
  '८': '8',
  '९': '9',
};

export function normalizeDigits(input: string): string {
  return input.replace(/[०-९]/g, (ch) => DEVANAGARI_DIGITS[ch] ?? ch);
}

const WORD_NUMBERS: Record<string, number> = {
  // English
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
  dozen: 12,
  // Hinglish / Marathi Roman
  shunya: 0,
  ek: 1,
  don: 2,
  do: 2,
  teen: 3,
  tin: 3,
  char: 4,
  chaar: 4,
  pach: 5,
  paanch: 5,
  saha: 6,
  chhah: 6,
  chhe: 6,
  saat: 7,
  sat: 7,
  aath: 8,
  ath: 8,
  nau: 9,
  nav: 9,
  daha: 10,
  das: 10,
  akara: 11,
  gyarah: 11,
  bara: 12,
  barah: 12,
  tera: 13,
  terah: 13,
  chauda: 14,
  chaudah: 14,
  pandhra: 15,
  pandrah: 15,
  sola: 16,
  solah: 16,
  satra: 17,
  satrah: 17,
  athra: 18,
  atharah: 18,
  ekonis: 19,
  unnis: 19,
  vees: 20,
  bees: 20,
  panchvis: 25,
  pachis: 25,
  pachchis: 25,
  tees: 30,
  tis: 30,
  chalis: 40,
  chaalis: 40,
  pannas: 50,
  pachas: 50,
  pachaas: 50,
  saath: 60,
  sath: 60,
  sattar: 70,
  ainshi: 80,
  assi: 80,
  navvad: 90,
  nabbe: 90,
  shambhar: 100,
  sau: 100,
  donshe: 200,
  dosau: 200,
  teenshe: 300,
  charshe: 400,
  pachshe: 500,
  paanchsau: 500,
  sahashe: 600,
  satshe: 700,
  athshe: 800,
  navshe: 900,
  dedhsau: 150,
  deedshe: 150,
  dhaisau: 250,
  adichshe: 250,
  barashe: 1200,
  pandhrashe: 1500,
  // Devanagari (Marathi & Hindi 0-100 + common hundreds)
  'शून्य': 0,
  'एक': 1,
  'दोन': 2,
  'दो': 2,
  'तीन': 3,
  'चार': 4,
  'पाच': 5,
  'पांच': 5,
  'सहा': 6,
  'छह': 6,
  'सात': 7,
  'आठ': 8,
  'नऊ': 9,
  'नौ': 9,
  'दहा': 10,
  'दस': 10,
  'अकरा': 11,
  'ग्यारह': 11,
  'बारा': 12,
  'बारह': 12,
  'तेरा': 13,
  'तेरह': 13,
  'चौदा': 14,
  'चौदह': 14,
  'पंधरा': 15,
  'पंद्रह': 15,
  'सोळा': 16,
  'सोलह': 16,
  'सतरा': 17,
  'सत्रह': 17,
  'अठरा': 18,
  'अठारह': 18,
  'एकोणीस': 19,
  'उन्नीस': 19,
  'वीस': 20,
  'बीस': 20,
  'एकवीस': 21,
  'इक्कीस': 21,
  'बावीस': 22,
  'बाईस': 22,
  'तेवीस': 23,
  'तेईस': 23,
  'चोवीस': 24,
  'चौबीस': 24,
  'पंचवीस': 25,
  'पच्चीस': 25,
  'तीस': 30,
  'पस्तीस': 35,
  'पैंतीस': 35,
  'चाळीस': 40,
  'चालीस': 40,
  'पंचेचाळीस': 45,
  'पैंतालीस': 45,
  'पन्नास': 50,
  'पचास': 50,
  'साठ': 60,
  'पासष्ट': 65,
  'पैंसठ': 65,
  'सत्तर': 70,
  'पंच्याहत्तर': 75,
  'पचहत्तर': 75,
  'ऐंशी': 80,
  'अस्सी': 80,
  'पंच्याऐंशी': 85,
  'पचासी': 85,
  'नव्वद': 90,
  'नब्बे': 90,
  'पंच्याण्णव': 95,
  'पचानवे': 95,
  'शंभर': 100,
  'सौ': 100,
  'शे': 100,
  'सव्वाशे': 125,
  'दीडशे': 150,
  'दोनशे': 200,
  'अडीचशे': 250,
  'तीनशे': 300,
  'साडेतीनशे': 350,
  'चारशे': 400,
  'साडेचारशे': 450,
  'पाचशे': 500,
  'सहाशे': 600,
  'सातशे': 700,
  'आठशे': 800,
  'नऊशे': 900,
  'अकराशे': 1100,
  'बाराशे': 1200,
  'तेराशे': 1300,
  'चौदाशे': 1400,
  'पंधराशे': 1500,
  'सोळाशे': 1600,
  'अठराशे': 1800,
};

const MULTIPLIERS: Record<string, number> = {
  hundred: 100,
  sau: 100,
  she: 100,
  'सौ': 100,
  'शे': 100,
  thousand: 1000,
  hajar: 1000,
  hazaar: 1000,
  'हजार': 1000,
  lakh: 100000,
  lac: 100000,
  'लाख': 100000,
};

const SURNAMES_AND_HONORIFICS = new Set([
  'patil',
  'kulkarni',
  'sharma',
  'shinde',
  'deshmukh',
  'joshi',
  'kadam',
  'jadhav',
  'more',
  'pawar',
  'sawant',
  'chavan',
  'mane',
  'gaikwad',
  'bhosale',
  'desai',
  'patel',
  'kumar',
  'verma',
  'singh',
  'gupta',
  'agarwal',
  'yadav',
  'khan',
  'shaikh',
  'ji',
  'bhau',
  'rao',
  'dada',
  'tai',
  'kaka',
  'mama',
  'saheb',
  'sir',
  'madam',
  'पाटील',
  'कुलकर्णी',
  'शिंदे',
  'देशमुख',
  'जोशी',
  'कदम',
  'जाधव',
  'मोरे',
  'पवार',
  'सावंत',
  'चव्हाण',
  'माने',
  'गायकवाड',
  'भोसले',
  'देसाई',
  'पटेल',
  'शर्मा',
  'कुमार',
  'वर्मा',
  'सिंग',
  'गुप्ता',
  'जी',
  'भाऊ',
  'राव',
  'दादा',
  'ताई',
  'काका',
  'मामा',
  'साहेब',
  'बाई',
  'सर',
]);

/**
 * Strips standalone words/phrases only on whitespace/punctuation boundaries so Devanagari
 * mid-word syllables (like "चे" inside "तांदळाचे") are NEVER deleted.
 */
function stripStandaloneTokens(text: string, words: string[]): string {
  if (!text) return '';
  const escaped = words
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .sort((a, b) => b.length - a.length);
  const pattern = new RegExp(
    `(^|[\\s,.;:!?()'"\\-/])(?:${escaped.join('|')})(?=$|[\\s,.;:!?()'"\\-/])`,
    'gi'
  );
  return text.replace(pattern, '$1').replace(/\s+/g, ' ').trim();
}

function resolveWordNumberToken(tok: string): number | null {
  if (tok in WORD_NUMBERS) return WORD_NUMBERS[tok];
  // Handle "<prefix>शे" like "एकशे" (100), "दोनशे" (200), "वीसशे"
  if (tok.endsWith('शे') && tok.length > 2) {
    const prefix = tok.slice(0, -2);
    if (prefix in WORD_NUMBERS) {
      return WORD_NUMBERS[prefix] * 100;
    }
  }
  return null;
}

/**
 * Converts mixed English/Marathi/Hindi number words + digits into a numeric value.
 * Handles e.g. "five hundred", "one hundred twenty", "2500", "पाचशे", "एकशे वीस", "पंधराशे", "don hazaar".
 */
export function parseNumberPhrase(raw: string): number | null {
  const cleaned = normalizeDigits(raw)
    .toLowerCase()
    .replace(/[₹,]/g, ' ')
    .replace(/-/g, ' ')
    .trim();
  if (!cleaned) return null;

  const pureNum = cleaned.match(/^\d+(?:\.\d+)?$/);
  if (pureNum) return Number(pureNum[0]);

  const tokens = cleaned.split(/\s+/).filter(Boolean);
  let total = 0;
  let current = 0;
  let foundAny = false;

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (/^\d+(?:\.\d+)?$/.test(tok)) {
      current += Number(tok);
      foundAny = true;
      continue;
    }

    if (tok === 'and' || tok === 'ani' || tok === 'aur' || tok === 'आणि' || tok === 'और') {
      if (foundAny) continue;
      return null;
    }

    if (tok === 'half' || tok === 'ardha' || tok === 'aadha' || tok === 'अर्धा' || tok === 'आधा') {
      current += 0.5;
      foundAny = true;
      continue;
    }

    const mappedWord = resolveWordNumberToken(tok);
    if (mappedWord !== null) {
      if (mappedWord === 100 && current > 0) {
        current *= 100;
      } else {
        current += mappedWord;
      }
      foundAny = true;
      continue;
    }

    if (tok in MULTIPLIERS) {
      const mult = MULTIPLIERS[tok];
      if (current === 0) current = 1;
      if (mult >= 1000) {
        total += current * mult;
        current = 0;
      } else {
        current *= mult;
      }
      foundAny = true;
      continue;
    }

    if (foundAny) break;
    return null;
  }

  if (!foundAny) return null;
  const result = total + current;
  return Number.isFinite(result) ? Math.round(result * 100) / 100 : null;
}

function isStandaloneNumberToken(tok: string): boolean {
  const clean = normalizeDigits(tok).toLowerCase().replace(/[₹,.:;!?()]/g, '').trim();
  if (!clean) return false;
  if (/^\d+(?:\.\d+)?$/.test(clean)) return true;
  if (resolveWordNumberToken(clean) !== null) return true;
  if (clean in MULTIPLIERS) return true;
  return false;
}

function parseAmountFromTokens(segment: string): number | null {
  const norm = normalizeDigits(segment).trim();
  const rupeeMatch = norm.match(/(?:₹|rs\.?|inr)\s*([0-9]+(?:\.[0-9]+)?)/i);
  if (rupeeMatch) return Number(rupeeMatch[1]);

  const trailingDigits = norm.match(/(\d+(?:\.\d+)?)\s*(?:rupaye|rupees|rs|₹|रुपये|रुपया|\/-)?\s*$/i);
  if (trailingDigits) return Number(trailingDigits[1]);

  const words = norm.split(/\s+/);
  for (let start = 0; start < words.length; start++) {
    const slice = words.slice(start).join(' ');
    const parsed = parseNumberPhrase(slice);
    if (parsed !== null && parsed > 0) {
      return parsed;
    }
  }
  return null;
}

function getTodayIstDate(): Date {
  const istStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  const [y, m, d] = istStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function toIsoDate(utcDate: Date): string {
  return utcDate.toISOString().slice(0, 10);
}

function addDaysUtc(base: Date, days: number): Date {
  const next = new Date(base.getTime());
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

const MONTH_MAP: Record<string, number> = {
  jan: 0,
  january: 0,
  'जानेवारी': 0,
  'जनवरी': 0,
  feb: 1,
  february: 1,
  'फेब्रुवारी': 1,
  'फरवरी': 1,
  mar: 2,
  march: 2,
  'मार्च': 2,
  apr: 3,
  april: 3,
  'एप्रिल': 3,
  'अप्रैल': 3,
  may: 4,
  'मे': 4,
  'मई': 4,
  jun: 5,
  june: 5,
  'जून': 5,
  jul: 6,
  july: 6,
  'जुलै': 6,
  'जुलाई': 6,
  aug: 7,
  august: 7,
  'ऑगस्ट': 7,
  'अगस्त': 7,
  sep: 8,
  sept: 8,
  september: 8,
  'सप्टेंबर': 8,
  'सितंबर': 8,
  oct: 9,
  october: 9,
  'ऑक्टोबर': 9,
  'अक्टूबर': 9,
  nov: 10,
  november: 10,
  'नोव्हेंबर': 10,
  'नवंबर': 10,
  dec: 11,
  december: 11,
  'डिसेंबर': 11,
  'दिसंबर': 11,
};

export function extractDeliveryDate(text: string): { deliveryDate: string; cleanedText: string } {
  const working = normalizeDigits(text);
  const todayUtc = getTodayIstDate();

  const isoMatch = working.match(
    /(?:delivery|deliver|deliver on|due|डिलिव्हरी|डिलीवरी|द्यायचे|देना)?\s*\b(\d{4}-\d{2}-\d{2})\b(?:\s*(?:delivery|deliver|डिलिव्हरी|डिलीवरी))?/i
  );
  if (isoMatch) {
    return {
      deliveryDate: isoMatch[1],
      cleanedText: working.replace(isoMatch[0], ' ').replace(/\s+/g, ' ').trim(),
    };
  }

  const dmyMatch = working.match(
    /(?:delivery|deliver|deliver on|on|due|डिलिव्हरी|डिलीवरी)?\s*\b(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?\b(?:\s*(?:delivery|deliver|डिलिव्हरी|डिलीवरी))?/i
  );
  if (
    dmyMatch &&
    Number(dmyMatch[1]) >= 1 &&
    Number(dmyMatch[1]) <= 31 &&
    Number(dmyMatch[2]) >= 1 &&
    Number(dmyMatch[2]) <= 12
  ) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]) - 1;
    let year = dmyMatch[3] ? Number(dmyMatch[3]) : todayUtc.getUTCFullYear();
    if (year < 100) year += 2000;
    const candidate = new Date(Date.UTC(year, month, day));
    if (!Number.isNaN(candidate.getTime())) {
      return {
        deliveryDate: toIsoDate(candidate),
        cleanedText: working.replace(dmyMatch[0], ' ').replace(/\s+/g, ' ').trim(),
      };
    }
  }

  const monthKeys = Object.keys(MONTH_MAP).join('|');
  const dayMonthRegex = new RegExp(
    `(?:^|\\s)(?:delivery|deliver|deliver on|due|on|डिलिव्हरी|डिलीवरी|तारीख)?\\s*(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${monthKeys})(?:\\s+(\\d{4}))?(?:\\s*(?:delivery|deliver|डिलिव्हरी|डिलीवरी|ला|को))?(?=$|\\s|[,.!?])`,
    'i'
  );
  const dmMatch = working.match(dayMonthRegex);
  if (dmMatch) {
    const day = Number(dmMatch[1]);
    const month = MONTH_MAP[dmMatch[2].toLowerCase()];
    if (month !== undefined && day >= 1 && day <= 31) {
      let year = dmMatch[3] ? Number(dmMatch[3]) : todayUtc.getUTCFullYear();
      let candidate = new Date(Date.UTC(year, month, day));
      if (!dmMatch[3] && candidate < addDaysUtc(todayUtc, -30)) {
        year += 1;
        candidate = new Date(Date.UTC(year, month, day));
      }
      return {
        deliveryDate: toIsoDate(candidate),
        cleanedText: working.replace(dmMatch[0], ' ').replace(/\s+/g, ' ').trim(),
      };
    }
  }

  const monthDayRegex = new RegExp(
    `(?:^|\\s)(?:delivery|deliver|deliver on|due|on|डिलिव्हरी|डिलीवरी)?\\s*(${monthKeys})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:[,\\s]+(\\d{4}))?(?:\\s*(?:delivery|deliver|डिलिव्हरी|डिलीवरी))?(?=$|\\s|[,.!?])`,
    'i'
  );
  const mdMatch = working.match(monthDayRegex);
  if (mdMatch) {
    const month = MONTH_MAP[mdMatch[1].toLowerCase()];
    const day = Number(mdMatch[2]);
    if (month !== undefined && day >= 1 && day <= 31) {
      const year = mdMatch[3] ? Number(mdMatch[3]) : todayUtc.getUTCFullYear();
      const candidate = new Date(Date.UTC(year, month, day));
      return {
        deliveryDate: toIsoDate(candidate),
        cleanedText: working.replace(mdMatch[0], ' ').replace(/\s+/g, ' ').trim(),
      };
    }
  }

  const relativePatterns: Array<{ regex: RegExp; offsetDays: number }> = [
    {
      regex: /(?:^|\s)(?:delivery|deliver|डिलिव्हरी|डिलीवरी)?\s*(?:day after tomorrow|parso|परवा|परसों)(?:\s*(?:delivery|deliver|डिलिव्हरी|डिलीवरी))?(?=$|\s|[,.!?])/i,
      offsetDays: 2,
    },
    {
      regex: /(?:^|\s)(?:delivery|deliver|डिलिव्हरी|डिलीवरी)?\s*(?:tomorrow|udya|udhya|उद्या)(?:\s*(?:delivery|deliver|डिलिव्हरी|डिलीवरी))?(?=$|\s|[,.!?])/i,
      offsetDays: 1,
    },
    {
      regex: /(?:^|\s)(?:(?:delivery|deliver|डिलिव्हरी|डिलीवरी)\s*(?:kal|कल)|(?:kal|कल)\s*(?:delivery|deliver|डिलिव्हरी|डिलीवरी))(?=$|\s|[,.!?])/i,
      offsetDays: 1,
    },
    {
      regex: /(?:^|\s)(?:delivery|deliver|डिलिव्हरी|डिलीवरी)?\s*(?:today|aaj|आज)(?:\s*(?:delivery|deliver|डिलिव्हरी|डिलीवरी))?(?=$|\s|[,.!?])/i,
      offsetDays: 0,
    },
    {
      regex: /(?:^|\s)(?:delivery|deliver|डिलिव्हरी|डिलीवरी)?\s*(?:next week|पुढच्या आठवड्यात|अगले हफ्ते)(?:\s*(?:delivery|deliver|डिलिव्हरी|डिलीवरी))?(?=$|\s|[,.!?])/i,
      offsetDays: 7,
    },
  ];

  for (const pat of relativePatterns) {
    const m = working.match(pat.regex);
    if (m) {
      if (pat.offsetDays === 0 && /\b(hisaab|hisob|summary|total|kitna)\b|हिशोब|हिसाब|किती/i.test(working)) {
        continue;
      }
      return {
        deliveryDate: toIsoDate(addDaysUtc(todayUtc, pat.offsetDays)),
        cleanedText: working.replace(m[0], ' ').replace(/\s+/g, ' ').trim(),
      };
    }
  }

  return { deliveryDate: '', cleanedText: working };
}

export function extractAdvancePaid(text: string): { advancePaid: number; cleanedText: string } {
  const norm = normalizeDigits(text);
  const advBefore = norm.match(
    /(?:^|\s)(?:advance\s*paid|advance|adv|bayana|deposit|अ‍ॅडव्हान्स|अडव्हान्स|आगाऊ|एडवांस|बयाना)\s*(?:of|rs\.?|₹|:|=)?\s*([a-zA-Z0-9\u0900-\u097F.,\s]{1,36}?)(?=\s*(?:rupaye|rupees|rs|₹|रुपये|रुपया|,|\.|delivery|deliver|डिलिव्हरी|डिलीवरी|pending|paid|udhaar|udhari|$))/i
  );

  if (advBefore) {
    const val = parseNumberPhrase(advBefore[1]);
    if (val !== null && val > 0) {
      let cleaned = norm.replace(advBefore[0], ' ').replace(/\s+/g, ' ').trim();
      cleaned = cleaned.replace(/^(?:rupaye|rupees|rs\.?|₹|रुपये|रुपया)\b\s*/i, '').trim();
      return {
        advancePaid: val,
        cleanedText: cleaned,
      };
    }
  }

  const advAfter = norm.match(
    /(\d+(?:\.\d+)?|[a-zA-Z\u0900-\u097F]+(?:\s+[a-zA-Z\u0900-\u097F]+){0,2})\s*(?:rupaye|rupees|rs|₹|रुपये)?\s*(?:advance|adv|अ‍ॅडव्हान्स|अडव्हान्स|आगाऊ|एडवांस)(?=$|\s|[,.!?])/i
  );
  if (advAfter) {
    const val = parseNumberPhrase(advAfter[1]);
    if (val !== null && val > 0) {
      return {
        advancePaid: val,
        cleanedText: norm.replace(advAfter[0], ' ').replace(/\s+/g, ' ').trim(),
      };
    }
  }

  return { advancePaid: 0, cleanedText: norm };
}

function detectLanguageLabel(text: string, uiLanguage: UiLanguage): string {
  if (/[\u0900-\u097F]/.test(text)) {
    if (/(आहे|नावावर|करा|उद्या|घ्या|रुपये|तांदूळ|साखर|डिलिव्हरी|ठेवा|नोंद|किती)/.test(text)) {
      return 'Marathi';
    }
    return uiLanguage === 'मराठी' ? 'Marathi' : 'Hindi';
  }
  if (/\b(kara|theva|ahe|udya|nond|hisaab|ke naam|rupaye|udhaar|baaki|kilo|likho)\b/i.test(text)) {
    return uiLanguage === 'मराठी' ? 'Marathi' : 'Hinglish';
  }
  return uiLanguage === 'मराठी' ? 'Marathi' : uiLanguage === 'हिंदी' ? 'Hindi' : 'English';
}

function formatReadableDate(iso: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (Number.isNaN(dt.getTime())) return iso;
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(dt);
}

function buildConfirmationMessage(
  draft: Omit<BolsaathiExtraction, 'spokenConfirmation'>,
  uiLanguage: UiLanguage,
  isUpdate: boolean
): string {
  const itemsStr = draft.items.map((i) => `${i.name} (${i.qty})`).join(', ');
  const advance = Number(draft.advancePaid) || 0;
  const pending =
    draft.paymentStatus === 'Paid' ? 0 : Math.max(0, draft.totalAmount - advance);
  const deliveryStr = draft.deliveryDate ? formatReadableDate(draft.deliveryDate) : '';

  if (uiLanguage === 'मराठी') {
    const parts = [
      `${draft.customerName} यांच्यासाठी ${itemsStr}, एकूण ${draft.totalAmount} रुपये`,
    ];
    if (advance > 0) {
      parts.push(`अ‍ॅडव्हान्स ${advance} रुपये, बाकी ${pending} रुपये`);
    } else if (draft.paymentStatus === 'Pending (Udhaar)') {
      parts.push(`उधारी बाकी ${pending} रुपये`);
    } else {
      parts.push('पूर्ण जमा');
    }
    if (deliveryStr) {
      parts.push(`डिलिव्हरी ${deliveryStr}`);
    }
    return `${parts.join(', ')}. ${isUpdate ? 'बदल जतन करायचे का? "हो" म्हणा किंवा Save दाबा.' : 'सेव्ह करायचे का? "हो" म्हणा किंवा Save दाबा.'}`;
  }

  if (uiLanguage === 'हिंदी') {
    const parts = [`${draft.customerName} के लिए ${itemsStr}, कुल ${draft.totalAmount} रुपये`];
    if (advance > 0) {
      parts.push(`एडवांस ${advance} रुपये, बाकी ${pending} रुपये`);
    } else if (draft.paymentStatus === 'Pending (Udhaar)') {
      parts.push(`उधार बाकी ${pending} रुपये`);
    } else {
      parts.push('जमा हो गया');
    }
    if (deliveryStr) {
      parts.push(`डिलीवरी ${deliveryStr}`);
    }
    return `${parts.join(', ')}। सेव करें? "हाँ" बोलें या Save दबाएँ।`;
  }

  const parts = [`Draft for ${draft.customerName}: ${itemsStr}, total ₹${draft.totalAmount}`];
  if (advance > 0) {
    parts.push(`advance ₹${advance}, pending ₹${pending}`);
  } else {
    parts.push(`status ${draft.paymentStatus}`);
  }
  if (deliveryStr) {
    parts.push(`delivery ${deliveryStr}`);
  }
  return `${parts.join(', ')}. Say "Yes" or tap Confirm & Save.`;
}

function parseItemClause(clause: string): LineItem | null {
  let clean = stripStandaloneTokens(normalizeDigits(clause), [
    'likho',
    'lixo',
    'record',
    'add',
    'please',
    'bill',
    'order',
    'hai',
    'ahe',
    'kara',
    'karo',
    'theva',
    'लिहा',
    'लिखो',
    'जोडो',
    'करा',
  ]);

  if (!clean) return null;

  // Detect per-unit pricing marker ("each", "per", "pratyek", "प्रत्येकी", "@")
  const hasEachMarker =
    /(?:^|\s)(?:each|per\s*(?:piece|pc|item|kg|unit)?|pratyek|प्रत्येकी|एकाचा|@)(?=$|\s|[,.!?])/i.test(
      clean
    );
  clean = stripStandaloneTokens(clean, ['each', 'per', 'pratyek', 'प्रत्येकी', 'एकाचा', 'ek ka']);
  clean = clean.replace(/@/g, ' ').replace(/\s+/g, ' ').trim();

  // 1. Extract explicit quantity + unit (supports English, Hindi & Marathi number words; safe for Devanagari boundaries)
  const qtyRegex =
    /(?:^|\s)(\d+(?:\.\d+)?|half|ardha|aadha|अर्धा|आधा|one|two|three|four|five|six|seven|eight|nine|ten|dozen|ek|don|do|teen|tin|char|chaar|pach|paanch|saha|saat|aath|nau|daha|das|एक|दोन|दो|तीन|चार|पाच|पांच|सहा|सात|आठ|नऊ|दहा|दस)\s*(kg|kilo|kilogram|g|gm|gram|l|ltr|liter|litre|ml|pcs|pc|piece|pieces|packet|pkt|packets|box|dozen|bottle|bottles|plate|plates|nag|किलो|ग्राम|लिटर|लीटर|नग|डझन|पॅकेट|प्लेट)(?=$|\s|[,.!?])/i;

  let qty = '1';
  let numericQty = 1;
  const qtyMatch = clean.match(qtyRegex);
  if (qtyMatch) {
    const numQty = parseNumberPhrase(qtyMatch[1]);
    numericQty = numQty !== null && numQty > 0 ? numQty : 1;
    qty = `${numQty !== null ? numQty : qtyMatch[1]} ${qtyMatch[2]}`.trim();
    clean = clean.replace(qtyMatch[0], ' ').replace(/\s+/g, ' ').trim();
  }

  // 2. Extract price cleanly
  let price = 0;
  const rupeeExplicit = clean.match(
    /(?:₹|rs\.?|inr)\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*(?:\/-|\s*(?:rupaye|rupees|rs\.?|₹|रुपये|रुपया)(?=$|\s|[,.!?]))/i
  );
  if (rupeeExplicit) {
    price = Number(rupeeExplicit[1] || rupeeExplicit[2]) || 0;
    clean = clean.replace(rupeeExplicit[0], ' ').replace(/\s+/g, ' ').trim();
  } else {
    // Also check "<number-words> rupees/रुपये" anywhere (e.g. "बाराशे रुपये २ कुर्ते")
    const wordRupeeMatch = clean.match(
      /([a-zA-Z\u0900-\u097F]+(?:\s+[a-zA-Z\u0900-\u097F]+){0,3})\s*(?:rupaye|rupees|rs\.?|₹|रुपये|रुपया)(?=$|\s|[,.!?])/i
    );
    if (wordRupeeMatch) {
      const candidateTokens = wordRupeeMatch[1].trim().split(/\s+/);
      let matchedWordPrice: number | null = null;
      let matchedSliceStart = 0;
      for (let s = 0; s < candidateTokens.length; s++) {
        const sub = candidateTokens.slice(s).join(' ');
        const parsed = parseNumberPhrase(sub);
        if (parsed !== null && parsed > 0) {
          matchedWordPrice = parsed;
          matchedSliceStart = s;
          break;
        }
      }
      if (matchedWordPrice !== null) {
        price = matchedWordPrice;
        const phraseToStrip = `${candidateTokens.slice(matchedSliceStart).join(' ')}`;
        const fullStrip = new RegExp(
          `${phraseToStrip.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*(?:rupaye|rupees|rs\\.?|₹|रुपये|रुपया)`,
          'i'
        );
        clean = clean.replace(fullStrip, ' ').replace(/\s+/g, ' ').trim();
      }
    }
  }
  if (price === 0) {
    const trailingNum = clean.match(/(?:^|\s)(\d+(?:\.\d+)?)\s*$/);
    if (trailingNum) {
      price = Number(trailingNum[1]) || 0;
      clean = clean.slice(0, trailingNum.index).trim();
    } else {
      // Try trailing number words (e.g. "rice one hundred twenty rupees" or "पाचशे रुपये")
      const cleanNoCurr = stripStandaloneTokens(clean, [
        'rupaye',
        'rupees',
        'rs',
        'inr',
        'रुपये',
        'रुपया',
      ]);
      const tokens = cleanNoCurr.split(/\s+/).filter(Boolean);
      for (let idx = 0; idx < tokens.length; idx++) {
        // Avoid interpreting leading qty number word ("two") as price when words follow it
        if (idx === 0 && tokens.length > 1 && isStandaloneNumberToken(tokens[0])) {
          const restParsed = parseNumberPhrase(tokens.slice(1).join(' '));
          if (restParsed !== null) continue;
          if (!isStandaloneNumberToken(tokens[1])) continue;
        }
        const candidateSlice = tokens.slice(idx).join(' ');
        // Ensure entire remaining slice (after stripping currency) is a number phrase
        const candidateTokens = candidateSlice.split(/\s+/);
        let validPhrase = true;
        for (const ct of candidateTokens) {
          if (
            !isStandaloneNumberToken(ct) &&
            !['and', 'ani', 'aur', 'आणि', 'और', 'half', 'ardha', 'aadha', 'अर्धा', 'आधा'].includes(
              ct.toLowerCase()
            )
          ) {
            validPhrase = false;
            break;
          }
        }
        if (!validPhrase) continue;

        const parsed = parseNumberPhrase(candidateSlice);
        if (parsed !== null && parsed > 0) {
          price = parsed;
          clean = tokens.slice(0, idx).join(' ').trim();
          break;
        }
      }
    }
  }

  // 3. Clean ONLY standalone connectors/currency words (preserve all item words word-for-word)
  clean = stripStandaloneTokens(clean, [
    'rupaye',
    'rupees',
    'rs',
    'inr',
    'ka',
    'ki',
    'ke',
    'chi',
    'cha',
    'che',
    'for',
    'price',
    'rate',
    'cost',
    'delivery',
    'deliver',
    'रुपये',
    'रुपया',
    'चे',
    'चा',
    'ची',
    'डिलिव्हरी',
    'डिलीवरी',
  ]);
  clean = clean.replace(/^[-,.:;\s]+|[-,.:;\s]+$/g, '').replace(/\s+/g, ' ').trim();

  // 4. If qty wasn't matched with a unit, check for leading digit OR leading word count like "2 shirt" / "two shirt"
  if (qty === '1' && clean) {
    const leadingDigit = clean.match(/^(\d+(?:\.\d+)?)\s+([^\d].+)$/);
    if (leadingDigit) {
      numericQty = Number(leadingDigit[1]) || 1;
      qty = leadingDigit[1];
      clean = leadingDigit[2].trim();
    } else {
      const cleanTokens = clean.split(/\s+/);
      if (cleanTokens.length >= 2) {
        const wordNum = parseNumberPhrase(cleanTokens[0]);
        if (wordNum !== null && wordNum > 0 && wordNum <= 100 && !isStandaloneNumberToken(cleanTokens[1])) {
          numericQty = wordNum;
          qty = String(wordNum);
          clean = cleanTokens.slice(1).join(' ').trim();
        }
      }
    }
  }

  // Multiply unit price when user explicitly said "each" / "per" / "प्रत्येकी"
  if (hasEachMarker && price > 0 && numericQty > 1) {
    price = Math.round(price * numericQty * 100) / 100;
  }

  if (!clean && price <= 0) return null;
  return {
    name: clean || 'Order Item',
    qty,
    price,
  };
}

/**
 * Splits space-separated multiple items like "2 shirt 500 1 pant 800" into separate item clauses
 * while preserving explicit comma/and separators.
 */
function splitIntoItemClauses(itemsPart: string): string[] {
  const primary = itemsPart
    .split(/[,+;]|\b(?:aur|ani|and)\b|आणि|और/i)
    .map((s) => s.trim())
    .filter(Boolean);

  const result: string[] = [];
  for (const seg of primary) {
    // Split ONLY after an item-word + price pair (never after a leading quantity digit like "2 shirt 1500")
    const sub = seg
      .replace(
        /([^\s\d₹]+\s+(?:₹\s*)?\d+(?:\.\d+)?(?:\s*(?:rupaye|rupees|rs\.?|₹|रुपये|रुपया|each|प्रत्येकी))?)\s+(?=(?:[a-zA-Z\u0900-\u097F]+|\d+)\s+.+?\d)/gi,
        '$1||'
      )
      .split('||')
      .map((s) => s.trim())
      .filter(Boolean);

    result.push(...(sub.length > 0 ? sub : [seg]));
  }
  return result;
}

export function parseOrderLocally(params: {
  text: string;
  existingDraft?: BolsaathiExtraction | null;
  uiLanguage?: UiLanguage;
  todayStats?: TodayStatsInput;
}): BolsaathiExtraction {
  const uiLanguage: UiLanguage = params.uiLanguage || 'English';
  const rawText = (params.text || '').trim();
  const normalized = normalizeDigits(rawText);
  const lower = normalized.toLowerCase();
  const existing = params.existingDraft || null;

  // 1. Handle explicit "Yes / हो / होय / Save karo" when a draft is open
  const isYesConfirm =
    /^(?:yes|yeah|yep|yup|ok|okay|save|save it|save karo|confirm|confirm karo|pakka|pakka karo|record it|done|ho|hoy|haan|han|ji|thik hai|theek hai|हो|होय|हां|हाँ|जी|नक्की|पक्का|सेव्ह करा|ठीक आहे|बरोबर)[.!?\s]*$/i.test(
      lower
    );

  if (existing && isYesConfirm) {
    const confirmMsg =
      uiLanguage === 'मराठी'
        ? `${existing.customerName} यांची नोंद सेव्ह होत आहे.`
        : uiLanguage === 'हिंदी'
          ? `${existing.customerName} का बिल सेव हो रहा है।`
          : `Saving order for ${existing.customerName}.`;
    return {
      ...existing,
      intent: 'UPDATE_DRAFT',
      confirmSave: true,
      transcript: rawText,
      spokenConfirmation: confirmMsg,
      parserMode: 'local-rules',
      notice: 'Using offline smart parser (no API key needed).',
    };
  }

  // 2. Delete Last intent
  if (
    /(delete last|undo last|remove last|last entry delete|pichla hisaab hatao|pichla bill hatao|shevatchi nond|शेवटची नोंद|मागील बिल काढा|पिछला बिल हटाओ)/i.test(
      lower
    )
  ) {
    return {
      intent: 'DELETE_LAST',
      customerName: '',
      phone: '',
      items: [],
      totalAmount: 0,
      advancePaid: 0,
      deliveryDate: '',
      paymentStatus: 'Paid',
      detectedLanguage: detectLanguageLabel(rawText, uiLanguage),
      spokenConfirmation:
        uiLanguage === 'मराठी'
          ? 'शेवटची नोंद काढली आहे.'
          : uiLanguage === 'हिंदी'
            ? 'पिछली एंट्री हटा दी गई है।'
            : 'Removed the last saved entry.',
      transcript: rawText,
      confirmSave: false,
      parserMode: 'local-rules',
      notice: 'Using offline smart parser (no API key needed).',
    };
  }

  // 3. Daily Summary intent
  if (
    /(aaj ka total|aaj ka hisaab|today'?s summary|today summary|आजचा हिशोब|आजचे एकूण|kitna hua|किती झाले|total revenue|aaj kitna)/i.test(
      lower
    )
  ) {
    const rev = Number(params.todayStats?.totalRevenue) || 0;
    const udh = Number(params.todayStats?.totalUdhaar) || 0;
    const cnt = Number(params.todayStats?.recordCount) || 0;
    const summaryMsg =
      uiLanguage === 'मराठी'
        ? `आजचा एकूण हिशोब: ${cnt} नोंदी, जमा रक्कम ${rev} रुपये आणि उधारी बाकी ${udh} रुपये आहे.`
        : uiLanguage === 'हिंदी'
          ? `आज का कुल हिसाब: ${cnt} बिल, प्राप्त राशि ${rev} रुपये और उधार बाकी ${udh} रुपये है।`
          : `Today's summary: ${cnt} records, ₹${rev} collected, and ₹${udh} pending Udhaar.`;

    return {
      intent: 'DAILY_SUMMARY',
      customerName: '',
      phone: '',
      items: [],
      totalAmount: 0,
      advancePaid: 0,
      deliveryDate: '',
      paymentStatus: 'Paid',
      detectedLanguage: detectLanguageLabel(rawText, uiLanguage),
      spokenConfirmation: summaryMsg,
      transcript: rawText,
      confirmSave: false,
      parserMode: 'local-rules',
      notice: 'Using offline smart parser (no API key needed).',
    };
  }

  // Extract phone, delivery_date, advance_paid, and payment status first
  let working = normalized;
  let phone = '';
  const phoneMatch = working.match(/(?:\+91[\s-]?)?([6-9]\d{9})\b/);
  if (phoneMatch) {
    phone = phoneMatch[1];
    working = working.replace(phoneMatch[0], ' ').replace(/\s+/g, ' ').trim();
  }

  const { deliveryDate, cleanedText: afterDateText } = extractDeliveryDate(working);
  working = afterDateText;

  const { advancePaid, cleanedText: afterAdvText } = extractAdvancePaid(working);
  working = afterAdvText;

  // Detect explicit total if mentioned: "total 1500", "एकूण १५००"
  let explicitTotal = 0;
  const totalMatch = working.match(
    /(?:^|\s)(?:total|ekun|kul|एकूण|कुल)\s*(?:amount|bill|रक्कम|बिल)?\s*(?:is|hai|ahe|₹|rs\.?)?\s*([a-zA-Z0-9\u0900-\u097F.,\s]{1,28}?)(?=\s*(?:rupaye|rupees|rs|₹|रुपये|,|$))/i
  );
  if (totalMatch) {
    const parsedTot = parseNumberPhrase(totalMatch[1]);
    if (parsedTot !== null && parsedTot > 0) {
      explicitTotal = parsedTot;
      working = working.replace(totalMatch[0], ' ').replace(/\s+/g, ' ').trim();
    }
  }

  // Payment status detection (including negated payment phrases like "पैसे दिले नाहीत" / "not paid")
  const hasNegatedPaid =
    /\b(not paid|unpaid|nahi diya|nahi diye|nahi mile|dile nahi|dile nahit)\b|पैसे दिले नाहीत|पैसे दिले नाही|दिले नाहीत|दिले नाही|नहीं दिए|नहीं दिया|बाकी आहे|बाकी ठेवा/i.test(
      working
    );
  const hasPendingWord =
    hasNegatedPaid ||
    /\b(pending|udhaar|udhari|baaki|baki|credit|due|unpaid)\b|(?:^|\s)(?:उधार|उधारी|बाकी)(?=$|\s|[,.!?])/i.test(
      working
    );
  const hasPaidWord =
    !hasNegatedPaid &&
    (/\b(paid|cash|upi|jama|mil gaye|mila|full paid)\b|(?:^|\s)(?:रोख|पूर्ण पैसे|जमा|मिळाले)(?=$|\s|[,.!?])/i.test(
      working
    ));

  // Strip payment negation phrases cleanly before individual tokens
  working = working
    .replace(
      /(?:^|\s)(?:पैसे दिले नाहीत|पैसे दिले नाही|दिले नाहीत|दिले नाही|नहीं दिए|नहीं दिया|बाकी आहे|बाकी ठेवा|not paid|dile nahit|dile nahi|nahi diye|nahi diya|mil gaye|full paid)(?=$|\s|[,.!?])/gi,
      ' '
    )
    .replace(/\s+/g, ' ')
    .trim();

  working = stripStandaloneTokens(working, [
    'status',
    'payment',
    'paid',
    'hai',
    'ahe',
    'pending',
    'udhaar',
    'udhari',
    'baaki',
    'baki',
    'credit',
    'due',
    'cash',
    'upi',
    'jama',
    'theva',
    'kara',
    'karo',
    'उधार',
    'उधारी',
    'बाकी',
    'रोख',
    'जमा',
    'ठेवा',
    'करा',
    'आहे',
    'स्टेटस',
  ]);

  // Mid-sentence self-correction ONLY when followed by a meaningful replacement item/amount (not payment negation)
  if (
    !existing &&
    !hasNegatedPaid &&
    /(?:^|\s)(?:nahi|nahin|नाही|नहीं)(?=$|\s|,)/i.test(working)
  ) {
    const corrParts = working.split(/(?:^|\s)(?:nahi|nahin|नाही|नहीं)(?=$|\s|,)/i);
    const tail = (corrParts[corrParts.length - 1] || '').trim();
    if (corrParts.length > 1 && tail.length >= 3 && /\d/.test(tail)) {
      working = tail;
    }
  }

  // Decide carefully whether the user is updating the currently open draft OR dictating a brand-new order.
  // Never hijack a new customer's order just because it mentions "paid", "pending", "advance", or "delivery".
  const startsWithUpdateKeyword =
    /^(?:nahi|nahin|isme|add|change|update|make|set|नाही|नहीं|यामध्ये|याच्यात|बदला|अजून)\b/i.test(
      rawText.trim()
    );
  const looksLikeFieldOnlyUpdate =
    Boolean(existing) &&
    working.split(/\s+/).filter(Boolean).length <= 3 &&
    (advancePaid > 0 || Boolean(deliveryDate) || hasPendingWord || hasPaidWord) &&
    !/\d{2,}/.test(working);

  const isDraftModification =
    Boolean(existing) &&
    (startsWithUpdateKeyword || looksLikeFieldOnlyUpdate) &&
    !/\b(ke naam|यांच्या नावावर|for customer)\b/i.test(rawText);

  if (existing && isDraftModification) {
    const nextItems = [...existing.items];
    const cleanedMod = working
      .replace(/^(?:nahi|nahin|isme|add|change|update|make|set|नाही|नहीं|यामध्ये|याच्यात|बदला|अजून)\b[,\s]*/i, '')
      .trim();

    if (cleanedMod.length > 1) {
      const modClauses = splitIntoItemClauses(cleanedMod);

      for (const clause of modClauses) {
        const parsedMod = parseItemClause(clause);
        if (!parsedMod) continue;

        const idx = nextItems.findIndex(
          (item) =>
            item.name.toLowerCase().includes(parsedMod.name.toLowerCase()) ||
            parsedMod.name.toLowerCase().includes(item.name.toLowerCase())
        );

        if (idx >= 0) {
          const oldItem = nextItems[idx];
          let nextPrice = parsedMod.price;
          if (nextPrice <= 0 && oldItem.price > 0) {
            const oldNum = parseFloat(oldItem.qty) || 1;
            const newNum = parseFloat(parsedMod.qty) || 1;
            nextPrice = Math.round((oldItem.price / oldNum) * newNum * 100) / 100;
          }
          nextItems[idx] = {
            name: oldItem.name,
            qty: parsedMod.qty || oldItem.qty,
            price: nextPrice > 0 ? nextPrice : oldItem.price,
          };
        } else if (parsedMod.name && parsedMod.price > 0) {
          nextItems.push(parsedMod);
        }
      }
    }

    const computedSum = Math.round(nextItems.reduce((s, i) => s + (Number(i.price) || 0), 0) * 100) / 100;
    const totalAmount = explicitTotal > 0 ? explicitTotal : computedSum;
    const nextAdvance = advancePaid > 0 ? advancePaid : existing.advancePaid || 0;
    const nextDelivery = deliveryDate || existing.deliveryDate || '';
    let nextStatus: PaymentStatus = existing.paymentStatus;
    if (hasPendingWord) nextStatus = 'Pending (Udhaar)';
    else if (hasPaidWord) nextStatus = 'Paid';
    if (nextAdvance > 0 && totalAmount > nextAdvance && !hasPaidWord) {
      nextStatus = 'Pending (Udhaar)';
    }

    const updatedBase = {
      intent: 'UPDATE_DRAFT' as const,
      customerName: existing.customerName,
      phone: phone || existing.phone,
      items: nextItems,
      totalAmount,
      advancePaid: nextAdvance,
      deliveryDate: nextDelivery,
      paymentStatus: nextStatus,
      detectedLanguage: detectLanguageLabel(rawText, uiLanguage),
      transcript: rawText,
      confirmSave: false,
      editingReceiptId: existing.editingReceiptId,
      parserMode: 'local-rules' as const,
      notice: 'Using offline smart parser (no API key needed).',
    };

    return {
      ...updatedBase,
      spokenConfirmation: buildConfirmationMessage(updatedBase, uiLanguage, true),
    };
  }

  // 4. CREATE_RECORD: Split customer name vs item clauses accurately without dropping words
  let customerName = '';
  let itemsPart = working;

  const explicitCustMatch = working.match(
    /^(.+?)\s+(?:ke naam pe|ke naam par|ke naam|ke liye|yanchya navavar|यांच्या नावावर|के नाम पर|के नाम|के लिए|साठी)\s+(.+)$/i
  );

  if (explicitCustMatch) {
    customerName = explicitCustMatch[1].trim();
    itemsPart = explicitCustMatch[2].trim();
  } else {
    // Strip conversational filler only at the very start of the phrase
    const trimmedLead = working
      .replace(/^(?:please\s+)?(?:add|create|write|note|record)\s+(?:an?\s+)?(?:order|bill|entry)\s+(?:for\s+)?/i, '')
      .trim();
    const tokens = trimmedLead.split(/\s+/).filter(Boolean);
    let firstNumIdx = -1;
    for (let i = 0; i < tokens.length; i++) {
      if (isStandaloneNumberToken(tokens[i])) {
        firstNumIdx = i;
        break;
      }
    }

    if (firstNumIdx === 0) {
      customerName = '';
      itemsPart = trimmedLead;
    } else if (firstNumIdx === 1) {
      customerName = tokens[0].replace(/[,:]+$/, '').trim();
      itemsPart = tokens.slice(1).join(' ');
    } else if (firstNumIdx >= 2) {
      const secondNorm = tokens[1].toLowerCase().replace(/[,:]+$/, '');
      if (SURNAMES_AND_HONORIFICS.has(secondNorm)) {
        customerName = `${tokens[0]} ${tokens[1]}`.replace(/[,:]+$/, '').trim();
        itemsPart = tokens.slice(2).join(' ');
      } else {
        // Keep tokens[1..] in itemsPart so item words like "Suresh shirt 800" are never stolen into customerName
        customerName = tokens[0].replace(/[,:]+$/, '').trim();
        itemsPart = tokens.slice(1).join(' ');
      }
    } else {
      customerName = '';
      itemsPart = trimmedLead;
    }
  }

  const rawClauses = itemsPart ? splitIntoItemClauses(itemsPart) : [];

  let items: LineItem[] = rawClauses
    .map((c) => parseItemClause(c))
    .filter((i): i is LineItem => Boolean(i));

  if (items.length === 0) {
    const fallbackAmt = explicitTotal > 0 ? explicitTotal : parseAmountFromTokens(working) || 0;
    if (fallbackAmt > 0) {
      items = [
        {
          name: customerName ? 'Order Item' : 'Kirana / Service Order',
          qty: '1',
          price: fallbackAmt,
        },
      ];
    }
  }

  let totalAmount =
    explicitTotal > 0
      ? explicitTotal
      : Math.round(items.reduce((sum, i) => sum + (Number(i.price) || 0), 0) * 100) / 100;

  if (totalAmount <= 0 && advancePaid > 0) {
    totalAmount = advancePaid;
    if (items.length === 0) {
      items = [{ name: 'Order Item', qty: '1', price: advancePaid }];
    }
  }

  let paymentStatus: PaymentStatus = hasPendingWord ? 'Pending (Udhaar)' : 'Paid';
  if (advancePaid > 0 && totalAmount > advancePaid && !hasPaidWord) {
    paymentStatus = 'Pending (Udhaar)';
  }

  if (items.length === 0 && totalAmount <= 0) {
    return {
      intent: 'CREATE_RECORD',
      customerName: '',
      phone: '',
      items: [],
      totalAmount: 0,
      advancePaid: 0,
      deliveryDate,
      paymentStatus: 'Paid',
      detectedLanguage: detectLanguageLabel(rawText, uiLanguage),
      spokenConfirmation:
        uiLanguage === 'मराठी'
          ? 'कृपया वस्तू आणि रक्कम स्पष्ट सांगा किंवा खाली टाइप करा.'
          : uiLanguage === 'हिंदी'
            ? 'कृपया सामान और रकम स्पष्ट बोलें या नीचे टाइप करें।'
            : 'Please mention the customer, item, and amount clearly.',
      transcript: rawText,
      confirmSave: false,
      parserMode: 'local-rules',
      notice: 'Using offline smart parser (no API key needed).',
    };
  }

  const cleanCustomer =
    customerName ||
    (uiLanguage === 'मराठी'
      ? 'थेट ग्राहक'
      : uiLanguage === 'हिंदी'
        ? 'वॉक-इन ग्राहक'
        : 'Walk-in Customer');

  const draftBase = {
    intent: 'CREATE_RECORD' as const,
    customerName: cleanCustomer,
    phone,
    items,
    totalAmount,
    advancePaid,
    deliveryDate,
    paymentStatus,
    detectedLanguage: detectLanguageLabel(rawText, uiLanguage),
    transcript: rawText,
    confirmSave: false,
    parserMode: 'local-rules' as const,
    notice: 'Using offline smart parser (no API key needed).',
  };

  return {
    ...draftBase,
    spokenConfirmation: buildConfirmationMessage(draftBase, uiLanguage, false),
  };
}

export function generateLocalInsights(params: {
  analytics: {
    todayRevenue?: number;
    todayUdhaar?: number;
    todayCount?: number;
    allRevenue?: number;
    allUdhaar?: number;
    allCount?: number;
    collectionRatePct?: number;
    avgBillValue?: number;
    topItems?: Array<{ name: string; totalRevenue: number; count: number }>;
    pendingCustomers?: Array<{ customerName: string; pendingAmount: number; count: number }>;
  };
  uiLanguage?: UiLanguage;
}): DailyInsightsResponse {
  const uiLanguage: UiLanguage = params.uiLanguage || 'English';
  const a = params.analytics || {};
  const todayRev = Number(a.todayRevenue) || 0;
  const todayUdh = Number(a.todayUdhaar) || 0;
  const todayCnt = Number(a.todayCount) || 0;
  const allUdh = Number(a.allUdhaar) || 0;
  const rate = Number(a.collectionRatePct) || 0;
  const topItem = a.topItems?.[0];
  const topDebtor = a.pendingCustomers?.[0];

  if (uiLanguage === 'मराठी') {
    const headline = `आजची कामगिरी: ${todayCnt} बिलांमधून ₹${todayRev} जमा, वसुली दर ${rate}%.`;
    const highlights = [
      `आज ₹${todayRev} रोख/UPI जमा झाले आणि ₹${todayUdh} उधारी बाकी आहे.`,
      topItem
        ? `सर्वाधिक विक्री झालेली वस्तू: ${topItem.name} (${topItem.count} ऑर्डर, ₹${topItem.totalRevenue}).`
        : 'वस्तूंची विक्री नोंद होत आहे.',
      `सरासरी बिल रक्कम ₹${Number(a.avgBillValue) || 0} आहे (एकूण नोंदी: ${Number(a.allCount) || 0}).`,
    ];
    const udhaarAlert = topDebtor
      ? `${topDebtor.customerName} यांच्याकडे सर्वाधिक ₹${topDebtor.pendingAmount} बाकी आहे. एकूण थकबाकी ₹${allUdh}.`
      : 'सध्या कोणतीही मोठी उधारी बाकी नाही.';
    const recommendation =
      allUdh > 0
        ? 'उद्या सकाळी प्रलंबित ग्राहकांना WhatsApp पेमेंट रिमाइंडर पाठवा.'
        : 'वेळेवर डिलिव्हरी आणि डिजिटल पावतीमुळे तुमची वसुली उत्तम आहे.';
    return {
      headline,
      highlights,
      udhaarAlert,
      recommendation,
      spokenSummary: `${headline} ${udhaarAlert}`,
    };
  }

  if (uiLanguage === 'हिंदी') {
    const headline = `आज का प्रदर्शन: ${todayCnt} बिलों से ₹${todayRev} प्राप्त, वसूली दर ${rate}%.`;
    const highlights = [
      `आज ₹${todayRev} जमा हुए और ₹${todayUdh} उधार बाकी है।`,
      topItem
        ? `सबसे ज्यादा बिकने वाला आइटम: ${topItem.name} (${topItem.count} ऑर्डर, ₹${topItem.totalRevenue})।`
        : 'ऑर्डर डेटा रिकॉर्ड किया जा रहा है।',
      `औसत बिल राशि ₹${Number(a.avgBillValue) || 0} है (कुल बिल: ${Number(a.allCount) || 0})।`,
    ];
    const udhaarAlert = topDebtor
      ? `${topDebtor.customerName} पर ₹${topDebtor.pendingAmount} बकाया है। कुल उधार ₹${allUdh}।`
      : 'कोई बकाया उधार नहीं है।';
    const recommendation =
      allUdh > 0
        ? 'कल सुबह बकाया ग्राहकों को WhatsApp रिमाइंडर भेजें।'
        : 'आपकी वसूली दर शानदार है, समय पर डिलीवरी जारी रखें।';
    return {
      headline,
      highlights,
      udhaarAlert,
      recommendation,
      spokenSummary: `${headline} ${udhaarAlert}`,
    };
  }

  const headline = `Today's Pulse: ₹${todayRev} collected across ${todayCnt} bills (${rate}% collection rate).`;
  const highlights = [
    `Today's collected revenue is ₹${todayRev} with ₹${todayUdh} pending balance.`,
    topItem
      ? `Top item: ${topItem.name} (${topItem.count} orders totaling ₹${topItem.totalRevenue}).`
      : 'Items are being tracked cleanly across your ledger.',
    `Average bill value stands at ₹${Number(a.avgBillValue) || 0} across ${Number(a.allCount) || 0} records.`,
  ];
  const udhaarAlert = topDebtor
    ? `Priority follow-up: ${topDebtor.customerName} owes ₹${topDebtor.pendingAmount} (${topDebtor.count} bill). Total pending: ₹${allUdh}.`
    : 'All accounts are settled with zero pending Udhaar.';
  const recommendation =
    allUdh > 0
      ? 'Send WhatsApp payment reminders tomorrow morning for pending balances and overdue deliveries.'
      : 'Maintain on-time deliveries and digital receipts to keep your collection rate near 100%.';

  return {
    headline,
    highlights,
    udhaarAlert,
    recommendation,
    spokenSummary: `${headline} ${udhaarAlert}`,
  };
}
