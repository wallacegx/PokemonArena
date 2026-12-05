import type { HeldItemStatKey } from "../data/heldItems";
import type { PmdoMove, StatStageKey } from "../types/assets";
import type { WeatherType } from "./BattleField";
import type { AggregatedHeldModifiers } from "./HeldItemSystem";
import type { SeededRng } from "./Rng";
import type { CombatantView, StatKey } from "./StatusCalculator";
import { getSingleTypeMultiplier, getTypeEffectiveness } from "./TypeChart";

export type BattleHookSource = "held_item" | "ability" | "field" | "status" | "system";

export type BattleHookEventName =
  | "onBattleStart"
  | "onModifyStat"
  | "onBeforeDamage"
  | "onBeforeDirectDamage"
  | "onLethalDamage"
  | "onAfterDamage"
  | "onStatusApplied"
  | "onBeforeStatStage"
  | "onActionEnd";

export interface BattleUnitView extends CombatantView {
  readonly uniqueId: string;
  readonly ability: string;
  readonly isAlly: boolean;
  readonly isBoss: boolean;
  readonly maxHp: number;
  readonly currentHp: number;
  readonly estaDerrotado: boolean;
  readonly statStages: Record<StatStageKey, number>;
  readonly x: number;
  readonly y: number;
  readonly gridX: number;
  readonly gridY: number;
  getHeldModifiers: (battleTimeSec?: number) => AggregatedHeldModifiers;
  markHeldItemSpent?: (templateId: string) => void;
}

export interface ModifyStatEvent {
  unit: BattleUnitView;
  stat: StatKey;
  multiplier: number;
  battleTimeSec: number;
}

export interface BeforeDamageEvent {
  attacker: BattleUnitView;
  defender: BattleUnitView;
  move: PmdoMove;
  battleTimeSec: number;
  powerMultiplier: number;
  attackerTypeBoostMult: number;
  defenderTypeReductionMult: number;
  damageMultiplier: number;
  highCrit: boolean;
  preventCrit?: boolean;
  critChanceBonus?: number;
  critMultBonus?: number;
  ignoreBurnPenalty?: boolean;
  ignoreGhostImmunity?: boolean;
  ignoreImmunityTypes?: string[];
  cancel: boolean;
  cancelLabel?: string;
}

export interface BeforeDirectDamageEvent {
  unit: BattleUnitView;
  amount: number;
  isIndirect?: boolean;
  battleTimeSec: number;
  cancel: boolean;
  cancelLabel?: string;
}

export interface LethalDamageEvent {
  defender: BattleUnitView;
  attacker?: BattleUnitView;
  move?: PmdoMove;
  incomingDamage: number;
  surviveWithHp?: number;
  consumedLabel?: string;
  consumedColor?: string;
}

export interface AfterDamageEvent {
  attacker: BattleUnitView;
  defender: BattleUnitView;
  move: PmdoMove;
  totalDealt: number;
  hitCount: number;
  battleTimeSec: number;
  isFirstTargetOfSwing?: boolean;
}

export interface StatusAppliedEvent {
  target: BattleUnitView;
  statusName: string;
  cancel: boolean;
  cancelLabel?: string;
}

export interface BeforeStatStageEvent {
  target: BattleUnitView;
  stat: StatStageKey;
  delta: number;
  source?: BattleUnitView;
  cancel: boolean;
  cancelLabel?: string;
}

export interface ActionEndEvent {
  unit: BattleUnitView;
  battleTimeSec: number;
}

export interface HealUnitOptions {
  label?: string;
  color?: string;
  vfx?: string;
  silent?: boolean;
}

export interface DirectDamageOptions {
  labelPrefix?: string;
  color?: string;
  vfx?: string;
  allowLethalHook?: boolean;
  isIndirect?: boolean;
  sourceName?: string;
  moveName?: string;
}

export interface MoveEffectView {
  status?: string;
  selfStats?: Partial<Record<StatStageKey, number>>;
  targetStats?: Partial<Record<StatStageKey, number>>;
  recoilPct?: number;
  drainPct?: number;
}

