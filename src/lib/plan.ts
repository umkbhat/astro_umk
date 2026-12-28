import { sql } from "@/lib/db";
import type { TokenUsage } from "@/lib/llm";
import type { PlanStatus } from "@/lib/plan-status";

export type { PlanStatus };

export const PLAN_PRICE_PAISE = 9900;
export const PLAN_DAYS = 30;
export const TOKEN_LIMIT = 50000;
export const COST_LIMIT_INR = 10;
const DEFAULT_TOKENS_PER_ASK = 1500;
export const INR_PER_USD = 95;
export const FREE_QUESTIONS = 1;

const INPUT_USD = 1.25 / 1_000_000;
const OUTPUT_USD = 2.5 / 1_000_000;

const OWNER_EMAIL = "umkbhat@gmail.com";

type PlanRow = {
  email: string;
  free_used: number;
  plan_started_at: string | Date | null;
  plan_expires_at: string | Date | null;
  tokens_used: number;
  cost_usd: string | number;
  reserved: number;
  owner_verified_at: string | Date | null;
};

export function isOwnerEmail(email: string): boolean {
  return email.trim().toLowerCase() === OWNER_EMAIL;
}

export function ownerInbox(): string {
  return OWNER_EMAIL;
}

export async function ownerVerified(email: string): Promise<boolean> {
  if (!isOwnerEmail(email)) return false;
  const rows = await sql<{ owner_verified_at: string | Date | null }>(
    "select owner_verified_at from chat_plans where email = $1",
    [email],
  );
  return Boolean(rows[0]?.owner_verified_at);
}

export function billedOutput(usage: TokenUsage): number {
  return usage.reasoning > usage.output ? usage.output + usage.reasoning : usage.output;
}

export function billedTotal(usage: TokenUsage): number {
  return usage.input + billedOutput(usage);
}

export function usageCostUsd(usage: TokenUsage): number {
  return usage.input * INPUT_USD + billedOutput(usage) * OUTPUT_USD;
}

function expiresAt(value: string | Date | null): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function paidNow(row: PlanRow, now = new Date()): boolean {
  const end = expiresAt(row.plan_expires_at);
  return end !== null && end.getTime() > now.getTime();
}

function ownerReady(row: PlanRow): boolean {
  return isOwnerEmail(row.email) && row.owner_verified_at !== null;
}

function toStatus(row: PlanRow): PlanStatus {
  const owner = ownerReady(row);
  const paid = owner || paidNow(row);
  const costInr = Number(row.cost_usd) * INR_PER_USD;
  const underCap = row.tokens_used < TOKEN_LIMIT && costInr < COST_LIMIT_INR;
  const freeLeft = Math.max(0, FREE_QUESTIONS - row.free_used);
  const canAsk = owner ? true : paid ? underCap : freeLeft > 0;
  const tokensUsed = paid || owner ? row.tokens_used : 0;
  return {
    email: row.email,
    paid,
    freeLeft: paid ? 0 : freeLeft,
    expiresAt: owner ? null : paid ? expiresAt(row.plan_expires_at)?.toISOString() ?? null : null,
    tokensUsed,
    tokenLimit: TOKEN_LIMIT,
    tokensLeft: owner ? TOKEN_LIMIT : paid ? Math.max(0, TOKEN_LIMIT - row.tokens_used) : 0,
    questionsLeft: 0,
    asksUsed: 0,
    costInr: paid ? Math.round(costInr * 100) / 100 : 0,
    costLimitInr: COST_LIMIT_INR,
    canAsk,
    canTranslate: owner || (paid && underCap),
    reason: canAsk ? "ok" : paid ? "limit" : "pay",
    owner,
    ownerPending: isOwnerEmail(row.email) && !owner,
  };
}

