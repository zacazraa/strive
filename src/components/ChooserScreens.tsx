import { useEffect, useRef, useState } from "react";
import type { Depth, Desire, TravelRange } from "../types";
import { DEPTHS, DESIRES, TRAVEL_RANGES } from "../data/filters";
import { resolveStoredAirport, searchAirports, type Airport } from "../engine/airports";
import { getCuratedPlace, getRangeAvailability, getRangePreviews, type RangePreview } from "../engine/kb";
import { pathFor } from "../router";
import { HeroReel } from "./HeroReel";
import { Link } from "./Link";
import { TopBar } from "./TopBar";
import { usePinnedLift } from "./usePinnedLift";
import { backdropForDepth } from "../data/backdrops";
import { SiteFooter } from "./SiteFooter";

const ORIGIN_STORAGE_KEY = "strive.origin";

function readStoredOrigin(): string {
  try { return localStorage.getItem(ORIGIN_STORAGE_KEY) ?? ""; } catch { return ""; }
}

function storeOrigin(iata: string): void {
  try {
    if (iata) localStorage.setItem(ORIGIN_STORAGE_KEY, iata);
    else localStorage.removeItem(ORIGIN_STORAGE_KEY);
  } catch { /* Private browsing: remembering the airport is a convenience only. */ }
}

/** One full-screen photograph per category, taken from the collection itself. */
const CATEGORY_PLACES: Record<Desire, string> = {
  meaning: "seven-rila-lakes-circuit",
  peace: "wadi-bani-khalid-pools",
  perspective: "dubrovnik-old-city",
};

function CategoryPanel({ desire, label, detail, fallbackImage, first }: { desire: Desire; label: string; detail: string; fallbackImage: string; first: boolean }) {
  const place = getCuratedPlace(CATEGORY_PLACES[desire]);
  const photo = place?.heroPhotoUrl;
  const [failed, setFailed] = useState(false);
  return (
    <section className="category-panel" aria-label={label} data-pin>
      <img src={photo && !failed ? photo : fallbackImage} alt="" loading="lazy" onError={() => setFailed(true)} />
      <div className="category-panel-text" data-pin-words>
        {first && <h2 id="chooser-title" className="category-panel-question">What do you strive for?</h2>}
        <h3>{label}</h3>
        <p>{detail}</p>
        <div className="category-panel-actions">
          {DEPTHS[desire].map((depth) => <Link key={depth.id} className="btn" to={pathFor({ name: "distance", desire, depth: depth.id })}>{depth.label}</Link>)}
        </div>
      </div>
      {place && photo && !failed && <p className="category-panel-credit">{place.name}, {place.country}</p>}
    </section>
  );
}

