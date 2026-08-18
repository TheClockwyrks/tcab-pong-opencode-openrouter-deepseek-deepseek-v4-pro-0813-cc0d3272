// Seeded random number generator (mulberry32). Any randomness the game uses
// (the serve angle) runs through here so reseeding reproduces a scenario exactly.

export class Rng {
  private a: number;

  constructor(seed: number) {
    this.a = seed >>> 0;
  }

  /** A float in [0, 1). */
  next(): number {
    this.a |= 0;
    this.a = (this.a + 0x6d2b79f5) | 0;
    let t = Math.imul(this.a ^ (this.a >>> 15), 1 | this.a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** A float in [min, max). */
  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  /** -1 or 1, uniformly. */
  sign(): number {
    return this.next() < 0.5 ? -1 : 1;
  }
}

/** A random uint32 for an unseeded reset, so ordinary play has variety. */
export function randomSeed(): number {
  return Math.floor(Math.random() * 0xffffffff);
}
