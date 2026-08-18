// Carom's deterministic, render-free simulation core.
//
// The whole game state lives here and advances purely by stepping the fixed
// 120 Hz timestep. It never touches the canvas, requestAnimationFrame, wall
// clock, or the Web Audio API, so it can be driven and reproduced from code
// (see specs/instrumentation.md).

import {
  W,
  H,
  BALL_R,
  PADDLE_HALF_H,
  PADDLE_MIN_Y,
  PADDLE_MAX_Y,
  LEFT_PADDLE_X1,
  RIGHT_PADDLE_X0,
  LEFT_PADDLE_CX,
  RIGHT_PADDLE_CX,
  PADDLE_HALF_W,
  OBSTACLE_HW,
  OBSTACLE_HH,
  OBSTACLE_A_X,
  OBSTACLE_A_Y,
  OBSTACLE_B_X,
  OBSTACLE_B_Y,
  OBSTACLE_AMP,
  OBSTACLE_PERIOD,
  OBSTACLE_SPIN_DEG,
  SERVE_SPEED,
  SPEED_MULT,
  SPEED_CAP,
  SPIN_PADDLE_GAIN,
  SPIN_CLAMP,
  SPIN_HALF_LIFE,
  HUMAN_SPEED,
  AI_SPEED,
  AI_RETURN_SPEED,
  COUNTDOWN_TIME,
  SERVE_MIN_ANGLE_DEG,
  SERVE_MAX_ANGLE_DEG,
  WIN_SCORE,
  WIN_LEAD,
  TRAIL_TIME,
  AI_DEADZONE,
  AI_DELAY,
} from "./constants";
import { Rng, randomSeed } from "./rng";
import { isDown } from "./input";

export type Mode = "solo" | "versus";
export type Screen =
  | "title"
  | "howto"
  | "countdown"
  | "playing"
  | "paused"
  | "matchover";
export type Side = "left" | "right";

export interface BallState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  held: boolean;
}

export interface PaddleState {
  cy: number;
  vy: number;
}

export interface ObstacleState {
  cx: number;
  cy: number;
  theta: number; // radians
}

export type AudioEvent = "paddle" | "bounce" | "score" | "serve" | "win";

const DEG = Math.PI / 180;

function clamp(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v;
}

/** The live pose of both obstacles at obstacle-clock time `t`. */
export function obstaclePose(t: number): ObstacleState[] {
  const a = OBSTACLE_AMP * Math.sin((2 * Math.PI * t) / OBSTACLE_PERIOD);
  const theta = (OBSTACLE_SPIN_DEG * DEG * t) % (2 * Math.PI);
  return [
    { cx: OBSTACLE_A_X, cy: OBSTACLE_A_Y + a, theta },
    { cx: OBSTACLE_B_X, cy: OBSTACLE_B_Y - a, theta },
  ];
}

const AI_DELAY_SAMPLES = Math.max(1, Math.round(AI_DELAY / (1 / 120)));

export class Game {
  rng: Rng = new Rng(0);

  screen: Screen = "title";
  mode: Mode = "versus";
  score = { p1: 0, p2: 0 };
  winner: Side | null = null;
  muted = false;

  ball: BallState = { x: W / 2, y: H / 2, vx: 0, vy: 0, spin: 0, held: true };
  paddles: { left: PaddleState; right: PaddleState } = {
    left: { cy: H / 2, vy: 0 },
    right: { cy: H / 2, vy: 0 },
  };
  obstacles: ObstacleState[] = obstaclePose(0);

  obstacleClock = 0;
  countdownTimer = 0;
  receiver: Side = "left";
  simTime = 0;

  // Debug/automation control flags (managed by the API layer).
  driverControl = false;
  aiControl = false;

  menuIndex = 0;
  pausedFrom: Screen = "playing";

  trail: { x: number; y: number; t: number }[] = [];
  aiYHistory: number[] = [];
  private aiVy = 0;

  private audioEvents: AudioEvent[] = [];

