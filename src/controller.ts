// Input controller: routes real and injected keyboard input through the game's
// actual key bindings, and owns navigation between screens.

import { Game, Mode } from "./sim";
import { setDown, setUp } from "./input";
import * as audio from "./audio";

export class Controller {
  readonly game = new Game();
  debug = false;
  ambient = 0; // wall-clock time for decorative (menu) animation only

  constructor() {
    this.game.reset();
  }

  onKeyDown(code: string, repeat = false): void {
    setDown(code);
    audio.unlock();
    if (repeat) return;
    this.dispatch(code);
  }

  onKeyUp(code: string): void {
    setUp(code);
  }

  /** Convenience tap: down then up. */
  press(code: string): void {
    this.onKeyDown(code);
    this.onKeyUp(code);
  }

  private dispatch(code: string): void {
    const g = this.game;

    if (code === "KeyM") {
      g.muted = !g.muted;
      audio.setMuted(g.muted);
      return;
    }
    if (code === "Backquote") {
      this.debug = !this.debug;
      return;
    }

    switch (g.screen) {
      case "title":
        this.titleKey(code);
        break;
      case "howto":
        if (code === "Escape" || code === "Enter" || code === "Space") {
          g.screen = "title";
          g.menuIndex = 0;
        }
        break;
      case "countdown":
      case "playing":
        if (code === "Escape" || code === "KeyP") {
          g.pausedFrom = g.screen;
          g.screen = "paused";
          g.menuIndex = 0;
        }
        break;
      case "paused":
        this.pauseKey(code);
        break;
      case "matchover":
        this.matchOverKey(code);
        break;
    }
  }

  private move(code: string): number {
    if (code === "ArrowUp" || code === "KeyW") return -1;
    if (code === "ArrowDown" || code === "KeyS") return 1;
    return 0;
  }

  private titleKey(code: string): void {
    const g = this.game;
    const d = this.move(code);
    if (d !== 0) {
      g.menuIndex = (g.menuIndex + d + 3) % 3;
      return;
    }
    if (code === "Enter" || code === "Space") {
      if (g.menuIndex === 0) this.startFromMenu("solo");
      else if (g.menuIndex === 1) this.startFromMenu("versus");
      else {
        g.screen = "howto";
        g.menuIndex = 0;
      }
    }
  }

  private pauseKey(code: string): void {
    const g = this.game;
    const d = this.move(code);
    if (d !== 0) {
      g.menuIndex = (g.menuIndex + d + 3) % 3;
      return;
    }
    if (code === "Escape") {
      g.screen = g.pausedFrom;
      return;
    }
    if (code === "Enter" || code === "Space") {
      if (g.menuIndex === 0) {
        g.screen = g.pausedFrom;
      } else if (g.menuIndex === 1) {
        this.startFromMenu(g.mode);
      } else {
        g.screen = "title";
        g.menuIndex = 0;
      }
    }
  }

  private matchOverKey(code: string): void {
    const g = this.game;
    const d = this.move(code);
    if (d !== 0) {
      g.menuIndex = (g.menuIndex + d + 2) % 2;
      return;
    }
    if (code === "Enter" || code === "Space") {
      if (g.menuIndex === 0) this.startFromMenu(g.mode);
      else {
        g.screen = "title";
        g.menuIndex = 0;
      }
    }
  }

  /** Start a match exactly as choosing it from the menu would (normal play). */
  private startFromMenu(mode: Mode): void {
    this.game.startMatch(mode);
  }

  /** Play queued sound cues. Called by the animation loop each frame. */
  flushAudio(play: boolean): void {
    const events = this.game.drainAudio();
    if (!play || events.length === 0) return;
    for (const e of events) {
      switch (e) {
        case "paddle":
          audio.playPaddleHit();
          break;
        case "bounce":
          audio.playBounce();
          break;
        case "score":
          audio.playScore();
          break;
        case "serve":
          audio.playServe();
          break;
        case "win":
          audio.playWin();
          break;
      }
    }
  }
}
