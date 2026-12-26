import { NAKSHATRAS, RASHIS } from "../jyotish/constants";
import type { Locale } from "./locale";
import { grahaName, nakshatraName, rashiName } from "./terms";

const REPLACEMENTS = [
  ...NAKSHATRAS.map((item) => item.name),
  ...RASHIS.map((item) => item.en),
  "Sun",
  "Moon",
  "Mars",
  "Mercury",
  "Jupiter",
  "Venus",
  "Saturn",
  "Rahu",
  "Ketu",
].sort((a, b) => b.length - a.length);

export function localizeNames(locale: Locale, text: string): string {
  if (locale === "en") return text;
  let next = text;
  for (const english of REPLACEMENTS) {
    const localized =
      NAKSHATRAS.some((item) => item.name === english)
        ? nakshatraName(locale, english)
        : RASHIS.some((item) => item.en === english)
          ? rashiName(locale, RASHIS.findIndex((item) => item.en === english))
          : grahaName(locale, english);
    if (localized === english) continue;
    next = next.replaceAll(english, localized);
  }
  return next;
}
