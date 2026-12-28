"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  Briefcase,
  Clock3,
  Heart,
  Home,
  MessageCircle,
  ScrollText,
  Sparkles,
  CalendarDays,
  Flame,
  Users,
  Wallet,
  Baby,
  Activity,
} from "lucide-react";
import { BirthForm } from "@/components/birth-form";
import { InsightPanels } from "@/components/insight-panels";
import { EpujaPanel } from "@/components/epuja-panel";
import { VisitPanel } from "@/components/visit-panel";
import { MuhurtaPanel } from "@/components/muhurta-panel";
import { OwnerBookings } from "@/components/booking-panel";
import { FeedbackPanel } from "@/components/feedback-panel";
import { BirthSky } from "@/components/birth-sky";
import { KundliChart } from "@/components/kundli-chart";
import { ChartFlow, JourneyIntro } from "@/components/reading-flow";
import { LanguagePicker } from "@/components/language-picker";
import { useLocale } from "@/components/locale-provider";
import { SignupForm } from "@/components/signup-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Account } from "@/lib/account";
import { APP_NAME } from "@/lib/brand";
import type { PlanStatus } from "@/lib/plan-status";
import { chatSuggestions, type ChatMessage } from "@/lib/jyotish/chat";
import { buildChart, type BirthInput, type Chart } from "@/lib/jyotish/chart";
import { formatPeriodDate } from "@/lib/jyotish/dasha";
import { currentPratyantar, pratyantars } from "@/lib/jyotish/insights";
import { phrase } from "@/lib/i18n/phrases";
import { karanaLabel, pakshaLabel, tithiLabel, varaLabel, yogaLabel } from "@/lib/i18n/panchang";
import { grahaName, nakshatraName, rashiName } from "@/lib/i18n/terms";
import { buildReading, lifeAreas, localizedNotes, localizedSummary, localizedYogas } from "@/lib/jyotish/interpret";
import { buildYearReport } from "@/lib/jyotish/year-report";
import { MatchPanel } from "@/components/match-panel";
import { panchangaAt } from "@/lib/jyotish/panchanga";
import { currentTransits } from "@/lib/jyotish/transits";

const PROFILE_KEY = "naksha.profile";
const CHAT_KEY = "naksha.chat";
const CHAT_LANG_KEY = "naksha.chatLang";
const CHAT_EXTRA_KEY = "naksha.chatExtra";
const ACCOUNT_KEY = "naksha.account";

