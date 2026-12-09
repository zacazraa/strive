import { useState } from "react";
import type { CuratedPlace } from "../types";
import { getCuratedPlace } from "../engine/kb";
import { fmtMoney } from "../engine/format";
import { cardPhotoUrl, usePlacePhoto } from "../engine/placePhoto";
import { removeSaved, useSaved, type SavedPlace } from "../saved";
import { Link } from "./Link";
import { TopBar } from "./TopBar";
import { MessageScreen } from "./MessageScreen";
import { SiteFooter } from "./SiteFooter";

export function SavedScreen() {
  const saved = useSaved();
  // A place can leave the collection after it was saved; those entries are skipped.
  const items = saved.flatMap((entry) => {
    const place = getCuratedPlace(entry.id);
    return place ? [{ entry, place }] : [];
  });

  if (items.length === 0) {
    return (
      <MessageScreen back={{ to: "/", label: "Home" }}>
        <h1>No saved places yet</h1>
        <p>Press Save on any place to keep it here. Saved places stay on this device, with no account needed.</p>
        <Link className="btn btn-solid" to="/">Find a place</Link>
      </MessageScreen>
    );
  }

  return (
    <div className="page">
      <TopBar back={{ to: "/", label: "Home" }} />
        <main className="results">
          <header className="results-header">
            <h1>{items.length} saved {items.length === 1 ? "place" : "places"}</h1>
            <p className="saved-note">Kept on this device. Each one opens with the airport you searched from.</p>
          </header>
          <div className="result-grid">
            {items.map(({ entry, place }) => <SavedCard key={entry.id} entry={entry} place={place} />)}
          </div>
          <p className="results-end">Want more to choose from? <Link className="text-link" to="/">Start a new search</Link></p>
        </main>
      <SiteFooter />
    </div>
  );
}

function firstSentence(text: string): string {
  return text.match(/^.*?[.!?](?:\s|$)/)?.[0].trim() ?? text;
}

function SavedCard({ entry, place }: { entry: SavedPlace; place: CuratedPlace }) {
  const photo = usePlacePhoto({
    directUrl: place.heroPhotoUrl,
    creditUrl: place.photoCreditUrl,
    title: place.name,
    lat: place.coords.lat,
    lon: place.coords.lon,
    allowSatellite: false,
  });
  const [failed, setFailed] = useState(false);
  return (
    <div className="result-item">
      <Link className="result-card" to={entry.path}>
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
        <p className="result-country">{place.country}</p>
        <h2>{place.name}</h2>
        <p className="result-overview">{firstSentence(place.blurb)}</p>
        <p className="result-reasons">Estimated {fmtMoney(place.dailyBudget.low)} to {fmtMoney(place.dailyBudget.high)} a day</p>
      </Link>
      <button type="button" className="text-link saved-remove" onClick={() => removeSaved(entry.id)}
        aria-label={`Remove ${place.name} from saved places`}>Remove</button>
    </div>
  );
}
