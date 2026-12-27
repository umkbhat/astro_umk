import type { Locale } from "../i18n/locale";
import { dignityWord, houseTopic, phrase, remedyText } from "../i18n/phrases";
import { grahaName, rashiName } from "../i18n/terms";
import { RASHIS, signIndex, type Graha } from "./constants";
import type { Chart, PlanetPlacement } from "./chart";

import { formatPeriodDate } from "./dasha";
import { lahiriAyanamsa, siderealLongitude } from "./ephemeris";

export type YearSection = {
  year: number;
  title: string;
  periods: string[];
  gochar: string[];
  work: string;
  money: string;
  marriage: string;
  health: string;
};

export type YearReport = {
  intro: string;
  years: YearSection[];
  note: string;
};

const YEAR_COUNT = 12;

function houseFrom(fromSign: number, sign: number): number {
  return ((sign - fromSign + 12) % 12) + 1;
}

function housesRuled(chart: Chart, lord: Graha): number[] {
  return chart.houses.filter((house) => RASHIS[house.sign].lord === lord).map((house) => house.house);
}

function transitSign(graha: Graha, date: Date): number {
  return signIndex(siderealLongitude(graha, date, lahiriAyanamsa(date)));
}

function overlaps(start: Date, end: Date, from: Date, to: Date): boolean {
  return start < to && end > from;
}

function toneKey(placement: PlanetPlacement): "yrToneSupport" | "yrToneCare" | "yrToneMixed" {
  if (placement.dignity === "Debilitated" || placement.combust || [6, 8, 12].includes(placement.house)) {
    return "yrToneCare";
  }
  if (placement.dignity === "Exalted" || placement.dignity === "Own sign" || [1, 4, 5, 7, 9, 10, 11].includes(placement.house)) {
    return "yrToneSupport";
  }
  return "yrToneMixed";
}

function areaNote(locale: Locale, chart: Chart, lord: Graha, areaHouses: number[], area: string): string {
  const placement = chart.planets.find((item) => item.graha === lord);
  const ruled = housesRuled(chart, lord).filter((house) => areaHouses.includes(house));
  const sits = placement && areaHouses.includes(placement.house);
  const linked = ruled.length > 0 || Boolean(sits);
  const houseList = (ruled.length ? ruled : areaHouses).join(", ");
  return phrase(locale, linked ? "yrAreaLinked" : "yrAreaQuiet", {
    area,
    lord: grahaName(locale, lord),
    houses: houseList,
    tone: placement ? phrase(locale, toneKey(placement)) : phrase(locale, "yrToneMixed"),
  });
}

function saturnNote(locale: Locale, chart: Chart, sign: number): string {
  const fromMoon = houseFrom(chart.moonSign, sign);
  const fromLagna = houseFrom(chart.lagnaSign, sign);
  const signName = rashiName(locale, sign);
  if ([12, 1, 2].includes(fromMoon)) {
    const phase =
      fromMoon === 12 ? phrase(locale, "phaseRising") : fromMoon === 1 ? phrase(locale, "phasePeak") : phrase(locale, "phaseSetting");
    return phrase(locale, "yrSaturnSade", { sign: signName, phase, moon: fromMoon, lagna: fromLagna });
  }
  if ([4, 8].includes(fromMoon)) {
    return phrase(locale, "yrSaturnDhaiya", { sign: signName, moon: fromMoon, lagna: fromLagna });
  }
  return phrase(locale, "yrSaturn", { sign: signName, moon: fromMoon, lagna: fromLagna });
}

function jupiterNote(locale: Locale, chart: Chart, sign: number): string {
  const fromMoon = houseFrom(chart.moonSign, sign);
  const fromLagna = houseFrom(chart.lagnaSign, sign);
  const key = [2, 5, 7, 9, 11].includes(fromMoon) ? "yrJupiterGood" : "yrJupiter";
  return phrase(locale, key, { sign: rashiName(locale, sign), moon: fromMoon, lagna: fromLagna });
}

