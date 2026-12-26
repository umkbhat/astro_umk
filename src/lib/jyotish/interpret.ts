import { NAKSHATRAS, RASHIS } from "./constants";
import type { Chart, PlanetPlacement } from "./chart";
import { formatPeriodDate } from "./dasha";
import { currentTransits, sadeSatiActive } from "./transits";

const RASHI_NATURE: string[] = [
  "Mesha natives tend to start quickly, speak directly, and need a worthy contest. Patience with slower collaborators is the usual lesson.",
  "Vrishabha seeks stability, good food, loyal bonds, and tangible results. Change lands better when it is gradual and well resourced.",
  "Mithuna lives through conversation, trade, and variety. The gift is adaptability; the strain is scattered attention.",
  "Karka is protective, memory-rich, and sensitive to home and belonging. Mood follows the Moon, so rest and trusted people matter.",
  "Simha wants dignity, creative authorship, and warm recognition. Pride is useful when it protects standards, costly when it refuses help.",
  "Kanya notices detail, health, and craft. Service is natural; worry grows when every flaw feels like a personal failure.",
  "Tula weighs fairness, partnership, and beauty. Decisions improve with counsel, and stall when every side must be pleased at once.",
  "Vrischika is private, intense, and loyal once trust is earned. Hidden pressure needs honest speech and a clean outlet.",
  "Dhanu looks for meaning, teachers, and open roads. Optimism carries far when promises stay smaller than the vision.",
  "Makara builds slowly, respects duty, and measures worth by finished work. Warmth is often shown through reliability.",
  "Kumbha thinks in systems, friends, and reform. Independence is strong; isolation is the risk when feelings stay unspoken.",
  "Meena absorbs atmosphere, imagination, and compassion. Boundaries and sleep protect the gift from overwhelm.",
];

const NAKSHATRA_NATURE: Record<string, string> = {
  Ashwini: "Ashwini is swift and remedial. Beginnings, healing instincts, and impatience with delay are typical.",
  Bharani: "Bharani carries creative force and strong appetites. Responsibility and restraint turn intensity into lasting work.",
  Krittika: "Krittika is sharp and purifying. Clear standards help; harsh speech can cut more than intended.",
  Rohini: "Rohini favours growth, beauty, and material ease. Attachment to comfort needs a steady rhythm of effort.",
  Mrigashira: "Mrigashira searches. Curiosity, travel of the mind, and gentle restlessness are part of the signature.",
  Ardra: "Ardra brings storm and renewal. Emotional weather is strong; insight often follows a necessary clearing.",
  Punarvasu: "Punarvasu restores. Return, teaching, and second chances are recurring themes.",
  Pushya: "Pushya nourishes and protects. Duty, counsel, and care for dependents sit close to the heart.",
  Ashlesha: "Ashlesha is penetrating and strategic. Trust is selective; wisdom grows when secrecy is not used as armour.",
  Magha: "Magha honours lineage and authority. Dignity matters, and so does respect for those who came before.",
  "Purva Phalguni": "Purva Phalguni enjoys pleasure, alliance, and creative ease. Rest is productive when it does not become avoidance.",
  "Uttara Phalguni": "Uttara Phalguni favours contracts, patronage, and reliable partnership. Promises should be kept in daylight.",
  Hasta: "Hasta is skilful with the hands and with timing. Craft, humour, and practical intelligence show readily.",
  Chitra: "Chitra designs and refines. Appearance, structure, and the wish to make something excellent are central.",
  Swati: "Swati values independence and fair trade. Flexibility is a strength until commitments become too loose.",
  Vishakha: "Vishakha is goal-driven and ceremonial. Ambition needs a worthy aim, or rivalry takes over.",
  Anuradha: "Anuradha builds friendship across distance. Devotion and organised effort open doors.",
  Jyeshtha: "Jyeshtha seeks seniority and protection of one's circle. Pride and responsibility arrive together.",
  Mula: "Mula goes to the root. Upheaval can precede a cleaner foundation; honesty about endings helps.",
  "Purva Ashadha": "Purva Ashadha is persuasive and hard to defeat once convinced. Listen for the other side before declaring victory.",
  "Uttara Ashadha": "Uttara Ashadha endures. Late but lasting success is a classical theme when effort stays ethical.",
  Shravana: "Shravana learns by listening. Reputation, study, and careful speech shape the path.",
  Dhanishta: "Dhanishta is rhythmic and capable in groups. Status and shared work both matter.",
  Shatabhisha: "Shatabhisha is reserved and investigative. Healing, research, and solitude can restore balance.",
  "Purva Bhadrapada": "Purva Bhadrapada is intense and idealistic. Strong convictions need a humane channel.",
  "Uttara Bhadrapada": "Uttara Bhadrapada is deep, patient, and quietly protective. Withdrawal is useful if it does not become isolation.",
  Revati: "Revati guides and completes journeys. Kindness and safe passage for others are natural strengths.",
};

