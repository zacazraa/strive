import { useSyncExternalStore } from "react";

/** A place the visitor wants to keep, with the address it was saved from so the
    shortlist can reopen it with the same airport and travel range. */
export interface SavedPlace {
  id: string;
  path: string;
  savedAt: number;
}

const STORAGE_KEY = "strive.saved";
const EMPTY: SavedPlace[] = [];
const listeners = new Set<() => void>();
let snapshot: SavedPlace[] | null = null;

function isSavedPlace(value: unknown): value is SavedPlace {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return typeof item.id === "string" && typeof item.path === "string" && item.path.startsWith("/") && typeof item.savedAt === "number";
}

/** Reads whatever is stored and keeps only well-formed entries, newest first. */
export function parseSaved(raw: string | null): SavedPlace[] {
  if (!raw) return EMPTY;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return EMPTY;
    const seen = new Set<string>();
    return parsed
      .filter(isSavedPlace)
      .sort((a, b) => b.savedAt - a.savedAt)
      .filter((item) => (seen.has(item.id) ? false : (seen.add(item.id), true)));
  } catch {
    return EMPTY;
  }
}

/** Adds the place, or removes it when it is already saved. */
export function toggleInList(list: SavedPlace[], id: string, path: string, now: number): SavedPlace[] {
  return list.some((item) => item.id === id)
    ? list.filter((item) => item.id !== id)
    : [{ id, path, savedAt: now }, ...list];
}

function read(): SavedPlace[] {
  if (snapshot) return snapshot;
  try {
    snapshot = parseSaved(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    snapshot = EMPTY;
  }
  return snapshot;
}

function write(next: SavedPlace[]): void {
  snapshot = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Private browsing can refuse storage; the list still works for this visit.
  }
  listeners.forEach((listener) => listener());
}

export function toggleSaved(id: string, path: string): void {
  write(toggleInList(read(), id, path, Date.now()));
}

export function removeSaved(id: string): void {
  write(read().filter((item) => item.id !== id));
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  // Keeps two open tabs in step.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return;
    snapshot = null;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useSaved(): SavedPlace[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}