  reset(seed?: number): void {
    this.rng = new Rng(seed === undefined ? randomSeed() : seed);
    this.screen = "title";
    this.mode = "versus";
    this.score = { p1: 0, p2: 0 };
    this.winner = null;
    this.ball = { x: W / 2, y: H / 2, vx: 0, vy: 0, spin: 0, held: true };
    this.paddles = {
      left: { cy: H / 2, vy: 0 },
      right: { cy: H / 2, vy: 0 },
    };
    this.obstacleClock = 0;
    this.obstacles = obstaclePose(0);
    this.countdownTimer = 0;
    this.receiver = "left";
    this.simTime = 0;
    this.driverControl = false;
    this.aiControl = false;
    this.menuIndex = 0;
    this.pausedFrom = "playing";
    this.trail = [];
    this.aiYHistory = [];
    this.aiVy = 0;
    this.audioEvents = [];
  }

  startMatch(mode: Mode): void {
    this.mode = mode;
    this.screen = "countdown";
    this.score = { p1: 0, p2: 0 };
    this.winner = null;
    this.obstacleClock = 0;
    this.obstacles = obstaclePose(0);
    this.receiver = "left";
    this.countdownTimer = COUNTDOWN_TIME;
    this.ball = { x: W / 2, y: H / 2, vx: 0, vy: 0, spin: 0, held: true };
    this.paddles = {
      left: { cy: H / 2, vy: 0 },
      right: { cy: H / 2, vy: 0 },
    };
    this.trail = [];
    this.aiYHistory = [];
    this.aiVy = 0;
    this.menuIndex = 0;
    this.pausedFrom = "playing";
  }

  /** Advance the live field by one fixed timestep. No-op on menu screens. */
  step(dt: number): void {
    if (this.screen !== "countdown" && this.screen !== "playing") return;

    // Obstacles move with the sim clock — unless a control operation has taken
    // over the paddles, which holds the obstacle clock for a known orientation.
    if (!this.driverControl) {
      this.obstacleClock += dt;
    }
    this.obstacles = obstaclePose(this.obstacleClock);

    this.updateAI();
    this.updatePaddles(dt);
    this.simTime += dt;

    if (this.screen === "countdown") {
      this.countdownTimer -= dt;
      if (this.countdownTimer <= 0) {
        this.serve();
      }
    } else {
      this.updateBall(dt);
    }
  }

  /** Launch the ball now (also used when the countdown elapses). */
  serve(): void {
    const b = this.ball;
    b.x = W / 2;
    b.y = H / 2;
    b.held = false;
    b.spin = 0;
    const angle = (SERVE_MIN_ANGLE_DEG + this.rng.next() * (SERVE_MAX_ANGLE_DEG - SERVE_MIN_ANGLE_DEG)) * DEG;
    const vertical = this.rng.sign();
    const dir = this.receiver === "left" ? -1 : 1;
    b.vx = dir * SERVE_SPEED * Math.cos(angle);
    b.vy = vertical * SERVE_SPEED * Math.sin(angle);
    this.trail = [];
    this.screen = "playing";
    this.audioEvents.push("serve");
  }

  setScore(p1: number, p2: number): void {
    this.score = { p1, p2 };
  }

  setPaddle(side: Side, state: { cy?: number; vy?: number }): void {
    const p = this.paddles[side];
    if (state.cy !== undefined) p.cy = state.cy;
    if (state.vy !== undefined) p.vy = state.vy;
  }

  setBall(state: { x?: number; y?: number; vx?: number; vy?: number; spin?: number }): void {
    const b = this.ball;
    if (state.x !== undefined) b.x = state.x;
    if (state.y !== undefined) b.y = state.y;
    if (state.vx !== undefined) b.vx = state.vx;
    if (state.vy !== undefined) b.vy = state.vy;
    if (state.spin !== undefined) b.spin = state.spin;
    b.held = false;
  }

  setObstacleClock(t: number): void {
    this.obstacleClock = t;
    this.obstacles = obstaclePose(t);
  }

  /** Drain queued sound cues (consumed by the render/controller layer). */
  drainAudio(): AudioEvent[] {
    const events = this.audioEvents;
    this.audioEvents = [];
    return events;
  }

  // ---- internals ----

