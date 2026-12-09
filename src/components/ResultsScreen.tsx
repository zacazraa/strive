import { useEffect, useState } from "react";
import type { DiscoveredPlace, RefinementsByDepth, TravelRange } from "../types";
import type { SearchState, SortOrder } from "../App";
import { PAGE_SIZE } from "../App";
import { DEPTH_LABELS, DESIRE_LABELS, TRAVEL_RANGES } from "../data/filters";
import { resolveAirport, type Airport } from "../engine/airports";
import { getRangeAvailability } from "../engine/kb";
import {
  activeRefinementTitles,
  clearRefinements,
  REFINEMENT_GROUPS,
  selectionsFor,
  toggleRefinement,
} from "../engine/refinementConfig";
import { cardPhotoUrl, usePlacePhoto } from "../engine/placePhoto";
import { filtersFor, pathFor, type Route } from "../router";
import { Link } from "./Link";
import { SaveButton } from "./SaveButton";
import { TopBar } from "./TopBar";
import { SiteFooter } from "./SiteFooter";

type ResultsRoute = Extract<Route, { name: "results" }>;

interface Props {
  route: ResultsRoute;
  search: SearchState;
  ranked: DiscoveredPlace[];
  refinements: RefinementsByDepth;
  visible: number;
  sort: SortOrder;
  onSortChange: (next: SortOrder) => void;
  onRefinementsChange: (next: RefinementsByDepth) => void;
  onVisibleChange: (next: number) => void;
  onRetry: () => void;
}

const COLUMNS_KEY = "strive.columns";
const COLUMN_CHOICES = [1, 2, 3] as const;
type Columns = (typeof COLUMN_CHOICES)[number];

function readColumns(): Columns {
  try {
    const stored = Number(localStorage.getItem(COLUMNS_KEY));
    return COLUMN_CHOICES.find((value) => value === stored) ?? 3;
  } catch { return 3; }
}

const WIDER: Record<TravelRange, TravelRange | null> = {
  nearby: "regional",
  regional: "continent",
  continent: "worldwide",
  worldwide: null,
};

