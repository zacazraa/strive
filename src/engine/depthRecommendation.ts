import type { Depth, DiscoveredPlace, RefinementsByDepth } from "../types";
import {
  emptyExtremeRefinements,
  hasExtremeRefinements,
  rankExtremePlaces,
} from "./recommendation";
import {
  emptyStandardRefinements,
  hasStandardRefinements,
  rankStandardPlaces,
} from "./standardRecommendation";
import {
  emptyEstablishedRefinements,
  emptyHiddenRefinements,
  hasEstablishedRefinements,
  hasHiddenRefinements,
  rankEstablishedPlaces,
  rankHiddenPlaces,
} from "./peaceRecommendation";
import {
  emptyHistoryRefinements,
  emptyNightlifeRefinements,
  hasHistoryRefinements,
  hasNightlifeRefinements,
  rankHistoryPlaces,
  rankNightlifePlaces,
} from "./cultureRecommendation";

export function emptyRefinementsByDepth(): RefinementsByDepth {
  return {
    "meaning-extreme": emptyExtremeRefinements(),
    "meaning-moderate": emptyStandardRefinements(),
    "peace-disappear": emptyHiddenRefinements(),
    "peace-exhale": emptyEstablishedRefinements(),
    "perspective-culture": emptyHistoryRefinements(),
    "perspective-nightlife": emptyNightlifeRefinements(),
  };
}

export function hasRefinementsForDepth(
  depth: Depth,
  refinements: RefinementsByDepth,
): boolean {
  switch (depth) {
    case "meaning-extreme": return hasExtremeRefinements(refinements[depth]);
    case "meaning-moderate": return hasStandardRefinements(refinements[depth]);
    case "peace-disappear": return hasHiddenRefinements(refinements[depth]);
    case "peace-exhale": return hasEstablishedRefinements(refinements[depth]);
    case "perspective-culture": return hasHistoryRefinements(refinements[depth]);
    case "perspective-nightlife": return hasNightlifeRefinements(refinements[depth]);
  }
}

export function rankPlacesForDepth(
  depth: Depth,
  places: DiscoveredPlace[],
  refinements: RefinementsByDepth,
): DiscoveredPlace[] {
  switch (depth) {
    case "meaning-extreme": return rankExtremePlaces(places, refinements[depth]);
    case "meaning-moderate": return rankStandardPlaces(places, refinements[depth]);
    case "peace-disappear": return rankHiddenPlaces(places, refinements[depth]);
    case "peace-exhale": return rankEstablishedPlaces(places, refinements[depth]);
    case "perspective-culture": return rankHistoryPlaces(places, refinements[depth]);
    case "perspective-nightlife": return rankNightlifePlaces(places, refinements[depth]);
  }
}
