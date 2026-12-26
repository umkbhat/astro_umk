import type { Chart } from "./chart";
import { dayPanchanga, nakshatraIndex, panchangaAt, type PanchangaMoment, type PanchangaPlace } from "./panchanga";
import { ymdInZone, zonedLocalToUtc } from "./time";

export type MuhurtaEventId =
  | "marriage"
  | "upanayana"
  | "namakarana"
  | "griha"
  | "travel"
  | "business"
  | "vehicle"
  | "vidya";

export type MuhurtaEvent = {
  id: MuhurtaEventId;
  title: string;
  lead: string;
  nakshatras: string[];
  avoidVara: number[];
  preferVara: number[];
  avoidRikta: boolean;
  preferUttarayana: boolean;
};

export const MUHURTA_EVENTS: MuhurtaEvent[] = [
  {
    id: "marriage",
    title: "Marriage",
    lead: "Vivaha windows that suit this janma nakshatra and rashi.",
    nakshatras: [
      "Rohini",
      "Mrigashira",
      "Magha",
      "Uttara Phalguni",
      "Hasta",
      "Swati",
      "Anuradha",
      "Mula",
      "Uttara Ashadha",
      "Uttara Bhadrapada",
      "Revati",
    ],
    avoidVara: [2, 6],
    preferVara: [1, 3, 4, 5],
    avoidRikta: true,
    preferUttarayana: false,
  },
  {
    id: "upanayana",
    title: "Upanayana",
    lead: "Sacred-thread windows, with uttarayana preferred.",
    nakshatras: [
      "Ashwini",
      "Rohini",
      "Mrigashira",
      "Punarvasu",
      "Pushya",
      "Uttara Phalguni",
      "Hasta",
      "Chitra",
      "Swati",
      "Anuradha",
      "Uttara Ashadha",
      "Shravana",
      "Dhanishta",
      "Uttara Bhadrapada",
      "Revati",
    ],
    avoidVara: [2, 6],
    preferVara: [1, 3, 4],
    avoidRikta: true,
    preferUttarayana: true,
  },
  {
    id: "namakarana",
    title: "Namakarana",
    lead: "Naming-ceremony windows from the child's janma nakshatra.",
    nakshatras: ["Ashwini", "Rohini", "Mrigashira", "Punarvasu", "Pushya", "Hasta", "Swati", "Anuradha", "Shravana", "Revati"],
    avoidVara: [2, 6],
    preferVara: [1, 3, 4, 5],
    avoidRikta: true,
    preferUttarayana: false,
  },
  {
    id: "griha",
    title: "Griha pravesh",
    lead: "House-entry windows. Tuesday is set aside.",
    nakshatras: [
      "Rohini",
      "Mrigashira",
      "Uttara Phalguni",
      "Chitra",
      "Anuradha",
      "Uttara Ashadha",
      "Dhanishta",
      "Uttara Bhadrapada",
      "Revati",
    ],
    avoidVara: [2],
    preferVara: [1, 3, 4, 5],
    avoidRikta: true,
    preferUttarayana: true,
  },
  {
    id: "travel",
    title: "Travel",
    lead: "Journey windows with a supportive tara from the birth star.",
    nakshatras: ["Ashwini", "Mrigashira", "Punarvasu", "Pushya", "Hasta", "Anuradha", "Shravana", "Dhanishta", "Revati"],
    avoidVara: [2],
    preferVara: [1, 3, 4, 5],
    avoidRikta: false,
    preferUttarayana: false,
  },
  {
    id: "business",
    title: "New work",
    lead: "Opening a shop, signing work, or starting a venture.",
    nakshatras: ["Ashwini", "Rohini", "Pushya", "Hasta", "Chitra", "Anuradha", "Uttara Ashadha", "Shravana", "Revati"],
    avoidVara: [2, 6],
    preferVara: [3, 4, 5],
    avoidRikta: true,
    preferUttarayana: false,
  },
  {
    id: "vehicle",
    title: "Vehicle",
    lead: "Buying or first using a vehicle.",
    nakshatras: ["Ashwini", "Rohini", "Mrigashira", "Pushya", "Hasta", "Chitra", "Swati", "Anuradha", "Shravana", "Revati"],
    avoidVara: [2],
    preferVara: [1, 3, 4, 5],
    avoidRikta: true,
    preferUttarayana: false,
  },
  {
    id: "vidya",
    title: "Vidyarambha",
    lead: "Starting study or a course.",
    nakshatras: ["Ashwini", "Punarvasu", "Pushya", "Hasta", "Chitra", "Swati", "Shravana", "Revati"],
    avoidVara: [2, 6],
    preferVara: [3, 4, 5],
    avoidRikta: true,
    preferUttarayana: false,
  },
];

