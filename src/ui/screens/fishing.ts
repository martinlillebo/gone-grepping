// Fishing: Grep-pa's intro, then the Casts of one Hole, then his outro and the results.
// The rules (src/game/run.ts) decide every catch; this screen only animates and asks.
import { sfx } from "../../audio/audio.ts";
import { ASK_TICKET } from "../../game/ask.ts";
import { record } from "../../game/progress.ts";
import { allClear, answerJudge, currentCast, type Feedback, newRun, proceed, prompt, type Run, stars, strike, timeout } from "../../game/run.ts";
import type { Hole } from "../../game/types.ts";
import type { App, Screen } from "../app.ts";
import { dialogue } from "../dialogue.ts";
import { h, rich, richEl } from "../dom.ts";
import { HOOK_X } from "../scene.ts";
import { badge, openLog } from "./log.ts";
import { MapScreen } from "./map.ts";

export class FishingScreen implements Screen {
  private hole: Hole;
  private run!: Run;
  private elapsed = 0;
  private cooldown = 0;
  private busy = false;
  private ended = false;
  private paused = false;
  private hud = {
    cmd: h("div", { class: "hud-cmd" }),
    ticket: h("div", { class: "hud-ticket" }),
    stats: h("div", { class: "hud-stats" }),
    clear: h("div", { class: "hud-clear" }),
    help: h("div", { class: "hud-help" }),
  };
  private timerBar: HTMLDivElement | null = null;
  private card: HTMLElement | null = null;
  private cardKeys: ((e: KeyboardEvent) => boolean) | null = null;
  private pauseEl: HTMLElement | null = null;

  constructor(
    private app: App,
    private index: number,
    private skipIntro = false,
  ) {
    this.hole = app.holes[index]!;
  }

  enter(): void {
    const app = this.app;
    app.scene.fishing = false;
    app.scene.sharkOn = false;
    app.scene.sharkSpeed = this.hole.speed;
    app.scene.hooks.onBite = () => {
      sfx("bite");
      app.scene.popup("Mine.", "#ff8f8f", HOOK_X + 40, 120);
    };
    app.scene.setCast(["a", "b", "c", "d", "e"], this.hole.speed, true);
    app.music(this.hole.shark && this.hole.timer ? "boss" : this.index);
    this.run = newRun(this.hole);
    void this.begin();
  }

  private async begin(): Promise<void> {
    if (!this.skipIntro) await dialogue(this.app, this.hole.intro);
    if (this.ended) return;
    this.app.stage.ui.append(this.hud.cmd, this.hud.ticket, this.hud.stats, this.hud.clear, this.hud.help);
    this.hud.help.innerHTML = `<span class="key">←↑↓→</span>/mouse aim <span class="key">Space</span>strike${this.hole.allClear ? ' <span class="key">C</span>all clear' : ""} <span class="key">Esc</span>menu`;
    this.startCast();
  }

  exit(): void {
    this.ended = true;
    this.app.scene.dim = false;
    this.app.scene.fishing = false;
    this.app.scene.sharkOn = false;
    this.app.scene.hooks.onBite = undefined;
  }

  private startCast(): void {
    const cast = currentCast(this.run);
    this.lastCast = this.run.cast;
    this.elapsed = 0;
    this.app.scene.setCast(cast.lines, this.hole.speed);
    this.app.scene.hookLane = Math.floor(cast.lines.length / 2);
    this.app.scene.hookX = HOOK_X;
    this.resume();
    this.hud.cmd.innerHTML = `<span class="prompt">tux@lake:~$</span> ${rich(cast.command).replace(/^<code>|<\/code>$/g, "")}`;
    this.hud.cmd.title = cast.command;
    this.renderTicket();
    this.renderStats();
  }

  private resume(): void {
    this.app.scene.fishing = true;
    this.app.scene.sharkOn = !!this.hole.shark;
  }

  private renderTicket(): void {
    const cast = currentCast(this.run);
    this.hud.ticket.replaceChildren(
      h("div", { class: "head", text: `GREP-PA'S ORDER · ${this.run.cast + 1}/${this.hole.casts.length}` }),
      h("div", { class: "want", text: ASK_TICKET[cast.ask] }),
      richEl("div", prompt(this.run), "ask"),
    );
    this.hud.clear.replaceChildren();
    if (this.hole.allClear) {
      const b = h("button", { class: "btn", html: "All clear <span class='key'>C</span>" });
      b.addEventListener("click", () => {
        b.blur();
        this.allClear();
      });
      this.hud.clear.append(b);
    }
  }