async function withUsage(row: PlanRow): Promise<PlanStatus> {
  const status = toStatus(row);
  if (!status.paid && !status.owner) return status;
  const started = expiresAt(row.plan_started_at);
  const asks = await sql<{ asks: number }>(
    `select count(*)::int as asks
     from chat_usage_events
     where email = $1 and kind = 'ask' and ($2::timestamptz is null or created_at >= $2)`,
    [row.email, started ? started.toISOString() : null],
  );
  const asksUsed = asks[0]?.asks ?? 0;
  const average = asksUsed > 0 && row.tokens_used > 0 ? Math.max(1, Math.round(row.tokens_used / asksUsed)) : DEFAULT_TOKENS_PER_ASK;
  const tokensLeft = status.owner ? Math.max(0, TOKEN_LIMIT - row.tokens_used) : status.tokensLeft;
  const spendLeft = Math.max(0, COST_LIMIT_INR - status.costInr);
  const averageCost = asksUsed > 0 && status.costInr > 0 ? status.costInr / asksUsed : (DEFAULT_TOKENS_PER_ASK / 2) * (INPUT_USD + OUTPUT_USD) * INR_PER_USD;
  const byTokens = Math.floor(tokensLeft / average);
  const bySpend = averageCost > 0 ? Math.floor(spendLeft / averageCost) : byTokens;
  let questionsLeft = Math.max(0, Math.min(byTokens, bySpend));
  if (status.canAsk && questionsLeft === 0 && (tokensLeft > 0 || spendLeft > 0)) questionsLeft = 1;
  return {
    ...status,
    asksUsed,
    tokensLeft: status.owner ? tokensLeft : status.tokensLeft,
    questionsLeft,
  };
}

async function ensurePlan(email: string): Promise<PlanRow> {
  await sql("insert into chat_plans (email) values ($1) on conflict (email) do nothing", [email]);
  const rows = await sql<PlanRow>(
    `select email, free_used, plan_started_at, plan_expires_at, tokens_used, cost_usd, reserved, owner_verified_at
     from chat_plans where email = $1`,
    [email],
  );
  if (!rows[0]) throw new Error("Could not read this plan.");
  return rows[0];
}

export async function emailForSession(token: string | null): Promise<string | null> {
  if (!token) return null;
  const rows = await sql<{ email: string }>("select email from account_sessions where token = $1", [token]);
  return rows[0]?.email ?? null;
}

export async function accountExists(email: string): Promise<boolean> {
  const rows = await sql<{ email: string }>("select email from accounts where email = $1", [email]);
  return Boolean(rows[0]);
}

export async function readPlan(email: string): Promise<PlanStatus> {
  return withUsage(await ensurePlan(email));
}

export async function reserveAsk(email: string, kind: "ask" | "translate"): Promise<PlanStatus | null> {
  await ensurePlan(email);
  const rows = await sql<PlanRow>(
    `update chat_plans
     set reserved = 1, updated_at = now()
     where email = $1
       and (reserved = 0 or updated_at < now() - interval '2 minutes')
       and (
         (owner_verified_at is not null and email = $5)
         or (
           $2 = 'ask'
           and (
             (plan_expires_at > now() and tokens_used < $3 and cost_usd < $6)
             or ((plan_expires_at is null or plan_expires_at <= now()) and free_used < $4)
           )
         )
         or (
           $2 = 'translate'
           and plan_expires_at > now()
           and tokens_used < $3
           and cost_usd < $6
         )
       )
     returning email, free_used, plan_started_at, plan_expires_at, tokens_used, cost_usd, reserved, owner_verified_at`,
    [email, kind, TOKEN_LIMIT, FREE_QUESTIONS, OWNER_EMAIL, COST_LIMIT_INR / INR_PER_USD],
  );
  return rows[0] ? withUsage(rows[0]) : null;
}

export async function releaseAsk(email: string): Promise<void> {
  await sql("update chat_plans set reserved = 0, updated_at = now() where email = $1", [email]);
}

