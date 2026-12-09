import type { Depth } from "../types";
import { getCuratedPlace } from "../engine/kb";

/** One bright photograph from the collection per path, used behind the steps
    and at the top of the results. */
const DEPTH_PLACES: Record<Depth, string> = {
  "meaning-extreme": "bocchette-centrali-hut-traverse",
  "meaning-moderate": "hooker-valley-track",
  "peace-disappear": "cala-goloritze",
  "peace-exhale": "camogli",
  "perspective-culture": "bukhara-old-city",
  "perspective-nightlife": "cours-julien-marseille",
};

export interface Backdrop { src: string; caption: string }

export function backdropForPlace(id: string): Backdrop | null {
  const place = getCuratedPlace(id);
  return place?.heroPhotoUrl ? { src: place.heroPhotoUrl, caption: `${place.name}, ${place.country}` } : null;
}

export function backdropForDepth(depth: Depth): Backdrop | null {
  return backdropForPlace(DEPTH_PLACES[depth]);
}
