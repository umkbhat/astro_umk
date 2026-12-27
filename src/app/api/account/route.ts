import { createHash, randomInt } from "node:crypto";
import { normalizeEmail, validEmail, validName } from "@/lib/account";
import { sql } from "@/lib/db";
import { mailConfigured, mailErrorMessage, sendLoginCode } from "@/lib/mail";
import { isOwnerEmail } from "@/lib/plan";
import { clearSessionCookie, sessionToken, takeLimit, visitorId, withSessionCookie, withVisitorCookie } from "@/lib/rate-limit";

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

  if ((await takeLimit(`account:${visitor.id}`, 12, 10)) || (await takeLimit("account:all", 180, 10))) {
    return reply({ error: "Too many tries. Wait a few minutes and try again." }, 429);
  }

  let body: { action?: string; email?: string; name?: string; code?: string; verifyToken?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return reply({ error: "Enter a valid email." }, 400);
  }

  if (body.action === "logout") {
    const token = sessionToken(request);
    if (token) await sql("delete from account_sessions where token = $1", [token]);
    return clearSessionCookie(reply({ ok: true }), request);
  }

  if (body.action === "session") {
    const email = await emailForSession(sessionToken(request));
    if (!email) return reply({ error: "Sign in again." }, 401);
    const rows = await sql<{ name: string }>("select name from accounts where email = $1", [email]);
    if (!rows[0]) return reply({ error: "Sign in again." }, 401);
    return reply({ email, name: rows[0].name });
  }

  const email = normalizeEmail(body.email ?? "");
  if (!validEmail(email)) {
    return reply({ error: "Enter a valid email." }, 400);
  }

  if (body.action === "start") {
    if (!mailConfigured()) return reply({ error: "Email is not connected yet." }, 503);
    if ((await takeLimit(`account:code:${email}`, 4, 10)) || (await takeLimit("account:code:all", 40, 10))) {
      return reply({ error: "Too many tries. Wait a few minutes and try again." }, 429);
    }
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    await sql(
      `insert into login_codes (email, code_hash, expires_at, attempts)
       values ($1, $2, now() + interval '10 minutes', 0)
       on conflict (email) do update set
         code_hash = excluded.code_hash,
         expires_at = excluded.expires_at,
         attempts = 0`,
      [email, hashCode(email, code)],
    );
    try {
      await sendLoginCode(email, code);
      return reply({ sent: true });
    } catch (error) {
      return reply({ error: mailErrorMessage(error, "Could not send the code.") }, 502);
    }
  }

  if (body.action === "verify") {
    const code = (body.code ?? "").trim();
    if (!/^\d{6}$/.test(code)) return reply({ error: "Enter the 6-digit code." }, 400);
    const rows = await sql<{ code_hash: string; attempts: number }>(
      `update login_codes
       set attempts = attempts + 1
       where email = $1 and expires_at > now() and attempts < 5
       returning code_hash, attempts`,
      [email],
    );
    if (!rows[0] || rows[0].code_hash !== hashCode(email, code)) {
      return reply({ error: "That code did not match." }, 400);
    }
    await sql("delete from login_codes where email = $1", [email]);
    const account = await sql<{ name: string }>("select name from accounts where email = $1", [email]);
    if (account[0]) {
      await markOwner(email);
      return signedIn(reply, request, email, account[0].name);
    }
    const verifyToken = crypto.randomUUID();
    await sql(
      `insert into login_verified (token, email, expires_at)
       values ($1, $2, now() + interval '15 minutes')`,
      [verifyToken, email],
    );
    return reply({ needsName: true, verifyToken });
  }

  if (body.action === "signup") {
    const name = (body.name ?? "").trim();
    const verifyToken = (body.verifyToken ?? "").trim();
    if (!validName(name)) return reply({ error: "Enter your name." }, 400);
    if (!verifyToken) return reply({ error: "Confirm the email code first." }, 401);
    const verified = await sql<{ email: string }>(
      `delete from login_verified
       where token = $1 and email = $2 and expires_at > now()
       returning email`,
      [verifyToken, email],
    );
    if (!verified[0]) return reply({ error: "Confirm the email code first." }, 401);
    const existing = await sql<{ name: string }>("select name from accounts where email = $1", [email]);
    if (existing[0]) {
      await markOwner(email);
      return signedIn(reply, request, email, existing[0].name);
    }
    if ((await takeLimit(`account:new:${visitor.id}`, 3, 60)) || (await takeLimit("account:new", 20, 60))) {
      return reply({ error: "Too many new accounts. Try again later." }, 429);
    }
    await sql("insert into accounts (email, name) values ($1, $2)", [email, name]);
    await markOwner(email);
    return signedIn(reply, request, email, name);
  }

  return reply({ error: "Unknown request." }, 400);
}

async function emailForSession(token: string | null): Promise<string | null> {
  if (!token) return null;
  const rows = await sql<{ email: string }>("select email from account_sessions where token = $1", [token]);
  return rows[0]?.email ?? null;
}

async function markOwner(email: string): Promise<void> {
  if (!isOwnerEmail(email)) return;
  await sql("insert into chat_plans (email) values ($1) on conflict (email) do nothing", [email]);
  await sql("update chat_plans set owner_verified_at = now(), updated_at = now() where email = $1", [email]);
}

async function signedIn(
  reply: (body: unknown, status?: number) => Response,
  request: Request,
  email: string,
  name: string,
): Promise<Response> {
  const token = crypto.randomUUID();
  await sql("insert into account_sessions (token, email) values ($1, $2)", [token, email]);
  return withSessionCookie(reply({ registered: true, name, email }), request, token);
}
