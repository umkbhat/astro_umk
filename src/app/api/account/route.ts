import { normalizeEmail, validEmail, validName } from "@/lib/account";
import { sql } from "@/lib/db";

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

  let body: { action?: string; email?: string; name?: string };
  try {
    body = (await request.json()) as { action?: string; email?: string; name?: string };
  } catch {
    return Response.json({ error: "Enter a valid email." }, { status: 400 });
  }

  const email = normalizeEmail(body.email ?? "");
  if (!validEmail(email)) {
    return Response.json({ error: "Enter a valid email." }, { status: 400 });
  }

  if (body.action === "check") {
    const rows = await sql<{ name: string }>("select name from accounts where email = $1", [email]);
    if (!rows[0]) return Response.json({ registered: false });
    return Response.json({ registered: true, name: rows[0].name, email });
  }

  if (body.action === "signup") {
    const name = (body.name ?? "").trim();
    if (!validName(name)) {
      return Response.json({ error: "Enter your name." }, { status: 400 });
    }
    const existing = await sql<{ name: string }>("select name from accounts where email = $1", [email]);
    if (existing[0]) {
      return Response.json({ registered: true, name: existing[0].name, email });
    }
    await sql("insert into accounts (email, name) values ($1, $2)", [email, name]);
    return Response.json({ registered: true, name, email });
  }

  return Response.json({ error: "Unknown request." }, { status: 400 });
}
