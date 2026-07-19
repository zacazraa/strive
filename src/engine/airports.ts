// Nearest-airport lookup over a real, published reference dataset (OpenFlights,
// public domain airport records) — not fabricated. Loaded lazily so the ~700KB
// JSON never ships in the initial bundle; it's only needed when live search runs.

export interface Airport {
  iata: string;
  name: string;
  city: string;
  country: string;
  lat: number;
  lon: number;
}

let cache: Airport[] | null = null;
let airportByIata: Map<string, Airport> | null = null;

const locationAliases: Record<string, string> = {
  "north carolina": "CLT", "south carolina": "CHS", "new york": "JFK",
  california: "LAX", texas: "DFW", florida: "MIA", illinois: "ORD",
  georgia: "ATL", massachusetts: "BOS", washington: "SEA", virginia: "IAD",
  pennsylvania: "PHL", ohio: "CLE", michigan: "DTW", colorado: "DEN",
  arizona: "PHX", nevada: "LAS", tennessee: "BNA", minnesota: "MSP",
  oregon: "PDX",
};

async function loadAirports(): Promise<Airport[]> {
  if (cache) return cache;
  const mod = await import("../data/airports.json");
  cache = mod.default as Airport[];
  airportByIata = new Map<string, Airport>();
  for (const airport of cache) {
    if (!airportByIata.has(airport.iata)) airportByIata.set(airport.iata, airport);
  }
  return cache;
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export interface NearestAirport {
  iata: string;
  city: string;
  country: string;
  distanceKm: number;
}

/** Straight-line nearest airport to a coordinate — real coordinates, real distance math. */
export async function nearestAirport(lat: number, lon: number): Promise<NearestAirport | null> {
  const airports = await loadAirports();
  let best: Airport | null = null;
  let bestDist = Infinity;
  for (const a of airports) {
    const d = haversineKm(lat, lon, a.lat, a.lon);
    if (d < bestDist) {
      bestDist = d;
      best = a;
    }
  }
  if (!best) return null;
  return { iata: best.iata, city: best.city, country: best.country, distanceKm: Math.round(bestDist) };
}

/** The n closest airports to a coordinate, nearest first. */
export async function nearestAirports(lat: number, lon: number, n: number): Promise<NearestAirport[]> {
  const airports = await loadAirports();
  return airports
    .map((a) => ({ a, d: haversineKm(lat, lon, a.lat, a.lon) }))
    .sort((x, y) => x.d - y.d)
    .slice(0, n)
    .map(({ a, d }) => ({ iata: a.iata, city: a.city, country: a.country, distanceKm: Math.round(d) }));
}

/**
 * Resolves free-text ("JFK", "New York", "cdg") to a real airport record:
 * exact IATA code first, then a city-name match. Returns null rather than
 * guessing when nothing plausible is found.
 */
export async function resolveAirport(text: string): Promise<Airport | null> {
  const q = text.trim().toLowerCase();
  if (!q) return null;
  const airports = await loadAirports();
  const alias = locationAliases[q];
  if (alias) {
    const byAlias = airportByIata?.get(alias);
    if (byAlias) return byAlias;
  }
  if (/^[a-z]{3}$/.test(q)) {
    const byCode = airportByIata?.get(q.toUpperCase());
    if (byCode) return byCode;
  }
  const byCity = airports.find((a) => a.city.toLowerCase().includes(q));
  if (byCity) return byCity;
  const byName = airports.find((a) => a.name.toLowerCase().includes(q));
  return byName ?? null;
}

/** Restores only the canonical IATA value written after an airport selection.
    Unfinished free text must not come back as if it were a verified airport. */
export async function resolveStoredAirport(text: string): Promise<Airport | null> {
  const iata = text.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(iata)) return null;
  const airport = await resolveAirport(iata);
  return airport?.iata === iata ? airport : null;
}

/** Ranked airport suggestions for the chooser combobox. Supports IATA codes,
    airport names, cities, countries, and the broad location aliases accepted
    by resolveAirport. */
export async function searchAirports(text: string, limit = 5): Promise<Airport[]> {
  const q = text.trim().toLowerCase();
  if (!q) return [];
  const airports = await loadAirports();
  const aliasIata = locationAliases[q];

  const scored = airports.flatMap((airport) => {
    const iata = airport.iata.toLowerCase();
    const city = airport.city.toLowerCase();
    const name = airport.name.toLowerCase();
    const country = airport.country.toLowerCase();
    let score = Infinity;
    if (aliasIata === airport.iata) score = 0;
    else if (iata === q) score = 1;
    else if (city === q) score = 2;
    else if (city.startsWith(q)) score = 3;
    else if (name.startsWith(q)) score = 4;
    else if (iata.startsWith(q)) score = 5;
    else if (city.includes(q)) score = 6;
    else if (name.includes(q)) score = 7;
    else if (country.startsWith(q)) score = 8;
    else if (country.includes(q)) score = 9;
    return Number.isFinite(score) ? [{ airport, score }] : [];
  });

  return scored
    .sort((a, b) => a.score - b.score || a.airport.city.localeCompare(b.airport.city) || a.airport.name.localeCompare(b.airport.name))
    .slice(0, limit)
    .map(({ airport }) => airport);
}

// Rough country → continent bucket, only precise enough to pick which
// flight-reality range (fromEurope / fromNA) applies to a resolved origin.
const EUROPE_COUNTRIES = new Set([
  "United Kingdom", "Ireland", "France", "Germany", "Spain", "Portugal", "Italy",
  "Netherlands", "Belgium", "Switzerland", "Austria", "Poland", "Czech Republic",
  "Slovakia", "Hungary", "Romania", "Bulgaria", "Greece", "Croatia", "Slovenia",
  "Serbia", "Bosnia and Herzegovina", "Albania", "North Macedonia", "Montenegro",
  "Kosovo", "Denmark", "Sweden", "Norway", "Finland", "Iceland", "Estonia",
  "Latvia", "Lithuania", "Ukraine", "Moldova", "Belarus", "Luxembourg", "Malta",
  "Cyprus", "Monaco", "Andorra", "San Marino", "Vatican City",
]);
const NORTH_AMERICA_COUNTRIES = new Set([
  "United States", "Canada", "Mexico",
]);

export type Continent = "europe" | "namerica" | "other";

export function continentOf(countryName: string | null | undefined): Continent {
  if (!countryName) return "other";
  if (EUROPE_COUNTRIES.has(countryName)) return "europe";
  if (NORTH_AMERICA_COUNTRIES.has(countryName)) return "namerica";
  return "other";
}
