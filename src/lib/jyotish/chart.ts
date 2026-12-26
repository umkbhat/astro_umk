import {
  COMBUST_ORB,
  DEBILITATION,
  EXALTATION,
  GRAHAS,
  HOUSE_TOPICS,
  KARANA_MOVABLE,
  OWN_SIGNS,
  RASHIS,
  TITHI_NAMES,
  VARA_NAMES,
  YOGA_NAMES,
  formatDms,
  nakshatraFromLongitude,
  navamsaSign,
  normalizeDegrees,
  signIndex,
  type Graha,
} from "./constants";
import {
  lahiriAyanamsa,
  longitudeSpeed,
  siderealLongitude,
  sunriseUtc,
  tropicalAscendant,
} from "./ephemeris";
import { weekdayInZone, zonedLocalToUtc } from "./time";
import { buildDashas, type AntarPeriod, type DashaPeriod } from "./dasha";

export type BirthInput = {
  name: string;
  date: string;
  time: string;
  timeUnknown: boolean;
  placeName: string;
  latitude: number;
  longitude: number;
  timeZone: string;
};

export type PlanetPlacement = {
  graha: Graha;
  longitude: number;
  sign: number;
  signName: string;
  degree: string;
  house: number;
  nakshatra: string;
  pada: number;
  nakshatraLord: string;
  retrograde: boolean;
  combust: boolean;
  dignity: string;
  navamsa: string;
};

export type Chart = {
  input: BirthInput;
  utcIso: string;
  ayanamsa: number;
  lagnaLongitude: number;
  lagnaSign: number;
  lagnaName: string;
  lagnaDegree: string;
  lagnaNakshatra: string;
  moonSign: number;
  moonSignName: string;
  sunSign: number;
  sunSignName: string;
  moonNakshatra: string;
  moonPada: number;
  moonNakshatraLord: string;
  planets: PlanetPlacement[];
  houses: { house: number; sign: number; signName: string; topic: string; occupants: Graha[] }[];
  panchang: {
    vara: string;
    tithi: string;
    paksha: string;
    yoga: string;
    karana: string;
    sunrise: string | null;
  };
  dashas: DashaPeriod[];
  currentDasha: { maha: DashaPeriod; antar: AntarPeriod | null };
  yogas: string[];
  notes: string[];
};

function dignityOf(graha: Graha, sign: number): string {
  if (EXALTATION[graha] === sign) return "Exalted";
  if (DEBILITATION[graha] === sign) return "Debilitated";
  if (OWN_SIGNS[graha].includes(sign)) return "Own sign";
  return "Neutral";
}

function angularSeparation(a: number, b: number): number {
  const delta = Math.abs(normalizeDegrees(a - b));
  return delta > 180 ? 360 - delta : delta;
}

function karanaName(index: number): string {
  if (index === 0) return "Kimstughna";
  if (index >= 57) return ["Shakuni", "Chatushpada", "Naga"][index - 57] ?? "Kimstughna";
  return KARANA_MOVABLE[(index - 1) % 7];
}