const GRAHA_REMEDY: Record<string, string> = {
  Sun: "Offer water to the rising Sun, keep promises to father-figures or mentors, and avoid arrogance in public dealings.",
  Moon: "Keep a regular sleep rhythm, spend quiet time near water, and care for the mother or maternal figures without resentment.",
  Mars: "Use physical training, finish one hard task a day, and cool anger before speaking. Donate red lentils or support someone in disciplined service.",
  Mercury: "Study a little each day, speak precisely, and keep accounts honest. Green gram or help to students is a traditional dana.",
  Jupiter: "Respect teachers, keep Thursday simple and generous, and share knowledge without showing off. Turmeric or yellow food offered in charity is customary.",
  Venus: "Keep relationships fair, care for the arts or for women in the family with respect, and avoid excess in comfort. White sweets or clothing given freely is a common upay.",
  Saturn: "Serve elders or workers without complaint, keep Saturday duties steady, and accept slow results. Sesame, black cloth, or labour offered to those who do hard work is traditional.",
  Rahu: "Avoid shortcuts, intoxicants, and rumours. Keep devices and ambitions on a schedule, and help outsiders or people far from home.",
  Ketu: "Make time for silence, complete unfinished spiritual or study practices, and do not neglect the body while chasing detachment.",
};

function planet(chart: Chart, name: PlanetPlacement["graha"]) {
  return chart.planets.find((item) => item.graha === name)!;
}

function houseLine(chart: Chart, house: number): string {
  const item = chart.houses[house - 1];
  const occupants = item.occupants.length ? item.occupants.join(", ") : "no graha";
  return `House ${house} (${item.signName}) covers ${item.topic}. Occupants: ${occupants}.`;
}

export type Reading = {
  overview: string;
  good: string[];
  caution: string[];
  remedies: string[];
  career: string;
  marriage: string;
  wealth: string;
  health: string;
  dasha: string;
  transit: string;
};

