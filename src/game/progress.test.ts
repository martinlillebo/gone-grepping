import { describe, expect, it } from "vitest";
import { HOLES } from "../content/holes.ts";
import { emptyProgress, parseProgress, record, unlocked } from "./progress.ts";

describe("progress", () => {
  it("opens the first Hole, and each next one once the previous is finished", () => {
    let p = emptyProgress();
    expect(unlocked(p, HOLES, 0)).toBe(true);
    expect(unlocked(p, HOLES, 1)).toBe(false);
    p = record(p, HOLES[0]!, 2, 500, ["curve25519"]);
    expect(unlocked(p, HOLES, 1)).toBe(true);
    expect(unlocked(p, HOLES, 2)).toBe(false);
  });

  it("keeps the best stars and score, and merges the Catch log", () => {
    let p = record(emptyProgress(), HOLES[0]!, 3, 900, ["a"]);
    p = record(p, HOLES[0]!, 1, 300, ["a", "b"]);
    expect(p.stars[HOLES[0]!.id]).toBe(3);
    expect(p.best[HOLES[0]!.id]).toBe(900);
    expect(p.log).toEqual(["a", "b"]);
  });

  it("survives a broken save", () => {
    expect(parseProgress("{nope")).toEqual(emptyProgress());
    expect(parseProgress(JSON.stringify({ stars: { x: 2 }, log: ["y", 3], settings: { music: false } }))).toMatchObject({
      stars: { x: 2 },
      log: ["y"],
      settings: { sound: true, music: false, calm: false },
    });
  });
});
