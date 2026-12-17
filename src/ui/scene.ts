// The lake, side on: sky and aurora, the ice with Tux and Grep-pa, and the water where every line
// of output swims as a fish towing its banner. Drawing and motion only; the rules live in src/game.
import { drawSprite, fishCanvas, SHARK, TUX, WALRUS } from "./sprites.ts";
import { H, W } from "./stage.ts";

export const HOOK_X = 500;
export const ICE_TOP = 150;
const ICE_BOTTOM = 180;
const WATER_TOP = ICE_BOTTOM;
const LANES_TOP = 196;
const LANES_BOTTOM = 528;
const FISH_W = 40;
const FISH_H = 20;
const BANNER_H = 24;
const TETHER = 8;
export const BANNER_FONT = '19px "VT323", monospace';

type FishState = "swim" | "reel" | "landed" | "herring" | "leaving";

interface Fish {
  lane: number;
  text: string;
  dir: 1 | -1;
  speed: number;
  /** Left edge of fish + banner. */
  x: number;
  bannerW: number;
  len: number;
  colors: [string, string, string];
  state: FishState;
  t: number;
  alpha: number;
  /** For reel/landed: current position of the fish's centre. */
  px: number;
  py: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
  text?: string;
}

interface Shark {
  lane: number;
  x: number;
  dir: 1 | -1;
  speed: number;
  bit: boolean;
}

const SHADES: [string, string, string][] = [
  ["#8fa6b6", "#c9d6df", "#6d8597"],
  ["#9aa8a0", "#d2dbd3", "#76857c"],
  ["#a39b8f", "#d8d1c4", "#7e776c"],
  ["#8c9db8", "#cdd6e6", "#6a7a96"],
  ["#9eb0a8", "#d6e2dc", "#7a8c84"],
];

/** Where a banner may swim so that it stays readable on screen. */
function bounds(len: number): [number, number] {
  return len < W ? [4, W - len - 4] : [W - len, 0];
}

export interface SceneHooks {
  onBite?: () => void;
}

export class LakeScene {
  fish: Fish[] = [];
  private landed: Fish[] = [];
  private particles: Particle[] = [];
  private shark: Shark | null = null;
  private sharkTimer = 4;
  private stars: { x: number; y: number; p: number }[] = [];
  private bubbles: { x: number; y: number; s: number }[] = [];
  private time = 0;
  private laneCount = 0;
  hookLane = 0;
  /** Where the hook hangs: the player aims it at a banner. */
  hookX = HOOK_X;
  private hookY = LANES_TOP + 20;
  private hookXCur = HOOK_X;
  /** Seconds until the line is re-tied after Pcap bit it. */
  hookDown = 0;
  /** Whether fishing input is live (the hook is shown in the water). */
  fishing = false;
  sharkOn = false;
  /** Darken the water behind a card. */
  dim = false;
  sharkSpeed = 1;
  /** Slow fish: the "Fish speed: slow" setting, for more reading time. */
  calm = false;
  reducedMotion = false;
  /** Hide the banners' text (title screen). */
  ambient = true;
  /** A short message near the float, e.g. "Line cut!". */
  private float: { text: string; t: number } | null = null;
  hooks: SceneHooks = {};
  private measure: CanvasRenderingContext2D;

