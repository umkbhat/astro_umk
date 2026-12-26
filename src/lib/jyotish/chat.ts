import type { Chart } from "./chart";
import { flowAnswer } from "./flow";
import { buildReading, lifeAreas, nakshatraBlurb } from "./interpret";
import { formatPeriodDate } from "./dasha";
import { RASHIS } from "./constants";

export type ChatMessage = {
  id: string;
  role: "user" | "guide";
  text: string;
};

const SUGGESTIONS = [
  "Explain how this kundli was calculated",
  "Give me my full reading",
  "What is my rashi and nakshatra?",
  "What is good and difficult in my chart?",
  "Tell me about career",
  "What about marriage?",
  "Tell me about family and children",
  "Which dasha am I running?",
  "What remedies suit me?",
  "How are current transits?",
  "When is a muhurta for marriage?",
];

export function chatSuggestions(): string[] {
  return SUGGESTIONS;
}

function includesAny(text: string, words: string[]): boolean {
  return words.some((word) => text.includes(word));
}

export function answerQuestion(chart: Chart, question: string, now = new Date()): string {
  const reading = buildReading(chart, now);
  const text = question.trim().toLowerCase();
  if (!text) return "Ask about rashi, nakshatra, dasha, career, marriage, health, transits, or remedies.";

  if (includesAny(text, ["muhurta", "muhurtha", "upanayana", "vivaha", "griha pravesh", "namakarana"])) {
    return [
      "Open the Muhurta tab to review the panchanga and to list windows for marriage, upanayana, namakarana, griha pravesh, travel, new work, a vehicle, or study.",
      "Each window is checked against this janma nakshatra and rashi: tara, Chandra bala, tithi, yoga, karana, and the lagna at the event place.",
    ].join("\n\n");
  }

  if (includesAny(text, ["how this", "how was", "calculated", "end to end", "end-to-end", "flow", "steps", "explain how"])) {
    return flowAnswer(chart);
  }

  if (includesAny(text, ["full reading", "complete", "overview", "kundli", "horoscope", "birth chart", "janam"])) {
    return [
      reading.overview,
      "",
      "Supportive indications",
      ...reading.good.map((line) => `• ${line}`),
      "",
      "Cautions",
      ...reading.caution.map((line) => `• ${line}`),
      "",
      reading.dasha,
      "",
      "Remedies",
      ...reading.remedies.map((line) => `• ${line}`),
    ].join("\n");
  }

  if (includesAny(text, ["rashi", "moon sign", "chandra", "sun sign", "lagna", "ascendant", "rising", "nakshatra", "star", "pada"])) {
    return [
      `Chandra rashi (Moon sign): ${chart.moonSignName}, lord ${RASHIS[chart.moonSign].lord}. In Indian practice this is the rashi used for most daily and dasha judgements.`,
      `Janma nakshatra: ${chart.moonNakshatra}, pada ${chart.moonPada}, lord ${chart.moonNakshatraLord}.`,
      nakshatraBlurb(chart.moonNakshatra),
      `Surya rashi (Sun sign): ${chart.sunSignName}.`,
      `Lagna (ascendant): ${chart.lagnaName} at ${chart.lagnaDegree}. Lagna nakshatra is ${chart.lagnaNakshatra}. Lagna changes about every two hours, so exact birth time matters.`,
    ].join("\n\n");
  }

  if (includesAny(text, ["good", "bad", "difficult", "strength", "weak", "caution", "problem"])) {
    return [
      "Supportive indications",
      ...reading.good.map((line) => `• ${line}`),
      "",
      "Cautions",
      ...reading.caution.map((line) => `• ${line}`),
      "",
      "These are tendencies from the natal chart and current dasha, not fixed events.",
    ].join("\n");
  }

  if (includesAny(text, ["career", "job", "work", "profession", "business", "10th"])) {
    return `${reading.career}\n\n${reading.dasha}`;
  }

  if (includesAny(text, ["marriage", "spouse", "partner", "wedding", "manglik", "7th", "relationship"])) {
    return lifeAreas(chart)
      .find((area) => area.id === "marriage")!
      .points.join("\n\n");
  }

  if (includesAny(text, ["family", "home", "mother", "father", "children", "child", "learning", "education"])) {
    return lifeAreas(chart)
      .filter((area) => area.id === "family" || area.id === "children")
      .map((area) => `${area.title}\n${area.points.join(" ")}`)
      .join("\n\n");
  }

  if (includesAny(text, ["life areas", "life reading", "about me", "everything"])) {
    return lifeAreas(chart)
      .map((area) => `${area.title}\n${area.points.join(" ")}`)
      .join("\n\n");
  }

  if (includesAny(text, ["wealth", "money", "finance", "income", "property"])) {
    return reading.wealth;
  }

  if (includesAny(text, ["health", "illness", "disease", "body"])) {
    return reading.health;
  }

  if (includesAny(text, ["dasha", "mahadasha", "antardasha", "period", "timing"])) {
    const upcoming = chart.dashas
      .filter((period) => period.end > now)
      .slice(0, 4)
      .map(
        (period) =>
          `• ${period.lord}: ${formatPeriodDate(period.start)} to ${formatPeriodDate(period.end)}`,
      );
    return [reading.dasha, "", "Mahadasha sequence from now", ...upcoming].join("\n");
  }

  if (includesAny(text, ["remedy", "remedies", "upay", "solution", "mantra", "puja", "gem"])) {
    return [
      ...reading.remedies.map((line) => `• ${line}`),
      "",
      "Gemstones are not prescribed here. A stone can aggravate a chart if the graha is not fit to strengthen, so treat gems as a separate consultation.",
    ].join("\n");
  }

  if (includesAny(text, ["transit", "gochar", "sade sati", "sadesati", "today", "current", "saturn", "jupiter"])) {
    return reading.transit;
  }

  if (includesAny(text, ["planet", "graha", "position", "degree"])) {
    return chart.planets
      .map(
        (item) =>
          `${item.graha}: ${item.signName} ${item.degree}, house ${item.house}, ${item.nakshatra} pada ${item.pada}${item.retrograde ? ", retrograde" : ""}${item.combust ? ", combust" : ""}, ${item.dignity}, navamsa ${item.navamsa}`,
      )
      .join("\n");
  }

  if (includesAny(text, ["panchang", "tithi", "yoga", "karana", "vara"])) {
    const p = chart.panchang;
    return `At birth the panchang was ${p.vara}, ${p.paksha} paksha ${p.tithi}, yoga ${p.yoga}, karana ${p.karana}.${p.sunrise ? ` Sunrise that morning was about ${p.sunrise}.` : ""}`;
  }

  if (includesAny(text, ["yoga", "yogas", "kaal", "gaja"])) {
    return chart.yogas.length
      ? chart.yogas.map((yoga) => `• ${yoga}`).join("\n")
      : "No major yoga from the short classical checklist stood out. The chart still has its own house and dasha pattern.";
  }

  return [
    "I can answer from this kundli. Try rashi, nakshatra, dasha, career, marriage, wealth, health, transits, planets, or remedies.",
    "",
    reading.overview,
  ].join("\n");
}
