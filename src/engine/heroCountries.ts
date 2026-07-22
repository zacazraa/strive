import data from "../data/kb/destinations.json";
import type { KnowledgeBase } from "../types";
import { COUNTRY_ISO_CODES, flagEmoji } from "../data/countryIsoCodes";

const knowledgeBase = data as KnowledgeBase;

function splitCountries(raw: string): string[] {
  return raw.split(/\s*\/\s*/).map((part) => part.trim()).filter(Boolean);
}

/** Every country represented in the curated collection, most-featured first: naturally weighted toward the Balkans, the Alps and Central Asia, where the
    collection runs deepest. Each carries its flag emoji for the hero marquee. */
export const FEATURED_COUNTRIES: { name: string; flag: string }[] = (() => {
  const counts = new Map<string, number>();
  for (const place of knowledgeBase.places) {
    for (const country of splitCountries(place.country)) {
      counts.set(country, (counts.get(country) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name]) => {
      const isoCode = COUNTRY_ISO_CODES[name];
      return { name, flag: isoCode ? flagEmoji(isoCode) : "" };
    });
})();
