import {
  calcHeldItemPrimaryPct,
  calcHeldItemScalingRange,
  getHeldItemTemplate,
  HELD_ITEM_TEMPLATE_LIST,
  MAX_HELD_ITEM_LEVEL,
  ALLIN_DURATION_SEC,
  SCALING_MAX_DURATION_SEC,
  type HeldItemInstance,
  type HeldItemStatKey,
} from "../data/heldItems";
import type { PlayerDataStore } from "./PlayerData";
import type { SeededRng } from "./Rng";

export interface AggregatedHeldModifiers {
  statMults: Record<HeldItemStatKey, number>;
  typeBoosts: Record<string, number>;
  typeReductions: Record<string, number>;
  allTypeBoostMult: number;
  allTypeReductionMult: number;
  regenPct: number;
  lifestealPhysPct: number;
  lifestealSpecPct: number;
  reflectPhysPct: number;
  reflectSpecPct: number;
  hasScaling: boolean;
  focusSashInvulnSec: number;
  lifeOrbDamagePct: number;
  airBalloonDurationSec: number;
  sitrusHealPct: number;
  lumImmunitySec: number;
  expertBeltBonusPct: number;
  critChanceBonus: number;
  critDamageBonusPct: number;
  kingsRockFlinchChance: number;
  quickClawChance: number;
  whiteHerbCooldownSec: number;
  brightPowderEvasion: number;
  healReceivedBonusPct: number;
  flameOrbIntervalSec: number;
  toxicOrbIntervalSec: number;
  immunityBreakers: Record<string, number>;
  ironBallBonusPct: number;
  weatherRockBonus: Partial<Record<"SUN" | "RAIN" | "SANDSTORM" | "HAIL", number>>;
  energyGainPct: number;
  energyFlatOnAttack: number;
  bossSlayerBonusPct: number;
  bossWardReductionMult: number;
}

export function createHeldItemInstance(templateId: string, level: number): HeldItemInstance {
  const clampedLevel = Math.max(0, Math.min(MAX_HELD_ITEM_LEVEL, Math.floor(level)));
  const uid = `hi_${Date.now().toString(36)}_${Math.floor(Math.random() * 0xffffff).toString(36)}`;
  return {
    uid,
    templateId,
    level: clampedLevel,
  };
}

export function pickRandomHeldItemTemplateId(rng?: SeededRng): string {
  const idx = rng
    ? rng.rangeInt(0, HELD_ITEM_TEMPLATE_LIST.length - 1)
    : Math.floor(Math.random() * HELD_ITEM_TEMPLATE_LIST.length);
  return HELD_ITEM_TEMPLATE_LIST[idx].id;
}

