// The shapes of the game: Holes, Casts, Species and what a Line turns out to be.
// Pure TypeScript, no DOM (tsconfig.pure.json checks it).

/** What one line of output is about. `summary` names several at once (curl's `SSL connection using`). */
export type LineKind = "kex" | "sig" | "cipher" | "hash" | "kem" | "pin" | "summary" | "noise";

/** How a quantum computer running Shor's algorithm sees an algorithm. */
export type Status = "hybrid" | "pq" | "classical" | "symmetric";

/** What a Species is for. */
export type Family = "kex" | "sig" | "kem" | "cipher" | "hash";

/** One algorithm, as it appears in the Catch log. Several spellings (`tokens`) can name it. */
export interface Species {
  id: string;
  name: string;
  family: Family;
  status: Status;
  /** The name before NIST standardised it, for the "formerly" question. */
  aka?: Formerly;
  /** Spellings in real output, matched case-insensitively against a whole algorithm name. */
  tokens: string[];
  /** One short line: what it is. Shown when its line is caught. */
  short: string;
  /** The Catch log entry: 1–3 sentences, facts only. */
  fact: string;
  source: { label: string; url: string };
  /** Where a learner meets it, e.g. "ssh -v", "openssl s_client". */
  seen: string;
}

export type Formerly = "CRYSTALS-Kyber" | "CRYSTALS-Dilithium" | "SPHINCS+";

/** What Grep-pa wants caught. Each Cast's answer is derived from the lines, never written by hand. */
export type Ask = "kex" | "sig" | "cipher" | "harvestable" | "classical-pin" | "pq-sig" | "pq-kem";

/** The question after a catch. */
export type Judge =
  | { type: "quantum" }
  | { type: "field" }
  | { type: "formerly" }
  | { type: "custom"; prompt: string; options: { text: string; why: string }[]; answer: number };

/** One command and its output: each line swims off as a fish. */
export interface Cast {
  command: string;
  lines: string[];
  ask: Ask;
  /** Grep-pa's request, if the default for the Ask doesn't fit. */
  prompt?: string;
  judge?: Judge;
  /** Note for this cast, shown after the right catch (overrides nothing; adds context). */
  aside?: string;
}

export type Speaker = "Grep-pa" | "Tux" | "Pcap";

export interface Say {
  who: Speaker;
  text: string;
}

/** One level: a hole in the ice. */
export interface Hole {
  id: string;
  number: number;
  title: string;
  /** The one idea this Hole teaches, shown on the lake map. */
  lesson: string;
  intro: Say[];
  outro: Say[];
  casts: Cast[];
  /** "All clear" is allowed: a Cast may have nothing to catch. */
  allClear?: boolean;
  /** Seconds per Cast before the school swims off; none means no timer. */
  timer?: number;
  /** Pcap swims through the lanes and bites the line. */
  shark?: boolean;
  /** Fish speed multiplier. */
  speed: number;
  /** The Field note: the real one-liner that does what the player just did by hand. */
  fieldNote: { title: string; command: string; text: string };
}

/** What a line turned out to be, read by the rules in lines.ts. */
export interface LineInfo {
  kind: LineKind;
  /** The algorithm names the line mentions, in order. */
  algorithms: string[];
  /** For a summary line: the key exchange group. */
  kex?: string;
  /** Grep-pa's one-sentence explanation of the line. */
  note: string;
}