export function buildReading(chart: Chart, now = new Date()): Reading {
  const lagna = RASHIS[chart.lagnaSign];
  const moon = planet(chart, "Moon");
  const sun = planet(chart, "Sun");
  const tenth = chart.houses[9];
  const seventh = chart.houses[6];
  const second = chart.houses[1];
  const sixth = chart.houses[5];
  const transits = currentTransits(chart, now);
  const maha = chart.currentDasha.maha;
  const antar = chart.currentDasha.antar;

  const good: string[] = [];
  const caution: string[] = [];

  good.push(
    `Janma rashi is ${chart.moonSignName}, ruled by ${RASHIS[chart.moonSign].lord}. ${RASHI_NATURE[chart.moonSign]}`,
  );
  good.push(
    `Janma nakshatra is ${chart.moonNakshatra} pada ${chart.moonPada}, lord ${chart.moonNakshatraLord}. ${NAKSHATRA_NATURE[chart.moonNakshatra]}`,
  );
  if (moon.dignity === "Exalted" || moon.dignity === "Own sign") {
    good.push(`The Moon is ${moon.dignity.toLowerCase()} in ${moon.signName}, which supports emotional steadiness when routines are kept.`);
  }
  if (sun.dignity === "Exalted" || sun.dignity === "Own sign") {
    good.push(`The Sun is ${sun.dignity.toLowerCase()} in ${sun.signName}, a help for confidence and dealings with authority.`);
  }
  for (const yoga of chart.yogas) {
    if (!yoga.startsWith("Manglik") && !yoga.startsWith("Kaal")) good.push(yoga);
  }
  if ([1, 4, 5, 7, 9, 10, 11].includes(tenth.house) && planet(chart, RASHIS[tenth.sign].lord as PlanetPlacement["graha"])?.house) {
    const lord = planet(chart, RASHIS[tenth.sign].lord as PlanetPlacement["graha"]);
    if (lord && [1, 9, 10, 11].includes(lord.house)) {
      good.push(`The 10th lord ${lord.graha} is in house ${lord.house}, a useful placement for career effort.`);
    }
  }

  if (moon.dignity === "Debilitated") {
    caution.push("The Moon is debilitated. Mood can dip under stress; protect sleep and avoid deciding important matters while exhausted.");
  }
  if (moon.combust) {
    caution.push("The Moon is close to the Sun. Feelings may be harder to read; give yourself quiet time before reacting.");
  }
  for (const item of chart.planets) {
    if (item.dignity === "Debilitated" && item.graha !== "Moon") {
      caution.push(`${item.graha} is debilitated in ${item.signName}. The matters of that graha need patience and skill rather than force.`);
    }
    if (item.combust) {
      caution.push(`${item.graha} is combust. Its usual gifts may feel muted until the Sun's heat is balanced by rest and humility.`);
    }
  }
  for (const yoga of chart.yogas) {
    if (yoga.startsWith("Manglik") || yoga.startsWith("Kaal")) caution.push(yoga);
  }
  if (sadeSatiActive(transits)) {
    caution.push(transits.find((item) => item.graha === "Saturn")!.text);
  }
  if (sixth.occupants.includes("Saturn") || sixth.occupants.includes("Rahu")) {
    caution.push("A heavy graha in the 6th house asks for disciplined health habits and clean dealings with debt or conflict.");
  }

  const weak = chart.planets
    .filter((item) => item.dignity === "Debilitated" || item.combust || item.house === 6 || item.house === 8 || item.house === 12)
    .map((item) => item.graha);
  const remedyLords = Array.from(new Set([chart.moonNakshatraLord, maha.lord, ...weak])).slice(0, 4);

  const remedies = [
    "Remedies here are traditional upay for reflection and conduct. They are not a substitute for medical, legal, or financial advice.",
    ...remedyLords.map((lord) => `${lord}: ${GRAHA_REMEDY[lord]}`),
    "A practical weekly rhythm helps every chart: one act of service, one hour of study or prayer, and one honest conversation you have been postponing.",
  ];

  const overview = [
    `${chart.input.name || "This native"} was born with Lagna ${chart.lagnaName} at ${chart.lagnaDegree}. Lagna nakshatra is ${chart.lagnaNakshatra}. Janma nakshatra, from the Moon, is ${chart.moonNakshatra} pada ${chart.moonPada}.`,
    `Lagna lord is ${lagna.lord}. ${RASHI_NATURE[chart.lagnaSign]}`,
    `Chandra rashi is ${chart.moonSignName} and Surya rashi is ${chart.sunSignName}.`,
    `Birth panchang: ${chart.panchang.vara}, ${chart.panchang.paksha} ${chart.panchang.tithi}, yoga ${chart.panchang.yoga}, karana ${chart.panchang.karana}.`,
    chart.input.timeUnknown
      ? "Because the birth time is unknown, treat Lagna and house results as provisional."
      : "House results use the whole-sign rashi chart from this Lagna.",
  ].join(" ");

  const career = [
    houseLine(chart, 10),
    `The 10th lord is ${RASHIS[tenth.sign].lord}.`,
    tenth.occupants.length
      ? `${tenth.occupants.join(" and ")} in the 10th colour the public role directly.`
      : "With an empty 10th, career tone comes mainly from the 10th lord and the running dasha.",
    "Favour work that matches the Lagna temperament, and judge timing by the current mahadasha rather than by a single transit.",
  ].join(" ");

  const marriage = [
    houseLine(chart, 7),
    `The 7th lord is ${RASHIS[seventh.sign].lord}. Venus is in ${planet(chart, "Venus").signName}, house ${planet(chart, "Venus").house}.`,
    chart.yogas.find((yoga) => yoga.startsWith("Manglik")) ??
      "Mars is not in the common Manglik houses from Lagna. Still compare charts before marriage, as families traditionally do.",
    "Partnership improves when the 7th house themes are discussed plainly: fairness, shared duty, and timing.",
  ].join(" ");

  const wealth = [
    houseLine(chart, 2),
    houseLine(chart, 11),
    `The 2nd lord is ${RASHIS[second.sign].lord}. Jupiter, the natural significator of wealth and counsel, is in house ${planet(chart, "Jupiter").house}.`,
    "Save in proportion to income during supportive dashas, and avoid speculative leaps when Rahu or Saturn is pressing the money houses.",
  ].join(" ");

  const health = [
    houseLine(chart, 1),
    houseLine(chart, 6),
    `Lagna is ${chart.lagnaName}. The 6th lord is ${RASHIS[sixth.sign].lord}.`,
    "This is a traditional indication only. For any symptom, consult a qualified clinician.",
  ].join(" ");

  const dasha = [
    `You are in ${maha.lord} mahadasha from ${formatPeriodDate(maha.start)} to ${formatPeriodDate(maha.end)}.`,
    antar
      ? `The current antardasha is ${antar.lord}, until ${formatPeriodDate(antar.end)}.`
      : "The current antardasha could not be isolated for today's date.",
    `${maha.lord} colours the larger chapter: ${GRAHA_REMEDY[maha.lord]}`,
    antar ? `Within that chapter, ${antar.lord} sets the nearer tone.` : "",
  ]
    .filter(Boolean)
    .join(" ");

  const transit = transits.map((item) => item.text).join(" ");

  if (good.length === 0) {
    good.push("The chart's strengths show most clearly through steady effort in the houses ruled by the Lagna and Moon lords.");
  }
  if (caution.length === 0) {
    caution.push("No single affliction dominates. The usual cautions are overwork, unclear agreements, and ignoring rest.");
  }

  return { overview, good, caution, remedies, career, marriage, wealth, health, dasha, transit };
}

export function nakshatraBlurb(name: string): string {
  const found = NAKSHATRAS.find((item) => item.name === name);
  if (!found) return "";
  return `${found.name}, deity ${found.deity}, symbol ${found.symbol}. ${NAKSHATRA_NATURE[name] ?? ""}`;
}
