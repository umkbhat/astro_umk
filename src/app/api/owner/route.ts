import { createHash, randomInt } from "node:crypto";
import { emailForSession, isOwnerEmail, saveOwnerCode, verifyOwnerCode } from "@/lib/plan";
import { mailConfigured, mailErrorMessage, sendOwnerCode } from "@/lib/mail";
import { sessionToken, takeLimit, visitorId, withVisitorCookie } from "@/lib/rate-limit";

function refuseCrossSite(request: Request): Response | null {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") {
    return Response.json({ error: "This request was blocked." }, { status: 403 });
  }
  return null;
}

function hashCode(email: string, code: string): string {
  return createHash("sha256").update(`${email}:${code}`).digest("hex");
}

export async function POST(request: Request) {
  const blocked = refuseCrossSite(request);
  if (blocked) return blocked;

  const visitor = visitorId(request);
  const reply = (body: unknown, status = 200) =>
    withVisitorCookie(Response.json(body, { status }), request, visitor.id, visitor.fresh);

  if ((await takeLimit(`owner:${visitor.id}`, 6, 10)) || (await takeLimit("owner:all", 20, 10))) {
    return reply({ error: "Too many tries. Wait a few minutes and try again." }, 429);
  }

  const email = await emailForSession(sessionToken(request));
  if (!email) return reply({ error: "Sign up to continue." }, 401);
  if (!isOwnerEmail(email)) return reply({ error: "Owner access is not available." }, 403);

  let body: { action?: string; code?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return reply({ error: "Could not check owner access." }, 400);
  }

  if (body.action === "send") {
    if (!mailConfigured()) return reply({ error: "Email is not connected yet." }, 503);
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    try {
      await saveOwnerCode(email, hashCode(email, code));
      await sendOwnerCode(email, code);
      return reply({ sent: true });
    } catch (error) {
      return reply({ error: mailErrorMessage(error, "Could not send the owner code.") }, 502);
    }
  }

  if (body.action === "verify") {
    const code = (body.code ?? "").trim();
    if (!/^\d{6}$/.test(code)) return reply({ error: "Enter the 6-digit code." }, 400);
    try {
      return reply(await verifyOwnerCode(email, hashCode(email, code)));
    } catch {
      return reply({ error: "That code did not match." }, 400);
    }
  }

  return reply({ error: "Unknown request." }, 400);
}
