import { LOCALES, LOCALE_META, type Locale } from "@/lib/i18n/locale";
import { askGrok, grokConfigured, translateChat, type ChatTurn, type TokenUsage } from "@/lib/llm";
import { buildChart, type BirthInput } from "@/lib/jyotish/chart";
import { chartBrief } from "@/lib/jyotish/chart-brief";
import { chartFacts } from "@/lib/jyotish/insights";
import { answerQuestion, labelChatAnswer, readQuestionFocus } from "@/lib/jyotish/chat";
import { phrase } from "@/lib/i18n/phrases";
import { sessionToken, takeLimit, visitorId, withVisitorCookie } from "@/lib/rate-limit";
import { emailForSession, readPlan, recordUsage, releaseAsk, reserveAsk } from "@/lib/plan";

function refuseCrossSite(request: Request): Response | null {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") {
    return Response.json({ error: "This request was blocked." }, { status: 403 });
  }
  return null;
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

function readTranslateMessages(value: unknown): ChatTurn[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is ChatTurn => {
      if (!item || typeof item !== "object") return false;
      const turn = item as ChatTurn;
      return (turn.role === "user" || turn.role === "guide") && typeof turn.text === "string" && turn.text.trim().length > 0;
    })
    .slice(-40)
    .map((turn) => ({ role: turn.role, text: turn.text.slice(0, 1800) }));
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

  const visitor = visitorId(request);
  const reply = (body: unknown, status = 200) =>
    withVisitorCookie(Response.json(body, { status }), request, visitor.id, visitor.fresh);

  if ((await takeLimit(`chat:${visitor.id}`, 20, 10)) || (await takeLimit("chat:all", 240, 10))) {
    return reply({ error: "Too many questions. Wait a few minutes and try again." }, 429);
  }

  let body: {
    action?: string;
    question?: string;
    birth?: unknown;
    locale?: string;
    history?: unknown;
    messages?: unknown;
    email?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return reply({ error: "Ask a question." }, 400);
  }

  const locale = LOCALES.includes(body.locale as Locale) ? (body.locale as Locale) : "en";
  const email = await emailForSession(sessionToken(request));
  if (!email) return reply({ error: "Sign up to ask." }, 401);

  if (body.action === "translate") {
    const messages = readTranslateMessages(body.messages);
    if (messages.length === 0) return reply({ error: "Ask a question." }, 400);
    if (!grokConfigured()) {
      return reply({ messages: messages.map((message) => message.text), usage: emptyUsage, source: "chart" });
    }
    const reserved = await reserveAsk(email, "translate");
    if (!reserved) {
      const plan = await readPlan(email);
      return reply({ error: plan.reason === "limit" ? "This month's chat limit is used. Subscribe again for another month." : "Pay ₹99 for a month of chat.", plan }, 402);
    }
    if (await takeLimit("chat:grok", 120, 60)) {
      await releaseAsk(email);
      return reply({ error: "Too many questions. Wait a few minutes and try again." }, 429);
    }
    try {
      const earlier = messages.length > 24 ? messages.slice(0, -24) : [];
      const recent = messages.slice(-24);
      const translated = await translateChat(recent, LOCALE_META[locale].english);
      const plan = await recordUsage(email, "translate", translated.usage, { locale, source: "grok" });
      return reply({
        messages: [...earlier.map((message) => message.text), ...translated.messages],
        usage: translated.usage,
        source: "grok",
        plan,
      });
    } catch {
      await releaseAsk(email);
      return reply({ error: "Could not get an answer. Try again." }, 502);
    }
  }

  const question = (body.question ?? "").trim().slice(0, 500);
  if (!question) return reply({ error: "Ask a question." }, 400);
  if (!validBirth(body.birth)) return reply({ error: "Birth details are incomplete." }, 400);

  let chart;
  try {
    chart = buildChart(body.birth);
  } catch {
    return reply({ error: "Could not cast this chart." }, 400);
  }

  if (!grokConfigured()) {
    const current = await readPlan(email);
    if (!current.canAsk) {
      return reply({
        error: current.reason === "limit" ? "This month's chat limit is used. Subscribe again for another month." : "Pay ₹99 for a month of chat.",
        plan: current,
      }, 402);
    }
    const text = answerQuestion(chart, question, new Date(), locale);
    const facts = chartFacts(chart, question, locale);
    const plan = await recordUsage(email, "ask", emptyUsage, {
      question,
      response: `${text}\n\n${facts.join("\n")}`,
      locale,
      source: "chart",
    });
    return reply({
      text,
      facts,
      usage: emptyUsage,
      source: "chart",
      plan,
    });
  }

  const reserved = await reserveAsk(email, "ask");
  if (!reserved) {
    const plan = await readPlan(email);
    return reply({ error: plan.reason === "limit" ? "This month's chat limit is used. Subscribe again for another month." : "Pay ₹99 for a month of chat.", plan }, 402);
  }

  if (await takeLimit("chat:grok", 120, 60)) {
    await releaseAsk(email);
    return reply({ error: "Too many questions. Wait a few minutes and try again." }, 429);
  }

  try {
    const focus = readQuestionFocus(question, locale);
    const answer = await askGrok({
      chartBrief: chartBrief(chart),
      question,
      language: LOCALE_META[locale].english,
      history: readHistory(body.history),
      answerLabel: phrase(locale, "chatAnswerFor", { question: focus.label }),
      mainQuestion: focus.main ? focus.label : question,
      otherTopics: focus.others,
    });
    const text = labelChatAnswer(locale, focus, answer.text);
    const facts = chartFacts(chart, question, locale);
    const plan = await recordUsage(email, "ask", answer.usage, {
      question,
      response: `${text}\n\n${facts.join("\n")}`,
      locale,
      source: "grok",
    });
    return reply({
      text,
      facts,
      usage: answer.usage,
      source: "grok",
      model: answer.model,
      plan,
    });
  } catch {
    await releaseAsk(email);
    return reply({ error: "Could not get an answer. Try again." }, 502);
  }
}