type Tab = "flow" | "chart" | "life" | "chat" | "dasha" | "remedies" | "muhurta" | "epuja" | "visit" | "match";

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
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ChatMessage[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadAccount(): Account | null {
  try {
    const raw = localStorage.getItem(ACCOUNT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Account;
    if (!parsed.email || !parsed.name) return null;
    return parsed;
  } catch {
    return null;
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
  const { locale, localeReady, tx } = useLocale();
  const ready = useSyncExternalStore(subscribeStorage, clientReady, serverReady);
  const [account, setAccount] = useState<Account | null>(null);
  const [profile, setProfile] = useState<BirthInput | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [editing, setEditing] = useState(true);
  const [tab, setTab] = useState<Tab>("life");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [asking, setAsking] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [extraTokens, setExtraTokens] = useState(0);
  const [plan, setPlan] = useState<PlanStatus | null>(null);
  const [paying, setPaying] = useState(false);
  const [kundlis, setKundlis] = useState<{ id: string; birth: BirthInput }[]>([]);
  const [kundliId, setKundliId] = useState("");
  const [kundliNote, setKundliNote] = useState("");
  const [reminder, setReminder] = useState(false);
  const [receipt, setReceipt] = useState("");
  const chatEnd = useRef<HTMLDivElement>(null);
  const translateSeq = useRef(0);

  if (ready && !hydrated) {
    const saved = loadProfile();
    setHydrated(true);
    setAccount(loadAccount());
    setProfile(saved);
    setMessages(loadChat());
    setExtraTokens(Number(localStorage.getItem(CHAT_EXTRA_KEY) || "0") || 0);
    setEditing(!saved);
  }

  useEffect(() => {
    if (!hydrated || !localeReady || asking || !account || !plan?.canTranslate) return;
    if (messages.length === 0) {
      localStorage.setItem(CHAT_LANG_KEY, locale);
      return;
    }
    const savedLang = localStorage.getItem(CHAT_LANG_KEY);
    if (savedLang === locale) return;
    if (!savedLang && locale === "en") {
      localStorage.setItem(CHAT_LANG_KEY, "en");
      return;
    }
    const seq = ++translateSeq.current;
    const timer = window.setTimeout(() => {
      setTranslating(true);
      fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "translate",
          locale,
          email: account.email,
          messages: messages.slice(-40).map((message) => ({ role: message.role, text: message.text })),
        }),
      })
        .then(async (response) => {
          const payload = (await response.json()) as {
            messages?: string[];
            usage?: ChatMessage["usage"];
            source?: ChatMessage["source"];
            plan?: PlanStatus;
            error?: string;
          };
          if (payload.plan) setPlan(payload.plan);
          if (translateSeq.current !== seq) return;
          const recent = messages.slice(-40);
          if (!response.ok || payload.source !== "grok" || !payload.messages || payload.messages.length !== recent.length) {
            return;
          }
          const translated = recent.map((message, index) => ({ ...message, text: payload.messages![index] }));
          const next = [...messages.slice(0, messages.length - recent.length), ...translated];
          setMessages(next);
          localStorage.setItem(CHAT_KEY, JSON.stringify(next));
          localStorage.setItem(CHAT_LANG_KEY, locale);
          const added = payload.usage?.total ?? 0;
          if (added > 0) {
            setExtraTokens((tokens) => {
              const total = tokens + added;
              localStorage.setItem(CHAT_EXTRA_KEY, String(total));
              return total;
            });
          }
        })
        .catch(() => undefined)
        .finally(() => {
          if (translateSeq.current === seq) setTranslating(false);
        });
    }, 0);
    return () => {
      window.clearTimeout(timer);
      translateSeq.current += 1;
    };
  }, [account, asking, hydrated, locale, localeReady, messages, plan?.canTranslate]);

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

  function saveAccount(next: Account) {
    localStorage.setItem(ACCOUNT_KEY, JSON.stringify(next));
    setAccount(next);
  }

  useEffect(() => {
    if (!hydrated || !account) return;
    const timer = window.setTimeout(() => {
      fetch("/api/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "session" }),
      })
        .then(async (response) => {
          const payload = (await response.json()) as { email?: string; name?: string };
          if (!response.ok || !payload.email || !payload.name) {
            localStorage.removeItem(ACCOUNT_KEY);
            setAccount(null);
            return null;
          }
          if (payload.email !== account.email || payload.name !== account.name) {
            saveAccount({ email: payload.email, name: payload.name });
          }
          return fetch("/api/plan", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({}),
          });
        })
        .then(async (response) => {
          if (!response) return;
          const payload = (await response.json()) as PlanStatus & { error?: string };
          if (response.ok && payload.email) setPlan(payload);
        })
        .catch(() => undefined);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [account, hydrated]);

  function switchAccount() {
    fetch("/api/account", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    }).catch(() => undefined);
    localStorage.removeItem(ACCOUNT_KEY);
    localStorage.removeItem(PROFILE_KEY);
    localStorage.removeItem(CHAT_KEY);
    localStorage.removeItem(CHAT_LANG_KEY);
    localStorage.removeItem(CHAT_EXTRA_KEY);
    setExtraTokens(0);
    setAccount(null);
    setProfile(null);
    setMessages([]);
    setEditing(true);
    setTab("life");
  }

  function saveProfile(input: BirthInput) {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(input));
    localStorage.removeItem(CHAT_KEY);
    localStorage.removeItem(CHAT_LANG_KEY);
    localStorage.removeItem(CHAT_EXTRA_KEY);
    setExtraTokens(0);
    setProfile(input);
    setMessages([]);
    setEditing(false);
    setTab("life");
    setKundliNote("");
    fetch("/api/kundli", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "save", id: kundliId || undefined, birth: input }),
    })
      .then(async (response) => {
        const payload = (await response.json()) as {
          kundli?: { id: string; birth: BirthInput };
          kundlis?: { id: string; birth: BirthInput }[];
          error?: string;
        };
        if (!response.ok || !payload.kundli) {
          setKundliNote(payload.error || tx("kundliSaveFailed"));
          return;
        }
        setKundliId(payload.kundli.id);
        if (payload.kundlis) setKundlis(payload.kundlis);
      })
      .catch(() => setKundliNote(tx("kundliSaveFailed")));
  }

  useEffect(() => {
    if (!hydrated || !account) return;
    const timer = window.setTimeout(() => {
      fetch("/api/kundli", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "list" }),
      })
        .then(async (response) => {
          const payload = (await response.json()) as {
            kundlis?: { id: string; birth: BirthInput }[];
            reminder?: boolean;
          };
          if (!response.ok || !payload.kundlis) return;
          setReminder(Boolean(payload.reminder));
          if (payload.kundlis.length > 0) {
            setKundlis(payload.kundlis);
            const current = payload.kundlis[0];
            setKundliId(current.id);
            setProfile(current.birth);
            localStorage.setItem(PROFILE_KEY, JSON.stringify(current.birth));
            setEditing(false);
            return;
          }
          const local = loadProfile();
          if (!local) return;
          const saved = await fetch("/api/kundli", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "save", birth: local }),
          });
          const body = (await saved.json()) as { kundli?: { id: string }; kundlis?: { id: string; birth: BirthInput }[] };
          if (saved.ok && body.kundli) {
            setKundliId(body.kundli.id);
            setKundlis(body.kundlis ?? []);
          }
        })
        .catch(() => undefined);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [account, hydrated]);

  async function ask(question: string) {
    if (!chart || !profile || asking || translating) return;
    if (plan && !plan.canAsk) return;
    const trimmed = question.trim();
    if (!trimmed) return;
    const pending: ChatMessage[] = [...messages, { id: crypto.randomUUID(), role: "user", text: trimmed }];
    setMessages(pending);
    setDraft("");
    setTab("chat");
    setAsking(true);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: trimmed,
          birth: profile,
          locale,
          email: account?.email,
          history: messages.map((message) => ({ role: message.role, text: message.text })),
        }),
      });
      const payload = (await response.json()) as {
        text?: string;
        facts?: string[];
        error?: string;
        usage?: ChatMessage["usage"];
        source?: ChatMessage["source"];
        plan?: PlanStatus;
      };
      if (payload.plan) setPlan(payload.plan);
      if (payload.plan?.reason === "limit") {
        setMessages(messages);
        localStorage.setItem(CHAT_KEY, JSON.stringify(messages));
        return;
      }
      const text = response.ok && payload.text ? payload.text : payload.error || tx("chatAskFailed");
      const next: ChatMessage[] = [
        ...pending,
        {
          id: crypto.randomUUID(),
          role: "guide",
          text,
          usage: payload.usage,
          source: payload.source,
          facts: payload.facts,
        },
      ];
      setMessages(next);
      localStorage.setItem(CHAT_KEY, JSON.stringify(next));
      localStorage.setItem(CHAT_LANG_KEY, locale);
    } catch {
      const next: ChatMessage[] = [
        ...pending,
        { id: crypto.randomUUID(), role: "guide", text: tx("chatAskFailed") },
      ];
      setMessages(next);
      localStorage.setItem(CHAT_KEY, JSON.stringify(next));
    } finally {
      setAsking(false);
    }
  }

  if (!ready || !hydrated) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-lg items-center justify-center px-4 md:max-w-3xl">
        <p className="text-sm text-[#d9cbb8]">{tx("opening")}</p>
      </main>
    );
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col text-[#f7f1e8] md:max-w-3xl">
      <header className="border-b border-[#e4c48a]/15 px-4 pb-4 pt-[max(1.1rem,env(safe-area-inset-top))]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.svg" alt="" className="mt-1 h-12 w-12 shrink-0 rounded-xl ring-1 ring-[#e4c48a]/40" />
            <div className="min-w-0">
            <p className="text-[11px] tracking-[0.22em] text-[#d4b483] uppercase">{locale === "en" ? "Vedic kundli" : tx("chart")}</p>
            <h1 className="mt-1 font-heading text-4xl leading-none">{APP_NAME}</h1>
            <p className="mt-2 text-sm text-[#d9cbb8]">
              {account && chart && !editing
                ? `${chart.input.name} · ${rashiName(locale, chart.moonSign)} · ${nakshatraName(locale, chart.moonNakshatra)}`
                : account
                  ? tx("signedInAs", { email: account.email })
                  : tx("tagline")}
            </p>
            </div>
          </div>
          <div className="flex flex-row flex-wrap items-center justify-end gap-2 sm:flex-col sm:items-end">
            <LanguagePicker />
            {account && profile && !editing ? (
              <Button
                type="button"
                variant="outline"
                className="h-10 border-[#d4b483]/40 bg-[#1a1424] text-[#f7f1e8]"
                onClick={() => setEditing(true)}
              >
                {tx("editBirth")}
              </Button>
            ) : null}
            {account ? (
              <Button
                type="button"
                variant="ghost"
                className="h-10 text-[#d9cbb8] hover:bg-[#2a2136] hover:text-[#f7f1e8]"
                onClick={switchAccount}
              >
                {tx("switchAccount")}
              </Button>
            ) : null}
          </div>
        </div>
      </header>

      {account && chart && !editing ? (
        <nav className="naksha-tabs" aria-label="Sections">
          <div className="naksha-tabs-inner">
            {(
              [
                ["life", tx("home"), Home],
                ["chart", tx("chart"), ScrollText],
                ["muhurta", tx("muhurta"), CalendarDays],
                ["epuja", tx("epuja"), Flame],
                ["visit", tx("visit"), Users],
                ["chat", tx("ask"), MessageCircle],
                ["dasha", tx("periods"), Clock3],
                ["remedies", tx("remedies"), Sparkles],
              ] as const
            ).map(([id, label, Icon]) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-current={active ? "page" : undefined}
                  onClick={() => setTab(id)}
                  className={active ? "naksha-tab is-active" : "naksha-tab"}
                >
                  <Icon aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      ) : null}

      <main className="flex-1 px-4 py-4 pb-56 md:pb-8">
        {!account ? (
          <section className="naksha-card rounded-3xl p-4">
            <h2 className="font-heading text-2xl">{tx("signUp")}</h2>
            <p className="mt-1 mb-4 text-base leading-6 text-[#d9cbb8]">{tx("signupLead")}</p>
            <SignupForm onReady={saveAccount} />
          </section>
        ) : null}

        {account && (editing || !profile) ? <JourneyIntro /> : null}

        {account && (editing || !profile) ? (
          <section className="naksha-card rounded-3xl p-4">
            <h2 className="font-heading text-2xl">{tx("birthDetails")}</h2>
            <p className="mt-1 mb-4 text-base leading-6 text-[#d9cbb8]">{tx("birthLead")}</p>
            <BirthForm initial={profile} suggestedName={account.name} onSubmit={saveProfile} />
            {profile ? (
              <Button
                type="button"
                variant="ghost"
                className="mt-2 w-full text-[#f7f1e8] hover:bg-[#2a2136] hover:text-[#f7f1e8]"
                onClick={() => setEditing(false)}
              >
                {tx("cancel")}
              </Button>
            ) : null}
          </section>
        ) : null}

        {chartError ? (
          <p className="mt-4 rounded-xl border border-[#d4b483]/30 bg-[#1a1424] p-3 text-sm text-[#f0b4a8]">
            {chartError}
          </p>
        ) : null}

        {account && chart && !editing && tab !== "match" ? (
          <div className="no-print mb-4 space-y-2">
            <p className="text-xs text-[#cbbba8]">{tx("kundliPrivacy")}</p>
            <div className="flex flex-wrap gap-2">
              {kundlis.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`rounded-full px-3 py-1 text-sm ${item.id === kundliId ? "bg-[#d4b483] text-[#1a1424]" : "naksha-card"}`}
                  onClick={() => {
                    setKundliId(item.id);
                    setProfile(item.birth);
                    localStorage.setItem(PROFILE_KEY, JSON.stringify(item.birth));
                    setMessages([]);
                    setTab("life");
                  }}
                >
                  {item.birth.name}
                </button>
              ))}
              <Button
                type="button"
                variant="outline"
                className="h-8 border-[#d4b483]/40 bg-transparent text-[#f7f1e8]"
                onClick={() => {
                  const limit = plan?.paid ? 3 : 1;
                  if (kundlis.length >= limit) {
                    setKundliNote(plan?.paid ? tx("kundliLimitPaid") : tx("kundliLimitFree"));
                    return;
                  }
                  setKundliId("");
                  setEditing(true);
                }}
              >
                {tx("addKundli")}
              </Button>
            </div>
            {kundliNote ? <p className="text-sm text-[#f0b4a8]">{kundliNote}</p> : null}
            {receipt ? <p className="text-sm text-[#d9cbb8]">{receipt}</p> : null}
          </div>
        ) : null}

        {account && chart && !editing ? (
          <ChartBody
            chart={chart}
            tab={tab}
            setTab={setTab}
            receipt={receipt}
            reminder={reminder}
            onReminder={(on) => {
              fetch("/api/kundli", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "reminder", reminder: on }),
              })
                .then(async (response) => {
                  const payload = (await response.json()) as { reminder?: boolean };
                  if (response.ok) setReminder(Boolean(payload.reminder));
                })
                .catch(() => undefined);
            }}
            messages={messages}
            chatEnd={chatEnd}
            draft={draft}
            setDraft={setDraft}
            ask={ask}
            asking={asking || translating}
            extraTokens={extraTokens}
            translating={translating}
            plan={plan}
            paying={paying}
            onPay={() => {
              if (!account || paying) return;
              setPaying(true);
              payForWeek(account, tx("planPayFailed"), tx("planPayUnavailable"))
                .then((next) => {
                  if (!next) return;
                  setPlan(next.plan);
                  if (next.receipt) {
                    setReceipt(
                      tx("receiptLine", {
                        amount: next.receipt.amountInr,
                        paymentId: next.receipt.paymentId,
                        date: next.receipt.expiresAt ? formatPeriodDate(new Date(next.receipt.expiresAt), locale) : "",
                      }),
                    );
                  }
                })
                .finally(() => setPaying(false));
            }}
            onPlan={setPlan}
          />
        ) : null}

        {account && !profile && !editing ? (
          <p className="text-sm text-[#d9cbb8]">{tx("enterBirth")}</p>
        ) : null}
      </main>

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
  asking,
  extraTokens,
  translating,
  plan,
  paying,
  onPay,
  onPlan,
  receipt,
  reminder,
  onReminder,
}: {
  chart: Chart;
  tab: Tab;
  setTab: (tab: Tab) => void;
  messages: ChatMessage[];
  chatEnd: React.RefObject<HTMLDivElement | null>;
  draft: string;
  setDraft: (value: string) => void;
  ask: (question: string) => void;
  asking: boolean;
  extraTokens: number;
  translating: boolean;
  plan: PlanStatus | null;
  paying: boolean;
  onPay: () => void;
  onPlan: (plan: PlanStatus) => void;
  receipt: string;
  reminder: boolean;
  onReminder: (on: boolean) => void;
}) {
  const { locale, tx } = useLocale();
  const reading = buildReading(chart, new Date(), locale);
  const transits = currentTransits(chart, new Date(), locale);
  const [topic, setTopic] = useState("marriage");
  const [mailingId, setMailingId] = useState("");
  const [mailNote, setMailNote] = useState<"" | "mailSent" | "mailUnavailable" | "mailFailed">("");
  const [qrImage, setQrImage] = useState("");
  const [qrId, setQrId] = useState("");
  const [qrNote, setQrNote] = useState("");
  const [utr, setUtr] = useState("");
  const [ownerCode, setOwnerCode] = useState("");
  const [ownerNote, setOwnerNote] = useState("");
  const [checkingPay, setCheckingPay] = useState(false);

  useEffect(() => {
    if (!qrId || plan?.paid) return;
    const timer = window.setInterval(() => {
      fetch("/api/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "qr-status", qrId }),
      })
        .then(async (response) => {
          const body = (await response.json()) as PlanStatus & { paid?: boolean; error?: string };
          if (body.email && body.paid) {
            onPlan(body);
            setQrId("");
            setQrImage("");
            setQrNote("");
          } else if (body.error && response.status === 400) {
            setQrNote(body.error);
          }
        })
        .catch(() => undefined);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [qrId, plan?.paid, onPlan]);

  async function startQr() {
    setCheckingPay(true);
    setQrNote("");
    try {
      const response = await fetch("/api/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "qr" }),
      });
      const body = (await response.json()) as { qrId?: string; imageUrl?: string; error?: string };
      if (!response.ok || !body.qrId || !body.imageUrl) {
        setQrNote(body.error || tx("planQrFailed"));
        return;
      }
      setQrId(body.qrId);
      setQrImage(body.imageUrl);
    } catch {
      setQrNote(tx("planQrFailed"));
    } finally {
      setCheckingPay(false);
    }
  }

  async function claimUtr() {
    setCheckingPay(true);
    setQrNote("");
    try {
      const response = await fetch("/api/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "claim", reference: utr }),
      });
      const body = (await response.json()) as PlanStatus & { error?: string };
      if (!response.ok || !body.email) {
        setQrNote(body.error || tx("planPayFailed"));
        return;
      }
      onPlan(body);
      setUtr("");
    } catch {
      setQrNote(tx("planPayFailed"));
    } finally {
      setCheckingPay(false);
    }
  }

  async function ownerAction(action: "send" | "verify") {
    setCheckingPay(true);
    setOwnerNote("");
    try {
      const response = await fetch("/api/owner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(action === "verify" ? { action, code: ownerCode } : { action }),
      });
      const body = (await response.json()) as PlanStatus & { sent?: boolean; error?: string };
      if (action === "send") {
        setOwnerNote(response.ok ? tx("planOwnerSent") : body.error || tx("planOwnerFailed"));
        return;
      }
      if (!response.ok || !body.email) {
        setOwnerNote(body.error || tx("planOwnerFailed"));
        return;
      }
      onPlan(body);
      setOwnerCode("");
    } catch {
      setOwnerNote(tx("planOwnerFailed"));
    } finally {
      setCheckingPay(false);
    }
  }

  async function emailReading(messageId: string, question: string, answer: string) {
    if (mailingId) return;
    setMailingId(messageId);
    setMailNote("");
    try {
      const response = await fetch("/api/mail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, answer }),
      });
      const payload = (await response.json()) as { error?: string };
      setMailNote(response.ok ? "mailSent" : payload.error === "Email is not connected yet." ? "mailUnavailable" : "mailFailed");
    } catch {
      setMailNote("mailFailed");
    } finally {
      setMailingId("");
    }
  }

  if (tab === "match") {
    return <MatchPanel chart={chart} paid={Boolean(plan?.paid)} onBack={() => setTab("life")} />;
  }

  if (tab === "muhurta") {
    return <MuhurtaPanel chart={chart} paid={Boolean(plan?.paid)} />;
  }

  if (tab === "epuja") {
    return <EpujaPanel />;
  }

  if (tab === "visit") {
    return <VisitPanel />;
  }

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
    const areas = lifeAreas(chart, locale);
    const selected = areas.find((area) => area.id === topic) ?? areas[0];
    const icons = {
      marriage: Heart,
      career: Briefcase,
      wealth: Wallet,
      family: Users,
      children: Baby,
      health: Activity,
      timing: Clock3,
    } as const;
    return (
      <section className="space-y-4">
        <TodayCard chart={chart} />
        {plan?.owner ? <OwnerBookings /> : null}
        <InsightPanels chart={chart} paid={Boolean(plan?.paid)} />
        {plan?.paid && plan.expiresAt ? (
          <p className="text-sm text-[#d9cbb8]">{tx("planActive", { date: formatPeriodDate(new Date(plan.expiresAt), locale) })}</p>
        ) : null}
        {plan?.paid && !plan.owner ? <PlanSpend plan={plan} /> : null}
        <PlanTerms />
        {receipt ? <p className="text-sm text-[#d9cbb8]">{receipt}</p> : null}
        {plan?.paid ? (
          <label className="flex items-start gap-2 text-sm text-[#d9cbb8]">
            <input type="checkbox" className="mt-1" checked={reminder} onChange={(event) => onReminder(event.target.checked)} />
            {tx("reminderOptIn")}
          </label>
        ) : null}
        <p className="text-sm text-[#d9cbb8]">
          {tx("nextDasha", {
            date: formatPeriodDate(chart.currentDasha.antar?.end ?? chart.currentDasha.maha.end, locale),
          })}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="outline" className="h-11 border-[#d4b483]/40 bg-transparent text-[#f7f1e8]" onClick={() => setTab("match")}>
            {tx("matchOpen")}
          </Button>
          <Button type="button" variant="outline" className="h-11 border-[#d4b483]/40 bg-transparent text-[#f7f1e8]" onClick={() => window.print()}>
            {tx("printReading")}
          </Button>
        </div>
        <div className="naksha-card rounded-3xl p-4">
          <p className="text-[11px] tracking-[0.18em] text-[#d4b483] uppercase">{tx("todayChart")}</p>
          <h2 className="mt-1 font-heading text-3xl">{tx("hello", { name: chart.input.name })}</h2>
          <p className="mt-2 text-sm leading-6 text-[#d9cbb8]">
            {tx("dashaUntil", {
              lord: grahaName(locale, chart.currentDasha.maha.lord),
              date: formatPeriodDate(chart.currentDasha.maha.end, locale),
            })}
            {chart.currentDasha.antar
              ? ` ${tx("antarUntil", {
                  lord: grahaName(locale, chart.currentDasha.antar.lord),
                  date: formatPeriodDate(chart.currentDasha.antar.end, locale),
                })}`
              : ""}
          </p>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <Stat label={tx("rashi")} value={rashiName(locale, chart.moonSign)} detail={tx("chandra")} />
            <Stat label={tx("nakshatra")} value={nakshatraName(locale, chart.moonNakshatra)} detail={tx("pada", { n: chart.moonPada })} />
            <Stat label={tx("lagna")} value={rashiName(locale, chart.lagnaSign)} detail={chart.lagnaDegree} />
          </div>
        </div>

        <div>
          <p className="mb-2 text-sm text-[#d9cbb8]">{tx("chooseArea")}</p>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
            {areas.map((area) => {
              const Icon = icons[area.id as keyof typeof icons] ?? Sparkles;
              const active = selected.id === area.id;
              return (
                <button
                  key={area.id}
                  type="button"
                  onClick={() => setTopic(area.id)}
                  className={`rounded-2xl p-3 text-left ${
                    active
                      ? "bg-[#d4b483] text-[#1a1424]"
                      : "naksha-card text-[#f7f1e8]"
                  }`}
                >
                  <Icon className="size-4" />
                  <span className="mt-2 block font-heading text-lg leading-tight">{area.title}</span>
                  <span className={`mt-1 block text-xs leading-4 ${active ? "text-[#3a2f24]" : "text-[#d9cbb8]"}`}>
                    {area.summary}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <article className="naksha-card rounded-3xl p-4">
          <p className="text-[11px] tracking-[0.16em] text-[#d4b483] uppercase">{selected.summary}</p>
          <h3 className="mt-1 font-heading text-2xl">{selected.title}</h3>
          <p className="mt-2 text-sm leading-6 text-[#d9cbb8]">{selected.lead}</p>
          {selected.id === "marriage" && !plan?.paid ? (
            <p className="mt-3 text-sm leading-6 text-[#d9cbb8]">{tx("subscribersOnlyNote")}</p>
          ) : (
            <div className="mt-3 space-y-3 text-base leading-7">
              {selected.points.map((point, index) => (
                <p key={`${selected.id}-${index}`}>{point}</p>
              ))}
            </div>
          )}
          <Button
            type="button"
            variant="outline"
            className="mt-4 h-11 w-full border-[#d4b483]/40 bg-transparent text-[#f7f1e8]"
            onClick={() => setTab("dasha")}
          >
            {plan?.paid ? tx("reportOpen") : tx("reportLocked")}
          </Button>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button
              type="button"
              className="h-11 bg-[#d4b483] text-[#1a1424] hover:bg-[#e4c89a]"
              onClick={() => ask(phrase(locale, "askAbout", { topic: selected.title }))}
            >
              {tx("askAboutThis")}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-11 border-[#d4b483]/40 bg-transparent text-[#f7f1e8]"
              onClick={() => setTab("remedies")}
            >
              {tx("seeRemedies")}
            </Button>
          </div>
        </article>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className="naksha-card rounded-2xl px-3 py-3 text-left text-sm"
            onClick={() => setTab("muhurta")}
          >
            <span className="block text-[#d4b483]">{tx("panchanga")}</span>
            {tx("muhurtaFor")}
          </button>
          <button
            type="button"
            className="naksha-card rounded-2xl px-3 py-3 text-left text-sm"
            onClick={() => setTab("epuja")}
          >
            <span className="block text-[#d4b483]">{tx("epuja")}</span>
            {tx("epujaHome")}
          </button>
          <button
            type="button"
            className="naksha-card col-span-2 rounded-2xl px-3 py-3 text-left text-sm"
            onClick={() => setTab("visit")}
          >
            <span className="block text-[#d4b483]">{tx("visit")}</span>
            {tx("visitHome")}
          </button>
          <button
            type="button"
            className="naksha-card col-span-2 rounded-2xl px-3 py-3 text-left text-sm"
            onClick={() => setTab("flow")}
          >
            <span className="block text-[#d4b483]">{tx("howItWasMade")}</span>
            {tx("stepFlow")}
          </button>
        </div>
        <FeedbackPanel />
        <p className="text-xs leading-5 text-[#cbbba8]">
          {tx("disclaimer")}
        </p>
      </section>
    );
  }

  if (tab === "chat") {
    return (
      <section className="flex min-h-[70dvh] flex-col">
        <div className="naksha-card rounded-2xl px-3 py-2">
          <p className="text-sm text-[#d9cbb8]">{localizedSummary(chart, locale)}</p>
          <p className="mt-1 text-xs text-[#cbbba8]">
            {tx("chatSessionTokens", {
              total: extraTokens + messages.reduce((sum, message) => sum + (message.usage?.total ?? 0), 0),
            })}
          </p>
          {plan ? (
            <div className="mt-2 space-y-2">
              <p className="text-xs leading-5 text-[#d9cbb8]">
                {plan.owner
                  ? tx("planOwner")
                  : plan.ownerPending
                    ? tx("planOwnerPending")
                    : plan.paid && plan.expiresAt
                      ? tx("planActive", { date: formatPeriodDate(new Date(plan.expiresAt), locale) })
                      : plan.freeLeft > 0
                        ? tx("planFreeLeft")
                        : plan.reason === "limit"
                          ? tx("planLimit")
                          : tx("planFreeUsed")}
              </p>
              {plan.paid && !plan.owner ? <PlanSpend plan={plan} /> : null}
              {plan.ownerPending ? (
                <div className="space-y-2">
                  <Button
                    type="button"
                    className="h-10 bg-[#d4b483] text-[#1a1424] hover:bg-[#e4c89a]"
                    disabled={checkingPay}
                    onClick={() => ownerAction("send")}
                  >
                    {tx("planOwnerSend")}
                  </Button>
                  <Input
                    value={ownerCode}
                    onChange={(event) => setOwnerCode(event.target.value)}
                    inputMode="numeric"
                    placeholder={tx("planOwnerCode")}
                    className="h-10 border-[#d4b483]/30 bg-[#1a1424] text-[#f4efe6]"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 border-[#d4b483]/40 bg-transparent text-[#f4efe6]"
                    disabled={checkingPay}
                    onClick={() => ownerAction("verify")}
                  >
                    {tx("planOwnerVerify")}
                  </Button>
                  {ownerNote ? <p className="text-xs text-[#d9cbb8]">{ownerNote}</p> : null}
                </div>
              ) : null}
              {!plan.owner && (!plan.paid || plan.reason === "limit") ? (
                <div className="space-y-2">
                  <Button
                    type="button"
                    className="h-10 bg-[#d4b483] text-[#1a1424] hover:bg-[#e4c89a]"
                    disabled={paying}
                    onClick={onPay}
                  >
                    {paying ? tx("planPaying") : tx("planPay")}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 border-[#d4b483]/40 bg-transparent text-[#f4efe6]"
                    disabled={checkingPay}
                    onClick={startQr}
                  >
                    {tx("planQr")}
                  </Button>
                  {qrImage ? (
                    <div className="space-y-2">
                      <p className="text-xs leading-5 text-[#d9cbb8]">{tx("planQrWait")}</p>
                      {/* Razorpay hosts this QR image. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={qrImage} alt={tx("planQr")} className="mx-auto h-48 w-48 rounded-xl bg-white p-2" />
                    </div>
                  ) : null}
                  <p className="text-xs leading-5 text-[#cbbba8]">{tx("planUtrHint")}</p>
                  <Input
                    value={utr}
                    onChange={(event) => setUtr(event.target.value)}
                    placeholder={tx("planUtr")}
                    className="h-10 border-[#d4b483]/30 bg-[#1a1424] text-[#f4efe6]"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 border-[#d4b483]/40 bg-transparent text-[#f4efe6]"
                    disabled={checkingPay || !utr.trim()}
                    onClick={claimUtr}
                  >
                    {tx("planUtrCheck")}
                  </Button>
                  {qrNote ? <p className="text-xs text-[#f0b4a8]">{qrNote}</p> : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
        <div className="mt-3 flex-1 space-y-3">
          {messages.length === 0 ? (
            <div className="naksha-card rounded-2xl p-4 text-sm leading-6 text-[#d9cbb8]">
              {tx("chatEmpty")}
            </div>
          ) : null}
          {messages.map((message, index) => (
            <article
              key={message.id}
              className={`whitespace-pre-wrap rounded-2xl px-3 py-2.5 text-sm leading-6 ${
                message.role === "user"
                  ? "ml-8 bg-[#d4b483] text-[#1a1424]"
                  : "naksha-card mr-4"
              }`}
            >
              {message.text}
              {message.role === "guide" && message.facts?.length ? (
                <div className="mt-2 space-y-1 text-xs leading-5 text-[#d9cbb8]">
                  <p className="text-[#d4b483]">{tx("chartFacts")}</p>
                  {message.facts.map((fact) => (
                    <p key={fact}>{fact}</p>
                  ))}
                </div>
              ) : null}
              {message.role === "guide" ? (
                <button
                  type="button"
                  className="mt-2 rounded-full border border-[#d4b483]/40 px-3 py-1 text-xs text-[#d4b483]"
                  disabled={Boolean(mailingId)}
                  onClick={() => {
                    const previous = messages[index - 1];
                    emailReading(message.id, previous?.role === "user" ? previous.text : message.text, message.text);
                  }}
                >
                  {mailingId === message.id ? tx("mailSending") : tx("mailReading")}
                </button>
              ) : null}
              {message.role === "guide" && message.usage ? (
                <p className="mt-2 text-xs text-[#cbbba8]">
                  {tx("chatTokens", {
                    total: message.usage.total,
                    input: message.usage.input,
                    output: message.usage.output,
                  })}
                  {message.usage.reasoning > 0
                    ? ` · ${tx("chatReasoningTokens", { reasoning: message.usage.reasoning })}`
                    : ""}
                  {message.source === "chart" ? ` · ${tx("chatFallbackNote")}` : ""}
                </p>
              ) : null}
            </article>
          ))}
          {mailNote ? <p className="text-xs text-[#d9cbb8]">{tx(mailNote)}</p> : null}
          {asking ? (
            <p className="naksha-card mr-4 rounded-2xl px-3 py-2.5 text-sm text-[#d9cbb8]">
              {tx(translating ? "chatTranslating" : "chatThinking")}
            </p>
          ) : null}
          <div ref={chatEnd} />
        </div>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {chatSuggestions(locale).map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              className="shrink-0 rounded-full border border-[#d4b483]/35 bg-[#1a1424] px-3 py-2 text-sm"
              disabled={asking || Boolean(plan && !plan.canAsk)}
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
            placeholder={tx("chatPlaceholder")}
            className="naksha-input min-h-12"
            rows={2}
          />
          <Button
            type="submit"
            disabled={asking || Boolean(plan && !plan.canAsk)}
            className="h-12 bg-[#d4b483] px-4 text-[#1a1424] hover:bg-[#e4c89a]"
          >
            {tx("ask")}
          </Button>
        </form>
      </section>
    );
  }

  if (tab === "dasha") {
    const report = plan?.paid ? buildYearReport(chart, new Date(), locale) : null;
    return (
      <section className="space-y-3">
        <h2 className="font-heading text-2xl">{tx("dashaTitle")}</h2>
        <p className="text-sm leading-6 text-[#d9cbb8]">{reading.dasha}</p>
        {plan?.paid ? (
          <Button type="button" variant="outline" className="no-print h-11 border-[#d4b483]/40 bg-transparent text-[#f7f1e8]" onClick={() => window.print()}>
            {tx("printReading")}
          </Button>
        ) : null}
        {report ? (
          <div className="space-y-3">
            <div className="naksha-card rounded-3xl p-4">
              <h3 className="font-heading text-2xl">{tx("reportTitle")}</h3>
              <p className="mt-2 text-sm leading-6 text-[#d9cbb8]">{report.intro}</p>
              <p className="mt-2 text-xs leading-5 text-[#cbbba8]">{tx("reportLead")}</p>
            </div>
            {report.years.map((year) => (
              <article key={year.year} className="naksha-card rounded-3xl p-4">
                <h3 className="font-heading text-2xl">{year.title}</h3>
                <p className="mt-3 text-[11px] tracking-[0.16em] text-[#d4b483] uppercase">{tx("reportPeriods")}</p>
                <ul className="mt-2 space-y-1 text-sm leading-6 text-[#d9cbb8]">
                  {year.periods.map((period) => (
                    <li key={period}>{period}</li>
                  ))}
                </ul>
                <p className="mt-3 text-[11px] tracking-[0.16em] text-[#d4b483] uppercase">{tx("reportGochar")}</p>
                <div className="mt-2 space-y-2 text-sm leading-6">
                  {year.gochar.map((line) => (
                    <p key={line}>{line}</p>
                  ))}
                </div>
                <div className="mt-3 space-y-2 text-sm leading-6">
                  <p>{year.work}</p>
                  <p>{year.money}</p>
                  <p>{year.marriage}</p>
                  <p>{year.health}</p>
                </div>
              </article>
            ))}
            <p className="text-xs leading-5 text-[#cbbba8]">{report.note}</p>
          </div>
        ) : (
          <div className="naksha-card rounded-3xl p-4">
            <h3 className="font-heading text-xl">{tx("reportTitle")}</h3>
            <p className="mt-2 text-sm leading-6 text-[#d9cbb8]">{tx("reportLocked")}</p>
            <Button
              type="button"
              className="mt-3 h-11 bg-[#d4b483] text-[#1a1424] hover:bg-[#e4c89a]"
              disabled={paying}
              onClick={onPay}
            >
              {paying ? tx("planPaying") : tx("planPay")}
            </Button>
          </div>
        )}
        <ul className="space-y-2">
          {chart.dashas
            .filter((period) => period.end > new Date(chart.utcIso))
            .slice(0, 9)
            .map((period) => {
              const active = period.lord === chart.currentDasha.maha.lord && period.start.getTime() === chart.currentDasha.maha.start.getTime();
              return (
                <li
                  key={`${period.lord}-${period.start.toISOString()}`}
                  className={`rounded-2xl px-3 py-3 ${active ? "border border-[#d4b483] bg-[#2a2136]" : "naksha-card"}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium">{tx("mahadasha", { lord: grahaName(locale, period.lord) })}</p>
                    {active ? <Badge className="bg-[#d4b483] text-[#1a1424]">{tx("current")}</Badge> : null}
                  </div>
                  <p className="text-sm text-[#d9cbb8]">
                    {formatPeriodDate(period.start, locale)} – {formatPeriodDate(period.end, locale)}
                  </p>
                  {active ? (
                    <ul className="mt-2 space-y-1 text-xs text-[#d9cbb8]">
                      {period.antardashas.map((antar) => {
                        const current =
                          chart.currentDasha.antar?.lord === antar.lord &&
                          chart.currentDasha.antar.start.getTime() === antar.start.getTime();
                        return (
                          <li key={`${antar.lord}-${antar.start.toISOString()}`} className={current ? "text-[#f7f1e8]" : undefined}>
                            {grahaName(locale, antar.lord)}: {formatPeriodDate(antar.start, locale)} – {formatPeriodDate(antar.end, locale)}
                            {current ? ` · ${tx("current")}` : ""}
                          </li>
                        );
                      })}
                    </ul>
                  ) : null}
                  {active && chart.currentDasha.antar ? (
                    <div className="mt-3">
                      <p className="text-xs text-[#d4b483]">{tx("pratyantarTitle")}</p>
                      <ul className="mt-1 space-y-1 text-xs text-[#d9cbb8]">
                        {pratyantars(chart.currentDasha.antar).map((part) => {
                          const current = currentPratyantar(chart.currentDasha.antar, new Date());
                          const on = current?.lord === part.lord && current.start.getTime() === part.start.getTime();
                          return (
                            <li key={`${part.lord}-${part.start.toISOString()}`} className={on ? "text-[#f7f1e8]" : undefined}>
                              {grahaName(locale, part.lord)}: {formatPeriodDate(part.start, locale)} – {formatPeriodDate(part.end, locale)}
                              {on ? ` · ${tx("current")}` : ""}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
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
        <h2 className="font-heading text-2xl">{tx("remediesTitle")}</h2>
        <ReadingList title={tx("supportive")} items={reading.good} />
        <ReadingList title={tx("cautions")} items={reading.caution} />
        <ReadingList title={tx("remediesLabel")} items={reading.remedies} />
        <p className="text-xs leading-5 text-[#cbbba8]">{tx("remediesDisclaimer")}</p>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-heading text-2xl">{chart.input.name}</h2>
        <p className="text-sm text-[#d9cbb8]">
          {chart.input.date} · {chart.input.timeUnknown ? tx("timeUnknownShort") : chart.input.time} ·{" "}
          {chart.input.placeName}
        </p>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Stat label={tx("lagna")} value={rashiName(locale, chart.lagnaSign)} detail={chart.lagnaDegree} />
        <Stat label={tx("rashi")} value={rashiName(locale, chart.moonSign)} detail={tx("chandra")} />
        <Stat label={tx("nakshatra")} value={nakshatraName(locale, chart.moonNakshatra)} detail={tx("pada", { n: chart.moonPada })} />
      </div>
      <div className="naksha-card flex justify-center rounded-3xl p-3">
        <KundliChart chart={chart} locale={locale} />
      </div>
      <div className="naksha-card rounded-3xl p-3">
        <p className="mb-2 text-center text-sm text-[#d4b483]">{tx("navamsaTitle")}</p>
        <div className="flex justify-center">
          <KundliChart chart={chart} locale={locale} navamsa />
        </div>
      </div>
      <div className="naksha-card rounded-3xl p-3">
        <p className="mb-1 text-center text-sm text-[#d4b483]">{tx("birthSkyTitle")}</p>
        <p className="mb-2 text-center text-xs leading-5 text-[#d9cbb8]">{tx("birthSkyLead")}</p>
        <div className="flex justify-center">
          <BirthSky chart={chart} locale={locale} />
        </div>
      </div>
      <p className="text-sm leading-6 text-[#f7f1e8]">{reading.overview}</p>
      <div className="naksha-card overflow-hidden rounded-2xl">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#2a2136] text-[#d4b483]">
            <tr>
              <th className="px-2 py-2 font-medium">{tx("graha")}</th>
              <th className="px-2 py-2 font-medium">{tx("rashi")}</th>
              <th className="px-2 py-2 font-medium">{tx("house")}</th>
              <th className="px-2 py-2 font-medium">{tx("nakshatra")}</th>
            </tr>
          </thead>
          <tbody>
            {chart.planets.map((planet) => (
              <tr key={planet.graha} className="border-t border-[#d4b483]/15">
                <td className="px-2 py-2">
                  {grahaName(locale, planet.graha)}
                  {planet.retrograde ? " ℞" : ""}
                </td>
                <td className="px-2 py-2">
                  {rashiName(locale, planet.sign)}
                  <span className="block text-[10px] text-[#d9cbb8]">{planet.degree}</span>
                </td>
                <td className="px-2 py-2">{planet.house}</td>
                <td className="px-2 py-2">
                  {nakshatraName(locale, planet.nakshatra)}
                  <span className="block text-[10px] text-[#d9cbb8]">{tx("pada", { n: planet.pada })}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="naksha-card rounded-2xl p-3 text-sm leading-6">
        <p className="font-medium text-[#d4b483]">{tx("birthPanchang")}</p>
        <p className="text-[#d9cbb8]">
          {varaLabel(locale, chart.panchang.vara)} · {pakshaLabel(locale, chart.panchang.paksha)} {tithiLabel(locale, chart.panchang.tithi)} · {yogaLabel(locale, chart.panchang.yoga)} ·{" "}
          {karanaLabel(locale, chart.panchang.karana)}
        </p>
      </div>
      <div className="space-y-2">
        <p className="font-medium">{tx("currentGochar")}</p>
        {transits.map((transit) => (
          <p key={transit.graha} className="naksha-card rounded-xl p-3 text-sm leading-6">
            {transit.text}
          </p>
        ))}
      </div>
      {localizedYogas(chart, locale).length ? (
        <div className="space-y-2">
          <p className="font-medium">{tx("yogasNoted")}</p>
          {localizedYogas(chart, locale).map((yoga) => (
            <p key={yoga.text} className="text-sm leading-6 text-[#d9cbb8]">
              {yoga.text}
            </p>
          ))}
        </div>
      ) : null}
      <ul className="space-y-1 text-xs leading-5 text-[#cbbba8]">
        {localizedNotes(chart, locale).map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
      <Button
        type="button"
        className="h-11 w-full bg-[#d4b483] text-[#1a1424] hover:bg-[#e4c89a]"
        onClick={() => setTab("life")}
      >
        {tx("readLife")}
      </Button>
    </section>
  );
}

type PayReceipt = { amountInr: number; paymentId: string; paidAt: string; expiresAt: string | null };

function TodayCard({ chart }: { chart: Chart }) {
  const { locale, tx } = useLocale();
  const now = new Date();
  const day = panchangaAt(now, {
    latitude: chart.input.latitude,
    longitude: chart.input.longitude,
    timeZone: chart.input.timeZone,
  });
  const saturn = currentTransits(chart, now, locale).find((item) => item.graha === "Saturn");
  return (
    <div className="naksha-card rounded-3xl p-4">
      <p className="text-[11px] tracking-[0.18em] text-[#d4b483] uppercase">{tx("todayTitle")}</p>
      <p className="mt-2 text-sm leading-6">
        {tx("todayLine", {
          vara: varaLabel(locale, day.vara),
          tithi: tithiLabel(locale, day.tithi),
          nakshatra: nakshatraName(locale, day.nakshatra),
          place: chart.input.placeName,
        })}
      </p>
      {saturn ? <p className="mt-2 text-sm leading-6 text-[#d9cbb8]">{saturn.text}</p> : null}
    </div>
  );
}

async function payForWeek(
  account: Account,
  failed: string,
  unavailable: string,
): Promise<{ plan: PlanStatus; receipt?: PayReceipt } | null> {
  const orderResponse = await fetch("/api/pay", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "order", email: account.email }),
  });
  const order = (await orderResponse.json()) as {
    orderId?: string;
    keyId?: string;
    amount?: number;
    error?: string;
  };
  if (!orderResponse.ok || !order.orderId || !order.keyId || !order.amount) {
    window.alert(orderResponse.status === 503 ? unavailable : order.error || failed);
    return null;
  }

  await loadRazorpay();
  const RazorpayCheckout = window.Razorpay;
  if (!RazorpayCheckout) {
    window.alert(failed);
    return null;
  }

  return new Promise((resolve) => {
    const checkout = new RazorpayCheckout({
      key: order.keyId,
      amount: order.amount,
      currency: "INR",
      name: APP_NAME,
      description: "Chat for 1 week",
      order_id: order.orderId,
      prefill: { email: account.email, name: account.name },
      handler: (response: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
        fetch("/api/pay", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "verify",
            email: account.email,
            orderId: response.razorpay_order_id,
            paymentId: response.razorpay_payment_id,
            signature: response.razorpay_signature,
          }),
        })
          .then(async (verifyResponse) => {
            const plan = (await verifyResponse.json()) as PlanStatus & { error?: string; receipt?: PayReceipt };
            if (!verifyResponse.ok || !plan.email) {
              window.alert(plan.error || failed);
              resolve(null);
              return;
            }
            resolve({ plan, receipt: plan.receipt });
          })
          .catch(() => {
            window.alert(failed);
            resolve(null);
          });
      },
      modal: {
        ondismiss: () => resolve(null),
      },
    });
    checkout.open();
  });
}

function loadRazorpay(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Could not load payment."));
    document.body.appendChild(script);
  });
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function Stat({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="rounded-xl border border-[#d4b483]/25 bg-[#120e18]/50 px-2 py-2">
      <p className="text-[10px] tracking-wide text-[#d4b483] uppercase">{label}</p>
      <p className="font-heading text-lg leading-tight">{value}</p>
      <p className="text-[11px] text-[#d9cbb8]">{detail}</p>
    </div>
  );
}

function PlanSpend({ plan }: { plan: PlanStatus }) {
  const { tx } = useLocale();
  const spendPercent = plan.costLimitInr > 0 ? Math.min(100, Math.round((plan.costInr / plan.costLimitInr) * 100)) : 0;
  const tokenPercent = plan.tokenLimit > 0 ? Math.min(100, Math.round((plan.tokensUsed / plan.tokenLimit) * 100)) : 0;
  const percent = Math.max(spendPercent, tokenPercent);
  return (
    <div className="space-y-1 text-sm text-[#d9cbb8]">
      <p>
        {tx("planSpend", { cost: plan.costInr, limit: plan.costLimitInr })}
      </p>
      {plan.reason === "limit" ? null : (
        <p>
          {tx(plan.questionsLeft === 1 ? "planUsageOne" : "planUsage", {
            used: plan.tokensUsed,
            limit: plan.tokenLimit,
            left: plan.tokensLeft,
            questions: plan.questionsLeft,
          })}
        </p>
      )}
      {percent >= 100 || plan.reason === "limit" ? <p>{tx("planSpendDone")}</p> : null}
      {percent >= 80 && percent < 100 && plan.reason !== "limit" ? (
        <p>
          {tx(plan.questionsLeft === 1 ? "planSpendWarnOne" : "planSpendWarn", {
            percent,
            questions: plan.questionsLeft,
          })}
        </p>
      ) : null}
    </div>
  );
}

function PlanTerms() {
  const { tx } = useLocale();
  return (
    <section className="naksha-card rounded-2xl p-4">
      <h2 className="font-heading text-xl">{tx("planTermsTitle")}</h2>
      <p className="mt-2 text-sm leading-6 text-[#d9cbb8]">{tx("planTerms")}</p>
    </section>
  );
}

function ReadingList({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="naksha-card rounded-2xl p-3">
      <p className="font-medium text-[#d4b483]">{title}</p>
      <ul className="mt-2 space-y-2 text-sm leading-6 text-[#d9cbb8]">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
