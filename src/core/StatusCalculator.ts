import type { PmdoMove } from "../types/assets";
import { SeededRng } from "./Rng";
import { getSingleTypeMultiplier, getTypeEffectiveness } from "./TypeChart";

export const STAB_BONUS = 1.5;
export const RANDOM_DAMAGE_MIN = 0.95;
export const RANDOM_DAMAGE_MAX = 1.05;
export const CRIT_MULTIPLIER = 1.5;
export const CHANCE_CRITICO = 0.04;
export const HIGH_CRIT_CHANCE = 0.2;

export const MVP_WEIGHT_DAMAGE_DEALT = 1.0;
export const MVP_WEIGHT_DAMAGE_MITIGATED = 1.0;
export const MVP_WEIGHT_DAMAGE_RECEIVED = 1.0;

const NIVEL_MAXIMO = 100.0;
const EXPOENTE_DA_CURVA = 0.8;

export const BOSS_MULTIPLIERS = {
  hp: 2.6,
  atk: 1.35,
  def: 1.25,
  spa: 1.35,
  spd: 1.25,
  spe: 1.2,
} as const;

export type StatKey = "hp" | "atk" | "def" | "spa" | "spd" | "spe";

const STAT_GROWTH: Record<StatKey, { addPerLevel: number; multTarget: number }> = {
  hp: { addPerLevel: 2.0, multTarget: 6.0 },
  atk: { addPerLevel: 0.25, multTarget: 6.5 },
  spa: { addPerLevel: 0.25, multTarget: 6.5 },
  def: { addPerLevel: 0.2, multTarget: 6.5 },
  spd: { addPerLevel: 0.2, multTarget: 6.5 },
  spe: { addPerLevel: 0.2, multTarget: 5.0 },
};

export type CalculatedStats = Record<StatKey, number>;

export const NATURES: Record<string, Partial<Record<StatKey, number>>> = {
  Hardy: {},
  Lonely: { atk: 1.1, def: 0.9 },
  Brave: { atk: 1.1, spe: 0.9 },
  Adamant: { atk: 1.1, spa: 0.9 },
  Naughty: { atk: 1.1, spd: 0.9 },
  Bold: { def: 1.1, atk: 0.9 },
  Docile: {},
  Relaxed: { def: 1.1, spe: 0.9 },
  Impish: { def: 1.1, spa: 0.9 },
  Lax: { def: 1.1, spd: 0.9 },
  Timid: { spe: 1.1, atk: 0.9 },
  Hasty: { spe: 1.1, def: 0.9 },
  Serious: {},
  Jolly: { spe: 1.1, spa: 0.9 },
  Naive: { spe: 1.1, spd: 0.9 },
  Modest: { spa: 1.1, atk: 0.9 },
  Mild: { spa: 1.1, def: 0.9 },
  Quiet: { spa: 1.1, spe: 0.9 },
  Bashful: {},
  Rash: { spa: 1.1, spd: 0.9 },
  Calm: { spd: 1.1, atk: 0.9 },
  Gentle: { spd: 1.1, def: 0.9 },
  Sassy: { spd: 1.1, spe: 0.9 },
  Careful: { spd: 1.1, spa: 0.9 },
  Quirky: {},
};

export const NATURE_NAMES = Object.keys(NATURES);

export function calcularValorEscalonado(
  valorBase: number,
  nivelAtual: number,
  pontosPorNivel: number,
  multTarget = 6.0
): number {
  if (nivelAtual <= 1) {
    return Math.floor(valorBase);
  }
  const nivelNormalizado = (nivelAtual - 1.0) / (NIVEL_MAXIMO - 1.0);
  const fatorEscalonamento = Math.pow(nivelNormalizado, EXPOENTE_DA_CURVA);
  const ganhoAditivo = (NIVEL_MAXIMO - 1) * pontosPorNivel * fatorEscalonamento;
  const ganhoMultiplicativo = valorBase * multTarget * fatorEscalonamento;
  return Math.floor(valorBase + ganhoAditivo + ganhoMultiplicativo);
}

export function getReferenceSpeedForLevel(virtualLevel: number): number {
  const g = STAT_GROWTH.spe;
  const statSemIv = calcularValorEscalonado(75, Math.max(1, virtualLevel), g.addPerLevel, g.multTarget);
  return Math.max(1, Math.floor(statSemIv * 1.46));
}

