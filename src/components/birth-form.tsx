"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocale } from "@/components/locale-provider";
import { cityLabel } from "@/lib/i18n/phrases";
import type { BirthInput } from "@/lib/jyotish/chart";
import { INDIAN_PLACES, searchLocalPlaces, type Place } from "@/lib/places";

const QUICK_CITIES = ["New Delhi", "Mumbai", "Bengaluru", "Hyderabad", "Chennai", "Kolkata", "Mysuru", "Pune"];

function splitClock(time: string): { hour: string; minute: string; meridiem: "AM" | "PM" } {
  const [hourText, minuteText] = time.split(":");
  const hour24 = Number(hourText);
  if (!Number.isFinite(hour24) || !minuteText) return { hour: "", minute: "", meridiem: "AM" };
  const meridiem = hour24 >= 12 ? "PM" : "AM";
  const hour = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return { hour: String(hour), minute: minuteText.padStart(2, "0"), meridiem };
}

function toClock(hour: string, minute: string, meridiem: "AM" | "PM"): string | null {
  const hour12 = Number(hour);
  const minuteNumber = Number(minute);
  if (!Number.isInteger(hour12) || hour12 < 1 || hour12 > 12) return null;
  if (!Number.isInteger(minuteNumber) || minuteNumber < 0 || minuteNumber > 59) return null;
  const hour24 = meridiem === "AM" ? (hour12 === 12 ? 0 : hour12) : hour12 === 12 ? 12 : hour12 + 12;
  return `${String(hour24).padStart(2, "0")}:${String(minuteNumber).padStart(2, "0")}`;
}

type Props = {
  initial?: BirthInput | null;
  suggestedName?: string;
  submitLabel?: string;
  submitDisabled?: boolean;
  onSubmit: (input: BirthInput) => void;
};

