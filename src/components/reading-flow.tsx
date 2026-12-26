import { Button } from "@/components/ui/button";
import type { Chart } from "@/lib/jyotish/chart";
import { formatPeriodDate } from "@/lib/jyotish/dasha";
import { formatInZone } from "@/lib/jyotish/time";

const JOURNEY = [
  {
    title: "Enter birth details",
    text: "Name, date of birth, exact time, and birth place. The place supplies latitude, longitude, and timezone.",
  },
  {
    title: "Fix the birth moment",
    text: "Local clock time is converted to UTC with the timezone of that place, including historical offsets.",
  },
  {
    title: "Read the sky",
    text: "The Sun, Moon, planets, Rahu, and Ketu are placed on the ecliptic as seen from Earth at that UTC moment.",
  },
  {
    title: "Convert to Indian sidereal",
    text: "Lahiri ayanamsa is subtracted, so the chart uses nirayana rashi rather than the tropical western zodiac.",
  },
  {
    title: "Find rashi, nakshatra, and Lagna",
    text: "The Moon gives janma rashi and nakshatra. Birth time and place give the Lagna, which sets the twelve houses.",
  },
  {
    title: "Build dasha and panchang",
    text: "Vimshottari dasha starts from the Moon nakshatra. Vara, tithi, yoga, and karana describe the birth day.",
  },
  {
    title: "Read good, caution, and upay",
    text: "Houses, dignity, yogas, the running dasha, and current transits become a practical reading with traditional remedies.",
  },
  {
    title: "Ask in chat",
    text: "Every chat answer uses this same kundli. Ask about career, marriage, dasha, transits, or remedies.",
  },
];

export function JourneyIntro() {
  return (
    <section className="mb-4 rounded-2xl border border-[#e4d3bc] bg-[#fffaf3] p-4">
      <p className="text-xs tracking-[0.16em] text-[#8b3a2a] uppercase">End-to-end flow</p>
      <h2 className="mt-1 font-heading text-2xl">How a reading is made</h2>
      <p className="mt-1 text-sm leading-6 text-[#5c4a3a]">
        Naksha does not copy a daily horoscope from a website. It calculates your kundli from the
        birth moment, then explains that chart.
      </p>
      <ol className="mt-3 space-y-3">
        {JOURNEY.map((step, index) => (
          <li key={step.title} className="flex gap-3">
            <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-[#8b3a2a] text-xs text-[#fffaf3]">
              {index + 1}
            </span>
            <div>
              <p className="text-sm font-medium">{step.title}</p>
              <p className="text-sm leading-5 text-[#5c4a3a]">{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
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
  const moon = chart.planets.find((planet) => planet.graha === "Moon")!;
  const sun = chart.planets.find((planet) => planet.graha === "Sun")!;
  const steps = [
    {
      title: "Birth details received",
      text: `${chart.input.name}, born ${chart.input.date} at ${chart.input.timeUnknown ? "an unknown time, so noon is used" : chart.input.time}, in ${chart.input.placeName}.`,
      detail: `${chart.input.latitude.toFixed(4)}°, ${chart.input.longitude.toFixed(4)}° · ${chart.input.timeZone}`,
    },
    {
      title: "Birth moment fixed",
      text: `Local time in ${chart.input.timeZone} becomes ${chart.utcIso.replace(".000Z", " UTC")}.`,
      detail: `Shown in the birth timezone as ${formatInZone(new Date(chart.utcIso), chart.input.timeZone)}.`,
    },
    {
      title: "Sky read at that moment",
      text: `Each graha is placed by its geocentric longitude at that UTC moment. Those tropical longitudes are the raw sky positions, before the sidereal conversion.`,
      detail: `Lahiri ayanamsa at birth: ${chart.ayanamsa.toFixed(4)}°.`,
    },
    {
      title: "Sidereal rashi and nakshatra",
      text: `After subtracting ayanamsa, the Moon is in ${moon.signName} at ${moon.degree}. That is Chandra rashi ${chart.moonSignName}.`,
      detail: `Janma nakshatra ${chart.moonNakshatra}, pada ${chart.moonPada}, lord ${chart.moonNakshatraLord}. Sun is in ${sun.signName} ${sun.degree}.`,
    },
    {
      title: "Lagna and houses",
      text: `Birth time and place put the Lagna in ${chart.lagnaName} at ${chart.lagnaDegree}, nakshatra ${chart.lagnaNakshatra}.`,
      detail: "Whole-sign houses follow: the Lagna sign is house 1, the next sign is house 2, and so on.",
    },
    {
      title: "Panchang and dasha",
      text: `${chart.panchang.vara}, ${chart.panchang.paksha} ${chart.panchang.tithi}, yoga ${chart.panchang.yoga}, karana ${chart.panchang.karana}.`,
      detail: `Vimshottari begins from ${chart.moonNakshatra}. You are now in ${chart.currentDasha.maha.lord} mahadasha until ${formatPeriodDate(chart.currentDasha.maha.end)}${chart.currentDasha.antar ? `, with ${chart.currentDasha.antar.lord} antardasha` : ""}.`,
    },
    {
      title: "Reading, remedies, and chat",
      text: "The kundli, dasha, and current transits are turned into supportive points, cautions, and traditional upay.",
      detail: "Chat uses this same chart. It does not fetch a separate horoscope for the rashi alone.",
    },
  ];

  return (
    <section className="space-y-4">
      <div>
        <p className="text-xs tracking-[0.16em] text-[#8b3a2a] uppercase">This kundli, step by step</p>
        <h2 className="mt-1 font-heading text-2xl">End-to-end flow</h2>
        <p className="mt-1 text-sm leading-6 text-[#5c4a3a]">
          Each step below uses the numbers calculated for {chart.input.name}. Open Kundli for the
          chart, or ask the same question in chat.
        </p>
      </div>
      <ol className="space-y-3">
        {steps.map((step, index) => (
          <li key={step.title} className="rounded-2xl border border-[#e4d3bc] bg-white p-3">
            <p className="text-xs text-[#8b3a2a]">Step {index + 1}</p>
            <p className="font-medium">{step.title}</p>
            <p className="mt-1 text-sm leading-6">{step.text}</p>
            <p className="mt-1 text-sm leading-6 text-[#5c4a3a]">{step.detail}</p>
          </li>
        ))}
      </ol>
      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="outline"
          className="h-11 border-[#e4d3bc] bg-white"
          onClick={onOpenKundli}
        >
          Open kundli
        </Button>
        <Button
          type="button"
          className="h-11 bg-[#8b3a2a] text-[#fffaf3] hover:bg-[#732f22]"
          onClick={() => onAsk("Explain how this kundli was calculated")}
        >
          Ask in chat
        </Button>
      </div>
    </section>
  );
}