  private renderStats(): void {
    const r = this.run;
    const bait = h("span", { class: "bait" });
    for (let i = 0; i < 3; i++) bait.append(h("span", { class: i < r.baits ? "" : "lost", text: "§" }));
    const rows = [
      h("div", { class: "row" }, h("span", { text: `HOLE ${this.hole.number}` }), h("span", { text: `${r.score} pts` })),
      h("div", { class: "row" }, h("span", { text: "Bait" }), bait),
      h("div", { class: "row" }, h("span", { text: "Streak" }), h("span", { text: r.combo > 1 ? `×${(1 + 0.25 * Math.min(r.combo, 4)).toFixed(2)}` : "–" })),
    ];
    this.hud.stats.replaceChildren(...rows);
    this.timerBar = null;
    if (this.hole.timer) {
      const fill = h("div");
      const bar = h("div", { class: "timer" }, fill);
      this.timerBar = bar;
      this.hud.stats.append(bar);
      this.updateTimer();
    }
  }

  private updateTimer(): void {
    if (!this.timerBar || !this.hole.timer) return;
    const left = Math.max(0, 1 - this.elapsed / this.hole.timer);
    (this.timerBar.firstChild as HTMLElement).style.width = `${left * 100}%`;
    this.timerBar.classList.toggle("low", left < 0.3);
  }

  update(dt: number): void {
    if (this.cooldown > 0) this.cooldown -= dt;
    if (this.run?.phase === "fishing" && !this.busy && !this.paused && this.hud.cmd.isConnected) {
      this.elapsed += dt;
      if (this.hole.timer) {
        this.updateTimer();
        if (this.elapsed >= this.hole.timer) this.show(timeout(this.run));
      }
    }
  }

  private canFish(): boolean {
    return this.run.phase === "fishing" && !this.busy && !this.paused && this.hud.cmd.isConnected;
  }

  private moveLane(d: number): void {
    const n = currentCast(this.run).lines.length;
    const next = Math.max(0, Math.min(n - 1, this.app.scene.hookLane + d));
    if (next !== this.app.scene.hookLane) sfx("move");
    this.app.scene.hookLane = next;
  }

  private tryStrike(): void {
    if (!this.canFish() || this.cooldown > 0) return;
    const scene = this.app.scene;
    if (scene.hookDown > 0) return;
    const f = scene.biting();
    if (!f) {
      sfx("miss");
      scene.missSplash();
      this.cooldown = 0.35;
      return;
    }
    sfx("strike");
    const fb = strike(this.app.species, this.run, f.lane, this.elapsed);
    this.caughtLine = fb.line?.trim() ?? null;
    this.busy = true;
    scene.fishing = false;
    scene.reel(f.lane);
    window.setTimeout(() => {
      if (this.ended) return;
      if (fb.tone === "good") {
        sfx("catch");
        scene.land(f.lane);
        scene.popup(`+${this.run.gained}`, "#ffcf5a");
      } else {
        sfx("herring");
        scene.herring(f.lane);
      }
      window.setTimeout(() => {
        if (this.ended) return;
        this.busy = false;
        this.show(fb);
      }, 450);
    }, 380);
  }

  private allClear(): void {
    if (!this.canFish() || !this.hole.allClear) return;
    const fb = allClear(this.app.species, this.run, this.elapsed);
    this.app.scene.fishing = false;
    if (fb.tone === "good") {
      sfx("catch");
      this.app.scene.popup(`+${this.run.gained}`, "#ffcf5a");
    } else sfx("herring");
    this.show(fb);
  }

  /** The feedback card after a catch, a judgement or a timeout. */
  private show(fb: Feedback): void {
    this.app.scene.fishing = false;
    this.app.scene.sharkOn = false;
    this.renderStats();
    const species = fb.logged.map((id) => this.app.species.find((s) => s.id === id)!).filter(Boolean);
    const cont = h("button", { class: "btn primary", html: "Continue <span class='key'>Enter</span>" });
    const card = h(
      "div",
      { class: `card ${fb.tone}`, role: "dialog", "aria-live": "assertive" },
      h("h3", { text: fb.title }),
      fb.line ? h("div", { class: "line", text: fb.line.trim() }) : null,
      ...fb.text.map((t) => richEl("p", t)),
      species.length
        ? h("div", { class: "chips" }, h("span", { class: "who", text: "New in the Catch log:" }), ...species.map((s) => h("span", { class: "chip" }, s.name, " ", badge(s.status))))
        : null,
      h("div", { class: "actions" }, cont),
    );
    cont.addEventListener("click", () => this.dismiss());
    this.setCard(card, (e) => {
      if (e.key === "Enter" || e.key === " ") {
        this.dismiss();
        return true;
      }
      return false;
    });
  }

  private setCard(card: HTMLElement | null, keys: ((e: KeyboardEvent) => boolean) | null): void {
    this.card?.remove();
    this.card = card;
    this.cardKeys = keys;
    this.app.scene.dim = !!card;
    if (card) this.app.stage.ui.append(card);
  }

