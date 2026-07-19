import type { DiscoveredPlace, EditorialPriority } from "../types";

interface RankedProfile {
  editorialPriority: EditorialPriority;
}

const PRIORITY_ORDER: Record<EditorialPriority, number> = {
  featured: 0,
  strong: 1,
  supporting: 2,
};

function compareRankedPlaces<P extends RankedProfile>(
  a: DiscoveredPlace,
  b: DiscoveredPlace,
  profileOf: (place: DiscoveredPlace) => P | null,
  compareWithinTier?: (a: P, b: P) => number,
): number {
  const aProfile = profileOf(a)!;
  const bProfile = profileOf(b)!;
  const priority = PRIORITY_ORDER[aProfile.editorialPriority] - PRIORITY_ORDER[bProfile.editorialPriority];
  if (priority) return priority;
  const withinTier = compareWithinTier?.(aProfile, bProfile) ?? 0;
  if (withinTier) return withinTier;
  const freshness = (b.kb.research.lastVerified ?? "").localeCompare(a.kb.research.lastVerified ?? "");
  return freshness || a.name.localeCompare(b.name);
}

function diversifyTopResults<P extends RankedProfile>(
  sorted: DiscoveredPlace[],
  profileOf: (place: DiscoveredPlace) => P | null,
  primaryTag: (profile: P) => string,
  limit = 12,
): DiscoveredPlace[] {
  const result: DiscoveredPlace[] = [];
  const countryCounts = new Map<string, number>();
  const tagCounts = new Map<string, number>();
  for (const priority of ["featured", "strong", "supporting"] as const) {
    const remaining = sorted.filter((place) => profileOf(place)?.editorialPriority === priority);
    while (remaining.length && result.length < limit) {
      let bestIndex = 0;
      let bestPenalty = Infinity;
      remaining.forEach((place, index) => {
        const tag = primaryTag(profileOf(place)!);
        const penalty = (countryCounts.get(place.country) ?? 0) * 2 + (tagCounts.get(tag) ?? 0);
        if (penalty < bestPenalty) {
          bestPenalty = penalty;
          bestIndex = index;
        }
      });
      const [selected] = remaining.splice(bestIndex, 1);
      result.push(selected);
      const tag = primaryTag(profileOf(selected)!);
      countryCounts.set(selected.country, (countryCounts.get(selected.country) ?? 0) + 1);
      tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
    }
    if (result.length >= limit) break;
  }
  const chosen = new Set(result.map((place) => place.id));
  return [...result, ...sorted.filter((place) => !chosen.has(place.id))];
}

export function rankPlaces<P extends RankedProfile>({
  places,
  profileOf,
  matches,
  fitReasons,
  primaryTag,
  compareWithinTier,
}: {
  places: DiscoveredPlace[];
  profileOf: (place: DiscoveredPlace) => P | null;
  matches: (profile: P) => boolean;
  fitReasons: (profile: P) => string[];
  primaryTag: (profile: P) => string;
  compareWithinTier?: (a: P, b: P) => number;
}): DiscoveredPlace[] {
  const ranked = places
    .flatMap((place) => {
      const profile = profileOf(place);
      return profile != null && matches(profile)
        ? [{ ...place, fitReasons: fitReasons(profile) }]
        : [];
    })
    .sort((a, b) => compareRankedPlaces(a, b, profileOf, compareWithinTier));
  return diversifyTopResults(ranked, profileOf, primaryTag);
}
