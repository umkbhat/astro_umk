import { LOCALES, LOCALE_META, type Locale } from "@/lib/i18n/locale";
import { askGrok, grokConfigured, type ChatTurn, type TokenUsage } from "@/lib/llm";
import { buildChart, type BirthInput } from "@/lib/jyotish/chart";
import { chartBrief } from "@/lib/jyotish/chart-brief";
import { answerQuestion } from "@/lib/jyotish/chat";

const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = 20;
const hits = new Map<string, number[]>();

function refuseCrossSite(request: Request): Response | null {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") {
    return Response.json({ error: "This request was blocked." }, { status: 403 });
  }
  return null;
}

function limited(request: Request): boolean {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((time) => now - time < WINDOW_MS);
  if (recent.length >= MAX_REQUESTS) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  return false;
}

function validBirth(value: unknown): value is BirthInput {
  if (!value || typeof value !== "object") return false;
  const birth = value as BirthInput;
  return (
    typeof birth.name === "string" &&
    birth.name.trim().length > 0 &&
    birth.name.length <= 80 &&
    /^\d{4}-\d{2}-\d{2}$/.test(birth.date) &&
    /^\d{2}:\d{2}$/.test(birth.time) &&
    typeof birth.timeUnknown === "boolean" &&
    typeof birth.placeName === "string" &&
    birth.placeName.length > 0 &&
    birth.placeName.length <= 120 &&
    Number.isFinite(birth.latitude) &&
    birth.latitude >= -90 &&
    birth.latitude <= 90 &&
    Number.isFinite(birth.longitude) &&
    birth.longitude >= -180 &&
    birth.longitude <= 180 &&
    typeof birth.timeZone === "string" &&
    birth.timeZone.length > 0 &&
    birth.timeZone.length <= 64
  );
}

function readHistory(value: unknown): ChatTurn[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is ChatTurn => {
      if (!item || typeof item !== "object") return false;
      const turn = item as ChatTurn;
      return (turn.role === "user" || turn.role === "guide") && typeof turn.text === "string";
    })
    .slice(-6)
    .map((turn) => ({ role: turn.role, text: turn.text.slice(0, 700) }));
}

const emptyUsage: TokenUsage = { input: 0, output: 0, reasoning: 0, total: 0 };

export async function POST(request: Request) {
  const blocked = refuseCrossSite(request);
  if (blocked) return blocked;
  if (limited(request)) {
    return Response.json({ error: "Too many questions. Wait a few minutes and try again." }, { status: 429 });
  }

  let body: { question?: string; birth?: unknown; locale?: string; history?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: "Ask a question." }, { status: 400 });
  }

  const question = (body.question ?? "").trim().slice(0, 500);
  if (!question) return Response.json({ error: "Ask a question." }, { status: 400 });
  if (!validBirth(body.birth)) return Response.json({ error: "Birth details are incomplete." }, { status: 400 });

  const locale = LOCALES.includes(body.locale as Locale) ? (body.locale as Locale) : "en";

  let chart;
  try {
    chart = buildChart(body.birth);
  } catch {
    return Response.json({ error: "Could not cast this chart." }, { status: 400 });
  }

  if (!grokConfigured()) {
    return Response.json({
      text: answerQuestion(chart, question, new Date(), locale),
      usage: emptyUsage,
      source: "chart",
    });
  }

  try {
    const answer = await askGrok({
      chartBrief: chartBrief(chart),
      question,
      language: LOCALE_META[locale].english,
      history: readHistory(body.history),
    });
    return Response.json({
      text: answer.text,
      usage: answer.usage,
      source: "grok",
      model: answer.model,
    });
  } catch {
    return Response.json({ error: "Could not get an answer. Try again." }, { status: 502 });
  }
}
