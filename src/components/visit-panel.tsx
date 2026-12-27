"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useLocale } from "@/components/locale-provider";
import type { BookingView } from "@/components/booking-panel";

export function VisitPanel() {
  const { tx } = useLocale();
  const [eventName, setEventName] = useState("");
  const [details, setDetails] = useState("");
  const [forName, setForName] = useState("");
  const [date, setDate] = useState("");
  const [expectedTime, setExpectedTime] = useState("");
  const [visitAddress, setVisitAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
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
          if (!response.ok || !payload.bookings || payload.owner) return;
          setBookings(payload.bookings.filter((booking) => booking.event_id === "visit-enquiry"));
        })
        .catch(() => undefined);
    }
    load();
    window.addEventListener("grahalipi-bookings", load);
    return () => window.removeEventListener("grahalipi-bookings", load);
  }, []);

  return (
    <section className="space-y-4">
      <div>
        <p className="text-[11px] tracking-[0.16em] text-[#d4b483] uppercase">{tx("visit")}</p>
        <h2 className="mt-1 font-heading text-3xl">{tx("visitTitle")}</h2>
        <p className="mt-2 text-sm leading-6 text-[#d9cbb8]">{tx("visitLead")}</p>
      </div>

      <form
        className="naksha-card space-y-3 rounded-3xl p-4"
        onSubmit={(event) => {
          event.preventDefault();
          setBusy(true);
          setMessage("");
          void fetch("/api/bookings", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "request",
              eventId: "visit-enquiry",
              eventName,
              details,
              eventDate: date,
              expectedTime,
              windowLabel: "Priest visit",
              placeName: "Bengaluru",
              visitAddress,
              kundliName: forName,
              phone,
              note,
            }),
          })
            .then(async (response) => {
              const payload = (await response.json()) as { error?: string; mailed?: boolean };
              if (!response.ok) {
                setMessage(payload.error || tx("bookingFailed"));
                return;
              }
              setMessage(payload.mailed ? tx("visitSent") : tx("visitSaved"));
              setEventName("");
              setDetails("");
              setForName("");
              setDate("");
              setExpectedTime("");
              setVisitAddress("");
              setPhone("");
              setNote("");
              window.dispatchEvent(new Event("grahalipi-bookings"));
            })
            .catch(() => setMessage(tx("bookingFailed")))
            .finally(() => setBusy(false));
        }}
      >
        <div className="space-y-1">
          <Label htmlFor="visit-event" className="text-[#d9cbb8]">{tx("visitEvent")}</Label>
          <Input
            id="visit-event"
            value={eventName}
            onChange={(event) => setEventName(event.target.value)}
            required
            className="h-11 border-[#d4b483]/30 bg-[#1a1424] text-[#f4efe6]"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="visit-details" className="text-[#d9cbb8]">{tx("visitDetails")}</Label>
          <Textarea
            id="visit-details"
            value={details}
            onChange={(event) => setDetails(event.target.value)}
            required
            className="min-h-24 border-[#d4b483]/30 bg-[#1a1424] text-[#f4efe6]"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="visit-for" className="text-[#d9cbb8]">{tx("visitFor")}</Label>
          <Input
            id="visit-for"
            value={forName}
            onChange={(event) => setForName(event.target.value)}
            required
            className="h-11 border-[#d4b483]/30 bg-[#1a1424] text-[#f4efe6]"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="visit-date" className="text-[#d9cbb8]">{tx("visitDate")}</Label>
          <Input
            id="visit-date"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            required
            className="h-11 border-[#d4b483]/30 bg-[#1a1424] text-[#f4efe6]"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="visit-time" className="text-[#d9cbb8]">{tx("bookingTime")}</Label>
          <Input
            id="visit-time"
            type="time"
            value={expectedTime}
            onChange={(event) => setExpectedTime(event.target.value)}
            required
            className="h-11 border-[#d4b483]/30 bg-[#1a1424] text-[#f4efe6]"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="visit-place" className="text-[#d9cbb8]">{tx("bookingAddress")}</Label>
          <Textarea
            id="visit-place"
            value={visitAddress}
            onChange={(event) => setVisitAddress(event.target.value)}
            placeholder={tx("bookingAddressHint")}
            required
            className="min-h-20 border-[#d4b483]/30 bg-[#1a1424] text-[#f4efe6]"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="visit-phone" className="text-[#d9cbb8]">{tx("bookingPhone")}</Label>
          <Input
            id="visit-phone"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            required
            className="h-11 border-[#d4b483]/30 bg-[#1a1424] text-[#f4efe6]"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="visit-note" className="text-[#d9cbb8]">{tx("visitNote")}</Label>
          <Input
            id="visit-note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className="h-11 border-[#d4b483]/30 bg-[#1a1424] text-[#f4efe6]"
          />
        </div>
        <Button type="submit" disabled={busy} className="h-11 w-full bg-[#d4b483] text-[#1a1424] hover:bg-[#e4c89a]">
          {busy ? tx("bookingSending") : tx("visitSend")}
        </Button>
        {message ? <p className="text-sm text-[#d9cbb8]">{message}</p> : null}
      </form>

      <div className="space-y-2">
        <p className="text-sm text-[#d4b483]">{tx("visitMine")}</p>
        {bookings.length === 0 ? <p className="text-sm text-[#d9cbb8]">{tx("visitEmpty")}</p> : null}
        {bookings.map((booking) => (
          <article key={booking.id} className="naksha-card rounded-2xl p-3 text-sm leading-6">
            <p>
              {booking.event_title} · {booking.event_date}
              {booking.expected_time ? ` · ${booking.expected_time}` : ""}
            </p>
            {booking.event_details ? <p>{booking.event_details}</p> : null}
            <p className="text-[#d9cbb8]">
              {booking.visit_address || booking.place_name} · {booking.status}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