export function BirthForm({ initial, suggestedName, submitLabel, submitDisabled, onSubmit }: Props) {
  const { locale, tx } = useLocale();
  const [name, setName] = useState(initial?.name ?? suggestedName ?? "");
  const [date, setDate] = useState(initial?.date ?? "");
  const initialClock = splitClock(initial?.time ?? "");
  const [hour, setHour] = useState(initialClock.hour);
  const [minute, setMinute] = useState(initialClock.minute);
  const [meridiem, setMeridiem] = useState<"AM" | "PM">(initialClock.meridiem);
  const [timeUnknown, setTimeUnknown] = useState(initial?.timeUnknown ?? false);
  const [query, setQuery] = useState(initial?.placeName ?? "");
  const [place, setPlace] = useState<Place | null>(
    initial
      ? {
          name: initial.placeName,
          region: initial.timeZone,
          latitude: initial.latitude,
          longitude: initial.longitude,
          timeZone: initial.timeZone,
        }
      : null,
  );
  const [results, setResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [formError, setFormError] = useState("");

  const needle = query.trim();
  const localResults = place && needle === place.name ? [] : searchLocalPlaces(needle);
  const shownResults = results.length > 0 && !(place && needle === place.name) ? results : localResults;

  useEffect(() => {
    if (needle.length < 2 || (place && needle === place.name)) return;
    const local = searchLocalPlaces(needle);
    const handle = window.setTimeout(async () => {
      setSearching(true);
      setSearchError("");
      try {
        const response = await fetch(`/api/places?q=${encodeURIComponent(needle)}`);
        if (!response.ok) throw new Error("Place search failed");
        const data = (await response.json()) as { places: Place[] };
        setResults(data.places.length ? data.places : local);
      } catch {
        setSearchError(tx("placeSearchDown"));
        setResults(local);
      } finally {
        setSearching(false);
      }
    }, 350);
    return () => window.clearTimeout(handle);
  }, [needle, place, tx]);

  function choose(next: Place) {
    setPlace(next);
    setQuery(next.name);
    setResults([]);
    setFormError("");
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setFormError("");
    if (!date) {
      setFormError(tx("needDate"));
      return;
    }
    const clock = toClock(hour, minute, meridiem);
    if (!timeUnknown && !clock) {
      setFormError(tx("needTime"));
      return;
    }
    if (!place) {
      setFormError(tx("needPlace"));
      return;
    }
    if (submitDisabled) return;
    onSubmit({
      name: name.trim() || "Native",
      date,
      time: timeUnknown ? "12:00" : clock ?? "12:00",
      timeUnknown,
      placeName: place.name,
      latitude: place.latitude,
      longitude: place.longitude,
      timeZone: place.timeZone,
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="name">{tx("name")}</Label>
        <Input
          id="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder={tx("kundliNamePlaceholder")}
          className="naksha-input h-12"
          autoComplete="name"
        />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="date">{tx("dateOfBirth")}</Label>
          <Input
            id="date"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className="naksha-input h-12"
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="hour">{tx("exactTime")}</Label>
          <div className="grid grid-cols-3 gap-2">
            <select
              id="hour"
              value={hour}
              disabled={timeUnknown}
              onChange={(event) => setHour(event.target.value)}
              className="naksha-input h-12 min-w-0 rounded-md px-2 text-base"
              aria-label={tx("hour")}
            >
              <option value="">{tx("hour")}</option>
              {Array.from({ length: 12 }, (_, index) => String(index + 1)).map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
            <select
              id="minute"
              value={minute}
              disabled={timeUnknown}
              onChange={(event) => setMinute(event.target.value)}
              className="naksha-input h-12 min-w-0 rounded-md px-2 text-base"
              aria-label={tx("minute")}
            >
              <option value="">{tx("minute")}</option>
              {Array.from({ length: 60 }, (_, index) => String(index).padStart(2, "0")).map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
            <select
              id="meridiem"
              value={meridiem}
              disabled={timeUnknown}
              onChange={(event) => setMeridiem(event.target.value === "PM" ? "PM" : "AM")}
              className="naksha-input h-12 min-w-0 rounded-md px-2 text-base"
              aria-label={tx("timeAm")}
            >
              <option value="AM">{tx("timeAm")}</option>
              <option value="PM">{tx("timePm")}</option>
            </select>
          </div>
        </div>
      </div>
      <label className="flex items-start gap-2 text-sm text-[#d9cbb8]">
        <input
          type="checkbox"
          className="mt-1"
          checked={timeUnknown}
          onChange={(event) => setTimeUnknown(event.target.checked)}
        />
        {tx("timeUnknown")}
      </label>
      {timeUnknown ? <p className="text-sm leading-6 text-[#f0d7a8]">{tx("lagnaWarning")}</p> : null}
      <div className="space-y-1.5">
        <Label htmlFor="place">{tx("birthPlace")}</Label>
        <Input
          id="place"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setPlace(null);
            setResults([]);
          }}
          placeholder={tx("placePlaceholder")}
          className="naksha-input h-12"
          autoComplete="off"
        />
        <div className="flex flex-wrap gap-2 pt-1">
          {QUICK_CITIES.map((city) => {
            const match = INDIAN_PLACES.find((item) => item.name === city);
            if (!match) return null;
            const active = place?.name === match.name;
            return (
              <button
                key={city}
                type="button"
                onClick={() => choose(match)}
                className={`min-h-11 rounded-full px-3.5 py-2 text-sm ${
                  active
                    ? "bg-[#d4b483] text-[#1a1424]"
                    : "border border-[#d4b483]/40 bg-[#1a1424] text-[#f7f1e8]"
                }`}
              >
                {cityLabel(locale, city)}
              </button>
            );
          })}
        </div>
        {place ? (
          <p className="text-xs text-[#d9cbb8]">
            {place.latitude.toFixed(4)}°, {place.longitude.toFixed(4)}° · {place.timeZone}
          </p>
        ) : null}
        {searching ? <p className="text-xs text-[#d9cbb8]">{tx("lookingUp")}</p> : null}
        {searchError ? <p className="text-xs text-[#f0b4a8]">{searchError}</p> : null}
        {shownResults.length > 0 ? (
          <ul className="overflow-hidden rounded-xl border border-[#d4b483]/30 bg-[#1a1424]">
            {shownResults.map((item) => (
              <li key={`${item.name}-${item.latitude}-${item.longitude}`}>
                <button
                  type="button"
                  className="flex w-full flex-col items-start px-3 py-3 text-left text-sm hover:bg-[#2a2136]"
                  onClick={() => choose(item)}
                >
                  <span className="font-medium text-[#f7f1e8]">{item.name}</span>
                  <span className="text-xs text-[#d9cbb8]">
                    {item.region} · {item.timeZone}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      {formError ? <p className="text-sm text-[#f0b4a8]">{formError}</p> : null}
      <Button type="submit" disabled={submitDisabled} className="h-12 w-full bg-[#d4b483] text-[#1a1424] hover:bg-[#e4c89a] disabled:opacity-60">
        {submitDisabled ? tx("subscribersOnly") : submitLabel || tx("castKundli")}
      </Button>
      <p className="text-xs leading-5 text-[#cbbba8]">
        {tx("placePrivacy")}
      </p>
    </form>
  );
}
