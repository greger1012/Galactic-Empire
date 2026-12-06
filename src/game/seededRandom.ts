/** Local LCG for forecasts and simulations — does not touch mandate-wide RNG. */
export class SeededRng {
  private state: number

  constructor(seed: number) {
    this.state = seed >>> 0 || 1
  }

  next(): number {
    this.state = (this.state * 1664525 + 1013904223) >>> 0
    return this.state / 0x100000000
  }

  fork(salt: number): SeededRng {
    const next = (this.state ^ (salt >>> 0)) >>> 0
    return new SeededRng(next || 1)
  }
}

export function runWithSeededRandom<T>(rng: SeededRng, fn: () => T): T {
  const previous = Math.random
  Math.random = () => rng.next()
  try {
    return fn()
  } finally {
    Math.random = previous
  }
}