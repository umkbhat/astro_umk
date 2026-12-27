import { emailForSession, ownerInbox, ownerVerified, readPlan } from "@/lib/plan";
import { sql } from "@/lib/db";
import { mailConfigured, sendBookingReceipt, sendBookingRequest, type BookingMail } from "@/lib/mail";
import { epujaById } from "@/lib/epuja";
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
  event_language: string;
  event_details: string;
  expected_time: string;
  visit_address: string;
  status: string;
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

function isBangalore(place: string): boolean {
  const name = place.trim().toLowerCase();
  return name === "bangalore" || name === "bengaluru" || name.startsWith("bangalore,") || name.startsWith("bengaluru,");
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
    language: row.event_language,
    details: row.event_details,
    expectedTime: row.expected_time,
    visitAddress: row.visit_address,
  };
}

const BOOKING_COLUMNS = `b.id, b.email, b.account_name, b.kundli_name, b.event_id, b.event_title, b.event_date,
  b.window_label, b.place_name, b.phone, b.note, b.event_language, b.event_details, b.expected_time, b.visit_address, b.status, b.owner_note, b.created_at`;

async function listBookings(email: string, owner: boolean): Promise<BookingRow[]> {
  if (owner) {
    return sql<BookingRow>(
      `select ${BOOKING_COLUMNS}, d.id as due_id, d.amount_inr, d.status as due_status
       from booking_requests b
       left join priest_dues d on d.booking_id = b.id
       order by b.created_at desc
       limit 100`,
    );
  }
  const rows = await sql<BookingRow>(
    `select ${BOOKING_COLUMNS}, d.id as due_id, d.amount_inr, d.status as due_status
     from booking_requests b
     left join priest_dues d on d.booking_id = b.id
     where b.email = $1
     order by b.created_at desc
     limit 20`,
    [email],
  );
  return rows.map((row) => ({
    ...row,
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
    eventName?: string;
    language?: string;
    details?: string;
    expectedTime?: string;
    visitAddress?: string;
    id?: string;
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
    const epuja = epujaById(clean(body.eventId, 40));
    const visit = clean(body.eventId, 40) === "visit-enquiry";
    const muhurta = MUHURTA_EVENTS.find((item) => item.id === body.eventId);
    const event = epuja ?? (visit ? { id: "visit-enquiry", title: "Priest visit" } : muhurta);
    if (!epuja && !visit) {
      const plan = await readPlan(email);
      if (!plan.paid) return reply({ error: "Booking requests are included with the ₹99 month." }, 402);
    }
    const eventDate = clean(body.eventDate, 10);
    const placeName = visit ? "Bengaluru" : clean(body.placeName, epuja ? 300 : 80);
    const visitAddress = epuja ? placeName : clean(body.visitAddress, 300);
    const kundliName = clean(body.kundliName, 80);
    const phone = clean(body.phone, 20);
    const note = clean(body.note, 400);
    const eventName = epuja || visit ? clean(body.eventName, 120) : event?.title ?? "";
    const language = epuja ? clean(body.language, 40) : "";
    const details = epuja || visit ? clean(body.details, 800) : "";
    const windowLabel = epuja ? "E-Puja" : visit ? "Priest visit" : clean(body.windowLabel, 80);
    const expectedTime = clean(body.expectedTime, 5);
    if (!event || !/^\d{4}-\d{2}-\d{2}$/.test(eventDate) || !placeName || !kundliName || !validPhone(phone)) {
      return reply({ error: "Enter the event, date, place, and a phone number." }, 400);
    }
    if (!/^\d{2}:\d{2}$/.test(expectedTime)) {
      return reply({ error: "Enter the expected time." }, 400);
    }
    if (visitAddress.length < 8) {
      return reply({ error: epuja ? "Enter the exact location." : "Enter the exact location for the priest visit." }, 400);
    }
    if (!epuja && !isBangalore(placeName)) {
      return reply({ error: "In-person priest visits are available in Bangalore only." }, 400);
    }
    if (epuja && (!eventName || !language || !details)) {
      return reply({ error: "Enter the language, event name, and exact details." }, 400);
    }
    if (visit && (!eventName || !details)) {
      return reply({ error: "Enter the pooja name and the exact details." }, 400);
    }
    const account = await sql<{ name: string }>("select name from accounts where email = $1", [email]);
    if (!account[0]) return reply({ error: "Sign up to request a booking." }, 401);
    const id = crypto.randomUUID();
    const rows = await sql<BookingRow>(
      `insert into booking_requests
        (id, email, account_name, kundli_name, event_id, event_title, event_date, window_label, place_name, phone, note, event_language, event_details, expected_time, visit_address)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
       returning id, email, account_name, kundli_name, event_id, event_title, event_date, window_label, place_name, phone, note, event_language, event_details, expected_time, visit_address, status, owner_note, created_at, null::text as due_id, null::int as amount_inr, null::text as due_status`,
      [id, email, account[0].name, kundliName, event.id, eventName, eventDate, windowLabel, placeName, phone, note, language, details, expectedTime, visitAddress],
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
    const amount = Number(body.amountInr);
    const ownerNote = clean(body.ownerNote, 400);
    if (!Number.isInteger(amount) || amount < 0 || amount > 100000) {
      return reply({ error: "Enter the amount due." }, 400);
    }
    const updated = await sql<BookingRow>(
      `update booking_requests
       set status = 'confirmed', owner_note = $2, updated_at = now()
       where id = $1 and status = 'requested'
       returning *, null::text as due_id, null::int as amount_inr, null::text as due_status`,
      [id, ownerNote],
    );
    if (!updated[0]) return reply({ error: "This booking is no longer waiting." }, 409);
    await sql(
      `insert into priest_dues (id, booking_id, priest_name, amount_inr)
       values ($1, $2, $3, $4)`,
      [crypto.randomUUID(), id, "", amount],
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
