import { reminderJobAuthorized, sendDueDashaReminders } from "@/lib/reminder";
import { takeLimit, visitorId } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const visitor = visitorId(request);
  if ((await takeLimit(`reminders:${visitor.id}`, 8, 10)) || (await takeLimit("reminders:all", 30, 10))) {
    return Response.json({ error: "Too many tries. Wait a few minutes and try again." }, { status: 429 });
  }

  if (!(await reminderJobAuthorized(request.headers.get("authorization")))) {
    return Response.json({ error: "This reminder check needs its job key." }, { status: 401 });
  }

  const result = await sendDueDashaReminders({ force: true });
  return Response.json(result);
}