export function calculateAllStats(
  baseStats: CalculatedStats,
  ivs: CalculatedStats,
  virtualLevel: number,
  nature: string,
  isBoss = false
): CalculatedStats {
  const keys: StatKey[] = ["hp", "atk", "def", "spa", "spd", "spe"];
  const out = {} as CalculatedStats;

  for (const key of keys) {
    const growth = STAT_GROWTH[key];
    const baseVal = baseStats[key] ?? 0;
    const statSemIv = calcularValorEscalonado(
      baseVal,
      virtualLevel,
      growth.addPerLevel,
      growth.multTarget
    );
    const ivVal = ivs[key] ?? 0;
    const ivMultiplier = 1.0 + (ivVal * 3 + 1.0) / 100.0;
    out[key] = Math.floor(statSemIv * ivMultiplier);
  }

  const mods = NATURES[nature];
  if (mods) {
    for (const [k, mult] of Object.entries(mods) as Array<[StatKey, number]>) {
      out[k] = Math.floor(out[k] * mult);
    }
  }

  if (isBoss) {
    out.hp = Math.floor(out.hp * BOSS_MULTIPLIERS.hp);
    out.atk = Math.floor(out.atk * BOSS_MULTIPLIERS.atk);
    out.def = Math.floor(out.def * BOSS_MULTIPLIERS.def);
    out.spa = Math.floor(out.spa * BOSS_MULTIPLIERS.spa);
    out.spd = Math.floor(out.spd * BOSS_MULTIPLIERS.spd);
    out.spe = Math.floor(out.spe * BOSS_MULTIPLIERS.spe);
  }

  return out;
}

export interface CombatantView {
  types: string[];
  statusCondition: string;
  currentHp?: number;
  maxHp?: number;
  level?: number;
  weightKg?: number;
  isBoss?: boolean;
  getStat: (key: StatKey) => number;
}

export interface DamageResult {
  damage: number;
  mitigated: number;
  isCrit: boolean;
  effectiveness: number;
  magnitudeLevel?: number;
  isOhko?: boolean;
}

const HIGH_CRIT_SLUGS = new Set([
  "slash",
  "razor_leaf",
  "karate_chop",
  "crabhammer",
  "cross_chop",
  "aeroblast",
  "blaze_kick",
  "leaf_blade",
  "poison_tail",
  "shadow_claw",
  "psycho_cut",
  "stone_edge",
  "night_slash",
  "air_cutter",
  "spacial_rend",
  "drill_run",
]);

export interface CalculateDamageOptions {
  powerMultiplier?: number;
  highCrit?: boolean;
  preventCrit?: boolean;
  critChanceBonus?: number;
  critMultBonus?: number;
  ignoreBurnPenalty?: boolean;
  ignoreGhostImmunity?: boolean;
  ignoreImmunityTypes?: string[];
  attackerTypeBoostMult?: number;
  defenderTypeReductionMult?: number;
}

export const OHKO_MOVE_SLUGS = new Set([
  "guillotine",
  "horn_drill",
  "fissure",
  "sheer_cold",
]);

const FIXED_DAMAGE_ZERO_POWER_SLUGS = new Set([
  "super_fang",
  "self_destruct",
  "explosion",
  "seismic_toss",
  "night_shade",
  "sonic_boom",
  "dragon_rage",
  "psywave",
  "endeavor",
  "final_gambit",
]);

export function resolveTypeEffectiveness(
  moveType: string,
  defenderTypes: string[],
  options?: CalculateDamageOptions
): number {
  if ((options?.ignoreImmunityTypes?.length ?? 0) > 0 || options?.ignoreGhostImmunity) {
    let mult = 1.0;
    const seen = new Set<string>();
    for (const defType of defenderTypes) {
      if (!defType || seen.has(defType)) continue;
      seen.add(defType);
      let single = getSingleTypeMultiplier(moveType, defType);
      if (
        single === 0 &&
        ((options?.ignoreGhostImmunity &&
          defType === "Ghost" &&
          (moveType === "Normal" || moveType === "Fighting")) ||
          options?.ignoreImmunityTypes?.includes(defType))
      ) {
        single = 1.0;
      }
      mult *= single;
    }
    return mult;
  }
  return getTypeEffectiveness(moveType, defenderTypes);
}

