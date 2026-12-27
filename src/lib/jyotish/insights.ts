import * as Astronomy from "astronomy-engine";
import type { Locale } from "../i18n/locale";
import { grahaName, nakshatraName, rashiName } from "../i18n/terms";
import { buildChart, type BirthInput, type Chart } from "./chart";
import { DASHA_LORDS, DASHA_YEARS, nakshatraFromLongitude, navamsaSign, signIndex, type Graha } from "./constants";
import { formatPeriodDate, type AntarPeriod } from "./dasha";
import { lahiriAyanamsa, siderealLongitude } from "./ephemeris";
import { chandraHouse, reviewDay, taraFrom } from "./muhurta";
import { panchangaAt } from "./panchanga";
import { formatInZone } from "./time";
import { currentTransits } from "./transits";

const MANGLIK_HOUSES = [1, 4, 7, 8, 12];
const DAY_MS = 24 * 60 * 60 * 1000;

const NAME_SOUNDS: Record<string, [string, string, string, string]> = {
  Ashwini: ["Chu", "Che", "Cho", "La"],
  Bharani: ["Li", "Lu", "Le", "Lo"],
  Krittika: ["A", "I", "U", "E"],
  Rohini: ["O", "Va", "Vi", "Vu"],
  Mrigashira: ["Ve", "Vo", "Ka", "Ki"],
  Ardra: ["Ku", "Gha", "Ng", "Chha"],
  Punarvasu: ["Ke", "Ko", "Ha", "Hi"],
  Pushya: ["Hu", "He", "Ho", "Da"],
  Ashlesha: ["Di", "Du", "De", "Do"],
  Magha: ["Ma", "Mi", "Mu", "Me"],
  "Purva Phalguni": ["Mo", "Ta", "Ti", "Tu"],
  "Uttara Phalguni": ["Te", "To", "Pa", "Pi"],
  Hasta: ["Pu", "Sha", "Na", "Tha"],
  Chitra: ["Pe", "Po", "Ra", "Ri"],
  Swati: ["Ru", "Re", "Ro", "Ta"],
  Vishakha: ["Ti", "Tu", "Te", "To"],
  Anuradha: ["Na", "Ni", "Nu", "Ne"],
  Jyeshtha: ["No", "Ya", "Yi", "Yu"],
  Mula: ["Ye", "Yo", "Bha", "Bhi"],
  "Purva Ashadha": ["Bhu", "Dha", "Pha", "Dha"],
  "Uttara Ashadha": ["Bhe", "Bho", "Ja", "Ji"],
  Shravana: ["Ju", "Je", "Jo", "Gha"],
  Dhanishta: ["Ga", "Gi", "Gu", "Ge"],
  Shatabhisha: ["Go", "Sa", "Si", "Su"],
  "Purva Bhadrapada": ["Se", "So", "Da", "Di"],
  "Uttara Bhadrapada": ["Du", "Tha", "Jha", "Da"],
  Revati: ["De", "Do", "Cha", "Chi"],
};

export type SaturnWatch = {
  kind: "sade" | "dhaiya" | "clear";
  sign: string;
  house: number;
  phase: "rising" | "peak" | "setting" | null;
  until: Date | null;
};

export type BirthShift = {
  label: string;
  lagna: string;
  moon: string;
  nakshatra: string;
  sameLagna: boolean;
  sameMoon: boolean;
};

export function manglikOf(chart: Chart): { manglik: boolean; house: number } {
  const mars = chart.planets.find((planet) => planet.graha === "Mars");
  const house = mars?.house ?? 0;
  return { manglik: MANGLIK_HOUSES.includes(house), house };
}

export function namakaranSound(chart: Chart): string {
  const sounds = NAME_SOUNDS[chart.moonNakshatra];
  return sounds?.[chart.moonPada - 1] ?? "";
}

export function dailyReading(chart: Chart, now: Date, locale: Locale) {
  const day = panchangaAt(now, {
    latitude: chart.input.latitude,
    longitude: chart.input.longitude,
    timeZone: chart.input.timeZone,
  });
  const tara = taraFrom(chart.moonNakshatra, day.nakshatra);
  const house = chandraHouse(chart.moonSign, day.moonSign);
  return {
    moonSign: rashiName(locale, chart.moonSign),
    transitMoon: rashiName(locale, day.moonSign),
    nakshatra: nakshatraName(locale, day.nakshatra),
    tara: tara.name,
    favourable: tara.favourable,
    house,
  };
}

