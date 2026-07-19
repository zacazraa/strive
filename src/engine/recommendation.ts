import type {
  AdventureExtremeRecommendationProfile,
  DiscoveredPlace,
  ExtremeDifficulty,
  ExtremeDuration,
  ExtremeRefinements,
  ExtremeRemotenessFilter,
} from "../types";
import { compareRankedPlaces, diversifyTopResults } from "./ranking";

export const EXTREME_DURATION_OPTIONS = [
  { id: "day-hike", label: "Day hike" },
  { id: "multi-day", label: "Multi-day" },
] as const;

export const EXTREME_DIFFICULTY_OPTIONS = [
  { id: "Hard", label: "Hard" },
  { id: "Expert", label: "Expert" },
] as const satisfies readonly { id: ExtremeDifficulty; label: string }[];

export const EXTREME_REMOTENESS_OPTIONS = [
  { id: "high", label: "High" },
  { id: "extreme", label: "Extreme" },
] as const satisfies readonly { id: ExtremeRemotenessFilter; label: string }[];

export function emptyExtremeRefinements(): ExtremeRefinements {
  return { durations: [], difficulties: [], remoteness: [] };
}

export function hasExtremeRefinements(refinements: ExtremeRefinements): boolean {
  return Object.values(refinements).some((values) => values.length > 0);
}

function profileOf(place: DiscoveredPlace): AdventureExtremeRecommendationProfile | null {
  return place.kb.recommendationProfiles?.adventure_extreme ?? null;
}

function matchesDuration(profile: AdventureExtremeRecommendationProfile, selected: ExtremeDuration[]): boolean {
  if (!selected.length) return true;
  return selected.some((duration) => duration === "day-hike" ? profile.tripDays === 1 : profile.tripDays > 1);
}

function matchesRefinements(profile: AdventureExtremeRecommendationProfile, refinements: ExtremeRefinements): boolean {
  return matchesDuration(profile, refinements.durations)
    && (!refinements.difficulties.length || refinements.difficulties.includes(profile.difficulty))
    && (!refinements.remoteness.length || refinements.remoteness.some((level) => (
      level === "high" ? profile.remoteness === "High" : profile.remoteness !== "High"
    )));
}

function durationReason(profile: AdventureExtremeRecommendationProfile): string {
  if (profile.tripDays > 1) return `${profile.tripDays} days`;
  if (profile.durationMinHours == null || profile.durationMaxHours == null) return "Full-day route";
  const min = Number.isInteger(profile.durationMinHours) ? profile.durationMinHours.toFixed(0) : profile.durationMinHours.toFixed(1);
  const max = Number.isInteger(profile.durationMaxHours) ? profile.durationMaxHours.toFixed(0) : profile.durationMaxHours.toFixed(1);
  return profile.durationMinHours === profile.durationMaxHours ? `${min} hr day` : `${min}–${max} hr day`;
}

function fitReasons(profile: AdventureExtremeRecommendationProfile): string[] {
  return [
    durationReason(profile),
    profile.landscapeTags[0],
    `${profile.remoteness} remoteness`,
  ].filter(Boolean).slice(0, 3);
}

function baseCompare(a: DiscoveredPlace, b: DiscoveredPlace): number {
  return compareRankedPlaces(a, b, profileOf, (aProfile, bProfile) => (
    aProfile.scenicVariety === bProfile.scenicVariety ? 0 : aProfile.scenicVariety === "Exceptional" ? -1 : 1
  ));
}

export function rankExtremePlaces(places: DiscoveredPlace[], refinements: ExtremeRefinements): DiscoveredPlace[] {
  const eligible = places
    .filter((place) => {
      const profile = profileOf(place);
      return profile != null && matchesRefinements(profile, refinements);
    })
    .map((place) => ({ ...place, fitReasons: fitReasons(profileOf(place)!) }))
    .sort(baseCompare);
  return diversifyTopResults(eligible, profileOf, (profile) => profile.landscapeTags[0] ?? "");
}

export function activeExtremeGroups(refinements: ExtremeRefinements): string[] {
  return [
    refinements.durations.length && "duration",
    refinements.difficulties.length && "difficulty",
    refinements.remoteness.length && "remoteness",
  ].filter(Boolean) as string[];
}
