// Music and sound toggles in the top-right corner of every screen.
import type { App } from "./app.ts";
import { h } from "./dom.ts";

// 12×12 pixel icons.
const NOTE = ["....xxxxxxx.", "....xxxxxxx.", "....x.....x.", "....x.....x.", "....x.....x.", "....x.....x.", "..xxx...xxx.", ".xxxx..xxxx.", ".xxxx..xxxx.", "..xx....xx..", "............", "............"];
const SPEAKER = ["......x.....", ".....xx...x.", "....xxx..x..", "xxxxxxx.x..x", "xxxxxxx.x.x.", "xxxxxxx.x.x.", "xxxxxxx.x.x.", "xxxxxxx.x..x", "....xxx..x..", ".....xx...x.", "......x.....", "............"];

function icon(grid: string[], on: boolean): string {
  const rects: string[] = [];
  grid.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) if (row[x] === "x") rects.push(`<rect x="${x}" y="${y}" width="1" height="1"/>`);
  });
  const slash = on ? "" : `<path d="M1 11 L11 1" stroke="#ff6a5a" stroke-width="1.6"/>`;
  return `<svg viewBox="0 0 12 12" width="24" height="24" shape-rendering="crispEdges" aria-hidden="true"><g fill="currentColor">${rects.join("")}</g>${slash}</svg>`;
}

export function cornerToggles(app: App): HTMLElement {
  const make = (setting: "music" | "sound", grid: string[], label: string) => {
    const b = h("button", { class: "corner-btn" });
    const render = () => {
      const on = app.progress.settings[setting];
      b.innerHTML = icon(grid, on);
      b.classList.toggle("off", !on);
      b.title = `${label}: ${on ? "on" : "off"}`;
      b.setAttribute("aria-label", b.title);
      b.setAttribute("aria-pressed", String(on));
    };
    b.addEventListener("click", () => {
      app.toggle(setting);
      render();
      // Keep Space for striking, not for this button.
      b.blur();
    });
    render();
    return b;
  };
  return h("div", { class: "corner" }, make("music", NOTE, "Music"), make("sound", SPEAKER, "Sound"));
}
