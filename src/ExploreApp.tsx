import { useRef, useState } from "react";
import type { DiscoveredPlace, EstablishedRefinements, ExtremeRefinements, Filters, HiddenRefinements, HistoryRefinements, NightlifeRefinements, StandardRefinements } from "./types";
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
    found: [], status: "idle", progress: { found: 0, total: 0 },
  });
  const [extremeRefinements, setExtremeRefinements] = useState<ExtremeRefinements>(emptyExtremeRefinements);
  const [visibleExtremeResults, setVisibleExtremeResults] = useState(12);
  const [standardRefinements, setStandardRefinements] = useState<StandardRefinements>(emptyStandardRefinements);
  const [visibleStandardResults, setVisibleStandardResults] = useState(12);
  const [hiddenRefinements, setHiddenRefinements] = useState<HiddenRefinements>(emptyHiddenRefinements);
  const [visibleHiddenResults, setVisibleHiddenResults] = useState(12);
  const [establishedRefinements, setEstablishedRefinements] = useState<EstablishedRefinements>(emptyEstablishedRefinements);
  const [visibleEstablishedResults, setVisibleEstablishedResults] = useState(12);
  const [historyRefinements, setHistoryRefinements] = useState<HistoryRefinements>(emptyHistoryRefinements);
  const [visibleHistoryResults, setVisibleHistoryResults] = useState(12);
  const [nightlifeRefinements, setNightlifeRefinements] = useState<NightlifeRefinements>(emptyNightlifeRefinements);
  const [visibleNightlifeResults, setVisibleNightlifeResults] = useState(12);
  // Bumped per search run; stale async callbacks compare against it and bail.
  const runToken = useRef(0);

  const runSearch = (searchFilters: Filters = filters) => {
    const token = ++runToken.current;
    setSearch({ found: [], status: "searching", progress: { found: 0, total: 0 } });
    searchKb(searchFilters)
      .then(async (found) => {
        if (runToken.current !== token) return;
        setSearch({ found, status: "resolving", progress: { found: 0, total: found.length } });
        const preloadPlaces = found.slice(0, 12);
        await Promise.allSettled(preloadPlaces.map((place) => preloadPlacePhoto({
          directUrl: place.kb.heroPhotoUrl,
          creditUrl: place.kb.photoCreditUrl,
          title: place.name,
          lat: place.lat,
          lon: place.lon,
        })));
        if (runToken.current !== token) return;
        setSearch({ found, status: "done", progress: { found: found.length, total: found.length } });
      })
      .catch(() => {
        if (runToken.current === token) setSearch((s) => ({ ...s, status: "error" }));
      });
  };

  const generate = (completedFilters: Filters = filters) => {
    setExtremeRefinements(emptyExtremeRefinements());
    setVisibleExtremeResults(12);
    setStandardRefinements(emptyStandardRefinements());
    setVisibleStandardResults(12);
    setHiddenRefinements(emptyHiddenRefinements());
    setVisibleHiddenResults(12);
    setEstablishedRefinements(emptyEstablishedRefinements());
    setVisibleEstablishedResults(12);
    setHistoryRefinements(emptyHistoryRefinements());
    setVisibleHistoryResults(12);
    setNightlifeRefinements(emptyNightlifeRefinements());
    setVisibleNightlifeResults(12);
    setScreen({ name: "results" });
    runSearch(completedFilters);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const resetToStart = () => {
    runToken.current += 1;
    setExtremeRefinements(emptyExtremeRefinements());
    setVisibleExtremeResults(12);
    setStandardRefinements(emptyStandardRefinements());
    setVisibleStandardResults(12);
    setHiddenRefinements(emptyHiddenRefinements());
    setVisibleHiddenResults(12);
    setEstablishedRefinements(emptyEstablishedRefinements());
    setVisibleEstablishedResults(12);
    setHistoryRefinements(emptyHistoryRefinements());
    setVisibleHistoryResults(12);
    setNightlifeRefinements(emptyNightlifeRefinements());
    setVisibleNightlifeResults(12);
    setSearch({ found: [], status: "idle", progress: { found: 0, total: 0 } });
    onChange(() => EMPTY_FILTERS);
    setScreen({ name: "filters" });
    requestAnimationFrame(() =>
      document.getElementById("strive-chooser")?.scrollIntoView({ block: "start" }),
    );
  };

  const returnHome = () => {
    runToken.current += 1;
    setExtremeRefinements(emptyExtremeRefinements());
    setVisibleExtremeResults(12);
    setStandardRefinements(emptyStandardRefinements());
    setVisibleStandardResults(12);
    setHiddenRefinements(emptyHiddenRefinements());
    setVisibleHiddenResults(12);
    setEstablishedRefinements(emptyEstablishedRefinements());
    setVisibleEstablishedResults(12);
    setHistoryRefinements(emptyHistoryRefinements());
    setVisibleHistoryResults(12);
    setNightlifeRefinements(emptyNightlifeRefinements());
    setVisibleNightlifeResults(12);
    setSearch({ found: [], status: "idle", progress: { found: 0, total: 0 } });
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
          onReset={() => onChange(() => EMPTY_FILTERS)}
          onHome={returnHome}
          onGenerate={generate}
        />
      )}

      {screen.name === "results" && (
        <ResultsScreen
          filters={filters}
          search={search}
          extremeRefinements={extremeRefinements}
          visibleExtremeResults={visibleExtremeResults}
          onExtremeRefinementsChange={(next) => {
            setExtremeRefinements(next);
            setVisibleExtremeResults(12);
          }}
          onVisibleExtremeResultsChange={setVisibleExtremeResults}
          standardRefinements={standardRefinements}
          visibleStandardResults={visibleStandardResults}
          onStandardRefinementsChange={(next) => {
            setStandardRefinements(next);
            setVisibleStandardResults(12);
          }}
          onVisibleStandardResultsChange={setVisibleStandardResults}
          hiddenRefinements={hiddenRefinements}
          visibleHiddenResults={visibleHiddenResults}
          onHiddenRefinementsChange={(next) => {
            setHiddenRefinements(next);
            setVisibleHiddenResults(12);
          }}
          onVisibleHiddenResultsChange={setVisibleHiddenResults}
          establishedRefinements={establishedRefinements}
          visibleEstablishedResults={visibleEstablishedResults}
          onEstablishedRefinementsChange={(next) => {
            setEstablishedRefinements(next);
            setVisibleEstablishedResults(12);
          }}
          onVisibleEstablishedResultsChange={setVisibleEstablishedResults}
          historyRefinements={historyRefinements}
          visibleHistoryResults={visibleHistoryResults}
          onHistoryRefinementsChange={(next) => {
            setHistoryRefinements(next);
            setVisibleHistoryResults(12);
          }}
          onVisibleHistoryResultsChange={setVisibleHistoryResults}
          nightlifeRefinements={nightlifeRefinements}
          visibleNightlifeResults={visibleNightlifeResults}
          onNightlifeRefinementsChange={(next) => {
            setNightlifeRefinements(next);
            setVisibleNightlifeResults(12);
          }}
          onVisibleNightlifeResultsChange={setVisibleNightlifeResults}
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
