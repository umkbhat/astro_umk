import { sql } from "@/lib/db";
import { buildChart } from "@/lib/jyotish/chart";
import { formatPeriodDate } from "@/lib/jyotish/dasha";
import { listKundlis, reminderOptIn } from "@/lib/kundli-store";
import { mailConfigured, sendDashaReminder } from "@/lib/mail";
import { readPlan } from "@/lib/plan";

const DAY_MS = 24 * 60 * 60 * 1000;

export async function maybeSendDashaReminder(email: string, now = new Date()): Promise<void> {
  if (!mailConfigured()) return;
  const plan = await readPlan(email);
  if (!plan.paid || !(await reminderOptIn(email))) return;

  const kundlis = await listKundlis(email);
  const lines: string[] = [];
  const keys: string[] = [];
  for (const item of kundlis) {
    let chart;
    try {
      chart = buildChart(item.birth, now);
    } catch {
      continue;
    }
    const mahaEnd = chart.currentDasha.maha.end;
    const antarEnd = chart.currentDasha.antar?.end;
    if (mahaEnd.getTime() - now.getTime() <= 3 * DAY_MS && mahaEnd.getTime() > now.getTime()) {
      lines.push(`${item.birth.name}: ${chart.currentDasha.maha.lord} mahadasha ends on ${formatPeriodDate(mahaEnd)}.`);
      keys.push(`${item.id}:maha:${mahaEnd.toISOString().slice(0, 10)}`);
    }
    if (antarEnd && antarEnd.getTime() - now.getTime() <= 3 * DAY_MS && antarEnd.getTime() > now.getTime()) {
      lines.push(
        `${item.birth.name}: ${chart.currentDasha.antar?.lord} antardasha ends on ${formatPeriodDate(antarEnd)}.`,
      );
      keys.push(`${item.id}:antar:${antarEnd.toISOString().slice(0, 10)}`);
    }
  }
  if (lines.length === 0) return;

  const key = keys.sort().join("|");
  const rows = await sql<{ reminder_sent: string | null }>("select reminder_sent from accounts where email = $1", [email]);
  if (rows[0]?.reminder_sent === key) return;
  await sendDashaReminder(email, lines);
  await sql("update accounts set reminder_sent = $2 where email = $1", [email, key]);
}
