import type { TravelRange } from "../types";
import { COUNTRY_CONTINENTS, MAP_CONTINENTS, type Continent } from "../data/countryContinents";

export const RANGE_KM = {
  nearby: 1500,
  regional: 4000,
  continent: null,
  worldwide: null,
} as const satisfies Record<TravelRange, number | null>;

export function formatRangeDistance(range: "nearby" | "regional"): string {
  return `${RANGE_KM[range].toLocaleString("en-US")} km`;
}

function normalize(value: string): string {
  return value.toLowerCase().normalize("NFKD").replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}

export function continentForCountry(value: string): Continent | null {
  for (const part of value.split(/\s*\/\s*|\s*&\s*/)) {
    const normalized = normalize(part);
    const match = COUNTRY_CONTINENTS[normalized];
    if (match) return match;
  }
  return null;
}

/** Resolve the continent of the physical airport/place for the two large
 * transcontinental countries represented in the airport reference data. */
export function continentForLocation(country: string, _lat?: number, lon?: number): Continent | null {
  const normalized = normalize(country);
  if (lon != null && normalized === "turkey") return lon < 29.05 ? "Europe" : "Asia";
  if (lon != null && normalized === "russia") return lon < 60 ? "Europe" : "Asia";
  return continentForCountry(country);
}

export function continentForMapId(id: string | number | undefined): Continent | null {
  return id == null ? null : MAP_CONTINENTS[String(Number(id))] ?? null;
}

export function rangeIncludes(
  range: TravelRange | null,
  distanceKm: number | null,
  originCountry: string | null,
  destinationCountry: string,
  originCoords?: { lat: number; lon: number } | null,
  destinationCoords?: { lat: number; lon: number } | null,
): boolean {
  if (!range || range === "worldwide") return true;
  const maxKm = RANGE_KM[range];
  if (maxKm != null) return distanceKm != null && distanceKm <= maxKm;
  const originContinent = originCountry ? continentForLocation(originCountry, originCoords?.lat, originCoords?.lon) : null;
  return originContinent != null && originContinent === continentForLocation(destinationCountry, destinationCoords?.lat, destinationCoords?.lon);
}
