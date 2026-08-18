// The `window.__carom` debugging and automation API (specs/instrumentation.md).
// All operations route through the same Game/input systems normal play uses.

import { Game, Mode, Side } from "./sim";
import { clock } from "./clock";
import { DT } from "./constants";

export interface Snapshot {
  version: number;
  screen: string;
  mode: Mode;
  score: { p1: number; p2: number };
  winner: Side | null;
  muted: boolean;
  paddles: {
    left: { cy: number; vy: number };
    right: { cy: number; vy: number };
  };
  ball: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    speed: number;
    spin: number;
    held: boolean;
  };
  obstacles: Array<{ cx: number; cy: number; theta: number }>;
  simTime: number;
}

export function snapshot(game: Game): Snapshot {
  const b = game.ball;
  return {
    version: 1,
    screen: game.screen,
    mode: game.mode,
    score: { p1: game.score.p1, p2: game.score.p2 },
    winner: game.winner,
    muted: game.muted,
    paddles: {
      left: { cy: game.paddles.left.cy, vy: game.paddles.left.vy },
      right: { cy: game.paddles.right.cy, vy: game.paddles.right.vy },
    },
    ball: {
      x: b.x,
      y: b.y,
      vx: b.vx,
      vy: b.vy,
      speed: Math.hypot(b.vx, b.vy),
      spin: b.spin,
      held: b.held,
    },
    obstacles: game.obstacles.map((o) => ({ cx: o.cx, cy: o.cy, theta: o.theta })),
    simTime: game.simTime,
  };
}

export function installApi(
  game: Game,
  keyDown: (code: string) => void,
  keyUp: (code: string) => void,
): void {
  const api = {
    version: 1,

    reset(options?: { seed?: number }): void {
      game.reset(options?.seed);
      clock.setManual();
    },

    step(ticks: number): void {
      if (!Number.isInteger(ticks) || ticks < 0) {
        throw new Error(`__carom.step: ticks must be a non-negative integer (got ${ticks})`);
      }
      clock.setManual();
      for (let i = 0; i < ticks; i++) game.step(DT);
    },

    setAutoStep(enabled: boolean): void {
      clock.setAutoStep(enabled);
    },

    snapshot(): Snapshot {
      return snapshot(game);
    },

    startMatch(mode: Mode): void {
      game.driverControl = true;
      game.aiControl = false;
      game.startMatch(mode);
    },

    serve(): void {
      game.driverControl = true;
      game.serve();
    },

    setScore(p1: number, p2: number): void {
      game.driverControl = true;
      game.setScore(p1, p2);
    },

    setPaddle(side: Side, state: { cy?: number; vy?: number }): void {
      game.driverControl = true;
      game.setPaddle(side, state);
    },

    setBall(index: number, state: { x?: number; y?: number; vx?: number; vy?: number; spin?: number }): void {
      if (index !== 0) {
        throw new Error(`__carom.setBall: only ball index 0 exists (got ${index})`);
      }
      game.driverControl = true;
      game.setBall(state);
    },

    setAiControl(enabled: boolean): void {
      game.driverControl = true;
      game.aiControl = enabled;
    },

    setObstacleClock(t: number): void {
      game.driverControl = true;
      game.setObstacleClock(t);
    },

    keyDown(code: string): void {
      keyDown(code);
    },

    keyUp(code: string): void {
      keyUp(code);
    },

    press(code: string): void {
      keyDown(code);
      keyUp(code);
    },
  };

  (window as unknown as { __carom: unknown }).__carom = api;
}
