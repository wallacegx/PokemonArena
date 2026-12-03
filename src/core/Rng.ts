export class SeededRng {
  private state: number;
  public readonly seed: number;

  constructor(seed?: number) {
    const initial =
      seed && seed !== 0
        ? seed >>> 0
        : ((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0) || 1;
    this.seed = initial;
    this.state = initial;
  }

  public next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  public rangeFloat(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  public rangeInt(min: number, max: number): number {
    const lo = Math.ceil(min);
    const hi = Math.floor(max);
    return Math.floor(this.next() * (hi - lo + 1)) + lo;
  }

  public pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.next() * items.length)];
  }
}
