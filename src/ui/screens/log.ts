// The Catch log: every algorithm in the lake, caught or not.
import { sfx } from "../../audio/audio.ts";
import type { Species, Status } from "../../game/types.ts";
import type { App } from "../app.ts";
import { h, richEl } from "../dom.ts";
import { fishCanvas } from "../sprites.ts";

export const STATUS_LABEL: Record<Status, string> = {
  hybrid: "HYBRID",
  pq: "POST-QUANTUM",
  classical: "SHOR-BREAKABLE",
  symmetric: "SYMMETRIC",
};

export const STATUS_COLOR: Record<Status, [string, string, string]> = {
  hybrid: ["#f2c14e", "#fbe6a8", "#2f8f8a"],
  pq: ["#5ec48a", "#bfeccf", "#2f7a52"],
  classical: ["#e0605a", "#f6b9b2", "#8e2a25"],
  symmetric: ["#6fb7ff", "#cfe6ff", "#2f5d8c"],
};

const FAMILY: Record<Species["family"], string> = {
  kex: "Key exchange",
  kem: "KEM",
  sig: "Signature",
  cipher: "Cipher",
  hash: "Hash",
};

function fishIcon(s: Species, known: boolean): HTMLCanvasElement {
  const [body, belly, fin] = known ? STATUS_COLOR[s.status] : ["#2a3a4f", "#2a3a4f", "#2a3a4f"];
  const src = fishCanvas(body, belly, fin, false);
  const c = document.createElement("canvas");
  c.width = src.width;
  c.height = src.height;
  c.getContext("2d")!.drawImage(src, 0, 0);
  return c;
}

export function badge(status: Status): HTMLElement {
  const el = h("span", { class: "badge", text: STATUS_LABEL[status] });
  el.style.background = STATUS_COLOR[status][0];
  return el;
}

export function openLog(app: App): Promise<void> {
  return new Promise((resolve) => {
    const caught = new Set(app.progress.log);
    const prevModal = app.modal;
    const close = () => {
      panel.remove();
      app.modal = prevModal;
      sfx("select");
      resolve();
    };
    const cards = app.species.map((s) => {
      const known = caught.has(s.id);
      if (!known) {
        return h(
          "div",
          { class: "species unknown" },
          h("div", { class: "top" }, fishIcon(s, false), h("span", { class: "nm", text: "???" })),
          h("div", { class: "src", text: `${FAMILY[s.family]}. Seen in: ${s.seen}` }),
        );
      }
      return h(
        "div",
        { class: "species" },
        h("div", { class: "top" }, fishIcon(s, true), h("span", { class: "nm", text: s.name })),
        h("div", {}, badge(s.status), " ", h("span", { class: "src", text: FAMILY[s.family] })),
        richEl("div", s.fact, "fact"),
        h(
          "div",
          { class: "src" },
          `Seen in: ${s.seen}. `,
          h("a", { href: s.source.url, target: "_blank", rel: "noopener", text: s.source.label }),
        ),
      );
    });
    const panel = h(
      "div",
      { class: "log", role: "dialog", "aria-label": "Catch log" },
      h(
        "header",
        {},
        h("h2", { text: `CATCH LOG  ${caught.size}/${app.species.length}` }),
        h("button", { class: "btn", onclick: close, html: "Close <span class='key'>Esc</span>" }),
      ),
      h("div", { class: "grid" }, ...cards),
    );
    app.stage.ui.append(panel);
    app.modal = (e) => {
      if (e.key === "Escape" || e.key === "l" || e.key === "L" || e.key === "Enter") {
        e.preventDefault();
        close();
      }
    };
  });
}
