import {
  HELD_ITEM_TEMPLATE_LIST,
  MAX_HELD_ITEM_LEVEL,
  type HeldItemInstance,
} from "../data/heldItems";
import type { BattleTowerPoolFile } from "../types/assets";
import { getGenForDex } from "./GameDatabase";
import { createHeldItemInstance } from "./HeldItemSystem";
import type { SeededRng } from "./Rng";

export const TOWER_MAX_FLOORS = 100;
export const TOWER_BOSS_EVERY = 5;
export const TOWER_MAX_ALLIES = 6;
export const TOWER_LEVEL_STEP = 10;
export const TOWER_QTY_DIVISOR = 10;
export const TOWER_BST_SIGMA = 0.16;
export const MAX_LEVEL_PER_GEN = 100;

export const TOWER_DROP_WEIGHTS: ReadonlyArray<{ offset: number; weight: number }> = [
  { offset: -2, weight: 5 },
  { offset: -1, weight: 25 },
  { offset: 0, weight: 40 },
  { offset: 1, weight: 25 },
  { offset: 2, weight: 5 },
];

export interface TowerEnemySpec {
  dexId: number;
  gen: number;
  level: number;
  isBoss: boolean;
}

export interface TowerRunSummary {
  startFloor: number;
  highestFloorCleared: number;
  floorsCleared: number;
  completedFloor100: boolean;
  droppedItems: HeldItemInstance[];
  newlyUnlockedFloor: number;
}

export function isTowerBossFloor(floor: number): boolean {
  return floor > 0 && floor % TOWER_BOSS_EVERY === 0;
}

export function rollTowerFloorLevel(floor: number, rng: SeededRng): number {
  return Math.max(1, floor * TOWER_LEVEL_STEP + rng.rangeInt(0, 9));
}

export function resolveTowerGenAndLevel(
  targetVirtualLevel: number,
  originGen: number,
  rng: SeededRng
): { gen: number; level: number } {
  const safeTarget = Math.max(1, Math.floor(targetVirtualLevel));
  const minGen = Math.max(1, Math.ceil(safeTarget / MAX_LEVEL_PER_GEN));
  const maxGen = Math.max(minGen, Math.floor((safeTarget - 1) / MAX_LEVEL_PER_GEN) + 1);
  const gen =
    originGen >= minGen && originGen <= maxGen
      ? originGen
      : rng.rangeInt(minGen, maxGen);
  const level = Math.max(1, safeTarget - (gen - 1) * MAX_LEVEL_PER_GEN);
  return { gen, level };
}

export function pickTowerSpeciesDex(
  floor: number,
  pool: BattleTowerPoolFile,
  rng: SeededRng
): number {
  if (pool.pool.length === 0 || pool.unique_bsts.length === 0) return 19;
  const clampedFloor = Math.max(1, Math.min(TOWER_MAX_FLOORS, floor));
  const centerPct = (clampedFloor - 1) / Math.max(1, TOWER_MAX_FLOORS - 1);

  // Reflected Box-Muller Gaussian around centerPct so rare surprises can still occur
  const u1 = Math.max(1e-7, rng.next());
  const u2 = rng.next();
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  let pct = centerPct + z * TOWER_BST_SIGMA;
  while (pct < 0 || pct > 1) {
    if (pct < 0) pct = -pct;
    if (pct > 1) pct = 2 - pct;
  }

  const bstIdx = Math.min(
    pool.unique_bsts.length - 1,
    Math.max(0, Math.round(pct * (pool.unique_bsts.length - 1)))
  );
  const chosenBst = pool.unique_bsts[bstIdx];
  const startIdx = pool.bst_start_index[String(chosenBst)] ?? 0;
  const endIdx =
    bstIdx + 1 < pool.unique_bsts.length
      ? (pool.bst_start_index[String(pool.unique_bsts[bstIdx + 1])] ?? pool.pool.length) - 1
      : pool.pool.length - 1;
  const chosenIdx = rng.rangeInt(startIdx, Math.max(startIdx, endIdx));
  return pool.pool[chosenIdx].dex_id;
}

export function buildTowerWaveEnemies(
  floor: number,
  aliveAlliesCount: number,
  pool: BattleTowerPoolFile,
  rng: SeededRng
): TowerEnemySpec[] {
  const alive = Math.max(1, aliveAlliesCount);
  const specs: TowerEnemySpec[] = [];

  const pushEnemy = (isBoss: boolean) => {
    const dexId = pickTowerSpeciesDex(floor, pool, rng);
    const targetVirtualLevel = rollTowerFloorLevel(floor, rng);
    const { gen, level } = resolveTowerGenAndLevel(
      targetVirtualLevel,
      getGenForDex(dexId),
      rng
    );
    specs.push({ dexId, gen, level, isBoss });
  };

  if (!isTowerBossFloor(floor)) {
    for (let i = 0; i < alive; i++) {
      pushEnemy(false);
    }
    return specs;
  }

  let bossCount = 1;
  let commonCount = 0;
  if (alive >= 6) {
    bossCount = 2;
    commonCount = 0;
  } else if (alive === 4 || alive === 5) {
    bossCount = 1;
    commonCount = alive - 3;
  }

  for (let i = 0; i < bossCount; i++) {
    pushEnemy(true);
  }
  for (let i = 0; i < commonCount; i++) {
    pushEnemy(false);
  }
  return specs;
}

export function calculateTowerDropQuantity(floorsCleared: number): number {
  const safe = Math.max(0, Math.floor(floorsCleared));
  if (safe <= 0) return 0;
  return Math.floor(safe / TOWER_QTY_DIVISOR) + 1;
}

export function calculateTowerDropCenter(highestFloorCleared: number): number {
  if (highestFloorCleared <= 0) return 0;
  let center = Math.floor(highestFloorCleared / TOWER_BOSS_EVERY) + 1;
  if (highestFloorCleared % TOWER_BOSS_EVERY === 0) {
    center += 1;
  }
  return center;
}

export function rollTowerDropLevel(highestFloorCleared: number, rng: SeededRng): number {
  const center = calculateTowerDropCenter(highestFloorCleared);
  const totalWeight = TOWER_DROP_WEIGHTS.reduce((acc, w) => acc + w.weight, 0);
  const roll = rng.next() * totalWeight;
  let sum = 0;
  let chosenOffset = 0;
  for (const w of TOWER_DROP_WEIGHTS) {
    sum += w.weight;
    if (roll <= sum) {
      chosenOffset = w.offset;
      break;
    }
  }
  return Math.max(0, Math.min(MAX_HELD_ITEM_LEVEL, center + chosenOffset));
}

export function generateTowerRewards(
  floorsCleared: number,
  highestFloorCleared: number,
  rng: SeededRng
): HeldItemInstance[] {
  const qty = calculateTowerDropQuantity(floorsCleared);
  const out: HeldItemInstance[] = [];
  for (let i = 0; i < qty; i++) {
    const level = rollTowerDropLevel(highestFloorCleared, rng);
    const tplIdx = rng.rangeInt(0, HELD_ITEM_TEMPLATE_LIST.length - 1);
    const tpl = HELD_ITEM_TEMPLATE_LIST[tplIdx];
    out.push(createHeldItemInstance(tpl.id, level));
  }
  return out;
}