export function saturnWatch(chart: Chart, now: Date, locale: Locale): SaturnWatch {
  const current = saturnHouse(chart, now);
  const kind = current.house === 12 || current.house === 1 || current.house === 2 ? "sade" : current.house === 4 || current.house === 8 ? "dhaiya" : "clear";
  const phase = current.house === 12 ? "rising" : current.house === 1 ? "peak" : current.house === 2 ? "setting" : null;
  let until: Date | null = null;
  if (kind !== "clear") {
    let cursor = new Date(now.getTime() + 5 * DAY_MS);
    const limit = now.getTime() + 2800 * DAY_MS;
    while (cursor.getTime() < limit) {
      const next = saturnHouse(chart, cursor);
      const nextKind = next.house === 12 || next.house === 1 || next.house === 2 ? "sade" : next.house === 4 || next.house === 8 ? "dhaiya" : "clear";
      if (nextKind !== kind) {
        until = cursor;
        break;
      }
      cursor = new Date(cursor.getTime() + 5 * DAY_MS);
    }
  }
  return { kind, sign: rashiName(locale, current.sign), house: current.house, phase, until };
}

export function pratyantars(antar: AntarPeriod): { lord: Graha; start: Date; end: Date }[] {
  const antarYears = (antar.end.getTime() - antar.start.getTime()) / (365.2425 * DAY_MS);
  const startIndex = DASHA_LORDS.indexOf(antar.lord);
  const periods: { lord: Graha; start: Date; end: Date }[] = [];
  let cursor = antar.start;
  for (let step = 0; step < 9; step += 1) {
    const lord = DASHA_LORDS[(startIndex + step) % 9];
    const years = (antarYears * DASHA_YEARS[lord]) / 120;
    const end = step === 8 ? antar.end : new Date(cursor.getTime() + years * 365.2425 * DAY_MS);
    periods.push({ lord, start: cursor, end });
    cursor = end;
  }
  return periods;
}

export function currentPratyantar(antar: AntarPeriod | null, now: Date) {
  if (!antar) return null;
  return pratyantars(antar).find((period) => now >= period.start && now < period.end) ?? null;
}

export function birthTimeCheck(chart: Chart, locale: Locale): BirthShift[] {
  const offsets = chart.input.timeUnknown ? [-360, 0, 360] : [-15, 15];
  return offsets.map((minutes) => {
    const shifted = shiftBirth(chart.input, minutes);
    const other = buildChart(shifted);
    return {
      label: chart.input.timeUnknown ? shifted.time : `${minutes > 0 ? "+" : ""}${minutes} min`,
      lagna: rashiName(locale, other.lagnaSign),
      moon: rashiName(locale, other.moonSign),
      nakshatra: nakshatraName(locale, other.moonNakshatra),
      sameLagna: other.lagnaSign === chart.lagnaSign,
      sameMoon: other.moonSign === chart.moonSign && other.moonNakshatra === chart.moonNakshatra,
    };
  });
}

export function dateForPerson(chart: Chart, date: string, locale: Locale) {
  const review = reviewDay(
    chart,
    date,
    { latitude: chart.input.latitude, longitude: chart.input.longitude, timeZone: chart.input.timeZone },
    locale,
  );
  const weakMoon = review.chandraHouse !== null && [4, 8, 12].includes(review.chandraHouse);
  const suits = Boolean(review.tara?.favourable) && !weakMoon && review.panchanga?.karana !== "Vishti";
  return { review, suits };
}

