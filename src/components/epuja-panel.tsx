"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useLocale } from "@/components/locale-provider";
import type { BookingView } from "@/components/booking-panel";
import { EPUJA_LANGUAGES, EPUJAS, type EpujaId } from "@/lib/epuja";

export function EpujaPanel() {
  const { tx } = useLocale();
  const [pujaId, setPujaId] = useState<EpujaId>("epuja-ganapati");
  const [eventName, setEventName] = useState("Ganapati puja");
  const [details, setDetails] = useState("");
  const [language, setLanguage] = useState("Kannada");
  const [otherLanguage, setOtherLanguage] = useState("");
  const [forName, setForName] = useState("");
  const [date, setDate] = useState("");
  const [expectedTime, setExpectedTime] = useState("");
  const [placeName, setPlaceName] = useState("");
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
          setBookings(payload.bookings.filter((booking) => booking.event_id.startsWith("epuja-")));
        })
        .catch(() => undefined);
    }
    load();
    window.addEventListener("grahalipi-bookings", load);
    return () => window.removeEventListener("grahalipi-bookings", load);
  }, []);

  const chosenLanguage = language === "Other" ? otherLanguage.trim() : language;

  return (
    <section className="space-y-4">
      <div>
        <p className="text-[11px] tracking-[0.16em] text-[#d4b483] uppercase">{tx("epuja")}</p>
        <h2 className="mt-1 font-heading text-3xl">{tx("epujaTitle")}</h2>
        <p className="mt-2 text-sm leading-6 text-[#d9cbb8]">{tx("epujaLead")}</p>
      </div>

      <div>
        <p className="mb-2 text-sm text-[#d9cbb8]">{tx("epujaChoose")}</p>
        <div className="flex flex-wrap gap-2">
          {EPUJAS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setPujaId(item.id);
                if (item.id !== "epuja-custom") setEventName(item.title);
                else setEventName("");
              }}
              className={`min-h-11 rounded-full px-3.5 py-2 text-sm ${
                pujaId === item.id
                  ? "bg-[#d4b483] text-[#1a1424]"
                  : "border border-[#d4b483]/40 bg-[#1a1424] text-[#f7f1e8]"
              }`}
            >
              {item.title}
            </button>
          ))}
        </div>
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
              eventId: pujaId,
              eventName,
              language: chosenLanguage,
              details,
              eventDate: date,
              expectedTime,
              windowLabel: "E-Puja",
              placeName,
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
              setMessage(payload.mailed ? tx("epujaSent") : tx("epujaSaved"));
              setDetails("");
              setForName("");
              setDate("");
              setExpectedTime("");
              setPhone("");
              setNote("");
              setPlaceName("");
              window.dispatchEvent(new Event("grahalipi-bookings"));
            })
            .catch(() => setMessage(tx("bookingFailed")))
            .finally(() => setBusy(false));
        }}
      >
        <div className="space-y-1">
          <Label htmlFor="epuja-event" className="text-[#d9cbb8]">{tx("epujaEvent")}</Label>
          <Input
            id="epuja-event"
            value={eventName}
            onChange={(event) => {
              const next = event.target.value;
              setEventName(next);
              const selected = EPUJAS.find((item) => item.id === pujaId);
              if (!selected || selected.title !== next) setPujaId("epuja-custom");
            }}
            className="h-11 border-[#d4b483]/30 bg-[#1a1424] text-[#f4efe6]"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="epuja-details" className="text-[#d9cbb8]">{tx("epujaDetails")}</Label>
          <Textarea
            id="epuja-details"
            value={details}
            onChange={(event) => setDetails(event.target.value)}
            className="min-h-24 border-[#d4b483]/30 bg-[#1a1424] text-[#f4efe6]"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="epuja-language" className="text-[#d9cbb8]">{tx("epujaLanguage")}</Label>
          <select
            id="epuja-language"
            value={language}
            onChange={(event) => setLanguage(event.target.value)}
            className="h-11 w-full rounded-lg border border-[#d4b483]/30 bg-[#1a1424] px-2.5 text-sm text-[#f4efe6]"
          >
            {EPUJA_LANGUAGES.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
            <option value="Other">Other</option>
          </select>
        </div>
        {language === "Other" ? (
          <div className="space-y-1">
            <Label htmlFor="epuja-language-other" className="text-[#d9cbb8]">{tx("epujaLanguageOther")}</Label>
            <Input
              id="epuja-language-other"
              value={otherLanguage}
              onChange={(event) => setOtherLanguage(event.target.value)}
              className="h-11 border-[#d4b483]/30 bg-[#1a1424] text-[#f4efe6]"
            />
          </div>
        ) : null}
        <div className="space-y-1">
          <Label htmlFor="epuja-for" className="text-[#d9cbb8]">{tx("epujaFor")}</Label>
          <Input
            id="epuja-for"
            value={forName}
            onChange={(event) => setForName(event.target.value)}
            className="h-11 border-[#d4b483]/30 bg-[#1a1424] text-[#f4efe6]"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="epuja-date" className="text-[#d9cbb8]">{tx("epujaDate")}</Label>
          <Input
            id="epuja-date"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className="h-11 border-[#d4b483]/30 bg-[#1a1424] text-[#f4efe6]"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="epuja-time" className="text-[#d9cbb8]">{tx("bookingTime")}</Label>
          <Input
            id="epuja-time"
            type="time"
            value={expectedTime}
            onChange={(event) => setExpectedTime(event.target.value)}
            required
            className="h-11 border-[#d4b483]/30 bg-[#1a1424] text-[#f4efe6]"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="epuja-place" className="text-[#d9cbb8]">{tx("epujaPlace")}</Label>
          <Textarea
            id="epuja-place"
            value={placeName}
            onChange={(event) => setPlaceName(event.target.value)}
            required
            className="min-h-20 border-[#d4b483]/30 bg-[#1a1424] text-[#f4efe6]"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="epuja-phone" className="text-[#d9cbb8]">{tx("bookingPhone")}</Label>
          <Input
            id="epuja-phone"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            className="h-11 border-[#d4b483]/30 bg-[#1a1424] text-[#f4efe6]"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="epuja-note" className="text-[#d9cbb8]">{tx("epujaNote")}</Label>
          <Input
            id="epuja-note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className="h-11 border-[#d4b483]/30 bg-[#1a1424] text-[#f4efe6]"
          />
        </div>
        <Button type="submit" disabled={busy} className="h-11 w-full bg-[#d4b483] text-[#1a1424] hover:bg-[#e4c89a]">
          {busy ? tx("bookingSending") : tx("epujaSend")}
        </Button>
        {message ? <p className="text-sm text-[#d9cbb8]">{message}</p> : null}
      </form>

      <div className="space-y-2">
        <p className="text-sm text-[#d4b483]">{tx("epujaMine")}</p>
        {bookings.length === 0 ? <p className="text-sm text-[#d9cbb8]">{tx("epujaEmpty")}</p> : null}
        {bookings.map((booking) => (
          <article key={booking.id} className="naksha-card rounded-2xl p-3 text-sm leading-6">
            <p>
              {booking.event_title} · {booking.event_date}
              {booking.expected_time ? ` · ${booking.expected_time}` : ""}
            </p>
            {booking.event_language ? <p className="text-[#d9cbb8]">{booking.event_language}</p> : null}
            {booking.event_details ? <p>{booking.event_details}</p> : null}
            <p className="text-[#d9cbb8]">
              {booking.place_name} · {booking.status}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
