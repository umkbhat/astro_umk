export const RASHIS = [
  { en: "Mesha", short: "Mes", western: "Aries", lord: "Mars", element: "Fire", quality: "Movable" },
  { en: "Vrishabha", short: "Vrs", western: "Taurus", lord: "Venus", element: "Earth", quality: "Fixed" },
  { en: "Mithuna", short: "Mit", western: "Gemini", lord: "Mercury", element: "Air", quality: "Dual" },
  { en: "Karka", short: "Kar", western: "Cancer", lord: "Moon", element: "Water", quality: "Movable" },
  { en: "Simha", short: "Sim", western: "Leo", lord: "Sun", element: "Fire", quality: "Fixed" },
  { en: "Kanya", short: "Kan", western: "Virgo", lord: "Mercury", element: "Earth", quality: "Dual" },
  { en: "Tula", short: "Tul", western: "Libra", lord: "Venus", element: "Air", quality: "Movable" },
  { en: "Vrischika", short: "Vrc", western: "Scorpio", lord: "Mars", element: "Water", quality: "Fixed" },
  { en: "Dhanu", short: "Dha", western: "Sagittarius", lord: "Jupiter", element: "Fire", quality: "Dual" },
  { en: "Makara", short: "Mak", western: "Capricorn", lord: "Saturn", element: "Earth", quality: "Movable" },
  { en: "Kumbha", short: "Kum", western: "Aquarius", lord: "Saturn", element: "Air", quality: "Fixed" },
  { en: "Meena", short: "Mee", western: "Pisces", lord: "Jupiter", element: "Water", quality: "Dual" },
] as const;

export const NAKSHATRAS = [
  { name: "Ashwini", lord: "Ketu", deity: "Ashwini Kumaras", symbol: "Horse head" },
  { name: "Bharani", lord: "Venus", deity: "Yama", symbol: "Yoni" },
  { name: "Krittika", lord: "Sun", deity: "Agni", symbol: "Razor" },
  { name: "Rohini", lord: "Moon", deity: "Brahma", symbol: "Chariot" },
  { name: "Mrigashira", lord: "Mars", deity: "Soma", symbol: "Deer head" },
  { name: "Ardra", lord: "Rahu", deity: "Rudra", symbol: "Teardrop" },
  { name: "Punarvasu", lord: "Jupiter", deity: "Aditi", symbol: "Bow and quiver" },
  { name: "Pushya", lord: "Saturn", deity: "Brihaspati", symbol: "Lotus" },
  { name: "Ashlesha", lord: "Mercury", deity: "Nagas", symbol: "Serpent" },
  { name: "Magha", lord: "Ketu", deity: "Pitris", symbol: "Throne" },
  { name: "Purva Phalguni", lord: "Venus", deity: "Bhaga", symbol: "Hammock" },
  { name: "Uttara Phalguni", lord: "Sun", deity: "Aryaman", symbol: "Bed" },
  { name: "Hasta", lord: "Moon", deity: "Savitar", symbol: "Hand" },
  { name: "Chitra", lord: "Mars", deity: "Vishvakarma", symbol: "Pearl" },
  { name: "Swati", lord: "Rahu", deity: "Vayu", symbol: "Coral" },
  { name: "Vishakha", lord: "Jupiter", deity: "Indra-Agni", symbol: "Archway" },
  { name: "Anuradha", lord: "Saturn", deity: "Mitra", symbol: "Lotus" },
  { name: "Jyeshtha", lord: "Mercury", deity: "Indra", symbol: "Earring" },
  { name: "Mula", lord: "Ketu", deity: "Nirriti", symbol: "Roots" },
  { name: "Purva Ashadha", lord: "Venus", deity: "Apas", symbol: "Fan" },
  { name: "Uttara Ashadha", lord: "Sun", deity: "Vishvadevas", symbol: "Elephant tusk" },
  { name: "Shravana", lord: "Moon", deity: "Vishnu", symbol: "Ear" },
  { name: "Dhanishta", lord: "Mars", deity: "Vasus", symbol: "Drum" },
  { name: "Shatabhisha", lord: "Rahu", deity: "Varuna", symbol: "Empty circle" },
  { name: "Purva Bhadrapada", lord: "Jupiter", deity: "Aja Ekapada", symbol: "Sword" },
  { name: "Uttara Bhadrapada", lord: "Saturn", deity: "Ahir Budhnya", symbol: "Twins" },
  { name: "Revati", lord: "Mercury", deity: "Pushan", symbol: "Fish" },
] as const;

export const GRAHAS = [
  "Sun",
  "Moon",
  "Mars",
  "Mercury",
  "Jupiter",
  "Venus",
  "Saturn",
  "Rahu",
  "Ketu",
] as const;

export type Graha = (typeof GRAHAS)[number];

export const DASHA_LORDS: Graha[] = [
  "Ketu",
  "Venus",
  "Sun",
  "Moon",
  "Mars",
  "Rahu",
  "Jupiter",
  "Saturn",
  "Mercury",
];

