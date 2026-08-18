// Canvas 2D rendering for Carom. Draws in logical 1280x720 space; the caller
// (main.ts) sets the transform for scaling and letterboxing.

import { W, H, COLORS, FONT, BALL_R, PADDLE_W, PADDLE_H, OBSTACLE_W, OBSTACLE_H } from "./constants";
import { Game, obstaclePose, Screen } from "./sim";

function glow(color: string, blur: number): void {
  const c = glowCtx;
  c.shadowColor = color;
  c.shadowBlur = blur;
}

function clearGlow(): void {
  const c = glowCtx;
  c.shadowColor = "transparent";
  c.shadowBlur = 0;
}

// The active context for glow helpers — set at the top of render().
let glowCtx: CanvasRenderingContext2D;

function drawNet(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.strokeStyle = COLORS.net;
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 14]);
  ctx.beginPath();
  ctx.moveTo(W / 2, 0);
  ctx.lineTo(W / 2, H);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawWalls(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.strokeStyle = COLORS.net;
  ctx.lineWidth = 3;
  glow(COLORS.net, 8);
  ctx.beginPath();
  ctx.moveTo(0, 1.5);
  ctx.lineTo(W, 1.5);
  ctx.moveTo(0, H - 1.5);
  ctx.lineTo(W, H - 1.5);
  ctx.stroke();
  ctx.restore();
  clearGlow();
}

function drawPaddle(ctx: CanvasRenderingContext2D, cy: number, side: "left" | "right", color: string, alpha: number): void {
  const x = side === "left" ? 48 : 1216;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  glow(color, 22);
  roundRect(ctx, x, cy - PADDLE_H / 2, PADDLE_W, PADDLE_H, 8);
  ctx.fill();
  // Bright inner core for a stronger neon read.
  ctx.globalAlpha = alpha;
  clearGlow();
  ctx.fillStyle = color;
  roundRect(ctx, x + 2, cy - PADDLE_H / 2 + 6, PADDLE_W - 4, PADDLE_H - 12, 5);
  ctx.fill();
  ctx.restore();
  clearGlow();
}

function drawObstacle(ctx: CanvasRenderingContext2D, cx: number, cy: number, theta: number, alpha: number): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);
  ctx.rotate(theta);
  ctx.fillStyle = COLORS.obstacle;
  glow(COLORS.obstacle, 22);
  roundRect(ctx, -OBSTACLE_W / 2, -OBSTACLE_H / 2, OBSTACLE_W, OBSTACLE_H, 10);
  ctx.fill();
  clearGlow();
  ctx.fillStyle = COLORS.obstacle;
  roundRect(ctx, -OBSTACLE_W / 2 + 3, -OBSTACLE_H / 2 + 6, OBSTACLE_W - 6, OBSTACLE_H - 12, 6);
  ctx.fill();
  ctx.restore();
  clearGlow();
}

function drawTrail(ctx: CanvasRenderingContext2D, game: Game): void {
  const pts = game.trail;
  if (pts.length < 2) return;
  const n = pts.length;
  const maxW = BALL_R * 2;

  const left: Array<[number, number]> = [];
  const right: Array<[number, number]> = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(n - 1, i + 1)];
    let tx = next.x - prev.x;
    let ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;
    const nx = -ty;
    const ny = tx;
    const w = maxW * (i / (n - 1));
    left.push([p.x + nx * w * 0.5, p.y + ny * w * 0.5]);
    right.push([p.x - nx * w * 0.5, p.y - ny * w * 0.5]);
  }

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(left[0][0], left[0][1]);
  for (let i = 1; i < n; i++) ctx.lineTo(left[i][0], left[i][1]);
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
  ctx.closePath();

  const grad = ctx.createLinearGradient(pts[0].x, pts[0].y, pts[n - 1].x, pts[n - 1].y);
  grad.addColorStop(0, "rgba(242, 245, 247, 0)");
  grad.addColorStop(0.55, "rgba(242, 245, 247, 0.35)");
  grad.addColorStop(1, "rgba(242, 245, 247, 0.85)");
  ctx.fillStyle = grad;
  glow("rgba(242, 245, 247, 0.55)", 12);
  ctx.fill();
  ctx.restore();
  clearGlow();
}

