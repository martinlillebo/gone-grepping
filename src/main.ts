import "@fontsource/vt323";
import "@fontsource/press-start-2p";
import "./ui/styles.css";

import { answers } from "./game/ask.ts";
import type { Cast } from "./game/types.ts";
import { App } from "./ui/app.ts";
import { FishingScreen } from "./ui/screens/fishing.ts";
import { openLog } from "./ui/screens/log.ts";
import { MapScreen } from "./ui/screens/map.ts";
import { TitleScreen } from "./ui/screens/title.ts";

async function boot(): Promise<void> {
  // Canvas text needs the fonts loaded before the first banner is measured.
  await Promise.all([document.fonts.load('19px "VT323"'), document.fonts.load('10px "Press Start 2P"')]).catch(() => undefined);
  const app = new App(document.getElementById("app")!);
  if (import.meta.env.DEV) {
    // Hooks for tools/smoke.ts.
    const w = window as unknown as { __gg: App; __answers: (c: Cast) => number[] };
    w.__gg = app;
    w.__answers = (c) => answers(app.species, c);
  }
  const route = import.meta.env.DEV ? location.hash.replace(/^#\/?/, "").split("/") : [];
  const [name, arg, sub] = route;
  const n = Math.max(0, Math.min(app.holes.length - 1, Number(arg ?? 1) - 1));
  if (name === "lake") app.go(new MapScreen(app));
  else if (name === "fish") app.go(new FishingScreen(app, n, sub === "play"));
  else if (name === "log") {
    app.go(new TitleScreen(app));
    void openLog(app);
  } else app.go(new TitleScreen(app));
}

void boot();
