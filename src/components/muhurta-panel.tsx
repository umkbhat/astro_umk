"use client";

import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Chart } from "@/lib/jyotish/chart";
import {
  MUHURTA_EVENTS,
  eventById,
  findMuhurtas,
  localClock,
  placeFromChart,
  reviewDay,
  todayInZone,
  zonedDateLabel,
  type DayReview,
  type MuhurtaEventId,
  type MuhurtaWindow,
} from "@/lib/jyotish/muhurta";
import type { PanchangaPlace } from "@/lib/jyotish/panchanga";
import { INDIAN_PLACES } from "@/lib/places";

const QUICK_CITIES = ["New Delhi", "Mumbai", "Bengaluru", "Hyderabad", "Chennai", "Kolkata", "Mysuru", "Pune"];

export function MuhurtaPanel({ chart }: { chart: Chart }) {
  const birthPlace = placeFromChart(chart);
  const [eventId, setEventId] = useState<MuhurtaEventId>("marriage");
  const [date, setDate] = useState(() => todayInZone(chart.input.timeZone));
  const [placeName, setPlaceName] = useState(chart.input.placeName);
  const [place, setPlace] = useState<PanchangaPlace>(birthPlace);
  const event = eventById(eventId);
  const [review, setReview] = useState<DayReview | null>(null);
  const [windows, setWindows] = useState<MuhurtaWindow[]>([]);
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const handle = window.setTimeout(() => {
      if (cancelled) return;
      setBusy(true);
      setReview(null);
      setWindows([]);
      setReview(reviewDay(chart, date, place));
      const found: MuhurtaWindow[] = [];
      let offset = 0;
      const scan = () => {
        if (cancelled) return;
        const batchStart = shiftDate(date, offset);
        found.push(...findMuhurtas(chart, eventId, place, batchStart, Math.min(5, 45 - offset)));
        offset += 5;
        setWindows([...found].sort((a, b) => a.start.getTime() - b.start.getTime()).slice(0, 8));
        if (offset < 45) {
          window.setTimeout(scan, 0);
          return;
        }
        setBusy(false);
      };
      scan();
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [chart, date, place, eventId]);

  function chooseCity(name: string) {
    if (name === chart.input.placeName) {
      setPlaceName(chart.input.placeName);
      setPlace(birthPlace);
      return;
    }
    const match = INDIAN_PLACES.find((item) => item.name === name);
    if (!match) return;
    setPlaceName(match.name);
    setPlace({
      latitude: match.latitude,
      longitude: match.longitude,
      timeZone: match.timeZone,
    });
  }

  return (
    <section className="space-y-4">
      <div>
        <p className="text-[11px] tracking-[0.18em] text-[#d4b483] uppercase">Panchanga and muhurta</p>
        <h2 className="mt-1 font-heading text-3xl">Choose a time</h2>
        <p className="mt-2 text-sm leading-6 text-[#d9cbb8]">
          The day is read for {chart.input.name}: janma rashi {chart.moonSignName}, nakshatra{" "}
          {chart.moonNakshatra}, pada {chart.moonPada}. Sunrise, tithi, and lagna use the event place.
        </p>
      </div>

      <div className="naksha-card rounded-3xl p-4">
        <Label htmlFor="muhurta-date">Review date</Label>
        <Input
          id="muhurta-date"
          type="date"
          value={date}
          onChange={(event) => setDate(event.target.value)}
          className="naksha-input mt-1.5 h-12"
        />
        <p className="mt-3 text-sm text-[#d9cbb8]">Event place: {placeName}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => chooseCity(chart.input.placeName)}
            className={`min-h-11 rounded-full px-3.5 py-2 text-sm ${
              placeName === chart.input.placeName
                ? "bg-[#d4b483] text-[#1a1424]"
                : "border border-[#d4b483]/40 bg-[#1a1424] text-[#f7f1e8]"
            }`}
          >
            Birth place
          </button>
          {QUICK_CITIES.filter((city) => city !== chart.input.placeName).map((city) => (
            <button
              key={city}
              type="button"
              onClick={() => chooseCity(city)}
              className={`min-h-11 rounded-full px-3.5 py-2 text-sm ${
                placeName === city
                  ? "bg-[#d4b483] text-[#1a1424]"
                  : "border border-[#d4b483]/40 bg-[#1a1424] text-[#f7f1e8]"
              }`}
            >
              {city}
            </button>
          ))}
        </div>
      </div>

      <article className="naksha-card rounded-3xl p-4">
        <p className="text-[11px] tracking-[0.16em] text-[#d4b483] uppercase">
          {zonedDateLabel(date, place.timeZone)}
        </p>
        <h3 className="mt-1 font-heading text-2xl">Panchanga at sunrise</h3>
        {!review ? (
          <p className="mt-2 text-sm text-[#d9cbb8]">Reading sunrise and the panchanga…</p>
        ) : review.panchanga ? (
          <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
            <Fact label="Vara" value={review.panchanga.vara} />
            <Fact label="Tithi" value={`${review.panchanga.paksha} ${review.panchanga.tithi}`} />
            <Fact
              label="Nakshatra"
              value={`${review.panchanga.nakshatra} pada ${review.panchanga.pada}`}
            />
            <Fact label="Yoga" value={review.panchanga.yoga} />
            <Fact label="Karana" value={review.panchanga.karana} />
            <Fact label="Moon" value={review.panchanga.moonSignName} />
            <Fact
              label="Sunrise"
              value={review.sunrise ? localClock(review.sunrise, place.timeZone) : "—"}
            />
            <Fact
              label="Sunset"
              value={review.sunset ? localClock(review.sunset, place.timeZone) : "—"}
            />
          </dl>
        ) : (
          <p className="mt-2 text-sm text-[#f0b4a8]">Sunrise could not be calculated for this place.</p>
        )}
        <div className="mt-3 space-y-2 text-sm leading-6 text-[#d9cbb8]">
          {(review?.notes ?? []).map((note) => (
            <p key={note}>{note}</p>
          ))}
        </div>
      </article>

      <div>
        <p className="mb-2 text-sm text-[#d9cbb8]">Event</p>
        <div className="flex flex-wrap gap-2">
          {MUHURTA_EVENTS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setEventId(item.id)}
              className={`min-h-11 rounded-full px-3.5 py-2 text-sm ${
                eventId === item.id
                  ? "bg-[#d4b483] text-[#1a1424]"
                  : "border border-[#d4b483]/40 bg-[#1a1424] text-[#f7f1e8]"
              }`}
            >
              {item.title}
            </button>
          ))}
        </div>
        <p className="mt-2 text-sm leading-6 text-[#d9cbb8]">{event.lead}</p>
      </div>

      <div className="space-y-3">
        <h3 className="font-heading text-2xl">Muhurta in the next 45 days</h3>
        <p className="text-sm text-[#d9cbb8]">Listed by date. Each day shows its strongest window.</p>
        {busy ? (
          <p className="naksha-card rounded-2xl p-4 text-sm leading-6 text-[#d9cbb8]">
            Checking the next 45 days for {event.title.toLowerCase()}…
          </p>
        ) : null}
        {!busy && windows.length === 0 ? (
          <p className="naksha-card rounded-2xl p-4 text-sm leading-6 text-[#d9cbb8]">
            No window in the next 45 days passed the nakshatra, tara, tithi, karana, and yoga checks
            for {event.title.toLowerCase()}. Try another start date or event place.
          </p>
        ) : (
          windows.map((window) => (
            <article key={`${window.date}-${window.start.toISOString()}`} className="naksha-card rounded-2xl p-4">
              <p className="text-xs text-[#d4b483]">{zonedDateLabel(window.date, place.timeZone)}</p>
              <p className="font-heading text-xl">
                {localClock(window.start, place.timeZone)} – {localClock(window.end, place.timeZone)}
              </p>
              <p className="mt-1 text-sm text-[#d9cbb8]">
                {window.panchanga.vara} · {window.panchanga.paksha} {window.panchanga.tithi} ·{" "}
                {window.panchanga.nakshatra} · {window.panchanga.lagnaName} lagna
              </p>
              <ul className="mt-2 space-y-1 text-sm leading-6">
                {window.reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
              {window.cautions.length ? (
                <ul className="mt-2 space-y-1 text-sm leading-6 text-[#d9cbb8]">
                  {window.cautions.map((caution) => (
                    <li key={caution}>{caution}</li>
                  ))}
                </ul>
              ) : null}
            </article>
          ))
        )}
      </div>

      <p className="text-xs leading-5 text-[#cbbba8]">
        These windows use Lahiri panchanga, tara from the janma nakshatra, and Chandra bala from the
        janma rashi. Regional panchangs and a family priest may apply further rules. This is not a
        guarantee of the event.
      </p>
    </section>
  );
}

function shiftDate(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[#d4b483]/25 bg-[#120e18]/50 px-2 py-2">
      <dt className="text-[10px] tracking-wide text-[#d4b483] uppercase">{label}</dt>
      <dd className="font-heading text-base leading-tight">{value}</dd>
    </div>
  );
}
