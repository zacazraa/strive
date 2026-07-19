import { useMemo, useState } from "react";
import type {
  DiscoveredPlace,
  EstablishedRefinements,
  ExtremeDifficulty,
  ExtremeRefinements,
  ExtremeRemotenessFilter,
  Filters,
  HiddenRefinements,
  HistoryRefinements,
  NightlifeRefinements,
  StandardRefinements,
} from "../types";
import { describeFilters } from "../engine/format";
import {
  activeExtremeGroups,
  emptyExtremeRefinements,
  EXTREME_DURATION_OPTIONS,
  hasExtremeRefinements,
  rankExtremePlaces,
} from "../engine/recommendation";
import {
  activeStandardGroups,
  emptyStandardRefinements,
  hasStandardRefinements,
  rankStandardPlaces,
  STANDARD_DURATION_OPTIONS,
  STANDARD_REMOTENESS_OPTIONS,
} from "../engine/standardRecommendation";
import {
  activeEstablishedGroups,
  activeHiddenGroups,
  emptyEstablishedRefinements,
  emptyHiddenRefinements,
  ESTABLISHED_ACCESS_OPTIONS,
  ESTABLISHED_POPULARITY_OPTIONS,
  hasEstablishedRefinements,
  hasHiddenRefinements,
  HIDDEN_ACCESS_OPTIONS,
  HIDDEN_SECLUSION_OPTIONS,
  rankEstablishedPlaces,
  rankHiddenPlaces,
} from "../engine/peaceRecommendation";
import {
  activeHistoryGroups,
  activeNightlifeGroups,
  emptyHistoryRefinements,
  emptyNightlifeRefinements,
  hasHistoryRefinements,
  hasNightlifeRefinements,
  HISTORY_FOCUS_OPTIONS,
  HISTORY_SETTING_OPTIONS,
  NIGHTLIFE_LAYOUT_OPTIONS,
  NIGHT_OUT_OPTIONS,
  rankHistoryPlaces,
  rankNightlifePlaces,
} from "../engine/cultureRecommendation";
import { usePlacePhoto } from "../engine/placePhoto";
import { SiteFooter } from "./SiteFooter";

export type SearchStatus = "idle" | "searching" | "resolving" | "done" | "error";
export interface SearchState { found: DiscoveredPlace[]; status: SearchStatus; progress: { found: number; total: number }; }

interface Props {
  filters: Filters;
  search: SearchState;
  extremeRefinements: ExtremeRefinements;
  visibleExtremeResults: number;
  onExtremeRefinementsChange: (next: ExtremeRefinements) => void;
  onVisibleExtremeResultsChange: (next: number) => void;
  standardRefinements: StandardRefinements;
  visibleStandardResults: number;
  onStandardRefinementsChange: (next: StandardRefinements) => void;
  onVisibleStandardResultsChange: (next: number) => void;
  hiddenRefinements: HiddenRefinements;
  visibleHiddenResults: number;
  onHiddenRefinementsChange: (next: HiddenRefinements) => void;
  onVisibleHiddenResultsChange: (next: number) => void;
  establishedRefinements: EstablishedRefinements;
  visibleEstablishedResults: number;
  onEstablishedRefinementsChange: (next: EstablishedRefinements) => void;
  onVisibleEstablishedResultsChange: (next: number) => void;
  historyRefinements: HistoryRefinements;
  visibleHistoryResults: number;
  onHistoryRefinementsChange: (next: HistoryRefinements) => void;
  onVisibleHistoryResultsChange: (next: number) => void;
  nightlifeRefinements: NightlifeRefinements;
  visibleNightlifeResults: number;
  onNightlifeRefinementsChange: (next: NightlifeRefinements) => void;
  onVisibleNightlifeResultsChange: (next: number) => void;
  onRetry: () => void;
  onOpenPlace: (place: DiscoveredPlace) => void;
  onBack: () => void;
  onReset: () => void;
  onHome: () => void;
  onWidenDistance: () => void;
}