export function computeHeldItemModifiers(
  items: HeldItemInstance[],
  battleTimeSec = 0
): AggregatedHeldModifiers {
  const statAdds: Record<HeldItemStatKey, number> = {
    hp: 0,
    atk: 0,
    def: 0,
    spa: 0,
    spd: 0,
    spe: 0,
  };
  const typeBoosts: Record<string, number> = {};
  const typeReductions: Record<string, number> = {};
  let allTypeBoostMult = 1;
  let allTypeReductionMult = 1;
  let regenPct = 0;
  let lifestealPhysPct = 0;
  let lifestealSpecPct = 0;
  let reflectPhysPct = 0;
  let reflectSpecPct = 0;
  let hasScaling = false;
  let focusSashInvulnSec = 0;
  let lifeOrbDamagePct = 0;
  let airBalloonDurationSec = 0;
  let sitrusHealPct = 0;
  let lumImmunitySec = 0;
  let expertBeltBonusPct = 0;
  let critChanceBonus = 0;
  let critDamageBonusPct = 0;
  let kingsRockFlinchChance = 0;
  let quickClawChance = 0;
  let whiteHerbCooldownSec = 0;
  let brightPowderEvasion = 0;
  let healReceivedBonusPct = 0;
  let flameOrbIntervalSec = 0;
  let toxicOrbIntervalSec = 0;
  const immunityBreakers: Record<string, number> = {};
  let ironBallBonusPct = 0;
  const weatherRockBonus: Partial<Record<"SUN" | "RAIN" | "SANDSTORM" | "HAIL", number>> = {};
  let energyGainPct = 0;
  let energyFlatOnAttack = 0;
  let bossSlayerBonusPct = 0;
  let bossWardReductionMult = 1;

  const progress = Math.max(0, Math.min(1, battleTimeSec / SCALING_MAX_DURATION_SEC));
  const allInDecay = Math.max(0, 1 - battleTimeSec / ALLIN_DURATION_SEC);

  for (const item of items) {
    const tpl = getHeldItemTemplate(item.templateId);
    if (!tpl) continue;

    switch (tpl.category) {
      case "stat": {
        if (tpl.statKey) {
          statAdds[tpl.statKey] += calcHeldItemPrimaryPct(tpl, item.level);
        }
        break;
      }
      case "tradeoff": {
        const val = calcHeldItemPrimaryPct(tpl, item.level);
        if (tpl.statKey) {
          statAdds[tpl.statKey] += val;
        }
        if (tpl.penaltyStatKey) {
          statAdds[tpl.penaltyStatKey] -= val;
        }
        break;
      }
      case "type_boost": {
        const bonus = calcHeldItemPrimaryPct(tpl, item.level);
        if (tpl.elementType === "ALL") {
          allTypeBoostMult += bonus;
        } else if (tpl.elementType) {
          typeBoosts[tpl.elementType] = (typeBoosts[tpl.elementType] ?? 1) + bonus;
        }
        break;
      }
      case "type_reduction": {
        const red = calcHeldItemPrimaryPct(tpl, item.level);
        if (tpl.elementType === "ALL") {
          allTypeReductionMult *= Math.max(0.1, 1 - red);
        } else if (tpl.elementType) {
          const prevMult = typeReductions[tpl.elementType] ?? 1;
          typeReductions[tpl.elementType] = prevMult * Math.max(0.1, 1 - red);
        }
        break;
      }
      case "sustain": {
        const val = calcHeldItemPrimaryPct(tpl, item.level);
        const scope = tpl.sustainScope ?? "both";
        if (tpl.sustainKind === "regen") {
          regenPct += val;
        } else if (tpl.sustainKind === "lifesteal") {
          if (scope === "physical" || scope === "both") lifestealPhysPct += val;
          if (scope === "special" || scope === "both") lifestealSpecPct += val;
        } else if (tpl.sustainKind === "reflect") {
          if (scope === "physical" || scope === "both") reflectPhysPct += val;
          if (scope === "special" || scope === "both") reflectSpecPct += val;
        }
        break;
      }
      case "scaling": {
        hasScaling = true;
        if (tpl.statKey) {
          const { minPct, maxPct } = calcHeldItemScalingRange(tpl, item.level);
          statAdds[tpl.statKey] += minPct + (maxPct - minPct) * progress;
        }
        break;
      }
      case "allin": {
        hasScaling = true;
        if (tpl.statKey) {
          statAdds[tpl.statKey] += calcHeldItemPrimaryPct(tpl, item.level) * allInDecay;
        }
        break;
      }
      case "reactive": {
        const val = calcHeldItemPrimaryPct(tpl, item.level);
        switch (tpl.reactiveKind) {
          case "focus_sash":
            focusSashInvulnSec = Math.max(focusSashInvulnSec, val);
            break;
          case "life_orb":
            lifeOrbDamagePct += val;
            break;
          case "air_balloon":
            airBalloonDurationSec = Math.max(airBalloonDurationSec, val);
            break;
          case "sitrus_berry":
            sitrusHealPct += val;
            break;
          case "lum_berry":
            lumImmunitySec = Math.max(lumImmunitySec, val);
            break;
          case "expert_belt":
            expertBeltBonusPct += val;
            break;
          case "razor_claw":
            critChanceBonus += val;
            break;
          case "scope_lens":
            critDamageBonusPct += val;
            break;
          case "kings_rock":
            kingsRockFlinchChance += val;
            break;
          case "quick_claw":
            quickClawChance += val;
            break;
          case "white_herb":
            whiteHerbCooldownSec =
              whiteHerbCooldownSec > 0 ? Math.min(whiteHerbCooldownSec, val) : val;
            break;
          case "bright_powder":
            brightPowderEvasion += val;
            break;
          case "big_root":
            healReceivedBonusPct += val;
            break;
          case "flame_orb":
            flameOrbIntervalSec =
              flameOrbIntervalSec > 0 ? Math.min(flameOrbIntervalSec, val) : val;
            break;
          case "toxic_orb":
            toxicOrbIntervalSec =
              toxicOrbIntervalSec > 0 ? Math.min(toxicOrbIntervalSec, val) : val;
            break;
          case "break_ghost":
            immunityBreakers.Ghost = (immunityBreakers.Ghost ?? 0) + val;
            break;
          case "iron_ball":
            ironBallBonusPct += val;
            immunityBreakers.Flying = (immunityBreakers.Flying ?? 0) + val;
            break;
          case "break_steel":
            immunityBreakers.Steel = (immunityBreakers.Steel ?? 0) + val;
            break;
          case "break_ground":
            immunityBreakers.Ground = (immunityBreakers.Ground ?? 0) + val;
            break;
          case "break_dark":
            immunityBreakers.Dark = (immunityBreakers.Dark ?? 0) + val;
            break;
          case "break_normal":
            immunityBreakers.Normal = (immunityBreakers.Normal ?? 0) + val;
            break;
          case "break_fairy":
            immunityBreakers.Fairy = (immunityBreakers.Fairy ?? 0) + val;
            break;
          case "heat_rock":
            weatherRockBonus.SUN = Math.min(0.5, (weatherRockBonus.SUN ?? 0) + val);
            break;
          case "damp_rock":
            weatherRockBonus.RAIN = Math.min(0.5, (weatherRockBonus.RAIN ?? 0) + val);
            break;
          case "smooth_rock":
            weatherRockBonus.SANDSTORM = Math.min(0.5, (weatherRockBonus.SANDSTORM ?? 0) + val);
            break;
          case "icy_rock":
            weatherRockBonus.HAIL = Math.min(0.5, (weatherRockBonus.HAIL ?? 0) + val);
            break;
          case "cell_battery":
            energyGainPct += val;
            break;
          case "energy_root":
            energyFlatOnAttack += val;
            break;
          case "boss_slayer":
            bossSlayerBonusPct += val;
            break;
          case "boss_ward":
            bossWardReductionMult *= Math.max(0.15, 1 - val);
            break;
        }
        break;
      }
    }
  }

  return {
    statMults: {
      hp: Math.max(0.25, 1 + statAdds.hp),
      atk: Math.max(0.25, 1 + statAdds.atk),
      def: Math.max(0.25, 1 + statAdds.def),
      spa: Math.max(0.25, 1 + statAdds.spa),
      spd: Math.max(0.25, 1 + statAdds.spd),
      spe: Math.max(0.25, 1 + statAdds.spe),
    },
    typeBoosts,
    typeReductions,
    allTypeBoostMult,
    allTypeReductionMult,
    regenPct: Math.min(0.1, regenPct),
    lifestealPhysPct: Math.min(0.65, lifestealPhysPct),
    lifestealSpecPct: Math.min(0.65, lifestealSpecPct),
    reflectPhysPct: Math.min(0.65, reflectPhysPct),
    reflectSpecPct: Math.min(0.65, reflectSpecPct),
    hasScaling,
    focusSashInvulnSec,
    lifeOrbDamagePct: Math.min(0.6, lifeOrbDamagePct),
    airBalloonDurationSec,
    sitrusHealPct: Math.min(0.75, sitrusHealPct),
    lumImmunitySec,
    expertBeltBonusPct: Math.min(0.8, expertBeltBonusPct),
    critChanceBonus: Math.min(0.75, critChanceBonus),
    critDamageBonusPct: Math.min(1.5, critDamageBonusPct),
    kingsRockFlinchChance: Math.min(0.35, kingsRockFlinchChance),
    quickClawChance: Math.min(0.55, quickClawChance),
    whiteHerbCooldownSec,
    brightPowderEvasion: Math.min(0.35, brightPowderEvasion),
    healReceivedBonusPct: Math.min(1.0, healReceivedBonusPct),
    flameOrbIntervalSec,
    toxicOrbIntervalSec,
    immunityBreakers,
    ironBallBonusPct: Math.min(0.6, ironBallBonusPct),
    weatherRockBonus,
    energyGainPct: Math.min(1.2, energyGainPct),
    energyFlatOnAttack: Math.min(25, energyFlatOnAttack),
    bossSlayerBonusPct: Math.min(1.2, bossSlayerBonusPct),
    bossWardReductionMult: Math.max(0.15, bossWardReductionMult),
  };
}

