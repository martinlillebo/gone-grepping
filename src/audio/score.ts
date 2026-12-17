// The music as data: original tracks and the arrangement that keeps them from repeating.
// Pure (no Web Audio), so tests can check it: audio.ts turns each bar's notes into sound.
//
// A track is a scale, a chord progression and a set of motifs in scale degrees. Each 8-bar
// phrase plays one Part (intro, theme, counter, variation, break, high); after all the Parts
// the key moves, and after a few rounds the playlist moves on to another track.

export type Voice = "lead" | "counter" | "bass" | "pad" | "kick" | "snare" | "hat";

export interface NoteEvent {
  voice: Voice;
  /** Step within the bar. */
  step: number;
  /** MIDI note; 0 for drums. */
  midi: number;
  /** Length in steps. */
  len: number;
}

export type Part = "intro" | "theme" | "counter" | "variation" | "break" | "high";

type Motif = (number | null)[];

export interface Track {
  id: string;
  title: string;
  /** Seconds per step. */
  step: number;
  stepsPerBar: number;
  /** Semitones of the scale from its root. */
  scale: number[];
  /** MIDI note of degree 0 for the lead. */
  root: number;
  /** Chord root degree per bar of an 8-bar phrase. */
  progression: number[];
  motifs: Motif[];
  /** Which motif each bar of the theme plays. */
  theme: number[];
  parts: Part[];
  bass: "root" | "oompah" | "pulse" | "walk";
  drums: { kick: number[]; snare: number[]; hat: number[] } | null;
  lead: OscillatorType;
  counter: OscillatorType;
  /** Delay odd steps by this fraction of a step. */
  swing: number;
  /** Semitone shifts applied round after round. */
  keys: number[];
}

const EIGHT: Motif[] = [
  [0, null, 1, 2, null, 4, 2, 1],
  [2, null, 4, 5, 4, 2, null, null],
  [4, 3, 2, null, 1, 2, 0, null],
  [0, 0, null, 2, 4, null, 5, null],
  [5, null, 4, null, 2, 1, 2, null],
  [1, 2, 4, null, 2, null, 1, 0],
  [0, null, null, null, 2, null, 1, null],
  [4, 5, 7, 5, 4, null, 2, null],
];