function drawBall(ctx: CanvasRenderingContext2D, game: Game, pulse: number): void {
  const b = game.ball;
  ctx.save();
  ctx.fillStyle = COLORS.ball;
  glow(COLORS.ball, 20);
  ctx.beginPath();
  ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  clearGlow();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(b.x, b.y, BALL_R * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawScore(ctx: CanvasRenderingContext2D, game: Game): void {
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = COLORS.text;
  ctx.font = `76px ${FONT}`;
  glow(COLORS.text, 14);
  ctx.fillText(String(game.score.p1), 520, 40);
  ctx.fillText(String(game.score.p2), 760, 40);
  clearGlow();
  ctx.restore();
}

function drawModeLabel(ctx: CanvasRenderingContext2D, game: Game): void {
  ctx.save();
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = COLORS.textDim;
  ctx.font = `18px ${FONT}`;
  ctx.fillText(game.mode.toUpperCase(), 24, 24);
  ctx.restore();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function dimField(ctx: CanvasRenderingContext2D, game: Game, ambient: number): void {
  const poses = obstaclePose(ambient);
  const a = 0.5;
  drawNet(ctx);
  drawObstacle(ctx, poses[0].cx, poses[0].cy, poses[0].theta, a);
  drawObstacle(ctx, poses[1].cx, poses[1].cy, poses[1].theta, a);
  drawPaddle(ctx, H / 2, "left", COLORS.p1, a);
  drawPaddle(ctx, H / 2, "right", COLORS.p2, a);
  ctx.save();
  ctx.globalAlpha = a;
  drawBall(ctx, game, 0);
  ctx.restore();
}

function menuItem(
  ctx: CanvasRenderingContext2D,
  label: string,
  y: number,
  selected: boolean,
  size = 32,
): void {
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `${size}px ${FONT}`;
  if (selected) {
    ctx.fillStyle = COLORS.text;
    glow(COLORS.p1, 16);
    ctx.fillText(`> ${label} <`, W / 2, y);
  } else {
    ctx.fillStyle = COLORS.textDim;
    ctx.fillText(label, W / 2, y);
  }
  clearGlow();
  ctx.restore();
}

function drawTitle(ctx: CanvasRenderingContext2D, game: Game, ambient: number): void {
  dimField(ctx, game, ambient);
  ctx.fillStyle = "rgba(11, 14, 20, 0.55)";
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.fillStyle = COLORS.text;
  ctx.font = `bold 130px ${FONT}`;
  glow(COLORS.p1, 30);
  ctx.fillText("CAROM", W / 2, 210);
  clearGlow();

  ctx.fillStyle = COLORS.textDim;
  ctx.font = `26px ${FONT}`;
  ctx.fillText("N E O N   P A D D L E   D U E L", W / 2, 286);

  ctx.restore();

  menuItem(ctx, "SOLO", 386, game.menuIndex === 0);
  menuItem(ctx, "VERSUS", 450, game.menuIndex === 1);
  menuItem(ctx, "HOW TO PLAY", 514, game.menuIndex === 2);

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = COLORS.textDim;
  ctx.font = `16px ${FONT}`;
  ctx.fillText("UP / DOWN TO SELECT   ·   ENTER TO CONFIRM", W / 2, 636);
  ctx.restore();
}

function drawHowTo(ctx: CanvasRenderingContext2D, game: Game, ambient: number): void {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, W, H);
  drawNet(ctx);

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = COLORS.text;
  ctx.font = `bold 46px ${FONT}`;
  glow(COLORS.p1, 18);
  ctx.fillText("HOW TO PLAY", W / 2, 96);
  clearGlow();
  ctx.restore();

  const rows: Array<[string, string]> = [
    ["MOVE", "P1: W / S      P2: \u2191 / \u2193      (Solo: W/S or \u2191/\u2193)"],
    ["SPIN", "Swipe your paddle as you strike the ball"],
    ["", "to curve its flight around the obstacles."],
    ["BANK", "Bounce off the moving, spinning obstacles"],
    ["", "to open up impossible angles."],
    ["SCORE", "Send the ball past your opponent's goal."],
    ["WIN", "First to 11 points, win by 2."],
  ];

  ctx.save();
  ctx.font = `22px ${FONT}`;
  ctx.textBaseline = "middle";
  let y = 220;
  for (const [key, value] of rows) {
    if (key) {
      ctx.textAlign = "right";
      ctx.fillStyle = COLORS.p1;
      ctx.fillText(key, 400, y);
      ctx.textAlign = "left";
      ctx.fillStyle = COLORS.text;
      ctx.fillText(value, 440, y);
    } else {
      ctx.textAlign = "left";
      ctx.fillStyle = COLORS.textDim;
      ctx.fillText(value, 440, y);
    }
    y += 52;
  }
  ctx.restore();

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = COLORS.textDim;
  ctx.font = `16px ${FONT}`;
  ctx.fillText("ESC TO GO BACK", W / 2, 660);
  ctx.restore();
}

function drawCountdown(ctx: CanvasRenderingContext2D, game: Game): void {
  const remaining = Math.max(0, game.countdownTimer);
  const frac = remaining / 1.0;
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = COLORS.text;
  ctx.font = `30px ${FONT}`;
  glow(COLORS.ball, 14 + frac * 14);
  ctx.fillText("GET READY", W / 2, 470);
  clearGlow();
  ctx.restore();
}

function drawPause(ctx: CanvasRenderingContext2D, game: Game): void {
  ctx.fillStyle = "rgba(11, 14, 20, 0.72)";
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = COLORS.text;
  ctx.font = `bold 46px ${FONT}`;
  glow(COLORS.text, 18);
  ctx.fillText("PAUSED", W / 2, 230);
  clearGlow();
  ctx.restore();

  menuItem(ctx, "RESUME", 330, game.menuIndex === 0);
  menuItem(ctx, "RESTART", 394, game.menuIndex === 1);
  menuItem(ctx, "QUIT TO MENU", 458, game.menuIndex === 2);
}

function drawMatchOver(ctx: CanvasRenderingContext2D, game: Game): void {
  ctx.fillStyle = "rgba(11, 14, 20, 0.74)";
  ctx.fillRect(0, 0, W, H);

  const color = game.winner === "left" ? COLORS.p1 : COLORS.p2;
  const label =
    game.mode === "solo"
      ? game.winner === "left"
        ? "YOU WIN"
        : "CPU WINS"
      : game.winner === "left"
        ? "PLAYER 1 WINS"
        : "PLAYER 2 WINS";

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.font = `bold 66px ${FONT}`;
  glow(color, 30);
  ctx.fillText(label, W / 2, 240);
  clearGlow();

  ctx.fillStyle = COLORS.text;
  ctx.font = `40px ${FONT}`;
  ctx.fillText(`${game.score.p1}   \u2014   ${game.score.p2}`, W / 2, 330);
  ctx.restore();

  menuItem(ctx, "PLAY AGAIN", 420, game.menuIndex === 0);
  menuItem(ctx, "MENU", 484, game.menuIndex === 1);
}

function drawDebug(ctx: CanvasRenderingContext2D, game: Game): void {
  const b = game.ball;
  const f = (v: number): string => (Math.abs(v) < 1e-4 ? "0.00" : v.toFixed(2));
  const lines = [
    `screen ${game.screen}   mode ${game.mode}`,
    `score ${game.score.p1} - ${game.score.p2}   winner ${game.winner ?? "-"}   sim ${game.simTime.toFixed(2)}s`,
    `ball  x=${f(b.x)} y=${f(b.y)} vx=${f(b.vx)} vy=${f(b.vy)} spd=${f(Math.hypot(b.vx, b.vy))} spin=${f(b.spin)} held=${b.held}`,
    `p1    cy=${f(game.paddles.left.cy)} vy=${f(game.paddles.left.vy)}`,
    `p2    cy=${f(game.paddles.right.cy)} vy=${f(game.paddles.right.vy)}`,
    `obst  t=${game.obstacleClock.toFixed(2)}s`,
  ];

  ctx.save();
  ctx.font = `14px ${FONT}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  const lineH = 18;
  const w = 560;
  const h = lines.length * lineH + 12;
  ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
  ctx.fillRect(12, 12, w, h);
  ctx.strokeStyle = "rgba(138, 148, 166, 0.5)";
  ctx.lineWidth = 1;
  ctx.strokeRect(12, 12, w, h);
  ctx.fillStyle = COLORS.textDim;
  lines.forEach((line, i) => ctx.fillText(line, 20, 20 + i * lineH));
  ctx.restore();
}

export function render(
  ctx: CanvasRenderingContext2D,
  game: Game,
  debug: boolean,
  ambient: number,
): void {
  glowCtx = ctx;

  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, W, H);
  drawWalls(ctx);

  const screen: Screen = game.screen;
  const inMatch = screen === "countdown" || screen === "playing" || screen === "paused" || screen === "matchover";

  if (inMatch) {
    drawNet(ctx);
    for (const o of game.obstacles) drawObstacle(ctx, o.cx, o.cy, o.theta, 1);
    drawPaddle(ctx, game.paddles.left.cy, "left", COLORS.p1, 1);
    drawPaddle(ctx, game.paddles.right.cy, "right", COLORS.p2, 1);
    if (game.trail.length) drawTrail(ctx, game);
    drawBall(ctx, game, ambient);
    drawScore(ctx, game);
    drawModeLabel(ctx, game);
    if (screen === "countdown") drawCountdown(ctx, game);
    if (screen === "paused") drawPause(ctx, game);
    if (screen === "matchover") drawMatchOver(ctx, game);
  } else if (screen === "title") {
    drawTitle(ctx, game, ambient);
  } else if (screen === "howto") {
    drawHowTo(ctx, game, ambient);
  }

  if (debug) drawDebug(ctx, game);
}
