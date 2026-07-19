import type { Filters } from "../types";
import { DEPTH_LABELS, DESIRE_LABELS, TRAVEL_RANGE_LABELS } from "../data/filters";

export function fmtMoney(n: number): string { return "$" + Math.round(n).toLocaleString("en-US"); }
export function describeFilters(f: Filters): string {
  return [f.desire && DESIRE_LABELS[f.desire], f.depth && DEPTH_LABELS[f.depth], f.travelRange && TRAVEL_RANGE_LABELS[f.travelRange]].filter(Boolean).join(" · ");
}
