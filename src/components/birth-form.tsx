"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { BirthInput } from "@/lib/jyotish/chart";
import { searchLocalPlaces, type Place } from "@/lib/places";

type Props = {
  initial?: BirthInput | null;
  onSubmit: (input: BirthInput) => void;
};

export function BirthForm({ initial, onSubmit }: Props) {
  const [name, setName] = useState(initial?.name ?? "");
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
        setSearchError("Online place search is unavailable. Pick a listed city, or try again.");
        setResults(local);
      } finally {
        setSearching(false);
      }
    }, 350);
    return () => window.clearTimeout(handle);
  }, [needle, place]);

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
      setFormError("Enter the date of birth.");
      return;
    }
    if (!timeUnknown && !time) {
      setFormError("Enter the exact birth time, or mark the time as unknown.");
      return;
    }
    if (!place) {
      setFormError("Choose the birth place from the list so latitude, longitude, and timezone are exact.");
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
        <Label htmlFor="name">Name</Label>
        <Input
          id="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Name for this kundli"
          className="h-11 bg-white"
          autoComplete="name"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="date">Date of birth</Label>
          <Input
            id="date"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className="h-11 bg-white"
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="time">Exact time</Label>
          <Input
            id="time"
            type="time"
            value={time}
            onChange={(event) => setTime(event.target.value)}
            className="h-11 bg-white"
            disabled={timeUnknown}
          />
        </div>
      </div>
      <label className="flex items-start gap-2 text-sm text-[#5c4a3a]">
        <input
          type="checkbox"
          className="mt-1"
          checked={timeUnknown}
          onChange={(event) => setTimeUnknown(event.target.checked)}
        />
        Birth time unknown. The chart will use noon and mark Lagna as provisional.
      </label>
      <div className="space-y-1.5">
        <Label htmlFor="place">Birth place</Label>
        <Input
          id="place"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setPlace(null);
            setResults([]);
          }}
          placeholder="City or town, for example Mysuru"
          className="h-11 bg-white"
          autoComplete="off"
        />
        {place ? (
          <p className="text-xs text-[#5c4a3a]">
            {place.latitude.toFixed(4)}°, {place.longitude.toFixed(4)}° · {place.timeZone}
          </p>
        ) : null}
        {searching ? <p className="text-xs text-[#5c4a3a]">Looking up places…</p> : null}
        {searchError ? <p className="text-xs text-[#8b3a2a]">{searchError}</p> : null}
        {shownResults.length > 0 ? (
          <ul className="overflow-hidden rounded-lg border border-[#e4d3bc] bg-white">
            {shownResults.map((item) => (
              <li key={`${item.name}-${item.latitude}-${item.longitude}`}>
                <button
                  type="button"
                  className="flex w-full flex-col items-start px-3 py-2.5 text-left text-sm hover:bg-[#f6efe4]"
                  onClick={() => choose(item)}
                >
                  <span className="font-medium text-[#2a2118]">{item.name}</span>
                  <span className="text-xs text-[#5c4a3a]">
                    {item.region} · {item.timeZone}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      {formError ? <p className="text-sm text-[#8b3a2a]">{formError}</p> : null}
      <Button type="submit" className="h-11 w-full bg-[#8b3a2a] text-[#fffaf3] hover:bg-[#732f22]">
        Cast the kundli
      </Button>
      <p className="text-xs leading-5 text-[#5c4a3a]">
        Place search sends the town name to OpenStreetMap so coordinates and timezone can be resolved.
        Birth details stay on this device.
      </p>
    </form>
  );
}
