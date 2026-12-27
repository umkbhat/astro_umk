import { emailForSession } from "@/lib/plan";
import {
  deleteKundli,
  kundliLimit,
  listKundlis,
  reminderOptIn,
  saveKundli,
  setReminderOptIn,
  validBirth,
} from "@/lib/kundli-store";
import { readPlan } from "@/lib/plan";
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

  if ((await takeLimit(`kundli:${visitor.id}`, 30, 10)) || (await takeLimit("kundli:all", 300, 10))) {
    return reply({ error: "Too many tries. Wait a few minutes and try again." }, 429);
  }

  const email = await emailForSession(sessionToken(request));
  if (!email) return reply({ error: "Sign up to save a kundli." }, 401);

  let body: { action?: string; id?: string; birth?: unknown; reminder?: boolean };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return reply({ error: "Could not read this kundli." }, 400);
  }

  const plan = await readPlan(email);
  const limit = kundliLimit(plan.paid);

  if (body.action === "list" || !body.action) {
    return reply({
      kundlis: await listKundlis(email),
      limit,
      reminder: await reminderOptIn(email),
    });
  }

  if (body.action === "save") {
    if (!validBirth(body.birth)) return reply({ error: "Birth details are incomplete." }, 400);
    try {
      const saved = await saveKundli(email, body.birth, body.id?.trim() || undefined);
      return reply({ kundli: saved, kundlis: await listKundlis(email), limit });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not save this kundli.";
      return reply({ error: message, limit }, 400);
    }
  }

  if (body.action === "delete") {
    const id = body.id?.trim() ?? "";
    if (!id) return reply({ error: "Could not remove this kundli." }, 400);
    await deleteKundli(email, id);
    return reply({ kundlis: await listKundlis(email), limit });
  }

  if (body.action === "reminder") {
    if (!plan.paid) return reply({ error: "Dasha reminder email is included with the ₹99 month." }, 402);
    await setReminderOptIn(email, body.reminder === true);
    return reply({ reminder: await reminderOptIn(email) });
  }

  return reply({ error: "Unknown request." }, 400);
}