function detectYogas(planets: PlanetPlacement[], lagnaSign: number): string[] {
  const byName = Object.fromEntries(planets.map((planet) => [planet.graha, planet])) as Record<
    Graha,
    PlanetPlacement
  >;
  const yogas: string[] = [];
  const moon = byName.Moon;
  const jupiter = byName.Jupiter;
  const mars = byName.Mars;
  const houseFrom = (fromSign: number, planet: PlanetPlacement) =>
    ((planet.sign - fromSign + 12) % 12) + 1;

  const kendraFromMoon = [1, 4, 7, 10];
  if (kendraFromMoon.includes(houseFrom(moon.sign, jupiter))) {
    yogas.push("Gaja Kesari Yoga: Jupiter is in a kendra from the Moon, a classical mark of steadiness and counsel.");
  }

  const marsHouses = [1, 4, 7, 8, 12];
  if (marsHouses.includes(mars.house)) {
    yogas.push(
      `Manglik indication from Lagna: Mars occupies house ${mars.house}. Many families also check Mars from the Moon and Venus before treating this as settled.`,
    );
  }

  const sun = byName.Sun;
  const mercury = byName.Mercury;
  if (sun.sign === mercury.sign) {
    yogas.push("Budhaditya Yoga: Sun and Mercury share a sign, favouring analysis, speech, and administration when Mercury is not badly combust.");
  }

  const rahu = byName.Rahu;
  const ketu = byName.Ketu;
  const others = planets.filter((planet) => planet.graha !== "Rahu" && planet.graha !== "Ketu");
  const between = (start: number, end: number, value: number) => {
    const span = normalizeDegrees(end - start);
    const pos = normalizeDegrees(value - start);
    return pos > 0 && pos < span;
  };
  const allOneSide = others.every((planet) => between(rahu.longitude, ketu.longitude, planet.longitude));
  const allOtherSide = others.every((planet) => between(ketu.longitude, rahu.longitude, planet.longitude));
  if (allOneSide || allOtherSide) {
    yogas.push("Kaal Sarpa pattern: the seven grahas fall on one side of the Rahu–Ketu axis. Treat this as a theme of intensity, not as a verdict.");
  }

  const lagnaLord = RASHIS[lagnaSign].lord as Graha;
  const lord = byName[lagnaLord];
  if (lord && [1, 4, 5, 7, 9, 10].includes(lord.house)) {
    yogas.push(`Lagna lord ${lagnaLord} sits in house ${lord.house}, which supports the chart's capacity to act on its own promise.`);
  }

  return yogas;
}

