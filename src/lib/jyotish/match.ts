import { NAKSHATRAS, RASHIS } from "./constants";
import type { Chart } from "./chart";

export type KootaScore = {
  id: string;
  name: string;
  score: number;
  max: number;
  note: string;
};

export type MatchResult = {
  total: number;
  max: number;
  kootas: KootaScore[];
  summary: string;
};

const VARNA = [1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3, 0];
const GANA = [0, 1, 2, 1, 0, 1, 0, 0, 2, 2, 1, 1, 0, 2, 0, 2, 0, 2, 2, 1, 1, 0, 2, 2, 1, 1, 0];
const NADI = [0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2];
const YONI = [0, 1, 2, 3, 3, 4, 5, 2, 5, 6, 6, 7, 8, 9, 8, 9, 10, 10, 4, 11, 12, 11, 13, 0, 13, 7, 1];
const YONI_ENEMY = new Set(["0-8", "1-13", "2-11", "3-12", "4-10", "5-6", "7-9"]);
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

function vashya(chart: Chart): number {
  const sign = chart.moonSign;
  const degree = chart.planets.find((planet) => planet.graha === "Moon")?.longitude ?? 0;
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

export function matchCharts(bride: Chart, groom: Chart): MatchResult {
  const brideNak = nakIndex(bride);
  const groomNak = nakIndex(groom);
  const varna = VARNA[groom.moonSign] <= VARNA[bride.moonSign] ? 1 : 0;

  const vBride = vashya(bride);
  const vGroom = vashya(groom);
  const vashyaPoints = vBride === vGroom ? 2 : vBride === 4 || vGroom === 4 ? 0 : 1;

  const tara = taraScore(brideNak, groomNak) + taraScore(groomNak, brideNak);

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
  const bhakoot = [2, 12, 5, 9, 6, 8].includes(distance) ? 0 : 7;

  const nadi = NADI[brideNak] === NADI[groomNak] ? 0 : 8;

  const kootas: KootaScore[] = [
    { id: "varna", name: "Varna", score: varna, max: 1, note: varna ? "The groom's varna is equal or higher." : "The groom's varna is lower than the bride's." },
    { id: "vashya", name: "Vashya", score: vashyaPoints, max: 2, note: vashyaPoints === 2 ? "The Moon signs fall in the same vashya group." : "The Moon signs are in different vashya groups." },
    { id: "tara", name: "Tara", score: tara, max: 3, note: tara >= 3 ? "The nakshatra count is favourable both ways." : "One direction of the nakshatra count is unfavourable." },
    { id: "yoni", name: "Yoni", score: yoni, max: 4, note: yoni === 4 ? "Both nakshatras share the same yoni." : yoni === 0 ? "The two yonis are traditional enemies." : "The yonis are compatible enough for a partial score." },
    { id: "maitri", name: "Graha maitri", score: maitri, max: 5, note: maitri >= 4 ? "The Moon-sign lords are friendly." : "The Moon-sign lords are not fully friendly." },
    { id: "gana", name: "Gana", score: gana, max: 6, note: gana === 6 ? "Both nakshatras share the same gana." : gana === 0 ? "One gana is Rakshasa and the other is not." : "The ganas differ, with a partial score." },
    { id: "bhakoot", name: "Bhakoot", score: bhakoot, max: 7, note: bhakoot ? "The Moon-sign distance is outside the usual bhakoot dosha pairs." : "The Moon signs form a 2-12, 5-9, or 6-8 pair." },
    { id: "nadi", name: "Nadi", score: nadi, max: 8, note: nadi ? "The two nakshatras have different nadis." : "Both nakshatras share the same nadi." },
  ];
  const total = kootas.reduce((sum, item) => sum + item.score, 0);
  const summary =
    total >= 28 ? "The guna score is high on the traditional 36-point count." : total >= 18 ? "The guna score meets the usual minimum of 18." : "The guna score is below the usual minimum of 18.";
  return { total, max: 36, kootas, summary };
}