export function chartFacts(chart: Chart, question: string, locale: Locale): string[] {
  const text = question.toLowerCase();
  const facts = [
    `Lagna ${rashiName(locale, chart.lagnaSign)} ${chart.lagnaDegree}`,
    `Moon ${rashiName(locale, chart.moonSign)}, ${nakshatraName(locale, chart.moonNakshatra)} pada ${chart.moonPada}`,
    `${grahaName(locale, chart.currentDasha.maha.lord)} mahadasha until ${formatPeriodDate(chart.currentDasha.maha.end, locale)}`,
  ];
  if (chart.currentDasha.antar) {
    facts.push(`${grahaName(locale, chart.currentDasha.antar.lord)} antardasha until ${formatPeriodDate(chart.currentDasha.antar.end, locale)}`);
  }
  const topic = /marri|vivah|spouse|wife|husband/.test(text)
    ? 7
    : /career|job|work|profession/.test(text)
      ? 10
      : /money|wealth|income/.test(text)
        ? 2
        : /health|illness/.test(text)
          ? 6
          : 0;
  if (topic) {
    const house = chart.houses.find((item) => item.house === topic);
    if (house) facts.push(`House ${topic} is ${rashiName(locale, house.sign)}${house.occupants.length ? `, with ${house.occupants.map((graha) => grahaName(locale, graha)).join(", ")}` : ""}`);
  }
  const saturn = currentTransits(chart, new Date(), locale).find((item) => item.graha === "Saturn");
  if (saturn) facts.push(`Saturn in ${saturn.signName}, house ${saturn.houseFromMoon} from the Moon`);
  if (chart.input.timeUnknown) facts.push("Birth time unknown, so Lagna and houses use noon");
  return facts;
}

export function navamsaHouses(chart: Chart) {
  const lagna = navamsaSign(chart.lagnaLongitude);
  return Array.from({ length: 12 }, (_, index) => {
    const house = index + 1;
    const sign = (lagna + index) % 12;
    const occupants = chart.planets.filter((planet) => navamsaSign(planet.longitude) === sign).map((planet) => planet.graha);
    return { house, sign, occupants };
  });
}

export function nakshatraDay(chart: Chart, now: Date, locale: Locale) {
  const target = chart.moonNakshatra;
  const here = moonNakshatraAt(now) === target;
  const leave = here ? moonNakshatraEdge(now, target, false) : null;
  const enter = here ? moonNakshatraEdge(leave ?? now, target, true) : moonNakshatraEdge(now, target, true);
  const zone = chart.input.timeZone;
  return {
    today: here,
    nakshatra: nakshatraName(locale, target),
    enter: enter ? formatInZone(enter, zone) : "",
    leave: leave ? formatInZone(leave, zone) : "",
    nextEnter: enter ? formatInZone(enter, zone) : "",
  };
}

export function nameStartsWithSound(name: string, sound: string): boolean {
  const cleaned = name.trim().toLowerCase().replace(/[^a-z]/g, "");
  const start = sound.trim().toLowerCase().replace(/[^a-z]/g, "");
  return start.length > 0 && cleaned.startsWith(start);
}

export function dashaCountdown(chart: Chart, now: Date) {
  const antar = chart.currentDasha.antar;
  const pratyantar = currentPratyantar(antar, now);
  const parts = antar ? pratyantars(antar) : [];
  const pratyantarIndex = pratyantar
    ? parts.findIndex((part) => part.start.getTime() === pratyantar.start.getTime())
    : -1;
  const nextPratyantar = pratyantarIndex >= 0 ? parts[pratyantarIndex + 1] ?? null : null;
  const antars = chart.currentDasha.maha.antardashas;
  const antarIndex = antar ? antars.findIndex((item) => item.start.getTime() === antar.start.getTime()) : -1;
  const nextAntar = antarIndex >= 0 ? antars[antarIndex + 1] ?? nextMahaAntar(chart, now) : null;
  return {
    antarLord: antar?.lord ?? null,
    antarDays: antar ? daysLeft(antar.end, now) : null,
    antarEnd: antar?.end ?? null,
    nextAntarLord: nextAntar?.lord ?? null,
    pratyantarLord: pratyantar?.lord ?? null,
    pratyantarDays: pratyantar ? daysLeft(pratyantar.end, now) : null,
    pratyantarEnd: pratyantar?.end ?? null,
    nextPratyantarLord: nextPratyantar?.lord ?? (antarIndex >= 0 && !nextPratyantar ? nextAntar?.lord ?? null : null),
  };
}

