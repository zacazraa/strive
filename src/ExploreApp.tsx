import { useRef, useState } from "react";
import type { DiscoveredPlace, Filters, RefinementsByDepth } from "./types";
import { searchKb } from "./engine/kb";
import { FilterScreen } from "./components/FilterScreen";
import { ResultsScreen, type SearchState } from "./components/ResultsScreen";
import { PlaceScreen } from "./components/PlaceScreen";
import { preloadPlacePhoto } from "./engine/placePhoto";
import { emptyExtremeRefinements } from "./engine/recommendation";
import { emptyStandardRefinements } from "./engine/standardRecommendation";
import { emptyEstablishedRefinements, emptyHiddenRefinements } from "./engine/peaceRecommendation";
import { emptyHistoryRefinements, emptyNightlifeRefinements } from "./engine/cultureRecommendation";

export const EMPTY_FILTERS: Filters = {
  origin: "",
  desire: null,
  depth: null,
  travelRange: null,
};

function emptyRefinementsByDepth(): RefinementsByDepth {
  return {
    "meaning-extreme": emptyExtremeRefinements(),
    "meaning-moderate": emptyStandardRefinements(),
    "peace-disappear": emptyHiddenRefinements(),
    "peace-exhale": emptyEstablishedRefinements(),
    "perspective-culture": emptyHistoryRefinements(),
    "perspective-nightlife": emptyNightlifeRefinements(),
  };
}

type Screen =
  | { name: "filters" }
  | { name: "results" }
  | { name: "place"; place: DiscoveredPlace };

interface Props {
  filters: Filters;
  onChange: (up: (f: Filters) => Filters) => void;
}

/** Discovery brief → curated results → field-note detail flow.
    Search state lives here so drilling into
    a place and coming back restores the batch instantly — no re-search. */
export function ExploreApp({ filters, onChange }: Props) {
  const [screen, setScreen] = useState<Screen>({ name: "filters" });
  const [search, setSearch] = useState<SearchState>({
    found: [], status: "idle",
  });
  const [refinementsByDepth, setRefinementsByDepth] = useState<RefinementsByDepth>(emptyRefinementsByDepth);
  const [visibleResults, setVisibleResults] = useState(12);
  // Bumped per search run; stale async callbacks compare against it and bail.
  const runToken = useRef(0);

  const runSearch = (searchFilters: Filters = filters) => {
    const token = ++runToken.current;
    setSearch({ found: [], status: "searching" });
    searchKb(searchFilters)
      .then(async (found) => {
        if (runToken.current !== token) return;
        setSearch({ found, status: "resolving" });
        const preloadPlaces = found.slice(0, 12);
        await Promise.allSettled(preloadPlaces.map((place) => preloadPlacePhoto({
          directUrl: place.kb.heroPhotoUrl,
          creditUrl: place.kb.photoCreditUrl,
          title: place.name,
          lat: place.lat,
          lon: place.lon,
        })));
        if (runToken.current !== token) return;
        setSearch({ found, status: "done" });
      })
      .catch(() => {
        if (runToken.current === token) setSearch((s) => ({ ...s, status: "error" }));
      });
  };

  const resetResultControls = () => {
    setRefinementsByDepth(emptyRefinementsByDepth());
    setVisibleResults(12);
  };

  const generate = (completedFilters: Filters = filters) => {
    resetResultControls();
    setScreen({ name: "results" });
    runSearch(completedFilters);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const resetToStart = () => {
    runToken.current += 1;
    resetResultControls();
    setSearch({ found: [], status: "idle" });
    onChange(() => EMPTY_FILTERS);
    setScreen({ name: "filters" });
    requestAnimationFrame(() =>
      document.getElementById("strive-chooser")?.scrollIntoView({ block: "start" }),
    );
  };

  const returnHome = () => {
    runToken.current += 1;
    resetResultControls();
    setSearch({ found: [], status: "idle" });
    onChange(() => EMPTY_FILTERS);
    setScreen({ name: "filters" });
    requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  };

  return (
    <>
      {screen.name === "filters" && (
        <FilterScreen
          filters={filters}
          onChange={onChange}
          onHome={returnHome}
          onGenerate={generate}
        />
      )}

      {screen.name === "results" && (
        <ResultsScreen
          filters={filters}
          search={search}
          refinementsByDepth={refinementsByDepth}
          visibleResults={visibleResults}
          onRefinementsChange={(next) => {
            setRefinementsByDepth(next);
            setVisibleResults(12);
          }}
          onVisibleResultsChange={setVisibleResults}
          onRetry={() => runSearch(filters)}
          onReset={resetToStart}
          onHome={returnHome}
          onWidenDistance={() => {
            const next: Filters["travelRange"] = filters.travelRange === "nearby"
              ? "regional"
              : filters.travelRange === "regional"
                ? "continent"
                : "worldwide";
            const widened = { ...filters, travelRange: next };
            onChange(() => widened);
            runSearch(widened);
          }}
          onOpenPlace={(place) => {
            setScreen({ name: "place", place });
            window.scrollTo({ top: 0 });
          }}
          onBack={() => {
            setScreen({ name: "filters" });
            requestAnimationFrame(() => document.getElementById("strive-chooser")?.scrollIntoView());
          }}
        />
      )}

      {screen.name === "place" && (
        <PlaceScreen
          place={screen.place}
          filters={filters}
          onBack={() => {
            setScreen({ name: "results" });
            window.scrollTo({ top: 0 });
          }}
        />
      )}

    </>
  );
}
