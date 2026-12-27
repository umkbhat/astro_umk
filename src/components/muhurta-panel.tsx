"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/components/locale-provider";
import { BookingRequestForm, MyBookings } from "@/components/booking-panel";
import { Button } from "@/components/ui/button";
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
import { cityLabel, eventLead, eventTitle, phrase } from "@/lib/i18n/phrases";
import { karanaLabel, pakshaLabel, tithiLabel, varaLabel, yogaLabel } from "@/lib/i18n/panchang";
import { nakshatraName, rashiName } from "@/lib/i18n/terms";
import { INDIAN_PLACES } from "@/lib/places";

const QUICK_CITIES = ["New Delhi", "Mumbai", "Bengaluru", "Hyderabad", "Chennai", "Kolkata", "Mysuru", "Pune"];
const MUHURTA_DAYS = 120;

export function MuhurtaPanel({ chart, paid }: { chart: Chart; paid: boolean }) {
  const { locale, tx } = useLocale();
  const birthPlace = placeFromChart(chart);
  const [eventId, setEventId] = useState<MuhurtaEventId>("marriage");
  const [date, setDate] = useState(() => todayInZone(chart.input.timeZone));
  const [placeName, setPlaceName] = useState(chart.input.placeName);
  const [place, setPlace] = useState<PanchangaPlace>(birthPlace);
  const event = eventById(eventId);
  const [review, setReview] = useState<DayReview | null>(null);
  const [windows, setWindows] = useState<MuhurtaWindow[]>([]);
  const [busy, setBusy] = useState(paid);
  const [mailing, setMailing] = useState(false);
  const [mailNote, setMailNote] = useState<"" | "mailSent" | "mailUnavailable" | "mailFailed">("");
  const [mailPlace, setMailPlace] = useState<"top" | "bottom" | "">("");

  useEffect(() => {
    if (!paid) return;
    let cancelled = false;
    const handle = window.setTimeout(() => {
      if (cancelled) return;
      setBusy(true);
      setReview(null);
      setWindows([]);
      setReview(reviewDay(chart, date, place, locale));
      const found: MuhurtaWindow[] = [];
      let offset = 0;
      const scan = () => {
        if (cancelled) return;
        const batchStart = shiftDate(date, offset);
        found.push(...findMuhurtas(chart, eventId, place, batchStart, Math.min(5, MUHURTA_DAYS - offset), locale));
        offset += 5;
        setWindows([...found].sort((a, b) => a.start.getTime() - b.start.getTime()).slice(0, 8));
        if (offset < MUHURTA_DAYS) {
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
  }, [chart, date, place, eventId, locale, paid]);

  function muhurtaText(): string {
    const lines = [
      `${eventTitle(locale, event.id)} · ${zonedDateLabel(date, place.timeZone, locale)}`,
      tx("eventPlace", { place: cityLabel(locale, placeName) }),
      "",
      tx("panchangaSunrise"),
    ];
    if (review?.panchanga) {
      lines.push(
        `${tx("vara")}: ${varaLabel(locale, review.panchanga.vara)}`,
        `${tx("tithi")}: ${pakshaLabel(locale, review.panchanga.paksha)} ${tithiLabel(locale, review.panchanga.tithi)}`,
        `${tx("nakshatra")}: ${nakshatraName(locale, review.panchanga.nakshatra)} ${tx("pada", { n: review.panchanga.pada })}`,
        `${tx("yoga")}: ${yogaLabel(locale, review.panchanga.yoga)}`,
        `${tx("karana")}: ${karanaLabel(locale, review.panchanga.karana)}`,
      );
    }
    for (const note of review?.notes ?? []) lines.push(note);
    lines.push("", tx("muhurtaWindowTitle"));
    if (windows.length === 0) lines.push(tx("noWindow", { event: eventTitle(locale, event.id) }));
    for (const window of windows) {
      lines.push(
        `${zonedDateLabel(window.date, place.timeZone, locale)}: ${localClock(window.start, place.timeZone, locale)} – ${localClock(window.end, place.timeZone, locale)}`,
        `${varaLabel(locale, window.panchanga.vara)} · ${nakshatraName(locale, window.panchanga.nakshatra)} · ${rashiName(locale, window.panchanga.lagnaSign)} ${tx("lagnaWord")}`,
        ...window.reasons,
        ...window.cautions,
        "",
      );
    }
    lines.push(tx("muhurtaDisclaimer"));
    return lines.join("\n");
  }

  async function emailMuhurta(place: "top" | "bottom") {
    if (mailing || busy) return;
    setMailing(true);
    setMailPlace(place);
    setMailNote("");
    try {
      const response = await fetch("/api/mail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: `${eventTitle(locale, event.id)} muhurta`,
          answer: muhurtaText(),
        }),
      });
      const payload = (await response.json()) as { error?: string };
      setMailNote(response.ok ? "mailSent" : payload.error === "Email is not connected yet." ? "mailUnavailable" : "mailFailed");
    } catch {
      setMailNote("mailFailed");
    } finally {
      setMailing(false);
    }
  }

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
        <p className="text-[11px] tracking-[0.18em] text-[#d4b483] uppercase">{tx("muhurtaEyebrow")}</p>
        <h2 className="mt-1 font-heading text-3xl">{tx("chooseTime")}</h2>
        <p className="mt-2 text-sm leading-6 text-[#d9cbb8]">
          {tx("muhurtaLead", {
            name: chart.input.name,
            rashi: rashiName(locale, chart.moonSign),
            nakshatra: nakshatraName(locale, chart.moonNakshatra),
            pada: chart.moonPada,
          })}
        </p>
      </div>

      <div className="naksha-card rounded-3xl p-4">
        <Label htmlFor="muhurta-date">{tx("reviewDate")}</Label>
        <Input
          id="muhurta-date"
          type="date"
          value={date}
          onChange={(event) => setDate(event.target.value)}
          className="naksha-input mt-1.5 h-12"
        />
        <p className="mt-3 text-sm text-[#d9cbb8]">{tx("eventPlace", { place: cityLabel(locale, placeName) })}</p>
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
            {phrase(locale, "birthPlaceChip")}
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
              {cityLabel(locale, city)}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-2 text-sm text-[#d9cbb8]">{tx("event")}</p>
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
              {eventTitle(locale, item.id)}
            </button>
          ))}
        </div>
        <p className="mt-2 text-sm leading-6 text-[#d9cbb8]">{eventLead(locale, event.id)}</p>
      </div>

      {paid ? <MyBookings /> : null}

      {!paid ? (
        <div className="naksha-card rounded-3xl p-4">
          <p className="text-sm leading-6 text-[#d9cbb8]">{tx("subscribersOnlyNote")}</p>
          <Button type="button" disabled className="mt-3 h-12 w-full bg-[#d4b483] text-[#1a1424] disabled:opacity-60">
            {tx("subscribersOnly")}
          </Button>
        </div>
      ) : (
      <>
      <article className="naksha-card rounded-3xl p-4">
        <p className="text-[11px] tracking-[0.16em] text-[#d4b483] uppercase">
          {zonedDateLabel(date, place.timeZone, locale)}
        </p>
        <h3 className="mt-1 font-heading text-2xl">{tx("panchangaSunrise")}</h3>
        {!review ? (
          <p className="mt-2 text-sm text-[#d9cbb8]">{tx("readingSunrise")}</p>
        ) : review.panchanga ? (
          <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
            <Fact label={tx("vara")} value={varaLabel(locale, review.panchanga.vara)} />
            <Fact label={tx("tithi")} value={`${pakshaLabel(locale, review.panchanga.paksha)} ${tithiLabel(locale, review.panchanga.tithi)}`} />
            <Fact
              label={tx("nakshatra")}
              value={`${nakshatraName(locale, review.panchanga.nakshatra)} ${tx("pada", { n: review.panchanga.pada })}`}
            />
            <Fact label={tx("yoga")} value={yogaLabel(locale, review.panchanga.yoga)} />
            <Fact label={tx("karana")} value={karanaLabel(locale, review.panchanga.karana)} />
            <Fact label={tx("moon")} value={rashiName(locale, review.panchanga.moonSign)} />
            <Fact
              label={tx("sunrise")}
              value={review.sunrise ? localClock(review.sunrise, place.timeZone, locale) : "—"}
            />
            <Fact
              label={tx("sunset")}
              value={review.sunset ? localClock(review.sunset, place.timeZone, locale) : "—"}
            />
          </dl>
        ) : (
          <p className="mt-2 text-sm text-[#f0b4a8]">{tx("sunriseFail")}</p>
        )}
        <div className="mt-3 space-y-2 text-sm leading-6 text-[#d9cbb8]">
          {(review?.notes ?? []).map((note) => (
            <p key={note}>{note}</p>
          ))}
        </div>
      </article>

      <div className="space-y-3">
        <h3 className="font-heading text-2xl">{tx("muhurtaWindowTitle")}</h3>
        <p className="text-sm text-[#d9cbb8]">{tx("listedByDate")}</p>
        <MuhurtaShare
          busy={busy}
          mailing={mailing}
          onPrint={() => window.print()}
          onEmail={() => void emailMuhurta("top")}
          printLabel={tx("downloadPdf")}
          emailLabel={mailing && mailPlace === "top" ? tx("mailSending") : tx("sendEmail")}
          lead={tx("muhurtaShareLead")}
          note={mailPlace === "top" && mailNote ? tx(mailNote) : ""}
        />
        {busy ? (
          <p className="naksha-card rounded-2xl p-4 text-sm leading-6 text-[#d9cbb8]">
            {tx("checkingDays", { event: eventTitle(locale, event.id) })}
          </p>
        ) : null}
        {!busy && windows.length === 0 ? (
          <p className="naksha-card rounded-2xl p-4 text-sm leading-6 text-[#d9cbb8]">
            {tx("noWindow", { event: eventTitle(locale, event.id) })}
          </p>
        ) : (
          windows.map((window) => (
            <article key={`${window.date}-${window.start.toISOString()}`} className="naksha-card rounded-2xl p-4">
              <p className="text-xs text-[#d4b483]">{zonedDateLabel(window.date, place.timeZone, locale)}</p>
              <p className="font-heading text-xl">
                {localClock(window.start, place.timeZone, locale)} – {localClock(window.end, place.timeZone, locale)}
              </p>
              <p className="mt-1 text-sm text-[#d9cbb8]">
                {varaLabel(locale, window.panchanga.vara)} · {pakshaLabel(locale, window.panchanga.paksha)} {tithiLabel(locale, window.panchanga.tithi)} ·{" "}
                {nakshatraName(locale, window.panchanga.nakshatra)} · {rashiName(locale, window.panchanga.lagnaSign)} {tx("lagnaWord")}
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
              <BookingRequestForm
                eventId={event.id}
                eventTitle={eventTitle(locale, event.id)}
                eventDate={window.date}
                windowLabel={`${localClock(window.start, place.timeZone, locale)} – ${localClock(window.end, place.timeZone, locale)}`}
                placeName={placeName}
                kundliName={chart.input.name}
              />
            </article>
          ))
        )}
        {!busy ? (
          <MuhurtaShare
            busy={busy}
            mailing={mailing}
            onPrint={() => window.print()}
            onEmail={() => void emailMuhurta("bottom")}
            printLabel={tx("downloadPdf")}
            emailLabel={mailing && mailPlace === "bottom" ? tx("mailSending") : tx("sendEmail")}
            lead={tx("muhurtaShareAgain")}
            note={mailPlace === "bottom" && mailNote ? tx(mailNote) : ""}
          />
        ) : null}
      </div>
      </>
      )}

      <p className="text-xs leading-5 text-[#cbbba8]">
        {tx("muhurtaDisclaimer")}
      </p>
    </section>
  );
}

