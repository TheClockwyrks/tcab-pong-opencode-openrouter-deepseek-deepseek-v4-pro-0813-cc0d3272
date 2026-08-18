// Keyboard held-state singleton. Both the real keyboard and the injected
// `__carom` input operations flow through the same handlers, which set these.

const held = new Set<string>();

export function isDown(code: string): boolean {
  return held.has(code);
}

export function setDown(code: string): void {
  held.add(code);
}

export function setUp(code: string): void {
  held.delete(code);
}