export interface BattleHookContext {
  rng: SeededRng;
  getBattleTime: () => number;
  getWeather?: () => WeatherType;
  getAllUnits: () => BattleUnitView[];
  getEnemiesOf: (unit: BattleUnitView) => BattleUnitView[];
  getAlliesOf: (unit: BattleUnitView) => BattleUnitView[];
  getMoveEffect?: (slug: string) => MoveEffectView | undefined;
  healUnit: (unit: BattleUnitView, amount: number, opts?: HealUnitOptions) => number;
  damageUnit: (unit: BattleUnitView, amount: number, opts?: DirectDamageOptions) => number;
  applyStatus: (unit: BattleUnitView, statusName: string) => void;
  modifyStatStage: (
    unit: BattleUnitView,
    stat: StatStageKey,
    delta: number,
    source?: BattleUnitView
  ) => void;
  clearNegativeStatStages?: (unit: BattleUnitView) => boolean;
  spawnFloatingText: (
    x: number,
    y: number,
    text: string,
    color: string,
    isCrit?: boolean,
    effectiveness?: number
  ) => void;
  playStatusVfx?: (unit: BattleUnitView, vfxName: string) => void;
  playSfx?: (sfxName: string, volume?: number) => void;
  playWeatherVfx?: (vfxName: string, sfxName?: string) => void;
}

export interface BattleHook {
  id: string;
  source: BattleHookSource;
  priority?: number;
  onBattleStart?: (ctx: BattleHookContext) => void;
  onModifyStat?: (event: ModifyStatEvent) => void;
  onBeforeDamage?: (event: BeforeDamageEvent, ctx: BattleHookContext) => void;
  onBeforeDirectDamage?: (event: BeforeDirectDamageEvent, ctx: BattleHookContext) => void;
  onLethalDamage?: (event: LethalDamageEvent, ctx: BattleHookContext) => void;
  onAfterDamage?: (event: AfterDamageEvent, ctx: BattleHookContext) => void;
  onStatusApplied?: (event: StatusAppliedEvent, ctx: BattleHookContext) => void;
  onBeforeStatStage?: (event: BeforeStatStageEvent, ctx: BattleHookContext) => void;
  onActionEnd?: (event: ActionEndEvent, ctx: BattleHookContext) => void;
}

function createEmptyCounters(): Record<BattleHookEventName, number> {
  return {
    onBattleStart: 0,
    onModifyStat: 0,
    onBeforeDamage: 0,
    onBeforeDirectDamage: 0,
    onLethalDamage: 0,
    onAfterDamage: 0,
    onStatusApplied: 0,
    onBeforeStatStage: 0,
    onActionEnd: 0,
  };
}

/**
 * Central combat event bus modeled after PMDO's BattleEvent lifecycle.
 * Holds passive and reactive modifiers from Held Items, Abilities, Field State, and Status effects.
 */
export class BattleEventBus {
  private hooks: BattleHook[] = [];
  private counters: Record<BattleHookEventName, number> = createEmptyCounters();

  public register(hook: BattleHook): void {
    const idx = this.hooks.findIndex((h) => h.id === hook.id);
    if (idx >= 0) {
      this.hooks[idx] = hook;
    } else {
      this.hooks.push(hook);
    }
    this.hooks.sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0));
  }

  public unregister(id: string): void {
    this.hooks = this.hooks.filter((h) => h.id !== id);
  }

  public clear(): void {
    this.hooks = [];
  }

  public getHookIds(): string[] {
    return this.hooks.map((h) => h.id);
  }

  public resetCounters(): void {
    this.counters = createEmptyCounters();
  }

  public getCounters(): Record<BattleHookEventName, number> {
    return { ...this.counters };
  }

  public emitBattleStart(ctx: BattleHookContext): void {
    this.counters.onBattleStart += 1;
    for (const hook of this.hooks) {
      hook.onBattleStart?.(ctx);
    }
  }

  public emitModifyStat(event: ModifyStatEvent): void {
    this.counters.onModifyStat += 1;
    for (const hook of this.hooks) {
      hook.onModifyStat?.(event);
    }
  }

  public emitBeforeDamage(event: BeforeDamageEvent, ctx: BattleHookContext): void {
    this.counters.onBeforeDamage += 1;
    for (const hook of this.hooks) {
      hook.onBeforeDamage?.(event, ctx);
      if (event.cancel) break;
    }
  }

  public emitBeforeDirectDamage(event: BeforeDirectDamageEvent, ctx: BattleHookContext): void {
    this.counters.onBeforeDirectDamage += 1;
    for (const hook of this.hooks) {
      hook.onBeforeDirectDamage?.(event, ctx);
      if (event.cancel) break;
    }
  }

  public emitLethalDamage(event: LethalDamageEvent, ctx: BattleHookContext): void {
    this.counters.onLethalDamage += 1;
    for (const hook of this.hooks) {
      hook.onLethalDamage?.(event, ctx);
    }
  }

  public emitAfterDamage(event: AfterDamageEvent, ctx: BattleHookContext): void {
    this.counters.onAfterDamage += 1;
    for (const hook of this.hooks) {
      hook.onAfterDamage?.(event, ctx);
    }
  }

  public emitStatusApplied(event: StatusAppliedEvent, ctx: BattleHookContext): void {
    this.counters.onStatusApplied += 1;
    for (const hook of this.hooks) {
      hook.onStatusApplied?.(event, ctx);
      if (event.cancel) break;
    }
  }

  public emitBeforeStatStage(event: BeforeStatStageEvent, ctx: BattleHookContext): void {
    this.counters.onBeforeStatStage += 1;
    for (const hook of this.hooks) {
      hook.onBeforeStatStage?.(event, ctx);
      if (event.cancel) break;
    }
  }

  public emitActionEnd(event: ActionEndEvent, ctx: BattleHookContext): void {
    this.counters.onActionEnd += 1;
    for (const hook of this.hooks) {
      hook.onActionEnd?.(event, ctx);
    }
  }
}

