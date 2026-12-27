import { emailForSession, readPlan } from "@/lib/plan";
import { maybeSendDashaReminder } from "@/lib/reminder";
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

  if ((await takeLimit(`plan:${visitor.id}`, 40, 10)) || (await takeLimit("plan:all", 400, 10))) {
    return reply({ error: "Too many tries. Wait a few minutes and try again." }, 429);
  }

  const email = await emailForSession(sessionToken(request));
  if (!email) return reply({ error: "Sign up to see this plan." }, 401);

  const plan = await readPlan(email);
  await maybeSendDashaReminder(email).catch(() => undefined);
  return reply(plan);
}
