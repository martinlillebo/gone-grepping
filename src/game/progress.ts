// What the player has done so far: stars and best scores per Hole, and the Catch log.
import type { Hole } from "./types.ts";

export interface Progress {
  stars: Record<string, number>;
  best: Record<string, number>;
  log: string[];
  settings: { sound: boolean; music: boolean; calm: boolean };
}

export function emptyProgress(): Progress {
  return { stars: {}, best: {}, log: [], settings: { sound: true, music: true, calm: false } };
}

/** A Hole opens once the one before it has been finished. */
export function unlocked(progress: Progress, holes: readonly Hole[], index: number): boolean {
  if (index === 0) return true;
  const prev = holes[index - 1];
  return !!prev && (progress.stars[prev.id] ?? 0) > 0;
}

export function record(progress: Progress, hole: Hole, stars: number, score: number, logged: string[]): Progress {
  const next: Progress = { stars: { ...progress.stars }, best: { ...progress.best }, log: [...progress.log], settings: { ...progress.settings } };
  next.stars[hole.id] = Math.max(next.stars[hole.id] ?? 0, stars);
  if (stars > 0) next.best[hole.id] = Math.max(next.best[hole.id] ?? 0, score);
  for (const id of logged) if (!next.log.includes(id)) next.log.push(id);
  return next;
}

/** Reads saved progress, tolerating anything missing or malformed. */
export function parseProgress(raw: string | null): Progress {
  const p = emptyProgress();
  if (!raw) return p;
  try {
    const v = JSON.parse(raw) as Partial<Progress>;
    if (v.stars && typeof v.stars === "object") for (const [k, n] of Object.entries(v.stars)) if (typeof n === "number") p.stars[k] = n;
    if (v.best && typeof v.best === "object") for (const [k, n] of Object.entries(v.best)) if (typeof n === "number") p.best[k] = n;
    if (Array.isArray(v.log)) p.log = v.log.filter((x): x is string => typeof x === "string");
    if (v.settings) {
      p.settings.sound = v.settings.sound !== false;
      p.settings.music = v.settings.music !== false;
      p.settings.calm = v.settings.calm === true;
    }
  } catch {
    // A broken save starts fresh.
  }
  return p;
}