function useRefinementHistory<T extends object>(current: T, onChange: (next: T) => void, empty: () => T) {
  const [last, setLast] = useState<T | null>(null);
  const change = (next: T) => {
    setLast(current);
    onChange(next);
  };
  const toggle = <K extends keyof T>(group: K, value: string) => {
    const selected = current[group] as readonly string[];
    const nextValues = selected.includes(value)
      ? selected.filter((item) => item !== value)
      : [...selected, value];
    change({ ...current, [group]: nextValues });
  };
  const clear = () => change(empty());
  const undo = () => {
    if (!last) return;
    onChange(last);
    setLast(null);
  };
  return { last, toggle, clear, undo };
}

export function ResultsScreen({
  filters,
  search,
  extremeRefinements,
  visibleExtremeResults,
  onExtremeRefinementsChange,
  onVisibleExtremeResultsChange,
  standardRefinements,
  visibleStandardResults,
  onStandardRefinementsChange,
  onVisibleStandardResultsChange,
  hiddenRefinements,
  visibleHiddenResults,
  onHiddenRefinementsChange,
  onVisibleHiddenResultsChange,
  establishedRefinements,
  visibleEstablishedResults,
  onEstablishedRefinementsChange,
  onVisibleEstablishedResultsChange,
  historyRefinements,
  visibleHistoryResults,
  onHistoryRefinementsChange,
  onVisibleHistoryResultsChange,
  nightlifeRefinements,
  visibleNightlifeResults,
  onNightlifeRefinementsChange,
  onVisibleNightlifeResultsChange,
  onRetry,
  onOpenPlace,
  onBack,
  onReset,
  onHome,
  onWidenDistance,
}: Props) {
  const extremeHistory = useRefinementHistory(extremeRefinements, onExtremeRefinementsChange, emptyExtremeRefinements);
  const standardHistory = useRefinementHistory(standardRefinements, onStandardRefinementsChange, emptyStandardRefinements);
  const hiddenHistory = useRefinementHistory(hiddenRefinements, onHiddenRefinementsChange, emptyHiddenRefinements);
  const establishedHistory = useRefinementHistory(establishedRefinements, onEstablishedRefinementsChange, emptyEstablishedRefinements);
  const historyHistory = useRefinementHistory(historyRefinements, onHistoryRefinementsChange, emptyHistoryRefinements);
  const nightlifeHistory = useRefinementHistory(nightlifeRefinements, onNightlifeRefinementsChange, emptyNightlifeRefinements);
  const searching = search.status === "searching" || search.status === "resolving";
  const canWiden = filters.travelRange !== "worldwide";
  const isExtreme = filters.depth === "meaning-extreme";
  const isStandard = filters.depth === "meaning-moderate";
  const isHidden = filters.depth === "peace-disappear";
  const isEstablished = filters.depth === "peace-exhale";
  const isHistory = filters.depth === "perspective-culture";
  const isNightlife = filters.depth === "perspective-nightlife";
  const ranked = useMemo(
    () => isExtreme
      ? hasExtremeRefinements(extremeRefinements)
        ? rankExtremePlaces(search.found, extremeRefinements)
        : search.found
      : isStandard
        ? hasStandardRefinements(standardRefinements)
          ? rankStandardPlaces(search.found, standardRefinements)
          : search.found
        : isHidden
          ? hasHiddenRefinements(hiddenRefinements)
            ? rankHiddenPlaces(search.found, hiddenRefinements)
            : search.found
          : isEstablished
            ? hasEstablishedRefinements(establishedRefinements)
              ? rankEstablishedPlaces(search.found, establishedRefinements)
              : search.found
            : isHistory
              ? hasHistoryRefinements(historyRefinements)
                ? rankHistoryPlaces(search.found, historyRefinements)
                : search.found
              : isNightlife
                ? hasNightlifeRefinements(nightlifeRefinements)
                  ? rankNightlifePlaces(search.found, nightlifeRefinements)
                  : search.found
                : search.found,
    [establishedRefinements, extremeRefinements, hiddenRefinements, historyRefinements, isEstablished, isExtreme, isHidden, isHistory, isNightlife, isStandard, nightlifeRefinements, search.found, standardRefinements],
  );
  const visiblePlaces = isExtreme
    ? ranked.slice(0, visibleExtremeResults)
    : isStandard
      ? ranked.slice(0, visibleStandardResults)
      : isHidden
        ? ranked.slice(0, visibleHiddenResults)
        : isEstablished
          ? ranked.slice(0, visibleEstablishedResults)
          : isHistory
            ? ranked.slice(0, visibleHistoryResults)
            : isNightlife
              ? ranked.slice(0, visibleNightlifeResults)
              : ranked;

  if (searching) {
    return (
      <main className="results-loading-page" aria-busy="true">
        <button className="logo-home-button results-logo-button" onClick={onHome} aria-label="Go to homepage"><img className="results-logo" src="/brand/strive-logo-cropped.png" alt="STRIVE" /></button>
        <p className="eyebrow">{describeFilters(filters)}</p>
        <h1>{search.status === "resolving" ? "Preparing your places" : "Finding your direction"}</h1>
        <div className="editorial-loader" role="status"><span /><p>Loading the complete collection…</p></div>
      </main>
    );
  }

  return (
    <main className="results-page">
      <nav className="screen-topbar" aria-label="Results navigation">
        <button onClick={onBack} aria-label="Back">←</button>
      </nav>
      <header className="results-hero">
        <button className="logo-home-button results-logo-button" onClick={onHome} aria-label="Go to homepage"><img className="results-logo" src="/brand/strive-logo-cropped.png" alt="STRIVE" /></button>
        <h1>{search.found.length ? "Places worth knowing" : "No exact matches"}</h1>
        <p className="results-context">{describeFilters(filters)}</p>
      </header>

      {search.status === "error" && <div className="empty-state"><h2>We could not load the collection.</h2><button className="btn-secondary" onClick={onRetry}>Try again</button></div>}
      {search.status === "done" && search.found.length === 0 && <div className="empty-state">
        <p className="eyebrow">Keep the feeling</p>
        <h2>No place in the collection fits this distance yet.</h2>
        <p>Your Adventure, Peace or Culture choice stays the same. Only expand how far you are willing to go.</p>
        <div className="empty-actions">{canWiden && <button className="btn-secondary" onClick={onWidenDistance}>Search farther →</button>}<button className="text-button" onClick={onBack}>Change my choices</button></div>
      </div>}

      {isExtreme && search.found.length > 0 && (
        <section className="extreme-refinements" aria-labelledby="refine-extreme-title">
          <div className="extreme-refinements-heading">
            <h2 id="refine-extreme-title">Narrow down your adventure.</h2>
            <p className="refinement-count" aria-live="polite"><strong>{ranked.length}</strong> {ranked.length === 1 ? "place" : "places"} match</p>
          </div>
          <div className="refinement-groups">
            <RefinementGroup title="Duration" options={EXTREME_DURATION_OPTIONS} selected={extremeRefinements.durations} onToggle={(value) => extremeHistory.toggle("durations", value)} />
            <RefinementGroup title="Difficulty" options={([
              { id: "Hard", label: "Hard" },
              { id: "Expert", label: "Expert" },
            ] satisfies { id: ExtremeDifficulty; label: string }[])} selected={extremeRefinements.difficulties} onToggle={(value) => extremeHistory.toggle("difficulties", value)} />
            <RefinementGroup title="Remoteness" options={([
              { id: "high", label: "High" },
              { id: "extreme", label: "Extreme" },
            ] satisfies { id: ExtremeRemotenessFilter; label: string }[])} selected={extremeRefinements.remoteness} onToggle={(value) => extremeHistory.toggle("remoteness", value)} />
          </div>
          {hasExtremeRefinements(extremeRefinements) && <button className="clear-refinements" onClick={extremeHistory.clear}>Clear refinements</button>}
        </section>
      )}

      {isStandard && search.found.length > 0 && (
        <section className="extreme-refinements" aria-labelledby="refine-standard-title">
          <div className="extreme-refinements-heading">
            <h2 id="refine-standard-title">Narrow down your adventure.</h2>
            <p className="refinement-count" aria-live="polite"><strong>{ranked.length}</strong> {ranked.length === 1 ? "place" : "places"} match</p>
          </div>
          <div className="refinement-groups standard-refinement-groups">
            <RefinementGroup title="Duration" options={STANDARD_DURATION_OPTIONS} selected={standardRefinements.durations} onToggle={(value) => standardHistory.toggle("durations", value)} />
            <RefinementGroup title="Remoteness" options={STANDARD_REMOTENESS_OPTIONS} selected={standardRefinements.remoteness} onToggle={(value) => standardHistory.toggle("remoteness", value)} />
          </div>
          {hasStandardRefinements(standardRefinements) && <button className="clear-refinements" onClick={standardHistory.clear}>Clear refinements</button>}
        </section>
      )}

      {isHidden && search.found.length > 0 && (
        <section className="extreme-refinements" aria-labelledby="refine-hidden-title">
          <div className="extreme-refinements-heading">
            <h2 id="refine-hidden-title">Narrow down your peace.</h2>
            <p className="refinement-count" aria-live="polite"><strong>{ranked.length}</strong> {ranked.length === 1 ? "place" : "places"} match</p>
          </div>
          <div className="refinement-groups standard-refinement-groups">
            <RefinementGroup title="Access" options={HIDDEN_ACCESS_OPTIONS} selected={hiddenRefinements.access} onToggle={(value) => hiddenHistory.toggle("access", value)} />
            <RefinementGroup title="Seclusion" options={HIDDEN_SECLUSION_OPTIONS} selected={hiddenRefinements.seclusion} onToggle={(value) => hiddenHistory.toggle("seclusion", value)} />
          </div>
          {hasHiddenRefinements(hiddenRefinements) && <button className="clear-refinements" onClick={hiddenHistory.clear}>Clear refinements</button>}
        </section>
      )}

      {isEstablished && search.found.length > 0 && (
        <section className="extreme-refinements" aria-labelledby="refine-established-title">
          <div className="extreme-refinements-heading">
            <h2 id="refine-established-title">Narrow down your peace.</h2>
            <p className="refinement-count" aria-live="polite"><strong>{ranked.length}</strong> {ranked.length === 1 ? "place" : "places"} match</p>
          </div>
          <div className="refinement-groups standard-refinement-groups">
            <RefinementGroup title="Access" options={ESTABLISHED_ACCESS_OPTIONS} selected={establishedRefinements.access} onToggle={(value) => establishedHistory.toggle("access", value)} />
            <RefinementGroup title="Popularity" options={ESTABLISHED_POPULARITY_OPTIONS} selected={establishedRefinements.popularity} onToggle={(value) => establishedHistory.toggle("popularity", value)} />
          </div>
          {hasEstablishedRefinements(establishedRefinements) && <button className="clear-refinements" onClick={establishedHistory.clear}>Clear refinements</button>}
        </section>
      )}

      {isHistory && search.found.length > 0 && (
        <section className="extreme-refinements" aria-labelledby="refine-history-title">
          <div className="extreme-refinements-heading">
            <h2 id="refine-history-title">Narrow down your history.</h2>
            <p className="refinement-count" aria-live="polite"><strong>{ranked.length}</strong> {ranked.length === 1 ? "place" : "places"} match</p>
          </div>
          <div className="refinement-groups standard-refinement-groups">
            <RefinementGroup title="Setting" options={HISTORY_SETTING_OPTIONS} selected={historyRefinements.settings} onToggle={(value) => historyHistory.toggle("settings", value)} />
            <RefinementGroup title="Historical focus" options={HISTORY_FOCUS_OPTIONS} selected={historyRefinements.focuses} onToggle={(value) => historyHistory.toggle("focuses", value)} />
          </div>
          {hasHistoryRefinements(historyRefinements) && <button className="clear-refinements" onClick={historyHistory.clear}>Clear refinements</button>}
        </section>
      )}

      {isNightlife && search.found.length > 0 && (
        <section className="extreme-refinements" aria-labelledby="refine-nightlife-title">
          <div className="extreme-refinements-heading">
            <h2 id="refine-nightlife-title">Narrow down your night.</h2>
            <p className="refinement-count" aria-live="polite"><strong>{ranked.length}</strong> {ranked.length === 1 ? "place" : "places"} match</p>
          </div>
          <div className="refinement-groups standard-refinement-groups">
            <RefinementGroup title="Night out" options={NIGHT_OUT_OPTIONS} selected={nightlifeRefinements.nightOut} onToggle={(value) => nightlifeHistory.toggle("nightOut", value)} />
            <RefinementGroup title="Area layout" options={NIGHTLIFE_LAYOUT_OPTIONS} selected={nightlifeRefinements.layouts} onToggle={(value) => nightlifeHistory.toggle("layouts", value)} />
          </div>
          {hasNightlifeRefinements(nightlifeRefinements) && <button className="clear-refinements" onClick={nightlifeHistory.clear}>Clear refinements</button>}
        </section>
      )}

      {(isExtreme || isStandard || isHidden || isEstablished || isHistory || isNightlife) && search.found.length > 0 && ranked.length === 0 ? (
        <section className="refinement-empty-state">
          <p className="eyebrow">No exact fit</p>
          <h2>These refinements do not overlap.</h2>
          <p>Your selected {(isExtreme
            ? activeExtremeGroups(extremeRefinements)
            : isStandard
              ? activeStandardGroups(standardRefinements)
              : isHidden
                ? activeHiddenGroups(hiddenRefinements)
                : isEstablished
                  ? activeEstablishedGroups(establishedRefinements)
                  : isHistory
                    ? activeHistoryGroups(historyRefinements)
                    : activeNightlifeGroups(nightlifeRefinements)).join(", ")} constraints leave no matching place. Your choices are still selected.</p>
          <div className="empty-actions">
            {isExtreme && extremeHistory.last && <button className="btn-secondary" onClick={extremeHistory.undo}>Undo last change</button>}
            {isStandard && standardHistory.last && <button className="btn-secondary" onClick={standardHistory.undo}>Undo last change</button>}
            {isHidden && hiddenHistory.last && <button className="btn-secondary" onClick={hiddenHistory.undo}>Undo last change</button>}
            {isEstablished && establishedHistory.last && <button className="btn-secondary" onClick={establishedHistory.undo}>Undo last change</button>}
            {isHistory && historyHistory.last && <button className="btn-secondary" onClick={historyHistory.undo}>Undo last change</button>}
            {isNightlife && nightlifeHistory.last && <button className="btn-secondary" onClick={nightlifeHistory.undo}>Undo last change</button>}
            <button className="text-button" onClick={isExtreme ? extremeHistory.clear : isStandard ? standardHistory.clear : isHidden ? hiddenHistory.clear : isEstablished ? establishedHistory.clear : isHistory ? historyHistory.clear : nightlifeHistory.clear}>Clear all</button>
          </div>
        </section>
      ) : (
        <div className="result-list">
          {visiblePlaces.map((place) => <DiscoveryCard key={place.id} place={place} origin={filters.origin} onOpen={() => onOpenPlace(place)} />)}
        </div>
      )}

      {isExtreme && ranked.length > visibleExtremeResults && (
        <div className="show-more-results">
          <p>Showing {visibleExtremeResults} of {ranked.length}</p>
          <button className="btn-secondary" onClick={() => onVisibleExtremeResultsChange(visibleExtremeResults + 12)}>Show more</button>
        </div>
      )}

      {isStandard && ranked.length > visibleStandardResults && (
        <div className="show-more-results">
          <p>Showing {visibleStandardResults} of {ranked.length}</p>
          <button className="btn-secondary" onClick={() => onVisibleStandardResultsChange(visibleStandardResults + 12)}>Show more</button>
        </div>
      )}

      {isHidden && ranked.length > visibleHiddenResults && (
        <div className="show-more-results">
          <p>Showing {visibleHiddenResults} of {ranked.length}</p>
          <button className="btn-secondary" onClick={() => onVisibleHiddenResultsChange(visibleHiddenResults + 12)}>Show more</button>
        </div>
      )}

      {isEstablished && ranked.length > visibleEstablishedResults && (
        <div className="show-more-results">
          <p>Showing {visibleEstablishedResults} of {ranked.length}</p>
          <button className="btn-secondary" onClick={() => onVisibleEstablishedResultsChange(visibleEstablishedResults + 12)}>Show more</button>
        </div>
      )}

      {isHistory && ranked.length > visibleHistoryResults && (
        <div className="show-more-results">
          <p>Showing {visibleHistoryResults} of {ranked.length}</p>
          <button className="btn-secondary" onClick={() => onVisibleHistoryResultsChange(visibleHistoryResults + 12)}>Show more</button>
        </div>
      )}

      {isNightlife && ranked.length > visibleNightlifeResults && (
        <div className="show-more-results">
          <p>Showing {visibleNightlifeResults} of {ranked.length}</p>
          <button className="btn-secondary" onClick={() => onVisibleNightlifeResultsChange(visibleNightlifeResults + 12)}>Show more</button>
        </div>
      )}

      {search.status === "done" && ranked.length > 0 && (
        <>
          <section className="more-discoveries">
            <p>Choose another direction</p>
            <h2>Start again with different filters.</h2>
            <button className="btn-secondary" onClick={onReset}>Reset search →</button>
          </section>
          <SiteFooter className="results-footer" />
        </>
      )}
    </main>
  );
}

