export const LOCALES = [
  "en",
  "hi",
  "bn",
  "te",
  "mr",
  "ta",
  "ur",
  "gu",
  "kn",
  "ml",
  "or",
  "pa",
  "as",
  "es",
  "fr",
  "pt",
  "de",
  "ar",
  "zh",
  "ja",
  "ru",
  "id",
] as const;

export type Locale = (typeof LOCALES)[number];

export const LOCALE_META: Record<Locale, { native: string; english: string; dir: "ltr" | "rtl"; bcp47: string }> = {
  en: { native: "English", english: "English", dir: "ltr", bcp47: "en-IN" },
  hi: { native: "हिन्दी", english: "Hindi", dir: "ltr", bcp47: "hi-IN" },
  bn: { native: "বাংলা", english: "Bengali", dir: "ltr", bcp47: "bn-IN" },
  te: { native: "తెలుగు", english: "Telugu", dir: "ltr", bcp47: "te-IN" },
  mr: { native: "मराठी", english: "Marathi", dir: "ltr", bcp47: "mr-IN" },
  ta: { native: "தமிழ்", english: "Tamil", dir: "ltr", bcp47: "ta-IN" },
  ur: { native: "اردو", english: "Urdu", dir: "rtl", bcp47: "ur-IN" },
  gu: { native: "ગુજરાતી", english: "Gujarati", dir: "ltr", bcp47: "gu-IN" },
  kn: { native: "ಕನ್ನಡ", english: "Kannada", dir: "ltr", bcp47: "kn-IN" },
  ml: { native: "മലയാളം", english: "Malayalam", dir: "ltr", bcp47: "ml-IN" },
  or: { native: "ଓଡ଼ିଆ", english: "Odia", dir: "ltr", bcp47: "or-IN" },
  pa: { native: "ਪੰਜਾਬੀ", english: "Punjabi", dir: "ltr", bcp47: "pa-IN" },
  as: { native: "অসমীয়া", english: "Assamese", dir: "ltr", bcp47: "as-IN" },
  es: { native: "Español", english: "Spanish", dir: "ltr", bcp47: "es" },
  fr: { native: "Français", english: "French", dir: "ltr", bcp47: "fr" },
  pt: { native: "Português", english: "Portuguese", dir: "ltr", bcp47: "pt" },
  de: { native: "Deutsch", english: "German", dir: "ltr", bcp47: "de" },
  ar: { native: "العربية", english: "Arabic", dir: "rtl", bcp47: "ar" },
  zh: { native: "中文", english: "Chinese", dir: "ltr", bcp47: "zh-CN" },
  ja: { native: "日本語", english: "Japanese", dir: "ltr", bcp47: "ja" },
  ru: { native: "Русский", english: "Russian", dir: "ltr", bcp47: "ru" },
  id: { native: "Bahasa Indonesia", english: "Indonesian", dir: "ltr", bcp47: "id" },
};

export const LANG_KEY = "naksha.lang";

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

export function detectLocale(): Locale {
  if (typeof window === "undefined") return "en";
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved && isLocale(saved)) return saved;
  } catch {
    return "en";
  }
  const candidates = [navigator.language, ...(navigator.languages ?? [])];
  for (const candidate of candidates) {
    const short = candidate.toLowerCase().split("-")[0];
    if (isLocale(short)) return short;
  }
  return "en";
}
