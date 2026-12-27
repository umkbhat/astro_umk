import { createHmac, timingSafeEqual } from "node:crypto";
import { PLAN_PRICE_PAISE } from "@/lib/plan";

export function razorpayConfigured(): boolean {
  return Boolean(process.env.RAZORPAY_KEY_ID?.trim() && process.env.RAZORPAY_KEY_SECRET?.trim());
}

function credentials(): { keyId: string; keySecret: string } {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() ?? "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() ?? "";
  if (!keyId || !keySecret) throw new Error("Razorpay is not configured.");
  return { keyId, keySecret };
}

export async function createWeekOrder(email: string): Promise<{ orderId: string; keyId: string; amount: number }> {
  const { keyId, keySecret } = credentials();
  const receipt = `naksha_${Date.now()}`.slice(0, 40);
  const response = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: PLAN_PRICE_PAISE,
      currency: "INR",
      receipt,
      notes: { email, plan: "week" },
    }),
  });
  const payload = (await response.json()) as { id?: string; error?: { description?: string } };
  if (!response.ok || !payload.id) {
    throw new Error(payload.error?.description || "Could not start payment.");
  }
  return { orderId: payload.id, keyId, amount: PLAN_PRICE_PAISE };
}

export function validPaymentSignature(orderId: string, paymentId: string, signature: string): boolean {
  const { keySecret } = credentials();
  const expected = createHmac("sha256", keySecret).update(`${orderId}|${paymentId}`).digest("hex");
  const left = Buffer.from(expected);
  const right = Buffer.from(signature);
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function paymentMatchesOrder(orderId: string, paymentId: string): Promise<boolean> {
  const { keyId, keySecret } = credentials();
  const response = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
    headers: {
      Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
    },
  });
  if (!response.ok) return false;
  let payload = (await response.json()) as {
    order_id?: string;
    amount?: number;
    currency?: string;
    status?: string;
  };
  if (payload.status === "authorized" && payload.order_id === orderId && payload.amount === PLAN_PRICE_PAISE) {
    const captured = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/capture`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ amount: PLAN_PRICE_PAISE, currency: "INR" }),
    });
    if (!captured.ok) return false;
    payload = (await captured.json()) as typeof payload;
  }
  return payload.order_id === orderId && payload.amount === PLAN_PRICE_PAISE && payload.currency === "INR" && payload.status === "captured";
}

type RazorpayPayment = {
  id?: string;
  amount?: number;
  currency?: string;
  status?: string;
  amount_refunded?: number;
  created_at?: number;
  email?: string | null;
  notes?: { email?: string } | [];
  acquirer_data?: { rrn?: string };
};

export type PaymentCheck =
  | { ok: true; paymentId: string }
  | { ok: false; reason: "missing" | "amount" | "unpaid" };

function authHeader(): string {
  const { keyId, keySecret } = credentials();
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`;
}

export function paymentUnlocksWeek(payment: RazorpayPayment): PaymentCheck {
  if (!payment.id) return { ok: false, reason: "missing" };
  if (payment.currency !== "INR" || payment.amount !== PLAN_PRICE_PAISE) {
    return { ok: false, reason: "amount" };
  }
  if (payment.status !== "captured" || (payment.amount_refunded ?? 0) > 0) {
    return { ok: false, reason: "unpaid" };
  }
  return { ok: true, paymentId: payment.id };
}

export async function createWeekQr(email: string): Promise<{ qrId: string; imageUrl: string }> {
  const closeBy = Math.floor(Date.now() / 1000) + 30 * 60;
  const response = await fetch("https://api.razorpay.com/v1/payments/qr_codes", {
    method: "POST",
    headers: {
      Authorization: authHeader(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      type: "upi_qr",
      name: "Grahalipi week",
      usage: "single_use",
      fixed_amount: true,
      payment_amount: PLAN_PRICE_PAISE,
      description: "Grahalipi chat for 1 week",
      close_by: closeBy,
      notes: { email, plan: "week" },
    }),
  });
  const payload = (await response.json()) as { id?: string; image_url?: string; error?: { description?: string } };
  if (!response.ok || !payload.id || !payload.image_url) {
    throw new Error(payload.error?.description || "Could not create a QR code.");
  }
  return { qrId: payload.id, imageUrl: payload.image_url };
}

export async function findQrPayment(qrId: string): Promise<PaymentCheck> {
  const response = await fetch(
    `https://api.razorpay.com/v1/payments/qr_codes/${encodeURIComponent(qrId)}/payments?count=10`,
    { headers: { Authorization: authHeader() } },
  );
  if (!response.ok) return { ok: false, reason: "missing" };
  const payload = (await response.json()) as { items?: RazorpayPayment[] };
  const items = payload.items ?? [];
  const captured = items.find((item) => paymentUnlocksWeek(item).ok);
  if (captured) return paymentUnlocksWeek(captured);
  const wrongAmount = items.find((item) => item.id && item.amount !== PLAN_PRICE_PAISE);
  if (wrongAmount) return { ok: false, reason: "amount" };
  return { ok: false, reason: "missing" };
}

export async function findPaymentByReference(reference: string): Promise<PaymentCheck> {
  const value = reference.trim();
  if (/^pay_[A-Za-z0-9]+$/.test(value)) {
    const response = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(value)}`, {
      headers: { Authorization: authHeader() },
    });
    if (!response.ok) return { ok: false, reason: "missing" };
    return paymentUnlocksWeek((await response.json()) as RazorpayPayment);
  }

  const utr = value.replace(/\s+/g, "");
  if (!/^\d{8,22}$/.test(utr)) return { ok: false, reason: "missing" };

  const from = Math.floor(Date.now() / 1000) - 2 * 24 * 60 * 60;
  for (let skip = 0; skip < 300; skip += 100) {
    const response = await fetch(
      `https://api.razorpay.com/v1/payments?from=${from}&count=100&skip=${skip}`,
      { headers: { Authorization: authHeader() } },
    );
    if (!response.ok) return { ok: false, reason: "missing" };
    const payload = (await response.json()) as { items?: RazorpayPayment[] };
    const items = payload.items ?? [];
    const match = items.find((item) => item.acquirer_data?.rrn === utr);
    if (match) return paymentUnlocksWeek(match);
    if (items.length < 100) break;
  }
  return { ok: false, reason: "missing" };
}

export async function paymentTiedToAccount(paymentId: string, email: string, qrIds: string[]): Promise<boolean> {
  const response = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
    headers: { Authorization: authHeader() },
  });
  if (response.ok) {
    const payment = (await response.json()) as RazorpayPayment;
    const noteEmail = payment.notes && !Array.isArray(payment.notes) ? payment.notes.email : "";
    if ((payment.email ?? "").trim().toLowerCase() === email || (noteEmail ?? "").trim().toLowerCase() === email) {
      return true;
    }
  }
  for (const qrId of qrIds) {
    const payments = await fetch(
      `https://api.razorpay.com/v1/payments/qr_codes/${encodeURIComponent(qrId)}/payments?count=10`,
      { headers: { Authorization: authHeader() } },
    );
    if (!payments.ok) continue;
    const payload = (await payments.json()) as { items?: RazorpayPayment[] };
    if ((payload.items ?? []).some((item) => item.id === paymentId)) return true;
  }
  return false;
}
