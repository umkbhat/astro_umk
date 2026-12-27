const APP_URL = "https://astro-umk.apps.grok.bot";
const DEFAULT_FROM = "Grahalipi <onboarding@resend.dev>";

export class MailSendError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MailSendError";
  }
}

export function mailConfigured(): boolean {
  return (process.env.RESEND_API_KEY?.trim() ?? "") !== "";
}

function sender(): string {
  return process.env.RESEND_FROM?.trim() || DEFAULT_FROM;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function explainMailFailure(status: number, body: string): string {
  let message = "";
  try {
    const parsed = JSON.parse(body) as { message?: unknown };
    if (typeof parsed.message === "string") message = parsed.message;
  } catch {
    message = "";
  }
  const own = message.match(/only send testing emails to your own email address \(([^)\s]+@[^)\s]+)\)/i);
  if (own?.[1]) {
    return `Until a sending domain is verified, the code can be sent only to ${own[1]}.`;
  }
  if (/only send testing emails/i.test(message)) {
    return "Until a sending domain is verified, the code can be sent only to the Resend account email.";
  }
  if (/domain is not verified/i.test(message)) {
    return "The sending address is not on a verified domain yet.";
  }
  if (status === 401 || status === 403) return "The email key was rejected.";
  return "Could not send the code.";
}

async function postEmail(payload: Record<string, unknown>): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim() ?? "";
  if (!apiKey) throw new MailSendError("Email is not connected.");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from: sender(), ...payload }),
  });
  if (!response.ok) {
    throw new MailSendError(explainMailFailure(response.status, await response.text()));
  }
}

export function mailErrorMessage(error: unknown, fallback: string): string {
  return error instanceof MailSendError ? error.message : fallback;
}

export async function sendReadingEmail(options: {
  to: string;
  question: string;
  answer: string;
}): Promise<void> {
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
  await postEmail({
    to: [options.to],
    subject: "Your Grahalipi reading",
    text,
    html: `<p>Your Grahalipi reading</p><p><strong>Question:</strong> ${escapeHtml(question)}</p><p>${escapeHtml(answer).replaceAll("\n", "<br>")}</p><p><a href="${APP_URL}">Open Grahalipi</a></p>`,
  });
}

export async function sendLoginCode(to: string, code: string): Promise<void> {
  await postEmail({
    to: [to],
    subject: "Grahalipi sign-in code",
    text: `Your Grahalipi sign-in code is ${code}. It expires in 10 minutes.`,
  });
}

export async function sendOwnerCode(to: string, code: string): Promise<void> {
  await postEmail({
    to: [to],
    subject: "Grahalipi owner code",
    text: `Your Grahalipi owner code is ${code}. It expires in 10 minutes.`,
  });
}

export type BookingMail = {
  requestId: string;
  accountName: string;
  accountEmail: string;
  kundliName: string;
  eventTitle: string;
  eventDate: string;
  windowLabel: string;
  placeName: string;
  phone: string;
  note: string;
  language: string;
  details: string;
  expectedTime: string;
  visitAddress: string;
};

export function bookingSubject(details: BookingMail): string {
  const kind =
    details.windowLabel === "E-Puja"
      ? "e-puja request"
      : details.windowLabel === "Priest visit"
        ? "priest visit enquiry"
        : "booking request";
  return `Grahalipi ${kind}: ${details.eventTitle} on ${details.eventDate} · ${details.accountName}`.slice(0, 180);
}

export async function sendBookingRequest(to: string, details: BookingMail): Promise<void> {
  const lines = [
    details.windowLabel === "E-Puja"
      ? "A family asked for an e-puja."
      : details.windowLabel === "Priest visit"
        ? "A family asked for an in-person priest visit and a quotation."
        : "A family sent a booking request.",
    "",
    `Name: ${details.accountName}`,
    `Email: ${details.accountEmail}`,
    `Phone: ${details.phone}`,
    `${details.windowLabel === "E-Puja" || details.windowLabel === "Priest visit" ? "For" : "Kundli"}: ${details.kundliName}`,
    `Event: ${details.eventTitle}`,
    `Language: ${details.language || "Not set"}`,
    `Details: ${details.details || "None"}`,
    `Date: ${details.eventDate}`,
    `Time: ${details.windowLabel || "Not set"}`,
    `Expected time: ${details.expectedTime || "Not set"}`,
    `Place: ${details.placeName}`,
    `Exact location: ${details.visitAddress || details.placeName}`,
    `Note: ${details.note || "None"}`,
    `Request: ${details.requestId}`,
    "",
    `Open Grahalipi: ${APP_URL}`,
  ];
  await postEmail({
    to: [to],
    subject: bookingSubject(details),
    text: lines.join("\n"),
    html: `<p>${
      details.windowLabel === "E-Puja"
        ? "A family asked for an e-puja."
        : details.windowLabel === "Priest visit"
          ? "A family asked for an in-person priest visit and a quotation."
          : "A family sent a booking request."
    }</p><ul>${lines
      .slice(2, 16)
      .map((line) => `<li>${escapeHtml(line)}</li>`)
      .join("")}</ul><p><a href="${APP_URL}">Open Grahalipi</a></p>`,
  });
}

export async function sendBookingReceipt(to: string, details: BookingMail): Promise<void> {
  const text = [
    "Grahalipi received your booking request.",
    "",
    `Event: ${details.eventTitle}`,
    `Date: ${details.eventDate}`,
    `Time: ${details.windowLabel || "Not set"}`,
    `Expected time: ${details.expectedTime || "Not set"}`,
    `Place: ${details.placeName}`,
    `Exact location: ${details.visitAddress || details.placeName}`,
    "",
    "We will confirm this request. The priest is paid directly.",
    "",
    `Open Grahalipi: ${APP_URL}`,
  ].join("\n");
  await postEmail({
    to: [to],
    subject: `Grahalipi received your ${details.eventTitle} request`,
    text,
  });
}

export async function sendDashaReminder(to: string, lines: string[]): Promise<void> {
  const text = ["A dasha change is coming up.", "", ...lines, "", `Open Grahalipi: ${APP_URL}`].join("\n");
  await postEmail({
    to: [to],
    subject: "Grahalipi dasha reminder",
    text,
    html: `<p>A dasha change is coming up.</p><ul>${lines.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul><p><a href="${APP_URL}">Open Grahalipi</a></p>`,
  });
}
