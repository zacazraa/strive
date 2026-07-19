import { useEffect, useState } from "react";

// Photo resolution for a place, in order of how *true to the actual place*
// the image is:
//   0. A pinned Commons file (curated knowledge-base entries) — a human-chosen
//      photo, used first unless it's actually a map/flag/satellite shot.
//   1. Wikimedia Commons geosearch — real photos geotagged AT the coordinates,
//      scored to reject flags/maps/diagrams and prefer landscape shots. This
//      is a far deeper, location-verified pool than one article's lead image.
//   2. Wikipedia article lead image — but only if it passes the not-a-flag
//      filter (article leads are often a coat of arms, map, or church interior).
//   3. Esri World Imagery satellite tile centred on the coordinates — never
//      missing, never wrong, reads as intentional rather than a broken box.
// Every rung keeps an attribution link. All keyless and CORS-open.

export interface PlacePhoto {
  src: string;
  /** Smaller/safer URL to swap to if `src` fails to load. */
  fallback: string;
  /** Attribution / "see source" link. */
  page: string;
  credit: string;
  kind: "pinned" | "commons" | "lead" | "satellite";
}

export interface PhotoQuery {
  title?: string;
  lat?: number;
  lon?: number;
  /** Direct image and attribution URLs supplied by the Excel knowledge base. */
  directUrl?: string;
  creditUrl?: string;
  /** Curated pinned Commons filename (no "File:" prefix), preferred when valid. */
  pinnedFile?: string;
  /** Choose a different strong geotagged photo for supporting activity cards. */
  variant?: number;
  /** Activity-specific Commons query used before the broader location search. */
  searchTerms?: string;
  /** Wider supporting-photo radius; hero searches keep the tighter default. */
  radiusMeters?: number;
  /** Supporting cards prefer no image over an unattractive satellite fallback. */
  allowSatellite?: boolean;
}

const cache = new Map<string, PlacePhoto | null>();
const textPoolCache = new Map<string, Promise<PlacePhoto[]>>();

function keyOf(q: PhotoQuery): string {
  return `${q.directUrl ?? ""}|${q.pinnedFile ?? ""}|${q.title ?? ""}|${q.searchTerms ?? ""}@${q.lat?.toFixed(3) ?? ""},${q.lon?.toFixed(3) ?? ""}#${q.variant ?? 0}:${q.radiusMeters ?? 10000}:${q.allowSatellite !== false}`;
}

function directPhoto(url: string, creditUrl?: string): PlacePhoto {
  return {
    src: url,
    fallback: url,
    page: creditUrl || url,
    credit: "Source supplied by STRIVE",
    kind: "pinned",
  };
}

/** A pinned Commons file → a display-ready photo, unless the filename says it's
    a map/flag/satellite shot (then null, so the live cascade takes over). */
function pinnedPhoto(file: string): PlacePhoto | null {
  if (NOT_A_PHOTO.test(file)) return null;
  const encoded = encodeURIComponent(file.replace(/ /g, "_"));
  return {
    src: `https://commons.wikimedia.org/wiki/Special:FilePath/${encoded}?width=800`,
    fallback: `https://commons.wikimedia.org/wiki/Special:FilePath/${encoded}?width=1280`,
    page: `https://commons.wikimedia.org/wiki/File:${encoded}`,
    credit: "Wikimedia Commons",
    kind: "pinned",
  };
}

// Filenames/descriptions that are almost never a ground-level scenic photo of
// the place: heraldry/maps/diagrams, and orbital/aerial imagery (ISS astronaut
// photos and satellite scenes are geotagged at the coast but show it from space).
const NOT_A_PHOTO =
  /(\bISS\d|\bSTS-?\d|astronaut|\bsentinel-?\d|landsat|from[ _]space|satellite[ _]image|orbital)|\b(flag|coat[ _]of[ _]arms|wappen|escudo|blason|blazon|bandera|map|karte|mapa|locator|location|seal|logo|icon|diagram|plan|chart|scheme|gpx|svg|panorama_of_flags|emblem|insignia|crest)\b/i;
const SCENIC_ACTIVITY_PHOTO =
  /\b(mountain|summit|ridge|canyon|plateau|peak|trail|approach|valley|lake|glacier|waterfall|pass|cliff|massif|gorge|alps|tatras|durmitor|landscape|panorama|view)\b/i;
const WEAK_ACTIVITY_PHOTO =
  /\b(house|houses|hotel|church|mosque|street|road|airport|station|portrait|memorial|monument|outhouse|interior|sign|parking|cropped|village)\b/i;

interface CommonsFile {
  title: string;
  imageinfo?: {
    url: string;
    thumburl?: string;
    width: number;
    height: number;
    mime: string;
    extmetadata?: Record<string, { value?: string }>;
  }[];
}

/** Query Commons for photos geotagged near a coordinate and pick the best
    real landscape photo. Returns null when nothing usable is nearby. */
