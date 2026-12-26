"use client";

import { useLocale } from "@/components/locale-provider";
import { Button } from "@/components/ui/button";
import type { Chart } from "@/lib/jyotish/chart";
import { formatPeriodDate } from "@/lib/jyotish/dasha";
import { formatInZone } from "@/lib/jyotish/time";
import { phrase, type PhraseKey } from "@/lib/i18n/phrases";
import { karanaLabel, pakshaLabel, tithiLabel, varaLabel, yogaLabel } from "@/lib/i18n/panchang";
import { grahaName, nakshatraName, rashiName } from "@/lib/i18n/terms";

const JOURNEY: { title: PhraseKey; text: PhraseKey }[] = [
  { title: "j1t", text: "j1x" },
  { title: "j2t", text: "j2x" },
  { title: "j3t", text: "j3x" },
  { title: "j4t", text: "j4x" },
  { title: "j5t", text: "j5x" },
  { title: "j6t", text: "j6x" },
  { title: "j7t", text: "j7x" },
  { title: "j8t", text: "j8x" },
];

export function JourneyIntro() {
  const { locale, tx } = useLocale();
  return (
    <details className="naksha-card mb-4 rounded-2xl p-4">
      <summary className="cursor-pointer font-heading text-xl text-[#f7f1e8]">{tx("howMade")}</summary>
      <p className="mt-2 text-sm leading-6 text-[#d9cbb8]">{tx("howMadeLead")}</p>
      <ol className="mt-3 space-y-3">
        {JOURNEY.map((step, index) => (
          <li key={step.title} className="flex gap-3">
            <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-[#d4b483] text-xs text-[#1a1424]">
              {index + 1}
            </span>
            <div>
              <p className="text-sm font-medium">{phrase(locale, step.title)}</p>
              <p className="text-sm leading-5 text-[#d9cbb8]">{phrase(locale, step.text)}</p>
            </div>
          </li>
        ))}
      </ol>
    </details>
  );
}

export function ChartFlow({
  chart,
  onOpenKundli,
  onAsk,
}: {
  chart: Chart;
  onOpenKundli: () => void;
  onAsk: (question: string) => void;
}) {
  const { locale, tx } = useLocale();
  const moon = chart.planets.find((planet) => planet.graha === "Moon")!;
  const sun = chart.planets.find((planet) => planet.graha === "Sun")!;
  const antar = chart.currentDasha.antar
    ? phrase(locale, "f6a", { lord: grahaName(locale, chart.currentDasha.antar.lord) })
    : "";
  const steps = [
    {
      title: phrase(locale, "f1t"),
      text: chart.input.timeUnknown
        ? phrase(locale, "f1u", {
            name: chart.input.name,
            date: chart.input.date,
            place: chart.input.placeName,
          })
        : phrase(locale, "f1", {
            name: chart.input.name,
            date: chart.input.date,
            time: chart.input.time,
            place: chart.input.placeName,
          }),
      detail: phrase(locale, "f1d", {
        lat: chart.input.latitude.toFixed(4),
        lon: chart.input.longitude.toFixed(4),
        zone: chart.input.timeZone,
      }),
    },
    {
      title: phrase(locale, "f2t"),
      text: phrase(locale, "f2", {
        zone: chart.input.timeZone,
        utc: chart.utcIso.replace(".000Z", " UTC"),
      }),
      detail: phrase(locale, "f2d", {
        local: formatInZone(new Date(chart.utcIso), chart.input.timeZone),
      }),
    },
    {
      title: phrase(locale, "f3t"),
      text: phrase(locale, "f3"),
      detail: phrase(locale, "f3d", { ayanamsa: chart.ayanamsa.toFixed(4) }),
    },
    {
      title: phrase(locale, "f4t"),
      text: phrase(locale, "f4", {
        sign: rashiName(locale, moon.sign),
        degree: moon.degree,
        rashi: rashiName(locale, chart.moonSign),
      }),
      detail: phrase(locale, "f4d", {
        nakshatra: nakshatraName(locale, chart.moonNakshatra),
        pada: chart.moonPada,
        lord: grahaName(locale, chart.moonNakshatraLord),
        sun: rashiName(locale, sun.sign),
        degree: sun.degree,
      }),
    },
    {
      title: phrase(locale, "f5t"),
      text: phrase(locale, "f5", {
        lagna: rashiName(locale, chart.lagnaSign),
        degree: chart.lagnaDegree,
        nakshatra: nakshatraName(locale, chart.lagnaNakshatra.replace(/ pada \d+$/, "")),
      }),
      detail: phrase(locale, "f5d"),
    },
    {
      title: phrase(locale, "f6t"),
      text: phrase(locale, "f6", {
        vara: varaLabel(locale, chart.panchang.vara),
        paksha: pakshaLabel(locale, chart.panchang.paksha),
        tithi: tithiLabel(locale, chart.panchang.tithi),
        yoga: yogaLabel(locale, chart.panchang.yoga),
        karana: karanaLabel(locale, chart.panchang.karana),
      }),
      detail: phrase(locale, "f6d", {
        nakshatra: nakshatraName(locale, chart.moonNakshatra),
        lord: grahaName(locale, chart.currentDasha.maha.lord),
        date: formatPeriodDate(chart.currentDasha.maha.end, locale),
        antar,
      }),
    },
    {
      title: phrase(locale, "f7t"),
      text: phrase(locale, "f7"),
      detail: phrase(locale, "f7d"),
    },
  ];

  return (
    <section className="space-y-4">
      <div>
        <p className="text-xs tracking-[0.16em] text-[#d4b483] uppercase">{tx("flowEyebrow")}</p>
        <h2 className="mt-1 font-heading text-2xl">{tx("flowTitle")}</h2>
        <p className="mt-1 text-sm leading-6 text-[#d9cbb8]">{tx("flowLead", { name: chart.input.name })}</p>
      </div>
      <ol className="space-y-3">
        {steps.map((step, index) => (
          <li key={step.title} className="naksha-card rounded-2xl p-3">
            <p className="text-xs text-[#d4b483]">{tx("step", { n: index + 1 })}</p>
            <p className="font-medium">{step.title}</p>
            <p className="mt-1 text-sm leading-6">{step.text}</p>
            <p className="mt-1 text-sm leading-6 text-[#d9cbb8]">{step.detail}</p>
          </li>
        ))}
      </ol>
      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="outline"
          className="h-11 border-[#d4b483]/40 bg-[#1a1424] text-[#f7f1e8]"
          onClick={onOpenKundli}
        >
          {tx("openChart")}
        </Button>
        <Button
          type="button"
          className="h-11 bg-[#d4b483] text-[#1a1424] hover:bg-[#e4c89a]"
          onClick={() => onAsk(phrase(locale, "askFlow"))}
        >
          {tx("askInChat")}
        </Button>
      </div>
    </section>
  );
}
