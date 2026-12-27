import { emailForSession, ownerInbox, ownerVerified, readPlan } from "@/lib/plan";
import { sql } from "@/lib/db";
import { mailConfigured, sendBookingReceipt, sendBookingRequest, sendPriestDetails, type BookingMail } from "@/lib/mail";
import { MUHURTA_EVENTS } from "@/lib/jyotish/muhurta";
import { sessionToken, takeLimit, visitorId, withVisitorCookie } from "@/lib/rate-limit";

const STATUSES = ["requested", "confirmed", "declined", "completed", "cancelled"] as const;

type BookingRow = {
  id: string;
  email: string;
  account_name: string;
  kundli_name: string;
  event_id: string;
  event_title: string;
  event_date: string;
  window_label: string;
  place_name: string;
  phone: string;
  note: string;
  status: string;
  priest_name: string | null;
  priest_phone: string | null;
  priest_shared_at: string | Date | null;
  owner_note: string | null;
  created_at: string | Date;
  amount_inr: number | null;
  due_status: string | null;
  due_id: string | null;
};

function refuseCrossSite(request: Request): Response | null {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") {
    return Response.json({ error: "This request was blocked." }, { status: 403 });
  }
  return null;
}

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function validPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 8 && digits.length <= 15 && phone.length <= 20;
}

function mailDetails(row: BookingRow): BookingMail {
  return {
    requestId: row.id,
    accountName: row.account_name,
    accountEmail: row.email,
    kundliName: row.kundli_name,
    eventTitle: row.event_title,
    eventDate: row.event_date,
    windowLabel: row.window_label,
    placeName: row.place_name,
    phone: row.phone,
    note: row.note,
  };
}

async function listBookings(email: string, owner: boolean): Promise<BookingRow[]> {
  if (owner) {
    return sql<BookingRow>(
      `select b.*, d.id as due_id, d.amount_inr, d.status as due_status
       from booking_requests b
       left join priest_dues d on d.booking_id = b.id
       order by b.created_at desc
       limit 100`,
    );
  }
  const rows = await sql<BookingRow>(
    `select b.*, d.id as due_id, d.amount_inr, d.status as due_status
     from booking_requests b
     left join priest_dues d on d.booking_id = b.id
     where b.email = $1
     order by b.created_at desc
     limit 20`,
    [email],
  );
  return rows.map((row) => ({
    ...row,
    priest_name: row.priest_shared_at ? row.priest_name : null,
    priest_phone: row.priest_shared_at ? row.priest_phone : null,
    amount_inr: null,
    due_status: null,
    due_id: null,
    owner_note: null,
  }));
}