function shiftDate(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

function MuhurtaShare({
  busy,
  mailing,
  onPrint,
  onEmail,
  printLabel,
  emailLabel,
  lead,
  note,
}: {
  busy: boolean;
  mailing: boolean;
  onPrint: () => void;
  onEmail: () => void;
  printLabel: string;
  emailLabel: string;
  lead: string;
  note: string;
}) {
  return (
    <div className="no-print naksha-card rounded-2xl p-4">
      <p className="text-sm leading-6 text-[#d9cbb8]">{lead}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="outline"
          className="h-12 border-[#d4b483]/40 bg-transparent text-[#f7f1e8]"
          disabled={busy}
          onClick={onPrint}
        >
          {printLabel}
        </Button>
        <Button
          type="button"
          className="h-12 bg-[#d4b483] text-[#1a1424] hover:bg-[#e4c89a]"
          disabled={mailing || busy}
          onClick={onEmail}
        >
          {emailLabel}
        </Button>
      </div>
      {note ? <p className="mt-2 text-sm text-[#d9cbb8]">{note}</p> : null}
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[#d4b483]/25 bg-[#120e18]/50 px-2 py-2">
      <dt className="text-[10px] tracking-wide text-[#d4b483] uppercase">{label}</dt>
      <dd className="font-heading text-base leading-tight">{value}</dd>
    </div>
  );
}
