import { NAKSHATRAS, RASHIS } from "./constants";
import type { Chart } from "./chart";

export type KootaScore = {
  id: string;
  name: string;
  score: number;
  max: number;
  note: string;
  detail: string;
};

export type MatchDosha = {
  id: string;
  name: string;
  present: boolean;
  note: string;
};

export type MatchPerson = {
  name: string;
  moonSign: string;
  nakshatra: string;
  pada: number;
  manglik: boolean;
  marsHouse: number;
  seventhSign: string;
  seventhLord: string;
  seventhLordHouse: number;
  venusSign: string;
  venusHouse: number;
  jupiterSign: string;
  jupiterHouse: number;
};

export type MatchResult = {
  total: number;
  max: number;
  kootas: KootaScore[];
  summary: string;
  verdict: string;
  bride: MatchPerson;
  groom: MatchPerson;
  doshas: MatchDosha[];
  analysis: string[];
};

const VARNA = [1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3, 0];
const VARNA_NAME = ["Brahmin", "Kshatriya", "Vaishya", "Shudra"];
const GANA = [0, 1, 2, 1, 0, 1, 0, 0, 2, 2, 1, 1, 0, 2, 0, 2, 0, 2, 2, 1, 1, 0, 2, 2, 1, 1, 0];
const GANA_NAME = ["Deva", "Manushya", "Rakshasa"];
const NADI = [0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2];
const NADI_NAME = ["Adi", "Madhya", "Antya"];
const YONI = [0, 1, 2, 3, 3, 4, 5, 2, 5, 6, 6, 7, 8, 9, 8, 9, 10, 10, 4, 11, 12, 11, 13, 0, 13, 7, 1];
const YONI_NAME = ["Horse", "Elephant", "Sheep", "Serpent", "Dog", "Cat", "Rat", "Cow", "Buffalo", "Tiger", "Deer", "Monkey", "Mongoose", "Lion"];
const VASHYA_NAME = ["Chatushpada", "Manava", "Jalachara", "Vanachara", "Keeta"];
const YONI_ENEMY = new Set(["0-8", "1-13", "2-11", "3-12", "4-10", "5-6", "7-9"]);
const MANGLIK_HOUSES = [1, 4, 7, 8, 12];
const FRIEND: Record<string, string[]> = {
  Sun: ["Moon", "Mars", "Jupiter"],
  Moon: ["Sun", "Mercury"],
  Mars: ["Sun", "Moon", "Jupiter"],
  Mercury: ["Sun", "Venus"],
  Jupiter: ["Sun", "Moon", "Mars"],
  Venus: ["Mercury", "Saturn"],
  Saturn: ["Mercury", "Venus"],
};
const ENEMY: Record<string, string[]> = {
  Sun: ["Venus", "Saturn"],
  Moon: [],
  Mars: ["Mercury"],
  Mercury: ["Moon"],
  Jupiter: ["Mercury", "Venus"],
  Venus: ["Sun", "Moon"],
  Saturn: ["Sun", "Moon", "Mars"],
};

function nakIndex(chart: Chart): number {
  return Math.max(0, NAKSHATRAS.findIndex((item) => item.name === chart.moonNakshatra));
}

function planet(chart: Chart, graha: Chart["planets"][number]["graha"]) {
  return chart.planets.find((item) => item.graha === graha);
}

function vashya(chart: Chart): number {
  const sign = chart.moonSign;
  const degree = planet(chart, "Moon")?.longitude ?? 0;
  const inSign = degree % 30;
  if (sign === 8) return inSign < 15 ? 1 : 0;
  if (sign === 9) return inSign < 15 ? 0 : 2;
  if ([0, 1].includes(sign)) return 0;
  if ([2, 5, 6, 10].includes(sign)) return 1;
  if ([3, 11].includes(sign)) return 2;
  if (sign === 4) return 3;
  return 4;
}

