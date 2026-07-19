import type { Depth, Desire, TravelRange } from "../types";
import { formatRangeDistance, RANGE_KM } from "../engine/range";

export const DESIRES: { id: Desire; label: string; description: string }[] = [
  { id: "meaning", label: "Adventure", description: "Earn the experience." },
  { id: "peace", label: "Peace", description: "Leave the noise behind." },
  { id: "perspective", label: "Culture", description: "See life differently." },
];

export const DEPTHS: Record<Desire, { id: Depth; label: string; description: string }[]> = {
  meaning: [
    { id: "meaning-extreme", label: "Extreme", description: "Remote, intense, earned." },
    { id: "meaning-moderate", label: "Standard", description: "Challenging, but within reach." },
  ],
  peace: [
    { id: "peace-disappear", label: "Hidden gems", description: "Remote, secluded and chosen for silence." },
    { id: "peace-exhale", label: "Established", description: "Comfortable, connected and easier for families." },
  ],
  perspective: [
    { id: "perspective-culture", label: "Culture & history", description: "Art, architecture, tradition and historical depth." },
    { id: "perspective-nightlife", label: "Nightlife", description: "Bars, music, social energy and late nights." },
  ],
};

export const TRAVEL_RANGES: { id: TravelRange; label: string; description: string; maxKm: number | null }[] = [
  { id: "nearby", label: "Nearby", description: `Within ${formatRangeDistance("nearby")}`, maxKm: RANGE_KM.nearby },
  { id: "regional", label: "Wider region", description: `Within ${formatRangeDistance("regional")}`, maxKm: RANGE_KM.regional },
  { id: "continent", label: "Same continent", description: "Anywhere on your continent", maxKm: null },
  { id: "worldwide", label: "Worldwide", description: "Search the whole world", maxKm: null },
];

export const DESIRE_LABELS = Object.fromEntries(DESIRES.map((x) => [x.id, x.label])) as Record<Desire, string>;
export const DEPTH_LABELS = Object.fromEntries(Object.values(DEPTHS).flat().map((x) => [x.id, x.label])) as Record<Depth, string>;
export const TRAVEL_RANGE_LABELS = Object.fromEntries(TRAVEL_RANGES.map((x) => [x.id, x.label])) as Record<TravelRange, string>;
