// Carom bootstrap: canvas setup, resize/letterboxing, and the animation loop.

import { W, H, COLORS, DT } from "./constants";
import { Controller } from "./controller";
import { render } from "./render";
import { installApi } from "./api";
import { clock } from "./clock";

const canvas = document.getElementById("game") as HTMLCanvasElement;
const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;

const controller = new Controller();

function resize(): void {
  const dpr = window.devicePixelRatio || 1;
  const cw = window.innerWidth;
  const ch = window.innerHeight;
  canvas.width = Math.max(1, Math.round(cw * dpr));
  canvas.height = Math.max(1, Math.round(ch * dpr));
  canvas.style.width = cw + "px";
  canvas.style.height = ch + "px";
}

window.addEventListener("resize", resize);
resize();

window.addEventListener("keydown", (e) => {
  const handled = [
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "Space",
    "Enter",
    "Escape",
  ].includes(e.code);
  if (handled) e.preventDefault();
  controller.onKeyDown(e.code, e.repeat);
});

window.addEventListener("keyup", (e) => {
  controller.onKeyUp(e.code);
});

let accumulator = 0;
let lastTime = performance.now();
let rafId = 0;

function frame(now: number): void {
  const dtReal = Math.min((now - lastTime) / 1000, 0.1);
  lastTime = now;
  controller.ambient += dtReal;

  const wasAuto = clock.autoStep;
  if (clock.autoStep) {
    accumulator += dtReal;
    if (accumulator > 0.25) accumulator = 0.25; // avoid the spiral of death
    while (accumulator >= DT) {
      controller.game.step(DT);
      accumulator -= DT;
    }
  }
  controller.flushAudio(wasAuto);

  const dpr = window.devicePixelRatio || 1;
  const cw = canvas.width / dpr;
  const ch = canvas.height / dpr;
  const scale = Math.min(cw / W, ch / H);
  const ox = (cw - W * scale) / 2;
  const oy = (ch - H * scale) / 2;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);

  render(ctx, controller.game, controller.debug, controller.ambient);

  rafId = requestAnimationFrame(frame);
}

rafId = requestAnimationFrame(frame);

installApi(controller.game, (code) => controller.onKeyDown(code), (code) => controller.onKeyUp(code));
