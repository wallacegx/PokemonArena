import type { PmdoMove } from "../types/assets";
import type { BattleUnitView } from "./BattleHooks";
import type { GridRangeSpec } from "./GameDatabase";
import type { GridPoint } from "./GridAStar";
import { getSingleTypeMultiplier } from "./TypeChart";

export interface ResolvedMoveHit {
  targets: BattleUnitView[];
  impactTiles: GridPoint[];
  impactCenter: GridPoint;
  dashDestination?: GridPoint;
  hitEnemiesCount: number;
  hitAlliesCount: number;
}

const IGNORE_DEF_ABILITIES = new Set(["Mold Breaker", "Turboblaze", "Teravolt"]);

function fallbackAlignmentFromTarget(targetName: string): number {
  switch (targetName) {
    case "ENEMIES":
      return 4;
    case "EVERYONE_EXCEPT_USER":
      return 6;
    case "EVERYONE":
      return 7;
    case "ALLIES":
      return 3;
    case "ALLIES_EXCEPT_USER":
      return 2;
    case "USER":
      return 1;
    default:
      return 4;
  }
}

export function getMoveTargetFlags(move: PmdoMove): { hitFlags: number; explosionFlags: number } {
  const hb = move.pmdo_hitbox;
  const fallback = fallbackAlignmentFromTarget(move.target);
  const hitFlags =
    typeof hb.target_alignments === "number" && hb.target_alignments > 0
      ? hb.target_alignments
      : fallback;
  const explosionFlags =
    typeof hb.explosion_target_alignments === "number" && hb.explosion_target_alignments > 0
      ? hb.explosion_target_alignments
      : hitFlags;
  return { hitFlags, explosionFlags };
}

export function moveHasFriendlyFire(move: PmdoMove): boolean {
  const { hitFlags, explosionFlags } = getMoveTargetFlags(move);
  const hasExpl = (move.pmdo_hitbox.explosion_range ?? 0) > 0;
  return (hitFlags & 2) !== 0 || (hasExpl && (explosionFlags & 2) !== 0);
}

export function isUnitImmuneToMove(
  attacker: BattleUnitView,
  target: BattleUnitView,
  move: PmdoMove,
  battleTimeSec = 0
): boolean {
  const atkMods = attacker.getHeldModifiers(battleTimeSec);
  const breakers = atkMods.immunityBreakers;

  let eff = 1.0;
  const seen = new Set<string>();
  for (const defType of target.types) {
    if (!defType || seen.has(defType)) continue;
    seen.add(defType);
    let single = getSingleTypeMultiplier(move.type, defType);
    if (single === 0) {
      const canScrappy =
        attacker.ability === "Scrappy" &&
        defType === "Ghost" &&
        (move.type === "Normal" || move.type === "Fighting");
      const canBreaker =
        (breakers[defType] ?? 0) > 0 &&
        ((defType === "Ghost" && (move.type === "Normal" || move.type === "Fighting")) ||
          (defType === "Flying" && move.type === "Ground") ||
          (defType === "Steel" && move.type === "Poison") ||
          (defType === "Ground" && move.type === "Electric") ||
          (defType === "Dark" && move.type === "Psychic") ||
          (defType === "Normal" && move.type === "Ghost") ||
          (defType === "Fairy" && move.type === "Dragon"));
      if (canScrappy || canBreaker) single = 1.0;
    }
    eff *= single;
  }
  if (eff === 0) return true;

  if (move.type === "Ground" && atkMods.ironBallBonusPct <= 0) {
    const airSec = target.getHeldModifiers(battleTimeSec).airBalloonDurationSec;
    if (airSec > 0 && battleTimeSec <= airSec) return true;
  }

  if (IGNORE_DEF_ABILITIES.has(attacker.ability)) return false;

  const defAb = target.ability;
  if (defAb === "Telepathy" && attacker.isAlly === target.isAlly && attacker.uniqueId !== target.uniqueId) {
    return true;
  }
  if (defAb === "Levitate" && move.type === "Ground" && atkMods.ironBallBonusPct <= 0) return true;
  if ((defAb === "Water Absorb" || defAb === "Dry Skin" || defAb === "Storm Drain") && move.type === "Water") {
    return true;
  }
  if ((defAb === "Volt Absorb" || defAb === "Lightning Rod" || defAb === "Motor Drive") && move.type === "Electric") {
    return true;
  }
  if (defAb === "Flash Fire" && move.type === "Fire") return true;
  if (defAb === "Sap Sipper" && move.type === "Grass") return true;
  if (defAb === "Wonder Guard" && eff < 2) return true;

  return false;
}

function matchesAlignment(attacker: BattleUnitView, candidate: BattleUnitView, flags: number): boolean {
  if (candidate.uniqueId === attacker.uniqueId) return (flags & 1) !== 0;
  if (candidate.isAlly === attacker.isAlly) return (flags & 2) !== 0;
  return (flags & 4) !== 0;
}