  constructor() {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 70; i++) this.stars.push({ x: rnd() * W, y: rnd() * 120, p: rnd() * 6 });
    for (let i = 0; i < 18; i++) this.bubbles.push({ x: rnd() * W, y: WATER_TOP + rnd() * (H - WATER_TOP), s: 1 + Math.round(rnd() * 2) });
    this.measure = document.createElement("canvas").getContext("2d")!;
    this.measure.font = BANNER_FONT;
  }

  laneY(i: number): number {
    const h = this.laneH();
    const used = h * this.laneCount;
    const top = LANES_TOP + Math.max(0, (LANES_BOTTOM - LANES_TOP - used) / 2) * 0.35;
    return top + h * i + h / 2;
  }

  private laneH(): number {
    return Math.min(46, (LANES_BOTTOM - LANES_TOP) / Math.max(1, this.laneCount));
  }

  laneAt(y: number): number {
    if (this.laneCount === 0) return 0;
    let best = 0;
    let bd = Infinity;
    for (let i = 0; i < this.laneCount; i++) {
      const d = Math.abs(this.laneY(i) - y);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  }

  /** A new school: one fish per line. Old fish swim off. */
  setCast(lines: string[], speed: number, ambient = false): void {
    for (const f of this.fish) if (f.state === "swim") f.state = "leaving";
    this.ambient = ambient;
    this.laneCount = lines.length;
    const mul = speed;
    lines.forEach((text, lane) => {
      const t = text.trim();
      const bannerW = ambient ? 0 : Math.ceil(this.measure.measureText(t).width) + 16;
      const len = FISH_W + (ambient ? 0 : TETHER + bannerW);
      const dir: 1 | -1 = lane % 2 === 0 ? 1 : -1;
      const sp = (26 + ((lane * 13 + t.length) % 19)) * mul;
      // Spread the school across the lake.
      const slot = (lane * 0.37 + 0.15) % 1;
      const [lo, hi] = bounds(len);
      const x = ambient ? -len + slot * (W + len) : lo + slot * (hi - lo);
      this.fish.push({
        lane,
        text: t,
        dir,
        speed: sp,
        x,
        bannerW,
        len,
        colors: SHADES[(lane * 3 + t.length) % SHADES.length]!,
        state: "swim",
        t: 0,
        // Wait for the old school to clear before fading in.
        alpha: ambient ? 0 : -0.4,
        px: 0,
        py: 0,
      });
    });
    this.hookLane = Math.min(this.hookLane, Math.max(0, lines.length - 1));
  }

  /** Put the hook where it's aimed right away (a click shouldn't wait for it to drift). */
  snapHook(): void {
    this.hookXCur = this.hookX;
    if (this.laneCount) this.hookY = this.laneY(this.hookLane) + 6;
  }

  /** Swimming fish by lane, if any. */
  fishInLane(lane: number): Fish | undefined {
    return this.fish.find((f) => f.lane === lane && f.state === "swim");
  }

  /** Is the hook-lane fish (or its banner) right over the hook? */
  biting(): Fish | undefined {
    if (!this.fishing || this.hookDown > 0) return undefined;
    const f = this.fishInLane(this.hookLane);
    if (!f || f.alpha < 0.6) return undefined;
    const hx = this.hookXCur;
    return hx >= f.x - 6 && hx <= f.x + f.len + 6 ? f : undefined;
  }

  /** Reel in the fish in `lane`. */
  reel(lane: number): void {
    const f = this.fishInLane(lane);
    if (!f) return;
    f.state = "reel";
    f.t = 0;
    f.px = this.hookXCur;
    f.py = this.laneY(lane);
    this.splash(HOOK_X, ICE_TOP + 4, "#cfe9f7", 10);
  }

  /** The reeled fish was a red herring: it turns red and is thrown back. */
  herring(lane: number): void {
    const f = this.fish.find((x) => x.lane === lane && (x.state === "reel" || x.state === "landed"));
    const target = f ?? this.fishInLane(lane);
    if (!target) return;
    target.state = "herring";
    target.t = 0;
    target.colors = ["#d8453b", "#f29a8e", "#8e2a25"];
  }

  /** Leave a caught fish flopping on the ice. */
  land(lane: number): void {
    const f = this.fish.find((x) => x.lane === lane && x.state === "reel");
    if (!f) return;
    f.state = "landed";
    f.t = 0;
  }

  missSplash(): void {
    this.splash(this.hookXCur, this.hookY, "#9fd3ef", 6);
    this.say("…nothing", 0.8);
  }

  say(text: string, seconds: number): void {
    this.float = { text, t: seconds };
  }

  popup(text: string, color: string, x = HOOK_X + 30, y = ICE_TOP - 10): void {
    this.particles.push({ x, y, vx: 0, vy: -22, life: 1.4, max: 1.4, color, size: 0, text });
  }

  private splash(x: number, y: number, color: string, n: number): void {
    for (let i = 0; i < n; i++) {
      const a = Math.PI + Math.random() * Math.PI;
      const v = 40 + Math.random() * 70;
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.6, max: 0.6, color, size: 2 + Math.round(Math.random() * 2) });
    }
  }

  update(dt: number): void {
    this.time += dt;
    if (this.hookDown > 0) this.hookDown = Math.max(0, this.hookDown - dt);
    if (this.float) {
      this.float.t -= dt;
      if (this.float.t <= 0) this.float = null;
    }
    const targetY = this.fishing && this.laneCount ? this.laneY(this.hookLane) + 6 : ICE_BOTTOM + 30;
    this.hookY += (targetY - this.hookY) * Math.min(1, dt * 14);
    this.hookX = Math.max(12, Math.min(W - 12, this.hookX));
    const targetX = this.fishing ? this.hookX : HOOK_X;
    this.hookXCur += (targetX - this.hookXCur) * Math.min(1, dt * 16);

    const move = (this.reducedMotion ? 0.35 : 1) * (this.calm && !this.ambient ? 0.5 : 1);
    for (const f of this.fish) {
      f.t += dt;
      if (f.state === "swim") {
        f.alpha = Math.min(1, f.alpha + dt * 4);
        f.x += f.dir * f.speed * dt * move;
        if (this.ambient) {
          if (f.dir === 1 && f.x > W + 30) f.x = -f.len - 60;
          if (f.dir === -1 && f.x + f.len < -30) f.x = W + 60;
        } else {
          // Banners stay on screen: the fish turns at the shore.
          const [lo, hi] = bounds(f.len);
          if (f.x < lo) {
            f.x = lo;
            f.dir = 1;
          } else if (f.x > hi) {
            f.x = hi;
            f.dir = -1;
          }
        }
      } else if (f.state === "leaving") {
        f.alpha = Math.max(0, f.alpha - dt * 2.5);
        f.x += f.dir * (f.speed + 260) * dt;
      } else if (f.state === "reel") {
        f.px += (HOOK_X - f.px) * Math.min(1, dt * 7);
        f.py = Math.max(ICE_TOP - 6, f.py - dt * 420);
      } else if (f.state === "landed") {
        f.px += (580 - f.px) * Math.min(1, dt * 6);
        f.py = ICE_TOP - 8 - Math.abs(Math.sin(f.t * 9)) * 8 * Math.max(0, 1 - f.t / 2.5);
        if (f.t > 3) f.alpha = Math.max(0, f.alpha - dt);
      } else if (f.state === "herring") {
        f.px += (f.px < HOOK_X + 100 ? 1 : 0) * dt * 120;
        if (f.t < 0.7) f.py = Math.max(ICE_TOP - 10, f.py - dt * 300);
        else f.py += dt * 260;
        if (f.t > 1.4) f.alpha = Math.max(0, f.alpha - dt * 2);
      }
    }
    this.fish = this.fish.filter((f) => f.alpha > 0 || f.state === "swim" || f.t < 0.2);
    this.landed = this.landed.filter((f) => f.alpha > 0);

    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (!p.text) p.vy += 260 * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    for (const b of this.bubbles) {
      b.y -= dt * (12 + b.s * 8);
      if (b.y < WATER_TOP + 4) {
        b.y = H - 4;
        b.x = Math.random() * W;
      }
    }
    this.updateShark(dt);
  }

  private updateShark(dt: number): void {
    if (!this.sharkOn || !this.fishing || this.laneCount === 0) {
      if (this.shark) this.shark.x += this.shark.dir * 400 * dt;
      if (this.shark && (this.shark.x > W + 200 || this.shark.x < -300)) this.shark = null;
      return;
    }
    if (!this.shark) {
      this.sharkTimer -= dt;
      if (this.sharkTimer <= 0) {
        const lane = Math.random() < 0.55 ? this.hookLane : Math.floor(Math.random() * this.laneCount);
        const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
        this.shark = { lane, dir, x: dir === 1 ? -130 : W + 10, speed: (150 + Math.random() * 60) * this.sharkSpeed, bit: false };
        this.sharkTimer = 5 + Math.random() * 4;
      }
      return;
    }
    const s = this.shark;
    s.x += s.dir * s.speed * dt;
    const sw = 120;
    if (!s.bit && this.hookDown <= 0 && s.lane === this.hookLane && this.hookXCur >= s.x && this.hookXCur <= s.x + sw) {
      s.bit = true;
      this.hookDown = 2;
      this.splash(this.hookXCur, this.hookY, "#e8f4fb", 14);
      this.say("Line cut! Re-tying…", 2);
      this.hooks.onBite?.();
    }
    if (s.x > W + 200 || s.x < -300) this.shark = null;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    this.drawSky(ctx);
    this.drawShore(ctx);
    this.drawIce(ctx);
    this.drawWater(ctx);
    for (const f of this.fish) if (f.state === "swim" || f.state === "leaving") this.drawSwimmer(ctx, f);
    if (this.shark) this.drawShark(ctx, this.shark);
    this.drawLine(ctx);
    this.drawCharacters(ctx);
    for (const f of this.fish) if (f.state === "reel" || f.state === "landed" || f.state === "herring") this.drawHauled(ctx, f);
    if (this.dim) {
      ctx.fillStyle = "rgba(3,8,16,0.55)";
      ctx.fillRect(0, WATER_TOP, W, H - WATER_TOP);
    }
    this.drawParticles(ctx);
  }

  private drawSky(ctx: CanvasRenderingContext2D): void {
    const g = ctx.createLinearGradient(0, 0, 0, ICE_TOP);
    g.addColorStop(0, "#060c1a");
    g.addColorStop(1, "#173052");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, ICE_TOP);
    for (const s of this.stars) {
      const tw = this.reducedMotion ? 0.7 : 0.45 + 0.55 * Math.abs(Math.sin(this.time * 0.8 + s.p));
      ctx.fillStyle = `rgba(230,240,255,${tw})`;
      ctx.fillRect(Math.round(s.x), Math.round(s.y), 2, 2);
    }
    // Aurora: a few wavy bands.
    const bands: [string, number, number][] = [
      ["94,224,170", 40, 0],
      ["90,200,220", 58, 1.7],
      ["170,120,230", 30, 3.1],
    ];
    for (const [rgb, base, ph] of bands) {
      for (let x = 0; x < W; x += 4) {
        const t = this.reducedMotion ? 0 : this.time;
        const y = base + Math.sin(x / 90 + t * 0.35 + ph) * 12 + Math.sin(x / 37 + t * 0.6) * 4;
        const hgt = 26 + Math.sin(x / 50 + ph + t * 0.25) * 10;
        const grad = ctx.createLinearGradient(0, y, 0, y + hgt);
        grad.addColorStop(0, `rgba(${rgb},0)`);
        grad.addColorStop(0.5, `rgba(${rgb},0.16)`);
        grad.addColorStop(1, `rgba(${rgb},0)`);
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, 4, hgt);
      }
    }
    // Far hills.
    ctx.fillStyle = "#1c3352";
    ctx.beginPath();
    ctx.moveTo(0, ICE_TOP);
    for (let x = 0; x <= W; x += 16) ctx.lineTo(x, ICE_TOP - 18 - Math.round(Math.sin(x / 70) * 8 + Math.sin(x / 23) * 3));
    ctx.lineTo(W, ICE_TOP);
    ctx.fill();
  }

  private drawShore(ctx: CanvasRenderingContext2D): void {
    // The sign by Grep-pa's spot.
    ctx.fillStyle = "#5e3d26";
    ctx.fillRect(358, 104, 4, 46);
    ctx.fillStyle = "#8b5e3c";
    ctx.fillRect(318, 92, 84, 30);
    ctx.fillStyle = "#5e3d26";
    ctx.fillRect(318, 120, 84, 2);
    ctx.fillStyle = "#f1ead6";
    ctx.font = '10px "Press Start 2P", monospace';
    ctx.textBaseline = "top";
    ctx.fillText("LATTICE", 325, 97);
    ctx.font = '15px "VT323", monospace';
    ctx.fillText("thin ice: RSA", 323, 107);
    // An igloo with a blinking server LED.
    ctx.fillStyle = "#e3f1f8";
    ctx.beginPath();
    ctx.ellipse(840, ICE_TOP, 62, 44, 0, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = "#a9cde0";
    ctx.lineWidth = 2;
    for (let r = 0; r < 3; r++) {
      ctx.beginPath();
      ctx.ellipse(840, ICE_TOP, 62, 44 - r * 14, 0, Math.PI, 0);
      ctx.stroke();
    }
    ctx.fillStyle = "#16263a";
    ctx.beginPath();
    ctx.ellipse(812, ICE_TOP, 14, 18, 0, Math.PI, 0);
    ctx.fill();
    const on = this.reducedMotion || Math.floor(this.time * 2) % 2 === 0;
    ctx.fillStyle = on ? "#5ee08a" : "#1f4a38";
    ctx.fillRect(808, ICE_TOP - 10, 3, 3);
    ctx.fillStyle = "#f2b631";
    ctx.fillRect(814, ICE_TOP - 10, 3, 3);
  }

  private drawIce(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = "#e4f3fa";
    ctx.fillRect(0, ICE_TOP - 2, W, 6);
    const g = ctx.createLinearGradient(0, ICE_TOP, 0, ICE_BOTTOM);
    g.addColorStop(0, "#bfe1f0");
    g.addColorStop(1, "#8fc3dc");
    ctx.fillStyle = g;
    ctx.fillRect(0, ICE_TOP + 4, W, ICE_BOTTOM - ICE_TOP - 4);
    // The lattice in the ice: hexagons.
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 1;
    const r = 7;
    for (let row = 0; row < 3; row++) {
      for (let x = (row % 2) * r * 1.5; x < W + r * 2; x += r * 3) {
        const cy = ICE_TOP + 9 + row * 7;
        ctx.beginPath();
        for (let k = 0; k <= 6; k++) {
          const a = (Math.PI / 3) * k;
          const px = x + r * Math.cos(a);
          const py = cy + r * 0.55 * Math.sin(a);
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    }
    // The hole.
    ctx.fillStyle = "#0c2a40";
    ctx.fillRect(HOOK_X - 14, ICE_TOP - 1, 28, ICE_BOTTOM - ICE_TOP + 1);
    ctx.fillStyle = "#e4f3fa";
    ctx.fillRect(HOOK_X - 18, ICE_TOP - 3, 4, 5);
    ctx.fillRect(HOOK_X + 14, ICE_TOP - 3, 4, 5);
  }

  private drawWater(ctx: CanvasRenderingContext2D): void {
    const g = ctx.createLinearGradient(0, WATER_TOP, 0, H);
    g.addColorStop(0, "#164e70");
    g.addColorStop(1, "#061a28");
    ctx.fillStyle = g;
    ctx.fillRect(0, WATER_TOP, W, H - WATER_TOP);
    // Light through the hole.
    const lg = ctx.createLinearGradient(0, WATER_TOP, 0, H);
    lg.addColorStop(0, "rgba(190,230,255,0.16)");
    lg.addColorStop(1, "rgba(190,230,255,0)");
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.moveTo(HOOK_X - 14, WATER_TOP);
    ctx.lineTo(HOOK_X + 14, WATER_TOP);
    ctx.lineTo(HOOK_X + 70, H);
    ctx.lineTo(HOOK_X - 70, H);
    ctx.fill();
    // Lane guides while fishing.
    if (this.fishing && this.laneCount) {
      const y = this.laneY(this.hookLane);
      const hh = this.laneH();
      ctx.fillStyle = "rgba(255,214,102,0.07)";
      ctx.fillRect(0, y - hh / 2, W, hh);
    }
    ctx.fillStyle = "rgba(200,235,255,0.35)";
    for (const b of this.bubbles) ctx.fillRect(Math.round(b.x), Math.round(b.y), b.s, b.s);
    // Lake floor.
    ctx.fillStyle = "#0a2131";
    for (let x = 0; x < W; x += 8) ctx.fillRect(x, H - 6 - ((x * 7) % 5), 8, 12);
  }

  private fishSprite(f: Fish, flip: boolean): HTMLCanvasElement {
    return fishCanvas(f.colors[0], f.colors[1], f.colors[2], flip);
  }

  private drawSwimmer(ctx: CanvasRenderingContext2D, f: Fish): void {
    const y = this.laneY(f.lane);
    if (f.alpha <= 0) return;
    ctx.globalAlpha = f.alpha;
    const wiggle = this.reducedMotion ? 0 : Math.sin(this.time * 6 + f.lane) * 1.5;
    // Fish at the front, banner trailing.
    const fishX = f.dir === 1 ? f.x + f.len - FISH_W : f.x;
    const sprite = this.fishSprite(f, f.dir === -1);
    ctx.drawImage(sprite, Math.round(fishX), Math.round(y - FISH_H / 2 + wiggle), FISH_W, FISH_H);
    if (!this.ambient && f.bannerW) {
      const bx = f.dir === 1 ? f.x : f.x + FISH_W + TETHER;
      const by = Math.round(y - BANNER_H / 2);
      ctx.strokeStyle = "rgba(230,240,250,0.6)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (f.dir === 1) {
        ctx.moveTo(bx + f.bannerW, y);
        ctx.lineTo(fishX + 2, y + wiggle);
      } else {
        ctx.moveTo(fishX + FISH_W - 2, y + wiggle);
        ctx.lineTo(bx, y);
      }
      ctx.stroke();
      const hot = this.fishing && f.lane === this.hookLane && f.state === "swim";
      const over = hot && this.biting() === f;
      ctx.fillStyle = over ? "#fff6d6" : "#efe8d6";
      ctx.fillRect(Math.round(bx), by, f.bannerW, BANNER_H);
      ctx.fillStyle = "rgba(0,0,0,0.25)";
      ctx.fillRect(Math.round(bx), by + BANNER_H, f.bannerW, 2);
      if (hot) {
        ctx.strokeStyle = over ? "#ffb000" : "#e8b04a";
        ctx.lineWidth = over ? 3 : 2;
        ctx.strokeRect(Math.round(bx) + 0.5, by + 0.5, f.bannerW - 1, BANNER_H - 1);
      }
      ctx.fillStyle = "#1b2230";
      ctx.font = BANNER_FONT;
      ctx.textBaseline = "middle";
      ctx.fillText(f.text, Math.round(bx) + 8, by + BANNER_H / 2 + 1);
    }
    ctx.globalAlpha = 1;
  }

  private drawHauled(ctx: CanvasRenderingContext2D, f: Fish): void {
    ctx.globalAlpha = f.alpha;
    const flip = f.state === "landed" && Math.floor(f.t * 6) % 2 === 0;
    const sprite = this.fishSprite(f, flip);
    // Hanging fish point up while being reeled.
    ctx.save();
    ctx.translate(Math.round(f.px), Math.round(f.py));
    if (f.state === "reel" || (f.state === "herring" && f.t < 0.7)) ctx.rotate(-Math.PI / 2);
    ctx.drawImage(sprite, -FISH_W / 2, -FISH_H / 2, FISH_W, FISH_H);
    ctx.restore();
    if (f.state === "herring") {
      ctx.fillStyle = "#ff6a5a";
      ctx.font = '10px "Press Start 2P", monospace';
      ctx.textBaseline = "bottom";
      ctx.fillText("RED HERRING", Math.round(f.px) - 50, Math.round(f.py) - 18);
    }
    ctx.globalAlpha = 1;
  }

  private drawShark(ctx: CanvasRenderingContext2D, s: Shark): void {
    const y = this.laneY(s.lane);
    const scale = 3;
    drawSprite(ctx, SHARK, s.x, y - 20, scale, { flip: s.dir === -1 });
    const recOn = this.reducedMotion || Math.floor(this.time * 3) % 2 === 0;
    const rx = s.dir === 1 ? s.x + 56 : s.x + 52;
    ctx.fillStyle = recOn ? "#ff3b3b" : "#7a1d1d";
    ctx.beginPath();
    ctx.arc(rx, y - 26, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffdede";
    ctx.font = '8px "Press Start 2P", monospace';
    ctx.textBaseline = "middle";
    ctx.fillText("REC", rx + 7, y - 26);
  }

  private drawLine(ctx: CanvasRenderingContext2D): void {
    const tipX = HOOK_X;
    const tipY = 74;
    // Rod from Tux's flipper to the tip.
    ctx.strokeStyle = "#7c521c";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(462, 118);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    if (this.hookDown > 0) {
      ctx.strokeStyle = "rgba(240,240,240,0.8)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(tipX + 4, ICE_TOP - 20);
      ctx.stroke();
      this.drawFloatText(ctx);
      return;
    }
    const bite = this.biting();
    const jig = bite && !this.reducedMotion ? Math.sin(this.time * 30) * 2 : 0;
    const hy = this.hookY + jig;
    const hx = this.hookXCur;
    ctx.strokeStyle = "rgba(240,240,240,0.85)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(HOOK_X, ICE_BOTTOM);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    // Float at the hole.
    ctx.fillStyle = bite ? "#ffb000" : "#d8453b";
    ctx.fillRect(HOOK_X - 4, ICE_TOP - 10 + (bite && !this.reducedMotion ? 4 : 0), 8, 6);
    ctx.fillStyle = "#f4f2ea";
    ctx.fillRect(HOOK_X - 4, ICE_TOP - 4 + (bite && !this.reducedMotion ? 4 : 0), 8, 3);
    // Hook.
    ctx.strokeStyle = "#dfe5ec";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx, hy + 8);
    ctx.arc(hx - 4, hy + 8, 4, 0, Math.PI, false);
    ctx.stroke();
    // Worm.
    ctx.fillStyle = "#e88a9a";
    ctx.fillRect(hx - 9, hy + 6, 3, 5);
    if (bite) {
      ctx.fillStyle = "#ffb000";
      ctx.font = '12px "Press Start 2P", monospace';
      ctx.textBaseline = "bottom";
      ctx.fillText("!", hx + 10, hy - 2);
    }
    this.drawFloatText(ctx);
  }

  private drawFloatText(ctx: CanvasRenderingContext2D): void {
    if (!this.float) return;
    ctx.font = '20px "VT323", monospace';
    ctx.textBaseline = "bottom";
    const w = ctx.measureText(this.float.text).width + 12;
    ctx.fillStyle = "rgba(6,12,26,0.8)";
    ctx.fillRect(HOOK_X + 16, ICE_TOP - 46, w, 22);
    ctx.fillStyle = "#ffe9a8";
    ctx.fillText(this.float.text, HOOK_X + 22, ICE_TOP - 26);
  }

  private drawCharacters(ctx: CanvasRenderingContext2D): void {
    const bob = this.reducedMotion ? 0 : Math.round(Math.sin(this.time * 1.6));
    drawSprite(ctx, TUX, 418, ICE_TOP - 72 + bob, 3);
    const wb = this.reducedMotion ? 0 : Math.round(Math.sin(this.time * 1.1 + 1));
    drawSprite(ctx, WALRUS, 234, ICE_TOP - 54 + wb, 3);
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      const a = Math.max(0, p.life / p.max);
      ctx.globalAlpha = a;
      if (p.text) {
        ctx.font = '12px "Press Start 2P", monospace';
        ctx.textBaseline = "middle";
        ctx.fillStyle = "rgba(6,12,26,0.6)";
        ctx.fillText(p.text, p.x + 2, p.y + 2);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      }
    }
    ctx.globalAlpha = 1;
  }
}
