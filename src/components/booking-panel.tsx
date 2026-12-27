"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useLocale } from "@/components/locale-provider";

export type BookingView = {
  id: string;
  account_name: string;
  email: string;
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
  amount_inr: number | null;
  due_status: string | null;
};

function isBangalorePlace(place: string): boolean {
  const name = place.trim().toLowerCase();
  return name === "bangalore" || name === "bengaluru" || name.startsWith("bangalore,") || name.startsWith("bengaluru,");
}

export function BookingRequestForm({
  eventId,
  eventTitle,
  eventDate,
  windowLabel,
  placeName,
  kundliName,
}: {
  eventId: string;
  eventTitle: string;
  eventDate: string;
  windowLabel: string;
  placeName: string;
  kundliName: string;
}) {
  const { tx } = useLocale();
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState("");
  const [expectedTime, setExpectedTime] = useState("");
  const [visitAddress, setVisitAddress] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const bangalore = isBangalorePlace(placeName);

  if (!bangalore) {
    return <p className="mt-3 text-sm leading-6 text-[#d9cbb8]">{tx("bookingBangaloreOnly")}</p>;
  }

  if (!open) {
    return (
      <div className="mt-3 space-y-2">
        <Button
          type="button"
          variant="outline"
          className="h-11 w-full border-[#d4b483]/40 bg-transparent text-[#f7f1e8]"
          onClick={() => setOpen(true)}
        >
          {tx("bookingAsk")}
        </Button>
        {message ? <p className="text-sm text-[#d9cbb8]">{message}</p> : null}
      </div>
    );
  }

  return (
    <form
      className="mt-3 space-y-2"
      onSubmit={(event) => {
        event.preventDefault();
        setBusy(true);
        setMessage("");
        void fetch("/api/bookings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "request",
            eventId,
            eventDate,
            windowLabel,
            placeName,
            kundliName,
            phone,
            expectedTime,
            visitAddress,
            note,
          }),
        })
          .then(async (response) => {
            const payload = (await response.json()) as { error?: string; mailed?: boolean };
            if (!response.ok) {
              setMessage(payload.error || tx("bookingFailed"));
              return;
            }
            setMessage(payload.mailed ? tx("bookingSent") : tx("bookingSaved"));
            setOpen(false);
            window.dispatchEvent(new Event("grahalipi-bookings"));
          })
          .catch(() => setMessage(tx("bookingFailed")))
          .finally(() => setBusy(false));
      }}
    >
      <p className="text-sm text-[#d9cbb8]">
        {eventTitle} · {eventDate} · {windowLabel}
      </p>
      <Input
        value={phone}
        onChange={(event) => setPhone(event.target.value)}
        placeholder={tx("bookingPhone")}
        className="h-11 border-[#d4b483]/30 bg-[#1a1424] text-[#f4efe6]"
      />
      <p className="text-sm text-[#d9cbb8]">{tx("bookingAddress")}</p>
      <Textarea
        value={visitAddress}
        onChange={(event) => setVisitAddress(event.target.value)}
        placeholder={tx("bookingAddressHint")}
        required
        className="min-h-20 border-[#d4b483]/30 bg-[#1a1424] text-[#f4efe6]"
      />
      <p className="text-sm text-[#d9cbb8]">{tx("bookingTime")}</p>
      <Input
        type="time"
        value={expectedTime}
        onChange={(event) => setExpectedTime(event.target.value)}
        aria-label={tx("bookingTime")}
        required
        className="h-11 border-[#d4b483]/30 bg-[#1a1424] text-[#f4efe6]"
      />
      <Input
        value={note}
        onChange={(event) => setNote(event.target.value)}
        placeholder={tx("bookingNote")}
        className="h-11 border-[#d4b483]/30 bg-[#1a1424] text-[#f4efe6]"
      />
      <Button type="submit" disabled={busy} className="h-11 w-full bg-[#d4b483] text-[#1a1424] hover:bg-[#e4c89a]">
        {busy ? tx("bookingSending") : tx("bookingSend")}
      </Button>
      {message ? <p className="text-sm text-[#d9cbb8]">{message}</p> : null}
    </form>
  );
}