function relation(a: string, b: string): "friend" | "enemy" | "neutral" {
  if (a === b || FRIEND[a]?.includes(b)) return "friend";
  if (ENEMY[a]?.includes(b)) return "enemy";
  return "neutral";
}

function taraScore(from: number, to: number): number {
  const count = ((to - from + 27) % 27) + 1;
  const rem = count % 9;
  return [3, 5, 7].includes(rem) ? 0 : 1.5;
}

function personOf(chart: Chart): MatchPerson {
  const mars = planet(chart, "Mars");
  const venus = planet(chart, "Venus");
  const jupiter = planet(chart, "Jupiter");
  const seventh = chart.houses[6];
  const lord = RASHIS[seventh.sign].lord;
  const lordPlanet = chart.planets.find((item) => item.graha === lord);
  const marsHouse = mars?.house ?? 0;
  return {
    name: chart.input.name,
    moonSign: chart.moonSignName,
    nakshatra: chart.moonNakshatra,
    pada: chart.moonPada,
    manglik: MANGLIK_HOUSES.includes(marsHouse),
    marsHouse,
    seventhSign: seventh.signName,
    seventhLord: lord,
    seventhLordHouse: lordPlanet?.house ?? 0,
    venusSign: venus?.signName ?? "",
    venusHouse: venus?.house ?? 0,
    jupiterSign: jupiter?.signName ?? "",
    jupiterHouse: jupiter?.house ?? 0,
  };
}

