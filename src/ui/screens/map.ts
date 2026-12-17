// The lake map: the Holes drilled through the ice, one lesson each.
import { sfx } from "../../audio/audio.ts";
import { unlocked } from "../../game/progress.ts";
import type { App, Screen } from "../app.ts";
import { h, rich } from "../dom.ts";
import { FishingScreen } from "./fishing.ts";
import { openLog } from "./log.ts";
import { TitleScreen } from "./title.ts";

// Hole positions on the map, as % of the map panel: a path across the lattice.
const SPOTS: [number, number][] = [
  [14, 78],
  [32, 64],
  [20, 42],
  [40, 30],
  [60, 44],
  [52, 70],
  [74, 80],
  [84, 54],
  [76, 24],
];

export class MapScreen implements Screen {
  private sel = 0;
  private side!: HTMLElement;
  private holesEl: HTMLButtonElement[] = [];

  constructor(
    private app: App,
    select?: number,
  ) {
    const holes = app.holes;
    const firstOpen = holes.findIndex((hl) => !(app.progress.stars[hl.id] ?? 0) && unlocked(app.progress, holes, holes.indexOf(hl)));
    this.sel = select ?? (firstOpen >= 0 ? firstOpen : 0);
  }

  enter(): void {
    const app = this.app;
    app.scene.fishing = false;
    app.scene.sharkOn = false;
    app.scene.setCast(["a", "b", "c", "d", "e"], 0.8, true);
    app.music("title");
    const map = h("div", { class: "map" }, h("h2", { text: "LATTICE LAKE" }));
    // The path between holes, drawn as dotted footprints.
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 100 100");
    svg.setAttribute("preserveAspectRatio", "none");
    const path = document.createElementNS(svgNS, "polyline");
    path.setAttribute("points", SPOTS.map(([x, y]) => `${x},${y}`).join(" "));
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", "#7fb2cf");
    path.setAttribute("stroke-width", "0.8");
    path.setAttribute("stroke-dasharray", "1.5 2");
    svg.append(path);
    // Hexagonal cracks: the lattice.
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 8; c++) {
        const cx = c * 14 + (r % 2) * 7;
        const cy = r * 16;
        const hex = document.createElementNS(svgNS, "polygon");
        const pts = [0, 1, 2, 3, 4, 5].map((k) => {
          const a = (Math.PI / 3) * k;
          return `${cx + 6 * Math.cos(a)},${cy + 7 * Math.sin(a)}`;
        });
        hex.setAttribute("points", pts.join(" "));
        hex.setAttribute("fill", "none");
        hex.setAttribute("stroke", "rgba(255,255,255,0.45)");
        hex.setAttribute("stroke-width", "0.3");
        svg.prepend(hex);
      }
    }
    map.append(svg);
    this.holesEl = app.holes.map((hole, i) => {
      const open = unlocked(app.progress, app.holes, i);
      const stars = app.progress.stars[hole.id] ?? 0;
      const b = h(
        "button",
        {
          class: `hole${open ? "" : " locked"}`,
          "aria-label": `Hole ${hole.number}: ${hole.title}${open ? "" : " (locked)"}`,
          onclick: () => {
            if (this.sel === i && open) this.fish();
            else this.select(i);
          },
        },
        String(hole.number),
        h("span", { class: "stars", text: open ? "★".repeat(stars) + "☆".repeat(3 - stars) : "" }),
      );
      const [x, y] = SPOTS[i] ?? [50, 50];
      b.style.left = `${x}%`;
      b.style.top = `${y}%`;
      map.append(b);
      return b;
    });
    this.side = h("div", { class: "map-side" });
    app.stage.ui.append(map, this.side);
    this.select(this.sel, true);
  }

  private select(i: number, quiet = false): void {
    if (i < 0 || i >= this.app.holes.length) return;
    this.sel = i;
    if (!quiet) sfx("move");
    this.holesEl.forEach((b, k) => b.classList.toggle("sel", k === i));
    const app = this.app;
    const hole = app.holes[i]!;
    const open = unlocked(app.progress, app.holes, i);
    const stars = app.progress.stars[hole.id] ?? 0;
    const best = app.progress.best[hole.id];
    const go = h("button", { class: "btn primary", disabled: !open, onclick: () => this.fish(), html: "Fish here <span class='key'>Enter</span>" });
    const extras: string[] = [];
    if (hole.allClear) extras.push("All clear allowed");
    if (hole.shark) extras.push("Pcap circles");
    if (hole.timer) extras.push(`${hole.timer} s per cast`);
    this.side.replaceChildren(
      h("div", { class: "num", text: `HOLE ${hole.number} OF ${app.holes.length}` }),
      h("h3", { text: hole.title }),
      h("div", { class: "lesson", html: rich(hole.lesson) }),
      h("div", { class: "meta", text: open ? `${"★".repeat(stars)}${"☆".repeat(3 - stars)}${best ? `  best ${best}` : ""}` : "Locked: finish the hole before it." }),
      h("div", { class: "meta", text: `${hole.casts.length} casts${extras.length ? ` · ${extras.join(" · ")}` : ""}` }),
      h("div", { class: "grow" }),
      h("div", { class: "meta", text: `Catch log: ${app.progress.log.length}/${app.species.length} species` }),
      h(
        "div",
        { class: "buttons" },
        go,
        h("button", { class: "btn", onclick: () => void openLog(app), html: "Log <span class='key'>L</span>" }),
        h("button", { class: "btn", onclick: () => app.go(new TitleScreen(app)), html: "Title <span class='key'>Esc</span>" }),
      ),
    );
  }

  private fish(): void {
    if (!unlocked(this.app.progress, this.app.holes, this.sel)) return;
    sfx("select");
    this.app.go(new FishingScreen(this.app, this.sel));
  }

  exit(): void {}

  key(e: KeyboardEvent): void {
    const k = e.key;
    if (k === "ArrowRight" || k === "ArrowDown" || k === "d" || k === "s") {
      e.preventDefault();
      this.select(Math.min(this.app.holes.length - 1, this.sel + 1));
    } else if (k === "ArrowLeft" || k === "ArrowUp" || k === "a" || k === "w") {
      e.preventDefault();
      this.select(Math.max(0, this.sel - 1));
    } else if (k === "Enter" || k === " ") {
      e.preventDefault();
      this.fish();
    } else if (k === "l" || k === "L") {
      void openLog(this.app);
    } else if (k === "Escape") {
      this.app.go(new TitleScreen(this.app));
    } else if (/^[1-9]$/.test(k)) {
      this.select(Number(k) - 1);
    }
  }
}
