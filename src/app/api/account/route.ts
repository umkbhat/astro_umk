import { normalizeEmail, validEmail, validName } from "@/lib/account";
import { sql } from "@/lib/db";
import { takeLimit, visitorId, withVisitorCookie } from "@/lib/rate-limit";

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

  const email = normalizeEmail(body.email ?? "");
  if (!validEmail(email)) {
    return reply({ error: "Enter a valid email." }, 400);
  }

  if (body.action === "check") {
    const rows = await sql<{ name: string }>("select name from accounts where email = $1", [email]);
    if (!rows[0]) return reply({ registered: false });
    return reply({ registered: true, name: rows[0].name, email });
  }

  if (body.action === "signup") {
    const name = (body.name ?? "").trim();
    if (!validName(name)) {
      return reply({ error: "Enter your name." }, 400);
    }
    const existing = await sql<{ name: string }>("select name from accounts where email = $1", [email]);
    if (existing[0]) {
      return reply({ registered: true, name: existing[0].name, email });
    }
    if (await takeLimit("account:new", 40, 60)) {
      return reply({ error: "Too many new accounts. Try again later." }, 429);
    }
    await sql("insert into accounts (email, name) values ($1, $2)", [email, name]);
    return reply({ registered: true, name, email });
  }

  return reply({ error: "Unknown request." }, 400);
}
