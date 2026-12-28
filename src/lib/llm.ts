import { readFile } from "node:fs/promises";

export type TokenUsage = {
  input: number;
  output: number;
  reasoning: number;
  total: number;
};

export type ChatTurn = {
  role: "user" | "guide";
  text: string;
};

const MODEL = "grok-4.3";
const MAX_OUTPUT_TOKENS = 700;
const TOKEN_GUIDE_FALLBACK =
  "Use as few tokens as the question needs. A small question gets a short answer. Do not repeat the chart or add topics that were not asked.";

let tokenGuide: string | null = null;

async function grokTokenGuide(): Promise<string> {
  if (tokenGuide) return tokenGuide;
  try {
    tokenGuide = (await readFile("prompts/grok-tokens.md", "utf8")).trim() || TOKEN_GUIDE_FALLBACK;
  } catch {
    tokenGuide = TOKEN_GUIDE_FALLBACK;
  }
  return tokenGuide;
}

type GrokResponse = {
  output_text?: string;
  output?: { type?: string; content?: { type?: string; text?: string }[] }[];
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
    total_tokens?: number;
    prompt_tokens?: number;
    completion_tokens?: number;
    output_tokens_details?: { reasoning_tokens?: number };
    completion_tokens_details?: { reasoning_tokens?: number };
  };
  error?: { message?: string };
};

export function grokConfigured(): boolean {
  return (process.env.XAI_API_KEY?.trim() ?? "") !== "";
}

function readText(payload: GrokResponse): string {
  if (payload.output_text?.trim()) return payload.output_text.trim();
  const parts: string[] = [];
  for (const item of payload.output ?? []) {
    if (item.type !== "message") continue;
    for (const content of item.content ?? []) {
      if (content.type === "output_text" && content.text) parts.push(content.text);
    }
  }
  return parts.join("\n").trim();
}

function readUsage(payload: GrokResponse): TokenUsage {
  const usage = payload.usage ?? {};
  const input = usage.input_tokens ?? usage.prompt_tokens ?? 0;
  const output = usage.output_tokens ?? usage.completion_tokens ?? 0;
  const reasoning =
    usage.output_tokens_details?.reasoning_tokens ?? usage.completion_tokens_details?.reasoning_tokens ?? 0;
  const total = usage.total_tokens ?? input + output;
  return { input, output, reasoning, total };
}

export async function askGrok(options: {
  chartBrief: string;
  question: string;
  language: string;
  history: ChatTurn[];
  answerLabel: string;
  mainQuestion: string;
  otherTopics: string[];
}): Promise<{ text: string; usage: TokenUsage; model: string }> {
  const apiKey = process.env.XAI_API_KEY?.trim() ?? "";
  if (!apiKey) throw new Error("Grok is not configured.");

  const history = options.history.slice(-4).map((turn) => ({
    role: turn.role === "guide" ? "assistant" : "user",
    content: turn.text.slice(0, 500),
  }));
  const guide = await grokTokenGuide();

  const response = await fetch("https://api.grok.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      store: false,
      max_output_tokens: MAX_OUTPUT_TOKENS,
      reasoning: { effort: "low" },
      temperature: 0.4,
      input: [
        {
          role: "system",
          content: [
            "You are Grahalipi, a careful Vedic astrology guide.",
            "Answer only from the kundli facts given below. Do not invent planet positions, dates, or yogas.",
            "Read the question and answer only the main question. If the user combined two or three topics, answer the first clear topic only.",
            "A timing word such as when, this year, or next month stays part of that same question.",
            `Start the reply with this exact line: ${options.answerLabel}`,
            `The main question to answer is: ${options.mainQuestion}`,
            options.otherTopics.length
              ? `The user also asked about ${options.otherTopics.join(", ")}. Do not answer those. End with one short sentence saying each can be asked separately.`
              : "Do not add other life areas that were not asked.",
            "Say what the chart shows for that one question, why, and a practical traditional remedy only when it fits.",
            "If birth time was unknown, say Lagna and houses are provisional.",
            `Write the whole answer in ${options.language}, even if the question is written in another language.`,
            "Follow the token guide below. A small question gets a short answer.",
            "This is traditional Jyotish guidance, not medical, legal, or financial advice.",
            "",
            guide,
            "",
            options.chartBrief,
          ].join("\n"),
        },
        ...history,
        {
          role: "user",
          content: `Answer in ${options.language}. Question: ${options.question}`,
        },
      ],
    }),
  });

  const payload = (await response.json()) as GrokResponse;
  if (!response.ok) {
    throw new Error(payload.error?.message || "Grok could not answer.");
  }
  const text = readText(payload);
  if (!text) throw new Error("Grok returned an empty answer.");
  return { text, usage: readUsage(payload), model: MODEL };
}

export async function translateChat(
  messages: ChatTurn[],
  language: string,
): Promise<{ messages: string[]; usage: TokenUsage }> {
  const apiKey = process.env.XAI_API_KEY?.trim() ?? "";
  if (!apiKey) throw new Error("Grok is not configured.");
  const guide = await grokTokenGuide();

  const response = await fetch("https://api.grok.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      store: false,
      max_output_tokens: 2500,
      reasoning: { effort: "low" },
      temperature: 0.2,
      input: [
        {
          role: "system",
          content: [
            `Translate each chat message into ${language}.`,
            "Keep names, dates, degrees, rashi, nakshatra, and graha names accurate.",
            "Return only a JSON array of strings, in the same order, with the same number of items.",
            "Do not add commentary.",
            guide,
          ].join(" "),
        },
        {
          role: "user",
          content: JSON.stringify(messages.map((message) => message.text.slice(0, 1800))),
        },
      ],
    }),
  });

  const payload = (await response.json()) as GrokResponse;
  if (!response.ok) throw new Error(payload.error?.message || "Grok could not translate.");
  const raw = readText(payload).replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
  const start = raw.indexOf("[");
  const end = raw.lastIndexOf("]");
  if (start < 0 || end <= start) throw new Error("Grok returned an incomplete translation.");
  const parsed = JSON.parse(raw.slice(start, end + 1)) as unknown;
  if (!Array.isArray(parsed) || parsed.length !== messages.length || parsed.some((item) => typeof item !== "string")) {
    throw new Error("Grok returned an incomplete translation.");
  }
  return { messages: parsed as string[], usage: readUsage(payload) };
}
