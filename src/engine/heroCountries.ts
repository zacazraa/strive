import data from "../data/kb/destinations.json";
import type { KnowledgeBase } from "../types";

const knowledgeBase = data as KnowledgeBase;

function splitCountries(raw: string): string[] {
  return raw.split(/\s*\/\s*/).map((part) => part.trim()).filter(Boolean);
}

function formatCoords(lat: number, lon: number): string {
  const latLabel = `${Math.abs(lat).toFixed(1)}°${lat >= 0 ? "N" : "S"}`;
  const lonLabel = `${Math.abs(lon).toFixed(1)}°${lon >= 0 ? "E" : "W"}`;
  return `${latLabel} ${lonLabel}`;
}

/** Every country represented in the curated collection, most-featured first —
    naturally weighted toward the Balkans, the Alps and Central Asia, where the
    collection runs deepest. Each carries the coordinates of the centre of its
    curated places, formatted as an expedition-log reference. */
export const FEATURED_COUNTRIES: { name: string; coords: string }[] = (() => {
  const stats = new Map<string, { count: number; lat: number; lon: number }>();
  for (const place of knowledgeBase.places) {
    for (const country of splitCountries(place.country)) {
      const entry = stats.get(country) ?? { count: 0, lat: 0, lon: 0 };
      stats.set(country, { count: entry.count + 1, lat: entry.lat + place.coords.lat, lon: entry.lon + place.coords.lon });
    }
  }
  return [...stats.entries()]
    .sort((a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0]))
    .map(([name, { count, lat, lon }]) => ({ name, coords: formatCoords(lat / count, lon / count) }));
})();