  private updateAI(): void {
    if (this.mode !== "solo") {
      this.aiVy = 0;
      return;
    }
    this.aiYHistory.push(this.ball.y);
    if (this.aiYHistory.length > AI_DELAY_SAMPLES) this.aiYHistory.shift();

    const b = this.ball;
    let target: number;
    if (b.vx > 0) {
      // Ball incoming: track its y with a short reaction delay, ignoring spin.
      target = this.aiYHistory[0];
    } else {
      target = H / 2;
    }

    const cy = this.paddles.right.cy;
    const speed = b.vx > 0 ? AI_SPEED : AI_RETURN_SPEED;
    let vy = 0;
    if (target > cy + AI_DEADZONE) vy = speed;
    else if (target < cy - AI_DEADZONE) vy = -speed;
    this.aiVy = vy;
  }

  private updatePaddles(dt: number): void {
    const vyL = this.paddleVy("left");
    const vyR = this.paddleVy("right");
    this.paddles.left.vy = vyL;
    this.paddles.right.vy = vyR;
    this.paddles.left.cy = clamp(this.paddles.left.cy + vyL * dt, PADDLE_MIN_Y, PADDLE_MAX_Y);
    this.paddles.right.cy = clamp(this.paddles.right.cy + vyR * dt, PADDLE_MIN_Y, PADDLE_MAX_Y);
  }

  private paddleVy(side: Side): number {
    if (side === "left") {
      if (this.driverControl) return this.paddles.left.vy;
      return this.keyboardLeftVy();
    }
    // Right paddle.
    if (this.mode === "solo" && (!this.driverControl || this.aiControl)) {
      return this.aiVy;
    }
    if (this.driverControl) return this.paddles.right.vy;
    return this.keyboardRightVy();
  }

  private keyboardLeftVy(): number {
    const up = isDown("KeyW") || (this.mode === "solo" && isDown("ArrowUp"));
    const down = isDown("KeyS") || (this.mode === "solo" && isDown("ArrowDown"));
    if (up && !down) return -HUMAN_SPEED;
    if (down && !up) return HUMAN_SPEED;
    return 0;
  }

  private keyboardRightVy(): number {
    const up = isDown("ArrowUp");
    const down = isDown("ArrowDown");
    if (up && !down) return -HUMAN_SPEED;
    if (down && !up) return HUMAN_SPEED;
    return 0;
  }

  private updateBall(dt: number): void {
    const b = this.ball;

    // 1. Spin: lateral acceleration perpendicular to travel, |spin| px/s^2.
    const speed = Math.hypot(b.vx, b.vy);
    if (speed > 1e-6) {
      const px = -b.vy / speed;
      const py = b.vx / speed;
      b.vx += b.spin * px * dt;
      b.vy += b.spin * py * dt;
    }
    // Spin decays: halves in magnitude every SPIN_HALF_LIFE seconds.
    b.spin *= Math.pow(0.5, dt / SPIN_HALF_LIFE);

    // 2. Advance position.
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    // 3. Resolve collisions.
    this.collideWalls(b);
    this.collidePaddles(b);
    this.collideObstacles(b);

    // Trail bookkeeping.
    this.trail.push({ x: b.x, y: b.y, t: this.simTime });
    const horizon = this.simTime - TRAIL_TIME;
    while (this.trail.length && this.trail[0].t < horizon) this.trail.shift();

    // Scoring.
    if (b.x < 0) this.scorePoint("right");
    else if (b.x > W) this.scorePoint("left");
  }

  private collideWalls(b: BallState): void {
    if (b.y < BALL_R) {
      b.y = BALL_R;
      b.vy = Math.abs(b.vy);
      this.audioEvents.push("bounce");
    } else if (b.y > H - BALL_R) {
      b.y = H - BALL_R;
      b.vy = -Math.abs(b.vy);
      this.audioEvents.push("bounce");
    }
  }

  private collidePaddles(b: BallState): void {
    this.collidePaddle(b, "left");
    this.collidePaddle(b, "right");
  }

