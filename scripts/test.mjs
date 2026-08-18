import { chromium } from "playwright";
import { spawn } from "node:child_process";

const server = spawn("node", ["scripts/serve.mjs", "dist", "8123"], { stdio: "ignore" });
await new Promise((r) => setTimeout(r, 800));

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
page.on("pageerror", (e) => errors.push("PAGEERROR: " + e.message));

await page.goto("http://localhost:8123/");
await page.waitForTimeout(300);

const checks = await page.evaluate(() => {
  const c = window.__carom;
  const r = {};

  // 1. Serve angle within +/-30 deg, small vertical component, toward P1
  c.reset({ seed: 1 });
  c.startMatch("versus");
  c.serve();
  const s1 = c.snapshot().ball;
  c.reset({ seed: 2 });
  c.startMatch("versus");
  c.serve();
  const s2 = c.snapshot().ball;
  r.serveDiffersBySeed = s1.vx !== s2.vx || s1.vy !== s2.vy;
  r.serveSpeed = Math.abs(Math.hypot(s1.vx, s1.vy) - 520) < 0.5;
  r.serveTowardP1 = s1.vx < 0;
  const ang1 = Math.abs(Math.atan2(s1.vy, Math.abs(s1.vx))) * 180 / Math.PI;
  r.serveAngleOk = ang1 >= 5 - 0.1 && ang1 <= 30 + 0.1 && Math.abs(s1.vy) > 1;

  // 2. Spin curves the ball and decays
  c.reset({ seed: 5 });
  c.startMatch("versus");
  c.serve();
  c.setBall(0, { x: 640, y: 360, vx: 500, vy: 0, spin: 500 });
  c.step(30);
  const spun = c.snapshot().ball;
  r.spinCurved = spun.vy > 20; // positive spin curves downward (y grows)
  r.spinDecayed = Math.abs(spun.spin) < 500;

  // 3. Paddle hit: flips, 1.04x speed, spin imparted by paddle motion
  c.reset({ seed: 7 });
  c.startMatch("versus");
  c.serve();
  c.setPaddle("left", { cy: 360, vy: 0 });
  c.setBall(0, { x: 120, y: 360, vx: -520, vy: 0, spin: 0 });
  let hit = null;
  for (let i = 0; i < 40; i++) {
    c.step(1);
    const b = c.snapshot().ball;
    if (b.vx > 0 && hit === null) hit = b;
  }
  r.paddleHitFlips = !!hit && hit.vx > 0;
  r.paddleSpeedMult = !!hit && Math.abs(hit.speed - 520 * 1.04) < 1;

  c.reset({ seed: 9 });
  c.startMatch("versus");
  c.serve();
  c.setPaddle("left", { cy: 360, vy: -720 });
  c.setBall(0, { x: 80, y: 360, vx: -520, vy: 0, spin: 0 });
  hit = null;
  for (let i = 0; i < 40; i++) {
    c.step(1);
    const b = c.snapshot().ball;
    if (b.vx > 0 && hit === null) hit = b;
  }
  r.paddleSpinImparted = !!hit && Math.abs(hit.spin - (-720 * 0.85)) < 1.5;

  // 4. Scoring, deuce, win by two
  c.reset({ seed: 11 });
  c.startMatch("versus");
  c.setScore(10, 10);
  c.serve();
  c.setBall(0, { x: 1270, y: 360, vx: 600, vy: 0, spin: 0 });
  c.step(20);
  let snap = c.snapshot();
  r.scoreAfterPoint = snap.score.p1 === 11 && snap.score.p2 === 10;
  r.stillPlayingAfterDeuce = snap.screen === "countdown" && snap.winner === null;
  c.serve();
  c.setBall(0, { x: 1270, y: 360, vx: 600, vy: 0, spin: 0 });
  c.step(20);
  snap = c.snapshot();
  r.winByTwo = snap.winner === "left" && snap.score.p1 === 12;
  r.matchOverScreen = snap.screen === "matchover";

  // 5. Obstacle clock frozen under driver control, moves in normal play
  c.reset({ seed: 13 });
  c.startMatch("versus");
  c.step(120);
  r.obstacleFrozenUnderDriver = c.snapshot().obstacles[0].theta === 0;
  c.reset({ seed: 13 });
  c.press("Enter"); // SOLO (default selection) via real menu navigation
  c.step(120);
  r.obstacleMovesInNormalPlay = c.snapshot().obstacles[0].theta !== 0;
  r.modeSoloViaMenu = c.snapshot().mode === "solo";
  r.screenCountdown = c.snapshot().screen === "countdown";

  // 6. setObstacleClock poses obstacles
  c.reset({ seed: 15 });
  c.startMatch("versus");
  c.setObstacleClock(0.9);
  r.setObstacleClockPoses = Math.abs(c.snapshot().obstacles[0].theta - (60 * 0.9 * Math.PI / 180)) < 1e-9;

  // 7. Mute toggle
  c.reset({});
  r.muteInitiallyOff = c.snapshot().muted === false;
  c.press("KeyM");
  r.muteOn = c.snapshot().muted === true;
  c.press("KeyM");
  r.muteOff = c.snapshot().muted === false;

  // 8. Pause / resume
  c.reset({});
  c.startMatch("versus");
  c.press("Escape");
  r.paused = c.snapshot().screen === "paused";
  c.press("Escape");
  r.resumed = c.snapshot().screen === "countdown";

  // 9. Input injection moves paddles in normal play (via menu, no driver control)
  c.reset({});
  c.press("Enter"); // start versus? default is SOLO; use ArrowDown->versus
  c.reset({});
  c.press("ArrowDown"); // VERSUS
  c.press("Enter");
  c.keyDown("KeyW");
  c.step(10);
  r.p1MovesUp = c.snapshot().paddles.left.cy < 360;
  c.keyUp("KeyW");
  c.keyDown("ArrowDown");
  c.step(10);
  r.p2MovesDown = c.snapshot().paddles.right.cy > 360;
  c.keyUp("ArrowDown");

  // 10. Solo AI moves toward incoming ball
  c.reset({ seed: 17 });
  c.startMatch("solo");
  c.serve();
  c.setAiControl(true);
  c.setBall(0, { x: 300, y: 200, vx: 500, vy: 0, spin: 0 });
  c.step(20);
  r.aiMoved = c.snapshot().paddles.right.cy < 360;

  // 11. setBall only ball 0
  let threw = false;
  try { c.setBall(1, {}); } catch (e) { threw = true; }
  r.setBallIndexChecked = threw;

  return r;
});

console.log(JSON.stringify(checks, null, 2));
const fails = Object.entries(checks).filter(([, v]) => v === false);
console.log("\nFAILED:", fails.length ? fails.map(([k]) => k).join(", ") : "none");
console.log("CONSOLE ERRORS:", errors.length ? errors : "none");

await browser.close();
server.kill();
process.exit(fails.length ? 1 : 0);