async function commonsGeoPhoto(lat: number, lon: number, variant = 0, radiusMeters = 10000): Promise<PlacePhoto | null> {
  const url =
    "https://commons.wikimedia.org/w/api.php?" +
    new URLSearchParams({
      action: "query",
      format: "json",
      origin: "*",
      generator: "geosearch",
      ggscoord: `${lat}|${lon}`,
      ggsradius: String(Math.min(Math.max(radiusMeters, 1000), 10000)),
      ggslimit: "100",
      ggsnamespace: "6", // File: namespace
      prop: "imageinfo",
      iiprop: "url|size|mime|extmetadata",
      iiurlwidth: "800",
    });
  const res = await fetch(url);
  if (!res.ok) return null;
  const json = await res.json();
  const pages: CommonsFile[] = json?.query?.pages ? Object.values(json.query.pages) : [];

  // Geosearch returns files roughly nearest-first; reward earlier entries.
  const scored: { photo: PlacePhoto; score: number }[] = [];
  pages.forEach((p, index) => {
    const info = p.imageinfo?.[0];
    if (!info) return;
    // SVG/TIFF are almost always flags, maps, or diagrams.
    if (info.mime !== "image/jpeg" && info.mime !== "image/png") return;
    if (NOT_A_PHOTO.test(p.title)) return;
    if (info.width < 600) return; // thumbnails / crests

    const landscape = info.width >= info.height;
    let score = 0;
    score += landscape ? 3 : 0;
    score += Math.min(info.width, 3000) / 1000;
    score += Math.max(0, 12 - index) * 0.4; // proximity (nearest-first order)
    if (info.width >= 2000) score += 1;

    scored.push({
      score,
      photo: {
        src: info.thumburl ?? info.url,
        fallback: info.url,
        page: `https://commons.wikimedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, "_"))}`,
        credit: "Wikimedia Commons",
        kind: "commons",
      },
    });
  });

  if (scored.length === 0) return null;
  scored.sort((a, b) => b.score - a.score);
  return scored[Math.max(variant, 0)]?.photo ?? null;
}

/** Search Commons by destination name for supporting editorial images when a
    coordinate search has no suitable ground-level photographs. */
async function commonsTextPhotos(title: string): Promise<PlacePhoto[]> {
  const searchTitle = title.replace(/\bon foot\b/gi, "").replace(/\s{2,}/g, " ").trim();
  const cached = textPoolCache.get(searchTitle);
  if (cached) return cached;

  const request = (async () => {
  const url = "https://commons.wikimedia.org/w/api.php?" + new URLSearchParams({
    action: "query",
    format: "json",
    origin: "*",
    generator: "search",
    gsrsearch: searchTitle,
    gsrnamespace: "6",
    gsrlimit: "24",
    prop: "imageinfo",
    iiprop: "url|size|mime|extmetadata",
    iiurlwidth: "800",
  });
  const res = await fetch(url);
  if (!res.ok) return [];
  const json = await res.json();
  const pages: CommonsFile[] = json?.query?.pages ? Object.values(json.query.pages) : [];
  return pages.flatMap((page, index) => {
    const info = page.imageinfo?.[0];
    if (!info || (info.mime !== "image/jpeg" && info.mime !== "image/png") || info.width < 600) return [];
    const meta = info.extmetadata ?? {};
    const fileTitle = page.title.replace(/^File:/i, "");
    const haystack = [fileTitle, meta.ObjectName?.value ?? "", meta.Categories?.value ?? "", meta.ImageDescription?.value ?? ""].join(" ");
    // Text-search metadata is noisy: a genuine trail photo can sit in a category
    // whose description mentions a road or map. Reject by the file's own title
    // here, then use the wider metadata only as a softer quality signal.
    if (NOT_A_PHOTO.test(fileTitle)) return [];
    const landscape = info.width >= info.height;
    return [{
      score: (landscape ? 3 : 0)
        + Math.min(info.width, 3000) / 1000
        + Math.max(0, 10 - index) * .25
        + (SCENIC_ACTIVITY_PHOTO.test(fileTitle) ? 12 : 0)
        + (SCENIC_ACTIVITY_PHOTO.test(haystack) ? 2 : 0)
        - (WEAK_ACTIVITY_PHOTO.test(fileTitle) ? 14 : 0)
        - (WEAK_ACTIVITY_PHOTO.test(haystack) ? 3 : 0),
      photo: {
        src: info.thumburl ?? info.url,
        fallback: info.url,
        page: `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, "_"))}`,
        credit: "Wikimedia Commons",
        kind: "commons" as const,
      },
    }];
  }).sort((a, b) => b.score - a.score).map(({ photo }) => photo);
  })().catch(() => []);

  textPoolCache.set(searchTitle, request);
  return request;
}

async function commonsTextPhoto(title: string, variant = 0): Promise<PlacePhoto | null> {
  const photos = await commonsTextPhotos(title);
  return photos[Math.max(variant, 0)] ?? null;
}

