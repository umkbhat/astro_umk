import { emailForSession } from "@/lib/plan";
import { mailConfigured, mailErrorMessage, sendReadingEmail } from "@/lib/mail";
import { sessionToken, takeLimit, visitorId, withVisitorCookie } from "@/lib/rate-limit";

function refuseCrossSite(request: Request): Response | null {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") {
    return Response.json({ error: "This request was blocked." }, { status: 403 });
  }
  return null;
}

export async function POST(request: Request) {
  const blocked = refuseCrossSite(request);
  if (blocked) return blocked;

  const visitor = visitorId(request);
  const reply = (body: unknown, status = 200) =>
    withVisitorCookie(Response.json(body, { status }), request, visitor.id, visitor.fresh);

  if ((await takeLimit(`mail:${visitor.id}`, 5, 10)) || (await takeLimit("mail:all", 60, 10))) {
    return reply({ error: "Too many emails. Wait a few minutes and try again." }, 429);
  }

  const email = await emailForSession(sessionToken(request));
  if (!email) return reply({ error: "Sign up to email this reading." }, 401);

  let body: { question?: string; answer?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return reply({ error: "Could not send this reading." }, 400);
  }

  const question = (body.question ?? "").trim().slice(0, 500);
  const answer = (body.answer ?? "").trim().slice(0, 4000);
  if (!question || !answer) return reply({ error: "Could not send this reading." }, 400);
  if (!mailConfigured()) return reply({ error: "Email is not connected yet." }, 503);

  try {
    await sendReadingEmail({ to: email, question, answer });
    return reply({ sent: true });
  } catch (error) {
    return reply({ error: mailErrorMessage(error, "Could not send this reading.") }, 502);
  }
}
