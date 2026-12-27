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
