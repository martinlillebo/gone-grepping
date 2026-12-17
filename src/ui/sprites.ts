// Pixel sprites as text grids, rendered once to small offscreen canvases and drawn scaled with
// smoothing off. Tux was originally drawn by Larry Ewing with The GIMP; this one is pixelled anew.

export const PAL: Record<string, string> = {
  K: "#0a0d14", // outline
  k: "#1f2533", // Tux black
  w: "#f4f2ea", // white
  g: "#c8ced8", // light grey
  y: "#f2b631", // yellow
  o: "#d9861c", // orange
  r: "#d8453b", // red
  R: "#8e2a25", // dark red
  b: "#8b5e3c", // walrus brown
  B: "#5e3d26", // dark brown
  t: "#f1ead6", // tusk
  m: "#c9a27a", // moustache
  n: "#3a2418", // nose
  c: "#2f5d8c", // cap blue
  C: "#1d3557", // cap dark
  s: "#6f8799", // shark
  S: "#4a5e6e", // shark dark
  l: "#d6e0e7", // shark belly
  e: "#0a0d14", // eye
  p: "#ff3b3b", // REC red
  u: "#7a8a99", // bucket
  U: "#55636f", // bucket dark
};

export type Sprite = readonly string[];

// Tux on an upturned bucket, facing right. 18×24.
export const TUX: Sprite = [
  ".......ww.........",
  "......rrrr........",
  ".....rrrrrr.......",
  "....RRRRRRRR......",
  "....kkkkkkkk......",
  "...kkwwkkwwkk.....",
  "...kkwekkwekk.....",
  "...kkkyyyyykk.....",
  "...kkkkyyykkk.....",
  "..kkkwwwwwwkkk....",
  "..kkwwwwwwwwkkk...",
  ".kkkwwwwwwwwwkkk..",
  ".kk.wwwwwwwwww.kk.",
  ".k..wwwwwwwwww..kk",
  "....wwwwwwwwww....",
  "....kwwwwwwwwk....",
  ".....kwwwwwwk.....",
  "....yyy....yyy....",
  "..uuuuuuuuuuuuuu..",
  "..UuuuuuuuuuuuuU..",
  "...uuuuuuuuuuuu...",
  "...UuuuuuuuuuuU...",
  "...uuuuuuuuuuuu...",
  "...UUUUUUUUUUUU...",
];

// Grep-pa the walrus in his fishing cap. 22×18.
export const WALRUS: Sprite = [
  "......cccccccc........",
  ".....cccccccccc.......",
  "...CCCCCCCCCCCCCC.....",
  "....bbbbbbbbbbbb......",
  "...bbbebbbbbbebbb.....",
  "...bbbbbbbbbbbbbb.....",
  "..bbbbbbbnnbbbbbbb....",
  "..bbbmmmmmmmmmmbbb....",
  "..bbmmmmmmmmmmmmbb....",
  "..bbbmmmmmmmmmmbbb....",
  "...bbbbtbbbbtbbbb.....",
  "...bbbbtbbbbtbbbb.....",
  "..bbbbbtbbbbtbbbbb....",
  ".bbbbbbbbbbbbbbbbbb...",
  "bbbbBbbbbbbbbbbBbbbb..",
  "bbbBBbbbbbbbbbbBBbbb..",
  ".bbbbbbbbbbbbbbbbbb...",
  "..BBBBBBBBBBBBBBBB....",
];

// Pcap the shark, facing right. 40×13.
export const SHARK: Sprite = [
  "..................KK....................",
  ".................KssK...................",
  "................KsssK...................",
  "...............KssssK...................",
  "..KK.......KKKKsssssKKKKKKKKK...........",
  ".KSK.....KKsssssssssssssssssssKK........",
  "KSSSK..KKssssssssssssssssssssssssKK.....",
  "KSSSSKKsssssssssssssssssssssssssessK....",
  "KSSSSSssssssssssssssssssssssssssssssK...",
  "KSSSSKKllllllllllllllllllllllllllwwwwK..",
  "KSSSK..KKlllllllllllllllllllllllwlwlK...",
  ".KSK.....KKlllllllllllllllllllllllKK....",
  "..KK.......KKKKKKKKKKKKKKKKKKKKKKK......",
];

const cache = new Map<string, HTMLCanvasElement>();

/** A sprite rendered at 1 px per cell, optionally mirrored and with colours swapped. */
export function spriteCanvas(sprite: Sprite, opts: { flip?: boolean; swap?: Record<string, string> } = {}): HTMLCanvasElement {
  const key = `${sprite.join("|")}#${opts.flip ? 1 : 0}#${JSON.stringify(opts.swap ?? {})}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const w = Math.max(...sprite.map((r) => r.length));
  const c = document.createElement("canvas");
  c.width = w;
  c.height = sprite.length;
  const g = c.getContext("2d")!;
  sprite.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x]!;
      if (ch === "." || ch === " ") continue;
      g.fillStyle = opts.swap?.[ch] ?? PAL[ch] ?? "#ff00ff";
      g.fillRect(opts.flip ? w - 1 - x : x, y, 1, 1);
    }
  });
  cache.set(key, c);
  return c;
}

export function drawSprite(ctx: CanvasRenderingContext2D, sprite: Sprite, x: number, y: number, scale: number, opts: { flip?: boolean; swap?: Record<string, string> } = {}): void {
  const c = spriteCanvas(sprite, opts);
  ctx.drawImage(c, Math.round(x), Math.round(y), c.width * scale, c.height * scale);
}

/** A fish body, 20×10, drawn procedurally so each lane can have its own shade. */
export function fishCanvas(body: string, belly: string, fin: string, flip: boolean): HTMLCanvasElement {
  const key = `fish#${body}#${belly}#${fin}#${flip}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const w = 20;
  const hh = 10;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = hh;
  const g = c.getContext("2d")!;
  const px = (x: number, y: number, col: string) => {
    g.fillStyle = col;
    g.fillRect(flip ? w - 1 - x : x, y, 1, 1);
  };
  // Body: an ellipse from x=4..19, tail at x=0..4. Head on the right.
  for (let y = 0; y < hh; y++) {
    for (let x = 4; x < w; x++) {
      const dx = (x - 11.5) / 8;
      const dy = (y - 4.5) / 4.6;
      const d = dx * dx + dy * dy;
      if (d <= 1) px(x, y, d > 0.72 ? PAL.K! : y > 5 ? belly : body);
    }
  }
  for (let y = 1; y < hh - 1; y++) {
    const spread = Math.abs(y - 4.5);
    for (let x = 0; x < 5; x++) if (x <= spread + 0.5 && x >= spread - 1.5) px(x, y, x === 0 || spread > 3 ? PAL.K! : fin);
  }
  px(16, 3, PAL.w!);
  px(16, 4, PAL.K!);
  px(17, 3, PAL.K!);
  for (let y = 3; y < 7; y++) px(13, y, fin);
  cache.set(key, c);
  return c;
}