export function MyBookings() {
  const { tx } = useLocale();
  const [bookings, setBookings] = useState<BookingView[]>([]);

  useEffect(() => {
    function load() {
      void fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "list" }),
      })
        .then(async (response) => {
          const payload = (await response.json()) as { bookings?: BookingView[]; owner?: boolean };
          if (response.ok && payload.bookings && !payload.owner) setBookings(payload.bookings);
        })
        .catch(() => undefined);
    }
    load();
    window.addEventListener("grahalipi-bookings", load);
    return () => window.removeEventListener("grahalipi-bookings", load);
  }, []);

  if (bookings.length === 0) return null;
  return (
    <div className="space-y-2">
      <p className="text-sm text-[#d4b483]">{tx("bookingMine")}</p>
      {bookings.map((booking) => (
        <article key={booking.id} className="naksha-card rounded-2xl p-3 text-sm leading-6">
          <p>
            {booking.event_title} · {booking.event_date}
          </p>
          <p className="text-[#d9cbb8]">
            {booking.visit_address || booking.place_name} · {booking.expected_time || "—"} · {booking.status}
          </p>
        </article>
      ))}
    </div>
  );
}

export function OwnerBookings() {
  const { tx } = useLocale();
  const [bookings, setBookings] = useState<BookingView[]>([]);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    void fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "list" }),
    })
      .then(async (response) => {
        const payload = (await response.json()) as { bookings?: BookingView[]; owner?: boolean };
        if (response.ok && payload.owner && payload.bookings) setBookings(payload.bookings);
      })
      .catch(() => undefined);
  }, []);

  async function act(body: Record<string, string | number>) {
    const response = await fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const payload = (await response.json()) as { bookings?: BookingView[] };
    if (response.ok && payload.bookings) setBookings(payload.bookings);
  }

  return (
    <section className="space-y-3">
      <h2 className="font-heading text-2xl">{tx("bookingOwnerTitle")}</h2>
      {bookings.length === 0 ? <p className="text-sm text-[#d9cbb8]">{tx("bookingOwnerEmpty")}</p> : null}
      {bookings.map((booking) => (
        <article key={booking.id} className="naksha-card space-y-2 rounded-2xl p-4 text-sm leading-6">
          <p className="font-medium">
            {booking.event_title} · {booking.event_date}
          </p>
          <p className="text-[#d9cbb8]">
            {booking.account_name} · {booking.email} · {booking.phone}
          </p>
          <p className="text-[#d9cbb8]">
            {booking.kundli_name} · {booking.place_name} · {booking.window_label || "—"}
            {booking.expected_time ? ` · ${booking.expected_time}` : ""}
          </p>
          {booking.visit_address ? <p>{booking.visit_address}</p> : null}
          {booking.event_language ? <p>{booking.event_language}</p> : null}
          {booking.event_details ? <p>{booking.event_details}</p> : null}
          {booking.note ? <p>{booking.note}</p> : null}
          <p>{booking.status}</p>
          {booking.status === "requested" ? (
            <div className="space-y-2">
              <Input value={amount} onChange={(event) => setAmount(event.target.value)} placeholder={tx("bookingDue")} className="h-11 border-[#d4b483]/30 bg-[#1a1424] text-[#f4efe6]" />
              <Input value={note} onChange={(event) => setNote(event.target.value)} placeholder={tx("bookingOwnerNote")} className="h-11 border-[#d4b483]/30 bg-[#1a1424] text-[#f4efe6]" />
              <div className="flex gap-2">
                <Button
                  type="button"
                  className="h-11 flex-1 bg-[#d4b483] text-[#1a1424]"
                  onClick={() =>
                    void act({
                      action: "confirm",
                      id: booking.id,
                      amountInr: Number(amount),
                      ownerNote: note,
                    })
                  }
                >
                  {tx("bookingConfirm")}
                </Button>
                <Button type="button" variant="outline" className="h-11 flex-1 border-[#d4b483]/40 bg-transparent text-[#f7f1e8]" onClick={() => void act({ action: "decline", id: booking.id, ownerNote: note })}>
                  {tx("bookingDecline")}
                </Button>
              </div>
            </div>
          ) : null}
          {booking.status === "confirmed" ? (
            <div className="flex gap-2">
              {booking.due_status === "unpaid" ? (
                <Button type="button" className="h-11 flex-1 bg-[#d4b483] text-[#1a1424]" onClick={() => void act({ action: "received", id: booking.id })}>
                  {tx("bookingReceived", { amount: booking.amount_inr ?? 0 })}
                </Button>
              ) : null}
              <Button type="button" variant="outline" className="h-11 flex-1 border-[#d4b483]/40 bg-transparent text-[#f7f1e8]" onClick={() => void act({ action: "complete", id: booking.id })}>
                {tx("bookingComplete")}
              </Button>
            </div>
          ) : null}
        </article>
      ))}
    </section>
  );
}
