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
  facts?: string[];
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

const TOPIC_ORDER = [
  "muhurta",
  "flow",
  "full",
  "rashi",
  "good",
  "career",
  "marriage",
  "family",
  "life",
  "wealth",
  "health",
  "dasha",
  "remedy",
  "transit",
  "planet",
  "panchang",
  "yoga",
] as const;

type TopicId = (typeof TOPIC_ORDER)[number];

const TOPIC_LABEL: Record<TopicId, Parameters<typeof phrase>[1]> = {
  muhurta: "topicMuhurta",
  flow: "topicFlow",
  full: "topicFull",
  rashi: "topicRashi",
  good: "topicGood",
  career: "topicCareer",
  marriage: "topicMarriage",
  family: "topicFamily",
  life: "topicLife",
  wealth: "topicWealth",
  health: "topicHealth",
  dasha: "topicDasha",
  remedy: "topicRemedy",
  transit: "topicTransit",
  planet: "topicPlanet",
  panchang: "topicPanchang",
  yoga: "topicYoga",
};

const TOPIC_CANONICAL: Record<TopicId, string> = {
  muhurta: "muhurta",
  flow: "how this was calculated",
  full: "full reading",
  rashi: "rashi",
  good: "good and caution",
  career: "career",
  marriage: "marriage",
  family: "family",
  life: "life areas",
  wealth: "wealth",
  health: "health",
  dasha: "dasha",
  remedy: "remedy",
  transit: "transit",
  planet: "planet",
  panchang: "panchang",
  yoga: "yoga",
};

export type QuestionFocus = {
  main: TopicId | null;
  label: string;
  others: string[];
  routeText: string;
};

function topicIndex(text: string, topic: TopicId, locale: Locale): number {
  let best = -1;
  const words = [...KEYWORDS[topic]];
  if (topic === "muhurta") words.push(phrase(locale, "sug11").toLowerCase());
  if (topic === "flow") words.push(phrase(locale, "sug1").toLowerCase());
  if (topic === "full") words.push(phrase(locale, "sug2").toLowerCase());
  if (topic === "rashi") words.push(phrase(locale, "sug3").toLowerCase());
  if (topic === "good") words.push(phrase(locale, "sug4").toLowerCase());
  if (topic === "career") words.push(phrase(locale, "sug5").toLowerCase());
  if (topic === "marriage") words.push(phrase(locale, "sug6").toLowerCase());
  if (topic === "family") words.push(phrase(locale, "sug7").toLowerCase());
  if (topic === "dasha") words.push(phrase(locale, "sug8").toLowerCase());
  if (topic === "remedy") words.push(phrase(locale, "sug9").toLowerCase());
  if (topic === "transit") words.push(phrase(locale, "sug10").toLowerCase());
  for (const word of words) {
    const index = text.indexOf(word.toLowerCase());
    if (index >= 0 && (best < 0 || index < best)) best = index;
  }
  return best;
}

export function readQuestionFocus(question: string, locale: Locale = "en"): QuestionFocus {
  const original = question.trim();
  const text = original.toLowerCase();
  const hits = TOPIC_ORDER.map((topic) => ({ topic, index: topicIndex(text, topic, locale) }))
    .filter((hit) => hit.index >= 0)
    .sort((a, b) => a.index - b.index || TOPIC_ORDER.indexOf(a.topic) - TOPIC_ORDER.indexOf(b.topic));

  const specific = hits.filter((hit) => hit.topic !== "full" && hit.topic !== "life" && hit.topic !== "good");
  const chosen = specific.length > 0 ? specific : hits;
  const main = chosen[0]?.topic ?? null;
  const others = chosen.slice(1).map((hit) => phrase(locale, TOPIC_LABEL[hit.topic]));
  const label = others.length && main ? phrase(locale, TOPIC_LABEL[main]) : original;
  return {
    main,
    label,
    others,
    routeText: others.length && main ? TOPIC_CANONICAL[main] : text,
  };
}

export function labelChatAnswer(locale: Locale, focus: QuestionFocus, body: string): string {
  const head = phrase(locale, "chatAnswerFor", { question: focus.label });
  const extra = focus.others.length ? phrase(locale, "chatAskSeparately", { topics: focus.others.join(", ") }) : "";
  const trimmed = body.trim();
  const already = trimmed.startsWith(head) ? trimmed : `${head}\n\n${trimmed}`;
  return extra && !already.includes(extra) ? `${already}\n\n${extra}` : already;
}

export function answerQuestion(chart: Chart, question: string, now = new Date(), locale: Locale = "en"): string {
  if (!question.trim()) return phrase(locale, "chatNeed");
  const focus = readQuestionFocus(question, locale);
  return labelChatAnswer(locale, focus, answerBody(chart, focus.routeText, now, locale));
}

function answerBody(chart: Chart, text: string, now: Date, locale: Locale): string {
  const reading = buildReading(chart, now, locale);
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