export function buildYearReport(chart: Chart, now = new Date(), locale: Locale = "en"): YearReport {
  const startYear = now.getUTCFullYear();
  const years: YearSection[] = [];

  for (let offset = 0; offset < YEAR_COUNT; offset += 1) {
    const year = startYear + offset;
    const from = new Date(Date.UTC(year, 0, 1));
    const to = new Date(Date.UTC(year + 1, 0, 1));
    const mid = new Date(Date.UTC(year, 6, 1, 12));
    const periods: string[] = [];

    for (const maha of chart.dashas) {
      if (!overlaps(maha.start, maha.end, from, to)) continue;
      for (const antar of maha.antardashas) {
        if (!overlaps(antar.start, antar.end, from, to)) continue;
        const sliceStart = antar.start > from ? antar.start : from;
        const sliceEnd = antar.end < to ? antar.end : new Date(to.getTime() - 1);
        periods.push(
          phrase(locale, "yrPeriod", {
            maha: grahaName(locale, maha.lord),
            antar: grahaName(locale, antar.lord),
            start: formatPeriodDate(sliceStart, locale),
            end: formatPeriodDate(sliceEnd, locale),
          }),
        );
      }
    }

    const saturnStart = transitSign("Saturn", from);
    const saturnMid = transitSign("Saturn", mid);
    const jupiterStart = transitSign("Jupiter", from);
    const jupiterMid = transitSign("Jupiter", mid);
    const gochar = [saturnNote(locale, chart, saturnMid), jupiterNote(locale, chart, jupiterMid)];
    if (saturnStart !== saturnMid) {
      gochar.unshift(
        phrase(locale, "yrSignChange", {
          graha: grahaName(locale, "Saturn"),
          from: rashiName(locale, saturnStart),
          to: rashiName(locale, saturnMid),
        }),
      );
    }
    if (jupiterStart !== jupiterMid) {
      gochar.unshift(
        phrase(locale, "yrSignChange", {
          graha: grahaName(locale, "Jupiter"),
          from: rashiName(locale, jupiterStart),
          to: rashiName(locale, jupiterMid),
        }),
      );
    }

    const active =
      chart.dashas
        .flatMap((maha) => maha.antardashas.map((antar) => ({ maha, antar })))
        .find((item) => overlaps(item.antar.start, item.antar.end, mid, new Date(mid.getTime() + 1))) ??
      chart.dashas
        .flatMap((maha) => maha.antardashas.map((antar) => ({ maha, antar })))
        .find((item) => overlaps(item.antar.start, item.antar.end, from, to));
    const lord = active?.antar.lord ?? chart.currentDasha.maha.lord;
    const placement = chart.planets.find((item) => item.graha === lord);

    years.push({
      year,
      title: phrase(locale, "yrTitle", { year }),
      periods: periods.length ? periods : [phrase(locale, "yrNoPeriod")],
      gochar,
      work: areaNote(locale, chart, lord, [6, 10, 11], phrase(locale, "yrWork")),
      money: areaNote(locale, chart, lord, [2, 11], phrase(locale, "yrMoney")),
      marriage: areaNote(locale, chart, lord, [7], phrase(locale, "yrMarriage")),
      health: [
        areaNote(locale, chart, lord, [1, 6, 8], phrase(locale, "yrHealth")),
        placement
          ? phrase(locale, "yrLordPlace", {
              lord: grahaName(locale, lord),
              house: placement.house,
              sign: rashiName(locale, placement.sign),
              dignity: dignityWord(locale, placement.dignity),
              topic: houseTopic(locale, placement.house),
            })
          : "",
        phrase(locale, "yrRemedy", { lord: grahaName(locale, lord), remedy: remedyText(locale, lord) }),
      ]
        .filter(Boolean)
        .join(" "),
    });
  }

  return {
    intro: phrase(locale, "yrIntro", {
      name: chart.input.name || phrase(locale, "rNative"),
      lagna: rashiName(locale, chart.lagnaSign),
      rashi: rashiName(locale, chart.moonSign),
      from: startYear,
      to: startYear + YEAR_COUNT - 1,
    }),
    years,
    note: phrase(locale, chart.input.timeUnknown ? "yrTimeUnknown" : "yrNote"),
  };
}
