export interface GridPoint {
  x: number;
  y: number;
}

export class GridAStar {
  public readonly width: number;
  public readonly height: number;
  private solid: Uint8Array;

  constructor(width = 17, height = 11) {
    this.width = width;
    this.height = height;
    this.solid = new Uint8Array(width * height);
  }

  public isInBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  public isPointSolid(x: number, y: number): boolean {
    if (!this.isInBounds(x, y)) return true;
    return this.solid[y * this.width + x] === 1;
  }

  public setPointSolid(x: number, y: number, value: boolean): void {
    if (!this.isInBounds(x, y)) return;
    this.solid[y * this.width + x] = value ? 1 : 0;
  }

  public clearAll(): void {
    this.solid.fill(0);
  }

  /**
   * 4-directional A* matching Godot arena.gd DIAGONAL_MODE_NEVER.
   * Returns path [start, ..., goal] or [] if unreachable.
   */
  public findPath(start: GridPoint, goal: GridPoint): GridPoint[] {
    if (!this.isInBounds(start.x, start.y) || !this.isInBounds(goal.x, goal.y)) {
      return [];
    }
    if (start.x === goal.x && start.y === goal.y) {
      return [{ x: start.x, y: start.y }];
    }

    const total = this.width * this.height;
    const goalWasSolid = this.isPointSolid(goal.x, goal.y);
    if (goalWasSolid) this.setPointSolid(goal.x, goal.y, false);

    const gScore = new Int32Array(total).fill(0x7fffffff);
    const fScore = new Int32Array(total).fill(0x7fffffff);
    const cameFrom = new Int32Array(total).fill(-1);
    const closed = new Uint8Array(total);

    const startIdx = start.y * this.width + start.x;
    const goalIdx = goal.y * this.width + goal.x;

    gScore[startIdx] = 0;
    fScore[startIdx] = Math.abs(goal.x - start.x) + Math.abs(goal.y - start.y);

    const open: number[] = [startIdx];
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];

    let found = false;
    while (open.length > 0) {
      let bestPos = 0;
      let current = open[0];
      let bestF = fScore[current];
      for (let i = 1; i < open.length; i++) {
        const idx = open[i];
        if (fScore[idx] < bestF) {
          bestF = fScore[idx];
          current = idx;
          bestPos = i;
        }
      }

      if (current === goalIdx) {
        found = true;
        break;
      }

      open.splice(bestPos, 1);
      closed[current] = 1;

      const cx = current % this.width;
      const cy = Math.floor(current / this.width);

      for (const [dx, dy] of dirs) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (!this.isInBounds(nx, ny) || this.isPointSolid(nx, ny)) continue;

        const nIdx = ny * this.width + nx;
        if (closed[nIdx] === 1) continue;

        const tentativeG = gScore[current] + 1;
        if (tentativeG < gScore[nIdx]) {
          cameFrom[nIdx] = current;
          gScore[nIdx] = tentativeG;
          fScore[nIdx] = tentativeG + Math.abs(goal.x - nx) + Math.abs(goal.y - ny);
          if (!open.includes(nIdx)) {
            open.push(nIdx);
          }
        }
      }
    }

    if (goalWasSolid) this.setPointSolid(goal.x, goal.y, true);

    if (!found) return [];

    const path: GridPoint[] = [];
    let cur = goalIdx;
    while (cur !== -1) {
      path.push({ x: cur % this.width, y: Math.floor(cur / this.width) });
      if (cur === startIdx) break;
      cur = cameFrom[cur];
    }
    path.reverse();
    return path;
  }
}
