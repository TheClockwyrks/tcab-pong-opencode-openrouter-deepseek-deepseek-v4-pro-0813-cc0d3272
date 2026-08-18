# Carom

A neon, top-down paddle duel that runs entirely in the browser. Two paddles
face each other across a dark field while a ball ricochets between them, off
the top and bottom walls, and off a pair of **live, spinning obstacles** in the
middle. A player scores when the ball passes the far edge behind their
opponent's paddle. First to 11 (win by 2) takes the match.

Carom is a duel of angles. Its defining mechanic is **spin**: swiping your
paddle at the moment it strikes the ball curves the ball's flight afterward, so
skilled play is about shaping the ball's path rather than simply blocking it.
The moving, rotating obstacles turn the open field into a bank-shot puzzle.

## Requirements

- Node.js and npm (no other toolchain).
- No backend, no network calls at runtime, no API keys, no assets — everything
  (graphics, sound) is drawn and synthesized in code.

## Install

```sh
npm ci
```

## Run in development

```sh
npm run dev
```

This starts an esbuild watch server (http://localhost:8000) that serves the
game and rebuilds on save.

## Production build

```sh
npm run build
```

This bundles the game into `dist/` (an `index.html` plus the compiled script),
which can be served as-is by any static file server.

## Controls

### Menus (title, pause, match over)

| Key | Action |
| --- | --- |
| `Up` / `Down` or `W` / `S` | Move selection |
| `Enter` or `Space` | Confirm |
| `Esc` | Back |

### Playing

| Mode | Player 1 (left) | Player 2 (right) |
| --- | --- | --- |
| Solo | `W`/`S` or `Up`/`Down` | AI opponent |
| Versus | `W`/`S` | `Up`/`Down` |

- `Esc` or `P` — pause (any time in a match).
- `M` — mute / unmute (any screen).

## How to play

Move your paddle to block and return the ball. **Swipe the paddle as you hit
the ball** to put spin on it and curve its flight around the obstacles. Bounce
the ball off the spinning obstacles to open up bank-shot angles, and send it
past your opponent's goal edge to score.

## Debug and automation API

The game exposes `window.__carom` for scripting and inspection, plus a
read-only debug overlay toggled with the backtick (`` ` ``) key. The API
(`reset`, `step`, `setAutoStep`, `snapshot`, `startMatch`, `serve`, `setScore`,
`setPaddle`, `setBall`, `setAiControl`, `setObstacleClock`, `keyDown`/`keyUp`/
`press`) is backed by a deterministic, fixed-120 Hz, render-free simulation.
See `specs/instrumentation.md` for the full contract.

## Scripts

- `scripts/proof.mjs` — regenerates the `proof/` screenshots and rally clip.
- `scripts/test.mjs` — automated checks (determinism, physics, navigation).

## Layout

- `src/` — the game (simulation core, rendering, audio, input, API).
- `specs/` — the build specification.
- `proof/` — captured screenshots and a rally clip.
- `reference/` — illustrative reference screenshots.
