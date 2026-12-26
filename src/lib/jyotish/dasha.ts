import { LOCALE_META, type Locale } from "../i18n/locale";
import {
  DASHA_LORDS,
  DASHA_YEARS,
  nakshatraFromLongitude,
  type Graha,
} from "./constants";

const YEAR_MS = 365.2425 * 24 * 60 * 60 * 1000;

export type AntarPeriod = {
  lord: Graha;
  start: Date;
  end: Date;
};

export type DashaPeriod = {
  lord: Graha;
  start: Date;
  end: Date;
  antardashas: AntarPeriod[];
};

function addYears(date: Date, years: number): Date {
  return new Date(date.getTime() + years * YEAR_MS);
}

function antardashasFor(lord: Graha, start: Date, end: Date): AntarPeriod[] {
  const totalYears = DASHA_YEARS[lord];
  const startIndex = DASHA_LORDS.indexOf(lord);
  const periods: AntarPeriod[] = [];
  let cursor = start;
  for (let step = 0; step < 9; step += 1) {
    const antarLord = DASHA_LORDS[(startIndex + step) % 9];
    const years = (totalYears * DASHA_YEARS[antarLord]) / 120;
    const next = step === 8 ? end : addYears(cursor, years);
    periods.push({ lord: antarLord, start: cursor, end: next });
    cursor = next;
  }
  return periods;
}

export function buildDashas(birth: Date, moonLongitude: number): DashaPeriod[] {
  const nak = nakshatraFromLongitude(moonLongitude);
  const lord = nak.lord as Graha;
  const balanceYears = (1 - nak.fractionElapsed) * DASHA_YEARS[lord];
  const periods: DashaPeriod[] = [];
  let cursor = birth;
  let index = DASHA_LORDS.indexOf(lord);
  let years = balanceYears;

  for (let cycle = 0; cycle < 12; cycle += 1) {
    const mahaLord = DASHA_LORDS[index % 9];
    const end = addYears(cursor, years);
    periods.push({
      lord: mahaLord,
      start: cursor,
      end,
      antardashas: antardashasFor(mahaLord, cursor, end),
    });
    cursor = end;
    index += 1;
    years = DASHA_YEARS[DASHA_LORDS[index % 9]];
    if (cursor.getTime() > birth.getTime() + 120 * YEAR_MS) break;
  }
  return periods;
}

export function formatPeriodDate(date: Date, locale: Locale = "en"): string {
  return new Intl.DateTimeFormat(LOCALE_META[locale].bcp47, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}