const TARA_NAMES = [
  "Janma",
  "Sampat",
  "Vipat",
  "Kshema",
  "Pratyak",
  "Sadhaka",
  "Vadha",
  "Mitra",
  "Parama Mitra",
] as const;

const HARD_YOGAS = new Set(["Vyatipata", "Vaidhriti"]);
const HARSH_YOGAS = new Set(["Vishkumbha", "Atiganda", "Shula", "Ganda", "Vyaghata", "Parigha"]);
const GOOD_CHANDRA = new Set([1, 3, 6, 7, 10, 11]);
const WEAK_CHANDRA = new Set([4, 8, 12]);

export type TaraReading = {
  name: (typeof TARA_NAMES)[number];
  favourable: boolean;
  count: number;
};

export type DayReview = {
  date: string;
  sunrise: Date | null;
  sunset: Date | null;
  panchanga: PanchangaMoment | null;
  tara: TaraReading | null;
  chandraHouse: number | null;
  chandraNote: string;
  notes: string[];
};

export type MuhurtaWindow = {
  date: string;
  start: Date;
  end: Date;
  score: number;
  panchanga: PanchangaMoment;
  tara: TaraReading;
  chandraHouse: number;
  reasons: string[];
  cautions: string[];
};

export function taraFrom(janmaNakshatra: string, dayNakshatra: string): TaraReading {
  const start = nakshatraIndex(janmaNakshatra);
  const day = nakshatraIndex(dayNakshatra);
  const count = ((day - start + 27) % 27) + 1;
  const name = TARA_NAMES[(count - 1) % 9];
  const favourable = !["Janma", "Vipat", "Pratyak", "Vadha"].includes(name);
  return { name, favourable, count };
}

export function chandraHouse(janmaMoonSign: number, transitMoonSign: number): number {
  return ((transitMoonSign - janmaMoonSign + 12) % 12) + 1;
}

function chandraNote(house: number): string {
  if (GOOD_CHANDRA.has(house)) {
    return `Chandra bala is supportive: the Moon is in house ${house} from the janma rashi.`;
  }
  if (WEAK_CHANDRA.has(house)) {
    return `Chandra bala is weak: the Moon is in house ${house} from the janma rashi.`;
  }
  return `Chandra bala is ordinary: the Moon is in house ${house} from the janma rashi.`;
}

function isRikta(tithiIndex: number): boolean {
  const inPaksha = (tithiIndex % 15) + 1;
  return inPaksha === 4 || inPaksha === 9 || inPaksha === 14;
}

function isUttarayana(sunSign: number): boolean {
  return sunSign >= 9 || sunSign <= 2;
}

