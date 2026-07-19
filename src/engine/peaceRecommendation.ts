import type {
  DiscoveredPlace,
  EstablishedAccessFilter,
  EstablishedRefinements,
  HiddenAccessFilter,
  HiddenRefinements,
  PeaceEstablishedRecommendationProfile,
  PeaceHiddenRecommendationProfile,
} from "../types";
import { compareRankedPlaces, diversifyTopResults } from "./ranking";

export const HIDDEN_ACCESS_OPTIONS = [
  { id: "walk", label: "On foot" },
  { id: "water", label: "Water access" },
] as const;

export const HIDDEN_SECLUSION_OPTIONS = [
  { id: "high", label: "High" },
  { id: "very-high", label: "Hidden" },
] as const;

export const ESTABLISHED_ACCESS_OPTIONS = [
  { id: "public-transport", label: "Public transport" },
  { id: "taxi", label: "Taxi · Uber" },
] as const;

export const ESTABLISHED_POPULARITY_OPTIONS = [
  { id: "low", label: "Low" },
  { id: "high", label: "High" },
] as const;

export function emptyHiddenRefinements(): HiddenRefinements {
  return { access: [], seclusion: [] };
}

export function emptyEstablishedRefinements(): EstablishedRefinements {
  return { access: [], popularity: [] };
}

export function hasHiddenRefinements(refinements: HiddenRefinements): boolean {
  return refinements.access.length > 0 || refinements.seclusion.length > 0;
}

export function hasEstablishedRefinements(refinements: EstablishedRefinements): boolean {
  return refinements.access.length > 0 || refinements.popularity.length > 0;
}

function hiddenProfile(place: DiscoveredPlace): PeaceHiddenRecommendationProfile | null {
  return place.kb.recommendationProfiles?.peace_hidden ?? null;
}

function establishedProfile(place: DiscoveredPlace): PeaceEstablishedRecommendationProfile | null {
  return place.kb.recommendationProfiles?.peace_established ?? null;
}

function hiddenAccess(profile: PeaceHiddenRecommendationProfile): HiddenAccessFilter {
  return profile.accessMode === "Walk" ? "walk" : "water";
}

function establishedAccess(profile: PeaceEstablishedRecommendationProfile): EstablishedAccessFilter[] {
  return profile.accessMode === "Taxi" ? ["taxi"] : ["public-transport"];
}

function matchesHidden(profile: PeaceHiddenRecommendationProfile, refinements: HiddenRefinements): boolean {
  return (!refinements.access.length || refinements.access.includes(hiddenAccess(profile)))
    && (!refinements.seclusion.length || refinements.seclusion.some((value) => (
      value === "high" ? profile.seclusion === "High" : profile.seclusion === "Very high"
    )));
}

function matchesEstablished(profile: PeaceEstablishedRecommendationProfile, refinements: EstablishedRefinements): boolean {
  return (!refinements.access.length || refinements.access.some((value) => establishedAccess(profile).includes(value)))
    && (!refinements.popularity.length || refinements.popularity.some((value) => (
      value === "low" ? profile.popularity === "Low" : profile.popularity === "High"
    )));
}

function hiddenAccessReason(profile: PeaceHiddenRecommendationProfile): string {
  if (profile.accessMode === "Walk" && profile.accessMinutes != null) return `${profile.accessMinutes} min walk`;
  return `${profile.accessMode} access`;
}

function establishedAccessReason(profile: PeaceEstablishedRecommendationProfile): string {
  if (profile.accessMode === "Taxi") return "Taxi · Uber access";
  return "Public transport access";
}

function compareProfiles(
  a: DiscoveredPlace,
  b: DiscoveredPlace,
  profileOf: (place: DiscoveredPlace) => PeaceHiddenRecommendationProfile | PeaceEstablishedRecommendationProfile | null,
): number {
  return compareRankedPlaces(a, b, profileOf);
}

export function rankHiddenPlaces(places: DiscoveredPlace[], refinements: HiddenRefinements): DiscoveredPlace[] {
  const ranked = places
    .filter((place) => {
      const profile = hiddenProfile(place);
      return profile != null && matchesHidden(profile, refinements);
    })
    .map((place) => {
      const profile = hiddenProfile(place)!;
      const seclusion = profile.seclusion === "Very high" ? "Hidden setting" : "High seclusion";
      return { ...place, fitReasons: [hiddenAccessReason(profile), profile.landscapeTags[0], seclusion].slice(0, 3) };
    })
    .sort((a, b) => compareProfiles(a, b, hiddenProfile));
  return diversifyTopResults(ranked, hiddenProfile, (profile) => profile.landscapeTags[0] ?? "");
}

export function rankEstablishedPlaces(places: DiscoveredPlace[], refinements: EstablishedRefinements): DiscoveredPlace[] {
  const ranked = places
    .filter((place) => {
      const profile = establishedProfile(place);
      return profile != null && matchesEstablished(profile, refinements);
    })
    .map((place) => {
      const profile = establishedProfile(place)!;
      const popularity = profile.popularity === "High" ? "High popularity" : "Low popularity";
      return { ...place, fitReasons: [establishedAccessReason(profile), profile.landscapeTags[0], popularity].slice(0, 3) };
    })
    .sort((a, b) => compareProfiles(a, b, establishedProfile));
  return diversifyTopResults(ranked, establishedProfile, (profile) => profile.landscapeTags[0] ?? "");
}

export function activeHiddenGroups(refinements: HiddenRefinements): string[] {
  return [refinements.access.length && "access", refinements.seclusion.length && "seclusion"].filter(Boolean) as string[];
}

export function activeEstablishedGroups(refinements: EstablishedRefinements): string[] {
  return [refinements.access.length && "access", refinements.popularity.length && "popularity"].filter(Boolean) as string[];
}
