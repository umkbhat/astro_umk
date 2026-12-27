import { randomBytes, timingSafeEqual } from "node:crypto";
import { sql } from "@/lib/db";
import { buildChart } from "@/lib/jyotish/chart";
import { formatPeriodDate } from "@/lib/jyotish/dasha";
import { listKundlis, reminderOptIn } from "@/lib/kundli-store";
import { mailConfigured, sendDashaReminder } from "@/lib/mail";
import { readPlan } from "@/lib/plan";

const DAY_MS = 24 * 60 * 60 * 1000;

export type ReminderSweep = {
  checked: number;
  due: number;
  sent: number;
  failed: number;
  mail: boolean;
  skipped: boolean;
};

type DueReminder = {
  lines: string[];
  key: string;
};

export async function maybeSendDashaReminder(email: string, now = new Date()): Promise<void> {
  if (!mailConfigured()) return;
  const plan = await readPlan(email);
  if (!plan.paid || !(await reminderOptIn(email))) return;
  await deliverReminder(email, now);
}

export async function sendDueDashaReminders(options?: { force?: boolean; now?: Date }): Promise<ReminderSweep> {
  const now = options?.now ?? new Date();
  const empty: ReminderSweep = { checked: 0, due: 0, sent: 0, failed: 0, mail: mailConfigured(), skipped: true };
  const claimed = await sql<{ id: number }>(
    `update reminder_sweeps
     set last_started_at = $1::timestamptz
     where id = 1
       and (
         last_started_at is null
         or last_finished_at >= last_started_at
         or last_started_at < $1::timestamptz - interval '15 minutes'
       )
       and (
         $2::boolean
         or last_finished_at is null
         or last_finished_at < $1::timestamptz - interval '50 minutes'
       )
     returning id`,
    [now.toISOString(), options?.force === true],
  );
  if (!claimed[0]) return empty;

  try {
    const accounts = await sql<{ email: string }>(
      `select a.email
       from accounts a
       join chat_plans p on p.email = a.email
       where a.reminder_opt_in = true
         and (p.plan_expires_at > now() or p.owner_verified_at is not null)
       order by a.email`,
    );

    const result: ReminderSweep = {
      checked: accounts.length,
      due: 0,
      sent: 0,
      failed: 0,
      mail: mailConfigured(),
      skipped: false,
    };

    for (const account of accounts) {
      try {
        const due = await dueDashaReminder(account.email, now);
        if (!due) continue;
        result.due += 1;
        if (!result.mail) continue;
        const sent = await deliverReminder(account.email, now, due);
        if (sent) result.sent += 1;
      } catch {
        result.failed += 1;
      }
    }

    await sql("update reminder_sweeps set last_finished_at = $1 where id = 1", [new Date().toISOString()]);
    return result;
  } catch (error) {
    await sql("update reminder_sweeps set last_finished_at = last_started_at where id = 1").catch(() => undefined);
    throw error;
  }
}

export async function reminderJobAuthorized(header: string | null): Promise<boolean> {
  const token = header?.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
  if (!token) return false;
  const expected = await reminderJobKey();
  const left = Buffer.from(token);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function ensureReminderJobKey(): Promise<void> {
  await reminderJobKey();
}

async function reminderJobKey(): Promise<string> {
  const existing = await sql<{ value: string }>("select value from app_keys where name = 'reminder_job'");
  if (existing[0]?.value) return existing[0].value;
  const value = randomBytes(32).toString("hex");
  await sql("insert into app_keys (name, value) values ('reminder_job', $1) on conflict (name) do nothing", [value]);
  const stored = await sql<{ value: string }>("select value from app_keys where name = 'reminder_job'");
  if (!stored[0]?.value) throw new Error("Could not store the reminder job key.");
  return stored[0].value;
}

async function dueDashaReminder(email: string, now: Date): Promise<DueReminder | null> {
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
      lines.push(`${item.birth.name}: ${chart.currentDasha.antar?.lord} antardasha ends on ${formatPeriodDate(antarEnd)}.`);
      keys.push(`${item.id}:antar:${antarEnd.toISOString().slice(0, 10)}`);
    }
  }
  if (lines.length === 0) return null;
  return { lines, key: keys.sort().join("|") };
}

async function deliverReminder(email: string, now: Date, known?: DueReminder): Promise<boolean> {
  const due = known ?? (await dueDashaReminder(email, now));
  if (!due) return false;
  const rows = await sql<{ reminder_sent: string | null }>("select reminder_sent from accounts where email = $1", [email]);
  if (rows[0]?.reminder_sent === due.key) return false;
  await sendDashaReminder(email, due.lines);
  await sql("update accounts set reminder_sent = $2 where email = $1", [email, due.key]);
  return true;
}
