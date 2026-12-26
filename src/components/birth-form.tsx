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

type Props = {
  initial?: BirthInput | null;
  suggestedName?: string;
  onSubmit: (input: BirthInput) => void;
};

export function BirthForm({ initial, suggestedName, onSubmit }: Props) {
  const { locale, tx } = useLocale();
  const [name, setName] = useState(initial?.name ?? suggestedName ?? "");
  const [date, setDate] = useState(initial?.date ?? "");
  const [time, setTime] = useState(initial?.time ?? "");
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
    if (!timeUnknown && !time) {
      setFormError(tx("needTime"));
      return;
    }
    if (!place) {
      setFormError(tx("needPlace"));
      return;
    }
    onSubmit({
      name: name.trim() || "Native",
      date,
      time: timeUnknown ? "12:00" : time,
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
      <div className="grid grid-cols-2 gap-3">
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
          <Label htmlFor="time">{tx("exactTime")}</Label>
          <Input
            id="time"
            type="time"
            value={time}
            onChange={(event) => setTime(event.target.value)}
            className="naksha-input h-12"
            disabled={timeUnknown}
          />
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
      <Button type="submit" className="h-12 w-full bg-[#d4b483] text-[#1a1424] hover:bg-[#e4c89a]">
        {tx("castKundli")}
      </Button>
      <p className="text-xs leading-5 text-[#cbbba8]">
        {tx("placePrivacy")}
      </p>
    </form>
  );
}
