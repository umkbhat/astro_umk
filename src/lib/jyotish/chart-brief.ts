import type { Chart } from "./chart";
import { currentTransits } from "./transits";

function day(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function chartBrief(chart: Chart, now = new Date()): string {
  const planets = chart.planets
    .map((planet) => {
      const flags = [planet.retrograde ? "retrograde" : "", planet.combust ? "combust" : ""]
        .filter(Boolean)
        .join(", ");
      return `${planet.graha}: ${planet.signName} ${planet.degree}, house ${planet.house}, ${planet.nakshatra} pada ${planet.pada}, ${planet.dignity}, navamsa ${planet.navamsa}${flags ? `, ${flags}` : ""}`;
    })
    .join("\n");

  const houses = chart.houses
    .map((house) => `House ${house.house} ${house.signName}: ${house.occupants.join(", ") || "empty"}`)
    .join("\n");

  const dashas = chart.dashas
    .filter((period) => period.end > now)
    .slice(0, 4)
    .map((period) => `${period.lord} ${day(period.start)} to ${day(period.end)}`)
    .join("; ");

  const transits = currentTransits(chart, now, "en")
    .map(
      (transit) =>
        `${transit.graha} in ${transit.signName}, house ${transit.houseFromLagna} from Lagna, house ${transit.houseFromMoon} from Moon`,
    )
    .join("\n");

  const antar = chart.currentDasha.antar
    ? `${chart.currentDasha.antar.lord} until ${day(chart.currentDasha.antar.end)}`
    : "none";

  return [
    `Name: ${chart.input.name}`,
    `Birth: ${chart.input.date} ${chart.input.timeUnknown ? "time unknown, noon used" : chart.input.time}, ${chart.input.placeName}, ${chart.input.timeZone}`,
    `Lagna: ${chart.lagnaName} ${chart.lagnaDegree}, ${chart.lagnaNakshatra}`,
    `Moon: ${chart.moonSignName}, ${chart.moonNakshatra} pada ${chart.moonPada}, lord ${chart.moonNakshatraLord}`,
    `Sun: ${chart.sunSignName}`,
    `Ayanamsa: ${chart.ayanamsa.toFixed(3)} Lahiri`,
    `Panchang: ${chart.panchang.vara}, ${chart.panchang.paksha} ${chart.panchang.tithi}, yoga ${chart.panchang.yoga}, karana ${chart.panchang.karana}`,
    `Current dasha: ${chart.currentDasha.maha.lord} mahadasha until ${day(chart.currentDasha.maha.end)}; antardasha ${antar}`,
    `Upcoming mahadashas: ${dashas}`,
    `Yogas: ${chart.yogas.join("; ") || "none listed"}`,
    "Planets:",
    planets,
    "Houses:",
    houses,
    "Current transits:",
    transits,
  ].join("\n");
}