export function reviewDay(chart: Chart, date: string, place: PanchangaPlace): DayReview {
  const day = dayPanchanga(date, place);
  const panchanga = day.atSunrise;
  if (!panchanga) {
    return {
      date,
      sunrise: day.sunrise,
      sunset: day.sunset,
      panchanga: null,
      tara: null,
      chandraHouse: null,
      chandraNote: "Sunrise could not be found for this place and date.",
      notes: [],
    };
  }
  const tara = taraFrom(chart.moonNakshatra, panchanga.nakshatra);
  const house = chandraHouse(chart.moonSign, panchanga.moonSign);
  const notes = [
    `Janma nakshatra ${chart.moonNakshatra}, janma rashi ${chart.moonSignName}.`,
    `Tara is ${tara.name}, counted from the birth star. ${tara.favourable ? "This tara is generally usable." : "This tara is usually set aside for a new beginning."}`,
    chandraNote(house),
  ];
  if (panchanga.karana === "Vishti") notes.push("Vishti karana, also called Bhadra, is running at sunrise.");
  if (HARD_YOGAS.has(panchanga.yoga)) notes.push(`${panchanga.yoga} yoga is avoided for most new beginnings.`);
  if (chart.input.timeUnknown) {
    notes.push("Birth time was unknown, so the janma nakshatra may shift if the real time differs.");
  }
  return {
    date,
    sunrise: day.sunrise,
    sunset: day.sunset,
    panchanga,
    tara,
    chandraHouse: house,
    chandraNote: chandraNote(house),
    notes,
  };
}

function scoreWindow(
  chart: Chart,
  event: MuhurtaEvent,
  moment: PanchangaMoment,
): { score: number; reasons: string[]; cautions: string[]; blocked: boolean } {
  const reasons: string[] = [];
  const cautions: string[] = [];
  let score = 0;
  let blocked = false;

  if (moment.karana === "Vishti") {
    blocked = true;
    cautions.push("Vishti karana is running.");
  }
  if (HARD_YOGAS.has(moment.yoga)) {
    blocked = true;
    cautions.push(`${moment.yoga} yoga is running.`);
  }
  if (moment.tithi === "Amavasya") {
    blocked = true;
    cautions.push("Amavasya is running.");
  }
  if (event.avoidRikta && isRikta(moment.tithiIndex)) {
    blocked = true;
    cautions.push(`${moment.paksha} ${moment.tithi} is a rikta tithi.`);
  }

  if (event.nakshatras.includes(moment.nakshatra)) {
    score += 3;
    reasons.push(`${moment.nakshatra} is a preferred nakshatra for ${event.title.toLowerCase()}.`);
  } else {
    cautions.push(`${moment.nakshatra} is outside the preferred nakshatra list for this event.`);
  }

  const tara = taraFrom(chart.moonNakshatra, moment.nakshatra);
  if (tara.favourable) {
    score += 2;
    reasons.push(`Tara ${tara.name} from janma nakshatra ${chart.moonNakshatra} is supportive.`);
  } else {
    score -= 3;
    cautions.push(`Tara ${tara.name} from the birth star is usually avoided.`);
  }

  const house = chandraHouse(chart.moonSign, moment.moonSign);
  if (GOOD_CHANDRA.has(house)) {
    score += 2;
    reasons.push(`Moon is in house ${house} from janma rashi ${chart.moonSignName}.`);
  } else if (WEAK_CHANDRA.has(house)) {
    score -= 2;
    cautions.push(`Moon is in house ${house} from the janma rashi.`);
  }

  if (event.preferVara.includes(moment.varaIndex)) {
    score += 1;
    reasons.push(`${moment.vara} is a preferred weekday for this event.`);
  }
  if (event.avoidVara.includes(moment.varaIndex)) {
    score -= 2;
    cautions.push(`${moment.vara} is usually avoided for this event.`);
  }
  if (HARSH_YOGAS.has(moment.yoga)) {
    score -= 2;
    cautions.push(`${moment.yoga} yoga is harsh.`);
  }
  if (event.preferUttarayana) {
    if (isUttarayana(moment.sunSign)) {
      score += 1;
      reasons.push("The Sun is in the uttarayana signs, from Makara through Mithuna.");
    } else {
      score -= 1;
      cautions.push("The Sun is in dakshinayana. Uttarayana is preferred for this event.");
    }
  }
  if (event.id === "marriage" && [1, 4, 7, 10].includes(moment.lagnaSign)) {
    score += 1;
    reasons.push(`${moment.lagnaName} lagna is a fixed sign, often chosen for marriage.`);
  }

  return { score, reasons, cautions, blocked };
}