export async function recordUsage(
  email: string,
  kind: "ask" | "translate",
  usage: TokenUsage,
  detail?: { question?: string; response?: string; locale?: string; source?: string },
): Promise<PlanStatus> {
  const total = billedTotal(usage);
  const output = billedOutput(usage);
  const cost = usageCostUsd(usage);
  await sql(
    `insert into chat_usage_events
      (email, kind, input_tokens, output_tokens, reasoning_tokens, total_tokens, cost_usd, question, response, locale, source)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    [
      email,
      kind,
      usage.input,
      output,
      usage.reasoning,
      total,
      cost,
      detail?.question?.slice(0, 500) ?? null,
      detail?.response?.slice(0, 8000) ?? null,
      detail?.locale ?? null,
      detail?.source ?? null,
    ],
  );
  const rows = await sql<PlanRow>(
    `update chat_plans
     set reserved = 0,
         free_used = case
           when $2 = 'ask'
             and owner_verified_at is null
             and (plan_expires_at is null or plan_expires_at <= now())
           then free_used + 1
           else free_used
         end,
         questions_asked = case when $2 = 'ask' then questions_asked + 1 else questions_asked end,
         tokens_used = case
           when owner_verified_at is not null or plan_expires_at > now() then tokens_used + $3
           else tokens_used
         end,
         input_tokens = case
           when owner_verified_at is not null or plan_expires_at > now() then input_tokens + $4
           else input_tokens
         end,
         output_tokens = case
           when owner_verified_at is not null or plan_expires_at > now() then output_tokens + $5
           else output_tokens
         end,
         cost_usd = case
           when owner_verified_at is not null or plan_expires_at > now() then cost_usd + $6
           else cost_usd
         end,
         updated_at = now()
     where email = $1
     returning email, free_used, plan_started_at, plan_expires_at, tokens_used, cost_usd, reserved, owner_verified_at`,
    [email, kind, total, usage.input, output, cost],
  );
  if (!rows[0]) throw new Error("Could not save token use.");
  return withUsage(rows[0]);
}

export async function activateWeek(email: string, orderId: string, paymentId: string): Promise<PlanStatus> {
  const existing = await sql<{ status: string; email: string }>(
    "select status, email from chat_payments where order_id = $1",
    [orderId],
  );
  if (!existing[0] || existing[0].email !== email) throw new Error("Unknown payment.");
  const claimed = await sql<{ order_id: string }>(
    `update chat_payments
     set status = 'paid', payment_id = $2, paid_at = now()
     where order_id = $1 and email = $3 and status <> 'paid'
     returning order_id`,
    [orderId, paymentId, email],
  );
  if (claimed[0]) {
    await ensurePlan(email);
    await sql(
      `update chat_plans
       set plan_started_at = now(),
           plan_expires_at = now() + ($2::text || ' days')::interval,
           tokens_used = 0,
           input_tokens = 0,
           output_tokens = 0,
           cost_usd = 0,
           reserved = 0,
           updated_at = now()
       where email = $1`,
      [email, String(PLAN_DAYS)],
    );
  }
  return readPlan(email);
}

export async function activateCapturedPayment(email: string, paymentId: string): Promise<PlanStatus> {
  const used = await sql<{ email: string; status: string }>(
    "select email, status from chat_payments where payment_id = $1",
    [paymentId],
  );
  if (used[0] && used[0].email !== email) throw new Error("This payment is already used.");
  if (used[0]?.status === "paid") return readPlan(email);

  const orderId = `qr_${paymentId}`;
  await sql(
    `insert into chat_payments (order_id, email, amount_paise, status)
     values ($1, $2, $3, 'created')
     on conflict (order_id) do nothing`,
    [orderId, email, PLAN_PRICE_PAISE],
  );
  return activateWeek(email, orderId, paymentId);
}

export async function saveOwnerCode(email: string, codeHash: string): Promise<void> {
  if (!isOwnerEmail(email)) throw new Error("Owner access is not available.");
  await ensurePlan(email);
  await sql(
    `update chat_plans
     set owner_code_hash = $2,
         owner_code_expires_at = now() + interval '10 minutes',
         updated_at = now()
     where email = $1`,
    [email, codeHash],
  );
}

export async function verifyOwnerCode(email: string, codeHash: string): Promise<PlanStatus> {
  if (!isOwnerEmail(email)) throw new Error("Owner access is not available.");
  await ensurePlan(email);
  const rows = await sql<{ email: string }>(
    `update chat_plans
     set owner_verified_at = now(),
         owner_code_hash = null,
         owner_code_expires_at = null,
         updated_at = now()
     where email = $1
       and owner_code_hash = $2
       and owner_code_expires_at > now()
     returning email`,
    [email, codeHash],
  );
  if (!rows[0]) throw new Error("That code did not match.");
  return readPlan(email);
}
