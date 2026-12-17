// Dialogue: a portrait, a name and a line at a time. Enter, Space or a click advances; Esc skips.
import { sfx } from "../audio/audio.ts";
import type { Say, Speaker } from "../game/types.ts";
import type { App } from "./app.ts";
import { h, rich } from "./dom.ts";
import { PAL, SHARK, type Sprite, spriteCanvas, TUX, WALRUS } from "./sprites.ts";

const SPRITES: Record<Speaker, Sprite> = { "Grep-pa": WALRUS, Tux: TUX, Pcap: SHARK };

export function portrait(who: Speaker, size = 96): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = size * 2;
  c.height = size * 2;
  c.className = "portrait";
  const g = c.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  g.fillStyle = who === "Pcap" ? "#2a1620" : "#13283f";
  g.fillRect(0, 0, c.width, c.height);
  const sp = spriteCanvas(SPRITES[who]);
  const scale = Math.floor(Math.min((c.width - 16) / sp.width, (c.height - 16) / sp.height));
  const w = sp.width * scale;
  const hh = sp.height * scale;
  g.drawImage(sp, Math.round((c.width - w) / 2), Math.round((c.height - hh) / 2) + (who === "Pcap" ? 0 : 8), w, hh);
  if (who === "Pcap") {
    g.fillStyle = PAL.p!;
    g.beginPath();
    g.arc(22, 22, 8, 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

export function dialogue(app: App, lines: Say[]): Promise<void> {
  return new Promise((resolve) => {
    let i = 0;
    let typing = 0;
    let timer: number | undefined;
    let textEl: HTMLElement | null = null;
    const box = h("div", { class: "dialogue", role: "dialog", "aria-live": "polite" });
    const done = () => {
      if (timer) clearInterval(timer);
      box.remove();
      if (app.modal === onKey) app.modal = null;
      resolve();
    };
    const show = () => {
      const say = lines[i]!;
      const text = h("div", { class: "text" });
      textEl = text;
      const full = rich(say.text);
      box.replaceChildren(
        portrait(say.who),
        h("div", { class: "body" }, h("div", { class: `name${say.who === "Pcap" ? " pcap" : ""}`, text: say.who }), text),
        h("div", { class: "more", html: i < lines.length - 1 ? "▼ Enter" : "▶ Enter" }),
      );
      if (app.scene.reducedMotion) {
        text.innerHTML = full;
        return;
      }
      // Typewriter on the plain text, then swap in the formatted version.
      const plain = say.text.replace(/`/g, "");
      typing = 0;
      if (timer) clearInterval(timer);
      timer = window.setInterval(() => {
        typing += 2;
        if (typing >= plain.length) {
          clearInterval(timer);
          timer = undefined;
          text.innerHTML = full;
        } else {
          text.textContent = plain.slice(0, typing);
        }
      }, 16);
    };
    const advance = () => {
      if (timer) {
        clearInterval(timer);
        timer = undefined;
        if (textEl) textEl.innerHTML = rich(lines[i]!.text);
        return;
      }
      sfx("blip");
      i++;
      if (i >= lines.length) done();
      else show();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        advance();
      } else if (e.key === "Escape") {
        done();
      }
    };
    box.addEventListener("click", advance);
    if (lines.length === 0) return resolve();
    app.stage.ui.append(box);
    app.modal = onKey;
    show();
  });
}