export function buildChart(input: BirthInput, now = new Date()): Chart {
  const [year, month, day] = input.date.split("-").map(Number);
  const [hour, minute] = (input.timeUnknown ? "12:00" : input.time).split(":").map(Number);
  if (![year, month, day, hour, minute].every((value) => Number.isFinite(value))) {
    throw new Error("Enter a valid birth date and time.");
  }
  if (input.latitude < -90 || input.latitude > 90 || input.longitude < -180 || input.longitude > 180) {
    throw new Error("Birth coordinates are out of range.");
  }

  const utc = zonedLocalToUtc(year, month, day, hour, minute, input.timeZone);
  const ayanamsa = lahiriAyanamsa(utc);
  const lagnaLongitude = normalizeDegrees(
    tropicalAscendant(utc, input.latitude, input.longitude) - ayanamsa,
  );
  const lagnaSign = signIndex(lagnaLongitude);
  const lagnaNak = nakshatraFromLongitude(lagnaLongitude);

  const raw = GRAHAS.map((graha) => {
    const longitude = siderealLongitude(graha, utc, ayanamsa);
    return { graha, longitude, speed: longitudeSpeed(graha, utc) };
  });
  const sunLon = raw.find((item) => item.graha === "Sun")!.longitude;

  const planets: PlanetPlacement[] = raw.map((item) => {
    const sign = signIndex(item.longitude);
    const nak = nakshatraFromLongitude(item.longitude);
    const house = ((sign - lagnaSign + 12) % 12) + 1;
    const orb = COMBUST_ORB[item.graha];
    const combust =
      item.graha !== "Sun" &&
      item.graha !== "Rahu" &&
      item.graha !== "Ketu" &&
      orb !== undefined &&
      angularSeparation(item.longitude, sunLon) <= orb;
    return {
      graha: item.graha,
      longitude: item.longitude,
      sign,
      signName: RASHIS[sign].en,
      degree: formatDms(item.longitude),
      house,
      nakshatra: nak.name,
      pada: nak.pada,
      nakshatraLord: nak.lord,
      retrograde: item.speed < 0,
      combust,
      dignity: dignityOf(item.graha, sign),
      navamsa: RASHIS[navamsaSign(item.longitude)].en,
    };
  });

  const moon = planets.find((planet) => planet.graha === "Moon")!;
  const sun = planets.find((planet) => planet.graha === "Sun")!;
  const moonNak = nakshatraFromLongitude(moon.longitude);

  const houses = Array.from({ length: 12 }, (_, index) => {
    const sign = (lagnaSign + index) % 12;
    return {
      house: index + 1,
      sign,
      signName: RASHIS[sign].en,
      topic: HOUSE_TOPICS[index],
      occupants: planets.filter((planet) => planet.house === index + 1).map((planet) => planet.graha),
    };
  });

  const elongation = normalizeDegrees(moon.longitude - sun.longitude);
  const tithiIndex = Math.min(29, Math.floor(elongation / 12));
  const yogaIndex = Math.min(26, Math.floor(normalizeDegrees(sun.longitude + moon.longitude) / (360 / 27)));
  const karanaIndex = Math.min(59, Math.floor(elongation / 6));

  const localMidnight = zonedLocalToUtc(year, month, day, 0, 0, input.timeZone);
  const sunrise = sunriseUtc(localMidnight, input.latitude, input.longitude);
  let varaDate = utc;
  if (sunrise && utc.getTime() < sunrise.getTime()) {
    varaDate = new Date(utc.getTime() - 12 * 60 * 60 * 1000);
  }
  const varaIndex = weekdayInZone(varaDate, input.timeZone);

  const dashas = buildDashas(utc, moon.longitude);
  const current = findCurrentDasha(dashas, now);

  const notes = [
    "Positions are sidereal, using the Lahiri (Chitrapaksha) ayanamsa and whole-sign houses.",
    "Rahu and Ketu use the mean lunar nodes.",
    `Lahiri ayanamsa at birth: ${ayanamsa.toFixed(4)}°.`,
  ];
  if (input.timeUnknown) {
    notes.push(
      "Birth time was marked unknown, so the chart uses 12:00 local time. Lagna, houses, and the dasha balance can shift if the real time differs.",
    );
  }

  return {
    input,
    utcIso: utc.toISOString(),
    ayanamsa,
    lagnaLongitude,
    lagnaSign,
    lagnaName: RASHIS[lagnaSign].en,
    lagnaDegree: formatDms(lagnaLongitude),
    lagnaNakshatra: `${lagnaNak.name} pada ${lagnaNak.pada}`,
    moonSign: moon.sign,
    moonSignName: moon.signName,
    sunSign: sun.sign,
    sunSignName: sun.signName,
    moonNakshatra: moonNak.name,
    moonPada: moonNak.pada,
    moonNakshatraLord: moonNak.lord,
    planets,
    houses,
    panchang: {
      vara: VARA_NAMES[varaIndex] ?? "Unknown",
      tithi: TITHI_NAMES[tithiIndex],
      paksha: tithiIndex < 15 ? "Shukla" : "Krishna",
      yoga: YOGA_NAMES[yogaIndex],
      karana: karanaName(karanaIndex),
      sunrise: sunrise
        ? new Intl.DateTimeFormat("en-IN", {
            timeZone: input.timeZone,
            hour: "2-digit",
            minute: "2-digit",
          }).format(sunrise)
        : null,
    },
    dashas,
    currentDasha: current,
    yogas: detectYogas(planets, lagnaSign),
    notes,
  };
}

export function findCurrentDasha(dashas: DashaPeriod[], now: Date) {
  const maha =
    dashas.find((period) => now >= period.start && now < period.end) ?? dashas[dashas.length - 1];
  const antar =
    maha.antardashas.find((period) => now >= period.start && now < period.end) ?? null;
  return { maha, antar };
}

export function chartSummaryLine(chart: Chart): string {
  return `${chart.input.name || "Native"} · Lagna ${chart.lagnaName} · Chandra ${chart.moonSignName} · ${chart.moonNakshatra} pada ${chart.moonPada}`;
}