export function calculateDamage(
  attacker: CombatantView,
  defender: CombatantView,
  move: PmdoMove,
  rng?: SeededRng,
  options?: CalculateDamageOptions
): DamageResult {
  if (move.category !== "Status" && FIXED_DAMAGE_ZERO_POWER_SLUGS.has(move.slug)) {
    const eff = resolveTypeEffectiveness(move.type, defender.types, options);
    if (eff === 0) {
      return { damage: 0, mitigated: 0, isCrit: false, effectiveness: 0 };
    }
    const mult = options?.powerMultiplier ?? 1;
    let fixedDmg = 0;
    if (
      move.slug === "super_fang" ||
      move.slug === "self_destruct" ||
      move.slug === "explosion"
    ) {
      fixedDmg = Math.max(1, Math.floor((defender.currentHp ?? 1) / (defender.isBoss ? 4 : 2)));
    } else if (move.slug === "sonic_boom") {
      fixedDmg = Math.max(1, Math.floor((defender.maxHp ?? 10) * (defender.isBoss ? 0.05 : 0.1)));
    } else if (move.slug === "dragon_rage") {
      const missingHp = Math.max(1, Math.round((attacker.maxHp ?? 1) - (attacker.currentHp ?? 1)));
      fixedDmg = defender.isBoss
        ? Math.max(1, Math.min(Math.round((defender.maxHp ?? 100) * 0.35), missingHp))
        : missingHp;
    } else if (move.slug === "seismic_toss" || move.slug === "night_shade") {
      fixedDmg = Math.max(1, Math.round((attacker.level ?? 50) * mult));
    } else if (move.slug === "psywave") {
      const roll = rng ? rng.next() : Math.random();
      fixedDmg = Math.max(1, Math.round((attacker.level ?? 50) * (0.5 + roll) * mult));
    } else if (move.slug === "endeavor") {
      const attHp = attacker.currentHp ?? 0;
      const defHp = defender.currentHp ?? 0;
      if (defHp <= attHp) {
        return { damage: 0, mitigated: 0, isCrit: false, effectiveness: 1.0 };
      }
      const diff = Math.max(1, Math.round(defHp - attHp));
      fixedDmg = defender.isBoss
        ? Math.max(1, Math.min(Math.round((defender.maxHp ?? 100) * 0.35), diff))
        : diff;
    } else if (move.slug === "final_gambit") {
      const attHp = Math.max(1, Math.round(attacker.currentHp ?? 1));
      fixedDmg = defender.isBoss
        ? Math.max(1, Math.min(Math.round((defender.maxHp ?? 100) * 0.35), attHp))
        : attHp;
    }
    return { damage: fixedDmg, mitigated: 0, isCrit: false, effectiveness: 1.0 };
  }

  let rawBasePower = move.base_power;
  let magnitudeLevel: number | undefined;
  if (move.slug === "magnitude") {
    const roll = rng ? rng.next() : Math.random();
    if (roll < 0.05) {
      magnitudeLevel = 4;
      rawBasePower = 10;
    } else if (roll < 0.15) {
      magnitudeLevel = 5;
      rawBasePower = 30;
    } else if (roll < 0.35) {
      magnitudeLevel = 6;
      rawBasePower = 50;
    } else if (roll < 0.65) {
      magnitudeLevel = 7;
      rawBasePower = 70;
    } else if (roll < 0.85) {
      magnitudeLevel = 8;
      rawBasePower = 90;
    } else if (roll < 0.95) {
      magnitudeLevel = 9;
      rawBasePower = 110;
    } else {
      magnitudeLevel = 10;
      rawBasePower = 150;
    }
  } else if (move.slug === "eruption" || move.slug === "water_spout") {
    const hpRatio = Math.max(
      0.1,
      Math.min(1, (attacker.currentHp ?? 1) / Math.max(1, attacker.maxHp ?? 1))
    );
    rawBasePower = Math.max(10, Math.round(100 * hpRatio));
  } else if (move.slug === "flail") {
    const hpPct = Math.max(0, Math.min(1, (attacker.currentHp ?? 1) / Math.max(1, attacker.maxHp ?? 1)));
    rawBasePower = Math.max(15, Math.round(100 * (1 - hpPct)));
  } else if (move.slug === "reversal") {
    const hpPct = Math.max(0, Math.min(1, (attacker.currentHp ?? 1) / Math.max(1, attacker.maxHp ?? 1)));
    rawBasePower = Math.max(15, Math.round(150 * (1 - hpPct)));
  } else if (move.slug === "crush_grip") {
    const defRatio = Math.max(
      0.1,
      Math.min(1, (defender.currentHp ?? defender.maxHp ?? 1) / Math.max(1, defender.maxHp ?? 1))
    );
    rawBasePower = Math.max(15, Math.round(150 * defRatio));
  } else if (move.slug === "wring_out") {
    const defRatio = Math.max(
      0.1,
      Math.min(1, (defender.currentHp ?? defender.maxHp ?? 1) / Math.max(1, defender.maxHp ?? 1))
    );
    rawBasePower = Math.max(10, Math.round(100 * defRatio));
  } else if (move.slug === "low_kick" || move.slug === "grass_knot") {
    const w = defender.weightKg ?? 50;
    rawBasePower = w < 10 ? 20 : w < 25 ? 40 : w < 50 ? 60 : w < 100 ? 80 : w < 200 ? 100 : 120;
  } else if (move.slug === "heavy_slam" || move.slug === "heat_crash") {
    const ratio = (attacker.weightKg ?? 50) / Math.max(0.1, defender.weightKg ?? 50);
    rawBasePower = ratio >= 5 ? 120 : ratio >= 4 ? 100 : ratio >= 3 ? 80 : ratio >= 2 ? 60 : 40;
  } else if (move.slug === "judgment" || move.slug === "last_resort") {
    rawBasePower = 105;
  } else if (move.slug === "spit_up") {
    rawBasePower = 75;
  } else if (move.slug === "trump_card") {
    rawBasePower = 65;
  } else if (move.slug === "bide") {
    rawBasePower = 60;
  }
  const power = rawBasePower * (options?.powerMultiplier ?? 1);
  if (power <= 0 || move.category === "Status") {
    return { damage: 0, mitigated: 0, isCrit: false, effectiveness: 1.0 };
  }

  let attackStat: number;
  let defenseStat: number;
  if (move.category === "Physical") {
    attackStat = move.slug === "foul_play" ? defender.getStat("atk") : attacker.getStat("atk");
    if (attacker.statusCondition === "BURN" && !options?.ignoreBurnPenalty) {
      attackStat *= 0.7;
    }
    defenseStat = defender.getStat("def");
  } else {
    attackStat = attacker.getStat("spa");
    defenseStat = defender.getStat("spd");
  }

  const FATOR_DE_POWER = 170.0;
  const LOL_ARMOR_K_FACTOR = 0.25;
  const danoPotencial = attackStat * (power / FATOR_DE_POWER);
  const kArmor = Math.max(1, attackStat * LOL_ARMOR_K_FACTOR);
  const fatorReducao = kArmor / (kArmor + defenseStat);
  let baseDamage = danoPotencial * fatorReducao;

  const baseCrit =
    options?.highCrit || HIGH_CRIT_SLUGS.has(move.slug) ? HIGH_CRIT_CHANCE : CHANCE_CRITICO;
  const chanceCritico = Math.min(1, baseCrit + (options?.critChanceBonus ?? 0));
  const rollCrit = rng ? rng.next() : Math.random();
  const isCrit = options?.preventCrit ? false : rollCrit < chanceCritico;
  if (isCrit) {
    baseDamage *= CRIT_MULTIPLIER * (options?.critMultBonus ?? 1.0);
  }

  const stabBonus = attacker.types.includes(move.type) ? STAB_BONUS : 1.0;
  const effectiveness = resolveTypeEffectiveness(move.type, defender.types, options);
  const boostMult = options?.attackerTypeBoostMult ?? 1.0;
  const redMult = options?.defenderTypeReductionMult ?? 1.0;
  const randomFactor = rng
    ? rng.rangeFloat(RANDOM_DAMAGE_MIN, RANDOM_DAMAGE_MAX)
    : RANDOM_DAMAGE_MIN + Math.random() * (RANDOM_DAMAGE_MAX - RANDOM_DAMAGE_MIN);

  const finalDamage = baseDamage * stabBonus * effectiveness * boostMult * redMult * randomFactor;
  const rawDamage = danoPotencial * stabBonus * effectiveness * boostMult * randomFactor;
  const mitigated = Math.max(0, Math.floor(rawDamage) - Math.floor(finalDamage));

  let damageVal = 0;
  if (effectiveness > 0.0) {
    damageVal = Math.max(1, Math.floor(finalDamage));
  }

  return {
    damage: damageVal,
    mitigated,
    isCrit,
    effectiveness,
    ...(magnitudeLevel !== undefined ? { magnitudeLevel } : {}),
  };
}
