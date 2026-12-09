import data from "../data/kb/destinations.json";
import type {
  CuratedPlace,
  Depth,
  DiscoveredPlace,
  Filters,
  KnowledgeBase,
  MatchPath,
} from "../types";
import { haversineKm, resolveAirport } from "./airports";
import { estimateTravelHours } from "./travel";
import { rangeIncludes } from "./range";
import { emptyRefinementsByDepth, rankPlacesForDepth } from "./depthRecommendation";

const knowledgeBase = data as KnowledgeBase;

const placesById = new Map(knowledgeBase.places.map((place) => [place.id, place]));

/** A place by its id, for screens that are not tied to one search. */
export function getCuratedPlace(id: string): CuratedPlace | null {
  return placesById.get(id) ?? null;
}

const DEPTH_TO_PATH: Record<Depth, MatchPath> = {
  "meaning-extreme": "adventure_extreme",
  "meaning-moderate": "adventure_standard",
  "peace-disappear": "peace_hidden",
  "peace-exhale": "peace_established",
  "perspective-culture": "culture_history",
  "perspective-nightlife": "culture_nightlife",
};

/** The chooser depth a category belongs to. */
export function depthForPath(path: MatchPath): Depth | null {
  const match = (Object.entries(DEPTH_TO_PATH) as [Depth, MatchPath][]).find(([, value]) => value === path);
  return match ? match[0] : null;
}

async function practicalGateway(place: CuratedPlace) {
  const airport = await resolveAirport(place.gatewayIata);
  if (!airport) return null;
  return {
    iata: airport.iata,
    city: airport.city,
    country: airport.country,
    lat: airport.lat,
    lon: airport.lon,
    distanceKm: Math.round(
      haversineKm(place.coords.lat, place.coords.lon, airport.lat, airport.lon),
    ),
  };
}

/**
 * The candidate pool, eligibility tags, destination copy, gateway, route and
 * daily budget all come from the generated Excel dataset. Airport coordinates
 * are used only to apply the user's distance tolerance to those candidates.
 */
export async function searchKb(filters: Filters): Promise<DiscoveredPlace[]> {
  if (!filters.depth) return [];
  const origin = await resolveAirport(filters.origin);
  const requestedPath = DEPTH_TO_PATH[filters.depth];

  const candidates = knowledgeBase.places
    .flatMap((place) => {
      if (!place.matchPaths.includes(requestedPath)) return [];
      const distance = origin
        ? haversineKm(origin.lat, origin.lon, place.coords.lat, place.coords.lon)
        : null;
      const estimatedTravelHours = distance == null ? null : estimateTravelHours(distance);
      if (!rangeIncludes(
        filters.travelRange,
        distance,
        origin?.country ?? null,
        place.country,
        origin ? { lat: origin.lat, lon: origin.lon } : null,
        place.coords,
      )) return [];
      return [{ place, matchPath: requestedPath, distanceFromOriginKm: distance == null ? null : Math.round(distance), estimatedTravelHours }];
    });

  // Return the complete matching collection. The knowledge base is curated,
  // so silently hiding valid records behind an arbitrary page-size cap makes
  // the results look incomplete.
  const discovered = await Promise.all(
    candidates.map(async ({ place, matchPath, distanceFromOriginKm, estimatedTravelHours }) => {
      const gateway = await practicalGateway(place);
      return {
        id: `kb-${place.id}`,
        name: place.name,
        country: place.country,
        tagline: place.blurb,
        lat: place.coords.lat,
        lon: place.coords.lon,
        gateway,
        kb: place,
        matchPath,
        distanceFromOriginKm,
        estimatedTravelHours,
        fitReasons: [],
      } satisfies DiscoveredPlace;
    }),
  );
  return rankPlacesForDepth(filters.depth, discovered, emptyRefinementsByDepth());
}

export async function getRangeAvailability(
  filters: Filters,
): Promise<Record<"nearby" | "regional" | "continent" | "worldwide", number>> {
  if (!filters.depth) return { nearby: 0, regional: 0, continent: 0, worldwide: 0 };
  const origin = await resolveAirport(filters.origin);
  const requestedPath = DEPTH_TO_PATH[filters.depth];
  const ranges = ["nearby", "regional", "continent", "worldwide"] as const;
  const counts: Record<(typeof ranges)[number], number> = {
    nearby: 0,
    regional: 0,
    continent: 0,
    worldwide: 0,
  };

  for (const place of knowledgeBase.places) {
    if (!place.matchPaths.includes(requestedPath)) continue;
    const distance = origin
      ? haversineKm(origin.lat, origin.lon, place.coords.lat, place.coords.lon)
      : null;
    for (const range of ranges) {
      if (rangeIncludes(
        range,
        distance,
        origin?.country ?? null,
        place.country,
        origin ? { lat: origin.lat, lon: origin.lon } : null,
        place.coords,
      )) counts[range] += 1;
    }
  }

  return counts;
}

export interface RangePreview { place: CuratedPlace; distanceKm: number | null }

/** One photographed place to stand for each travel range: the nearest place the
    narrower ranges have not already shown, and the farthest for worldwide. */
export async function getRangePreviews(
  filters: Filters,
): Promise<Record<"nearby" | "regional" | "continent" | "worldwide", RangePreview | null>> {
  const previews: Record<"nearby" | "regional" | "continent" | "worldwide", RangePreview | null> = {
    nearby: null, regional: null, continent: null, worldwide: null,
  };
  if (!filters.depth) return previews;
  const origin = await resolveAirport(filters.origin);
  const requestedPath = DEPTH_TO_PATH[filters.depth];
  const matches = knowledgeBase.places
    .filter((place) => place.matchPaths.includes(requestedPath) && place.heroPhotoUrl)
    .map((place) => ({
      place,
      distance: origin ? haversineKm(origin.lat, origin.lon, place.coords.lat, place.coords.lon) : null,
    }))
    .sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0));
  const used = new Set<string>();
  for (const range of ["nearby", "regional", "continent", "worldwide"] as const) {
    const inRange = matches.filter(({ place, distance }) => !used.has(place.id) && rangeIncludes(
      range,
      distance,
      origin?.country ?? null,
      place.country,
      origin ? { lat: origin.lat, lon: origin.lon } : null,
      place.coords,
    ));
    const pick = range === "worldwide" ? inRange[inRange.length - 1] : inRange[0];
    if (!pick) continue;
    used.add(pick.place.id);
    previews[range] = { place: pick.place, distanceKm: pick.distance == null ? null : Math.round(pick.distance) };
  }
  return previews;
}
