// Shared geometry, palette, and tuning constants for Carom.
// All positions and sizes are logical pixels on a fixed 1280x720 play area.

export const W = 1280;
export const H = 720;

// Fixed simulation timestep (120 Hz).
export const DT = 1 / 120;

export const COLORS = {
  bg: "#0b0e14",
  p1: "#3ae7c4",
  p2: "#ff5c8a",
  ball: "#f2f5f7",
  obstacle: "#ffb454",
  net: "#243044",
  text: "#e6edf3",
  textDim: "#8a94a6",
};

// System monospace stack — no web fonts, renders identically offline.
export const FONT =
  '"ui-monospace", "SFMono-Regular", "Menlo", "Monaco", "Consolas", "Liberation Mono", "Courier New", monospace';

// Ball
export const BALL_R = 11;

// Paddles
export const PADDLE_W = 16;
export const PADDLE_H = 110;
export const PADDLE_HALF_H = 55;
export const LEFT_PADDLE_X0 = 48;
export const LEFT_PADDLE_X1 = 64;
export const RIGHT_PADDLE_X0 = 1216;
export const RIGHT_PADDLE_X1 = 1232;
export const LEFT_PADDLE_CX = 56;
export const RIGHT_PADDLE_CX = 1224;
export const PADDLE_HALF_W = 8;
export const PADDLE_MIN_Y = 55;
export const PADDLE_MAX_Y = 665;

// Speeds (px/s)
export const HUMAN_SPEED = 720;
export const AI_SPEED = 560;
export const AI_RETURN_SPEED = 320;
export const SERVE_SPEED = 520;
export const SPEED_MULT = 1.04;
export const SPEED_CAP = 980;

// Spin
export const SPIN_PADDLE_GAIN = 0.85;
export const SPIN_CLAMP = 900;
export const SPIN_HALF_LIFE = 0.8;

// Obstacles
export const OBSTACLE_W = 20;
export const OBSTACLE_H = 140;
export const OBSTACLE_HW = 10;
export const OBSTACLE_HH = 70;
export const OBSTACLE_A_X = 490;
export const OBSTACLE_A_Y = 220;
export const OBSTACLE_B_X = 790;
export const OBSTACLE_B_Y = 500;
export const OBSTACLE_AMP = 80;
export const OBSTACLE_PERIOD = 3.6;
export const OBSTACLE_SPIN_DEG = 60; // deg/s

// Serve / countdown
export const COUNTDOWN_TIME = 1.0;
export const SERVE_MIN_ANGLE_DEG = 5;
export const SERVE_MAX_ANGLE_DEG = 30;

// Win condition
export const WIN_SCORE = 11;
export const WIN_LEAD = 2;

// Trail
export const TRAIL_TIME = 0.15;

// AI
export const AI_DEADZONE = 10;
export const AI_DELAY = 0.12;
