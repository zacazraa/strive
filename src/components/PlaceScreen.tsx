import { useEffect, useState } from "react";
import type { DiscoveredPlace, Filters } from "../types";
import { fmtMoney } from "../engine/format";
import { haversineKm, resolveAirport, type Airport } from "../engine/airports";
import { estimateTravelHours, formatTravelHours } from "../engine/travel";
import { usePlacePhoto } from "../engine/placePhoto";
import { SiteFooter } from "./SiteFooter";

interface Props { place: DiscoveredPlace; filters: Filters; onBack: () => void; }

export function PlaceScreen({ place, filters, onBack }: Props) {
  const photo = usePlacePhoto({
    directUrl: place.kb.heroPhotoUrl,
    creditUrl: place.kb.photoCreditUrl,
    title: place.name,
    lat: place.lat,
    lon: place.lon,
  });
  const [photoFailed, setPhotoFailed] = useState(false);
  const [originAirport, setOriginAirport] = useState<Airport | null>(null);
  useEffect(() => {
    let alive = true;
    resolveAirport(filters.origin).then((airport) => { if (alive) setOriginAirport(airport); });
    return () => { alive = false; };
  }, [filters.origin]);
  const airportDistance = originAirport && place.gateway
    ? Math.round(haversineKm(originAirport.lat, originAirport.lon, place.lat, place.lon))
    : null;
  const roughAirHours = airportDistance ? estimateTravelHours(airportDistance) : place.estimatedTravelHours;
  const adventure = place.matchPath.startsWith("adventure_") ? place.kb.adventureProfile : undefined;
  return (
    <main className="place-page">
      <nav className="screen-topbar" aria-label="Destination navigation">
        <button onClick={onBack} aria-label="Back">←</button>
      </nav>

      <section className="place-intro">
        <header className="place-header">
          <div>
            <p className="eyebrow">{place.country}</p>
            <h1>{place.name}</h1>
            <p className="place-dek">{place.tagline}</p>
          </div>
        </header>

        <figure className="place-hero-image">
          {photo && !photoFailed ? (
            <img src={photo.src} alt={place.name} onError={(e) => { if (e.currentTarget.src !== photo.fallback) e.currentTarget.src = photo.fallback; else setPhotoFailed(true); }} />
          ) : <div className="image-placeholder">A photograph could not be loaded.</div>}
        </figure>
      </section>

      <div className="place-layout">
        <article className="place-story">
          <section className="journey-section">
            <h2>How to reach it</h2>
            <div className="route-strip" aria-label="Travel route">
              <div className="route-stop">
                <span className="route-label">Depart</span>
                <b className="route-primary">{originAirport?.iata ?? "Your airport"}</b>
              </div>
              <div className="route-stop">
                <span className="route-label">Flight</span>
                <b className="route-primary">{formatTravelHours(roughAirHours)}</b>
              </div>
              <div className="route-stop">
                <span className="route-label">Arrive</span>
                <b className="route-primary">{place.gateway?.iata ?? place.kb.gatewayIata}</b>
              </div>
              <div className="route-stop route-transfer">
                <span className="route-label">Local transfer</span>
                <b className="route-primary">~{place.kb.finalTransfer.timeEstimate}<small>{place.kb.finalTransfer.mode}</small></b>
              </div>
              <div className="route-stop">
                <span className="route-label">Destination</span>
                <b className="route-primary">{place.name}</b>
              </div>
            </div>
            <div className="route-final">
              <div className="route-final-heading">
                <span>Final connection</span>
                <strong>{place.kb.finalTransfer.mode} · ~{place.kb.finalTransfer.timeEstimate}</strong>
              </div>
              <div className="route-final-body">
                <p>{place.kb.arrivalSteps.replace(/^Approx\.\s*/, "~")}</p>
              </div>
            </div>
          </section>

          <section className="experience-section">
            <p className="eyebrow">Experience</p>
            <h2>What to do</h2>
            <div className="activity-grid">
              {place.kb.thingsToDo.map((item, index) => <ActivityCard key={item} item={item} place={place} variant={index + 1} />)}
            </div>
          </section>
        </article>

        <div className="place-sidebar">
          {adventure && <AdventureHighlights profile={adventure} />}
          <aside className="place-facts place-overview" aria-label="Destination overview">
            <p className="eyebrow">Overview</p>
            <div className="fact-row fact-row-split">
              <div><span>Daily budget</span><b>{fmtMoney(place.kb.dailyBudget.low)}–{fmtMoney(place.kb.dailyBudget.high)} / day</b></div>
              <div><span>Cash</span><b>{place.kb.cashEssential}</b></div>
            </div>
            <div className="fact-row"><span>Safety level</span><b>{place.kb.safetyLevel}</b></div>
            <div className="fact-row"><span>Tourism</span><b>{place.kb.tourismLevel}</b></div>
            <div className="fact-row"><span>Language</span><b>{place.kb.primaryLanguage}</b></div>
          </aside>
        </div>
      </div>
      <footer className="place-disclaimer"><strong>Planning estimate.</strong><span>Confirm current connections, transfers and road conditions before booking.</span></footer>
      <SiteFooter className="results-footer place-footer" />
    </main>
  );
}

function AdventureHighlights({ profile }: { profile: NonNullable<DiscoveredPlace["kb"]["adventureProfile"]> }) {
  const highlights = [
    { icon: "terrain", title: profile.hikeLevel, detail: profile.hikeNotes },
    { icon: "remote", title: profile.remoteness, detail: profile.remotenessNotes },
    { icon: "risk", title: profile.safetyProfile, detail: profile.safetyNotes },
  ] as const;
  return <section className="adventure-highlights" aria-label="Adventure essentials">
    {highlights.map((highlight) => <article className="adventure-highlight" key={highlight.icon}>
      <AdventureIcon type={highlight.icon} />
      <div><h3>{highlight.title}</h3><p>{highlight.detail}</p></div>
    </article>)}
  </section>;
}

function AdventureIcon({ type }: { type: "terrain" | "remote" | "risk" }) {
  if (type === "terrain") return <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M3 26 12 10l5 8 4-7 8 15H3Z"/><path d="m9 16 3-6 3 5"/></svg>;
  if (type === "remote") return <svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="14" r="8"/><path d="M16 6v8l5 3M6 27h20"/></svg>;
  return <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3 27 7v8c0 7-4.7 11.7-11 14-6.3-2.3-11-7-11-14V7l11-4Z"/><path d="M16 9v8M16 22h.01"/></svg>;
}

function ActivityCard({ item, place, variant }: { item: string; place: DiscoveredPlace; variant: number }) {
  const destinationSearch = place.name
    .replace(/\s+(?:via|from)\s+.*$/i, "")
    .replace(/\s*&\s*/g, " ")
    .trim();
  const photo = usePlacePhoto({
    title: place.name,
    searchTerms: `${item} ${destinationSearch} ${place.country}`,
    lat: place.lat,
    lon: place.lon,
    variant: variant - 1,
    radiusMeters: 10000,
    allowSatellite: false,
  });
  const [failed, setFailed] = useState(false);
  return <article className="activity-card">
    <div className="activity-photo">
      {photo && !failed ? <img src={photo.src} alt={item} onError={(e) => {
        if (e.currentTarget.src !== photo.fallback) e.currentTarget.src = photo.fallback;
        else setFailed(true);
      }} /> : <span>Loading image</span>}
    </div>
    <h3>{item}</h3>
  </article>;
}