export const TRACKS: Track[] = [
  {
    id: "lattice",
    title: "Lattice Lake",
    step: 0.2,
    stepsPerBar: 8,
    scale: [0, 2, 4, 7, 9],
    root: 62,
    progression: [0, 3, 1, 4, 0, 3, 2, 4],
    motifs: EIGHT,
    theme: [0, 1, 2, 6, 3, 4, 5, 6],
    parts: ["intro", "theme", "counter", "variation", "break", "high"],
    bass: "root",
    drums: { kick: [0], snare: [], hat: [2, 6] },
    lead: "triangle",
    counter: "sine",
    swing: 0,
    keys: [0, 5, -2, 3],
  },
  {
    id: "aurora",
    title: "Aurora over Port 22",
    step: 0.26,
    stepsPerBar: 8,
    scale: [0, 2, 3, 5, 7, 9, 10],
    root: 69,
    progression: [0, 0, 3, 3, 5, 5, 4, 4],
    motifs: [
      [0, null, null, 2, null, null, 4, null],
      [4, null, 3, null, 2, null, null, null],
      [2, null, 4, null, 6, null, 4, null],
      [7, null, null, null, 6, null, 4, null],
      [0, null, 2, null, null, null, -1, null],
      [4, null, null, 2, null, 1, 0, null],
    ],
    theme: [0, 1, 2, 3, 0, 4, 5, 1],
    parts: ["intro", "theme", "counter", "variation", "high", "break"],
    bass: "root",
    drums: { kick: [0], snare: [], hat: [4] },
    lead: "sine",
    counter: "triangle",
    swing: 0,
    keys: [0, -3, 2, -5],
  },
  {
    id: "shanty",
    title: "Shanty for a Bad Handshake",
    step: 0.17,
    stepsPerBar: 6,
    scale: [0, 2, 4, 5, 7, 9, 10],
    root: 67,
    progression: [0, 0, 3, 3, 0, 0, 4, 4],
    motifs: [
      [0, null, 2, 4, null, 2],
      [5, 4, 2, null, 1, null],
      [0, 2, 4, 7, null, 4],
      [4, null, 2, 1, 0, null],
      [2, 2, null, 4, 5, null],
      [7, null, 5, 4, null, 2],
    ],
    theme: [0, 1, 2, 3, 4, 5, 2, 3],
    parts: ["theme", "counter", "variation", "break", "high", "variation"],
    bass: "oompah",
    drums: { kick: [0], snare: [3], hat: [1, 2, 4, 5] },
    lead: "square",
    counter: "triangle",
    swing: 0,
    keys: [0, 2, -3, 5],
  },
  {
    id: "thin-ice",
    title: "Thin Ice (RSA Blues)",
    step: 0.22,
    stepsPerBar: 8,
    scale: [0, 3, 5, 7, 10],
    root: 64,
    progression: [0, 0, 2, 2, 3, 3, 1, 4],
    motifs: [
      [0, null, 1, null, 2, 1, 0, null],
      [3, null, 2, 1, null, 0, null, null],
      [4, null, 3, null, 2, null, 3, 4],
      [0, 0, null, 1, null, 2, null, null],
      [5, null, 4, 3, null, 2, 1, null],
      [2, null, null, 1, 0, null, -1, null],
    ],
    theme: [0, 1, 2, 3, 0, 4, 5, 3],
    parts: ["intro", "theme", "variation", "counter", "break", "high"],
    bass: "walk",
    drums: { kick: [0, 5], snare: [4], hat: [2, 6] },
    lead: "triangle",
    counter: "sine",
    swing: 0.33,
    keys: [0, 5, 2, -2],
  },
  {
    id: "q-day",
    title: "Q-Day",
    step: 0.13,
    stepsPerBar: 8,
    scale: [0, 1, 3, 5, 7, 8, 10],
    root: 62,
    progression: [0, 0, 1, 1, 0, 0, 5, 6],
    motifs: [
      [0, null, 1, null, 0, null, 3, 2],
      [0, null, 1, null, 0, null, 5, 4],
      [4, 3, 1, 0, null, 1, null, null],
      [7, null, 6, 4, null, 3, 1, null],
      [0, 0, 1, 0, 3, null, 1, null],
      [5, null, 4, null, 3, null, 1, 0],
    ],
    theme: [0, 1, 0, 2, 0, 1, 3, 2],
    parts: ["theme", "counter", "variation", "break", "high", "variation"],
    bass: "pulse",
    drums: { kick: [0, 4], snare: [2, 6], hat: [0, 1, 2, 3, 4, 5, 6, 7] },
    lead: "square",
    counter: "sawtooth",
    swing: 0,
    keys: [0, 1, 3, -2],
  },
];

export function track(id: string): Track {
  return TRACKS.find((t) => t.id === id) ?? TRACKS[0]!;
}

/** Bars a track plays before the playlist moves on: two rounds of its Parts. */
export function trackBars(t: Track): number {
  return t.parts.length * 8 * 2;
}

/** A scale degree (may be negative or past the octave) to semitones. */
export function degree(t: Track, d: number): number {
  const n = t.scale.length;
  const oct = Math.floor(d / n);
  return t.scale[((d % n) + n) % n]! + 12 * oct;
}

