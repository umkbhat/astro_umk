import {
  KARANA_MOVABLE,
  NAKSHATRAS,
  RASHIS,
  TITHI_NAMES,
  VARA_NAMES,
  YOGA_NAMES,
  nakshatraFromLongitude,
  normalizeDegrees,
  signIndex,
} from "./constants";
import { lahiriAyanamsa, siderealLongitude, sunriseUtc, sunsetUtc, tropicalAscendant } from "./ephemeris";
import { weekdayInZone, ymdInZone, zonedLocalToUtc } from "./time";

export type PanchangaPlace = {
  latitude: number;
  longitude: number;
  timeZone: string;
};

export type PanchangaMoment = {
  at: Date;
  vara: string;
  varaIndex: number;
  tithi: string;
  tithiIndex: number;
  paksha: "Shukla" | "Krishna";
  nakshatra: string;
  nakshatraIndex: number;
  pada: number;
  yoga: string;
  yogaIndex: number;
  karana: string;
  moonSign: number;
  moonSignName: string;
  sunSign: number;
  sunSignName: string;
  lagnaSign: number;
  lagnaName: string;
  ayanamsa: number;
};

export type DayPanchanga = {
  date: string;
  sunrise: Date | null;
  sunset: Date | null;
  atSunrise: PanchangaMoment | null;
};

function karanaName(index: number): string {
  if (index === 0) return "Kimstughna";
  if (index >= 57) return ["Shakuni", "Chatushpada", "Naga"][index - 57] ?? "Kimstughna";
  return KARANA_MOVABLE[(index - 1) % 7];
}

export function panchangaAt(at: Date, place: PanchangaPlace): PanchangaMoment {
  const ayanamsa = lahiriAyanamsa(at);
  const sun = siderealLongitude("Sun", at, ayanamsa);
  const moon = siderealLongitude("Moon", at, ayanamsa);
  const elongation = normalizeDegrees(moon - sun);
  const tithiIndex = Math.min(29, Math.floor(elongation / 12));
  const yogaIndex = Math.min(26, Math.floor(normalizeDegrees(sun + moon) / (360 / 27)));
  const karanaIndex = Math.min(59, Math.floor(elongation / 6));
  const nak = nakshatraFromLongitude(moon);
  const moonSign = signIndex(moon);
  const sunSign = signIndex(sun);
  const lagnaLongitude = normalizeDegrees(
    tropicalAscendant(at, place.latitude, place.longitude) - ayanamsa,
  );
  const lagnaSign = signIndex(lagnaLongitude);

  const local = ymdInZone(at, place.timeZone);
  const midnight = zonedLocalToUtc(local.year, local.month, local.day, 0, 0, place.timeZone);
  const sunrise = sunriseUtc(midnight, place.latitude, place.longitude);
  let varaDate = at;
  if (sunrise && at.getTime() < sunrise.getTime()) {
    varaDate = new Date(at.getTime() - 12 * 60 * 60 * 1000);
  }
  const varaIndex = weekdayInZone(varaDate, place.timeZone);

  return {
    at,
    vara: VARA_NAMES[varaIndex] ?? "Unknown",
    varaIndex,
    tithi: TITHI_NAMES[tithiIndex],
    tithiIndex,
    paksha: tithiIndex < 15 ? "Shukla" : "Krishna",
    nakshatra: nak.name,
    nakshatraIndex: nak.index,
    pada: nak.pada,
    yoga: YOGA_NAMES[yogaIndex],
    yogaIndex,
    karana: karanaName(karanaIndex),
    moonSign,
    moonSignName: RASHIS[moonSign].en,
    sunSign,
    sunSignName: RASHIS[sunSign].en,
    lagnaSign,
    lagnaName: RASHIS[lagnaSign].en,
    ayanamsa,
  };
}

export function dayPanchanga(date: string, place: PanchangaPlace): DayPanchanga {
  const [year, month, day] = date.split("-").map(Number);
  const midnight = zonedLocalToUtc(year, month, day, 0, 0, place.timeZone);
  const sunrise = sunriseUtc(midnight, place.latitude, place.longitude);
  const sunset = sunsetUtc(midnight, place.latitude, place.longitude);
  return {
    date,
    sunrise,
    sunset,
    atSunrise: sunrise ? panchangaAt(sunrise, place) : null,
  };
}

export function nakshatraIndex(name: string): number {
  return NAKSHATRAS.findIndex((item) => item.name === name);
}