function addCalendarDays(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + days));
  return next.toISOString().slice(0, 10);
}

export function findMuhurtas(
  chart: Chart,
  eventId: MuhurtaEventId,
  place: PanchangaPlace,
  fromDate: string,
  days = 30,
): MuhurtaWindow[] {
  const event = MUHURTA_EVENTS.find((item) => item.id === eventId) ?? MUHURTA_EVENTS[0];
  const windows: MuhurtaWindow[] = [];

  for (let offset = 0; offset < days; offset += 1) {
    const date = addCalendarDays(fromDate, offset);
    const day = dayPanchanga(date, place);
    if (!day.sunrise || !day.sunset || day.sunset <= day.sunrise) continue;
    const span = day.sunset.getTime() - day.sunrise.getTime();
    const slice = span / 15;
    for (let part = 0; part < 15; part += 1) {
      const start = new Date(day.sunrise.getTime() + part * slice);
      const end = new Date(start.getTime() + slice);
      const mid = new Date(start.getTime() + slice / 2);
      const samples = [start, mid, new Date(end.getTime() - 60_000)].map((at) => panchangaAt(at, place));
      const moment = samples[1];
      const scored = scoreWindow(chart, event, moment);
      if (scored.blocked || scored.score < 4) continue;
      const unstable = samples.some((sample) => {
        const sampleScore = scoreWindow(chart, event, sample);
        const sampleTara = taraFrom(chart.moonNakshatra, sample.nakshatra);
        const sampleHouse = chandraHouse(chart.moonSign, sample.moonSign);
        return (
          sampleScore.blocked ||
          !event.nakshatras.includes(sample.nakshatra) ||
          event.avoidVara.includes(sample.varaIndex) ||
          !sampleTara.favourable ||
          WEAK_CHANDRA.has(sampleHouse)
        );
      });
      if (unstable) continue;
      const house = chandraHouse(chart.moonSign, moment.moonSign);
      const tara = taraFrom(chart.moonNakshatra, moment.nakshatra);
      windows.push({
        date,
        start,
        end,
        score: scored.score,
        panchanga: moment,
        tara,
        chandraHouse: house,
        reasons: scored.reasons,
        cautions: scored.cautions,
      });
    }
  }

  const bestByDay = new Map<string, MuhurtaWindow>();
  for (const window of windows) {
    const current = bestByDay.get(window.date);
    if (!current || window.score > current.score) bestByDay.set(window.date, window);
  }
  return [...bestByDay.values()].sort((a, b) => a.start.getTime() - b.start.getTime()).slice(0, 8);
}

export function todayInZone(timeZone: string, now = new Date()): string {
  const local = ymdInZone(now, timeZone);
  return `${local.year}-${String(local.month).padStart(2, "0")}-${String(local.day).padStart(2, "0")}`;
}

export function eventById(id: MuhurtaEventId): MuhurtaEvent {
  return MUHURTA_EVENTS.find((item) => item.id === id) ?? MUHURTA_EVENTS[0];
}

export function placeFromChart(chart: Chart): PanchangaPlace {
  return {
    latitude: chart.input.latitude,
    longitude: chart.input.longitude,
    timeZone: chart.input.timeZone,
  };
}

export function localClock(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function zonedDateLabel(date: string, timeZone: string): string {
  const [year, month, day] = date.split("-").map(Number);
  const noon = zonedLocalToUtc(year, month, day, 12, 0, timeZone);
  return new Intl.DateTimeFormat("en-IN", {
    timeZone,
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(noon);
}
