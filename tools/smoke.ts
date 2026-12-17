// Plays every Hole in headless Chromium through the real screens: aims at the right lane, waits
// for the bite, strikes, answers every judgement right, and checks for three stars and no errors.
// Needs `npm run dev` (PORT, default 5173). Screenshots go to /tmp/opencode/gg-smoke-*.png.
import { chromium } from "playwright-core";

const port = process.env.PORT ?? "5173";
const base = `http://localhost:${port}/`;
const shots = process.env.SHOTS !== "0";
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? "/usr/bin/chromium-browser" });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors: string[] = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("crash", () => console.log("page crashed"));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Probe = {
  phase: string;
  cast: number;
  answer: number[];
  hookLane: number;
  hookX: number;
  biting: number | null;
  judge: number | null;
  card: boolean;
  results: boolean;
  stars: number;
  /** Client coordinates of the answer's banner centre, and its logical centre x. */
  target: { cx: number; cy: number; lx: number } | null;
};

async function probe(): Promise<Probe> {
  return page.evaluate(() => {
    // biome-ignore lint: dev hook
    const app = (window as any).__gg;
    const s = app.screen;
    const run = s?.run;
    const cast = run?.hole.casts[run.cast];
    const answer: number[] = [];
    if (cast) {
      // Re-derive the answer the same way the rules do, from the debug export.
      answer.push(...(window as any).__answers(cast));
    }
    const bite = app.scene.biting();
    let target = null;
    const f = answer.length ? app.scene.fishInLane(answer[0]) : undefined;
    if (f) {
      const r = app.stage.canvas.getBoundingClientRect();
      const lx = f.x + f.len / 2;
      const ly = app.scene.laneY(f.lane);
      target = { cx: r.left + (lx / 960) * r.width, cy: r.top + (ly / 540) * r.height, lx };
    }
    return {
      phase: run?.phase ?? "none",
      cast: run?.cast ?? -1,
      answer,
      hookLane: app.scene.hookLane,
      hookX: app.scene.hookX,
      target,
      biting: bite ? bite.lane : null,
      judge: run?.judge ? run.judge.answer : null,
      card: !!document.querySelector(".card"),
      results: !!document.querySelector(".results"),
      stars: document.querySelectorAll(".big-stars .on").length,
    };
  });
}

for (let hole = 1; hole <= 9; hole++) {
  await page.goto(`${base}?r=${hole}#fish/${hole}/play`);
  await page.waitForFunction(() => !!document.querySelector(".hud-cmd"));
  let guard = 0;
  let shot = false;
  while (guard++ < 4000) {
    const p = await probe();
    if (process.env.TRACE) console.log(hole, p.phase, p.cast, p.target ? Math.round(p.target.cx) : "-", p.card);
    if (p.results) break;
    if (p.phase === "feedback" && p.card) {
      if (shots && hole === 2 && p.cast === 0) {
        await page.screenshot({ path: `/tmp/opencode/gg-smoke-feedback.png` });
      }
      await page.keyboard.press("Enter");
      await sleep(60);
      continue;
    }
    if (p.phase === "judge" && p.card && p.judge !== null) {
      if (shots && !shot && hole === 5) {
        await page.screenshot({ path: `/tmp/opencode/gg-smoke-judge.png` });
        shot = true;
      }
      await page.keyboard.press(String(p.judge + 1));
      await sleep(60);
      continue;
    }
    if (p.phase === "done") {
      // Outro dialogue.
      await page.keyboard.press("Enter");
      await sleep(80);
      continue;
    }
    if (p.phase !== "fishing") {
      await sleep(50);
      continue;
    }
    if (p.answer.length === 0) {
      await page.keyboard.press("c");
      await sleep(80);
      continue;
    }
    const target = p.answer[0]!;
    if (hole % 2 === 0 && p.target) {
      // Mouse: click the banner.
      if (shots && hole === 2 && p.cast === 1) await page.mouse.move(p.target.cx, p.target.cy);
      if (shots && hole === 2 && p.cast === 1) await page.screenshot({ path: `/tmp/opencode/gg-smoke-aim.png` });
      await page.mouse.click(p.target.cx, p.target.cy);
      await sleep(1000);
      continue;
    }
    // Keyboard: lane, then along it, then strike.
    if (p.hookLane !== target) {
      await page.keyboard.press(p.hookLane < target ? "ArrowDown" : "ArrowUp");
      await sleep(30);
      continue;
    }
    if (p.biting === target) {
      if (shots && hole === 1 && p.cast === 0) await page.screenshot({ path: `/tmp/opencode/gg-smoke-bite.png` });
      await page.keyboard.press(" ");
      await sleep(1000);
      continue;
    }
    if (p.target) {
      await page.keyboard.press(p.hookX < p.target.lx ? "ArrowRight" : "ArrowLeft");
      await sleep(20);
      continue;
    }
    await sleep(100);
  }
  const p = await probe();
  if (!p.results || p.stars !== 3) {
    await page.screenshot({ path: `/tmp/opencode/gg-smoke-fail-${hole}.png` });
    throw new Error(`hole ${hole}: results=${p.results} stars=${p.stars} phase=${p.phase} cast=${p.cast}`);
  }
  if (shots && hole === 9) await page.screenshot({ path: `/tmp/opencode/gg-smoke-results.png` });
  console.log(`hole ${hole}: 3 stars`);
}

await page.goto(`${base}?r=lake#lake`);
await sleep(500);
if (shots) await page.screenshot({ path: `/tmp/opencode/gg-smoke-lake.png` });
await page.goto(`${base}?r=log#log`);
await sleep(500);
if (shots) await page.screenshot({ path: `/tmp/opencode/gg-smoke-log.png` });
await browser.close();
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log("smoke: all holes played, no errors");