export interface ResolveHitboxParams {
  attacker: BattleUnitView;
  attackerPos?: GridPoint;
  primaryTarget: BattleUnitView;
  move: PmdoMove;
  spec: GridRangeSpec;
  allUnits: BattleUnitView[];
  isWalkable: (x: number, y: number) => boolean;
  isProjectilePassable?: (x: number, y: number) => boolean;
  gridWidth: number;
  gridHeight: number;
  battleTimeSec?: number;
  extraRadius?: number;
}

/**
 * Resolves PMDO move hitbox geometry, multi-target hits, friendly fire, explosions, and dashes.
 */
export function resolveMoveHitbox(params: ResolveHitboxParams): ResolvedMoveHit {
  const { attacker, primaryTarget, move, spec, allUnits, isWalkable, gridWidth, gridHeight } = params;
  const isProjPassable = params.isProjectilePassable ?? isWalkable;
  const ax = params.attackerPos?.x ?? attacker.gridX;
  const ay = params.attackerPos?.y ?? attacker.gridY;
  const tx = primaryTarget.gridX;
  const ty = primaryTarget.gridY;

  const hb = move.pmdo_hitbox;
  const { hitFlags, explosionFlags } = getMoveTargetFlags(move);
  const extraRad = Math.max(0, Math.min(2, params.extraRadius ?? 0));
  const baseExplRange = Math.max(0, Math.min(2, hb.explosion_range ?? 0));
  const explRange = baseExplRange > 0 ? Math.min(3, baseExplRange + extraRad) : 0;

  const unitAtMap = new Map<string, BattleUnitView>();
  for (const u of allUnits) {
    if (u.estaDerrotado) continue;
    const ux = u.uniqueId === attacker.uniqueId ? ax : u.gridX;
    const uy = u.uniqueId === attacker.uniqueId ? ay : u.gridY;
    unitAtMap.set(`${ux},${uy}`, u);
  }
  const getUnitAtSim = (x: number, y: number): BattleUnitView | undefined => unitAtMap.get(`${x},${y}`);

  const pickedMap = new Map<string, BattleUnitView>();
  const impactTileMap = new Map<string, GridPoint>();
  const addImpactTile = (x: number, y: number) => {
    impactTileMap.set(`${x},${y}`, { x, y });
  };
  const tryPickUnit = (u: BattleUnitView | undefined, flags: number): boolean => {
    if (!u || u.estaDerrotado) return false;
    if (!matchesAlignment(attacker, u, flags)) return false;
    pickedMap.set(u.uniqueId, u);
    const ux = u.uniqueId === attacker.uniqueId ? ax : u.gridX;
    const uy = u.uniqueId === attacker.uniqueId ? ay : u.gridY;
    addImpactTile(ux, uy);
    return true;
  };

  const applyExplosionAt = (cx: number, cy: number) => {
    const r = explRange > 0 ? explRange : extraRad;
    if (r <= 0) return;
    const flags = explRange > 0 ? explosionFlags : hitFlags;
    for (const u of allUnits) {
      if (u.estaDerrotado) continue;
      const ux = u.uniqueId === attacker.uniqueId ? ax : u.gridX;
      const uy = u.uniqueId === attacker.uniqueId ? ay : u.gridY;
      if (Math.max(Math.abs(ux - cx), Math.abs(uy - cy)) <= r) {
        tryPickUnit(u, flags);
      }
    }
  };

  let impactCenter: GridPoint = { x: tx, y: ty };
  let dashDestination: GridPoint | undefined;

  const inBounds = (x: number, y: number) => x >= 0 && x < gridWidth && y >= 0 && y < gridHeight;
  const stepX = Math.sign(tx - ax);
  const stepY = Math.sign(ty - ay);

  if (spec.isRoomOrFloor || move.range === "AROUND") {
    const radius = Math.max(1, spec.maxDist + extraRad);
    impactCenter = { x: ax, y: ay };
    for (const u of allUnits) {
      if (u.estaDerrotado) continue;
      const ux = u.uniqueId === attacker.uniqueId ? ax : u.gridX;
      const uy = u.uniqueId === attacker.uniqueId ? ay : u.gridY;
      if (Math.max(Math.abs(ux - ax), Math.abs(uy - ay)) <= radius) {
        tryPickUnit(u, hitFlags);
      }
    }
    if (explRange > 0) {
      impactCenter = { x: tx, y: ty };
      applyExplosionAt(tx, ty);
    }
  } else if (hb.action_type === "DashAction" && (stepX !== 0 || stepY !== 0)) {
    const maxSteps = Math.max(1, spec.maxDist);
    const stopAtHit = hb.stop_at_hit !== false;
    let lastFree: GridPoint = { x: ax, y: ay };
    let hitCenter: GridPoint = { x: ax, y: ay };

    for (let s = 1; s <= maxSteps; s++) {
      const nx = ax + stepX * s;
      const ny = ay + stepY * s;
      if (!inBounds(nx, ny) || !isWalkable(nx, ny)) break;
      const blocker = getUnitAtSim(nx, ny);
      if (!blocker || blocker.uniqueId === attacker.uniqueId) {
        lastFree = { x: nx, y: ny };
        hitCenter = { x: nx, y: ny };
        continue;
      }
      const matched = tryPickUnit(blocker, hitFlags);
      hitCenter = { x: nx, y: ny };
      if (stopAtHit) {
        if (!matched) addImpactTile(nx, ny);
        break;
      }
    }

    impactCenter = hitCenter;
    if (lastFree.x !== ax || lastFree.y !== ay) {
      dashDestination = lastFree;
    }
    if (explRange > 0 || extraRad > 0) {
      applyExplosionAt(impactCenter.x, impactCenter.y);
    }
  } else if (hb.action_type === "ThrowAction") {
    impactCenter = { x: tx, y: ty };
    addImpactTile(tx, ty);
    tryPickUnit(primaryTarget, hitFlags);
    applyExplosionAt(tx, ty);
  } else if (hb.action_type === "OffsetAction") {
    impactCenter = { x: tx, y: ty };
    addImpactTile(tx, ty);
    const hitArea = Math.max(0, hb.hit_area ?? 0);
    if (hitArea === 0) {
      tryPickUnit(primaryTarget, hitFlags);
    } else {
      for (const u of allUnits) {
        if (u.estaDerrotado) continue;
        const ux = u.uniqueId === attacker.uniqueId ? ax : u.gridX;
        const uy = u.uniqueId === attacker.uniqueId ? ay : u.gridY;
        const dx = Math.abs(ux - tx);
        const dy = Math.abs(uy - ty);
        const inArea =
          hitArea === 1
            ? dx + dy <= 1
            : hitArea === 2
              ? Math.max(dx, dy) <= 1
              : dx + dy <= 2;
        if (inArea) {
          tryPickUnit(u, hitFlags);
        }
      }
    }
    applyExplosionAt(tx, ty);
  } else if (
    (move.range === "STRAIGHT_LINE" ||
      hb.action_type === "ProjectileAction" ||
      hb.action_type === "WaveMotionAction" ||
      hb.action_type === "LinearAction") &&
    (stepX !== 0 || stepY !== 0)
  ) {
    const maxSteps = Math.max(1, spec.maxDist);
    const stopAtWall = hb.stop_at_wall !== false;
    const stopAtHit = hb.action_type !== "WaveMotionAction" && hb.stop_at_hit !== false;
    let lastTile: GridPoint = { x: ax, y: ay };

    for (let s = 1; s <= maxSteps; s++) {
      const nx = ax + stepX * s;
      const ny = ay + stepY * s;
      if (!inBounds(nx, ny)) break;
      if (stopAtWall && !isProjPassable(nx, ny)) break;
      lastTile = { x: nx, y: ny };
      const u = getUnitAtSim(nx, ny);
      if (u && u.uniqueId !== attacker.uniqueId) {
        tryPickUnit(u, hitFlags);
        if (stopAtHit) {
          lastTile = { x: nx, y: ny };
          break;
        }
      }
    }
    impactCenter = lastTile;
    addImpactTile(impactCenter.x, impactCenter.y);
    applyExplosionAt(impactCenter.x, impactCenter.y);
  } else if (move.range === "TRHEE_IN_FRONT" && (stepX !== 0 || stepY !== 0)) {
    const frontTiles: GridPoint[] =
      stepX === 0 || stepY === 0
        ? [
            { x: ax + stepX, y: ay + stepY },
            { x: ax + stepX + stepY, y: ay + stepY + stepX },
            { x: ax + stepX - stepY, y: ay + stepY - stepX },
          ]
        : [
            { x: ax + stepX, y: ay + stepY },
            { x: ax + stepX, y: ay },
            { x: ax, y: ay + stepY },
          ];
    impactCenter = frontTiles[0];
    for (const pt of frontTiles) {
      if (!inBounds(pt.x, pt.y)) continue;
      addImpactTile(pt.x, pt.y);
      tryPickUnit(getUnitAtSim(pt.x, pt.y), hitFlags);
    }
    applyExplosionAt(impactCenter.x, impactCenter.y);
  } else {
    impactCenter = { x: tx, y: ty };
    addImpactTile(tx, ty);
    tryPickUnit(primaryTarget, hitFlags);
    applyExplosionAt(tx, ty);
  }

  const targets = Array.from(pickedMap.values());
  const nowSec = params.battleTimeSec ?? 0;
  let hitEnemiesCount = 0;
  let hitAlliesCount = 0;
  for (const t of targets) {
    if (isUnitImmuneToMove(attacker, t, move, nowSec)) continue;
    if (t.isAlly !== attacker.isAlly) {
      hitEnemiesCount += 1;
    } else if (t.uniqueId !== attacker.uniqueId) {
      hitAlliesCount += 1;
    }
  }

  return {
    targets,
    impactTiles: Array.from(impactTileMap.values()),
    impactCenter,
    dashDestination,
    hitEnemiesCount,
    hitAlliesCount,
  };
}
