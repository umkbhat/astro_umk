import type { Chart } from "./chart";

export function flowAnswer(chart: Chart): string {
  const moon = chart.planets.find((planet) => planet.graha === "Moon")!;
  return [
    "This reading is calculated, step by step, from the birth details.",
    `1. Birth: ${chart.input.date}, ${chart.input.timeUnknown ? "time unknown, noon used" : chart.input.time}, ${chart.input.placeName} (${chart.input.timeZone}).`,
    `2. That local time is ${chart.utcIso.replace(".000Z", " UTC")}.`,
    `3. Planet positions are taken for that UTC moment, then Lahiri ayanamsa ${chart.ayanamsa.toFixed(4)}° is subtracted.`,
    `4. Moon: ${moon.signName} ${moon.degree}, ${chart.moonNakshatra} pada ${chart.moonPada}. Chandra rashi is ${chart.moonSignName}.`,
    `5. Lagna: ${chart.lagnaName} ${chart.lagnaDegree}. Houses are whole-sign from this Lagna.`,
    `6. Panchang: ${chart.panchang.vara}, ${chart.panchang.paksha} ${chart.panchang.tithi}, ${chart.panchang.yoga}, ${chart.panchang.karana}.`,
    `7. Current dasha: ${chart.currentDasha.maha.lord} mahadasha${chart.currentDasha.antar ? `, ${chart.currentDasha.antar.lord} antardasha` : ""}.`,
    "8. Good points, cautions, remedies, and later chat answers all come from this same kundli.",
  ].join("\n");
}