/** Deterministic noise in [0, 1) for a bar and a salt. */
function rand(bar: number, salt: number): number {
  let x = (bar * 374761393 + salt * 668265263) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

export function partOf(t: Track, bar: number): Part {
  return t.parts[Math.floor(bar / 8) % t.parts.length]!;
}

/** The key shift for this bar: it moves after every round of Parts. */
export function keyOf(t: Track, bar: number): number {
  const round = Math.floor(bar / (8 * t.parts.length));
  return t.keys[round % t.keys.length]!;
}

/** Every note of bar `bar` of a track. */
export function notesFor(t: Track, bar: number): NoteEvent[] {
  const out: NoteEvent[] = [];
  const inPhrase = bar % 8;
  const part = partOf(t, bar);
  const key = keyOf(t, bar);
  const chord = t.progression[inPhrase]!;
  const spb = t.stepsPerBar;
  const at = (d: number, octave = 0) => t.root + key + degree(t, chord + d) + 12 * octave;
  const n = t.scale.length;
  const triad = n >= 7 ? [0, 2, 4] : [0, 2, 3];

  // Lead.
  let motif: Motif | null = null;
  if (part === "theme" || part === "high") motif = t.motifs[t.theme[inPhrase]! % t.motifs.length]!;
  // With the counter-line in, the lead answers: the theme's second half first.
  else if (part === "counter") motif = t.motifs[t.theme[(inPhrase + 4) % 8]! % t.motifs.length]!;
  else if (part === "variation") {
    const base = t.motifs[Math.floor(rand(bar, 1) * t.motifs.length)]!;
    // Ornament: shift some notes a degree up or down, drop or add the odd one.
    motif = base.map((d, i) => {
      const r = rand(bar, 10 + i);
      if (d === null) return r < 0.2 ? (base[i - 1] ?? 0) : null;
      if (r < 0.15) return null;
      if (r < 0.35) return d + 1;
      if (r < 0.5) return d - 1;
      return d;
    });
  } else if (part === "break" && inPhrase % 2 === 1) motif = t.motifs[t.theme[inPhrase]! % t.motifs.length]!.map((d, i) => (i < spb / 2 ? d : null));
  if (motif) {
    const oct = part === "high" ? 1 : 0;
    motif.forEach((d, i) => {
      if (d === null) return;
      let len = 1;
      while (i + len < spb && motif![i + len] === null && len < 3) len++;
      out.push({ voice: "lead", step: i, midi: at(d, oct), len });
    });
    // Phrase ending: hold the root on the last bar.
  }
  if (inPhrase === 7 && part !== "break") out.push({ voice: "lead", step: spb - 2, midi: at(0, part === "high" ? 1 : 0), len: 2 });

  // Counter-line: arpeggios below the lead.
  if (part === "counter" || part === "high" || (part === "intro" && inPhrase >= 4)) {
    for (let i = 0; i < spb; i += part === "intro" ? 2 : 1) {
      const d = triad[i % triad.length]! + (i >= spb / 2 ? n : 0);
      out.push({ voice: "counter", step: i, midi: at(d, -1), len: 1 });
    }
  }

  // Pad: a soft chord each bar, except in the break.
  if (part !== "break") for (const d of triad) out.push({ voice: "pad", step: 0, midi: at(d, -1), len: spb });

  // Bass.
  const b = (d: number) => at(d, -2);
  switch (t.bass) {
    case "root":
      out.push({ voice: "bass", step: 0, midi: b(0), len: spb / 2 });
      if (part !== "intro") out.push({ voice: "bass", step: spb / 2, midi: b(triad[2]!), len: spb / 2 });
      break;
    case "oompah":
      for (let i = 0; i < spb; i += 3) out.push({ voice: "bass", step: i, midi: b(i === 0 ? 0 : triad[2]!), len: 2 });
      break;
    case "pulse":
      for (let i = 0; i < spb; i++) out.push({ voice: "bass", step: i, midi: b(i % 4 === 3 ? n : 0), len: 1 });
      break;
    case "walk":
      for (let i = 0; i < spb; i += 2) out.push({ voice: "bass", step: i, midi: b([0, 1, 2, 1][(i / 2) % 4]!), len: 2 });
      break;
  }

  // Drums: none in the intro, full in the break and the high part, light otherwise.
  if (t.drums && part !== "intro") {
    for (const s of t.drums.kick) out.push({ voice: "kick", step: s, midi: 0, len: 1 });
    if (part !== "theme") for (const s of t.drums.snare) out.push({ voice: "snare", step: s, midi: 0, len: 1 });
    if (part === "break" || part === "high" || part === "counter") for (const s of t.drums.hat) out.push({ voice: "hat", step: s, midi: 0, len: 1 });
    // A fill into the next phrase.
    if (inPhrase === 7) for (let s = spb / 2; s < spb; s++) out.push({ voice: "snare", step: s, midi: 0, len: 1 });
  }
  return out;
}

/** Which tracks play where: the title and map have their own, each Hole starts somewhere else. */
export function playlistFor(place: "title" | "boss" | number): string[] {
  if (place === "title") return ["lattice", "aurora"];
  if (place === "boss") return ["q-day"];
  const calm = ["shanty", "thin-ice", "aurora", "lattice"];
  const start = place % calm.length;
  return [...calm.slice(start), ...calm.slice(0, start)];
}
