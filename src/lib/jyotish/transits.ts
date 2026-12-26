import type { Locale } from "../i18n/locale";
import { phrase } from "../i18n/phrases";
import { grahaName, rashiName } from "../i18n/terms";
import { signIndex, type Graha } from "./constants";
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

export function currentTransits(chart: Chart, now = new Date(), locale: Locale = "en"): TransitNote[] {
  const ayanamsa = lahiriAyanamsa(now);
  return WATCH.map((graha) => {
    const longitude = siderealLongitude(graha, now, ayanamsa);
    const sign = signIndex(longitude);
    const houseFromMoon = ((sign - chart.moonSign + 12) % 12) + 1;
    const houseFromLagna = ((sign - chart.lagnaSign + 12) % 12) + 1;
    return {
      graha,
      signName: rashiName(locale, sign),
      houseFromMoon,
      houseFromLagna,
      text: transitText(locale, graha, houseFromMoon, houseFromLagna, sign),
    };
  });
}

function transitText(
  locale: Locale,
  graha: Graha,
  fromMoon: number,
  fromLagna: number,
  sign: number,
): string {
  const signName = rashiName(locale, sign);
  if (graha === "Saturn" && [12, 1, 2].includes(fromMoon)) {
    const phase =
      fromMoon === 12
        ? phrase(locale, "phaseRising")
        : fromMoon === 1
          ? phrase(locale, "phasePeak")
          : phrase(locale, "phaseSetting");
    return phrase(locale, "trSade", { sign: signName, phase });
  }
  if (graha === "Saturn" && [4, 8].includes(fromMoon)) {
    return phrase(locale, "trDhaiya", { sign: signName, house: fromMoon });
  }
  if (graha === "Jupiter" && [2, 5, 7, 9, 11].includes(fromMoon)) {
    return phrase(locale, "trJupGood", { sign: signName, house: fromMoon });
  }
  if (graha === "Jupiter") {
    return phrase(locale, "trJupOther", { sign: signName, moon: fromMoon, lagna: fromLagna });
  }
  if (graha === "Rahu") {
    return phrase(locale, "trRahu", { sign: signName, house: fromMoon });
  }
  if (graha === "Ketu") {
    return phrase(locale, "trKetu", { sign: signName, house: fromMoon });
  }
  if (graha === "Mars") {
    return phrase(locale, "trMars", { sign: signName, house: fromLagna });
  }
  return phrase(locale, "trPlain", { graha: grahaName(locale, graha), sign: signName });
}

export function sadeSatiActive(transits: TransitNote[]): boolean {
  const saturn = transits.find((item) => item.graha === "Saturn");
  return Boolean(saturn && [12, 1, 2].includes(saturn.houseFromMoon));
}