export const DASHA_YEARS: Record<Graha, number> = {
  Ketu: 7,
  Venus: 20,
  Sun: 6,
  Moon: 10,
  Mars: 7,
  Rahu: 18,
  Jupiter: 16,
  Saturn: 19,
  Mercury: 17,
};

export const TITHI_NAMES = [
  "Pratipada",
  "Dwitiya",
  "Tritiya",
  "Chaturthi",
  "Panchami",
  "Shashthi",
  "Saptami",
  "Ashtami",
  "Navami",
  "Dashami",
  "Ekadashi",
  "Dwadashi",
  "Trayodashi",
  "Chaturdashi",
  "Purnima",
  "Pratipada",
  "Dwitiya",
  "Tritiya",
  "Chaturthi",
  "Panchami",
  "Shashthi",
  "Saptami",
  "Ashtami",
  "Navami",
  "Dashami",
  "Ekadashi",
  "Dwadashi",
  "Trayodashi",
  "Chaturdashi",
  "Amavasya",
];

export const YOGA_NAMES = [
  "Vishkumbha",
  "Priti",
  "Ayushman",
  "Saubhagya",
  "Shobhana",
  "Atiganda",
  "Sukarma",
  "Dhriti",
  "Shula",
  "Ganda",
  "Vriddhi",
  "Dhruva",
  "Vyaghata",
  "Harshana",
  "Vajra",
  "Siddhi",
  "Vyatipata",
  "Variyan",
  "Parigha",
  "Shiva",
  "Siddha",
  "Sadhya",
  "Shubha",
  "Shukla",
  "Brahma",
  "Indra",
  "Vaidhriti",
];

export const KARANA_MOVABLE = [
  "Bava",
  "Balava",
  "Kaulava",
  "Taitila",
  "Gara",
  "Vanija",
  "Vishti",
];

export const VARA_NAMES = [
  "Ravivara",
  "Somavara",
  "Mangalavara",
  "Budhavara",
  "Guruvara",
  "Shukravara",
  "Shanivara",
];

export const EXALTATION: Partial<Record<Graha, number>> = {
  Sun: 0,
  Moon: 1,
  Mars: 9,
  Mercury: 5,
  Jupiter: 3,
  Venus: 11,
  Saturn: 6,
  Rahu: 1,
  Ketu: 7,
};

export const DEBILITATION: Partial<Record<Graha, number>> = {
  Sun: 6,
  Moon: 7,
  Mars: 3,
  Mercury: 11,
  Jupiter: 9,
  Venus: 5,
  Saturn: 0,
  Rahu: 7,
  Ketu: 1,
};

export const OWN_SIGNS: Record<Graha, number[]> = {
  Sun: [4],
  Moon: [3],
  Mars: [0, 7],
  Mercury: [2, 5],
  Jupiter: [8, 11],
  Venus: [1, 6],
  Saturn: [9, 10],
  Rahu: [],
  Ketu: [],
};

export const COMBUST_ORB: Partial<Record<Graha, number>> = {
  Moon: 12,
  Mars: 17,
  Mercury: 14,
  Jupiter: 11,
  Venus: 10,
  Saturn: 15,
};

export const HOUSE_TOPICS = [
  "self, body, and temperament",
  "wealth, speech, and family",
  "courage, siblings, and effort",
  "home, mother, and inner peace",
  "intelligence, children, and merit",
  "health, debts, and daily work",
  "marriage, partnership, and public dealings",
  "longevity, sudden change, and hidden matters",
  "dharma, fortune, father, and teachers",
  "career, status, and public action",
  "gains, friends, and aspirations",
  "expenses, sleep, and release",
];

export function normalizeDegrees(value: number): number {
  const wrapped = value % 360;
  return wrapped < 0 ? wrapped + 360 : wrapped;
}

export function signIndex(longitude: number): number {
  return Math.floor(normalizeDegrees(longitude) / 30);
}

export function degreeInSign(longitude: number): number {
  return normalizeDegrees(longitude) % 30;
}

export function formatDms(longitude: number): string {
  const inSign = degreeInSign(longitude);
  const deg = Math.floor(inSign);
  const minutesFloat = (inSign - deg) * 60;
  const min = Math.floor(minutesFloat);
  const sec = Math.round((minutesFloat - min) * 60);
  const carryMin = sec === 60 ? min + 1 : min;
  const carrySec = sec === 60 ? 0 : sec;
  const carryDeg = carryMin === 60 ? deg + 1 : deg;
  const finalMin = carryMin === 60 ? 0 : carryMin;
  return `${carryDeg}°${String(finalMin).padStart(2, "0")}'${String(carrySec).padStart(2, "0")}"`;
}

export function nakshatraFromLongitude(longitude: number) {
  const span = 360 / 27;
  const lon = normalizeDegrees(longitude);
  const index = Math.min(26, Math.floor(lon / span));
  const offset = lon - index * span;
  const pada = Math.min(4, Math.floor(offset / (span / 4)) + 1);
  const fractionElapsed = offset / span;
  return { index, pada, fractionElapsed, ...NAKSHATRAS[index] };
}

export function navamsaSign(longitude: number): number {
  return Math.floor(normalizeDegrees(longitude) / (30 / 9)) % 12;
}