  private collidePaddle(b: BallState, side: Side): void {
    const p = this.paddles[side];
    const centerX = side === "left" ? LEFT_PADDLE_CX : RIGHT_PADDLE_CX;
    const halfW = PADDLE_HALF_W;

    // Closest point on the axis-aligned paddle rectangle.
    const cx = clamp(b.x, centerX - halfW, centerX + halfW);
    const cy = clamp(b.y, p.cy - PADDLE_HALF_H, p.cy + PADDLE_HALF_H);
    const dx = b.x - cx;
    const dy = b.y - cy;
    if (dx * dx + dy * dy >= BALL_R * BALL_R) return;

    // Only strike when moving toward the paddle's face.
    const toward = side === "left" ? b.vx < 0 : b.vx > 0;
    if (!toward) return;

    const offset = clamp((b.y - p.cy) / PADDLE_HALF_H, -1, 1);
    const theta = offset * 55 * DEG;
    const speed = Math.min(Math.hypot(b.vx, b.vy) * SPEED_MULT, SPEED_CAP);
    const dir = side === "left" ? 1 : -1;
    b.vx = dir * speed * Math.cos(theta);
    b.vy = speed * Math.sin(theta);

    b.spin = clamp(b.spin + p.vy * SPIN_PADDLE_GAIN, -SPIN_CLAMP, SPIN_CLAMP);

    b.x = side === "left" ? LEFT_PADDLE_X1 + BALL_R : RIGHT_PADDLE_X0 - BALL_R;
    this.audioEvents.push("paddle");
  }

  private collideObstacles(b: BallState): void {
    for (const o of this.obstacles) this.collideObstacle(b, o);
  }

  private collideObstacle(b: BallState, o: ObstacleState): void {
    const dx = b.x - o.cx;
    const dy = b.y - o.cy;
    const cos = Math.cos(o.theta);
    const sin = Math.sin(o.theta);

    // Into the obstacle's local frame (rotate by -theta).
    const lx = dx * cos + dy * sin;
    const ly = -dx * sin + dy * cos;

    const qx = clamp(lx, -OBSTACLE_HW, OBSTACLE_HW);
    const qy = clamp(ly, -OBSTACLE_HH, OBSTACLE_HH);
    const ddx = lx - qx;
    const ddy = ly - qy;
    const dist = Math.hypot(ddx, ddy);
    if (dist >= BALL_R) return;

    // Local contact normal.
    let nlx: number;
    let nly: number;
    if (dist > 1e-6) {
      nlx = ddx / dist;
      nly = ddy / dist;
    } else {
      // Center inside the rectangle: axis of least penetration.
      const penX = OBSTACLE_HW - Math.abs(lx);
      const penY = OBSTACLE_HH - Math.abs(ly);
      if (penX < penY) {
        nlx = lx < 0 ? -1 : 1;
        nly = 0;
      } else {
        nlx = 0;
        nly = ly < 0 ? -1 : 1;
      }
    }

    // World normal.
    const nx = nlx * cos - nly * sin;
    const ny = nlx * sin + nly * cos;

    // Reflect if moving into the surface; speed and spin unchanged.
    const dot = b.vx * nx + b.vy * ny;
    if (dot < 0) {
      b.vx -= 2 * dot * nx;
      b.vy -= 2 * dot * ny;
    }

    // Push out one radius off the contact face, in local then world frame.
    const newLx = qx + nlx * BALL_R;
    const newLy = qy + nly * BALL_R;
    b.x = o.cx + (newLx * cos - newLy * sin);
    b.y = o.cy + (newLx * sin + newLy * cos);
    this.audioEvents.push("bounce");
  }

  private scorePoint(scoringSide: Side): void {
    if (scoringSide === "left") this.score.p1++;
    else this.score.p2++;
    this.receiver = scoringSide === "left" ? "right" : "left";
    this.audioEvents.push("score");

    const { p1, p2 } = this.score;
    const leader: Side = p1 >= p2 ? "left" : "right";
    if (Math.max(p1, p2) >= WIN_SCORE && Math.abs(p1 - p2) >= WIN_LEAD) {
      this.winner = leader;
      this.screen = "matchover";
      this.ball = { x: W / 2, y: H / 2, vx: 0, vy: 0, spin: 0, held: true };
      this.trail = [];
      this.audioEvents.push("win");
      return;
    }

    this.ball = { x: W / 2, y: H / 2, vx: 0, vy: 0, spin: 0, held: true };
    this.trail = [];
    this.countdownTimer = COUNTDOWN_TIME;
    this.screen = "countdown";
  }
}
