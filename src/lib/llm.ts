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
const MAX_OUTPUT_TOKENS = 900;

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
}): Promise<{ text: string; usage: TokenUsage; model: string }> {
  const apiKey = process.env.XAI_API_KEY?.trim() ?? "";
  if (!apiKey) throw new Error("Grok is not configured.");

  const history = options.history.slice(-6).map((turn) => ({
    role: turn.role === "guide" ? "assistant" : "user",
    content: turn.text.slice(0, 700),
  }));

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
            "You are Naksha, a careful Vedic astrology guide.",
            "Answer only from the kundli facts given below. Do not invent planet positions, dates, or yogas.",
            "Give a detailed answer to the question: what the chart shows, why, and a practical traditional remedy when it fits.",
            "If birth time was unknown, say Lagna and houses are provisional.",
            "Write in the user's language. Keep the answer focused, about 180 to 280 words.",
            "This is traditional Jyotish guidance, not medical, legal, or financial advice.",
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
