import { sql } from "@/lib/db";
import { activateCapturedPayment, activateWeek, emailForSession, PLAN_PRICE_PAISE } from "@/lib/plan";
import {
  createWeekOrder,
  createWeekQr,
  findPaymentByReference,
  findQrPayment,
  paymentTiedToAccount,
  paymentMatchesOrder,
  razorpayConfigured,
  validPaymentSignature,
} from "@/lib/razorpay";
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

  if ((await takeLimit(`pay:${visitor.id}`, 8, 10)) || (await takeLimit("pay:all", 80, 10))) {
    return reply({ error: "Too many tries. Wait a few minutes and try again." }, 429);
  }

  let body: {
    action?: string;
    email?: string;
    orderId?: string;
    paymentId?: string;
    signature?: string;
    qrId?: string;
    reference?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return reply({ error: "Payment could not be started." }, 400);
  }

  const email = await emailForSession(sessionToken(request));
  if (!email) return reply({ error: "Sign up to pay." }, 401);

  if (body.action === "order") {
    if (!razorpayConfigured()) return reply({ error: "Payment is not connected yet." }, 503);
    try {
      const order = await createWeekOrder(email);
      await sql(
        `insert into chat_payments (order_id, email, amount_paise, status)
         values ($1, $2, $3, 'created')`,
        [order.orderId, email, PLAN_PRICE_PAISE],
      );
      return reply(order);
    } catch {
      return reply({ error: "Payment could not be started." }, 502);
    }
  }

  if (body.action === "verify") {
    const orderId = (body.orderId ?? "").trim();
    const paymentId = (body.paymentId ?? "").trim();
    const signature = (body.signature ?? "").trim();
    if (!razorpayConfigured()) return reply({ error: "Payment is not connected yet." }, 503);
    if (!orderId || !paymentId || !signature) return reply({ error: "Payment could not be completed." }, 400);
    if (!validPaymentSignature(orderId, paymentId, signature)) {
      return reply({ error: "Payment could not be completed." }, 400);
    }
    if (!(await paymentMatchesOrder(orderId, paymentId))) {
      return reply({ error: "Payment could not be completed." }, 400);
    }
    try {
      const plan = await activateWeek(email, orderId, paymentId);
      return reply({
        ...plan,
        receipt: { amountInr: 99, paymentId, paidAt: new Date().toISOString(), expiresAt: plan.expiresAt },
      });
    } catch {
      return reply({ error: "Payment could not be completed." }, 400);
    }
  }

  if (body.action === "qr") {
    if (!razorpayConfigured()) return reply({ error: "Payment is not connected yet." }, 503);
    try {
      const qr = await createWeekQr(email);
      await sql("insert into chat_qr_codes (qr_id, email) values ($1, $2)", [qr.qrId, email]);
      return reply(qr);
    } catch {
      return reply({ error: "QR payment could not be started. Use the pay button, or enter the UPI reference after you pay." }, 502);
    }
  }

  if (body.action === "qr-status") {
    const qrId = (body.qrId ?? "").trim();
    if (!razorpayConfigured()) return reply({ error: "Payment is not connected yet." }, 503);
    if (!/^qr_[A-Za-z0-9]+$/.test(qrId)) return reply({ error: "Payment could not be completed." }, 400);
    const owned = await sql<{ email: string }>("select email from chat_qr_codes where qr_id = $1", [qrId]);
    if (!owned[0] || owned[0].email !== email) return reply({ error: "Payment could not be completed." }, 400);
    const check = await findQrPayment(qrId);
    if (!check.ok) {
      if (check.reason === "amount") return reply({ error: "This payment was not ₹99. The week was not started." }, 400);
      return reply({ paid: false });
    }
    try {
      const plan = await activateCapturedPayment(email, check.paymentId);
      return reply({
        ...plan,
        receipt: { amountInr: 99, paymentId: check.paymentId, paidAt: new Date().toISOString(), expiresAt: plan.expiresAt },
      });
    } catch {
      return reply({ error: "Payment could not be completed." }, 400);
    }
  }

  if (body.action === "claim") {
    const reference = (body.reference ?? "").trim();
    if (!razorpayConfigured()) return reply({ error: "Payment is not connected yet." }, 503);
    if (!reference) return reply({ error: "Enter the UPI reference from the payment." }, 400);
    const check = await findPaymentByReference(reference);
    if (!check.ok) {
      if (check.reason === "amount") return reply({ error: "This payment was not ₹99. The week was not started." }, 400);
      if (check.reason === "unpaid") return reply({ error: "Razorpay has not captured this payment yet." }, 400);
      return reply({ error: "No ₹99 payment matched that reference." }, 400);
    }
    const qrRows = await sql<{ qr_id: string }>("select qr_id from chat_qr_codes where email = $1", [email]);
    if (!(await paymentTiedToAccount(check.paymentId, email, qrRows.map((row) => row.qr_id)))) {
      return reply({ error: "This payment is not linked to this account. Pay with the QR shown here, or use the pay button." }, 400);
    }
    try {
      const plan = await activateCapturedPayment(email, check.paymentId);
      return reply({
        ...plan,
        receipt: { amountInr: 99, paymentId: check.paymentId, paidAt: new Date().toISOString(), expiresAt: plan.expiresAt },
      });
    } catch (error) {
      const message = error instanceof Error && error.message.includes("already used")
        ? "This payment is already used."
        : "Payment could not be completed.";
      return reply({ error: message }, 400);
    }
  }

  return reply({ error: "Unknown request." }, 400);
}
