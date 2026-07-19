import { useEffect, useState } from "react";
import type { Filters } from "./types";
import { ExploreApp, EMPTY_FILTERS } from "./ExploreApp";
import { DEPTH_LABELS, DESIRE_LABELS, TRAVEL_RANGE_LABELS } from "./data/filters";

const STORAGE_KEY = "offbeat.discovery.v7";

function loadFilters(): Filters {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as Partial<Filters>;
    return {
      origin: typeof saved.origin === "string" ? saved.origin : "",
      desire: saved.desire && saved.desire in DESIRE_LABELS ? saved.desire : null,
      depth: saved.depth && saved.depth in DEPTH_LABELS ? saved.depth : null,
      travelRange: saved.travelRange && saved.travelRange in TRAVEL_RANGE_LABELS ? saved.travelRange : null,
    };
  } catch { return EMPTY_FILTERS; }
}

export default function App() {
  const [filters, setFilters] = useState<Filters>(loadFilters);
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(filters)); } catch {} }, [filters]);
  return <div className="shell emotional-shell">
    <ExploreApp filters={filters} onChange={setFilters} />
  </div>;
}
