/**
 * A consistent planning estimate used everywhere in STRIVE. It combines
 * great-circle flying time with a modest airport/connection allowance. It is
 * deliberately presented as an estimate, never as a promise of a direct flight.
 */
export function estimateTravelHours(distanceKm: number): number {
  return Math.max(0.5, Math.round((distanceKm / 800 + 1.5) * 2) / 2);
}

export function formatTravelHours(hours: number | null | undefined): string {
  if (hours == null) return "Estimate unavailable";
  return `~${Number.isInteger(hours) ? hours.toFixed(0) : hours.toFixed(1)} hrs`;
}