export function canFuseHeldItems(
  a: HeldItemInstance,
  b: HeldItemInstance,
  equippedUids: Set<string>
): boolean {
  if (a.uid === b.uid) return false;
  if (a.templateId !== b.templateId) return false;
  if (a.level !== b.level) return false;
  if (a.level >= MAX_HELD_ITEM_LEVEL) return false;
  if (equippedUids.has(a.uid) || equippedUids.has(b.uid)) return false;
  return true;
}

export function fuseHeldItems(
  store: PlayerDataStore,
  uidA: string,
  uidB: string
): HeldItemInstance | null {
  const a = store.getHeldItemByUid(uidA);
  const b = store.getHeldItemByUid(uidB);
  if (!a || !b) return null;
  if (!canFuseHeldItems(a, b, store.getEquippedHeldItemUids())) return null;

  store.removeHeldItemsByUid(new Set([a.uid, b.uid]), false);
  const upgraded = store.addHeldItem(a.templateId, a.level + 1, true);
  return upgraded;
}

export function autoFuseAllHeldItems(store: PlayerDataStore): {
  fusionsCount: number;
  created: HeldItemInstance[];
} {
  let fusionsCount = 0;
  const created: HeldItemInstance[] = [];
  const equipped = store.getEquippedHeldItemUids();

  for (let lvl = 0; lvl < MAX_HELD_ITEM_LEVEL; lvl++) {
    const byTemplate = new Map<string, HeldItemInstance[]>();
    for (const item of store.heldItems) {
      if (item.level !== lvl || equipped.has(item.uid)) continue;
      const list = byTemplate.get(item.templateId) ?? [];
      list.push(item);
      byTemplate.set(item.templateId, list);
    }

    const toRemove = new Set<string>();
    const toAdd: Array<{ templateId: string; level: number }> = [];

    for (const [templateId, list] of byTemplate.entries()) {
      for (let i = 0; i + 1 < list.length; i += 2) {
        toRemove.add(list[i].uid);
        toRemove.add(list[i + 1].uid);
        toAdd.push({ templateId, level: lvl + 1 });
        fusionsCount += 1;
      }
    }

    if (toRemove.size > 0) {
      store.removeHeldItemsByUid(toRemove, false);
      for (const next of toAdd) {
        created.push(store.addHeldItem(next.templateId, next.level, false));
      }
    }
  }

  if (fusionsCount > 0) {
    store.notify();
  }
  return { fusionsCount, created };
}

