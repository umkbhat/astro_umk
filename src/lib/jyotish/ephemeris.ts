import * as Astronomy from "astronomy-engine";
import { normalizeDegrees, type Graha } from "./constants";

const BODY: Partial<Record<Graha, Astronomy.Body>> = {
  Moon: Astronomy.Body.Moon,
  Mars: Astronomy.Body.Mars,
  Mercury: Astronomy.Body.Mercury,
  Jupiter: Astronomy.Body.Jupiter,
  Venus: Astronomy.Body.Venus,
  Saturn: Astronomy.Body.Saturn,
};

export function lahiriAyanamsa(date: Date): number {
  const time = Astronomy.MakeTime(date);
  const t = time.ut / 36525;
  return 23.8570922 + (5029.0966 * t + 1.1116 * t * t) / 3600;
}

export function tropicalLongitude(graha: Graha, date: Date): number {
  if (graha === "Sun") return Astronomy.SunPosition(date).elon;
  if (graha === "Rahu" || graha === "Ketu") {
    const t = Astronomy.MakeTime(date).ut / 36525;
    const rahu = normalizeDegrees(
      125.04452 - 1934.136261 * t + 0.0020708 * t * t + (t * t * t) / 450000,
    );
    return graha === "Rahu" ? rahu : normalizeDegrees(rahu + 180);
  }
  const body = BODY[graha];
  if (!body) throw new Error(`No ephemeris body for ${graha}`);
  // EclipticLongitude is heliocentric. Jyotish needs the geocentric ecliptic of date.
  return Astronomy.Ecliptic(Astronomy.GeoVector(body, date, true)).elon;
}

export function siderealLongitude(graha: Graha, date: Date, ayanamsa: number): number {
  return normalizeDegrees(tropicalLongitude(graha, date) - ayanamsa);
}

export function longitudeSpeed(graha: Graha, date: Date): number {
  if (graha === "Rahu" || graha === "Ketu") return -0.053;
  const stepMs = 12 * 60 * 60 * 1000;
  const before = tropicalLongitude(graha, new Date(date.getTime() - stepMs));
  const after = tropicalLongitude(graha, new Date(date.getTime() + stepMs));
  let delta = normalizeDegrees(after - before);
  if (delta > 180) delta -= 360;
  return delta;
}

export function meanObliquity(date: Date): number {
  const t = Astronomy.MakeTime(date).ut / 36525;
  return 23.4392911 - 0.0130042 * t - 1.64e-7 * t * t + 5.04e-7 * t * t * t;
}

/** Tropical ascendant in degrees, using apparent sidereal time. */
export function tropicalAscendant(date: Date, latitude: number, longitude: number): number {
  const gast = Astronomy.SiderealTime(date);
  const ramc = normalizeDegrees(gast * 15 + longitude);
  const ramcRad = (ramc * Math.PI) / 180;
  const latRad = (latitude * Math.PI) / 180;
  const epsRad = (meanObliquity(date) * Math.PI) / 180;
  const y = Math.cos(ramcRad);
  const x = -(
    Math.sin(ramcRad) * Math.cos(epsRad) +
    Math.tan(latRad) * Math.sin(epsRad)
  );
  return normalizeDegrees((Math.atan2(y, x) * 180) / Math.PI);
}

export function sunriseUtc(
  date: Date,
  latitude: number,
  longitude: number,
): Date | null {
  return riseSetUtc(date, latitude, longitude, 1);
}

export function sunsetUtc(
  date: Date,
  latitude: number,
  longitude: number,
): Date | null {
  return riseSetUtc(date, latitude, longitude, -1);
}

function riseSetUtc(
  date: Date,
  latitude: number,
  longitude: number,
  direction: 1 | -1,
): Date | null {
  const observer = new Astronomy.Observer(latitude, longitude, 0);
  const found = Astronomy.SearchRiseSet(
    Astronomy.Body.Sun,
    observer,
    direction,
    date,
    1.5,
  );
  return found ? found.date : null;
}
