// The stage: a 960×540 logical screen scaled to fit the window. The canvas backing store follows
// the real pixel size so text and pixel art stay crisp; DOM overlays sit on top in logical px.

export const W = 960;
export const H = 540;

export class Stage {
  readonly root: HTMLDivElement;
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly ui: HTMLDivElement;
  scale = 1;
  private dpr = 1;

  constructor(parent: HTMLElement) {
    this.root = document.createElement("div");
    this.root.className = "stage";
    this.canvas = document.createElement("canvas");
    this.canvas.className = "stage-canvas";
    this.ui = document.createElement("div");
    this.ui.className = "stage-ui";
    this.root.append(this.canvas, this.ui);
    parent.append(this.root);
    this.ctx = this.canvas.getContext("2d")!;
    window.addEventListener("resize", () => this.fit());
    this.fit();
  }

  fit(): void {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    this.scale = Math.max(0.3, Math.min(vw / W, vh / H));
    this.dpr = window.devicePixelRatio || 1;
    this.root.style.width = `${W}px`;
    this.root.style.height = `${H}px`;
    this.root.style.transform = `translate(-50%, -50%) scale(${this.scale})`;
    const px = this.scale * this.dpr;
    this.canvas.width = Math.round(W * px);
    this.canvas.height = Math.round(H * px);
    this.canvas.style.width = `${W}px`;
    this.canvas.style.height = `${H}px`;
  }

  /** Call at the start of each frame: maps logical units to backing pixels. */
  begin(): CanvasRenderingContext2D {
    const px = this.scale * this.dpr;
    this.ctx.setTransform(px, 0, 0, px, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
    return this.ctx;
  }

  /** Converts a client point to logical stage coordinates. */
  toLogical(clientX: number, clientY: number): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    return { x: ((clientX - r.left) / r.width) * W, y: ((clientY - r.top) / r.height) * H };
  }
}
