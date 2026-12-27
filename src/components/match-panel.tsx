"use client";

import { useState } from "react";
import { BirthForm } from "@/components/birth-form";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/components/locale-provider";
import { buildChart, type BirthInput, type Chart } from "@/lib/jyotish/chart";
import { matchCharts } from "@/lib/jyotish/match";

export function MatchPanel({ chart, paid, onBack }: { chart: Chart; paid: boolean; onBack: () => void }) {
  const { tx } = useLocale();
  const [other, setOther] = useState<BirthInput | null>(null);
  const [error, setError] = useState("");

  let result = null;
  if (other) {
    try {
      result = matchCharts(chart, buildChart(other));
    } catch {
      result = null;
    }
  }

  return (
    <section className="space-y-4">
      <div className="naksha-card rounded-3xl p-4">
        <h2 className="font-heading text-2xl">{tx("matchTitle")}</h2>
        <p className="mt-2 text-sm leading-6 text-[#d9cbb8]">{tx("matchLead")}</p>
        <p className="mt-2 text-xs leading-5 text-[#cbbba8]">{paid ? tx("matchPaidNote") : tx("matchFreeNote")}</p>
      </div>
      {!other ? (
        <div className="naksha-card rounded-3xl p-4">
          <h3 className="mb-3 font-heading text-xl">{tx("matchPerson")}</h3>
          <BirthForm
            suggestedName=""
            submitLabel={tx("matchRun")}
            onSubmit={(input) => {
              setError("");
              setOther(input);
            }}
          />
        </div>
      ) : null}
      {error ? <p className="text-sm text-[#f0b4a8]">{error}</p> : null}
      {result && other ? (
        <div className="naksha-card rounded-3xl p-4">
          <p className="font-heading text-3xl">
            {tx("matchScore", { score: result.total, max: result.max })}
          </p>
          <p className="mt-2 text-sm leading-6 text-[#d9cbb8]">
            {tx("matchPair", { bride: chart.input.name, groom: other.name })}
          </p>
          <p className="mt-2 text-sm leading-6 text-[#d9cbb8]">{result.summary}</p>
          <ul className="mt-3 space-y-2 text-sm leading-6">
            {result.kootas.map((koota) => (
              <li key={koota.id}>
                <span className="font-medium">
                  {koota.name}: {koota.score}/{koota.max}
                </span>
                {paid ? <span className="mt-1 block text-[#d9cbb8]">{koota.note}</span> : null}
              </li>
            ))}
          </ul>
          <Button
            type="button"
            variant="outline"
            className="mt-4 h-11 border-[#d4b483]/40 bg-transparent text-[#f7f1e8]"
            onClick={() => setOther(null)}
          >
            {tx("matchAgain")}
          </Button>
        </div>
      ) : null}
      <Button type="button" variant="ghost" className="text-[#f7f1e8]" onClick={onBack}>
        {tx("home")}
      </Button>
    </section>
  );
}
