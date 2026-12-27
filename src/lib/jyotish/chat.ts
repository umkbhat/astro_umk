import type { Locale } from "../i18n/locale";
import { CHAT_SUGGESTION_KEYS, dignityWord, phrase } from "../i18n/phrases";
import { karanaLabel, pakshaLabel, tithiLabel, varaLabel, yogaLabel } from "../i18n/panchang";
import { grahaName, nakshatraName, rashiName } from "../i18n/terms";
import { RASHIS } from "./constants";
import type { Chart } from "./chart";
import { flowAnswer } from "./flow";
import { buildReading, lifeAreas, localizedYogas, nakshatraBlurb } from "./interpret";
import { formatPeriodDate } from "./dasha";

export type ChatUsage = {
  input: number;
  output: number;
  reasoning: number;
  total: number;
};

export type ChatMessage = {
  id: string;
  role: "user" | "guide";
  text: string;
  usage?: ChatUsage;
  source?: "grok" | "chart";
};

export function chatSuggestions(locale: Locale = "en"): string[] {
  return CHAT_SUGGESTION_KEYS.map((key) => phrase(locale, key));
}

function includesAny(text: string, words: string[]): boolean {
  return words.some((word) => text.includes(word));
}

const KEYWORDS: Record<string, string[]> = {
  muhurta: ["muhurta", "muhurtha", "upanayana", "vivaha", "griha pravesh", "namakarana", "मुहूर्त", "विवाह का मुहूर्त", "muhurat"],
  flow: ["how this", "how was", "calculated", "end to end", "end-to-end", "flow", "steps", "explain how", "कैसे बनी", "समझाएँ"],
  full: ["full reading", "complete", "overview", "kundli", "horoscope", "birth chart", "janam", "पूरा पाठ", "कुंडली"],
  rashi: ["rashi", "moon sign", "chandra", "sun sign", "lagna", "ascendant", "rising", "nakshatra", "star", "pada", "राशि", "नक्षत्र", "लग्न"],
  good: ["good", "bad", "difficult", "strength", "weak", "caution", "problem", "शुभ", "कठिन", "सावधानी"],
  career: ["career", "job", "work", "profession", "business", "10th", "करियर", "काम", "नौकरी", "carrera", "carrière", "carreira", "beruf", "المهنة", "事业", "仕事", "карьера", "karier"],
  marriage: ["marriage", "spouse", "partner", "wedding", "manglik", "7th", "relationship", "विवाह", "शादी", "matrimonio", "mariage", "casamento", "ehe", "زواج", "婚姻", "結婚", "брак", "pernikahan"],
  family: ["family", "home", "mother", "father", "children", "child", "learning", "education", "परिवार", "संतान", "घर"],
  life: ["life areas", "life reading", "about me", "everything"],
  wealth: ["wealth", "money", "finance", "income", "property", "धन", "पैसा"],
  health: ["health", "illness", "disease", "body", "स्वास्थ्य"],
  dasha: ["dasha", "mahadasha", "antardasha", "period", "timing", "दशा", "महादशा"],
  remedy: ["remedy", "remedies", "upay", "solution", "mantra", "puja", "gem", "उपाय"],
  transit: ["transit", "gochar", "sade sati", "sadesati", "today", "current", "saturn", "jupiter", "गोचर", "साढ़ेसाती"],
  planet: ["planet", "graha", "position", "degree", "ग्रह"],
  panchang: ["panchang", "tithi", "yoga", "karana", "vara", "पंचांग", "तिथि"],
  yoga: ["yoga", "yogas", "kaal", "gaja", "योग"],
};

