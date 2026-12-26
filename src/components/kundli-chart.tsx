import type { Locale } from "@/lib/i18n/locale";
import { phrase } from "@/lib/i18n/phrases";
import { grahaName, rashiName } from "@/lib/i18n/terms";
import type { Chart } from "@/lib/jyotish/chart";

const HOUSE_ANCHORS: { x: number; y: number }[] = [
  { x: 160, y: 78 },
  { x: 78, y: 42 },
  { x: 42, y: 86 },
  { x: 78, y: 160 },
  { x: 42, y: 234 },
  { x: 78, y: 278 },
  { x: 160, y: 242 },
  { x: 242, y: 278 },
  { x: 278, y: 234 },
  { x: 242, y: 160 },
  { x: 278, y: 86 },
  { x: 242, y: 42 },
];

export function KundliChart({ chart, locale = "en" }: { chart: Chart; locale?: Locale }) {
  return (
    <svg
      viewBox="0 0 320 320"
      role="img"
      aria-label={phrase(locale, "chartAria", { lagna: rashiName(locale, chart.lagnaSign) })}
      className="h-auto w-full max-w-sm"
    >
      <rect x="8" y="8" width="304" height="304" fill="#1a1424" stroke="#d4b483" strokeWidth="2" />
      <line x1="8" y1="8" x2="312" y2="312" stroke="#d4b483" strokeWidth="1.4" />
      <line x1="312" y1="8" x2="8" y2="312" stroke="#d4b483" strokeWidth="1.4" />
      <polygon
        points="160,8 312,160 160,312 8,160"
        fill="none"
        stroke="#d4b483"
        strokeWidth="1.4"
      />
      {chart.houses.map((house, index) => {
        const anchor = HOUSE_ANCHORS[index];
        const occupants = house.occupants
          .map((graha) => chart.planets.find((planet) => planet.graha === graha))
          .filter(Boolean)
          .map((planet) => `${grahaName(locale, planet!.graha).slice(0, 2)}${planet!.retrograde ? "ᴿ" : ""}`);
        return (
          <g key={house.house}>
            <text
              x={anchor.x}
              y={anchor.y - 10}
              textAnchor="middle"
              fontSize="11"
              fill="#d4b483"
              fontFamily="Georgia, serif"
            >
              {rashiName(locale, house.sign).slice(0, 3)}
            </text>
            <text
              x={anchor.x}
              y={anchor.y + 8}
              textAnchor="middle"
              fontSize="10"
              fill="#f7f1e8"
              fontFamily="ui-sans-serif, system-ui"
            >
              {occupants.join(" ") || "·"}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
