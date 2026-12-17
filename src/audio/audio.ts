// Synthesised sound and music with Web Audio: no audio files. Nothing plays until the first
// key press or click (browsers require a gesture), and nothing plays in tests (no AudioContext).

export type Sfx = "select" | "move" | "strike" | "miss" | "catch" | "herring" | "judge-right" | "judge-wrong" | "bite" | "star" | "fanfare" | "fail" | "blip";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicGain: GainNode | null = null;
let soundOn = true;
let musicOn = true;
let track: "lake" | "boss" | "none" = "none";
let wanted: "lake" | "boss" | "none" = "none";
let nextNote = 0;
let step = 0;
let timer: number | undefined;

export function initAudio(): void {
  if (ctx || typeof AudioContext === "undefined") return;
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  musicGain = ctx.createGain();
  musicGain.gain.value = musicOn ? 0.22 : 0;
  musicGain.connect(master);
  if (wanted !== "none") playMusic(wanted);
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

// An original, sleepy ice-fishing loop in D major pentatonic, and a tense one for the drill.
const LAKE_MELODY = [74, 0, 76, 78, 0, 81, 78, 76, 74, 0, 71, 0, 69, 71, 74, 0, 76, 0, 78, 81, 83, 81, 78, 0, 76, 74, 71, 0, 74, 0, 0, 0];
const LAKE_BASS = [50, 50, 57, 57, 47, 47, 55, 55];
const BOSS_MELODY = [62, 0, 63, 0, 62, 0, 65, 64, 62, 0, 63, 0, 60, 0, 58, 0, 62, 0, 63, 0, 67, 0, 65, 63, 62, 0, 60, 0, 58, 57, 58, 0];
const BOSS_BASS = [38, 38, 38, 41, 38, 38, 36, 34];

const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);

function schedule(): void {
  if (!ctx || !musicGain || track === "none") return;
  const spb = track === "boss" ? 0.14 : 0.2;
  while (nextNote < ctx.currentTime + 0.3) {
    const mel = track === "boss" ? BOSS_MELODY : LAKE_MELODY;
    const bass = track === "boss" ? BOSS_BASS : LAKE_BASS;
    const n = mel[step % mel.length]!;
    if (n) tone(midi(n), nextNote, spb * 1.6, track === "boss" ? "square" : "triangle", 0.25, musicGain);
    if (step % 4 === 0) tone(midi(bass[(step / 4) % bass.length]!), nextNote, spb * 3.5, "triangle", 0.35, musicGain);
    if (track === "boss" && step % 2 === 0) noise(nextNote, 0.04, 0.15, 6000);
    nextNote += spb;
    step++;
  }
}

export function playMusic(which: "lake" | "boss" | "none"): void {
  wanted = which;
  if (!ctx) return;
  if (which === track) return;
  track = which;
  step = 0;
  nextNote = ctx.currentTime + 0.1;
  if (timer !== undefined) clearInterval(timer);
  timer = undefined;
  if (which !== "none") timer = window.setInterval(schedule, 100);
}
