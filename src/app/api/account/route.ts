import { normalizeEmail, validEmail, validName } from "@/lib/account";
import { sql } from "@/lib/db";
import { clearSessionCookie, sessionToken, takeLimit, visitorId, withSessionCookie, withVisitorCookie } from "@/lib/rate-limit";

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

  if ((await takeLimit(`account:${visitor.id}`, 12, 10)) || (await takeLimit("account:all", 180, 10))) {
    return reply({ error: "Too many tries. Wait a few minutes and try again." }, 429);
  }

  let body: { action?: string; email?: string; name?: string };
  try {
    body = (await request.json()) as { action?: string; email?: string; name?: string };
  } catch {
    return reply({ error: "Enter a valid email." }, 400);
  }

  if (body.action === "logout") {
    const token = sessionToken(request);
    if (token) await sql("delete from account_sessions where token = $1", [token]);
    return clearSessionCookie(reply({ ok: true }), request);
  }

  const email = normalizeEmail(body.email ?? "");
  if (!validEmail(email)) {
    return reply({ error: "Enter a valid email." }, 400);
  }

  if (body.action === "check") {
    const rows = await sql<{ name: string }>("select name from accounts where email = $1", [email]);
    if (!rows[0]) return reply({ registered: false });
    return signedIn(reply, request, email, rows[0].name);
  }

  if (body.action === "signup") {
    const name = (body.name ?? "").trim();
    if (!validName(name)) {
      return reply({ error: "Enter your name." }, 400);
    }
    const existing = await sql<{ name: string }>("select name from accounts where email = $1", [email]);
    if (existing[0]) {
      return signedIn(reply, request, email, existing[0].name);
    }
    if ((await takeLimit(`account:new:${visitor.id}`, 3, 60)) || (await takeLimit("account:new", 20, 60))) {
      return reply({ error: "Too many new accounts. Try again later." }, 429);
    }
    await sql("insert into accounts (email, name) values ($1, $2)", [email, name]);
    return signedIn(reply, request, email, name);
  }

  return reply({ error: "Unknown request." }, 400);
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