export function matchCharts(bride: Chart, groom: Chart): MatchResult {
  const brideNak = nakIndex(bride);
  const groomNak = nakIndex(groom);
  const brideVarna = VARNA[bride.moonSign];
  const groomVarna = VARNA[groom.moonSign];
  const varna = groomVarna <= brideVarna ? 1 : 0;

  const vBride = vashya(bride);
  const vGroom = vashya(groom);
  const vashyaPoints = vBride === vGroom ? 2 : vBride === 4 || vGroom === 4 ? 0 : 1;

  const taraBride = taraScore(brideNak, groomNak);
  const taraGroom = taraScore(groomNak, brideNak);
  const tara = taraBride + taraGroom;

  const yoniA = YONI[brideNak];
  const yoniB = YONI[groomNak];
  const yoniKey = [Math.min(yoniA, yoniB), Math.max(yoniA, yoniB)].join("-");
  const yoni = yoniA === yoniB ? 4 : YONI_ENEMY.has(yoniKey) ? 0 : 2;

  const lordA = RASHIS[bride.moonSign].lord;
  const lordB = RASHIS[groom.moonSign].lord;
  const relAB = relation(lordA, lordB);
  const relBA = relation(lordB, lordA);
  const maitri = relAB === "friend" && relBA === "friend" ? 5 : relAB === "enemy" && relBA === "enemy" ? 0 : relAB === "enemy" || relBA === "enemy" ? 1 : 3;

  const ganaA = GANA[brideNak];
  const ganaB = GANA[groomNak];
  const gana = ganaA === ganaB ? 6 : ganaA === 2 || ganaB === 2 ? 0 : 5;

  const distance = ((groom.moonSign - bride.moonSign + 12) % 12) + 1;
  const reverse = ((bride.moonSign - groom.moonSign + 12) % 12) + 1;
  const bhakoot = [2, 12, 5, 9, 6, 8].includes(distance) ? 0 : 7;

  const nadiA = NADI[brideNak];
  const nadiB = NADI[groomNak];
  const nadi = nadiA === nadiB ? 0 : 8;

  const kootas: KootaScore[] = [
    {
      id: "varna",
      name: "Varna",
      score: varna,
      max: 1,
      note: varna ? "The groom's varna is equal or higher." : "The groom's varna is lower than the bride's.",
      detail: `${bride.input.name} is ${VARNA_NAME[brideVarna]} from ${bride.moonSignName}. ${groom.input.name} is ${VARNA_NAME[groomVarna]} from ${groom.moonSignName}. Varna looks at spiritual temperament and mutual regard.`,
    },
    {
      id: "vashya",
      name: "Vashya",
      score: vashyaPoints,
      max: 2,
      note: vashyaPoints === 2 ? "The Moon signs fall in the same vashya group." : "The Moon signs are in different vashya groups.",
      detail: `${bride.input.name} is ${VASHYA_NAME[vBride]}. ${groom.input.name} is ${VASHYA_NAME[vGroom]}. Vashya looks at influence and ease of living together.`,
    },
    {
      id: "tara",
      name: "Tara",
      score: tara,
      max: 3,
      note: tara >= 3 ? "The nakshatra count is favourable both ways." : "One direction of the nakshatra count is unfavourable.",
      detail: `From ${bride.moonNakshatra} to ${groom.moonNakshatra} the tara score is ${taraBride}. The reverse count scores ${taraGroom}. Tara looks at health and the fortune of the pair.`,
    },
    {
      id: "yoni",
      name: "Yoni",
      score: yoni,
      max: 4,
      note: yoni === 4 ? "Both nakshatras share the same yoni." : yoni === 0 ? "The two yonis are traditional enemies." : "The yonis are compatible enough for a partial score.",
      detail: `${bride.moonNakshatra} is ${YONI_NAME[yoniA]} yoni. ${groom.moonNakshatra} is ${YONI_NAME[yoniB]} yoni. Yoni looks at physical and instinctive compatibility.`,
    },
    {
      id: "maitri",
      name: "Graha maitri",
      score: maitri,
      max: 5,
      note: maitri >= 4 ? "The Moon-sign lords are friendly." : "The Moon-sign lords are not fully friendly.",
      detail: `${bride.moonSignName} is ruled by ${lordA}. ${groom.moonSignName} is ruled by ${lordB}. From the bride's lord the relation is ${relAB}. From the groom's lord the relation is ${relBA}. Graha maitri looks at mental friendship.`,
    },
    {
      id: "gana",
      name: "Gana",
      score: gana,
      max: 6,
      note: gana === 6 ? "Both nakshatras share the same gana." : gana === 0 ? "One gana is Rakshasa and the other is not." : "The ganas differ, with a partial score.",
      detail: `${bride.moonNakshatra} is ${GANA_NAME[ganaA]} gana. ${groom.moonNakshatra} is ${GANA_NAME[ganaB]} gana. Gana looks at temperament.`,
    },
    {
      id: "bhakoot",
      name: "Bhakoot",
      score: bhakoot,
      max: 7,
      note: bhakoot ? "The Moon-sign distance is outside the usual bhakoot dosha pairs." : "The Moon signs form a 2-12, 5-9, or 6-8 pair.",
      detail: `Counting from ${bride.moonSignName} to ${groom.moonSignName} gives ${distance}. The reverse count is ${reverse}. Bhakoot looks at prosperity and the welfare of the household.`,
    },
    {
      id: "nadi",
      name: "Nadi",
      score: nadi,
      max: 8,
      note: nadi ? "The two nakshatras have different nadis." : "Both nakshatras share the same nadi.",
      detail: `${bride.moonNakshatra} is ${NADI_NAME[nadiA]} nadi. ${groom.moonNakshatra} is ${NADI_NAME[nadiB]} nadi. Nadi looks at health and progeny, and it carries the largest share of the 36 gunas.`,
    },
  ];
  const total = kootas.reduce((sum, item) => sum + item.score, 0);
  const summary =
    total >= 28 ? "The guna score is high on the traditional 36-point count." : total >= 18 ? "The guna score meets the usual minimum of 18." : "The guna score is below the usual minimum of 18.";

  const bridePerson = personOf(bride);
  const groomPerson = personOf(groom);
  const nadiDosha = nadi === 0;
  const bhakootDosha = bhakoot === 0;
  const ganaDosha = gana === 0;
  const manglikMismatch = bridePerson.manglik !== groomPerson.manglik;
  const doshas: MatchDosha[] = [
    {
      id: "nadi",
      name: "Nadi dosha",
      present: nadiDosha,
      note: nadiDosha
        ? `Both charts share ${NADI_NAME[nadiA]} nadi, so Nadi scores 0 of 8.`
        : `The nadis differ: ${NADI_NAME[nadiA]} and ${NADI_NAME[nadiB]}. Nadi scores 8 of 8.`,
    },
    {
      id: "bhakoot",
      name: "Bhakoot dosha",
      present: bhakootDosha,
      note: bhakootDosha
        ? `The Moon signs stand ${distance} and ${reverse} from each other, a 2-12, 5-9, or 6-8 pair. Bhakoot scores 0 of 7.`
        : `The Moon-sign count is ${distance} and ${reverse}, outside the usual bhakoot pairs. Bhakoot scores 7 of 7.`,
    },
    {
      id: "gana",
      name: "Gana dosha",
      present: ganaDosha,
      note: ganaDosha
        ? `${GANA_NAME[ganaA]} and ${GANA_NAME[ganaB]} form the Rakshasa pairing that scores 0 of 6.`
        : `${GANA_NAME[ganaA]} and ${GANA_NAME[ganaB]} do not form the Rakshasa pairing. Gana scores ${gana} of 6.`,
    },
    {
      id: "manglik",
      name: "Manglik",
      present: manglikMismatch,
      note: manglikMismatch
        ? `${bridePerson.manglik ? bridePerson.name : groomPerson.name} has Mars in house ${bridePerson.manglik ? bridePerson.marsHouse : groomPerson.marsHouse} from lagna. The other chart does not. Mars in houses 1, 4, 7, 8, or 12 is the usual Manglik check.`
        : bridePerson.manglik
          ? `Both charts have Mars in a Manglik house from lagna (${bridePerson.name} in house ${bridePerson.marsHouse}, ${groomPerson.name} in house ${groomPerson.marsHouse}).`
          : `Neither chart has Mars in houses 1, 4, 7, 8, or 12 from lagna.`,
    },
  ];

  const flagged = doshas.filter((item) => item.present).map((item) => item.name);
  const verdict =
    total >= 28 && flagged.length === 0
      ? "The guna count is high, and this check finds no Nadi, Bhakoot, Gana, or Manglik mismatch."
      : total >= 18
        ? flagged.length
          ? `The guna count meets 18. Review ${flagged.join(", ")} before treating the match as settled.`
          : "The guna count meets the usual minimum of 18, and this check finds no dosha mismatch."
        : flagged.length
          ? `The guna count is below 18, and this check also notes ${flagged.join(", ")}.`
          : "The guna count is below the usual minimum of 18.";

  const analysis = [
    `${bridePerson.name} has Moon in ${bridePerson.moonSign}, ${bridePerson.nakshatra} pada ${bridePerson.pada}. ${groomPerson.name} has Moon in ${groomPerson.moonSign}, ${groomPerson.nakshatra} pada ${groomPerson.pada}.`,
    `${bridePerson.name}: 7th house ${bridePerson.seventhSign}, lord ${bridePerson.seventhLord} in house ${bridePerson.seventhLordHouse}. Venus in ${bridePerson.venusSign}, house ${bridePerson.venusHouse}. Jupiter in ${bridePerson.jupiterSign}, house ${bridePerson.jupiterHouse}.`,
    `${groomPerson.name}: 7th house ${groomPerson.seventhSign}, lord ${groomPerson.seventhLord} in house ${groomPerson.seventhLordHouse}. Venus in ${groomPerson.venusSign}, house ${groomPerson.venusHouse}. Jupiter in ${groomPerson.jupiterSign}, house ${groomPerson.jupiterHouse}.`,
    verdict,
    "This reading uses the 36-guna Ashtakoota count, the usual dosha checks, and the 7th house, Venus, and Jupiter of each chart. A family priest may apply further rules.",
  ];

  return { total, max: 36, kootas, summary, verdict, bride: bridePerson, groom: groomPerson, doshas, analysis };
}
