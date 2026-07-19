import type {
  CultureHistoryRecommendationProfile,
  CultureNightlifeRecommendationProfile,
  DiscoveredPlace,
  HistoryRefinements,
  HistorySettingFilter,
  NightlifeRefinements,
} from "../types";
import { compareRankedPlaces, diversifyTopResults } from "./ranking";

export const HISTORY_SETTING_OPTIONS = [
  { id: "town-village", label: "Town · village" },
  { id: "district", label: "Historic district" },
  { id: "site-complex", label: "Site complex" },
] as const;

export const HISTORY_FOCUS_OPTIONS = [
  { id: "Ancient", label: "Ancient" },
  { id: "Faith", label: "Faith" },
  { id: "War", label: "War" },
] as const;

export const NIGHT_OUT_OPTIONS = [
  { id: "bars-social", label: "Bars · social" },
  { id: "clubs-dancing", label: "Clubs · dancing" },
] as const;

export const NIGHTLIFE_LAYOUT_OPTIONS = [
  { id: "compact", label: "Compact · easy to hop" },
  { id: "district", label: "District · more to explore" },
] as const;

export function emptyHistoryRefinements(): HistoryRefinements {
  return { settings: [], focuses: [] };
}

export function emptyNightlifeRefinements(): NightlifeRefinements {
  return { nightOut: [], layouts: [] };
}

export function hasHistoryRefinements(refinements: HistoryRefinements): boolean {
  return refinements.settings.length > 0 || refinements.focuses.length > 0;
}

export function hasNightlifeRefinements(refinements: NightlifeRefinements): boolean {
  return refinements.nightOut.length > 0 || refinements.layouts.length > 0;
}

function historyProfile(place: DiscoveredPlace): CultureHistoryRecommendationProfile | null {
  return place.kb.recommendationProfiles?.culture_history ?? null;
}

function nightlifeProfile(place: DiscoveredPlace): CultureNightlifeRecommendationProfile | null {
  return place.kb.recommendationProfiles?.culture_nightlife ?? null;
}

function settingFilter(profile: CultureHistoryRecommendationProfile): HistorySettingFilter {
  if (profile.setting === "Town/village") return "town-village";
  if (profile.setting === "District") return "district";
  return "site-complex";
}

function nightOutFilters(profile: CultureNightlifeRecommendationProfile): ("bars-social" | "clubs-dancing")[] {
  return profile.nightOutTags.map((tag) => tag === "Bars · social" ? "bars-social" : "clubs-dancing");
}

function layoutFilter(profile: CultureNightlifeRecommendationProfile): "compact" | "district" {
  return profile.layout === "Compact" ? "compact" : "district";
}

function nightOutTag(value: "bars-social" | "clubs-dancing"): "Bars · social" | "Clubs · dancing" {
  return value === "bars-social" ? "Bars · social" : "Clubs · dancing";
}

function descriptiveReasons(profile: CultureHistoryRecommendationProfile, refinements: HistoryRefinements): string[];
function descriptiveReasons(profile: CultureNightlifeRecommendationProfile, refinements: NightlifeRefinements): string[];
function descriptiveReasons(
  profile: CultureHistoryRecommendationProfile | CultureNightlifeRecommendationProfile,
  refinements: HistoryRefinements | NightlifeRefinements,
): string[] {
  const preferred: string[] = [];
  const fallback: string[] = [];
  if ("focusTags" in profile) {
    const history = refinements as HistoryRefinements;
    if (history.settings.includes(settingFilter(profile))) preferred.push(profile.setting);
    preferred.push(...history.focuses.filter((focus) => profile.focusTags.includes(focus)));
    fallback.push(profile.setting, ...profile.focusTags);
  } else {
    const nightlife = refinements as NightlifeRefinements;
    preferred.push(...nightlife.nightOut.map(nightOutTag).filter((tag) => profile.nightOutTags.includes(tag)));
    if (nightlife.layouts.includes(layoutFilter(profile))) preferred.push(profile.layout);
    fallback.push(...profile.nightOutTags, profile.layout);
  }
  fallback.push("General 1", "General 2");
  return [...new Set([...preferred, ...fallback])]
    .map((key) => profile.filterDescriptions[key])
    .filter((reason): reason is string => Boolean(reason))
    .slice(0, 3);
}

function compareProfiles(
  a: DiscoveredPlace,
  b: DiscoveredPlace,
  profileOf: (place: DiscoveredPlace) => CultureHistoryRecommendationProfile | CultureNightlifeRecommendationProfile | null,
): number {
  return compareRankedPlaces(a, b, profileOf);
}

export function rankHistoryPlaces(places: DiscoveredPlace[], refinements: HistoryRefinements): DiscoveredPlace[] {
  const ranked = places
    .filter((place) => {
      const profile = historyProfile(place);
      return profile != null
        && (!refinements.settings.length || refinements.settings.includes(settingFilter(profile)))
        && (!refinements.focuses.length || refinements.focuses.some((focus) => profile.focusTags.includes(focus)));
    })
    .map((place) => {
      const profile = historyProfile(place)!;
      return { ...place, fitReasons: descriptiveReasons(profile, refinements) };
    })
    .sort((a, b) => compareProfiles(a, b, historyProfile));
  return diversifyTopResults(ranked, historyProfile, (profile) => profile.focusTags[0] ?? profile.setting);
}

export function rankNightlifePlaces(places: DiscoveredPlace[], refinements: NightlifeRefinements): DiscoveredPlace[] {
  const ranked = places
    .filter((place) => {
      const profile = nightlifeProfile(place);
      return profile != null
        && (!refinements.nightOut.length || refinements.nightOut.some((value) => nightOutFilters(profile).includes(value)))
        && (!refinements.layouts.length || refinements.layouts.includes(layoutFilter(profile)));
    })
    .map((place) => {
      const profile = nightlifeProfile(place)!;
      return { ...place, fitReasons: descriptiveReasons(profile, refinements) };
    })
    .sort((a, b) => compareProfiles(a, b, nightlifeProfile));
  return diversifyTopResults(ranked, nightlifeProfile, (profile) => profile.nightOutTags[0]);
}

export function activeHistoryGroups(refinements: HistoryRefinements): string[] {
  return [refinements.settings.length && "setting", refinements.focuses.length && "historical focus"].filter(Boolean) as string[];
}

export function activeNightlifeGroups(refinements: NightlifeRefinements): string[] {
  return [refinements.nightOut.length && "night out", refinements.layouts.length && "area layout"].filter(Boolean) as string[];
}
