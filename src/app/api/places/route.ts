import tzlookup from "tz-lookup";
import { searchLocalPlaces, type Place } from "@/lib/places";
import { takeLimit, visitorId, withVisitorCookie } from "@/lib/rate-limit";

type NominatimHit = {
  display_name?: string;
  lat?: string;
  lon?: string;
  name?: string;
  address?: { state?: string; country?: string };
};

function validCoord(latitude: number, longitude: number) {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

export async function GET(request: Request) {
  const visitor = visitorId(request);
  const reply = (body: unknown, status = 200) =>
    withVisitorCookie(Response.json(body, { status }), request, visitor.id, visitor.fresh);

  const query = new URL(request.url).searchParams.get("q")?.trim().slice(0, 80) ?? "";
  if (query.length < 2) {
    return reply({ places: [] satisfies Place[] });
  }
  if ((await takeLimit(`places:${visitor.id}`, 30, 10)) || (await takeLimit("places:all", 240, 10))) {
    return reply({ error: "Too many place searches. Wait a few minutes and try again.", places: [] }, 429);
  }

  const local = searchLocalPlaces(query);
  try {
    const endpoint = new URL("https://nominatim.openstreetmap.org/search");
    endpoint.searchParams.set("format", "jsonv2");
    endpoint.searchParams.set("addressdetails", "1");
    endpoint.searchParams.set("limit", "5");
    endpoint.searchParams.set("q", query);

    const response = await fetch(endpoint, {
      headers: {
        Accept: "application/json",
        "User-Agent": "GrahalipiJyotish/1.0 (birth place lookup)",
      },
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) {
      return reply({ places: local, source: "local" });
    }
    const hits = (await response.json()) as NominatimHit[];
    const remote: Place[] = [];
    for (const hit of hits) {
      const latitude = Number(hit.lat);
      const longitude = Number(hit.lon);
      if (!validCoord(latitude, longitude)) continue;
      let timeZone = "Asia/Kolkata";
      try {
        timeZone = tzlookup(latitude, longitude);
      } catch {
        timeZone = "UTC";
      }
      remote.push({
        name: hit.name || hit.display_name?.split(",")[0] || query,
        region: [hit.address?.state, hit.address?.country].filter(Boolean).join(", ") || "OpenStreetMap",
        latitude,
        longitude,
        timeZone,
      });
    }
    const merged = [...local];
    for (const place of remote) {
      const duplicate = merged.some(
        (item) =>
          Math.abs(item.latitude - place.latitude) < 0.05 &&
          Math.abs(item.longitude - place.longitude) < 0.05,
      );
      if (!duplicate) merged.push(place);
    }
    return reply({ places: merged.slice(0, 8), source: remote.length ? "mixed" : "local" });
  } catch {
    return reply({ places: local, source: "local" });
  }
}
