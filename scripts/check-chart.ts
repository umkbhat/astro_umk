import { lahiriAyanamsa } from "../src/lib/jyotish/ephemeris";
import { buildChart } from "../src/lib/jyotish/chart";
import { zonedLocalToUtc } from "../src/lib/jyotish/time";
import { panchangaAt } from "../src/lib/jyotish/panchanga";
import { findMuhurtas, taraFrom } from "../src/lib/jyotish/muhurta";
import {
  dashaCountdown,
  nakshatraDay,
  nameStartsWithSound,
  namakaranSound,
  navamsaHouses,
  nextEclipse,
  pratyantars,
  saturnWatch,
} from "../src/lib/jyotish/insights";
import { nakshatraFromLongitude } from "../src/lib/jyotish/constants";

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

const j2000 = lahiriAyanamsa(new Date("2000-01-01T12:00:00Z"));
assert(Math.abs(j2000 - 23.857) < 0.02, `J2000 ayanamsa drifted: ${j2000}`);

const y2026 = lahiriAyanamsa(new Date("2026-01-01T00:00:00Z"));
assert(y2026 > 24.15 && y2026 < 24.3, `2026 ayanamsa out of range: ${y2026}`);

const ist = zonedLocalToUtc(1990, 8, 15, 6, 30, "Asia/Kolkata");
assert(ist.toISOString() === "1990-08-15T01:00:00.000Z", `IST conversion failed: ${ist.toISOString()}`);

const chart = buildChart({
  name: "Check",
  date: "1990-08-15",
  time: "06:30",
  timeUnknown: false,
  placeName: "New Delhi",
  latitude: 28.6139,
  longitude: 77.209,
  timeZone: "Asia/Kolkata",
});

const sun = chart.planets.find((planet) => planet.graha === "Sun");
assert(sun, "Sun missing");
assert(sun!.signName === "Karka", `Expected Sun in Karka on 15 Aug 1990 sidereal, got ${sun!.signName} ${sun!.degree}`);

const moon = chart.planets.find((planet) => planet.graha === "Moon");
assert(moon, "Moon missing");
assert(moon!.signName === "Vrishabha", `Expected Moon in Vrishabha, got ${moon!.signName} ${moon!.degree}`);
assert(chart.moonNakshatra === "Rohini", `Expected Rohini, got ${chart.moonNakshatra}`);
const moonNak = nakshatraFromLongitude(moon!.longitude);
assert(moonNak.name === chart.moonNakshatra, "Moon nakshatra mismatch");
assert(chart.moonPada >= 1 && chart.moonPada <= 4, "Pada out of range");
assert(chart.dashas.length >= 9, "Dasha sequence too short");
assert(chart.lagnaName.length > 0, "Lagna missing");

const houses = new Set(chart.planets.map((planet) => planet.house));
assert([...houses].every((house) => house >= 1 && house <= 12), "House out of range");

const birthMoment = panchangaAt(ist, {
  latitude: 28.6139,
  longitude: 77.209,
  timeZone: "Asia/Kolkata",
});
assert(birthMoment.nakshatra === chart.moonNakshatra, "Birth panchanga nakshatra mismatch");
assert(birthMoment.tithi === chart.panchang.tithi, `Tithi mismatch: ${birthMoment.tithi}`);
assert(birthMoment.yoga === chart.panchang.yoga, `Yoga mismatch: ${birthMoment.yoga}`);
assert(taraFrom("Rohini", "Rohini").name === "Janma", "Rohini tara should start at Janma");
assert(taraFrom("Rohini", "Mrigashira").name === "Sampat", "Next star should be Sampat");

const windows = findMuhurtas(
  chart,
  "marriage",
  { latitude: 28.6139, longitude: 77.209, timeZone: "Asia/Kolkata" },
  "2026-12-26",
  120,
);
assert(windows.every((item) => item.panchanga.karana !== "Vishti"), "Vishti window was kept");
assert(windows.every((item) => item.tara.favourable), "Unfavourable tara was kept");
assert(namakaranSound(chart).length > 0, "Namakaran sound missing");
assert(navamsaHouses(chart).length === 12, "Navamsa houses missing");
assert(chart.currentDasha.antar ? pratyantars(chart.currentDasha.antar).length === 9 : true, "Pratyantar count");
const now = new Date();
const starDay = nakshatraDay(chart, now, "en");
assert(starDay.today ? starDay.leave.length > 0 : starDay.enter.length > 0, "Nakshatra day missing");
assert(nameStartsWithSound(`${namakaranSound(chart)}sha`, namakaranSound(chart)), "Name sound should match");
assert(!nameStartsWithSound("Zubin", namakaranSound(chart)), "Name sound should reject");
const countdown = dashaCountdown(chart, now);
assert(countdown.antarDays !== null && countdown.antarDays >= 0, "Antardasha countdown missing");
assert(countdown.pratyantarDays !== null && countdown.pratyantarDays >= 0, "Pratyantar countdown missing");
const eclipse = nextEclipse(chart, now, "en");
assert(eclipse.at.getTime() > now.getTime(), "Eclipse is not in the future");
assert(eclipse.moonHouse >= 1 && eclipse.moonHouse <= 12, "Eclipse Moon house");
const saturn = saturnWatch(chart, now, "en");
assert(saturn.kind === "clear" || saturn.until !== null, "Saturn end date missing");

console.log(
  JSON.stringify(
    {
      ayanamsa: chart.ayanamsa,
      lagna: `${chart.lagnaName} ${chart.lagnaDegree}`,
      moon: `${chart.moonSignName} ${chart.moonNakshatra} pada ${chart.moonPada}`,
      sun: `${sun!.signName} ${sun!.degree}`,
      dasha: chart.currentDasha.maha.lord,
    },
    null,
    2,
  ),
);
