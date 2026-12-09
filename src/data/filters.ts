import type { Depth, Desire, TravelRange } from "../types";
import { formatRangeDistance, RANGE_KM } from "../engine/range";

interface DepthOption {
  id: Depth;
  label: string;
  description: string;
  context: string;
  image: string;
}

export const DESIRES: { id: Desire; label: string; description: string; image: string; question: string; note?: string }[] = [
  { id: "meaning", label: "Adventure", description: "Hard-earned, remote, beautiful.", image: "/images/meaning.jpg", question: "How intense?" },
  { id: "peace", label: "Peace", description: "Slow, quiet, restorative.", image: "/images/peace-choice.png", question: "What kind of peace?" },
  { id: "perspective", label: "Culture", description: "Lived-in, historic, alive.", image: "/images/culture-choice.png", question: "Which side of culture?" },
];

export const DEPTHS: Record<Desire, DepthOption[]> = {
  meaning: [
    {
      id: "meaning-extreme",
      label: "Extreme",
      description: "Remote, intense, earned.",
      context: "Explore the most intense hikes and remote places the world has to offer.",
      image: "/images/adventure-extreme.png",
    },
    {
      id: "meaning-moderate",
      label: "Standard",
      description: "Challenging, but within reach.",
      context: "Find rewarding hikes and wild landscapes with a softer landing.",
      image: "/images/adventure-standard.png",
    },
  ],
  peace: [
    {
      id: "peace-disappear",
      label: "Hidden gems",
      description: "Remote, secluded and chosen for silence.",
      context: "Disappear into secluded places shaped by silence, space and a slower rhythm.",
      image: "/images/peace-hidden-gems.png",
    },
    {
      id: "peace-exhale",
      label: "Established",
      description: "Comfortable, connected and easier for families.",
      context: "Slow down in peaceful places with comfort, connection and room to breathe.",
      image: "/images/peace-established.png",
    },
  ],
  perspective: [
    {
      id: "perspective-culture",
      label: "Culture & history",
      description: "Art, architecture, tradition and historical depth.",
      context: "Step into places where history, art and local tradition still shape daily life.",
      image: "/images/culture-history.png",
    },
    {
      id: "perspective-nightlife",
      label: "Nightlife",
      description: "Bars, music, social energy and late nights.",
      context: "Experience places that come alive through music, bars and nights that run late.",
      image: "/images/culture-nightlife.png",
    },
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