export function HomeScreen() {
  const chooser = useRef<HTMLElement>(null);
  const main = useRef<HTMLElement>(null);
  usePinnedLift(main);
  return (
    <div className="page">
      <TopBar overlay />
      <main ref={main}>
        <section className="hero" data-pin>
          <HeroReel origin={readStoredOrigin().toUpperCase()} />
          <div className="hero-content" data-pin-words>
            <h1>There's more to the world.</h1>
            <p>Tell us what you want from a trip and where you fly from. STRIVE shows you a short list of researched places worth the journey, and how to reach them.</p>
            <div className="hero-actions">
              <button className="btn btn-solid" onClick={() => chooser.current?.scrollIntoView({ behavior: "smooth" })}>Find a place</button>
            </div>
          </div>
        </section>

        <section className="chooser" id="strive-chooser" ref={chooser} aria-labelledby="chooser-title">
          {DESIRES.map((choice, index) => <CategoryPanel key={choice.id} desire={choice.id} label={choice.label}
            detail={choice.description} fallbackImage={choice.image} first={index === 0} />)}
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

export function PathScreen({ desire }: { desire: Desire }) {
  const choice = DESIRES.find((item) => item.id === desire)!;
  return (
    <div className="page">
      <TopBar overlay back={{ to: "/", label: "Back" }} aside={<span className="step-count">Step 1 of 2</span>} />
      <main className="split-screen">
        <header className="split-title">
          <p className="trail">{choice.label}</p>
          <h1>{choice.question}</h1>
          {choice.note && <p className="step-note">{choice.note}</p>}
        </header>
        {DEPTHS[desire].map((depth) => {
          const backdrop = backdropForDepth(depth.id);
          return (
            <section className="split-half" key={depth.id} aria-label={depth.label}>
              <img src={backdrop?.src ?? depth.image} alt="" />
              <div className="category-panel-text">
                <h2>{depth.label}</h2>
                <p>{depth.context}</p>
                <Link className="btn" to={pathFor({ name: "distance", desire, depth: depth.id })}>Choose {depth.label.toLowerCase()}</Link>
              </div>
              {backdrop && <p className="category-panel-credit">{backdrop.caption}</p>}
            </section>
          );
        })}
      </main>
      <SiteFooter />
    </div>
  );
}

export function DistanceScreen({ desire, depth }: { desire: Desire; depth: Depth }) {
  const desireChoice = DESIRES.find((item) => item.id === desire)!;
  const depthChoice = DEPTHS[desire].find((item) => item.id === depth)!;
  const [query, setQuery] = useState("");
  const [airport, setAirport] = useState<Airport | null>(null);
  const [suggestions, setSuggestions] = useState<Airport[]>([]);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [searching, setSearching] = useState(false);
  const [availability, setAvailability] = useState<Record<TravelRange, number> | null>(null);
  const [previews, setPreviews] = useState<Record<TravelRange, RangePreview | null> | null>(null);
  const [activeRange, setActiveRange] = useState<TravelRange | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const token = useRef(0);

  const choose = async (next: Airport) => {
    const run = ++token.current;
    setAirport(next);
    setOpen(false);
    setSuggestions([]);
    setAvailability(null);
    storeOrigin(next.iata);
    setPreviews(null);
    setActiveRange(null);
    const search = { desire, depth, origin: next.iata, travelRange: null };
    const [counts, shown] = await Promise.all([getRangeAvailability(search), getRangePreviews(search)]);
    if (token.current === run) { setAvailability(counts); setPreviews(shown); }
  };

  // Returning visitors start with the airport they used last time.
  useEffect(() => {
    const stored = readStoredOrigin();
    if (!stored) return;
    let alive = true;
    resolveStoredAirport(stored).then((found) => { if (alive && found) void choose(found); }).catch(() => undefined);
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [depth]);

  useEffect(() => {
    if (airport || !query.trim()) {
      setSuggestions([]);
      setSearching(false);
      return;
    }
    let alive = true;
    setSearching(true);
    const timer = window.setTimeout(() => {
      searchAirports(query, 5).then((matches) => {
        if (!alive) return;
        setSuggestions(matches);
        setActiveIndex(0);
        setSearching(false);
      });
    }, 120);
    return () => { alive = false; window.clearTimeout(timer); };
  }, [query, airport]);

  const changeAirport = () => {
    token.current += 1;
    setAirport(null);
    setAvailability(null);
    setPreviews(null);
    setActiveRange(null);
    setQuery("");
    storeOrigin("");
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const resultsPath = (range: TravelRange) => airport
    ? pathFor({ name: "results", desire, depth, origin: airport.iata, range })
    : "";
  const active = open && suggestions[activeIndex] ? suggestions[activeIndex] : null;
  // Before an airport is chosen the photograph is the one the visitor just clicked on
  // the home screen. After that, it previews a real place for each distance.
  const opening = getCuratedPlace(CATEGORY_PLACES[desire]);
  const shownRange = activeRange ?? TRAVEL_RANGES.find((choice) => previews?.[choice.id])?.id ?? null;
  const preview = shownRange ? previews?.[shownRange] ?? null : null;
  const caption = preview
    ? `${preview.place.name}, ${preview.place.country}${preview.distanceKm != null && airport ? ` · ${preview.distanceKm.toLocaleString("en-US")} km from ${airport.city}` : ""}`
    : opening ? `${opening.name}, ${opening.country}` : null;

  return (
    <div className="page">
      <TopBar overlay back={{ to: "/", label: "Back" }} aside={<span className="step-count">Step 2 of 2</span>} />
      <main className="distance">
        <div className="distance-backdrops" aria-hidden="true">
          {opening?.heroPhotoUrl && <img className={preview ? "" : "is-current"} src={opening.heroPhotoUrl} alt="" />}
          {previews && TRAVEL_RANGES.map((choice) => {
            const item = previews[choice.id];
            return item && <img key={item.place.id} className={choice.id === shownRange ? "is-current" : ""} src={item.place.heroPhotoUrl} alt="" />;
          })}
        </div>
        {caption && <p className="category-panel-credit" aria-live="polite">{caption}</p>}
        <div className="distance-panel">
          <header className="step-header">
            <div>
              <p className="trail">{depthChoice.label.startsWith(desireChoice.label) ? depthChoice.label : `${desireChoice.label} / ${depthChoice.label}`}</p>
              <h1>{airport ? "How far will you go?" : "Where are you flying from?"}</h1>
            </div>
          </header>

          <div className="distance-controls">
            {!airport ? (
              <div className="airport-field" onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
              }}>
                <label htmlFor="origin">Departure airport</label>
                <input ref={inputRef} id="origin" role="combobox" aria-autocomplete="list" aria-expanded={open && !!query.trim()}
                  aria-controls="airport-suggestions" aria-activedescendant={active ? `airport-${active.iata}` : undefined}
                  value={query} autoComplete="off" autoFocus placeholder="City, airport or code, such as JFK"
                  onFocus={() => { if (query.trim()) setOpen(true); }}
                  onChange={(event) => { setQuery(event.target.value); setOpen(true); }}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowDown" && suggestions.length) { event.preventDefault(); setOpen(true); setActiveIndex((i) => Math.min(i + 1, suggestions.length - 1)); }
                    if (event.key === "ArrowUp" && suggestions.length) { event.preventDefault(); setActiveIndex((i) => Math.max(i - 1, 0)); }
                    if (event.key === "Enter" && active) { event.preventDefault(); void choose(active); }
                    if (event.key === "Escape") setOpen(false);
                  }} />
                {open && query.trim() && <div className="airport-dropdown" id="airport-suggestions" role="listbox">
                  {suggestions.length ? suggestions.map((item, index) => (
                    <button key={item.iata} id={`airport-${item.iata}`} type="button" role="option" aria-selected={index === activeIndex}
                      className={index === activeIndex ? "is-active" : ""} onMouseDown={(event) => event.preventDefault()} onClick={() => void choose(item)}>
                      <strong>{item.iata}</strong>
                      <span><b>{item.name}</b><small>{item.city}, {item.country}</small></span>
                    </button>
                  )) : <p className="airport-state">{searching ? "Searching airports…" : "No airport found. Try a city name or a three-letter code."}</p>}
                </div>}
              </div>
            ) : (
              <div className="airport-chosen">
                <strong>{airport.iata}</strong>
                <span><b>{airport.city}, {airport.country}</b><small>{airport.name}</small></span>
                <button type="button" className="text-link" onClick={changeAirport}>Change</button>
              </div>
            )}

            {airport && <div className="range-list" aria-label="Travel distance">
              {TRAVEL_RANGES.map((choice) => {
                const count = availability?.[choice.id];
                const countText = count == null ? "Counting…" : count === 0 ? "No places yet" : `${count} ${count === 1 ? "place" : "places"}`;
                const content = <>
                  <span className="range-copy"><strong>{choice.label}</strong><span>{choice.description}</span></span>
                  <span className="range-count">{countText}</span>
                </>;
                if (!count) return <div key={choice.id} className="range-row is-disabled" aria-disabled="true">{content}</div>;
                return <Link key={choice.id} className="range-row" to={resultsPath(choice.id)}
                  onFocus={() => setActiveRange(choice.id)} onPointerEnter={() => setActiveRange(choice.id)}>{content}</Link>;
              })}
            </div>}
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
