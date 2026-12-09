import { useEffect, useMemo, useState } from "react";
import type { Depth, Desire } from "../types";
import { depthForPath, getCuratedPlace } from "../engine/kb";
import { pathFor } from "../router";
import { Link } from "./Link";

/** Hand-picked places whose photographs hold up at full screen: bright daylight
    scenes of lesser-known places, not the famous landmarks. */
const REEL_IDS = [
  "reine-lofoten",
  "hidden-vlei-sossusvlei",
  "garibaldi-lake-panorama-ridge",
  "condoririzongo-high-route",
  "nosy-iranja-sandbar",
  "zavratnica-bay",
  "cascada-de-tamul",
  "voidokilia-beach",
  "charyn-canyon-valley-of-castles-walk",
  "las-horquetas-crossing-in-three-days",
  "ausangate-challenge-in-three-days",
  "lake-mckenzie-k-gari",
];

const SLIDE_MS = 6000;

interface Slide { id: string; name: string; country: string; photo: string; depth: Depth }

function buildSlides(): Slide[] {
  const slides = REEL_IDS.flatMap((id) => {
    const place = getCuratedPlace(id);
    const depth = place ? depthForPath(place.matchPaths[0]) : null;
    if (!place?.heroPhotoUrl || !depth) return [];
    return [{ id, name: place.name, country: place.country, photo: place.heroPhotoUrl, depth }];
  });
  // A different opening place on each visit, same order after that.
  const start = Math.floor(Math.random() * Math.max(slides.length, 1));
  return [...slides.slice(start), ...slides.slice(0, start)];
}

/** With a remembered airport the caption opens the place itself; without one
    it opens the step that asks for the airport. */
function slidePath(slide: Slide, origin: string): string {
  const desire = slide.depth.split("-")[0] as Desire;
  if (/^[A-Z]{3}$/.test(origin)) {
    return pathFor({ name: "place", desire, depth: slide.depth, origin, range: "worldwide", placeId: slide.id });
  }
  return pathFor({ name: "distance", desire, depth: slide.depth });
}

export function HeroReel({ origin }: { origin: string }) {
  const slides = useMemo(buildSlides, []);
  const [index, setIndex] = useState(0);
  const [seen, setSeen] = useState(1);

  useEffect(() => {
    if (slides.length < 2) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      setIndex((current) => (current + 1) % slides.length);
    }, SLIDE_MS);
    return () => window.clearInterval(timer);
  }, [slides.length]);

  // Load each photograph one slide ahead of when it is shown.
  useEffect(() => { setSeen((count) => Math.min(slides.length, Math.max(count, index + 2))); }, [index, slides.length]);

  const current = slides[index];
  if (!current) return null;

  return (
    <>
      <div className="hero-reel" aria-hidden="true">
        {slides.slice(0, seen).map((slide, position) => (
          <img key={slide.id} src={slide.photo} alt="" decoding="async"
            className={position === index ? "is-current" : undefined} />
        ))}
      </div>
      <p className="hero-caption">
        <Link to={slidePath(current, origin)}>{current.name}, {current.country}</Link>
      </p>
    </>
  );
}