  private dismiss(): void {
    if (this.run.phase !== "feedback") return;
    const phase = proceed(this.run);
    this.setCard(null, null);
    this.renderStats();
    switch (phase) {
      case "judge":
        this.showJudge();
        break;
      case "fishing":
        if (this.run.cast !== this.lastCast) {
          this.startCast();
        } else {
          // The same Cast again, after a red herring or a timeout.
          if (this.hole.timer) this.elapsed = 0;
          this.hookOnSwimmer();
          this.resume();
        }
        break;
      case "done":
        void this.finish();
        break;
      case "failed":
        sfx("fail");
        this.results();
        break;
    }
  }

  private caughtLine: string | null = null;

  /** The Cast the lake was last stocked for. */
  private lastCast = -1;

  /** After a fish was thrown back, move the hook to the nearest lane still swimming. */
  private hookOnSwimmer(): void {
    const scene = this.app.scene;
    if (scene.fishInLane(scene.hookLane)) return;
    const lanes = currentCast(this.run)
      .lines.map((_, i) => i)
      .filter((i) => scene.fishInLane(i));
    if (lanes.length) scene.hookLane = lanes.reduce((a, b) => (Math.abs(b - scene.hookLane) < Math.abs(a - scene.hookLane) ? b : a));
  }

  private showJudge(): void {
    const q = this.run.judge!;
    const buttons = q.options.map((o, i) => {
      const b = h("button", { class: "btn", html: `<span class="key">${i + 1}</span> ${rich(o)}` });
      b.addEventListener("click", () => this.judge(i));
      return b;
    });
    const card = h("div", { class: "card", role: "dialog" }, h("h3", { text: "Judge the catch" }), this.caughtLine ? h("div", { class: "line", text: this.caughtLine }) : null, richEl("p", q.prompt), h("div", { class: "options" }, ...buttons));
    this.setCard(card, (e) => {
      const n = Number(e.key);
      if (n >= 1 && n <= q.options.length) {
        this.judge(n - 1);
        return true;
      }
      return false;
    });
  }

  private judge(i: number): void {
    if (this.run.phase !== "judge") return;
    const fb = answerJudge(this.run, i);
    sfx(fb.tone === "good" ? "judge-right" : "judge-wrong");
    if (fb.tone === "good") this.app.scene.popup("+50", "#5ee08a");
    this.show(fb);
  }

  private async finish(): Promise<void> {
    this.app.scene.fishing = false;
    this.app.scene.sharkOn = false;
    for (const el of Object.values(this.hud)) el.remove();
    this.app.scene.setCast(["a", "b", "c", "d", "e"], this.hole.speed, true);
    await dialogue(this.app, this.hole.outro);
    if (this.ended) return;
    sfx("fanfare");
    this.results();
  }

  private results(): void {
    for (const el of Object.values(this.hud)) el.remove();
    this.setCard(null, null);
    const app = this.app;
    const won = this.run.phase === "done";
    const st = stars(this.run);
    const before = app.progress.log.length;
    app.save(record(app.progress, this.hole, st, this.run.score, won ? this.run.logged : []));
    const fresh = app.progress.log.length - before;
    const next = this.index + 1 < app.holes.length ? this.index + 1 : -1;
    const starsEl = h("div", { class: "big-stars" });
    for (let i = 0; i < 3; i++) starsEl.append(h("span", { class: i < st ? "on" : "", text: "★" }));
    const copy = h("button", { class: "btn", text: "Copy" });
    copy.addEventListener("click", () => {
      void navigator.clipboard?.writeText(this.hole.fieldNote.command).then(() => (copy.textContent = "Copied"));
    });
    const buttons: HTMLElement[] = [];
    if (won && next >= 0) buttons.push(h("button", { class: "btn primary", onclick: () => app.go(new FishingScreen(app, next)), html: "Next hole <span class='key'>Enter</span>" }));
    buttons.push(h("button", { class: `btn${won ? "" : " primary"}`, onclick: () => app.go(new FishingScreen(app, this.index, true)), html: `Retry <span class='key'>R</span>` }));
    buttons.push(h("button", { class: "btn", onclick: () => app.go(new MapScreen(app, won && next >= 0 ? next : this.index)), html: "Lake map <span class='key'>M</span>" }));
    buttons.push(h("button", { class: "btn", onclick: () => void openLog(app), html: "Log <span class='key'>L</span>" }));
    const finale = won && next < 0;
    const panel = h(
      "div",
      { class: "results", role: "dialog" },
      h("h2", { text: won ? `Hole ${this.hole.number}: ${this.hole.title}` : "Out of bait" }),
      won ? starsEl : h("p", { text: "Three red herrings and the bait tin's empty. Grep-pa says: read every banner, then strike. Try again." }),
      h(
        "div",
        { class: "score", text: won ? `${this.run.score} points · ${this.run.mistakes} mistake${this.run.mistakes === 1 ? "" : "s"}${fresh ? ` · ${fresh} new in the Catch log` : ""}` : "" },
      ),
      finale
        ? h("p", {
            html: rich(
              "That's the whole lake, kid. You can find the key exchange in `ssh -v`, `openssl s_client` and `curl -v`, tell hybrid from classical, know what Pcap can harvest, and hunt down the pins that keep a server classical. The big strategy game is next: *Licence to KEM*.",
            ).replace(/\*([^*]+)\*/g, "<em>$1</em>"),
          })
        : null,
      won
        ? h(
            "div",
            { class: "note" },
            h("div", { class: "label", text: `FIELD NOTE: ${this.hole.fieldNote.title.toUpperCase()}` }),
            h("pre", { text: `$ ${this.hole.fieldNote.command}` }),
            richEl("div", this.hole.fieldNote.text),
            h("div", { style: "margin-top:6px" }, copy),
          )
        : null,
      h("div", { class: "actions" }, ...buttons),
    );
    app.stage.ui.append(panel);
    if (won) {
      starsEl.querySelectorAll(".on").forEach((_s, i) => window.setTimeout(() => sfx("star"), 300 + i * 200));
    }
    this.cardKeys = (e) => {
      if (e.key === "Enter" && won && next >= 0) app.go(new FishingScreen(app, next));
      else if (e.key === "Enter" || e.key === "r" || e.key === "R") app.go(new FishingScreen(app, this.index, true));
      else if (e.key === "m" || e.key === "M" || e.key === "Escape") app.go(new MapScreen(app, won && next >= 0 ? next : this.index));
      else if (e.key === "l" || e.key === "L") void openLog(app);
      else return false;
      return true;
    };
  }

