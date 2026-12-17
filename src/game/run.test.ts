import { describe, expect, it } from "vitest";
import { HOLES } from "../content/holes.ts";
import { SPECIES } from "../content/species.ts";
import { answers } from "./ask.ts";
import { allClear, answerJudge, newRun, proceed, type Run, stars, strike, timeout } from "./run.ts";

/** Plays a Hole with every answer right, the way a player who has learned it would. */
function playPerfect(holeIndex: number): Run {
  const run = newRun(HOLES[holeIndex]!);
  while (run.phase === "fishing") {
    const cast = run.hole.casts[run.cast]!;
    const right = answers(SPECIES, cast);
    if (right.length) strike(SPECIES, run, right[0]!, 3);
    else allClear(SPECIES, run, 3);
    if (proceed(run) === "judge") {
      answerJudge(run, run.judge!.answer);
      proceed(run);
    }
  }
  return run;
}

describe("a run", () => {
  HOLES.forEach((h, i) => {
    it(`${h.title}: perfect play earns three stars`, () => {
      const run = playPerfect(i);
      expect(run.phase).toBe("done");
      expect(stars(run)).toBe(3);
      expect(run.score).toBeGreaterThan(0);
    });
  });

  it("perfect play through the whole lake fills the Catch log", () => {
    const logged = new Set(HOLES.flatMap((_, i) => playPerfect(i).logged));
    const missing = SPECIES.filter((s) => !logged.has(s.id)).map((s) => s.id);
    expect(missing).toEqual([]);
  });

  it("casts with nothing to catch never ask a question", () => {
    for (const h of HOLES) for (const c of h.casts) if (answers(SPECIES, c).length === 0) expect(c.judge, h.id).toBeUndefined();
  });

  it("a red herring costs bait and keeps the cast going", () => {
    const run = newRun(HOLES[0]!);
    const right = answers(SPECIES, run.hole.casts[0]!)[0]!;
    const wrong = right === 0 ? 1 : 0;
    const fb = strike(SPECIES, run, wrong, 1);
    expect(fb.tone).toBe("bad");
    expect(fb.title).toBe("Red herring!");
    expect(run.baits).toBe(2);
    proceed(run);
    expect(run.phase).toBe("fishing");
    expect(run.cast).toBe(0);
    expect(run.landed).toEqual([wrong]);
  });

  it("three mistakes and the trip is over", () => {
    const run = newRun(HOLES[0]!);
    for (let i = 0; i < 3; i++) {
      timeout(run);
      proceed(run);
    }
    expect(run.phase).toBe("failed");
    expect(stars(run)).toBe(0);
  });

  it("one mistake costs one star", () => {
    const run = newRun(HOLES[0]!);
    timeout(run);
    proceed(run);
    while (run.phase === "fishing") {
      strike(SPECIES, run, answers(SPECIES, run.hole.casts[run.cast]!)[0]!, 2);
      proceed(run);
    }
    expect(stars(run)).toBe(2);
  });

  it("a wrong judgement costs bait but moves on", () => {
    const run = newRun(HOLES[1]!);
    strike(SPECIES, run, answers(SPECIES, run.hole.casts[0]!)[0]!, 2);
    proceed(run);
    expect(run.phase).toBe("judge");
    const fb = answerJudge(run, 1 - run.judge!.answer);
    expect(fb.tone).toBe("bad");
    expect(run.baits).toBe(2);
    proceed(run);
    expect(run.cast).toBe(1);
  });

  it("All clear is wrong when Pcap has something to harvest", () => {
    const hole = HOLES.find((h) => h.id === "trawl-now")!;
    const run = newRun(hole);
    expect(answers(SPECIES, hole.casts[0]!).length).toBe(1);
    expect(allClear(SPECIES, run, 1).tone).toBe("bad");
  });

  it("logs the species on a right catch", () => {
    const run = newRun(HOLES[0]!);
    const fb = strike(SPECIES, run, answers(SPECIES, run.hole.casts[0]!)[0]!, 1);
    expect(fb.logged).toContain("mlkem768x25519");
  });

  it("keeps the Catch log news until a question is answered, so it can't give the answer away", () => {
    const run = newRun(HOLES[1]!);
    const fb = strike(SPECIES, run, answers(SPECIES, run.hole.casts[0]!)[0]!, 1);
    expect(fb.logged).toEqual([]);
    proceed(run);
    expect(answerJudge(run, run.judge!.answer).logged.length).toBeGreaterThan(0);
  });

  it("faster catches and streaks score more", () => {
    const a = newRun(HOLES[0]!);
    strike(SPECIES, a, answers(SPECIES, a.hole.casts[0]!)[0]!, 1);
    const b = newRun(HOLES[0]!);
    strike(SPECIES, b, answers(SPECIES, b.hole.casts[0]!)[0]!, 30);
    expect(a.score).toBeGreaterThan(b.score);
  });
});
