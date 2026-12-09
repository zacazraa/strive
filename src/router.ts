import { useSyncExternalStore } from "react";
import type { Depth, Desire, Filters, TravelRange } from "./types";

/** Every screen has its own address so Back, refresh, share and bookmark work. */
export type Route =
  | { name: "home" }
  | { name: "about" }
  | { name: "saved" }
  | { name: "path"; desire: Desire }
  | { name: "distance"; desire: Desire; depth: Depth }
  | { name: "results"; desire: Desire; depth: Depth; origin: string; range: TravelRange }
  | { name: "place"; desire: Desire; depth: Depth; origin: string; range: TravelRange; placeId: string }
  | { name: "not-found" };

const DESIRE_SLUGS: Record<Desire, string> = {
  meaning: "adventure",
  peace: "peace",
  perspective: "culture",
};

const DEPTH_SLUGS: Record<Depth, string> = {
  "meaning-extreme": "extreme",
  "meaning-moderate": "standard",
  "peace-disappear": "hidden-gems",
  "peace-exhale": "established",
  "perspective-culture": "history",
  "perspective-nightlife": "nightlife",
};

const RANGE_SLUGS: Record<TravelRange, string> = {
  nearby: "nearby",
  regional: "region",
  continent: "continent",
  worldwide: "worldwide",
};

const DEPTH_DESIRE: Record<Depth, Desire> = {
  "meaning-extreme": "meaning",
  "meaning-moderate": "meaning",
  "peace-disappear": "peace",
  "peace-exhale": "peace",
  "perspective-culture": "perspective",
  "perspective-nightlife": "perspective",
};

function keyFor<K extends string>(slugs: Record<K, string>, slug: string | undefined): K | null {
  const match = (Object.keys(slugs) as K[]).find((key) => slugs[key] === slug);
  return match ?? null;
}

export function parseRoute(pathname: string): Route {
  const parts = pathname.split("/").filter(Boolean).map((part) => decodeURIComponent(part).toLowerCase());
  if (parts.length === 0) return { name: "home" };
  if (parts.length === 1 && parts[0] === "about") return { name: "about" };
  if (parts.length === 1 && parts[0] === "saved") return { name: "saved" };
  if (parts.length > 5) return { name: "not-found" };

  const desire = keyFor(DESIRE_SLUGS, parts[0]);
  if (!desire) return { name: "not-found" };
  if (parts.length === 1) return { name: "path", desire };

  const depth = keyFor(DEPTH_SLUGS, parts[1]);
  if (!depth || DEPTH_DESIRE[depth] !== desire) return { name: "not-found" };
  if (parts.length === 2) return { name: "distance", desire, depth };

  const origin = parts[2].toUpperCase();
  const range = keyFor(RANGE_SLUGS, parts[3]);
  if (!/^[A-Z]{3}$/.test(origin) || !range) return { name: "not-found" };
  if (parts.length === 4) return { name: "results", desire, depth, origin, range };
  return { name: "place", desire, depth, origin, range, placeId: parts[4] };
}

export function pathFor(route: Route): string {
  switch (route.name) {
    case "home":
    case "not-found":
      return "/";
    case "about":
      return "/about";
    case "saved":
      return "/saved";
    case "path":
      return `/${DESIRE_SLUGS[route.desire]}`;
    case "distance":
      return `/${DESIRE_SLUGS[route.desire]}/${DEPTH_SLUGS[route.depth]}`;
    case "results":
      return `/${DESIRE_SLUGS[route.desire]}/${DEPTH_SLUGS[route.depth]}/${route.origin.toLowerCase()}/${RANGE_SLUGS[route.range]}`;
    case "place":
      return `${pathFor({ ...route, name: "results" })}/${encodeURIComponent(route.placeId)}`;
  }
}

export function filtersFor(route: Route): Filters {
  return {
    desire: "desire" in route ? route.desire : null,
    depth: "depth" in route ? route.depth : null,
    origin: "origin" in route ? route.origin : "",
    travelRange: "range" in route ? route.range : null,
  };
}

const listeners = new Set<() => void>();
const scrollPositions = new Map<string, number>();
let pendingScroll: number | null = 0;

function currentKey(): string {
  return window.location.pathname;
}

function emit(): void {
  listeners.forEach((listener) => listener());
}

if (typeof window !== "undefined") {
  if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual";
  window.addEventListener("popstate", () => {
    pendingScroll = scrollPositions.get(currentKey()) ?? 0;
    emit();
  });
}

/** Move to another screen. New screens open at the top; Back restores position. */
export function navigate(to: string, options: { replace?: boolean; keepScroll?: boolean } = {}): void {
  if (to === currentKey()) return;
  scrollPositions.set(currentKey(), window.scrollY);
  if (options.replace) window.history.replaceState(null, "", to);
  else window.history.pushState(null, "", to);
  pendingScroll = options.keepScroll ? null : 0;
  emit();
}

/** Called by the app after a screen has rendered, so the position applies to real content. */
export function applyPendingScroll(): void {
  if (pendingScroll == null) return;
  const top = pendingScroll;
  pendingScroll = null;
  window.scrollTo({ top, behavior: "instant" as ScrollBehavior });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useLocationKey(): string {
  return useSyncExternalStore(subscribe, currentKey, () => "/");
}

/** Lets ordinary links navigate in-app while keeping new-tab and copy-link behaviour. */
export function linkHandler(to: string) {
  return (event: { button?: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; preventDefault: () => void }) => {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(to);
  };
}
