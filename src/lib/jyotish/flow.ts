import type { Locale } from "../i18n/locale";
import { phrase } from "../i18n/phrases";
import { karanaLabel, pakshaLabel, tithiLabel, varaLabel, yogaLabel } from "../i18n/panchang";
import { grahaName, nakshatraName, rashiName } from "../i18n/terms";
import type { Chart } from "./chart";

export function flowAnswer(chart: Chart, locale: Locale = "en"): string {
  const moon = chart.planets.find((planet) => planet.graha === "Moon")!;
  const time = chart.input.timeUnknown ? phrase(locale, "flow2u") : chart.input.time;
  const antar = chart.currentDasha.antar
    ? phrase(locale, "flow8a", { lord: grahaName(locale, chart.currentDasha.antar.lord) })
    : "";
  return [
    phrase(locale, "flow1"),
    phrase(locale, "flow2", {
      date: chart.input.date,
      time,
      place: chart.input.placeName,
      zone: chart.input.timeZone,
    }),
    phrase(locale, "flow3", { utc: chart.utcIso.replace(".000Z", " UTC") }),
    phrase(locale, "flow4", { ayanamsa: chart.ayanamsa.toFixed(4) }),
    phrase(locale, "flow5", {
      sign: rashiName(locale, moon.sign),
      degree: moon.degree,
      nakshatra: nakshatraName(locale, chart.moonNakshatra),
      pada: chart.moonPada,
      rashi: rashiName(locale, chart.moonSign),
    }),
    phrase(locale, "flow6", {
      lagna: rashiName(locale, chart.lagnaSign),
      degree: chart.lagnaDegree,
    }),
    phrase(locale, "flow7", {
      vara: varaLabel(locale, chart.panchang.vara),
      paksha: pakshaLabel(locale, chart.panchang.paksha),
      tithi: tithiLabel(locale, chart.panchang.tithi),
      yoga: yogaLabel(locale, chart.panchang.yoga),
      karana: karanaLabel(locale, chart.panchang.karana),
    }),
    phrase(locale, "flow8", {
      lord: grahaName(locale, chart.currentDasha.maha.lord),
      antar,
    }),
    phrase(locale, "flow9"),
  ].join("\n");
}
