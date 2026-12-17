// The title screen: the lake at night, ambient fish, the menu.
import { sfx } from "../../audio/audio.ts";
import type { App, Screen } from "../app.ts";
import { h } from "../dom.ts";
import { openLog } from "./log.ts";
import { MapScreen } from "./map.ts";

export class TitleScreen implements Screen {
  constructor(private app: App) {}

  enter(): void {
    const app = this.app;
    app.scene.fishing = false;
    app.scene.sharkOn = false;
    app.scene.setCast(["a", "b", "c", "d", "e", "f", "g"], 1, true);
    app.music("title");
    const speed = h("button", { class: "btn" });
    const renderSpeed = () => (speed.textContent = `Fish speed: ${app.progress.settings.calm ? "slow" : "normal"}`);
    speed.addEventListener("click", () => {
      app.toggle("calm");
      renderSpeed();
    });
    renderSpeed();
    const start = h("button", { class: "btn primary", onclick: () => this.start(), html: "Go fishing <span class='key'>Enter</span>" });
    app.stage.ui.append(
      h("div", { class: "title-card" }, h("h1", { text: "GONE GREPPING" }), h("div", { class: "tagline", text: "Every line is a fish. Most are red herrings." })),
      h(
        "div",
        { class: "title-menu" },
        start,
        h("button", { class: "btn", onclick: () => void openLog(app), html: "Catch log <span class='key'>L</span>" }),
        speed,
        h("div", { class: "hint", text: "Slow fish give you twice the time to read each banner." }),
      ),
      h("div", {
        class: "title-foot",
        text: "Learn to read post-quantum handshakes, one fish at a time. GPL-3.0. Tux by Larry Ewing, pixelled anew. Pcap is a fictional shark.",
      }),
    );
    start.focus();
  }

  private start(): void {
    sfx("select");
    this.app.go(new MapScreen(this.app));
  }

  exit(): void {}

  key(e: KeyboardEvent): void {
    if (e.key === "Enter") {
      e.preventDefault();
      this.start();
    } else if (e.key === "l" || e.key === "L") {
      void openLog(this.app);
    }
  }
}
