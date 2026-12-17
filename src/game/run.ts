// One trip to a Hole: the Casts in order, baits, score and the Catch log entries earned.
// The UI calls these on strike, All clear, timeout and judge; it never decides right or wrong.
import { ALL_CLEAR_TEXT, ASK_PROMPT, answers, herringHint, judgeQuestion, type JudgeQuestion } from "./ask.ts";
import { type Catalog, readLine, speciesOf } from "./lines.ts";
import type { Cast, Hole, LineKind } from "./types.ts";

export const BAITS = 3;

const NEUTRAL: Record<LineKind, string> = {
  kex: "That's the key exchange line. Now judge it.",
  summary: "That's curl's summary line: version / cipher / group / certificate key type. Now judge it.",
  sig: "That's the signature line. Now judge it.",
  kem: "That's the KEM line. Now judge it.",
  pin: "That's the snag. Now fix it.",
  cipher: "That's the cipher line. Now judge it.",
  hash: "That's a hash line. Now judge it.",
  noise: "Got it. Now judge it.",
};

export type Phase = "fishing" | "judge" | "feedback" | "done" | "failed";

export interface Feedback {
  tone: "good" | "bad";
  title: string;
  /** The caught line, if any. */
  line?: string;
  text: string[];
  /** Species ids first logged by this catch. */
  logged: string[];
}

export interface Run {
  hole: Hole;
  cast: number;
  baits: number;
  score: number;
  combo: number;
  mistakes: number;
  phase: Phase;
  /** Lines of this Cast already caught wrongly: they're out of the water. */
  landed: number[];
  judge?: JudgeQuestion;
  feedback?: Feedback;
  /** Where to go when the feedback is dismissed. */
  after?: "judge" | "next" | "fishing";
  /** Species ids caught on this trip. */
  logged: string[];
  /** Species logged by a catch whose question is still open: shown after it, so they don't give the answer away. */
  pendingLogged: string[];
  /** Points from the last action, for the HUD. */
  gained: number;
}

export function newRun(hole: Hole): Run {
  return { hole, cast: 0, baits: BAITS, score: 0, combo: 0, mistakes: 0, phase: "fishing", landed: [], logged: [], pendingLogged: [], gained: 0 };
}

export function currentCast(run: Run): Cast {
  return run.hole.casts[run.cast]!;
}

export function prompt(run: Run): string {
  const cast = currentCast(run);
  return cast.prompt ?? ASK_PROMPT[cast.ask];
}

function speedBonus(seconds: number): number {
  return Math.round(50 * Math.max(0, 1 - seconds / 20));
}

function multiplier(combo: number): number {
  return 1 + 0.25 * Math.min(combo, 4);
}

/** A finished Cast logs every species it showed: the player has read them all. */
function logSpecies(catalog: Catalog, run: Run): string[] {
  const fresh: string[] = [];
  for (const line of currentCast(run).lines) {
    for (const alg of readLine(catalog, line).algorithms) {
      const sp = speciesOf(catalog, alg);
      if (sp && !run.logged.includes(sp.id)) {
        run.logged.push(sp.id);
        fresh.push(sp.id);
      }
    }
  }
  return fresh;
}

function mistake(run: Run, fb: Feedback): Feedback {
  run.baits -= 1;
  run.mistakes += 1;
  run.combo = 0;
  run.gained = 0;
  run.feedback = fb;
  run.phase = "feedback";
  run.after = run.baits <= 0 ? undefined : "fishing";
  if (run.baits <= 0) fb.text.push("Out of bait. Back to the shore, and try this hole again.");
  return fb;
}

function success(catalog: Catalog, run: Run, line: string | undefined, seconds: number, fb: Feedback): Feedback {
  run.gained = Math.round((100 + speedBonus(seconds)) * multiplier(run.combo));
  run.score += run.gained;
  run.combo += 1;
  fb.logged = logSpecies(catalog, run);
  run.feedback = fb;
  run.phase = "feedback";
  const cast = currentCast(run);
  if (cast.judge && line) {
    run.judge = judgeQuestion(catalog, cast.judge, line);
    run.after = "judge";
    run.pendingLogged = fb.logged;
    fb.logged = [];
  } else {
    run.after = "next";
  }
  if (cast.aside && !cast.judge) fb.text.push(cast.aside);
  return fb;
}

