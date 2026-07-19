import type {
  DiscoveredPlace,
  EstablishedAccessFilter,
  EstablishedRefinements,
  HiddenAccessFilter,
  HiddenRefinements,
  PeaceEstablishedRecommendationProfile,
  PeaceHiddenRecommendationProfile,
} from "../types";
import { rankPlaces } from "./ranking";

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

export function rankHiddenPlaces(places: DiscoveredPlace[], refinements: HiddenRefinements): DiscoveredPlace[] {
  return rankPlaces({
    places,
    profileOf: hiddenProfile,
    matches: (profile) => matchesHidden(profile, refinements),
    fitReasons: (profile) => {
      const seclusion = profile.seclusion === "Very high" ? "Hidden setting" : "High seclusion";
      return [hiddenAccessReason(profile), profile.landscapeTags[0], seclusion].slice(0, 3);
    },
    primaryTag: (profile) => profile.landscapeTags[0] ?? "",
  });
}

export function rankEstablishedPlaces(places: DiscoveredPlace[], refinements: EstablishedRefinements): DiscoveredPlace[] {
  return rankPlaces({
    places,
    profileOf: establishedProfile,
    matches: (profile) => matchesEstablished(profile, refinements),
    fitReasons: (profile) => {
      const popularity = profile.popularity === "High" ? "High popularity" : "Low popularity";
      return [establishedAccessReason(profile), profile.landscapeTags[0], popularity].slice(0, 3);
    },
    primaryTag: (profile) => profile.landscapeTags[0] ?? "",
  });
}

export function activeHiddenGroups(refinements: HiddenRefinements): string[] {
  return [refinements.access.length && "access", refinements.seclusion.length && "seclusion"].filter(Boolean) as string[];
}

export function activeEstablishedGroups(refinements: EstablishedRefinements): string[] {
  return [refinements.access.length && "access", refinements.popularity.length && "popularity"].filter(Boolean) as string[];
}
