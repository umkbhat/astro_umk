import { ensureReminderJobKey, sendDueDashaReminders } from "@/lib/reminder";

const HOUR_MS = 60 * 60 * 1000;

const cache = globalThis as unknown as { reminderSchedule?: ReturnType<typeof setInterval> };

export function startReminderSchedule(): void {
  if (cache.reminderSchedule) return;
  const run = () => {
    void ensureReminderJobKey()
      .then(() => sendDueDashaReminders())
      .catch(() => undefined);
  };
  setTimeout(run, 15_000);
  cache.reminderSchedule = setInterval(run, HOUR_MS);
}
