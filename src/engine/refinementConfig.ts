import type { Depth, RefinementsByDepth } from "../types";
import { EXTREME_DIFFICULTY_OPTIONS, EXTREME_DURATION_OPTIONS, EXTREME_REMOTENESS_OPTIONS } from "./recommendation";
import { STANDARD_DURATION_OPTIONS, STANDARD_REMOTENESS_OPTIONS } from "./standardRecommendation";
import {
  ESTABLISHED_ACCESS_OPTIONS,
  ESTABLISHED_POPULARITY_OPTIONS,
  HIDDEN_ACCESS_OPTIONS,
  HIDDEN_SECLUSION_OPTIONS,
} from "./peaceRecommendation";
import {
  HISTORY_FOCUS_OPTIONS,
  HISTORY_SETTING_OPTIONS,
  NIGHTLIFE_LAYOUT_OPTIONS,
  NIGHT_OUT_OPTIONS,
} from "./cultureRecommendation";
import { emptyRefinementsByDepth } from "./depthRecommendation";

export interface RefinementGroupConfig {
  /** Property name inside that path's refinement object. */
  key: string;
  title: string;
  options: readonly { id: string; label: string }[];
}

/** The optional filters shown above results, per path. Ranking stays in the engine. */
export const REFINEMENT_GROUPS: Record<Depth, RefinementGroupConfig[]> = {
  "meaning-extreme": [
    { key: "durations", title: "Duration", options: EXTREME_DURATION_OPTIONS },
    { key: "difficulties", title: "Difficulty", options: EXTREME_DIFFICULTY_OPTIONS },
    { key: "remoteness", title: "Remoteness", options: EXTREME_REMOTENESS_OPTIONS },
  ],
  "meaning-moderate": [
    { key: "durations", title: "Duration", options: STANDARD_DURATION_OPTIONS },
    { key: "remoteness", title: "Remoteness", options: STANDARD_REMOTENESS_OPTIONS },
  ],
  "peace-disappear": [
    { key: "access", title: "Access", options: HIDDEN_ACCESS_OPTIONS },
    { key: "seclusion", title: "Seclusion", options: HIDDEN_SECLUSION_OPTIONS },
  ],
  "peace-exhale": [
    { key: "access", title: "Access", options: ESTABLISHED_ACCESS_OPTIONS },
    { key: "popularity", title: "Popularity", options: ESTABLISHED_POPULARITY_OPTIONS },
  ],
  "perspective-culture": [
    { key: "settings", title: "Setting", options: HISTORY_SETTING_OPTIONS },
    { key: "focuses", title: "Historical focus", options: HISTORY_FOCUS_OPTIONS },
  ],
  "perspective-nightlife": [
    { key: "nightOut", title: "Night out", options: NIGHT_OUT_OPTIONS },
    { key: "layouts", title: "Area layout", options: NIGHTLIFE_LAYOUT_OPTIONS },
  ],
};

type Selections = Record<string, string[]>;

export function selectionsFor(depth: Depth, refinements: RefinementsByDepth): Selections {
  return refinements[depth] as unknown as Selections;
}

export function toggleRefinement(depth: Depth, refinements: RefinementsByDepth, key: string, value: string): RefinementsByDepth {
  const current = selectionsFor(depth, refinements);
  const selected = current[key] ?? [];
  const next = selected.includes(value) ? selected.filter((item) => item !== value) : [...selected, value];
  return { ...refinements, [depth]: { ...current, [key]: next } } as RefinementsByDepth;
}

export function clearRefinements(depth: Depth, refinements: RefinementsByDepth): RefinementsByDepth {
  return { ...refinements, [depth]: emptyRefinementsByDepth()[depth] } as RefinementsByDepth;
}

export function activeRefinementTitles(depth: Depth, refinements: RefinementsByDepth): string[] {
  const current = selectionsFor(depth, refinements);
  return REFINEMENT_GROUPS[depth].filter((group) => (current[group.key] ?? []).length > 0).map((group) => group.title.toLowerCase());
}
