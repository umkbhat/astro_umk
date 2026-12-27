const APP_URL = "https://astro-umk.apps.grok.bot";

export function mailConfigured(): boolean {
  return (process.env.RESEND_API_KEY?.trim() ?? "") !== "";
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export async function sendReadingEmail(options: {
  to: string;
  question: string;
  answer: string;
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim() ?? "";
  if (!apiKey) throw new Error("Email is not connected.");

  const from = process.env.RESEND_FROM?.trim() || "Grahalipi <beth.t@example.com>";
  const question = options.question.slice(0, 500);
  const answer = options.answer.slice(0, 4000);
  const text = [
    "Your Grahalipi reading",
    "",
    `Question: ${question}`,
    "",
    answer,
    "",
    `Open Grahalipi: ${APP_URL}`,
  ].join("\n");

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [options.to],
      subject: "Your Grahalipi reading",
      text,
      html: `<p>Your Grahalipi reading</p><p><strong>Question:</strong> ${escapeHtml(question)}</p><p>${escapeHtml(answer).replaceAll("\n", "<br>")}</p><p><a href="${APP_URL}">Open Grahalipi</a></p>`,
    }),
  });

  if (!response.ok) {
    throw new Error("Could not send this reading.");
  }
}

export async function sendLoginCode(to: string, code: string): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim() ?? "";
  if (!apiKey) throw new Error("Email is not connected.");
  const from = process.env.RESEND_FROM?.trim() || "Grahalipi <beth.t@example.com>";
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject: "Grahalipi sign-in code",
      text: `Your Grahalipi sign-in code is ${code}. It expires in 10 minutes.`,
    }),
  });
  if (!response.ok) throw new Error("Could not send the code.");
}

export async function sendOwnerCode(to: string, code: string): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim() ?? "";
  if (!apiKey) throw new Error("Email is not connected.");
  const from = process.env.RESEND_FROM?.trim() || "Grahalipi <beth.t@example.com>";
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject: "Grahalipi owner code",
      text: `Your Grahalipi owner code is ${code}. It expires in 10 minutes.`,
    }),
  });
  if (!response.ok) throw new Error("Could not send the owner code.");
}
