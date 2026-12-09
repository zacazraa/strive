import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { DiscoveredPlace, Filters, RefinementsByDepth } from "./types";
import { applyPendingScroll, filtersFor, parseRoute, useLocationKey } from "./router";
import { searchKb } from "./engine/kb";
import { preloadPlacePhoto } from "./engine/placePhoto";
import { emptyRefinementsByDepth, hasRefinementsForDepth, rankPlacesForDepth } from "./engine/depthRecommendation";
import { DEPTH_LABELS, DESIRE_LABELS } from "./data/filters";
import { DistanceScreen, HomeScreen, PathScreen } from "./components/ChooserScreens";
import { ResultsScreen } from "./components/ResultsScreen";
import { PlaceScreen } from "./components/PlaceScreen";
import { AboutScreen } from "./components/AboutScreen";
import { SavedScreen } from "./components/SavedScreen";
import { MessageScreen } from "./components/MessageScreen";
import { Link } from "./components/Link";

export type SearchStatus = "searching" | "done" | "error";
export interface SearchState { found: DiscoveredPlace[]; status: SearchStatus; }

export const PAGE_SIZE = 12;
export type SortOrder = "recommended" | "nearest" | "budget";

function sortPlaces(places: DiscoveredPlace[], order: SortOrder): DiscoveredPlace[] {
  if (order === "nearest") return [...places].sort((a, b) => (a.distanceFromOriginKm ?? Infinity) - (b.distanceFromOriginKm ?? Infinity));
  if (order === "budget") return [...places].sort((a, b) => a.kb.dailyBudget.low - b.kb.dailyBudget.low || a.kb.dailyBudget.high - b.kb.dailyBudget.high);
  return places;
}
const PHOTO_WAIT_MS = 2500;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

/** Runs the collection search for a results address and keeps finished
    searches, so opening a place and coming back never searches again. */
function useSearch(searchKey: string | null, filters: Filters): SearchState & { retry: () => void } {
  const cache = useRef(new Map<string, DiscoveredPlace[]>());
  const [state, setState] = useState<SearchState & { key: string | null }>({ key: null, found: [], status: "searching" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!searchKey) return;
    const cached = cache.current.get(searchKey);
    if (cached) {
      setState({ key: searchKey, found: cached, status: "done" });
      return;
    }
    let alive = true;
    setState({ key: searchKey, found: [], status: "searching" });
    searchKb(filters)
      .then(async (found) => {
        // Give the first row of photographs a moment to arrive, but never hold results hostage to them.
        const photos = Promise.allSettled(found.slice(0, 6).map((place) => preloadPlacePhoto({
          directUrl: place.kb.heroPhotoUrl,
          creditUrl: place.kb.photoCreditUrl,
          title: place.name,
          lat: place.lat,
          lon: place.lon,
          allowSatellite: false,
        })));
        await Promise.race([photos, wait(PHOTO_WAIT_MS)]);
        if (!alive) return;
        cache.current.set(searchKey, found);
        setState({ key: searchKey, found, status: "done" });
      })
      .catch(() => { if (alive) setState({ key: searchKey, found: [], status: "error" }); });
    return () => { alive = false; };
    // The key fully describes the filters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchKey, attempt]);

  const current: SearchState = state.key === searchKey ? state : { found: [], status: "searching" };
  return { ...current, retry: () => setAttempt((n) => n + 1) };
}

export default function App() {
  const locationKey = useLocationKey();
  const route = useMemo(() => parseRoute(locationKey), [locationKey]);
  const filters = useMemo(() => filtersFor(route), [route]);
  const searchKey = route.name === "results" || route.name === "place"
    ? `${route.depth}|${route.origin}|${route.range}`
    : null;
  const search = useSearch(searchKey, filters);

  // Filters and paging belong to one result set; a different set starts clean.
  const [controls, setControls] = useState<{ key: string | null; refinements: RefinementsByDepth; visible: number; sort: SortOrder }>(
    () => ({ key: null, refinements: emptyRefinementsByDepth(), visible: PAGE_SIZE, sort: "recommended" }),
  );
  const activeControls = controls.key === searchKey
    ? controls
    : { key: searchKey, refinements: emptyRefinementsByDepth(), visible: PAGE_SIZE, sort: controls.sort };

  const ranked = useMemo(() => {
    const matched = !filters.depth || !hasRefinementsForDepth(filters.depth, activeControls.refinements)
      ? search.found
      : rankPlacesForDepth(filters.depth, search.found, activeControls.refinements);
    return sortPlaces(matched, activeControls.sort);
  }, [filters.depth, activeControls.refinements, activeControls.sort, search.found]);

  useLayoutEffect(() => { applyPendingScroll(); }, [locationKey, search.status]);

  useEffect(() => {
    const place = route.name === "place" ? search.found.find((item) => item.kb.id === route.placeId) : null;
    const title = route.name === "about" ? "How it works"
      : route.name === "saved" ? "Saved places"
      : place ? `${place.name}, ${place.country}`
      : "depth" in route ? `${DESIRE_LABELS[route.desire]}: ${DEPTH_LABELS[route.depth]}`
      : "desire" in route ? DESIRE_LABELS[route.desire]
      : null;
    document.title = title ? `${title} · STRIVE` : "STRIVE: places worth knowing";
  }, [route, search.found]);

  switch (route.name) {
    case "home":
      return <HomeScreen />;
    case "about":
      return <AboutScreen />;
    case "saved":
      return <SavedScreen />;
    case "path":
      return <PathScreen desire={route.desire} />;
    case "distance":
      return <DistanceScreen desire={route.desire} depth={route.depth} />;
    case "results":
      return <ResultsScreen
        route={route}
        search={search}
        ranked={ranked}
        refinements={activeControls.refinements}
        visible={activeControls.visible}
        sort={activeControls.sort}
        onSortChange={(sort) => setControls({ ...activeControls, sort, visible: PAGE_SIZE })}
        onRefinementsChange={(refinements) => setControls({ ...activeControls, refinements, visible: PAGE_SIZE })}
        onVisibleChange={(visible) => setControls({ ...activeControls, visible })}
        onRetry={search.retry}
      />;
    case "place":
      return <PlaceScreen route={route} search={search} ranked={ranked} onRetry={search.retry} />;
    case "not-found":
      return <MessageScreen>
        <h1>That page is not on the map.</h1>
        <p>The address may be mistyped, or the place may have moved.</p>
        <Link className="btn btn-solid" to="/">Find a place</Link>
      </MessageScreen>;
  }
}