export function nextEclipse(chart: Chart, now: Date, locale: Locale) {
  const lunar = nextVisibleLunar(now);
  const solar = Astronomy.SearchGlobalSolarEclipse(now);
  const lunarAt = lunar?.peak.date ?? null;
  const solarAt = solar.peak.date;
  const useLunar = Boolean(lunarAt && lunarAt.getTime() <= solarAt.getTime());
  const at = useLunar && lunarAt ? lunarAt : solarAt;
  const kind = useLunar && lunar ? lunar.kind : solar.kind;
  const ayanamsa = lahiriAyanamsa(at);
  const sign = signIndex(siderealLongitude("Moon", at, ayanamsa));
  return {
    type: useLunar ? "lunar" : "solar",
    kind: eclipseArticle(kind) + " " + kind,
    at,
    when: formatInZone(at, chart.input.timeZone),
    sign: rashiName(locale, sign),
    moonHouse: ((sign - chart.moonSign + 12) % 12) + 1,
    lagnaHouse: ((sign - chart.lagnaSign + 12) % 12) + 1,
  };
}

export function birthSky(chart: Chart) {
  return {
    lagna: chart.lagnaLongitude,
    planets: chart.planets.map((planet) => ({
      graha: planet.graha,
      longitude: planet.longitude,
      retrograde: planet.retrograde,
    })),
  };
}

function daysLeft(end: Date, now: Date) {
  return Math.max(0, Math.ceil((end.getTime() - now.getTime()) / DAY_MS));
}

function nextMahaAntar(chart: Chart, now: Date) {
  const index = chart.dashas.findIndex(
    (period) => period.lord === chart.currentDasha.maha.lord && period.start.getTime() === chart.currentDasha.maha.start.getTime(),
  );
  const next = index >= 0 ? chart.dashas[index + 1] : null;
  if (!next || now >= next.end) return null;
  return next.antardashas[0] ?? null;
}

function moonNakshatraAt(at: Date) {
  return nakshatraFromLongitude(siderealLongitude("Moon", at, lahiriAyanamsa(at))).name;
}

function moonNakshatraEdge(from: Date, target: string, entering: boolean): Date | null {
  const step = 3 * 60 * 60 * 1000;
  let cursor = new Date(from.getTime() + (entering && moonNakshatraAt(from) === target ? step : 0));
  const limit = from.getTime() + 34 * DAY_MS;
  while (cursor.getTime() <= limit) {
    const inside = moonNakshatraAt(cursor) === target;
    if (entering ? inside : !inside) {
      let low = cursor.getTime() - step;
      let high = cursor.getTime();
      while (high - low > 60 * 1000) {
        const mid = Math.floor((low + high) / 2);
        const midInside = moonNakshatraAt(new Date(mid)) === target;
        if (entering ? midInside : !midInside) high = mid;
        else low = mid;
      }
      return new Date(high);
    }
    cursor = new Date(cursor.getTime() + step);
  }
  return null;
}

function eclipseArticle(kind: string) {
  return /^[aeiou]/i.test(kind) ? "an" : "a";
}

function nextVisibleLunar(now: Date) {
  let eclipse = Astronomy.SearchLunarEclipse(now);
  for (let step = 0; step < 8; step += 1) {
    if (eclipse.kind !== Astronomy.EclipseKind.Penumbral) return eclipse;
    eclipse = Astronomy.NextLunarEclipse(eclipse.peak);
  }
  return eclipse.kind === Astronomy.EclipseKind.Penumbral ? null : eclipse;
}

function saturnHouse(chart: Chart, at: Date) {
  const longitude = siderealLongitude("Saturn", at, lahiriAyanamsa(at));
  const sign = signIndex(longitude);
  return { sign, house: ((sign - chart.moonSign + 12) % 12) + 1 };
}

function shiftBirth(input: BirthInput, minutes: number): BirthInput {
  const [year, month, day] = input.date.split("-").map(Number);
  const [hour, minute] = (input.timeUnknown ? "12:00" : input.time).split(":").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day, hour, minute + minutes));
  return {
    ...input,
    date: shifted.toISOString().slice(0, 10),
    time: `${String(shifted.getUTCHours()).padStart(2, "0")}:${String(shifted.getUTCMinutes()).padStart(2, "0")}`,
    timeUnknown: false,
  };
}