/** The article's own lead image — accepted only when it isn't a flag/map/etc. */
async function leadPhoto(title: string): Promise<PlacePhoto | null> {
  const res = await fetch(
    `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
  );
  if (!res.ok) return null;
  const j = await res.json();
  const thumb: string | undefined = j.thumbnail?.source;
  const origW: number = j.originalimage?.width ?? 0;
  const page: string | undefined = j.content_urls?.desktop?.page;
  if (!thumb || !page) return null;
  if (NOT_A_PHOTO.test(thumb)) return null; // e.g. .../Flag_of_x.svg.png
  if (/\.svg/i.test(thumb)) return null;
  const src = origW > 960 ? thumb.replace(/\/(\d+)px-/, "/960px-") : thumb;
  return { src, fallback: thumb, page, credit: "Wikipedia", kind: "lead" };
}

/** Esri World Imagery export centred on the point — an aerial view that always
    exists and is always genuinely of that spot. Used only as a last resort. */
function satellitePhoto(lat: number, lon: number): PlacePhoto {
  const d = 0.014; // ~1.5 km half-span
  const bbox = `${lon - d},${lat - d},${lon + d},${lat + d}`;
  const src =
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?" +
    new URLSearchParams({
      bbox,
      bboxSR: "4326",
      imageSR: "3857",
      size: "800,520",
      format: "jpg",
      f: "image",
    });
  return {
    src,
    fallback: src,
    page: `https://www.openstreetmap.org/#map=13/${lat}/${lon}`,
    credit: "Esri satellite",
    kind: "satellite",
  };
}

async function resolvePhoto(q: PhotoQuery): Promise<PlacePhoto | null> {
  const k = keyOf(q);
  if (cache.has(k)) return cache.get(k)!;

  let result: PlacePhoto | null = null;
  try {
    if (q.directUrl) {
      result = directPhoto(q.directUrl, q.creditUrl);
    }
    if (!result && q.pinnedFile) {
      result = pinnedPhoto(q.pinnedFile);
    }
    if (!result && q.searchTerms) {
      result = await commonsTextPhoto(q.searchTerms, q.variant).catch(() => null);
    }
    if (!result && q.lat != null && q.lon != null) {
      result = await commonsGeoPhoto(q.lat, q.lon, q.variant, Math.min(q.radiusMeters ?? 10000, 10000)).catch(() => null);
    }
    if (!result && q.title && (q.variant ?? 0) > 0) {
      result = await commonsTextPhoto(q.title, q.variant).catch(() => null);
    }
    if (!result && q.title) {
      result = await leadPhoto(q.title).catch(() => null);
    }
    if (!result && q.allowSatellite !== false && q.lat != null && q.lon != null) {
      result = satellitePhoto(q.lat, q.lon);
    }
  } catch {
    result = q.allowSatellite !== false && q.lat != null && q.lon != null ? satellitePhoto(q.lat, q.lon) : null;
  }

  cache.set(k, result);
  return result;
}

function loadImage(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(true);
    image.onerror = () => resolve(false);
    image.src = url;
  });
}

/** Resolve and download a result image before its card is revealed. If a
    supplied image is unavailable, continue through the location-aware photo
    cascade so the results grid never opens on an empty image frame. */
export async function preloadPlacePhoto(q: PhotoQuery): Promise<PlacePhoto | null> {
  const originalKey = keyOf(q);
  let photo = await resolvePhoto(q);

  if (photo && await loadImage(photo.src)) return photo;
  if (photo && photo.fallback !== photo.src && await loadImage(photo.fallback)) {
    photo = { ...photo, src: photo.fallback };
    cache.set(originalKey, photo);
    return photo;
  }

  if (q.directUrl) {
    const fallbackQuery = { ...q, directUrl: undefined, creditUrl: undefined };
    photo = await resolvePhoto(fallbackQuery);
    if (photo && await loadImage(photo.src)) {
      cache.set(originalKey, photo);
      return photo;
    }
    if (photo && photo.fallback !== photo.src && await loadImage(photo.fallback)) {
      photo = { ...photo, src: photo.fallback };
      cache.set(originalKey, photo);
      return photo;
    }
  }

  cache.set(originalKey, null);
  return null;
}

/**
 * Best available photo for a place. Pass coordinates to unlock the
 * geotagged-Commons + satellite rungs; title-only falls back to the filtered
 * article lead image (used by curated destinations that have no coordinates).
 */
export function usePlacePhoto(q: PhotoQuery): PlacePhoto | null {
  const k = keyOf(q);
  const [photo, setPhoto] = useState<PlacePhoto | null>(cache.get(k) ?? null);
  useEffect(() => {
    if (!q.title && q.lat == null && !q.pinnedFile) return;
    let alive = true;
    resolvePhoto(q).then((r) => {
      if (alive) setPhoto(r);
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k]);
  return photo;
}