  private togglePause(): void {
    if (this.pauseEl) {
      this.pauseEl.remove();
      this.pauseEl = null;
      this.paused = false;
      if (this.run.phase === "fishing" && !this.busy) this.resume();
      return;
    }
    this.paused = true;
    this.app.scene.fishing = false;
    this.app.scene.sharkOn = false;
    const app = this.app;
    this.pauseEl = h(
      "div",
      { class: "pause", role: "dialog" },
      h("h3", { text: "Paused" }),
      h("button", { class: "btn primary", onclick: () => this.togglePause(), html: "Resume <span class='key'>Esc</span>" }),
      this.speedButton(),
      h("button", { class: "btn", onclick: () => app.go(new FishingScreen(app, this.index, true)), text: "Restart hole" }),
      h("button", { class: "btn", onclick: () => void openLog(app), text: "Catch log" }),
      h("button", { class: "btn", onclick: () => app.go(new MapScreen(app, this.index)), text: "Back to the lake map" }),
    );
    app.stage.ui.append(this.pauseEl);
  }

  private speedButton(): HTMLButtonElement {
    const b = h("button", { class: "btn", title: "Slow fish give you twice the time to read each banner." });
    const render = () => (b.textContent = `Fish speed: ${this.app.progress.settings.calm ? "slow" : "normal"}`);
    b.addEventListener("click", () => {
      this.app.toggle("calm");
      render();
    });
    render();
    return b;
  }

  key(e: KeyboardEvent): void {
    if (this.pauseEl) {
      if (e.key === "Escape") this.togglePause();
      return;
    }
    if (this.cardKeys) {
      if (this.cardKeys(e)) e.preventDefault();
      return;
    }
    if (!this.hud.cmd.isConnected) return;
    switch (e.key) {
      case "ArrowUp":
      case "w":
      case "W":
        e.preventDefault();
        this.moveLane(-1);
        break;
      case "ArrowDown":
      case "s":
      case "S":
        e.preventDefault();
        this.moveLane(1);
        break;
      case "ArrowLeft":
      case "a":
      case "A":
        e.preventDefault();
        this.app.scene.hookX -= 36;
        break;
      case "ArrowRight":
      case "d":
      case "D":
        e.preventDefault();
        this.app.scene.hookX += 36;
        break;
      case " ":
      case "Enter":
        e.preventDefault();
        this.tryStrike();
        break;
      case "c":
      case "C":
        this.allClear();
        break;
      case "Escape":
        this.togglePause();
        break;
    }
  }

  pointer(type: "move" | "down", x: number, y: number): void {
    if (!this.canFish() || y < 186) return;
    const scene = this.app.scene;
    const lane = scene.laneAt(y);
    if (lane !== scene.hookLane && type === "move") sfx("move");
    scene.hookLane = lane;
    scene.hookX = x;
    if (type === "down") {
      // A click aims and strikes at once.
      scene.snapHook();
      this.tryStrike();
    }
  }
}