export function answerQuestion(chart: Chart, question: string, now = new Date(), locale: Locale = "en"): string {
  const reading = buildReading(chart, now, locale);
  const text = question.trim().toLowerCase();
  if (!text) return phrase(locale, "chatNeed");

  if (includesAny(text, KEYWORDS.muhurta) || text.includes(phrase(locale, "sug11").toLowerCase())) {
    return [phrase(locale, "chatMuhurta1"), phrase(locale, "chatMuhurta2")].join("\n\n");
  }

  if (includesAny(text, KEYWORDS.flow) || text.includes(phrase(locale, "sug1").toLowerCase())) {
    return flowAnswer(chart, locale);
  }

  if (includesAny(text, KEYWORDS.full) || text.includes(phrase(locale, "sug2").toLowerCase())) {
    return [
      reading.overview,
      "",
      phrase(locale, "chatSupport"),
      ...reading.good.map((line) => `• ${line}`),
      "",
      phrase(locale, "chatCaution"),
      ...reading.caution.map((line) => `• ${line}`),
      "",
      reading.dasha,
      "",
      phrase(locale, "chatRemedies"),
      ...reading.remedies.map((line) => `• ${line}`),
    ].join("\n");
  }

  if (includesAny(text, KEYWORDS.rashi) || text.includes(phrase(locale, "sug3").toLowerCase())) {
    return [
      phrase(locale, "chatRashi", {
        rashi: rashiName(locale, chart.moonSign),
        lord: grahaName(locale, RASHIS[chart.moonSign].lord),
      }),
      phrase(locale, "chatNak", {
        nakshatra: nakshatraName(locale, chart.moonNakshatra),
        pada: chart.moonPada,
        lord: grahaName(locale, chart.moonNakshatraLord),
      }),
      nakshatraBlurb(chart.moonNakshatra, locale),
      phrase(locale, "chatSun", { rashi: rashiName(locale, chart.sunSign) }),
      phrase(locale, "chatLagna", {
        lagna: rashiName(locale, chart.lagnaSign),
        degree: chart.lagnaDegree,
        nakshatra: nakshatraName(locale, chart.lagnaNakshatra.replace(/ pada \d+$/, "")),
      }),
    ].join("\n\n");
  }

  if (includesAny(text, KEYWORDS.good) || text.includes(phrase(locale, "sug4").toLowerCase())) {
    return [
      phrase(locale, "chatSupport"),
      ...reading.good.map((line) => `• ${line}`),
      "",
      phrase(locale, "chatCaution"),
      ...reading.caution.map((line) => `• ${line}`),
      "",
      phrase(locale, "chatTendency"),
    ].join("\n");
  }

  if (includesAny(text, KEYWORDS.career) || text.includes(phrase(locale, "sug5").toLowerCase())) {
    return `${reading.career}\n\n${reading.dasha}`;
  }

  if (includesAny(text, KEYWORDS.marriage) || text.includes(phrase(locale, "sug6").toLowerCase())) {
    return lifeAreas(chart, locale)
      .find((area) => area.id === "marriage")!
      .points.join("\n\n");
  }

  if (includesAny(text, KEYWORDS.family) || text.includes(phrase(locale, "sug7").toLowerCase())) {
    return lifeAreas(chart, locale)
      .filter((area) => area.id === "family" || area.id === "children")
      .map((area) => `${area.title}\n${area.points.join(" ")}`)
      .join("\n\n");
  }

  if (includesAny(text, KEYWORDS.life)) {
    return lifeAreas(chart, locale)
      .map((area) => `${area.title}\n${area.points.join(" ")}`)
      .join("\n\n");
  }

  if (includesAny(text, KEYWORDS.wealth)) {
    return reading.wealth;
  }

  if (includesAny(text, KEYWORDS.health)) {
    return reading.health;
  }

  if (includesAny(text, KEYWORDS.dasha) || text.includes(phrase(locale, "sug8").toLowerCase())) {
    const upcoming = chart.dashas
      .filter((period) => period.end > now)
      .slice(0, 4)
      .map(
        (period) =>
          `• ${grahaName(locale, period.lord)}: ${formatPeriodDate(period.start, locale)} – ${formatPeriodDate(period.end, locale)}`,
      );
    return [reading.dasha, "", phrase(locale, "chatDashaSeq"), ...upcoming].join("\n");
  }

  if (includesAny(text, KEYWORDS.remedy) || text.includes(phrase(locale, "sug9").toLowerCase())) {
    return [
      ...reading.remedies.map((line) => `• ${line}`),
      "",
      phrase(locale, "chatGems"),
    ].join("\n");
  }

  if (includesAny(text, KEYWORDS.transit) || text.includes(phrase(locale, "sug10").toLowerCase())) {
    return reading.transit;
  }

  if (includesAny(text, KEYWORDS.planet)) {
    return chart.planets
      .map((item) => {
        const flags = [
          item.retrograde ? `, ${phrase(locale, "chatRetro")}` : "",
          item.combust ? `, ${phrase(locale, "chatCombust")}` : "",
        ].join("");
        return phrase(locale, "chatPlanet", {
          graha: grahaName(locale, item.graha),
          sign: rashiName(locale, item.sign),
          degree: item.degree,
          house: item.house,
          nakshatra: nakshatraName(locale, item.nakshatra),
          pada: item.pada,
          flags,
          dignity: dignityWord(locale, item.dignity),
          navamsa: rashiName(locale, Math.max(0, RASHIS.findIndex((sign) => sign.en === item.navamsa))),
        });
      })
      .join("\n");
  }

  if (includesAny(text, KEYWORDS.panchang)) {
    const p = chart.panchang;
    const line = phrase(locale, "chatPanchang", {
      vara: varaLabel(locale, p.vara),
      paksha: pakshaLabel(locale, p.paksha),
      tithi: tithiLabel(locale, p.tithi),
      yoga: yogaLabel(locale, p.yoga),
      karana: karanaLabel(locale, p.karana),
    });
    return p.sunrise ? `${line} ${phrase(locale, "chatSunrise", { time: p.sunrise })}` : line;
  }

  if (includesAny(text, KEYWORDS.yoga)) {
    const yogas = localizedYogas(chart, locale);
    return yogas.length
      ? yogas.map((yoga) => `• ${yoga.text}`).join("\n")
      : phrase(locale, "chatNoYoga");
  }

  return [phrase(locale, "chatFallback"), "", reading.overview].join("\n");
}
