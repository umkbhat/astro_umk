import { sql } from "@/lib/db";
import type { BirthInput } from "@/lib/jyotish/chart";
import { readPlan } from "@/lib/plan";

export type SavedKundli = {
  id: string;
  birth: BirthInput;
};

export function kundliLimit(paid: boolean): number {
  return paid ? 3 : 1;
}

export function validBirth(value: unknown): value is BirthInput {
  if (!value || typeof value !== "object") return false;
  const birth = value as BirthInput;
  return (
    typeof birth.name === "string" &&
    birth.name.trim().length > 0 &&
    birth.name.length <= 80 &&
    /^\d{4}-\d{2}-\d{2}$/.test(birth.date) &&
    /^\d{2}:\d{2}$/.test(birth.time) &&
    typeof birth.timeUnknown === "boolean" &&
    typeof birth.placeName === "string" &&
    birth.placeName.length > 0 &&
    birth.placeName.length <= 120 &&
    Number.isFinite(birth.latitude) &&
    birth.latitude >= -90 &&
    birth.latitude <= 90 &&
    Number.isFinite(birth.longitude) &&
    birth.longitude >= -180 &&
    birth.longitude <= 180 &&
    typeof birth.timeZone === "string" &&
    birth.timeZone.length > 0 &&
    birth.timeZone.length <= 64
  );
}

function asBirth(value: unknown): BirthInput | null {
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value) as unknown;
      return validBirth(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }
  return validBirth(value) ? value : null;
}

export async function listKundlis(email: string): Promise<SavedKundli[]> {
  const rows = await sql<{ id: string; birth: unknown }>(
    "select id, birth from saved_kundlis where email = $1 order by updated_at desc",
    [email],
  );
  return rows.flatMap((row) => {
    const birth = asBirth(row.birth);
    return birth ? [{ id: row.id, birth }] : [];
  });
}

export async function reminderOptIn(email: string): Promise<boolean> {
  const rows = await sql<{ reminder_opt_in: boolean }>("select reminder_opt_in from accounts where email = $1", [email]);
  return Boolean(rows[0]?.reminder_opt_in);
}

export async function setReminderOptIn(email: string, on: boolean): Promise<void> {
  await sql("update accounts set reminder_opt_in = $2 where email = $1", [email, on]);
}

export async function saveKundli(email: string, birth: BirthInput, id?: string): Promise<SavedKundli> {
  const plan = await readPlan(email);
  const limit = kundliLimit(plan.paid);
  const existing = await listKundlis(email);
  const current = id ? existing.find((item) => item.id === id) : undefined;
  if (current) {
    await sql("update saved_kundlis set birth = $3::jsonb, updated_at = now() where id = $1 and email = $2", [
      current.id,
      email,
      JSON.stringify(birth),
    ]);
    return { id: current.id, birth };
  }
  if (existing.length >= limit) {
    throw new Error(plan.paid ? "A paid week can save 3 kundlis." : "A free account can save 1 kundli.");
  }
  const nextId = crypto.randomUUID();
  await sql("insert into saved_kundlis (id, email, birth) values ($1, $2, $3::jsonb)", [
    nextId,
    email,
    JSON.stringify(birth),
  ]);
  return { id: nextId, birth };
}

export async function deleteKundli(email: string, id: string): Promise<void> {
  await sql("delete from saved_kundlis where id = $1 and email = $2", [id, email]);
}
