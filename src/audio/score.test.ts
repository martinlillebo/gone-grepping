import { describe, expect, it } from "vitest";
import { notesFor, partOf, playlistFor, TRACKS, trackBars } from "./score.ts";

describe("the score", () => {
  it("has several tracks with distinct ids, and every playlist names real ones", () => {
    expect(TRACKS.length).toBeGreaterThanOrEqual(5);
    expect(new Set(TRACKS.map((t) => t.id)).size).toBe(TRACKS.length);
    const ids = new Set(TRACKS.map((t) => t.id));
    for (const place of ["title", "boss", 0, 1, 2, 3, 4, 5, 6, 7] as const) for (const id of playlistFor(place)) expect(ids.has(id), id).toBe(true);
  });

  it("starts neighbouring Holes on different tracks", () => {
    for (let i = 0; i < 7; i++) expect(playlistFor(i)[0]).not.toBe(playlistFor(i + 1)[0]);
    expect(playlistFor(0)[0]).not.toBe(playlistFor("title")[0]);
  });

  for (const t of TRACKS) {
    describe(t.title, () => {
      it("keeps every note inside its bar and in a sane range", () => {
        for (let bar = 0; bar < trackBars(t); bar++) {
          for (const n of notesFor(t, bar)) {
            expect(n.step).toBeGreaterThanOrEqual(0);
            expect(n.step).toBeLessThan(t.stepsPerBar);
            expect(n.len).toBeGreaterThan(0);
            if (n.midi) {
              expect(n.midi).toBeGreaterThanOrEqual(24);
              expect(n.midi).toBeLessThanOrEqual(100);
            }
          }
        }
      });

      it("doesn't just repeat: the lead varies across a play-through", () => {
        const phrases = new Set<string>();
        for (let p = 0; p < trackBars(t) / 8; p++) {
          const lead: string[] = [];
          for (let b = p * 8; b < p * 8 + 8; b++)
            lead.push(
              notesFor(t, b)
                .filter((n) => n.voice === "lead")
                .map((n) => `${n.step}:${n.midi}`)
                .join(","),
            );
          phrases.add(lead.join("|"));
        }
        // Each 8-bar phrase of the run should sound different from every other.
        expect(phrases.size).toBe(trackBars(t) / 8);
      });

      it("changes texture between Parts: drums and counter-line come and go", () => {
        const voices = (bar: number) => new Set(notesFor(t, bar).map((n) => n.voice));
        const parts = new Set(Array.from({ length: t.parts.length }, (_, p) => partOf(t, p * 8)));
        expect(parts.size).toBeGreaterThanOrEqual(4);
        const textures = new Set(Array.from({ length: t.parts.length }, (_, p) => [...voices(p * 8 + 2)].sort().join()));
        expect(textures.size).toBeGreaterThanOrEqual(3);
      });

      it("plays for at least a minute and a half before the playlist moves on", () => {
        expect(trackBars(t) * t.stepsPerBar * t.step).toBeGreaterThan(90);
      });
    });
  }
});
