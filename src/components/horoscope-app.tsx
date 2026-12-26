"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { BirthForm } from "@/components/birth-form";
import { KundliChart } from "@/components/kundli-chart";
import { ChartFlow, JourneyIntro } from "@/components/reading-flow";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { answerQuestion, chatSuggestions, type ChatMessage } from "@/lib/jyotish/chat";
import { buildChart, chartSummaryLine, type BirthInput, type Chart } from "@/lib/jyotish/chart";
import { formatPeriodDate } from "@/lib/jyotish/dasha";
import { buildReading, lifeAreas } from "@/lib/jyotish/interpret";
import { currentTransits } from "@/lib/jyotish/transits";

const PROFILE_KEY = "naksha.profile";
const CHAT_KEY = "naksha.chat";

type Tab = "flow" | "chart" | "life" | "chat" | "dasha" | "remedies";

function loadProfile(): BirthInput | null {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    return raw ? (JSON.parse(raw) as BirthInput) : null;
  } catch {
    return null;
  }
}

function loadChat(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(CHAT_KEY);
    return raw ? (JSON.parse(raw) as ChatMessage[]) : [];
  } catch {
    return [];
  }
}

function subscribeStorage(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  return () => window.removeEventListener("storage", onStoreChange);
}

function clientReady() {
  return true;
}

function serverReady() {
  return false;
}

