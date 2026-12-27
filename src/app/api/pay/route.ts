import { normalizeEmail, validEmail } from "@/lib/account";
import { sql } from "@/lib/db";
import { accountExists, activateWeek, PLAN_PRICE_PAISE } from "@/lib/plan";
import { createWeekOrder, paymentMatchesOrder, razorpayConfigured, validPaymentSignature } from "@/lib/razorpay";
import { takeLimit, visitorId, withVisitorCookie } from "@/lib/rate-limit";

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
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return reply({ error: "Payment could not be started." }, 400);
  }

  const email = normalizeEmail(body.email ?? "");
  if (!validEmail(email) || !(await accountExists(email))) {
    return reply({ error: "Sign up to pay." }, 401);
  }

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
      return reply(await activateWeek(email, orderId, paymentId));
    } catch {
      return reply({ error: "Payment could not be completed." }, 400);
    }
  }

  return reply({ error: "Unknown request." }, 400);
}
