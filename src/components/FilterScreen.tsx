import { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { Depth, Filters, TravelRange } from "../types";
import { DESIRES, TRAVEL_RANGES } from "../data/filters";
import { resolveStoredAirport, searchAirports, type Airport } from "../engine/airports";
import { getRangeAvailability } from "../engine/kb";
import { SiteFooter } from "./SiteFooter";

const DistanceGlobe = lazy(() => import("./DistanceGlobe").then((module) => ({ default: module.DistanceGlobe })));

interface Props {
  filters: Filters;
  onChange: (up: (f: Filters) => Filters) => void;
  onReset: () => void;
  onHome: () => void;
  onGenerate: (filters?: Filters) => void;
}

const DESIRE_IMAGES = {
  meaning: "/images/meaning.jpg",
  peace: "/images/peace-choice.png",
  perspective: "/images/culture-choice.png",
};

const DESIRE_CONTEXT = [
  { label: "Adventure", blurb: "Effort | Remote | Beautiful" },
  { label: "Peace", blurb: "Slow | Quiet | Restorative" },
  { label: "Culture", blurb: "Lived-in | Historic | Alive" },
];

const DEPTH_CONTEXT: Record<NonNullable<Filters["desire"]>, { id: Depth; label: string; context: string }[]> = {
  meaning: [
    { id: "meaning-extreme", label: "Extreme", context: "Explore the most intense hikes and remote places the world has to offer." },
    { id: "meaning-moderate", label: "Standard", context: "Find rewarding hikes and wild landscapes with a softer landing." },
  ],
  peace: [
    { id: "peace-disappear", label: "Hidden gems", context: "Disappear into secluded places shaped by silence, space and a slower rhythm." },
    { id: "peace-exhale", label: "Established", context: "Slow down in peaceful places with comfort, connection and room to breathe." },
  ],
  perspective: [
    { id: "perspective-culture", label: "Culture & history", context: "Step into places where history, art and local tradition still shape daily life." },
    { id: "perspective-nightlife", label: "Nightlife", context: "Experience places that come alive through music, bars and nights that run late." },
  ],
};

const DEPTH_QUESTIONS: Record<NonNullable<Filters["desire"]>, string> = {
  meaning: "How intense?",
  peace: "Which peace?",
  perspective: "What vibe?",
};

const DEPTH_IMAGES: Record<Depth, string> = {
  "meaning-extreme": "/images/adventure-extreme.png",
  "meaning-moderate": "/images/adventure-standard.png",
  "peace-disappear": "/images/peace-hidden-gems.png",
  "peace-exhale": "/images/peace-established.png",
  "perspective-culture": "/images/culture-history.png",
  "perspective-nightlife": "/images/culture-nightlife.png",
};

export function FilterScreen({ filters: f, onChange, onHome, onGenerate }: Props) {
  const [step, setStep] = useState(0);
  const [checkingAirport, setCheckingAirport] = useState(false);
  const [resolvedAirport, setResolvedAirport] = useState<Airport | null>(null);
  const [airportSuggestions, setAirportSuggestions] = useState<Airport[]>([]);
  const [airportOpen, setAirportOpen] = useState(false);
  const [activeAirportIndex, setActiveAirportIndex] = useState(0);
  const [availability, setAvailability] = useState<Record<TravelRange, number> | null>(null);
  const [previewRange, setPreviewRange] = useState<TravelRange | null>(null);
  const airportInputRef = useRef<HTMLInputElement>(null);
  const airportSearchToken = useRef(0);
  const initialStoredOrigin = useRef(f.origin);
  const storedOriginAttempted = useRef(false);
  const restoringStoredAirport = useRef(false);
  const set = (patch: Partial<Filters>) => onChange((current) => ({ ...current, ...patch }));

  useEffect(() => {
    if (step !== 2 || storedOriginAttempted.current) return;
    storedOriginAttempted.current = true;
    const storedOrigin = initialStoredOrigin.current.trim();
    if (!storedOrigin) return;

    const token = ++airportSearchToken.current;
    restoringStoredAirport.current = true;
    setCheckingAirport(true);
    resolveStoredAirport(storedOrigin).then(async (airport) => {
      if (airportSearchToken.current !== token) return;
      restoringStoredAirport.current = false;
      if (!airport) {
        set({ origin: "", travelRange: null });
        setAvailability(null);
        setCheckingAirport(false);
        return;
      }

      setResolvedAirport(airport);
      set({ origin: airport.iata, travelRange: null });
      const counts = await getRangeAvailability({ ...f, origin: airport.iata, travelRange: null });
      if (airportSearchToken.current !== token) return;
      setAvailability(counts);
      setCheckingAirport(false);
    }).catch(() => {
      if (airportSearchToken.current !== token) return;
      restoringStoredAirport.current = false;
      set({ origin: "", travelRange: null });
      setAvailability(null);
      setCheckingAirport(false);
    });
  }, [step]);

  useEffect(() => {
    if (step !== 2) {
      setAirportSuggestions([]);
      setCheckingAirport(false);
      return;
    }
    if (resolvedAirport) {
      setAirportSuggestions([]);
      return;
    }
    if (restoringStoredAirport.current) return;
    if (!f.origin.trim()) {
      setAirportSuggestions([]);
      setCheckingAirport(false);
      return;
    }
    const token = ++airportSearchToken.current;
    setCheckingAirport(true);
    const timer = window.setTimeout(() => {
      searchAirports(f.origin, 5).then((matches) => {
        if (airportSearchToken.current !== token) return;
        setAirportSuggestions(matches);
        setActiveAirportIndex(0);
        setCheckingAirport(false);
        setAirportOpen(true);
      });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [f.origin, resolvedAirport, step]);

  const chooseDesire = (desire: NonNullable<Filters["desire"]>) => {
    set({ desire, depth: null, travelRange: null });
    setStep(1);
    requestAnimationFrame(() => window.scrollTo({ top: 0 }));
  };

  const chooseDepth = (depth: Depth) => {
    set({ depth, travelRange: null });
    setStep(2);
    requestAnimationFrame(() => window.scrollTo({ top: 0 }));
  };

  const returnToChooser = () => {
    setStep(0);
    requestAnimationFrame(() => document.getElementById("strive-chooser")?.scrollIntoView());
  };

  const returnHome = () => {
    setStep(0);
    onHome();
  };

  const selectAirport = async (airport: Airport) => {
    airportSearchToken.current += 1;
    setCheckingAirport(true);
    setResolvedAirport(airport);
    setAirportOpen(false);
    setAirportSuggestions([]);
    set({ origin: airport.iata, travelRange: null });
    const counts = await getRangeAvailability({ ...f, origin: airport.iata, travelRange: null });
    setAvailability(counts);
    setCheckingAirport(false);
  };

  const changeAirport = () => {
    airportSearchToken.current += 1;
    setResolvedAirport(null);
    setAvailability(null);
    setAirportSuggestions([]);
    setActiveAirportIndex(0);
    set({ origin: "", travelRange: null });
    setAirportOpen(true);
    requestAnimationFrame(() => airportInputRef.current?.focus());
  };

  const finish = (travelRange: TravelRange) => {
    if (!resolvedAirport || checkingAirport) return;
    const completed = { ...f, origin: resolvedAirport.iata, travelRange };
    set({ origin: resolvedAirport.iata, travelRange });
    onGenerate(completed);
  };

  return <main className={`visual-wizard ${step === 0 ? "has-home" : ""}`}>
    {step === 0 && <>
      <section className="video-home">
        <video autoPlay muted loop playsInline poster="/images/meaning.jpg">
          <source src="/video/strive-placeholder.mp4" type="video/mp4" />
        </video>
        <span className="video-home-shade" />
        <div className="video-home-copy">
          <button className="logo-home-button hero-logo-button" onClick={returnHome} aria-label="Go to homepage">
            <img className="hero-logo" src="/brand/strive-logo.png" alt="STRIVE" />
          </button>
          <h1>THERE'S MORE TO THE WORLD</h1>
          <a className="hero-explore" href="#strive-chooser">Explore</a>
        </div>
      </section>
      <section className="chooser-section" id="strive-chooser">
        <div className="chooser-logo-band"><button className="logo-home-button" onClick={returnHome} aria-label="Go to homepage"><img src="/brand/strive-logo-cropped.png" alt="STRIVE" /></button></div>
        <div className="chooser-band"><h2>What do you strive for?</h2></div>
        <div className="image-choice-wall three-up" aria-label="Choose what you strive for">
          {DESIRES.map((choice) => <ImageChoice key={choice.id} label={choice.id === "meaning" ? "Adventure" : choice.id === "perspective" ? "Culture" : choice.label}
            image={DESIRE_IMAGES[choice.id]} onClick={() => chooseDesire(choice.id)} />)}
        </div>
        <div className="desire-context-rail">
          {DESIRE_CONTEXT.map((choice) => <section key={choice.label}>
            <p className="desire-context-blurb">{choice.blurb}</p>
          </section>)}
        </div>
      </section>
    </>}

    {step === 1 && f.desire && <section className="depth-section" aria-label="Choose the depth">
      <div className="chooser-logo-band">
        <button className="wall-back" onClick={returnToChooser} aria-label="Back">←</button>
        <button className="logo-home-button" onClick={returnHome} aria-label="Go to homepage"><img src="/brand/strive-logo-cropped.png" alt="STRIVE" /></button>
      </div>
      <div className="chooser-band">
        <h2>{DEPTH_QUESTIONS[f.desire]}</h2>
      </div>
      <JourneyTrail desire={f.desire} />
      <div className="image-choice-wall depth-wall count-2">
        {DEPTH_CONTEXT[f.desire].map((choice) => <ImageChoice key={choice.id} label={choice.label} image={DEPTH_IMAGES[choice.id]}
          context={choice.context} onClick={() => chooseDepth(choice.id)} />)}
      </div>
      <div className="desire-context-rail depth-context-rail">
        {DEPTH_CONTEXT[f.desire].map((choice) => <section key={choice.id}>
          <p>{choice.context}</p>
        </section>)}
      </div>
    </section>}

    {step === 2 && <section className="distance-wall">
      <div className="chooser-logo-band">
        <button className="wall-back" onClick={() => { setStep(1); requestAnimationFrame(() => window.scrollTo({ top: 0 })); }} aria-label="Back">←</button>
        <button className="logo-home-button" onClick={returnHome} aria-label="Go to homepage"><img src="/brand/strive-logo-cropped.png" alt="STRIVE" /></button>
      </div>
      <div className="chooser-band">
        <h2>How far?</h2>
      </div>
      <JourneyTrail desire={f.desire} depth={f.depth} />
      <div className={`airport-overlay ${resolvedAirport ? "has-airport" : ""}`}>
        {!resolvedAirport ? <>
          <p className="airport-instruction">Search by airport, city, country or IATA code.</p>
          <div className="airport-combobox" onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setAirportOpen(false);
          }}>
            <label htmlFor="origin">Departing from</label>
            <input ref={airportInputRef} id="origin" role="combobox" aria-autocomplete="list" aria-expanded={airportOpen}
              aria-controls="airport-suggestions" aria-activedescendant={airportOpen && airportSuggestions[activeAirportIndex] ? `airport-${airportSuggestions[activeAirportIndex].iata}` : undefined}
              value={f.origin} onFocus={() => { if (f.origin.trim()) setAirportOpen(true); }}
              onChange={(e) => { set({ origin: e.target.value, travelRange: null }); setResolvedAirport(null); setAvailability(null); setAirportOpen(true); }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" && airportSuggestions.length) { e.preventDefault(); setAirportOpen(true); setActiveAirportIndex((i) => Math.min(i + 1, airportSuggestions.length - 1)); }
                if (e.key === "ArrowUp" && airportSuggestions.length) { e.preventDefault(); setActiveAirportIndex((i) => Math.max(i - 1, 0)); }
                if (e.key === "Enter" && airportOpen && airportSuggestions[activeAirportIndex]) { e.preventDefault(); void selectAirport(airportSuggestions[activeAirportIndex]); }
                if (e.key === "Escape") setAirportOpen(false);
              }}
              placeholder="Search New York or JFK…" autoFocus />
            {airportOpen && f.origin.trim() && <div className="airport-dropdown" id="airport-suggestions" role="listbox">
              {checkingAirport && airportSuggestions.length === 0 ? <p className="airport-search-state">Searching airports…</p> :
                airportSuggestions.length ? airportSuggestions.map((airport, index) => <button key={airport.iata} id={`airport-${airport.iata}`}
                  type="button" role="option" aria-selected={index === activeAirportIndex} className={index === activeAirportIndex ? "is-active" : ""}
                  onMouseDown={(e) => e.preventDefault()} onClick={() => void selectAirport(airport)}>
                  <strong>{airport.iata}</strong><span><b>{airport.name}</b><small>{airport.city}, {airport.country}</small></span>
                </button>) : !checkingAirport && <p className="airport-search-state">No airport found — try a city or IATA code.</p>}
            </div>}
          </div>
        </> : <div className="airport-selected">
          <div><strong>{resolvedAirport.iata}</strong><span><b>{resolvedAirport.city}, {resolvedAirport.country}</b><small>{resolvedAirport.name}</small></span></div>
          <button type="button" onClick={changeAirport}>Change</button>
          {checkingAirport && <p>Checking available routes…</p>}
        </div>}
      </div>
      <div className={`range-stage ${resolvedAirport && !checkingAirport ? "is-ready" : "is-locked"}`}>
        <Suspense fallback={<div className="distance-globe-wrap" aria-hidden="true"><svg className="distance-globe" viewBox="0 0 640 640" /></div>}>
          <DistanceGlobe airport={resolvedAirport} activeRange={previewRange ?? f.travelRange} onSelect={finish} />
        </Suspense>
        <div className="range-options" aria-label="Choose travel distance">
          {TRAVEL_RANGES.map((choice, index) => {
            const count = availability?.[choice.id];
            const unavailable = resolvedAirport != null && count === 0;
            return <RangeChoice key={choice.id} index={index + 1} label={choice.label} description={choice.description}
              origin={resolvedAirport?.iata} count={count} checking={checkingAirport} disabled={!resolvedAirport || checkingAirport || unavailable}
              onFocus={() => setPreviewRange(choice.id)} onBlur={() => setPreviewRange(null)}
              onPointerEnter={() => setPreviewRange(choice.id)} onPointerLeave={() => setPreviewRange(null)}
              onClick={() => finish(choice.id)} />;
          })}
        </div>
      </div>
    </section>}
    <SiteFooter className="filter-site-footer" />
  </main>;
}

function JourneyTrail({ desire, depth }: { desire: Filters["desire"]; depth?: Filters["depth"] }) {
  const desireLabel = desire === "meaning" ? "Adventure" : desire === "perspective" ? "Culture" : desire === "peace" ? "Peace" : "";
  const depthLabel = depth ? Object.values(DEPTH_CONTEXT).flat().find((choice) => choice.id === depth)?.label : null;
  return <div className="journey-trail" aria-label="Your choices">{[desireLabel, depthLabel].filter(Boolean).map((item) => <span key={item}>{item}</span>)}</div>;
}

function ImageChoice({ label, secondary, image, context, disabled, onClick }: { label: string; secondary?: string; image: string; context?: string; disabled?: boolean; onClick: () => void }) {
  return <button className="wall-card" onClick={onClick} disabled={disabled}>
    <img src={image} alt="" />
    <span className="wall-shade" />
    <span className="wall-label"><strong>{label}</strong>{secondary && <small>{secondary}</small>}</span>
    {context && <span className="mobile-card-context">{context}</span>}
  </button>;
}

function RangeChoice({ index, label, description, origin, count, checking, disabled, onClick, onFocus, onBlur, onPointerEnter, onPointerLeave }: {
  index: number; label: string; description: string; origin?: string; count?: number; checking: boolean; disabled: boolean; onClick: () => void;
  onFocus: () => void; onBlur: () => void; onPointerEnter: () => void; onPointerLeave: () => void;
}) {
  const availabilityText = !origin ? "Select an airport first" : checking ? "Checking places" : count === 0 ? "No matches yet" : `${count ?? "…"} ${count === 1 ? "place" : "places"}`;
  return <button className="range-choice" disabled={disabled} onClick={onClick} onFocus={onFocus} onBlur={onBlur}
    onPointerEnter={onPointerEnter} onPointerLeave={onPointerLeave}>
    <span className="range-number">0{index}</span>
    <span className="range-copy"><strong>{label}</strong><b>{description}</b></span>
    <small>{availabilityText}</small>
    <span className="range-arrow">→</span>
  </button>;
}