/** The player hooked line `index` after `seconds` on this Cast. */
export function strike(catalog: Catalog, run: Run, index: number, seconds: number): Feedback {
  if (run.phase !== "fishing") throw new Error(`strike in phase ${run.phase}`);
  const cast = currentCast(run);
  const line = cast.lines[index]!;
  const info = readLine(catalog, line);
  if (answers(catalog, cast).includes(index)) {
    // With a question to come, say what the line is but not the verdict.
    const text = cast.judge ? [NEUTRAL[info.kind]] : [info.note];
    return success(catalog, run, line, seconds, { tone: "good", title: "Got it!", line, text, logged: [] });
  }
  run.landed.push(index);
  const hint = herringHint(cast.ask, info);
  return mistake(run, { tone: "bad", title: "Red herring!", line, text: [info.note, ...(hint ? [hint] : [])], logged: [] });
}

/** The player pressed All clear: nothing on this Cast for Pcap. */
export function allClear(catalog: Catalog, run: Run, seconds: number): Feedback {
  if (run.phase !== "fishing" || !run.hole.allClear) throw new Error("All clear isn't allowed here");
  const cast = currentCast(run);
  const right = answers(catalog, cast);
  if (right.length === 0) {
    const text = [ALL_CLEAR_TEXT[cast.ask] ?? "Nothing to catch here."];
    if (cast.aside) text.push(cast.aside);
    return success(catalog, run, undefined, seconds, { tone: "good", title: "All clear!", text, logged: [] });
  }
  const line = cast.lines[right[0]!]!;
  return mistake(run, {
    tone: "bad",
    title: "Not clear!",
    line,
    text: [cast.ask === "harvestable" ? "Pcap is recording this one." : "There's one you missed.", readLine(catalog, line).note],
    logged: [],
  });
}

/** The school swam off before the player caught anything. */
export function timeout(run: Run): Feedback {
  if (run.phase !== "fishing") throw new Error(`timeout in phase ${run.phase}`);
  return mistake(run, { tone: "bad", title: "They swam off!", text: ["Too slow: the school scattered. Same output, another try."], logged: [] });
}

export function answerJudge(run: Run, option: number): Feedback {
  if (run.phase !== "judge" || !run.judge) throw new Error(`judge in phase ${run.phase}`);
  const q = run.judge;
  const right = option === q.answer;
  const text = right ? [q.why[option]!] : [q.why[option]!, `Answer: ${q.options[q.answer]}. ${q.why[q.answer]!}`];
  const cast = currentCast(run);
  if (cast.aside) text.push(cast.aside);
  run.judge = undefined;
  const logged = run.pendingLogged;
  run.pendingLogged = [];
  if (right) {
    run.gained = 50;
    run.score += 50;
    run.feedback = { tone: "good", title: "Right!", text: dedupe(text), logged };
    run.phase = "feedback";
    run.after = "next";
    return run.feedback;
  }
  const fb = mistake(run, { tone: "bad", title: "Not quite.", text: dedupe(text), logged });
  if (run.baits > 0) run.after = "next";
  return fb;
}

function dedupe(text: string[]): string[] {
  return text.filter((t, i) => t && text.indexOf(t) === i);
}

/** Dismiss the feedback card; returns the phase it leads to. */
export function proceed(run: Run): Phase {
  proceedInner(run);
  return run.phase;
}

function proceedInner(run: Run): void {
  if (run.phase !== "feedback") throw new Error(`proceed in phase ${run.phase}`);
  run.feedback = undefined;
  if (run.baits <= 0) {
    run.phase = "failed";
    return;
  }
  if (run.after === "judge") {
    run.phase = "judge";
  } else if (run.after === "next") {
    run.cast += 1;
    run.landed = [];
    run.phase = run.cast >= run.hole.casts.length ? "done" : "fishing";
  } else {
    run.phase = "fishing";
  }
  run.after = undefined;
}

/** 3 for a clean trip, 2 after one mistake, 1 after two, 0 for running out of bait. */
export function stars(run: Run): number {
  if (run.phase !== "done") return 0;
  return Math.max(1, 3 - run.mistakes);
}
