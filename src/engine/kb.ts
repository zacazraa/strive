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
import { emptyExtremeRefinements, rankExtremePlaces } from "./recommendation";
import { emptyStandardRefinements, rankStandardPlaces } from "./standardRecommendation";
import {
  emptyEstablishedRefinements,
  emptyHiddenRefinements,
  rankEstablishedPlaces,
  rankHiddenPlaces,
} from "./peaceRecommendation";
import { emptyHistoryRefinements, emptyNightlifeRefinements, rankHistoryPlaces, rankNightlifePlaces } from "./cultureRecommendation";

const knowledgeBase = data as KnowledgeBase;

const DEPTH_TO_PATH: Record<Depth, MatchPath> = {
  "meaning-extreme": "adventure_extreme",
  "meaning-moderate": "adventure_standard",
  "peace-disappear": "peace_hidden",
  "peace-exhale": "peace_established",
  "perspective-culture": "culture_history",
  "perspective-nightlife": "culture_nightlife",
};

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
  const isExtreme = filters.depth === "meaning-extreme";
  const isStandard = filters.depth === "meaning-moderate";
  const isHidden = filters.depth === "peace-disappear";
  const isEstablished = filters.depth === "peace-exhale";
  const isHistory = filters.depth === "perspective-culture";
  const isNightlife = filters.depth === "perspective-nightlife";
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
  return isExtreme
    ? rankExtremePlaces(discovered, emptyExtremeRefinements())
    : isStandard
      ? rankStandardPlaces(discovered, emptyStandardRefinements())
      : isHidden
        ? rankHiddenPlaces(discovered, emptyHiddenRefinements())
        : isEstablished
          ? rankEstablishedPlaces(discovered, emptyEstablishedRefinements())
          : isHistory
            ? rankHistoryPlaces(discovered, emptyHistoryRefinements())
            : isNightlife
              ? rankNightlifePlaces(discovered, emptyNightlifeRefinements())
              : discovered;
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