export function ResultsScreen({ route, search, ranked, refinements, visible, sort, onSortChange, onRefinementsChange, onVisibleChange, onRetry }: Props) {
  const { desire, depth, origin, range } = route;
  const [airport, setAirport] = useState<Airport | null | undefined>(undefined);
  const [counts, setCounts] = useState<Record<TravelRange, number> | null>(null);
  const [previous, setPrevious] = useState<RefinementsByDepth | null>(null);
  const [columns, setColumns] = useState<Columns>(readColumns);
  const chooseColumns = (next: Columns) => {
    setColumns(next);
    try { localStorage.setItem(COLUMNS_KEY, String(next)); } catch { /* The layout choice is a convenience only. */ }
  };

  useEffect(() => {
    let alive = true;
    setAirport(undefined);
    setCounts(null);
    resolveAirport(origin).then((found) => { if (alive) setAirport(found); });
    getRangeAvailability({ ...filtersFor(route), travelRange: null }).then((found) => { if (alive) setCounts(found); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [depth, origin]);

  const distancePath = pathFor({ name: "distance", desire, depth });
  const groups = REFINEMENT_GROUPS[depth];
  const selections = selectionsFor(depth, refinements);
  const activeTitles = activeRefinementTitles(depth, refinements);
  const change = (next: RefinementsByDepth) => { setPrevious(refinements); onRefinementsChange(next); };
  const wider = WIDER[range];
  const shown = ranked.slice(0, visible);
  const total = search.found.length;
  const pathLabel = DEPTH_LABELS[depth].startsWith(DESIRE_LABELS[desire]) ? DEPTH_LABELS[depth] : `${DESIRE_LABELS[desire]} / ${DEPTH_LABELS[depth]}`;
  const originLabel = airport ? `${airport.city} (${airport.iata})` : origin;
  // The banner is the first place in this list, not a stock picture.
  const lead = search.status === "done" ? ranked[0] ?? null : null;
  // A short list ends by offering the next distance that holds more places.
  const farther = counts
    ? TRAVEL_RANGES.slice(TRAVEL_RANGES.findIndex((choice) => choice.id === range) + 1).find((choice) => counts[choice.id] > total)
    : undefined;
  const showFilters = search.status === "done" && total > 0;

  return (
    <div className="page">
      <TopBar overlay back={{ to: distancePath, label: "Change search" }} />
      <main className="results" aria-busy={search.status === "searching"}>
        <header className="results-banner">
          {lead?.kb.heroPhotoUrl && <img key={lead.id} src={lead.kb.heroPhotoUrl} alt="" />}
          <div className="results-banner-text">
            <p className="trail">{pathLabel}</p>
            <h1>
              {search.status === "searching" ? "Finding places…"
                : search.status === "error" ? "Something went wrong"
                : total === 0 ? "Nothing in range yet"
                : `${total} ${total === 1 ? "place" : "places"} worth knowing`}
            </h1>
            <p>Flying from <strong>{originLabel}</strong> <Link className="text-link" to={distancePath}>Change</Link></p>
          </div>
          {lead?.kb.heroPhotoUrl && <p className="results-lead">
            <Link to={pathFor({ ...route, name: "place", placeId: lead.kb.id })}>Start with {lead.name}, {lead.country}</Link>
          </p>}
        </header>

        <div className="results-bar">
          <nav className="range-switch" aria-label="Travel distance">
            {TRAVEL_RANGES.map((choice) => {
              const count = counts?.[choice.id];
              const label = <>{choice.label}{count != null && <small>{count}</small>}</>;
              if (choice.id === range) return <span key={choice.id} className="is-current" aria-current="page">{label}</span>;
              if (count === 0) return <span key={choice.id} className="is-empty">{label}</span>;
              return <Link key={choice.id} to={pathFor({ ...route, range: choice.id })}>{label}</Link>;
            })}
          </nav>
          {showFilters && <>
            <section className="filters" aria-label="Narrow these results">
              {groups.map((group) => (
                <div className="filter-group" role="group" aria-label={group.title} key={group.key}>
                  <span className="filter-title">{group.title}</span>
                  {group.options.map((option) => (
                    <button key={option.id} type="button" className="chip" aria-pressed={(selections[group.key] ?? []).includes(option.id)}
                      onClick={() => change(toggleRefinement(depth, refinements, group.key, option.id))}>{option.label}</button>
                  ))}
                </div>
              ))}
            </section>
            <label className="sort-control">
              <select aria-label="Sort places" value={sort} onChange={(event) => onSortChange(event.target.value as SortOrder)}>
                <option value="recommended">Recommended</option>
                {airport && <option value="nearest">Nearest first</option>}
                <option value="budget">Lowest daily budget</option>
              </select>
            </label>
            <div className="view-switch" role="group" aria-label="Photos per row">
              {COLUMN_CHOICES.map((count) => (
                <button key={count} type="button" aria-pressed={columns === count} aria-label={`${count} per row`} onClick={() => chooseColumns(count)}>
                  <span aria-hidden="true">{Array.from({ length: count }, (_, index) => <i key={index} />)}</span>
                </button>
              ))}
            </div>
          </>}
        </div>

        {airport === null && <p className="notice">We do not recognise the airport code {origin}, so distances are not shown. <Link className="text-link" to={distancePath}>Choose an airport</Link></p>}

        {search.status === "searching" && <div className="result-grid" data-columns={columns} aria-hidden="true">
          {Array.from({ length: 6 }, (_, index) => <div className="result-card is-skeleton" key={index}><div className="result-image" /><div className="skeleton-line" /><div className="skeleton-line is-short" /></div>)}
        </div>}

        {search.status === "error" && <div className="message-block">
          <p>We could not load the collection. Check your connection and try again.</p>
          <button className="btn" onClick={onRetry}>Try again</button>
        </div>}

        {search.status === "done" && total === 0 && <div className="message-block">
          <p>No {DEPTH_LABELS[depth].toLowerCase()} place in the collection sits within this distance of {originLabel} yet.</p>
          <div className="message-actions">
            {wider && <Link className="btn btn-solid" to={pathFor({ ...route, range: wider })}>Search farther</Link>}
            <Link className="btn" to="/">Start over</Link>
          </div>
        </div>}

        {search.status === "done" && total > 0 && <>
          <p className="filter-status" aria-live="polite">
            {activeTitles.length > 0 && <>
              <span>{ranked.length} of {total} match</span>
              <button type="button" className="text-link" onClick={() => change(clearRefinements(depth, refinements))}>Clear filters</button>
            </>}
          </p>

          {ranked.length === 0 ? (
            <div className="message-block">
              <p>No place matches that combination of {activeTitles.join(" and ")}. Your choices are still selected.</p>
              <div className="message-actions">
                {previous && <button className="btn btn-solid" onClick={() => { onRefinementsChange(previous); setPrevious(null); }}>Undo last change</button>}
                <button className="btn" onClick={() => change(clearRefinements(depth, refinements))}>Clear filters</button>
              </div>
            </div>
          ) : (
            <div className="result-grid" data-columns={columns}>
              {shown.map((place) => <ResultCard key={place.id} place={place} origin={airport ? origin : null}
                to={pathFor({ ...route, name: "place", placeId: place.kb.id })} />)}
            </div>
          )}

          {ranked.length > visible && <div className="show-more">
            <button className="btn" onClick={() => onVisibleChange(visible + PAGE_SIZE)}>Show {Math.min(PAGE_SIZE, ranked.length - visible)} more</button>
            <p>Showing {visible} of {ranked.length}</p>
          </div>}

          <div className="results-end">
            {farther && counts && ranked.length <= visible && <Link className="btn" to={pathFor({ ...route, range: farther.id })}>
              See {counts[farther.id]} places {FARTHER_TEXT[farther.id]}
            </Link>}
            <p>Looking for something else? <Link className="text-link" to="/">Start a new search</Link></p>
          </div>
        </>}
      </main>
      <SiteFooter />
    </div>
  );
}

const FARTHER_TEXT: Record<TravelRange, string> = {
  nearby: "nearby",
  regional: "in the wider region",
  continent: "on your continent",
  worldwide: "worldwide",
};

function firstSentence(text: string): string {
  return text.match(/^.*?[.!?](?:\s|$)/)?.[0].trim() ?? text;
}

function ResultCard({ place, origin, to }: { place: DiscoveredPlace; origin: string | null; to: string }) {
  const photo = usePlacePhoto({
    directUrl: place.kb.heroPhotoUrl,
    creditUrl: place.kb.photoCreditUrl,
    title: place.name,
    lat: place.lat,
    lon: place.lon,
    allowSatellite: false,
  });
  const [failed, setFailed] = useState(false);
  return (
    <div className="result-item">
    <SaveButton placeId={place.kb.id} placeName={place.name} path={to} onPhoto />
    <Link className="result-card" to={to}>
      <div className="result-image">
        {photo && !failed
          ? <img src={cardPhotoUrl(photo.src)} alt="" loading="lazy" onError={(event) => {
              const image = event.currentTarget;
              if (image.dataset.step !== "full" && image.dataset.step !== "fallback") { image.dataset.step = "full"; image.src = photo.src; }
              else if (image.dataset.step === "full" && photo.fallback !== photo.src) { image.dataset.step = "fallback"; image.src = photo.fallback; }
              else setFailed(true);
            }} />
          : <span>{place.country}</span>}
      </div>
      <p className="result-country">{place.country}{origin && place.distanceFromOriginKm != null && ` · ${place.distanceFromOriginKm.toLocaleString("en-US")} km`}</p>
      <h2>{place.name}</h2>
      <p className="result-overview">{firstSentence(place.tagline)}</p>
    </Link>
    </div>
  );
}