function RefinementGroup<T extends string>({ title, options, selected, onToggle }: {
  title: string;
  options: readonly { id: T; label: string }[];
  selected: readonly T[];
  onToggle: (value: T) => void;
}) {
  const titleId = `refinement-${title.toLowerCase().replaceAll(" ", "-")}`;
  return (
    <div className="refinement-group" role="group" aria-labelledby={titleId}>
      <h3 id={titleId}>{title}</h3>
      <div className="refinement-options">
        {options.map((option) => (
          <button key={option.id} type="button" aria-pressed={selected.includes(option.id)} onClick={() => onToggle(option.id)}>
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function DiscoveryCard({ place, origin, onOpen }: { place: DiscoveredPlace; origin: string; onOpen: () => void }) {
  const photo = usePlacePhoto({
    directUrl: place.kb.heroPhotoUrl,
    creditUrl: place.kb.photoCreditUrl,
    title: place.name,
    lat: place.lat,
    lon: place.lon,
  });
  const [photoFailed, setPhotoFailed] = useState(false);
  const cardOverview = place.tagline.match(/^.*?[.!?](?:\s|$)/)?.[0].trim() ?? place.tagline;
  return (
    <article className="result-card">
      <button className="result-image-button" onClick={onOpen} aria-label={`Explore ${place.name}`}>
        {photo && !photoFailed ? <img src={photo.src} alt="" onError={(e) => { if (e.currentTarget.src !== photo.fallback) e.currentTarget.src = photo.fallback; else setPhotoFailed(true); }} /> : <span>Image being located</span>}
      </button>
      <div className="result-body">
        <p className="result-country">{place.country}</p>
        <h2><button onClick={onOpen}>{place.name}</button></h2>
        <p className="result-tagline">{cardOverview}</p>
        {place.fitReasons.length > 0 && <ul className="fit-reasons" aria-label="Why this place fits">
          {place.fitReasons.map((reason) => <li key={reason}>{reason}</li>)}
        </ul>}
        {place.distanceFromOriginKm != null && <p className="result-distance">{place.distanceFromOriginKm.toLocaleString()} km from {origin || "your airport"}</p>}
      </div>
    </article>
  );
}
