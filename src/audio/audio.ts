// Synthesised sound and music with Web Audio: no audio files. Nothing plays until the first
// key press or click (browsers require a gesture), and nothing plays in tests (no AudioContext).
import { notesFor, type Track, track, trackBars, type Voice } from "./score.ts";

export type Sfx = "select" | "move" | "strike" | "miss" | "catch" | "herring" | "judge-right" | "judge-wrong" | "bite" | "star" | "fanfare" | "fail" | "blip";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicGain: GainNode | null = null;
let soundOn = true;
let musicOn = true;

export function initAudio(): void {
  if (ctx || typeof AudioContext === "undefined") return;
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  musicGain = ctx.createGain();
  musicGain.gain.value = musicOn ? 0.22 : 0;
  musicGain.connect(master);
  if (wanted.length) playMusic(wanted);
}

export function setSound(on: boolean): void {
  soundOn = on;
}

export function setMusic(on: boolean): void {
  musicOn = on;
  if (musicGain && ctx) musicGain.gain.setTargetAtTime(on ? 0.22 : 0, ctx.currentTime, 0.1);
}

function tone(freq: number, start: number, dur: number, type: OscillatorType, vol: number, dest: AudioNode, slideTo?: number): void {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(vol, start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g).connect(dest);
  o.start(start);
  o.stop(start + dur + 0.02);
}

function noise(start: number, dur: number, vol: number, freq: number): void {
  if (!ctx || !master) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(master);
  src.start(start);
}

export function sfx(name: Sfx): void {
  if (!ctx || !master || !soundOn) return;
  const t = ctx.currentTime + 0.01;
  const m = master;
  switch (name) {
    case "select":
    case "blip":
      tone(880, t, 0.06, "square", 0.08, m);
      break;
    case "move":
      tone(520, t, 0.04, "triangle", 0.06, m);
      break;
    case "strike":
      noise(t, 0.18, 0.5, 1800);
      tone(300, t, 0.12, "triangle", 0.12, m, 600);
      break;
    case "miss":
      noise(t, 0.25, 0.4, 900);
      break;
    case "catch":
      [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.07, 0.12, "square", 0.08, m));
      break;
    case "herring":
      tone(330, t, 0.18, "sawtooth", 0.08, m, 220);
      tone(220, t + 0.18, 0.3, "sawtooth", 0.08, m, 140);
      break;
    case "judge-right":
      tone(784, t, 0.08, "square", 0.08, m);
      tone(1175, t + 0.08, 0.16, "square", 0.08, m);
      break;
    case "judge-wrong":
      tone(196, t, 0.25, "square", 0.08, m, 150);
      break;
    case "bite":
      tone(90, t, 0.4, "sawtooth", 0.14, m, 50);
      noise(t, 0.3, 0.6, 400);
      break;
    case "star":
      tone(1319, t, 0.15, "triangle", 0.12, m);
      break;
    case "fanfare":
      [392, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.1, i === 6 ? 0.5 : 0.12, "square", 0.08, m));
      break;
    case "fail":
      [392, 330, 262, 196].forEach((f, i) => tone(f, t + i * 0.15, 0.2, "triangle", 0.1, m));
      break;
  }
}

// ---------- Music: plays src/audio/score.ts, track after track ----------

const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);

function drum(voice: Voice, t: number, dest: AudioNode): void {
  if (!ctx) return;
  if (voice === "kick") {
    tone(110, t, 0.18, "sine", 0.5, dest, 42);
    return;
  }
  const len = voice === "hat" ? 0.04 : 0.12;
  const n = Math.floor(ctx.sampleRate * len);
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = voice === "hat" ? "highpass" : "bandpass";
  f.frequency.value = voice === "hat" ? 7000 : 1800;
  const g = ctx.createGain();
  g.gain.value = voice === "hat" ? 0.12 : 0.22;
  src.connect(f).connect(g).connect(dest);
  src.start(t);
}

const VOICE_VOL: Record<Voice, number> = { lead: 0.2, counter: 0.09, bass: 0.3, pad: 0.05, kick: 0, snare: 0, hat: 0 };

let playlist: string[] = [];
let wanted: string[] = [];
let current: Track | null = null;
let listIndex = 0;
let bar = 0;
let nextBar = 0;
let timer: number | undefined;

function scheduleBars(): void {
  if (!ctx || !musicGain || !current) return;
  while (nextBar < ctx.currentTime + 0.4) {
    const t = current;
    if (bar >= trackBars(t)) {
      // On to the next track in the playlist, after a bar's rest.
      listIndex = (listIndex + 1) % playlist.length;
      current = track(playlist[listIndex]!);
      bar = 0;
      nextBar += t.step * t.stepsPerBar;
      continue;
    }
    for (const n of notesFor(t, bar)) {
      const at = nextBar + (n.step + (n.step % 2 === 1 ? t.swing : 0)) * t.step;
      if (n.voice === "kick" || n.voice === "snare" || n.voice === "hat") {
        drum(n.voice, at, musicGain);
        continue;
      }
      const type: OscillatorType = n.voice === "lead" ? t.lead : n.voice === "counter" ? t.counter : n.voice === "pad" ? "sine" : "triangle";
      const dur = n.len * t.step * (n.voice === "pad" ? 1.1 : 0.95);
      tone(midi(n.midi), at, dur, type, VOICE_VOL[n.voice] * (type === "square" || type === "sawtooth" ? 0.45 : 1), musicGain);
    }
    nextBar += t.step * t.stepsPerBar;
    bar++;
  }
}

/** Plays a playlist of track ids from the start; the same playlist again keeps playing. */
export function playMusic(ids: string[]): void {
  wanted = ids;
  if (!ctx || !musicGain) return;
  if (ids.join() === playlist.join() && current) return;
  playlist = ids;
  if (timer !== undefined) clearInterval(timer);
  timer = undefined;
  current = null;
  if (!ids.length) return;
  listIndex = 0;
  current = track(ids[0]!);
  bar = 0;
  nextBar = ctx.currentTime + 0.15;
  timer = window.setInterval(scheduleBars, 100);
}
