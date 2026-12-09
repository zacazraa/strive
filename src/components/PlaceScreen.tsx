import { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { DiscoveredPlace } from "../types";
import type { SearchState } from "../App";
import { fmtMoney } from "../engine/format";
import { resolveAirport, type Airport } from "../engine/airports";
import { estimateGatewayFlightHours, formatTravelHours } from "../engine/travel";
import { usePlacePhoto } from "../engine/placePhoto";
import { pathFor, type Route } from "../router";
import { Link } from "./Link";
import { SaveButton } from "./SaveButton";
import { TopBar } from "./TopBar";
import { MessageScreen } from "./MessageScreen";
import { ShareButton } from "./ShareButton";

const PlaceMap = lazy(() => import("./PlaceMap").then((module) => ({ default: module.PlaceMap })));
import { usePinnedLift } from "./usePinnedLift";
import { SiteFooter } from "./SiteFooter";

type PlaceRoute = Extract<Route, { name: "place" }>;

interface Props {
  route: PlaceRoute;
  search: SearchState;
  ranked: DiscoveredPlace[];
  onRetry: () => void;
}

export function PlaceScreen({ route, search, ranked, onRetry }: Props) {
  const resultsPath = pathFor({ ...route, name: "results" });
  const place = search.found.find((item) => item.kb.id === route.placeId);
  const back = { to: resultsPath, label: "All places" };

  if (!place) {
    return (
      <MessageScreen back={back} plain={search.status === "searching"} busy={search.status === "searching"}>
        {search.status === "searching" ? <h1>Loading…</h1> : search.status === "error" ? <>
          <h1>Something went wrong</h1>
          <p>We could not load the collection. Check your connection and try again.</p>
          <button className="btn btn-solid" onClick={onRetry}>Try again</button>
        </> : <>
          <h1>This place is not in this list.</h1>
          <p>It may have been renamed or removed, or it may sit outside this travel range.</p>
          <Link className="btn btn-solid" to={resultsPath}>See all places</Link>
        </>}
      </MessageScreen>
    );
  }

  const index = ranked.findIndex((item) => item.id === place.id);
  const previous = index > 0 ? ranked[index - 1] : null;
  const next = index >= 0 && index < ranked.length - 1 ? ranked[index + 1] : null;
  const placePath = (item: DiscoveredPlace) => pathFor({ ...route, placeId: item.kb.id });

  return (
    <div className="page">
      <TopBar overlay back={back} />
      <PlaceDetail key={place.id} place={place} origin={route.origin} path={pathFor(route)} />
      {next && <NextPlace place={next} to={placePath(next)} />}
      <nav className="place-pager" aria-label="More places">
        {previous ? <Link to={placePath(previous)} className="is-previous"><small>Previous</small><span>{previous.name}</span></Link> : <span />}
        <Link to={resultsPath} className="is-all">All {ranked.length} places</Link>
        <span />
      </nav>
      <SiteFooter />
    </div>
  );
}

function hostOf(url: string): string | null {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return null; }
}

/** One link per publisher, in the order the research cites them. */
function sourcesFor(place: DiscoveredPlace): { host: string; url: string }[] {
  const { research, routeEvidence, sourceUrl } = place.kb;
  const urls = [
    sourceUrl,
    ...routeEvidence.sources,
    ...(research.transportationSources ?? []),
    ...(research.safetySources ?? []),
    ...(research.budgetSources ?? []),
    ...(research.restrictionSources ?? []),
  ];
  const seen = new Set<string>();
  return urls.flatMap((url) => {
    const host = hostOf(url);
    if (!host || seen.has(host)) return [];
    seen.add(host);
    return [{ host, url }];
  });
}

