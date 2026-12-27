"use client";

import { useState } from "react";
import { BirthForm } from "@/components/birth-form";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/components/locale-provider";
import { buildChart, type BirthInput, type Chart } from "@/lib/jyotish/chart";
import { matchCharts, type MatchPerson } from "@/lib/jyotish/match";

export function MatchPanel({ chart, paid, onBack }: { chart: Chart; paid: boolean; onBack: () => void }) {
  const { tx } = useLocale();
  const [other, setOther] = useState<BirthInput | null>(null);

  let result = null;
  if (other && paid) {
    try {
      result = matchCharts(chart, buildChart(other));
    } catch {
      result = null;
    }
  }

  return (
    <section className="space-y-4">
      <div className="naksha-card rounded-3xl p-4">
        <p className="text-[11px] tracking-[0.18em] text-[#d4b483] uppercase">{tx("matchEyebrow")}</p>
        <h2 className="mt-1 font-heading text-2xl">{tx("matchTitle")}</h2>
        <p className="mt-2 text-sm leading-6 text-[#d9cbb8]">{tx("matchLead")}</p>
        <p className="mt-2 text-xs leading-5 text-[#cbbba8]">{paid ? tx("matchPaidNote") : tx("subscribersOnlyNote")}</p>
      </div>
      {!other ? (
        <div className="naksha-card rounded-3xl p-4">
          <h3 className="mb-3 font-heading text-xl">{tx("matchPerson")}</h3>
          {!paid ? <p className="mb-3 text-sm leading-6 text-[#d9cbb8]">{tx("subscribersOnlyNote")}</p> : null}
          <BirthForm
            suggestedName=""
            submitLabel={tx("matchRun")}
            submitDisabled={!paid}
            onSubmit={(input) => {
              if (!paid) return;
              setOther(input);
            }}
          />
        </div>
      ) : null}
      {other && !result ? <p className="text-sm text-[#f0b4a8]">{tx("couldNotCast")}</p> : null}
      {result && other ? (
        <div className="space-y-4">
          <div className="naksha-card rounded-3xl p-4">
            <p className="font-heading text-3xl">{tx("matchScore", { score: result.total, max: result.max })}</p>
            <p className="mt-2 text-sm leading-6 text-[#d9cbb8]">
              {tx("matchPair", { bride: chart.input.name, groom: other.name })}
            </p>
            <p className="mt-2 text-sm leading-6 text-[#d9cbb8]">{paid ? result.verdict : result.summary}</p>
          </div>

          {paid ? (
            <>
              <div className="naksha-card rounded-3xl p-4">
                <h3 className="font-heading text-xl">{tx("matchChartsTitle")}</h3>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <PersonCard person={result.bride} role={tx("matchBride")} />
                  <PersonCard person={result.groom} role={tx("matchGroom")} />
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="font-heading text-xl">{tx("matchDetailTitle")}</h3>
                {result.kootas.map((koota) => (
                  <article key={koota.id} className="naksha-card rounded-2xl p-4">
                    <p className="font-heading text-lg">
                      {koota.name}: {koota.score}/{koota.max}
                    </p>
                    <p className="mt-1 text-sm leading-6">{koota.note}</p>
                    <p className="mt-2 text-sm leading-6 text-[#d9cbb8]">{koota.detail}</p>
                  </article>
                ))}
              </div>

              <div className="naksha-card rounded-3xl p-4">
                <h3 className="font-heading text-xl">{tx("matchDoshaTitle")}</h3>
                <ul className="mt-3 space-y-3">
                  {result.doshas.map((dosha) => (
                    <li key={dosha.id}>
                      <p className="text-sm font-medium">
                        {dosha.name}: {dosha.present ? tx("matchDoshaPresent") : tx("matchDoshaClear")}
                      </p>
                      <p className="mt-1 text-sm leading-6 text-[#d9cbb8]">{dosha.note}</p>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="naksha-card rounded-3xl p-4">
                <h3 className="font-heading text-xl">{tx("matchReadingTitle")}</h3>
                <div className="mt-3 space-y-2 text-sm leading-6 text-[#d9cbb8]">
                  {result.analysis.map((line) => (
                    <p key={line}>{line}</p>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="naksha-card rounded-3xl p-4">
              <ul className="space-y-2 text-sm leading-6">
                {result.kootas.map((koota) => (
                  <li key={koota.id}>
                    {koota.name}: {koota.score}/{koota.max}
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-sm leading-6 text-[#d9cbb8]">{tx("matchLocked")}</p>
            </div>
          )}

          <Button
            type="button"
            variant="outline"
            className="h-11 border-[#d4b483]/40 bg-transparent text-[#f7f1e8]"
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

function PersonCard({ person, role }: { person: MatchPerson; role: string }) {
  const { tx } = useLocale();
  return (
    <div className="rounded-2xl border border-[#d4b483]/25 bg-[#120e18]/50 p-3">
      <p className="text-[11px] tracking-wide text-[#d4b483] uppercase">{role}</p>
      <p className="font-heading text-lg">{person.name}</p>
      <p className="mt-1 text-sm leading-6 text-[#d9cbb8]">
        {tx("matchMoonLine", { rashi: person.moonSign, nakshatra: person.nakshatra, pada: person.pada })}
      </p>
      <p className="text-sm leading-6 text-[#d9cbb8]">
        {tx("matchSeventhLine", {
          sign: person.seventhSign,
          lord: person.seventhLord,
          house: person.seventhLordHouse,
        })}
      </p>
    </div>
  );
}
