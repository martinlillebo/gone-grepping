// The app: one stage, one lake, and the screen currently on top of it.
import { initAudio, playMusic, setMusic, setSound, sfx } from "../audio/audio.ts";
import { playlistFor } from "../audio/score.ts";
import { HOLES, SPECIES } from "../content/index.ts";
import { emptyProgress, parseProgress, type Progress } from "../game/progress.ts";
import { cornerToggles } from "./corner.ts";
import { LakeScene } from "./scene.ts";
import { Stage } from "./stage.ts";

export interface Screen {
  enter(): void;
  exit(): void;
  key?(e: KeyboardEvent): void;
  pointer?(type: "move" | "down", x: number, y: number): void;
  update?(dt: number): void;
}

const SAVE_KEY = "gone-grepping/v1";

export class App {
  readonly stage: Stage;
  readonly scene = new LakeScene();
  readonly holes = HOLES;
  readonly species = SPECIES;
  progress: Progress;
  private screen: Screen | null = null;
  /** A modal (pause, Catch log) that takes keys before the screen. */
  modal: ((e: KeyboardEvent) => void) | null = null;
  private last = performance.now();

  constructor(parent: HTMLElement) {
    this.stage = new Stage(parent);
    this.progress = this.load();
    this.scene.calm = this.progress.settings.calm;
    this.scene.reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    setSound(this.progress.settings.sound);
    setMusic(this.progress.settings.music);

    const gesture = () => initAudio();
    window.addEventListener("keydown", gesture, { once: true });
    window.addEventListener("pointerdown", gesture, { once: true });

    window.addEventListener("keydown", (e) => {
      if (e.repeat && !["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "w", "s", "a", "d"].includes(e.key)) return;
      // A focused button handles Enter and Space itself.
      if ((e.key === "Enter" || e.key === " ") && document.activeElement instanceof HTMLButtonElement) return;
      if (this.modal) this.modal(e);
      else this.screen?.key?.(e);
    });
    const canvas = this.stage.canvas;
    canvas.addEventListener("pointermove", (e) => {
      if (this.modal) return;
      const p = this.stage.toLogical(e.clientX, e.clientY);
      this.screen?.pointer?.("move", p.x, p.y);
    });
    canvas.addEventListener("pointerdown", (e) => {
      if (this.modal) return;
      const p = this.stage.toLogical(e.clientX, e.clientY);
      this.screen?.pointer?.("down", p.x, p.y);
    });
    requestAnimationFrame((t) => this.frame(t));
  }

  go(screen: Screen): void {
    this.screen?.exit();
    this.modal = null;
    this.stage.ui.replaceChildren();
    this.screen = screen;
    screen.enter();
    this.stage.ui.append(cornerToggles(this));
  }

  private frame(t: number): void {
    const dt = Math.min(0.05, (t - this.last) / 1000);
    this.last = t;
    this.screen?.update?.(dt);
    this.scene.update(dt);
    const ctx = this.stage.begin();
    this.scene.draw(ctx);
    requestAnimationFrame((n) => this.frame(n));
  }

  private load(): Progress {
    try {
      return parseProgress(localStorage.getItem(SAVE_KEY));
    } catch {
      return emptyProgress();
    }
  }

  save(p: Progress): void {
    this.progress = p;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(p));
    } catch {
      // Private mode: progress lasts for this visit only.
    }
  }

  toggle(setting: "sound" | "music" | "calm"): boolean {
    const p = structuredClone(this.progress);
    p.settings[setting] = !p.settings[setting];
    this.save(p);
    if (setting === "sound") setSound(p.settings.sound);
    if (setting === "music") setMusic(p.settings.music);
    if (setting === "calm") this.scene.calm = p.settings.calm;
    sfx("select");
    return p.settings[setting];
  }

  /** Music for a place: the title and map, a Hole (by index), or the Q-Day drill. */
  music(place: "title" | "boss" | number): void {
    playMusic(playlistFor(place));
  }
}