export const FORGE_NEW_HELD_ITEM_DUST_COST = 150;

export function getHeldItemRecycleDust(level: number): number {
  const L = Math.max(0, Math.min(MAX_HELD_ITEM_LEVEL, Math.floor(level)));
  return Math.round(10 * Math.pow(1.35, L));
}

export function getHeldItemUpgradeDustCost(level: number): number {
  const L = Math.max(0, Math.min(MAX_HELD_ITEM_LEVEL - 1, Math.floor(level)));
  return Math.round(40 * Math.pow(1.42, L));
}

export function recycleHeldItems(store: PlayerDataStore, uids: Set<string>): number {
  const equipped = store.getEquippedHeldItemUids();
  const validUids = new Set<string>();
  let totalDust = 0;
  for (const uid of uids) {
    if (equipped.has(uid)) continue;
    const item = store.getHeldItemByUid(uid);
    if (!item) continue;
    validUids.add(uid);
    totalDust += getHeldItemRecycleDust(item.level);
  }
  if (validUids.size === 0) return 0;
  store.removeHeldItemsByUid(validUids, false);
  store.addTowerDust(totalDust, true);
  return totalDust;
}

export function upgradeHeldItemWithDust(
  store: PlayerDataStore,
  uid: string
): HeldItemInstance | null {
  const item = store.getHeldItemByUid(uid);
  if (!item || item.level >= MAX_HELD_ITEM_LEVEL) return null;
  if (store.getEquippedHeldItemUids().has(uid)) return null;
  const cost = getHeldItemUpgradeDustCost(item.level);
  if (!store.spendTowerDust(cost, false)) return null;
  store.removeHeldItemsByUid(new Set([uid]), false);
  const upgraded = store.addHeldItem(item.templateId, item.level + 1, true);
  return upgraded;
}

export function forgeHeldItemWithDust(
  store: PlayerDataStore,
  templateId: string
): HeldItemInstance | null {
  if (!getHeldItemTemplate(templateId)) return null;
  if (!store.spendTowerDust(FORGE_NEW_HELD_ITEM_DUST_COST, false)) return null;
  const created = store.addHeldItem(templateId, 0, true);
  return created;
}
