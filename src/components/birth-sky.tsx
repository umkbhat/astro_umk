"use client";

import type { Locale } from "@/lib/i18n/locale";
import { grahaName, rashiName } from "@/lib/i18n/terms";
import type { Chart } from "@/lib/jyotish/chart";
import { birthSky } from "@/lib/jyotish/insights";

const RASHI_SHORT = ["Mes", "Vrs", "Mit", "Kar", "Sim", "Kan", "Tul", "Vrc", "Dha", "Mak", "Kum", "Mee"];

function placedPlanets(planets: { graha: string; longitude: number; retrograde: boolean }[]) {
  const ordered = [...planets].sort((left, right) => left.longitude - right.longitude);
  return ordered.map((planet, index) => {
    const previous = ordered[index - 1];
    const gap = previous ? planet.longitude - previous.longitude : 30;
    const radius = gap < 18 ? (index % 2 === 0 ? 92 : 62) : 78;
    return { ...planet, radius };
  });
}

function point(longitude: number, radius: number) {
  const angle = ((longitude - 90) * Math.PI) / 180;
  return {
    x: 160 + radius * Math.cos(angle),
    y: 160 + radius * Math.sin(angle),
  };
}

export function BirthSky({ chart, locale }: { chart: Chart; locale: Locale }) {
  const sky = birthSky(chart);
  const lagnaInner = point(sky.lagna, 110);
  const lagnaOuter = point(sky.lagna, 116);
  const lagnaLabel = point(sky.lagna, 124);
  return (
    <div className="w-full max-w-sm">
    <svg viewBox="0 0 320 320" role="img" aria-label="Birth sky" className="h-auto w-full">
      <circle cx="160" cy="160" r="148" fill="#1a1424" stroke="#d4b483" strokeWidth="2" />
      <circle cx="160" cy="160" r="108" fill="none" stroke="#d4b483" strokeOpacity="0.45" />
      {RASHI_SHORT.map((label, index) => {
        const tick = point(index * 30, 148);
        const inner = point(index * 30, 132);
        const text = point(index * 30 + 15, 138);
        return (
          <g key={label}>
            <line x1={tick.x} y1={tick.y} x2={inner.x} y2={inner.y} stroke="#d4b483" strokeWidth="1" />
            <text x={text.x} y={text.y} textAnchor="middle" dominantBaseline="middle" fontSize="9" fill="#d4b483">
              {label}
            </text>
          </g>
        );
      })}
      <line x1={lagnaInner.x} y1={lagnaInner.y} x2={lagnaOuter.x} y2={lagnaOuter.y} stroke="#f7f1e8" strokeWidth="1.4" />
      <text x={lagnaLabel.x} y={lagnaLabel.y} textAnchor="middle" dominantBaseline="middle" fontSize="10" fill="#f7f1e8">
        La
      </text>
      {placedPlanets(sky.planets).map((planet) => {
        const mark = point(planet.longitude, planet.radius);
        const label = point(planet.longitude, Math.min(104, planet.radius + 14));
        return (
          <g key={planet.graha}>
            <circle cx={mark.x} cy={mark.y} r="3.2" fill="#d4b483" />
            <text x={label.x} y={label.y} textAnchor="middle" dominantBaseline="middle" fontSize="10" fill="#f7f1e8">
              {grahaName(locale, planet.graha).slice(0, 2)}
              {planet.retrograde ? "ᴿ" : ""}
            </text>
          </g>
        );
      })}
    </svg>
    <ul className="mt-2 grid grid-cols-3 gap-x-2 gap-y-1 text-center text-[11px] leading-4 text-[#d9cbb8]">
      {chart.planets.map((planet) => (
        <li key={planet.graha}>
          {grahaName(locale, planet.graha).slice(0, 2)} {rashiName(locale, planet.sign)}
          {planet.retrograde ? " ᴿ" : ""}
        </li>
      ))}
    </ul>
    </div>
  );
}