/** The words that carry meaning in a sentence, roughly stemmed. */
function keywords(text: string): Set<string> {
  return new Set((text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((word) => word.length > 3).map((word) => word.replace(/(es|s)$/, "")));
}

/** True when most of what `text` says is already said in `other`. */
function repeats(text: string, other: string): boolean {
  const words = keywords(text);
  if (words.size < 3) return false;
  const seen = keywords(other);
  let shared = 0;
  words.forEach((word) => { if (seen.has(word)) shared += 1; });
  return shared / words.size >= 0.7;
}

/** Drops the sentences of `text` that only repeat something already on the page. */
function withoutRepeats(text: string, others: string[]): string {
  return (text.match(/[^.!?]+[.!?]*/g) ?? [text])
    .filter((sentence) => !others.some((other) => repeats(sentence, other)))
    .join("").trim();
}

function expectations(place: DiscoveredPlace): { title: string; detail: string }[] {
  const { adventureProfile: a, peaceProfile: p, cultureProfile: c } = place.kb;
  if (place.matchPath.startsWith("adventure_") && a) return [
    { title: a.hikeLevel, detail: a.hikeNotes },
    { title: a.remoteness, detail: a.remotenessNotes },
    { title: a.safetyProfile, detail: a.safetyNotes },
  ];
  if (place.matchPath.startsWith("peace_") && p) return [
    { title: p.settingTitle, detail: p.settingNotes },
    { title: p.accessTitle, detail: p.accessNotes },
    { title: p.cautionTitle, detail: p.cautionNotes },
  ];
  if (place.matchPath.startsWith("culture_") && c) return [
    { title: c.characterTitle, detail: c.characterNotes },
    { title: c.bestTimeTitle, detail: c.bestTimeNotes },
    { title: c.cautionTitle, detail: c.cautionNotes },
  ];
  return [];
}

function NextPlace({ place, to }: { place: DiscoveredPlace; to: string }) {
  const photo = usePlacePhoto({
    directUrl: place.kb.heroPhotoUrl,
    creditUrl: place.kb.photoCreditUrl,
    title: place.name,
    lat: place.lat,
    lon: place.lon,
    allowSatellite: false,
  });
  return (
    <Link className="next-place" to={to}>
      {photo && <img src={photo.src} alt="" loading="lazy" />}
      <span className="next-place-text">
        <small>Next place</small>
        <strong>{place.name}</strong>
        <span>{place.country}</span>
      </span>
    </Link>
  );
}

function PlaceDetail({ place, origin, path }: { place: DiscoveredPlace; origin: string; path: string }) {
  const { kb } = place;
  const photo = usePlacePhoto({
    directUrl: kb.heroPhotoUrl,
    creditUrl: kb.photoCreditUrl,
    title: place.name,
    lat: place.lat,
    lon: place.lon,
    allowSatellite: false,
  });
  const [photoFailed, setPhotoFailed] = useState(false);
  const [originAirport, setOriginAirport] = useState<Airport | null>(null);
  useEffect(() => {
    let alive = true;
    resolveAirport(origin).then((airport) => { if (alive) setOriginAirport(airport); });
    return () => { alive = false; };
  }, [origin]);

  const flight = formatTravelHours(estimateGatewayFlightHours(originAirport, place.gateway, place.estimatedTravelHours));
  const gateway = place.gateway?.iata ?? kb.gatewayIata;
  const transfer = kb.finalTransfer;
  const fromCode = (originAirport?.iata ?? origin).toUpperCase();
  // Opens a flight search for this pair of airports; STRIVE sells nothing itself.
  const flightSearch = /^[A-Z]{3}$/.test(fromCode) && /^[A-Z]{3}$/.test(gateway) && fromCode !== gateway
    ? `https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights from ${fromCode} to ${gateway}`)}`
    : null;
  // Research notes sometimes restate the summary or each other; say each thing once.
  const expect = expectations(place).filter((item) => !repeats(item.detail, place.tagline));
  const season = kb.research.seasonalityClosures
    ? withoutRepeats(kb.research.seasonalityClosures, expect.map((item) => `${item.title} ${item.detail}`))
    : "";
  const sources = sourcesFor(place);
  const main = useRef<HTMLElement>(null);
  usePinnedLift(main);

  return (
    <main className="place-page" ref={main}>
      <header className="place-hero" data-pin>
        {photo && !photoFailed
          ? <img src={photo.src} alt={`${place.name}, ${place.country}`} onError={(event) => {
              if (event.currentTarget.src !== photo.fallback) event.currentTarget.src = photo.fallback;
              else setPhotoFailed(true);
            }} />
          : <p className="place-hero-empty">No photograph available yet</p>}
        <div className="place-hero-text" data-pin-words>
          <p className="trail">{place.country}</p>
          <h1>{place.name}</h1>
          <div className="place-hero-actions">
            <SaveButton placeId={kb.id} placeName={place.name} path={path} />
            <ShareButton title={`${place.name}, ${place.country}`} />
          </div>
        </div>
        {photo && !photoFailed && <p className="place-hero-credit"><a href={photo.page} target="_blank" rel="noreferrer">Photo source</a></p>}
      </header>

      <div className="place">
        <dl className="fact-strip">
          <div><dt>Estimated flight</dt><dd>{flight}</dd></div>
          <div><dt>Estimated daily budget</dt><dd>{fmtMoney(kb.dailyBudget.low)} to {fmtMoney(kb.dailyBudget.high)}</dd></div>
          <div><dt>Safety</dt><dd>{kb.safetyLevel}</dd></div>
          <div><dt>Tourism</dt><dd>{kb.tourismLevel}</dd></div>
          <div><dt>Language</dt><dd>{kb.primaryLanguage}</dd></div>
        </dl>

        <div className="place-body">
        <div className="place-main">
          <p className="place-dek">{place.tagline}</p>

          <section aria-labelledby="do-title">
            <h2 id="do-title">What to do</h2>
            <ol className="do-list">
              {kb.thingsToDo.map((item) => <li key={item}>{item}</li>)}
            </ol>
          </section>

          {expect.length > 0 && <section aria-labelledby="expect-title">
            <h2 id="expect-title">What to expect</h2>
            <dl className="expect-list">
              {expect.map((item) => <div key={item.title}><dt>{item.title}</dt><dd>{item.detail}</dd></div>)}
            </dl>
          </section>}

          {season && <section aria-labelledby="season-title">
            <h2 id="season-title">Season and closures</h2>
            <p>{season}</p>
          </section>}

          <section className="place-sources" aria-labelledby="sources-title">
            <h2 id="sources-title">Sources</h2>
            <ul>
              {sources.map((source) => <li key={source.host}><a href={source.url} target="_blank" rel="noreferrer">{source.host}</a></li>)}
            </ul>
            <p>Travel times and budgets are planning estimates. Confirm connections, transfers and conditions before you book.</p>
          </section>
        </div>

      <aside className="place-right" aria-labelledby="reach-title">
        <h2 id="reach-title">How to reach it</h2>
        <ol className="journey">
          <li><small>Depart</small><b>{originAirport?.iata ?? origin}</b>{originAirport && <span>{originAirport.city}</span>}</li>
          <li><small>Flight</small><b>{flight}</b><span>rough estimate</span></li>
          <li><small>Arrive</small><b>{gateway}</b>{place.gateway && <span>{place.gateway.city}</span>}</li>
          <li><small>Transfer</small><b>~{transfer.timeEstimate}</b><span>{transfer.mode}</span></li>
        </ol>
        <p>{kb.arrivalSteps.replace(/^Approx\.\s*/, "About ")}</p>
        {transfer.costHigh > 0 && <p className="quiet">The final transfer usually costs about {fmtMoney(transfer.costLow)} to {fmtMoney(transfer.costHigh)}.</p>}
        <p className="quiet">Cash: {kb.cashEssential}</p>
        {flightSearch && <a className="btn place-flights" href={flightSearch} target="_blank" rel="noreferrer">Search flights {fromCode} to {gateway}</a>}

        <figure className="place-map-figure">
          <Suspense fallback={<div className="place-map" />}>
            <PlaceMap place={{ lat: place.lat, lon: place.lon }} origin={originAirport ? { lat: originAirport.lat, lon: originAirport.lon } : null}
              label={`Map showing ${place.name} in ${place.country}${originAirport ? ` and the route from ${originAirport.city}` : ""}`} />
          </Suspense>
          <figcaption>
            <a className="text-link" href={`https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lon}`} target="_blank" rel="noreferrer">Open in Google Maps</a>
          </figcaption>
        </figure>
      </aside>
        </div>
      </div>
    </main>
  );
}
