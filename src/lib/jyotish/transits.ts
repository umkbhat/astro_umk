import { RASHIS, signIndex, type Graha } from "./constants";
import { lahiriAyanamsa, siderealLongitude } from "./ephemeris";
import type { Chart } from "./chart";

export type TransitNote = {
  graha: Graha;
  signName: string;
  houseFromMoon: number;
  houseFromLagna: number;
  text: string;
};

const WATCH: Graha[] = ["Saturn", "Jupiter", "Rahu", "Ketu", "Mars"];

export function currentTransits(chart: Chart, now = new Date()): TransitNote[] {
  const ayanamsa = lahiriAyanamsa(now);
  return WATCH.map((graha) => {
    const longitude = siderealLongitude(graha, now, ayanamsa);
    const sign = signIndex(longitude);
    const houseFromMoon = ((sign - chart.moonSign + 12) % 12) + 1;
    const houseFromLagna = ((sign - chart.lagnaSign + 12) % 12) + 1;
    return {
      graha,
      signName: RASHIS[sign].en,
      houseFromMoon,
      houseFromLagna,
      text: transitText(graha, houseFromMoon, houseFromLagna, RASHIS[sign].en),
    };
  });
}

function transitText(
  graha: Graha,
  fromMoon: number,
  fromLagna: number,
  signName: string,
): string {
  if (graha === "Saturn" && [12, 1, 2].includes(fromMoon)) {
    const phase =
      fromMoon === 12 ? "rising phase" : fromMoon === 1 ? "peak phase" : "setting phase";
    return `Saturn is in ${signName}, the ${phase} of Sade Sati from your natal Moon. This is a long discipline cycle: simplify duties, protect sleep, and avoid taking on other people's burdens without a clear limit.`;
  }
  if (graha === "Saturn" && [4, 8].includes(fromMoon)) {
    return `Saturn is in ${signName}, a dhaiya from the Moon (house ${fromMoon}). Work pressure and delays are more likely; steady routines help more than sudden changes.`;
  }
  if (graha === "Jupiter" && [2, 5, 7, 9, 11].includes(fromMoon)) {
    return `Jupiter is in ${signName}, house ${fromMoon} from the Moon. This is generally a supportive transit for learning, counsel, and measured growth.`;
  }
  if (graha === "Jupiter") {
    return `Jupiter is in ${signName}, house ${fromMoon} from the Moon and house ${fromLagna} from Lagna. Results depend on the natal promise of that house; keep plans practical.`;
  }
  if (graha === "Rahu") {
    return `Rahu is in ${signName}, house ${fromMoon} from the Moon. Ambition and unusual openings can rise here, along with restlessness. Check facts before committing.`;
  }
  if (graha === "Ketu") {
    return `Ketu is in ${signName}, house ${fromMoon} from the Moon. This transit favours simplification and inner work, and can feel like withdrawal from noise.`;
  }
  if (graha === "Mars") {
    return `Mars is in ${signName}, house ${fromLagna} from Lagna. Energy and impatience both rise; channel it into exercise and finished tasks.`;
  }
  return `${graha} is transiting ${signName}.`;
}

export function sadeSatiActive(transits: TransitNote[]): boolean {
  const saturn = transits.find((item) => item.graha === "Saturn");
  return Boolean(saturn && [12, 1, 2].includes(saturn.houseFromMoon));
}