/**
 * Built-in combat hook translating equipped Held Item modifiers into BattleEventBus triggers.
 */
export function createHeldItemCombatHook(): BattleHook {
  const sashUsed = new Set<string>();
  const invulnUntil = new Map<string, number>();
  const sitrusUsed = new Set<string>();
  const lumUsed = new Set<string>();
  const statusImmuneUntil = new Map<string, number>();
  const flinchImmunityUntil = new Map<string, number>();
  const whiteHerbNextReady = new Map<string, number>();
  const orbNextPulse = new Map<string, number>();
  const LUM_STATUS_SET = new Set([
    "BURN",
    "POISON",
    "BAD_POISON",
    "PARALYSIS",
    "SLEEP",
    "FREEZE",
    "CONFUSION",
  ]);

  const tryTriggerSitrus = (
    unit: BattleUnitView,
    battleTimeSec: number,
    ctx: BattleHookContext
  ): void => {
    if (unit.estaDerrotado || unit.currentHp <= 0 || sitrusUsed.has(unit.uniqueId)) return;
    const mods = unit.getHeldModifiers(battleTimeSec);
    if (mods.sitrusHealPct > 0 && unit.currentHp < unit.maxHp * 0.5) {
      sitrusUsed.add(unit.uniqueId);
      unit.markHeldItemSpent?.("sitrus_berry");
      const heal = Math.max(1, Math.floor(unit.maxHp * mods.sitrusHealPct));
      ctx.healUnit(unit, heal, {
        label: `SITRUS +${heal}`,
        color: "#4ade80",
        vfx: "Stat_Green_Ring",
      });
      ctx.playSfx?.("DUN_Heal", 0.24);
    }
  };

  const tryTriggerWhiteHerb = (
    unit: BattleUnitView,
    battleTimeSec: number,
    ctx: BattleHookContext
  ): void => {
    if (unit.estaDerrotado) return;
    const cd = unit.getHeldModifiers(battleTimeSec).whiteHerbCooldownSec;
    if (cd <= 0) return;
    if ((whiteHerbNextReady.get(unit.uniqueId) ?? 0) > battleTimeSec) return;
    const hasNeg = Object.values(unit.statStages).some((v) => v < 0);
    if (!hasNeg) return;
    if (ctx.clearNegativeStatStages?.(unit)) {
      whiteHerbNextReady.set(unit.uniqueId, battleTimeSec + cd);
      ctx.spawnFloatingText(unit.x, unit.y - 28, "WHITE HERB!", "#e2e8f0");
      ctx.playStatusVfx?.(unit, "Heal_Bell");
      ctx.playSfx?.("DUN_Heal_Bell", 0.22);
    }
  };

  const tryPulseOrbs = (
    unit: BattleUnitView,
    battleTimeSec: number,
    ctx: BattleHookContext
  ): void => {
    if (unit.estaDerrotado) return;
    const mods = unit.getHeldModifiers(battleTimeSec);
    if (mods.flameOrbIntervalSec > 0) {
      const key = `${unit.uniqueId}:flame`;
      if ((orbNextPulse.get(key) ?? 0) <= battleTimeSec) {
        orbNextPulse.set(key, battleTimeSec + mods.flameOrbIntervalSec);
        ctx.spawnFloatingText(unit.x, unit.y - 30, "FLAME ORB!", "#f97316");
        ctx.playStatusVfx?.(unit, "Ember");
        ctx.playSfx?.("DUN_Flash", 0.18);
        ctx.applyStatus(unit, "BURN");
        for (const enemy of ctx.getEnemiesOf(unit)) {
          if (enemy.estaDerrotado) continue;
          const dist = Math.max(Math.abs(enemy.gridX - unit.gridX), Math.abs(enemy.gridY - unit.gridY));
          if (dist <= 2) {
            ctx.applyStatus(enemy, "BURN");
          }
        }
      }
    }
    if (mods.toxicOrbIntervalSec > 0) {
      const key = `${unit.uniqueId}:toxic`;
      if ((orbNextPulse.get(key) ?? 0) <= battleTimeSec) {
        orbNextPulse.set(key, battleTimeSec + mods.toxicOrbIntervalSec);
        ctx.spawnFloatingText(unit.x, unit.y - 30, "TOXIC ORB!", "#a855f7");
        ctx.playStatusVfx?.(unit, "Bubbles_Purple");
        ctx.playSfx?.("DUN_Stat_Down", 0.18);
        ctx.applyStatus(unit, "BAD_POISON");
        for (const enemy of ctx.getEnemiesOf(unit)) {
          if (enemy.estaDerrotado) continue;
          const dist = Math.max(Math.abs(enemy.gridX - unit.gridX), Math.abs(enemy.gridY - unit.gridY));
          if (dist <= 2) {
            ctx.applyStatus(enemy, "BAD_POISON");
          }
        }
      }
    }
  };

  return {
    id: "held_items_core",
    source: "held_item",
    priority: 25,

    onBattleStart(ctx) {
      const now = ctx.getBattleTime();
      for (const unit of ctx.getAllUnits()) {
        if (unit.estaDerrotado) continue;
        tryPulseOrbs(unit, now, ctx);
        tryTriggerWhiteHerb(unit, now, ctx);
      }
    },

    onModifyStat(event) {
      const mods = event.unit.getHeldModifiers(event.battleTimeSec);
      const mult = mods.statMults[event.stat as HeldItemStatKey] ?? 1;
      event.multiplier *= mult;
    },

    onBeforeDamage(event, ctx) {
      const def = event.defender;
      const attackerMods = event.attacker.getHeldModifiers(event.battleTimeSec);
      const defenderMods = def.getHeldModifiers(event.battleTimeSec);

      if ((invulnUntil.get(def.uniqueId) ?? -1) > event.battleTimeSec) {
        event.cancel = true;
        event.cancelLabel = "INVULNERÁVEL!";
        return;
      }

      if (
        event.move.type === "Ground" &&
        defenderMods.airBalloonDurationSec > 0 &&
        event.battleTimeSec <= defenderMods.airBalloonDurationSec &&
        attackerMods.ironBallBonusPct <= 0
      ) {
        event.cancel = true;
        event.cancelLabel = "AIR BALLOON!";
        return;
      }

      const isSureHit =
        event.move.accuracy === -1 ||
        event.attacker.ability === "No Guard" ||
        def.ability === "No Guard" ||
        event.attacker.ability === "Keen Eye";
      if (
        !isSureHit &&
        defenderMods.brightPowderEvasion > 0 &&
        ctx.rng.next() < defenderMods.brightPowderEvasion
      ) {
        event.cancel = true;
        event.cancelLabel = "ESQUIVOU!";
        return;
      }

      const breakers = attackerMods.immunityBreakers;
      let ironBallApplied = false;
      for (const defType of def.types) {
        const single = getSingleTypeMultiplier(event.move.type, defType);
        const bonus = breakers[defType] ?? 0;
        if (single === 0 && bonus > 0) {
          const matches =
            (defType === "Ghost" &&
              (event.move.type === "Normal" || event.move.type === "Fighting")) ||
            (defType === "Flying" && event.move.type === "Ground") ||
            (defType === "Steel" && event.move.type === "Poison") ||
            (defType === "Ground" && event.move.type === "Electric") ||
            (defType === "Dark" && event.move.type === "Psychic") ||
            (defType === "Normal" && event.move.type === "Ghost") ||
            (defType === "Fairy" && event.move.type === "Dragon");
          if (matches) {
            if (!event.ignoreImmunityTypes) event.ignoreImmunityTypes = [];
            event.ignoreImmunityTypes.push(defType);
            event.damageMultiplier *= 1 + bonus;
            if (defType === "Flying") ironBallApplied = true;
          }
        }
      }
      if (
        !ironBallApplied &&
        event.move.type === "Ground" &&
        attackerMods.ironBallBonusPct > 0 &&
        (def.ability === "Levitate" ||
          (defenderMods.airBalloonDurationSec > 0 &&
            event.battleTimeSec <= defenderMods.airBalloonDurationSec))
      ) {
        event.damageMultiplier *= 1 + attackerMods.ironBallBonusPct;
      }

      const weather = ctx.getWeather?.() ?? "NONE";
      if (weather !== "NONE") {
        const atkW = attackerMods.weatherRockBonus[weather] ?? 0;
        if (atkW > 0) event.damageMultiplier *= 1 + atkW;
        const defW = defenderMods.weatherRockBonus[weather] ?? 0;
        if (defW > 0) event.defenderTypeReductionMult *= Math.max(0.2, 1 - defW);
      }

      event.attackerTypeBoostMult *=
        (attackerMods.typeBoosts[event.move.type] ?? 1.0) * attackerMods.allTypeBoostMult;
      event.defenderTypeReductionMult *=
        (defenderMods.typeReductions[event.move.type] ?? 1.0) * defenderMods.allTypeReductionMult;

      if (attackerMods.lifeOrbDamagePct > 0) {
        event.damageMultiplier *= 1 + attackerMods.lifeOrbDamagePct;
      }

      if (attackerMods.bossSlayerBonusPct > 0 && def.isBoss) {
        event.damageMultiplier *= 1 + attackerMods.bossSlayerBonusPct;
      }

      if (defenderMods.bossWardReductionMult < 1 && event.attacker.isBoss) {
        event.damageMultiplier *= defenderMods.bossWardReductionMult;
      }

      if (attackerMods.expertBeltBonusPct > 0) {
        const eff = getTypeEffectiveness(event.move.type, def.types);
        if (eff >= 2) {
          event.damageMultiplier *= 1 + attackerMods.expertBeltBonusPct;
        }
      }

      if (attackerMods.critChanceBonus > 0) {
        event.critChanceBonus = (event.critChanceBonus ?? 0) + attackerMods.critChanceBonus;
      }
      if (attackerMods.critDamageBonusPct > 0) {
        event.critMultBonus = (event.critMultBonus ?? 1) * (1 + attackerMods.critDamageBonusPct);
      }
    },

    onBeforeDirectDamage(event) {
      if ((invulnUntil.get(event.unit.uniqueId) ?? -1) > event.battleTimeSec) {
        event.cancel = true;
        event.cancelLabel = event.isIndirect ? undefined : "INVULNERÁVEL!";
      }
    },

    onLethalDamage(event, ctx) {
      if (event.surviveWithHp && event.surviveWithHp > 0) return;
      const def = event.defender;
      const now = ctx.getBattleTime();

      if ((invulnUntil.get(def.uniqueId) ?? -1) > now) {
        event.surviveWithHp = Math.max(1, def.currentHp);
        event.consumedLabel = "INVULNERÁVEL!";
        event.consumedColor = "#f59e0b";
        return;
      }

      const mods = def.getHeldModifiers(now);
      if (mods.focusSashInvulnSec > 0 && !sashUsed.has(def.uniqueId)) {
        sashUsed.add(def.uniqueId);
        def.markHeldItemSpent?.("focus_sash");
        invulnUntil.set(def.uniqueId, now + mods.focusSashInvulnSec);
        event.surviveWithHp = 1;
        event.consumedLabel = `FOCUS SASH (${mods.focusSashInvulnSec.toFixed(1)}s)!`;
        event.consumedColor = "#f59e0b";
      }
    },

    onAfterDamage(event, ctx) {
      const attackerMods = event.attacker.getHeldModifiers(event.battleTimeSec);
      const defenderMods = event.defender.getHeldModifiers(event.battleTimeSec);

      if (event.totalDealt > 0 && !event.attacker.estaDerrotado) {
        const lsPct =
          event.move.category === "Physical"
            ? attackerMods.lifestealPhysPct
            : attackerMods.lifestealSpecPct;
        if (lsPct > 0) {
          const lsHeal = Math.max(1, Math.floor(event.totalDealt * lsPct));
          ctx.healUnit(event.attacker, lsHeal, { color: "#2ebf6b" });
        }

        const reflPct =
          event.move.category === "Physical"
            ? defenderMods.reflectPhysPct
            : defenderMods.reflectSpecPct;
        if (reflPct > 0 && !event.attacker.estaDerrotado) {
          const reflDmg = Math.max(1, Math.floor(event.totalDealt * reflPct));
          ctx.damageUnit(event.attacker, reflDmg, {
            labelPrefix: "REF -",
            color: "#38bdf8",
            allowLethalHook: true,
          });
        }
      }

      if (
        attackerMods.kingsRockFlinchChance > 0 &&
        event.totalDealt > 0 &&
        !event.defender.estaDerrotado &&
        event.defender.isAlly !== event.attacker.isAlly &&
        (flinchImmunityUntil.get(event.defender.uniqueId) ?? -1) <= event.battleTimeSec &&
        ctx.rng.next() < attackerMods.kingsRockFlinchChance
      ) {
        flinchImmunityUntil.set(event.defender.uniqueId, event.battleTimeSec + 4.0);
        ctx.applyStatus(event.defender, "FLINCH");
      }

      if (
        attackerMods.ironBallBonusPct > 0 &&
        event.move.type === "Ground" &&
        event.totalDealt > 0 &&
        !event.defender.estaDerrotado &&
        event.defender.isAlly !== event.attacker.isAlly
      ) {
        const isAirborne =
          event.defender.types.includes("Flying") ||
          event.defender.ability === "Levitate" ||
          (defenderMods.airBalloonDurationSec > 0 &&
            event.battleTimeSec <= defenderMods.airBalloonDurationSec);
        if (isAirborne) {
          ctx.modifyStatStage(event.defender, "spe", -1, event.attacker);
        }
      }

      if (!event.defender.estaDerrotado) {
        tryTriggerSitrus(event.defender, event.battleTimeSec, ctx);
      }

      if (
        event.isFirstTargetOfSwing !== false &&
        attackerMods.lifeOrbDamagePct > 0 &&
        event.totalDealt > 0 &&
        !event.attacker.estaDerrotado
      ) {
        const selfDmg = Math.max(
          1,
          Math.round(event.attacker.maxHp * (attackerMods.lifeOrbDamagePct / 3))
        );
        ctx.damageUnit(event.attacker, selfDmg, {
          labelPrefix: "LIFE ORB -",
          color: "#ef4444",
          allowLethalHook: true,
          isIndirect: true,
        });
      }

      if (!event.attacker.estaDerrotado) {
        tryTriggerSitrus(event.attacker, event.battleTimeSec, ctx);
      }
    },

    onStatusApplied(event, ctx) {
      if (!LUM_STATUS_SET.has(event.statusName)) return;
      const target = event.target;
      const now = ctx.getBattleTime();

      if ((statusImmuneUntil.get(target.uniqueId) ?? -1) > now) {
        event.cancel = true;
        event.cancelLabel = "IMUNE STATUS!";
        ctx.playStatusVfx?.(target, "Protect_Blue");
        ctx.playSfx?.("DUN_Protect", 0.16);
        return;
      }

      const mods = target.getHeldModifiers(now);
      if (mods.lumImmunitySec > 0 && !lumUsed.has(target.uniqueId)) {
        lumUsed.add(target.uniqueId);
        target.markHeldItemSpent?.("lum_berry");
        statusImmuneUntil.set(target.uniqueId, now + mods.lumImmunitySec);
        event.cancel = true;
        event.cancelLabel = "LUM BERRY!";
        ctx.playStatusVfx?.(target, "Heal_Bell");
        ctx.playSfx?.("DUN_Heal_Bell", 0.24);
      }
    },

    onActionEnd(event, ctx) {
      if (event.unit.estaDerrotado) return;
      const mods = event.unit.getHeldModifiers(event.battleTimeSec);
      if (mods.regenPct > 0 && event.unit.currentHp < event.unit.maxHp) {
        const heal = Math.max(1, Math.floor(event.unit.maxHp * mods.regenPct));
        ctx.healUnit(event.unit, heal, { color: "#4ade80" });
      }
      tryTriggerSitrus(event.unit, event.battleTimeSec, ctx);
      tryTriggerWhiteHerb(event.unit, event.battleTimeSec, ctx);
      tryPulseOrbs(event.unit, event.battleTimeSec, ctx);
    },
  };
}