export async function POST(request: Request) {
  const blocked = refuseCrossSite(request);
  if (blocked) return blocked;

  const visitor = visitorId(request);
  const reply = (body: unknown, status = 200) =>
    withVisitorCookie(Response.json(body, { status }), request, visitor.id, visitor.fresh);

  if ((await takeLimit(`booking:${visitor.id}`, 12, 10)) || (await takeLimit("booking:all", 80, 10))) {
    return reply({ error: "Too many tries. Wait a few minutes and try again." }, 429);
  }

  const email = await emailForSession(sessionToken(request));
  if (!email) return reply({ error: "Sign up to request a booking." }, 401);

  let body: {
    action?: string;
    eventId?: string;
    eventDate?: string;
    windowLabel?: string;
    placeName?: string;
    kundliName?: string;
    phone?: string;
    note?: string;
    id?: string;
    priestName?: string;
    priestPhone?: string;
    amountInr?: number;
    ownerNote?: string;
    status?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return reply({ error: "Could not read this booking." }, 400);
  }

  const owner = await ownerVerified(email);

  if (body.action === "list") {
    return reply({ bookings: await listBookings(email, owner), owner });
  }

  if (body.action === "request") {
    const plan = await readPlan(email);
    if (!plan.paid) return reply({ error: "Booking requests are included with the ₹99 month." }, 402);
    const event = MUHURTA_EVENTS.find((item) => item.id === body.eventId);
    const eventDate = clean(body.eventDate, 10);
    const placeName = clean(body.placeName, 80);
    const kundliName = clean(body.kundliName, 80);
    const phone = clean(body.phone, 20);
    const note = clean(body.note, 400);
    const windowLabel = clean(body.windowLabel, 80);
    if (!event || !/^\d{4}-\d{2}-\d{2}$/.test(eventDate) || !placeName || !kundliName || !validPhone(phone)) {
      return reply({ error: "Enter the event, date, place, and a phone number." }, 400);
    }
    const account = await sql<{ name: string }>("select name from accounts where email = $1", [email]);
    if (!account[0]) return reply({ error: "Sign up to request a booking." }, 401);
    const id = crypto.randomUUID();
    const rows = await sql<BookingRow>(
      `insert into booking_requests
        (id, email, account_name, kundli_name, event_id, event_title, event_date, window_label, place_name, phone, note)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       returning *, null::text as due_id, null::int as amount_inr, null::text as due_status`,
      [id, email, account[0].name, kundliName, event.id, event.title, eventDate, windowLabel, placeName, phone, note],
    );
    const row = rows[0];
    if (!row) return reply({ error: "Could not save this booking." }, 500);
    let mailed = false;
    if (mailConfigured()) {
      try {
        await sendBookingRequest(ownerInbox(), mailDetails(row));
        mailed = true;
      } catch {
        mailed = false;
      }
      try {
        await sendBookingReceipt(email, mailDetails(row));
      } catch {
        // The request is already saved. The family can still see it in the app.
      }
    }
    return reply({ booking: row, mailed });
  }

  if (!owner) return reply({ error: "Owner access is not available." }, 403);

  const id = clean(body.id, 80);
  if (!id) return reply({ error: "Choose a booking." }, 400);

  if (body.action === "confirm") {
    const priestName = clean(body.priestName, 80);
    const priestPhone = clean(body.priestPhone, 20);
    const amount = Number(body.amountInr);
    const ownerNote = clean(body.ownerNote, 400);
    if (!priestName || !validPhone(priestPhone) || !Number.isInteger(amount) || amount < 0 || amount > 100000) {
      return reply({ error: "Enter the priest, phone, and amount due." }, 400);
    }
    const updated = await sql<BookingRow>(
      `update booking_requests
       set status = 'confirmed', priest_name = $2, priest_phone = $3, owner_note = $4, updated_at = now()
       where id = $1 and status = 'requested'
       returning *, null::text as due_id, null::int as amount_inr, null::text as due_status`,
      [id, priestName, priestPhone, ownerNote],
    );
    if (!updated[0]) return reply({ error: "This booking is no longer waiting." }, 409);
    await sql(
      `insert into priest_dues (id, booking_id, priest_name, amount_inr)
       values ($1, $2, $3, $4)`,
      [crypto.randomUUID(), id, priestName, amount],
    );
    return reply({ bookings: await listBookings(email, true), owner: true });
  }

  if (body.action === "decline") {
    const updated = await sql(
      `update booking_requests
       set status = 'declined', owner_note = $2, updated_at = now()
       where id = $1 and status = 'requested'
       returning id`,
      [id, clean(body.ownerNote, 400)],
    );
    if (!updated[0]) return reply({ error: "This booking is no longer waiting." }, 409);
    return reply({ bookings: await listBookings(email, true), owner: true });
  }

  if (body.action === "share") {
    const rows = await sql<BookingRow>(
      `select b.*, null::text as due_id, null::int as amount_inr, null::text as due_status
       from booking_requests b
       where b.id = $1 and b.status = 'confirmed'`,
      [id],
    );
    const row = rows[0];
    if (!row?.priest_name || !row.priest_phone) {
      return reply({ error: "Confirm the priest before sharing their details." }, 409);
    }
    let mailed = false;
    if (mailConfigured()) {
      try {
        await sendPriestDetails(row.email, {
          ...mailDetails(row),
          priestName: row.priest_name,
          priestPhone: row.priest_phone,
        });
        mailed = true;
      } catch {
        return reply({ error: "Could not email the priest details. Try again." }, 502);
      }
    }
    await sql("update booking_requests set priest_shared_at = now(), updated_at = now() where id = $1", [id]);
    return reply({ bookings: await listBookings(email, true), owner: true, mailed });
  }

  if (body.action === "received") {
    const updated = await sql(
      `update priest_dues
       set status = 'received', received_at = now()
       where booking_id = $1 and status = 'unpaid'
       returning id`,
      [id],
    );
    if (!updated[0]) return reply({ error: "No unpaid amount is waiting for this booking." }, 409);
    return reply({ bookings: await listBookings(email, true), owner: true });
  }

  if (body.action === "complete") {
    const status = body.status === "cancelled" ? "cancelled" : "completed";
    if (!STATUSES.includes(status)) return reply({ error: "Unknown request." }, 400);
    const updated = await sql(
      `update booking_requests
       set status = $2, updated_at = now()
       where id = $1 and status = 'confirmed'
       returning id`,
      [id, status],
    );
    if (!updated[0]) return reply({ error: "Confirm this booking before closing it." }, 409);
    return reply({ bookings: await listBookings(email, true), owner: true });
  }

  return reply({ error: "Unknown request." }, 400);
}