export function HoroscopeApp() {
  const ready = useSyncExternalStore(subscribeStorage, clientReady, serverReady);
  const [profile, setProfile] = useState<BirthInput | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [editing, setEditing] = useState(true);
  const [tab, setTab] = useState<Tab>("life");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const chatEnd = useRef<HTMLDivElement>(null);

  if (ready && !hydrated) {
    const saved = loadProfile();
    setHydrated(true);
    setProfile(saved);
    setMessages(loadChat());
    setEditing(!saved);
  }

  const chartState = useMemo(() => {
    if (!profile) return { chart: null as Chart | null, error: "" };
    try {
      return { chart: buildChart(profile), error: "" };
    } catch (error) {
      return {
        chart: null as Chart | null,
        error: error instanceof Error ? error.message : "Could not cast this chart.",
      };
    }
  }, [profile]);
  const chart = chartState.chart;
  const chartError = chartState.error;

  useEffect(() => {
    if (tab === "chat") {
      chatEnd.current?.scrollIntoView({ behavior: "smooth" });
      return;
    }
    window.scrollTo(0, 0);
  }, [messages, tab, editing]);

  function saveProfile(input: BirthInput) {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(input));
    localStorage.removeItem(CHAT_KEY);
    setProfile(input);
    setMessages([]);
    setEditing(false);
    setTab("life");
  }

  function ask(question: string) {
    if (!chart) return;
    const trimmed = question.trim();
    if (!trimmed) return;
    const next: ChatMessage[] = [
      ...messages,
      { id: crypto.randomUUID(), role: "user", text: trimmed },
      { id: crypto.randomUUID(), role: "guide", text: answerQuestion(chart, trimmed) },
    ];
    setMessages(next);
    localStorage.setItem(CHAT_KEY, JSON.stringify(next));
    setDraft("");
    setTab("chat");
  }

  if (!ready || !hydrated) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-lg items-center justify-center px-4">
        <p className="text-sm text-[#5c4a3a]">Opening the panchang…</p>
      </main>
    );
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col bg-[#f6f0e6] text-[#2a2118]">
      <header className="border-b border-[#e4d3bc] px-4 pb-3 pt-[max(1rem,env(safe-area-inset-top))]">
        <p className="text-xs tracking-[0.18em] text-[#8b3a2a] uppercase">Lahiri · Whole sign</p>
        <div className="mt-1 flex items-end justify-between gap-3">
          <div>
            <h1 className="font-heading text-3xl leading-none">Naksha</h1>
            <p className="mt-1 text-sm text-[#5c4a3a]">
              {chart && !editing
                ? `${chart.input.name} · ${chart.moonSignName} · ${chart.moonNakshatra}`
                : "Your kundli, in plain language"}
            </p>
          </div>
          {profile && !editing ? (
            <Button
              type="button"
              variant="outline"
              className="h-9 border-[#e4d3bc] bg-white"
              onClick={() => setEditing(true)}
            >
              Edit birth
            </Button>
          ) : null}
        </div>
      </header>

      <main className="flex-1 px-4 py-4 pb-32">
        {editing || !profile ? <JourneyIntro /> : null}

        {editing || !profile ? (
          <section className="rounded-2xl border border-[#e4d3bc] bg-[#fffaf3] p-4 shadow-sm">
            <h2 className="font-heading text-2xl">Birth details</h2>
            <p className="mt-1 mb-4 text-base leading-6 text-[#5c4a3a]">
              Use the date, exact time, and place from the birth record. Then you can read marriage,
              work, family, and the rest.
            </p>
            <BirthForm initial={profile} onSubmit={saveProfile} />
            {profile ? (
              <Button
                type="button"
                variant="ghost"
                className="mt-2 w-full"
                onClick={() => setEditing(false)}
              >
                Cancel
              </Button>
            ) : null}
          </section>
        ) : null}

        {chartError ? (
          <p className="mt-4 rounded-xl border border-[#e4d3bc] bg-white p-3 text-sm text-[#8b3a2a]">
            {chartError}
          </p>
        ) : null}

        {chart && !editing ? (
          <ChartBody
            chart={chart}
            tab={tab}
            setTab={setTab}
            messages={messages}
            chatEnd={chatEnd}
            draft={draft}
            setDraft={setDraft}
            ask={ask}
          />
        ) : null}

        {!profile && !editing ? (
          <p className="text-sm text-[#5c4a3a]">Enter birth details to begin.</p>
        ) : null}
      </main>

      {chart && !editing ? (
        <nav className="fixed inset-x-0 bottom-0 border-t border-[#e4d3bc] bg-[#fffaf3]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
          <div className="mx-auto grid max-w-lg grid-cols-5">
            {(
              [
                ["life", "Home"],
                ["chart", "Chart"],
                ["chat", "Ask"],
                ["dasha", "Periods"],
                ["remedies", "Remedies"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`h-16 text-sm ${tab === id ? "font-semibold text-[#8b3a2a]" : "text-[#5c4a3a]"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </nav>
      ) : null}
    </div>
  );
}

function ChartBody({
  chart,
  tab,
  setTab,
  messages,
  chatEnd,
  draft,
  setDraft,
  ask,
}: {
  chart: Chart;
  tab: Tab;
  setTab: (tab: Tab) => void;
  messages: ChatMessage[];
  chatEnd: React.RefObject<HTMLDivElement | null>;
  draft: string;
  setDraft: (value: string) => void;
  ask: (question: string) => void;
}) {
  const reading = buildReading(chart);
  const transits = currentTransits(chart);

  if (tab === "flow") {
    return (
      <ChartFlow
        chart={chart}
        onOpenKundli={() => setTab("chart")}
        onAsk={ask}
      />
    );
  }

  if (tab === "life") {
    const areas = lifeAreas(chart);
    return (
      <section className="space-y-3">
        <div>
          <h2 className="font-heading text-2xl">Hello, {chart.input.name}</h2>
          <p className="mt-1 text-base leading-6 text-[#5c4a3a]">
            Open a topic to read it. Marriage is open first.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-[#e4d3bc] bg-white px-2 py-2">
            <p className="text-[11px] text-[#8b3a2a]">Rashi</p>
            <p className="font-heading text-lg leading-tight">{chart.moonSignName}</p>
          </div>
          <div className="rounded-xl border border-[#e4d3bc] bg-white px-2 py-2">
            <p className="text-[11px] text-[#8b3a2a]">Nakshatra</p>
            <p className="font-heading text-lg leading-tight">{chart.moonNakshatra}</p>
          </div>
          <div className="rounded-xl border border-[#e4d3bc] bg-white px-2 py-2">
            <p className="text-[11px] text-[#8b3a2a]">Lagna</p>
            <p className="font-heading text-lg leading-tight">{chart.lagnaName}</p>
          </div>
        </div>
        {areas.map((area) => (
          <details
            key={area.id}
            open={area.id === "marriage"}
            className="rounded-2xl border border-[#e4d3bc] bg-white p-4"
          >
            <summary className="cursor-pointer list-none">
              <span className="block font-heading text-xl">{area.title}</span>
              <span className="mt-1 block text-sm leading-5 text-[#5c4a3a]">{area.lead}</span>
            </summary>
            <p className="mt-2 text-xs tracking-wide text-[#8b3a2a] uppercase">{area.summary}</p>
            <div className="mt-2 space-y-2 text-base leading-7 text-[#3d3228]">
              {area.points.map((point, index) => (
                <p key={`${area.id}-${index}`}>{point}</p>
              ))}
            </div>
            <button
              type="button"
              className="mt-3 text-sm font-medium text-[#8b3a2a]"
              onClick={() => ask(`Tell me about ${area.title.toLowerCase()}`)}
            >
              Ask about this
            </button>
          </details>
        ))}
        <button
          type="button"
          className="w-full rounded-xl border border-[#e4d3bc] bg-[#fffaf3] px-3 py-3 text-sm text-[#5c4a3a]"
          onClick={() => setTab("flow")}
        >
          See how this kundli was calculated
        </button>
        <p className="text-xs leading-5 text-[#5c4a3a]">
          These are traditional Jyotish indications for this birth chart. They are not medical, legal,
          or financial advice.
        </p>
      </section>
    );
  }

  if (tab === "chat") {
    return (
      <section className="flex min-h-[70dvh] flex-col">
        <p className="text-sm text-[#5c4a3a]">{chartSummaryLine(chart)}</p>
        <div className="mt-3 flex-1 space-y-3">
          {messages.length === 0 ? (
            <div className="rounded-2xl border border-[#e4d3bc] bg-[#fffaf3] p-4 text-sm leading-6">
              Ask in plain language. Answers are drawn from this kundli: rashi, nakshatra, houses,
              dasha, and current transits.
            </div>
          ) : null}
          {messages.map((message) => (
            <article
              key={message.id}
              className={`whitespace-pre-wrap rounded-2xl px-3 py-2.5 text-sm leading-6 ${
                message.role === "user"
                  ? "ml-8 bg-[#8b3a2a] text-[#fffaf3]"
                  : "mr-4 border border-[#e4d3bc] bg-white"
              }`}
            >
              {message.text}
            </article>
          ))}
          <div ref={chatEnd} />
        </div>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {chatSuggestions().map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              className="shrink-0 rounded-full border border-[#e4d3bc] bg-white px-3 py-2 text-sm"
              onClick={() => ask(suggestion)}
            >
              {suggestion}
            </button>
          ))}
        </div>
        <form
          className="mt-3 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            ask(draft);
          }}
        >
          <Textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                ask(draft);
              }
            }}
            placeholder="Ask about career, marriage, dasha…"
            className="min-h-12 bg-white"
            rows={2}
          />
          <Button type="submit" className="h-12 bg-[#8b3a2a] px-4 text-[#fffaf3] hover:bg-[#732f22]">
            Ask
          </Button>
        </form>
      </section>
    );
  }

  if (tab === "dasha") {
    return (
      <section className="space-y-3">
        <h2 className="font-heading text-2xl">Vimshottari dasha</h2>
        <p className="text-sm leading-6 text-[#5c4a3a]">{reading.dasha}</p>
        <ul className="space-y-2">
          {chart.dashas
            .filter((period) => period.end > new Date(chart.utcIso))
            .slice(0, 9)
            .map((period) => {
              const active = period.lord === chart.currentDasha.maha.lord && period.start.getTime() === chart.currentDasha.maha.start.getTime();
              return (
                <li
                  key={`${period.lord}-${period.start.toISOString()}`}
                  className={`rounded-xl border px-3 py-3 ${active ? "border-[#8b3a2a] bg-[#fffaf3]" : "border-[#e4d3bc] bg-white"}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium">{period.lord} mahadasha</p>
                    {active ? <Badge className="bg-[#8b3a2a] text-[#fffaf3]">Current</Badge> : null}
                  </div>
                  <p className="text-sm text-[#5c4a3a]">
                    {formatPeriodDate(period.start)} – {formatPeriodDate(period.end)}
                  </p>
                  {active ? (
                    <ul className="mt-2 space-y-1 text-xs text-[#5c4a3a]">
                      {period.antardashas.map((antar) => (
                        <li key={`${antar.lord}-${antar.start.toISOString()}`}>
                          {antar.lord}: {formatPeriodDate(antar.start)} – {formatPeriodDate(antar.end)}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              );
            })}
        </ul>
      </section>
    );
  }

  if (tab === "remedies") {
    return (
      <section className="space-y-3">
        <h2 className="font-heading text-2xl">Good, caution, and upay</h2>
        <ReadingList title="Supportive" items={reading.good} />
        <ReadingList title="Cautions" items={reading.caution} />
        <ReadingList title="Remedies" items={reading.remedies} />
        <p className="text-xs leading-5 text-[#5c4a3a]">
          Jyotish guidance is traditional and interpretive. It is not medical, legal, or financial advice.
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-heading text-2xl">{chart.input.name}</h2>
        <p className="text-sm text-[#5c4a3a]">
          {chart.input.date} · {chart.input.timeUnknown ? "time unknown" : chart.input.time} ·{" "}
          {chart.input.placeName}
        </p>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Lagna" value={chart.lagnaName} detail={chart.lagnaDegree} />
        <Stat label="Rashi" value={chart.moonSignName} detail="Chandra" />
        <Stat label="Nakshatra" value={chart.moonNakshatra} detail={`Pada ${chart.moonPada}`} />
      </div>
      <div className="flex justify-center rounded-2xl border border-[#e4d3bc] bg-[#fffaf3] p-3">
        <KundliChart chart={chart} />
      </div>
      <p className="text-sm leading-6">{reading.overview}</p>
      <div className="overflow-hidden rounded-2xl border border-[#e4d3bc] bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#f6efe4] text-[#5c4a3a]">
            <tr>
              <th className="px-2 py-2 font-medium">Graha</th>
              <th className="px-2 py-2 font-medium">Rashi</th>
              <th className="px-2 py-2 font-medium">House</th>
              <th className="px-2 py-2 font-medium">Nakshatra</th>
            </tr>
          </thead>
          <tbody>
            {chart.planets.map((planet) => (
              <tr key={planet.graha} className="border-t border-[#f0e4d4]">
                <td className="px-2 py-2">
                  {planet.graha}
                  {planet.retrograde ? " ℞" : ""}
                </td>
                <td className="px-2 py-2">
                  {planet.signName}
                  <span className="block text-[10px] text-[#5c4a3a]">{planet.degree}</span>
                </td>
                <td className="px-2 py-2">{planet.house}</td>
                <td className="px-2 py-2">
                  {planet.nakshatra}
                  <span className="block text-[10px] text-[#5c4a3a]">Pada {planet.pada}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="rounded-2xl border border-[#e4d3bc] bg-white p-3 text-sm leading-6">
        <p className="font-medium">Birth panchang</p>
        <p className="text-[#5c4a3a]">
          {chart.panchang.vara} · {chart.panchang.paksha} {chart.panchang.tithi} · {chart.panchang.yoga} ·{" "}
          {chart.panchang.karana}
        </p>
      </div>
      <div className="space-y-2">
        <p className="font-medium">Current gochar</p>
        {transits.map((transit) => (
          <p key={transit.graha} className="rounded-xl border border-[#e4d3bc] bg-white p-3 text-sm leading-6">
            {transit.text}
          </p>
        ))}
      </div>
      {chart.yogas.length ? (
        <div className="space-y-2">
          <p className="font-medium">Yogas noted</p>
          {chart.yogas.map((yoga) => (
            <p key={yoga} className="text-sm leading-6 text-[#5c4a3a]">
              {yoga}
            </p>
          ))}
        </div>
      ) : null}
      <ul className="space-y-1 text-xs leading-5 text-[#5c4a3a]">
        {chart.notes.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
      <Button
        type="button"
        className="h-11 w-full bg-[#8b3a2a] text-[#fffaf3] hover:bg-[#732f22]"
        onClick={() => setTab("life")}
      >
        Read marriage and life areas
      </Button>
    </section>
  );
}

function Stat({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="rounded-xl border border-[#e4d3bc] bg-white px-2 py-2">
      <p className="text-[10px] tracking-wide text-[#8b3a2a] uppercase">{label}</p>
      <p className="font-heading text-lg leading-tight">{value}</p>
      <p className="text-[11px] text-[#5c4a3a]">{detail}</p>
    </div>
  );
}

function ReadingList({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-2xl border border-[#e4d3bc] bg-white p-3">
      <p className="font-medium">{title}</p>
      <ul className="mt-2 space-y-2 text-sm leading-6 text-[#5c4a3a]">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
