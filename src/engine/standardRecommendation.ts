import type {
  AdventureStandardRecommendationProfile,
  DiscoveredPlace,
  StandardDuration,
  StandardRefinements,
} from "../types";
import { compareRankedPlaces, diversifyTopResults } from "./ranking";

export const STANDARD_DURATION_OPTIONS = [
  { id: "short", label: "Short · 2–4 hr" },
  { id: "longer", label: "Longer · 4–6 hr" },
] as const;

export const STANDARD_REMOTENESS_OPTIONS = [
  { id: "accessible", label: "Accessible" },
  { id: "more-remote", label: "More remote" },
] as const;

export function emptyStandardRefinements(): StandardRefinements {
  return { durations: [], remoteness: [] };
}

export function hasStandardRefinements(refinements: StandardRefinements): boolean {
  return refinements.durations.length > 0 || refinements.remoteness.length > 0;
}

function profileOf(place: DiscoveredPlace): AdventureStandardRecommendationProfile | null {
  return place.kb.recommendationProfiles?.adventure_standard ?? null;
}

function matchesDuration(profile: AdventureStandardRecommendationProfile, selected: StandardDuration[]): boolean {
  if (!selected.length) return true;
  return selected.some((duration) => duration === "short" ? profile.durationMaxHours <= 4 : profile.durationMaxHours > 4);
}

function matchesRefinements(profile: AdventureStandardRecommendationProfile, refinements: StandardRefinements): boolean {
  return matchesDuration(profile, refinements.durations)
    && (!refinements.remoteness.length || refinements.remoteness.some((level) => (
      level === "accessible" ? profile.remoteness === "Low" : profile.remoteness === "Moderate"
    )));
}

function durationReason(profile: AdventureStandardRecommendationProfile): string {
  const min = Number.isInteger(profile.durationMinHours) ? profile.durationMinHours.toFixed(0) : profile.durationMinHours.toFixed(1);
  const max = Number.isInteger(profile.durationMaxHours) ? profile.durationMaxHours.toFixed(0) : profile.durationMaxHours.toFixed(1);
  return profile.durationMinHours === profile.durationMaxHours ? `${min} hr hike` : `${min}–${max} hr hike`;
}

function fitReasons(profile: AdventureStandardRecommendationProfile): string[] {
  return [
    durationReason(profile),
    profile.landscapeTags[0],
    profile.remoteness === "Low" ? "Accessible setting" : "More remote setting",
  ].filter(Boolean).slice(0, 3);
}

function baseCompare(a: DiscoveredPlace, b: DiscoveredPlace): number {
  return compareRankedPlaces(a, b, profileOf, (aProfile, bProfile) => (
    aProfile.scenicVariety === bProfile.scenicVariety ? 0 : aProfile.scenicVariety === "Exceptional" ? -1 : 1
  ));
}

export function rankStandardPlaces(places: DiscoveredPlace[], refinements: StandardRefinements): DiscoveredPlace[] {
  const eligible = places
    .filter((place) => {
      const profile = profileOf(place);
      return profile != null && matchesRefinements(profile, refinements);
    })
    .map((place) => ({ ...place, fitReasons: fitReasons(profileOf(place)!) }))
    .sort(baseCompare);
  return diversifyTopResults(eligible, profileOf, (profile) => profile.landscapeTags[0] ?? "");
}

export function activeStandardGroups(refinements: StandardRefinements): string[] {
  return [
    refinements.durations.length && "duration",
    refinements.remoteness.length && "remoteness",
  ].filter(Boolean) as string[];
}
