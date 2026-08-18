// Captures the proof-of-implementation artifacts required by specs/proof.md
// from the built game, using the project-local Playwright.
//
//   node scripts/proof.mjs
//
// Produces proof/title.png, proof/gameplay.png, proof/game-over.png, and
// proof/rally.webm.

import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdirSync, readdirSync, copyFileSync, rmSync } from "node:fs";
import { join } from "node:path";

const server = spawn("node", ["scripts/serve.mjs", "dist", "8131"], { stdio: "ignore" });
await new Promise((r) => setTimeout(r, 800));

mkdirSync("proof", { recursive: true });
const tmp = "/tmp/opencode/proof-video";
rmSync(tmp, { recursive: true, force: true });
mkdirSync(tmp, { recursive: true });

const browser = await chromium.launch({ args: ["--no-sandbox"] });

// ---- Screenshots -----------------------------------------------------------

const shotCtx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await shotCtx.newPage();
await page.goto("http://localhost:8131/");
await page.waitForTimeout(500);

// Title menu on load.
await page.screenshot({ path: "proof/title.png" });

// A posed live rally: paddles, ball + trail, HUD, both obstacles.
await page.evaluate(() => {
  const c = window.__carom;
  c.reset({ seed: 21 });
  c.startMatch("versus");
  c.serve();
  c.setObstacleClock(0.62); // tilted obstacles for visual interest
  c.setPaddle("left", { cy: 250, vy: 0 });
  c.setPaddle("right", { cy: 470, vy: 0 });
  c.setBall(0, { x: 470, y: 300, vx: 640, vy: 170, spin: 260 });
  c.step(22);
});
await page.waitForTimeout(200);
await page.screenshot({ path: "proof/gameplay.png" });

// A finished match: winner + final score.
await page.evaluate(() => {
  const c = window.__carom;
  c.reset({ seed: 33 });
  c.startMatch("versus");
  c.setScore(10, 9);
  c.serve();
  c.setBall(0, { x: 1270, y: 360, vx: 600, vy: 0, spin: 0 });
  c.step(20);
});
await page.waitForTimeout(200);
await page.screenshot({ path: "proof/game-over.png" });

await shotCtx.close();

// ---- Rally video -----------------------------------------------------------

const videoCtx = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir: tmp, size: { width: 1280, height: 720 } },
});
const vpage = await videoCtx.newPage();
await vpage.goto("http://localhost:8131/");
await vpage.waitForTimeout(300);

const maxSpeed = await vpage.evaluate(async () => {
  const c = window.__carom;
  c.reset({ seed: 99 });
  c.startMatch("versus");
  c.serve();
  // Start the rally mid-flight at a lively pace so several paddle hits are
  // visible in a few seconds.
  c.setBall(0, { x: 900, y: 360, vx: -720, vy: 60, spin: 0 });

  let max = 0;
  let hits = 0;
  let prevSpeed = 0;
  const track = () => {
    const s = c.snapshot();
    if (s.screen === "playing") {
      const spd = s.ball.speed;
      if (spd > prevSpeed + 1) hits++; // a paddle hit raises speed
      prevSpeed = spd;
      max = Math.max(max, spd);
    }
    // Both paddles track the ball so the rally keeps going; the small
    // opposite offsets make it develop angles and wall bounces.
    const left = Math.min(665, Math.max(55, s.ball.y - 26));
    const right = Math.min(665, Math.max(55, s.ball.y + 26));
    c.setPaddle("left", { cy: left });
    c.setPaddle("right", { cy: right });
  };
  const id = setInterval(track, 16);
  c.setAutoStep(true); // run in real time

  await new Promise((r) => setTimeout(r, 8000));

  clearInterval(id);
  c.setAutoStep(false);
  return { max, hits };
});

await vpage.waitForTimeout(300);
await videoCtx.close();

const videoFile = readdirSync(tmp).find((f) => f.endsWith(".webm"));
if (!videoFile) throw new Error("No video recorded");
copyFileSync(join(tmp, videoFile), "proof/rally.webm");

console.log(`Wrote proof/title.png, proof/gameplay.png, proof/game-over.png, proof/rally.webm`);
console.log(`Rally: max speed ${maxSpeed.max.toFixed(0)} px/s across ~${maxSpeed.hits} paddle hits`);

await browser.close();
server.kill();
