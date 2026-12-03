import type { StatStageKey } from "../types/assets";
import { WEATHER_META, type FieldState, type WeatherType } from "./BattleField";
import type { BattleHook, BattleUnitView } from "./BattleHooks";
import { getTypeEffectiveness } from "./TypeChart";

export interface AbilityInfo {
  name: string;
  description: string;
  implemented: boolean;
}

const ABILITY_DESCRIPTIONS: Record<string, string> = {
  Drought: "Ao entrar em batalha, invoca Sol Forte por 25s.",
  Drizzle: "Ao entrar em batalha, invoca Chuva por 25s.",
  "Sand Stream": "Ao entrar em batalha, invoca Tempestade de Areia por 25s.",
  "Snow Warning": "Ao entrar em batalha, invoca Granizo por 25s.",
  Intimidate: "Ao entrar em batalha, reduz o ATK dos inimigos (-1).",
  Download: "Ao entrar em batalha, aumenta ATK ou SpA (+1) conforme menor defesa inimiga.",
  "Swift Swim": "Sob Chuva, recebe +50% de Speed.",
  Chlorophyll: "Sob Sol Forte, recebe +50% de Speed.",
  "Sand Rush": "Sob Tempestade de Areia, recebe +50% de Speed e imunidade à areia.",
  "Slush Rush": "Sob Granizo, recebe +50% de Speed e imunidade ao granizo.",
  "Solar Power": "Sob Sol Forte, +35% SpA, mas perde 3% de HP por ação.",
  "Flower Gift": "Sob Sol Forte, aumenta ATK e SpD em +25% para a equipe.",
  "Cloud Nine": "Neutraliza os efeitos de clima enquanto estiver vivo.",
  "Air Lock": "Neutraliza os efeitos de clima enquanto estiver vivo.",
  "Huge Power": "Aumenta o ATK em +65%.",
  "Pure Power": "Aumenta o ATK em +65%.",
  Hustle: "Aumenta o ATK em +35%.",
  Guts: "+40% ATK e ignora penalidade de Burn quando estiver com status negativo.",
  "Quick Feet": "+40% Speed quando estiver com status negativo.",
  "Marvel Scale": "+40% Defense quando estiver com status negativo.",
  "Flare Boost": "+40% SpA quando estiver queimado (Burn).",
  "Toxic Boost": "+40% ATK quando estiver envenenado (Poison/Toxic).",
  "Slow Start": "Nos primeiros 10s da batalha, ATK e Speed ficam em 65%.",
  Defeatist: "Com HP <= 50%, ATK e SpA ficam em 65%.",
  Levitate: "Imunidade total a golpes do tipo Ground.",
  "Water Absorb": "Imune a Water e cura 15% do HP máx ao ser atingido por Water.",
  "Dry Skin": "Imune a Water (cura 15% HP) e regenera na Chuva; sofre +25% de Fire e dano no Sol.",
  "Volt Absorb": "Imune a Electric e cura 15% do HP máx ao ser atingido por Electric.",
  "Flash Fire": "Imune a Fire e ganha +40% de dano Fire até o fim da batalha.",
  "Storm Drain": "Imune a Water e ganha +1 SpA ao ser atingido por Water.",
  "Lightning Rod": "Imune a Electric e ganha +1 SpA ao ser atingido por Electric.",
  "Sap Sipper": "Imune a Grass e ganha +1 ATK ao ser atingido por Grass.",
  "Motor Drive": "Imune a Electric e ganha +1 Speed ao ser atingido por Electric.",
  Telepathy: "Imune a fogo amigo de golpes aliados.",
  "Wonder Guard": "Só recebe dano de golpes Super Efetivos.",
  "Thick Fat": "Reduz em 50% o dano recebido de Fire e Ice.",
  Heatproof: "Reduz em 50% o dano recebido de Fire.",
  "Solid Rock": "Reduz em 25% o dano de golpes Super Efetivos.",
  Filter: "Reduz em 25% o dano de golpes Super Efetivos.",
  Multiscale: "Com HP cheio (100%), reduz pela metade o próximo dano recebido.",
  "Battle Armor": "Impede acertos críticos contra este Pokémon.",
  "Shell Armor": "Impede acertos críticos contra este Pokémon.",
  "Sand Veil": "Sob Tempestade de Areia, reduz dano recebido em 15% e é imune à areia.",
  "Snow Cloak": "Sob Granizo, reduz dano recebido em 15% e é imune ao granizo.",
  "Friend Guard": "Reduz em 15% o dano recebido pelos aliados na arena.",
  Overcoat: "Imune ao dano por ação de Tempestade de Areia e Granizo.",
  "Magic Guard": "Imune a dano indireto (Burn, Poison, Clima, Recoil e Espinhos).",
  Blaze: "Com HP <= 35%, golpes Fire causam +50% de dano.",
  Torrent: "Com HP <= 35%, golpes Water causam +50% de dano.",
  Overgrow: "Com HP <= 35%, golpes Grass causam +50% de dano.",
  Swarm: "Com HP <= 35%, golpes Bug causam +50% de dano.",
  Technician: "Golpes com poder <= 60 causam +50% de dano.",
  Adaptability: "Aumenta o bônus de STAB em +33% nos golpes do mesmo tipo.",
  "Super Luck": "Aumenta drasticamente a chance de acerto crítico.",
  Sniper: "Acertos críticos causam +35% de dano extra.",
  Scrappy: "Golpes Normal e Fighting atingem Pokémon Ghost normalmente.",
  "Tinted Lens": "Golpes pouco efetivos causam +50% de dano.",
  "Sand Force": "Sob Tempestade de Areia, golpes Rock/Ground/Steel causam +30% de dano.",
  "Iron Fist": "Golpes de soco causam +20% de dano.",
  Sharpness: "Golpes de corte causam +35% de dano.",
  "Sheer Force": "Golpes com efeito secundário causam +25% de dano (sem aplicar o efeito extra).",
  Reckless: "Golpes com recoil causam +25% de dano.",
  Analytic: "Causa +15% de dano quando ataca mais lento que o alvo.",
  "Mold Breaker": "Ignora habilidades defensivas e imunidades do alvo ao atacar.",
  Turboblaze: "Ignora habilidades defensivas e imunidades do alvo ao atacar.",
  Teravolt: "Ignora habilidades defensivas e imunidades do alvo ao atacar.",
  "Rock Head": "Não sofre dano de recoil ao usar golpes como Double-Edge e Flare Blitz.",
  Sturdy: "Com HP cheio (100%), sobrevive a um golpe letal com 1 de HP (1x/batalha).",
  Static: "25% de chance de paralisar quem atacar com golpe físico.",
  "Flame Body": "25% de chance de queimar quem atacar com golpe físico.",
  "Poison Point": "25% de chance de envenenar quem atacar com golpe físico.",
  "Effect Spore": "25% de chance de aplicar Poison, Paralysis ou Sleep em ataques físicos recebidos.",
  "Rough Skin": "Reflete 10% do dano físico recebido de volta ao atacante.",
  "Iron Barbs": "Reflete 10% do dano físico recebido de volta ao atacante.",
  "Poison Touch": "20% de chance de envenenar o alvo ao acertar golpe físico.",
  "Weak Armor": "Ao sofrer golpe físico, perde -1 DEF e ganha +1 Speed.",
  Aftermath: "Ao ser derrotado por golpe físico, causa 15% do HP máx ao atacante.",
  Justified: "Ao sofrer golpe Dark, ganha +1 ATK.",
  Rattled: "Ao sofrer golpe Bug, Ghost ou Dark, ganha +1 Speed.",
  Moxie: "Ao derrotar um inimigo, ganha +1 ATK.",
  Immunity: "Imune a Poison e Toxic.",
  Limber: "Imune a Paralysis.",
  Insomnia: "Imune a Sleep.",
  "Vital Spirit": "Imune a Sleep.",
  "Water Veil": "Imune a Burn.",
  "Magma Armor": "Imune a Freeze.",
  "Own Tempo": "Imune a Confusion.",
  "Inner Focus": "Imune a Flinch.",
  "Leaf Guard": "Sob Sol Forte, fica imune a condições de status.",
  "Clear Body": "Impede que reduzam seus estágios de atributo.",
  "White Smoke": "Impede que reduzam seus estágios de atributo.",
  "Hyper Cutter": "Impede redução do estágio de ATK.",
  "Big Pecks": "Impede redução do estágio de DEF.",
  "Keen Eye": "Impede redução de precisão (ACC).",
  Defiant: "Ganha +2 ATK quando qualquer atributo seu é reduzido por terceiros.",
  Competitive: "Ganha +2 SpA quando qualquer atributo seu é reduzido por terceiros.",
  "Speed Boost": "A cada 4 ações, ganha +1 Speed.",
  "Rain Dish": "Sob Chuva, recupera 4% do HP máx por ação.",
  "Ice Body": "Sob Granizo, recupera 4% do HP máx por ação.",
  Hydration: "Sob Chuva, cura automaticamente condições de status após agir.",
  "Shed Skin": "30% de chance de curar condição de status após agir.",
  "Natural Cure": "40% de chance de curar condição de status após agir.",
  Regenerator: "Recupera 2% do HP máx por ação.",
  Healer: "25% de chance por ação de curar o status negativo de um aliado.",
  "Poison Heal": "Em vez de perder HP por Poison/Toxic, recupera 6% do HP máx por ação.",
  "Bad Dreams": "Causa 6% de dano por ação a inimigos dormindo (Sleep).",
};

export function getAbilityInfo(name: string): AbilityInfo {
  const clean = name.trim();
  const desc = ABILITY_DESCRIPTIONS[clean];
  return {
    name: clean || "Nenhuma",
    description: desc ?? "Habilidade passiva da espécie.",
    implemented: Boolean(desc),
  };
}

const WEATHER_SETTERS: Record<
  string,
  { weather: WeatherType; label: string; vfx: string; sfx: string }
> = {
  Drought: { weather: "SUN", label: "SOL FORTE!", vfx: "Sun", sfx: "DUN_Sunny_Day" },
  Drizzle: { weather: "RAIN", label: "CHUVA!", vfx: "Rain", sfx: "DUN_Rain_Dance" },
  "Sand Stream": { weather: "SANDSTORM", label: "AREIA!", vfx: "Sand_Tomb_Sand", sfx: "DUN_Sandstorm" },
  "Snow Warning": { weather: "HAIL", label: "GRANIZO!", vfx: "Hail", sfx: "DUN_Hail" },
};

const WEATHER_SPEED_ABILITY: Record<string, WeatherType> = {
  "Swift Swim": "RAIN",
  Chlorophyll: "SUN",
  "Sand Rush": "SANDSTORM",
  "Slush Rush": "HAIL",
};

const PINCH_TYPE: Record<string, string> = {
  Blaze: "Fire",
  Torrent: "Water",
  Overgrow: "Grass",
  Swarm: "Bug",
};

const TYPE_HEAL_ABSORB: Record<string, { moveType: string; color: string }> = {
  "Water Absorb": { moveType: "Water", color: "#38bdf8" },
  "Dry Skin": { moveType: "Water", color: "#38bdf8" },
  "Volt Absorb": { moveType: "Electric", color: "#facc15" },
};

const TYPE_STAGE_ABSORB: Record<string, { moveType: string; stat: StatStageKey; label: string }> = {
  "Storm Drain": { moveType: "Water", stat: "spa", label: "STORM DRAIN!" },
  "Lightning Rod": { moveType: "Electric", stat: "spa", label: "LIGHTNING ROD!" },
  "Sap Sipper": { moveType: "Grass", stat: "atk", label: "SAP SIPPER!" },
  "Motor Drive": { moveType: "Electric", stat: "spe", label: "MOTOR DRIVE!" },
};

const STATUS_IMMUNITY: Record<string, { statuses: string[]; label: string }> = {
  Immunity: { statuses: ["POISON", "BAD_POISON"], label: "IMUNE!" },
  Limber: { statuses: ["PARALYSIS"], label: "LIMBER!" },
  Insomnia: { statuses: ["SLEEP"], label: "INSÔNIA!" },
  "Vital Spirit": { statuses: ["SLEEP"], label: "VITAL SPIRIT!" },
  "Water Veil": { statuses: ["BURN"], label: "WATER VEIL!" },
  "Magma Armor": { statuses: ["FREEZE"], label: "MAGMA ARMOR!" },
  "Own Tempo": { statuses: ["CONFUSION"], label: "OWN TEMPO!" },
  "Inner Focus": { statuses: ["FLINCH"], label: "INNER FOCUS!" },
};

const CONTACT_STATUS_ABILITY: Record<string, string> = {
  Static: "PARALYSIS",
  "Flame Body": "BURN",
  "Poison Point": "POISON",
};

const IGNORE_DEF_ABILITIES = new Set(["Mold Breaker", "Turboblaze", "Teravolt"]);

const PUNCH_SLUGS = new Set([
  "bullet_punch",
  "comet_punch",
  "dizzy_punch",
  "drain_punch",
  "dynamic_punch",
  "fire_punch",
  "focus_punch",
  "hammer_arm",
  "ice_punch",
  "mach_punch",
  "mega_punch",
  "meteor_mash",
  "power_up_punch",
  "shadow_punch",
  "sky_uppercut",
  "thunder_punch",
]);

const SHARP_SLUGS = new Set([
  "aerial_ace",
  "air_cutter",
  "air_slash",
  "aqua_cutter",
  "ceaseless_edge",
  "cross_poison",
  "cut",
  "fury_cutter",
  "leaf_blade",
  "night_slash",
  "population_bomb",
  "psycho_cut",
  "razor_leaf",
  "razor_shell",
  "sacred_sword",
  "slash",
  "x_scissor",
]);

function hasEffectForSheerForce(
  slug: string,
  getMoveEffect?: (s: string) => { status?: string; selfStats?: unknown; targetStats?: unknown } | undefined
): boolean {
  const eff = getMoveEffect?.(slug);
  if (!eff) return false;
  return Boolean(eff.status || eff.selfStats || eff.targetStats);
}

/**
 * Central Ability combat hook registered per battle on BattleEventBus.
 */
export function createAbilityCombatHook(
  field: FieldState,
  getUnits: () => BattleUnitView[]
): BattleHook {
  const sturdyUsed = new Set<string>();
  const flashFireActive = new Set<string>();
  const actionCounts = new Map<string, number>();

  return {
    id: "abilities_core",
    source: "ability",
    priority: 15,

    onBattleStart(ctx) {
      const units = ctx.getAllUnits();
      const ordered = units
        .filter((u) => !u.estaDerrotado)
        .map((u) => ({ unit: u, spe: u.getStat("spe"), tie: ctx.rng.next() }))
        .sort((a, b) => (b.spe !== a.spe ? b.spe - a.spe : a.tie - b.tie));

      for (const { unit: u } of ordered) {
        if (u.estaDerrotado) continue;

        const weatherSetter = WEATHER_SETTERS[u.ability];
        if (weatherSetter) {
          field.setWeather(weatherSetter.weather, 25, units, u.ability);
          const meta = WEATHER_META[weatherSetter.weather];
          ctx.spawnFloatingText(u.x, u.y - 30, weatherSetter.label, meta.color);
          ctx.playWeatherVfx?.(weatherSetter.vfx, weatherSetter.sfx);
        }

        if (u.ability === "Intimidate") {
          ctx.spawnFloatingText(u.x, u.y - 30, "INTIMIDATE!", "#f97316");
          ctx.playStatusVfx?.(u, "Growl");
          ctx.playSfx?.("DUN_Growl", 0.22);
          for (const enemy of ctx.getEnemiesOf(u)) {
            if (!enemy.estaDerrotado) {
              ctx.modifyStatStage(enemy, "atk", -1, u);
            }
          }
        } else if (u.ability === "Download") {
          const foes = ctx.getEnemiesOf(u).filter((e) => !e.estaDerrotado);
          if (foes.length > 0) {
            const totalDef = foes.reduce((sum, e) => sum + e.getStat("def"), 0);
            const totalSpd = foes.reduce((sum, e) => sum + e.getStat("spd"), 0);
            ctx.modifyStatStage(u, totalDef <= totalSpd ? "atk" : "spa", 1, u);
          }
        }
      }
    },

    onModifyStat(event) {
      const u = event.unit;
      const ab = u.ability;
      const units = getUnits();
      const weather = field.getEffectiveWeather(units);

      if (event.stat === "spe" && WEATHER_SPEED_ABILITY[ab] === weather) {
        event.multiplier *= 1.5;
      }
      if (ab === "Solar Power" && weather === "SUN" && event.stat === "spa") {
        event.multiplier *= 1.35;
      }
      if (weather === "SUN" && (event.stat === "atk" || event.stat === "spd")) {
        const allyHasFlowerGift = units.some(
          (other) => !other.estaDerrotado && other.isAlly === u.isAlly && other.ability === "Flower Gift"
        );
        if (allyHasFlowerGift) {
          event.multiplier *= 1.25;
        }
      }

      if ((ab === "Huge Power" || ab === "Pure Power") && event.stat === "atk") {
        event.multiplier *= 1.65;
      } else if (ab === "Hustle" && event.stat === "atk") {
        event.multiplier *= 1.35;
      } else if (ab === "Guts" && event.stat === "atk" && u.statusCondition !== "NONE") {
        event.multiplier *= 1.4;
      } else if (ab === "Quick Feet" && event.stat === "spe" && u.statusCondition !== "NONE") {
        event.multiplier *= 1.4;
      } else if (ab === "Marvel Scale" && event.stat === "def" && u.statusCondition !== "NONE") {
        event.multiplier *= 1.4;
      } else if (ab === "Flare Boost" && event.stat === "spa" && u.statusCondition === "BURN") {
        event.multiplier *= 1.4;
      } else if (
        ab === "Toxic Boost" &&
        event.stat === "atk" &&
        (u.statusCondition === "POISON" || u.statusCondition === "BAD_POISON")
      ) {
        event.multiplier *= 1.4;
      } else if (
        ab === "Slow Start" &&
        event.battleTimeSec < 10 &&
        (event.stat === "atk" || event.stat === "spe")
      ) {
        event.multiplier *= 0.65;
      } else if (
        ab === "Defeatist" &&
        u.currentHp <= u.maxHp * 0.5 &&
        (event.stat === "atk" || event.stat === "spa")
      ) {
        event.multiplier *= 0.65;
      }
    },

    onBeforeDamage(event, ctx) {
      const atk = event.attacker;
      const def = event.defender;
      const defAb = def.ability;
      const atkAb = atk.ability;
      const ignoreDef = IGNORE_DEF_ABILITIES.has(atkAb);
      const eff = getTypeEffectiveness(event.move.type, def.types);
      const units = ctx.getAllUnits();
      const weather = field.getEffectiveWeather(units);

      if (!ignoreDef) {
        if (
          defAb === "Levitate" &&
          event.move.type === "Ground" &&
          atk.getHeldModifiers(event.battleTimeSec).ironBallBonusPct <= 0
        ) {
          event.cancel = true;
          event.cancelLabel = "LEVITATE!";
          return;
        }
        const healAbs = TYPE_HEAL_ABSORB[defAb];
        if (healAbs && event.move.type === healAbs.moveType) {
          event.cancel = true;
          event.cancelLabel = "ABSORVEU!";
          ctx.healUnit(def, Math.max(1, Math.floor(def.maxHp * 0.15)), {
            color: healAbs.color,
            vfx: "Absorb",
          });
          ctx.playSfx?.("DUN_Heal", 0.2);
          return;
        }
        if (defAb === "Flash Fire" && event.move.type === "Fire") {
          event.cancel = true;
          event.cancelLabel = "FLASH FIRE!";
          flashFireActive.add(def.uniqueId);
          ctx.playStatusVfx?.(def, "Ember");
          ctx.playSfx?.("DUN_Flash", 0.2);
          return;
        }
        const stageAbs = TYPE_STAGE_ABSORB[defAb];
        if (stageAbs && event.move.type === stageAbs.moveType) {
          event.cancel = true;
          event.cancelLabel = stageAbs.label;
          ctx.modifyStatStage(def, stageAbs.stat, 1, def);
          return;
        }
        if (defAb === "Telepathy" && atk.isAlly === def.isAlly && atk.uniqueId !== def.uniqueId) {
          event.cancel = true;
          event.cancelLabel = "TELEPATHY!";
          return;
        }
        if (defAb === "Wonder Guard" && eff < 2) {
          event.cancel = true;
          event.cancelLabel = "WONDER GUARD!";
          return;
        }

        if (defAb === "Thick Fat" && (event.move.type === "Fire" || event.move.type === "Ice")) {
          event.damageMultiplier *= 0.5;
        } else if (defAb === "Heatproof" && event.move.type === "Fire") {
          event.damageMultiplier *= 0.5;
        } else if (defAb === "Dry Skin" && event.move.type === "Fire") {
          event.damageMultiplier *= 1.25;
        }

        if ((defAb === "Solid Rock" || defAb === "Filter") && eff >= 2) {
          event.damageMultiplier *= 0.75;
        }
        if (defAb === "Multiscale" && def.currentHp >= def.maxHp) {
          event.damageMultiplier *= 0.5;
        }
        if (defAb === "Battle Armor" || defAb === "Shell Armor") {
          event.preventCrit = true;
        }
        if (
          (defAb === "Sand Veil" && weather === "SANDSTORM") ||
          (defAb === "Snow Cloak" && weather === "HAIL")
        ) {
          event.damageMultiplier *= 0.85;
        }
        const hasFriendGuard = units.some(
          (other) =>
            !other.estaDerrotado &&
            other.isAlly === def.isAlly &&
            other.uniqueId !== def.uniqueId &&
            other.ability === "Friend Guard"
        );
        if (hasFriendGuard) {
          event.damageMultiplier *= 0.85;
        }
      }

      if (PINCH_TYPE[atkAb] === event.move.type && atk.currentHp <= atk.maxHp * 0.35) {
        event.damageMultiplier *= 1.5;
      }
      if (atkAb === "Flash Fire" && flashFireActive.has(atk.uniqueId) && event.move.type === "Fire") {
        event.damageMultiplier *= 1.4;
      }
      if (atkAb === "Technician" && event.move.base_power <= 60) {
        event.damageMultiplier *= 1.5;
      }
      if (atkAb === "Adaptability" && atk.types.includes(event.move.type)) {
        event.damageMultiplier *= 1.333;
      }
      if (atkAb === "Super Luck") {
        event.highCrit = true;
      }
      if (atkAb === "Sniper") {
        event.critMultBonus = (event.critMultBonus ?? 1) * 1.35;
      }
      if (atkAb === "Guts") {
        event.ignoreBurnPenalty = true;
      }
      if (atkAb === "Scrappy") {
        event.ignoreGhostImmunity = true;
      }
      if (atkAb === "Tinted Lens" && eff > 0 && eff < 1) {
        event.damageMultiplier *= 1.5;
      }
      if (
        atkAb === "Sand Force" &&
        weather === "SANDSTORM" &&
        (event.move.type === "Rock" || event.move.type === "Ground" || event.move.type === "Steel")
      ) {
        event.damageMultiplier *= 1.3;
      }
      if (atkAb === "Iron Fist" && PUNCH_SLUGS.has(event.move.slug)) {
        event.damageMultiplier *= 1.2;
      }
      if (atkAb === "Sharpness" && SHARP_SLUGS.has(event.move.slug)) {
        event.damageMultiplier *= 1.35;
      }
      if (atkAb === "Sheer Force" && hasEffectForSheerForce(event.move.slug, ctx.getMoveEffect)) {
        event.damageMultiplier *= 1.25;
      }
      if (atkAb === "Reckless" && (ctx.getMoveEffect?.(event.move.slug)?.recoilPct ?? 0) > 0) {
        event.damageMultiplier *= 1.25;
      }
      if (atkAb === "Analytic" && atk.getStat("spe") < def.getStat("spe")) {
        event.damageMultiplier *= 1.15;
      }
    },

    onLethalDamage(event) {
      if (event.surviveWithHp && event.surviveWithHp > 0) return;
      const def = event.defender;
      if (def.ability === "Sturdy" && !sturdyUsed.has(def.uniqueId) && def.currentHp >= def.maxHp) {
        sturdyUsed.add(def.uniqueId);
        event.surviveWithHp = 1;
        event.consumedLabel = "STURDY!";
        event.consumedColor = "#facc15";
      }
    },

    onAfterDamage(event, ctx) {
      if (event.totalDealt <= 0) return;
      const atk = event.attacker;
      const def = event.defender;

      if (event.move.category === "Physical" && !atk.estaDerrotado) {
        const contactStatus = CONTACT_STATUS_ABILITY[def.ability];
        if (contactStatus && ctx.rng.next() < 0.25) {
          ctx.applyStatus(atk, contactStatus);
        } else if (def.ability === "Effect Spore" && ctx.rng.next() < 0.25) {
          const pool = ["POISON", "PARALYSIS", "SLEEP"] as const;
          ctx.applyStatus(atk, pool[ctx.rng.rangeInt(0, pool.length - 1)]);
        }

        if ((def.ability === "Rough Skin" || def.ability === "Iron Barbs") && !atk.estaDerrotado) {
          ctx.damageUnit(atk, Math.max(1, Math.floor(event.totalDealt * 0.1)), {
            labelPrefix: "ESPINHO -",
            color: "#f97316",
            allowLethalHook: true,
            isIndirect: true,
          });
        }

        if (atk.ability === "Poison Touch" && !def.estaDerrotado && ctx.rng.next() < 0.2) {
          ctx.applyStatus(def, "POISON");
        }

        if (def.ability === "Weak Armor" && !def.estaDerrotado) {
          ctx.modifyStatStage(def, "def", -1, def);
          ctx.modifyStatStage(def, "spe", 1, def);
        }

        if (def.ability === "Aftermath" && def.estaDerrotado && !atk.estaDerrotado) {
          ctx.damageUnit(atk, Math.max(1, Math.floor(atk.maxHp * 0.15)), {
            labelPrefix: "AFTERMATH -",
            color: "#ef4444",
            allowLethalHook: true,
            isIndirect: true,
          });
        }
      }

      if (!def.estaDerrotado) {
        if (def.ability === "Justified" && event.move.type === "Dark") {
          ctx.modifyStatStage(def, "atk", 1, def);
        }
        if (
          def.ability === "Rattled" &&
          (event.move.type === "Bug" || event.move.type === "Ghost" || event.move.type === "Dark")
        ) {
          ctx.modifyStatStage(def, "spe", 1, def);
        }
      }

      if (!atk.estaDerrotado && def.estaDerrotado && atk.ability === "Moxie") {
        ctx.modifyStatStage(atk, "atk", 1, atk);
      }
    },

    onStatusApplied(event, ctx) {
      const ab = event.target.ability;
      const rule = STATUS_IMMUNITY[ab];
      if (rule && rule.statuses.includes(event.statusName)) {
        event.cancel = true;
        event.cancelLabel = rule.label;
        return;
      }
      if (ab === "Leaf Guard" && field.getEffectiveWeather(ctx.getAllUnits()) === "SUN") {
        event.cancel = true;
        event.cancelLabel = "LEAF GUARD!";
      }
    },

    onBeforeStatStage(event, ctx) {
      if (event.delta >= 0) return;
      const ab = event.target.ability;
      if (ab === "Clear Body" || ab === "White Smoke") {
        event.cancel = true;
        event.cancelLabel = "CLEAR BODY!";
        return;
      }
      if (ab === "Hyper Cutter" && event.stat === "atk") {
        event.cancel = true;
        event.cancelLabel = "HYPER CUTTER!";
        return;
      }
      if (ab === "Big Pecks" && event.stat === "def") {
        event.cancel = true;
        event.cancelLabel = "BIG PECKS!";
        return;
      }
      if (ab === "Keen Eye" && event.stat === "acc") {
        event.cancel = true;
        event.cancelLabel = "KEEN EYE!";
        return;
      }

      if (event.source && event.source.uniqueId !== event.target.uniqueId) {
        if (ab === "Defiant") {
          ctx.modifyStatStage(event.target, "atk", 2, event.target);
        } else if (ab === "Competitive") {
          ctx.modifyStatStage(event.target, "spa", 2, event.target);
        }
      }
    },

    onActionEnd(event, ctx) {
      const u = event.unit;
      if (u.estaDerrotado) return;
      const ab = u.ability;
      const weather = field.getEffectiveWeather(ctx.getAllUnits());

      if (ab === "Speed Boost") {
        const nextCount = (actionCounts.get(u.uniqueId) ?? 0) + 1;
        actionCounts.set(u.uniqueId, nextCount);
        if (nextCount % 4 === 0) {
          ctx.modifyStatStage(u, "spe", 1, u);
        }
      }

      if ((ab === "Rain Dish" || ab === "Dry Skin") && weather === "RAIN" && u.currentHp < u.maxHp) {
        ctx.healUnit(u, Math.max(1, Math.floor(u.maxHp * 0.04)), { color: "#38bdf8" });
      }
      if (ab === "Ice Body" && weather === "HAIL" && u.currentHp < u.maxHp) {
        ctx.healUnit(u, Math.max(1, Math.floor(u.maxHp * 0.04)), { color: "#7dd3fc" });
      }
      if ((ab === "Solar Power" || ab === "Dry Skin") && weather === "SUN") {
        ctx.damageUnit(u, Math.max(1, Math.floor(u.maxHp * 0.03)), {
          labelPrefix: "SOL -",
          color: "#f59e0b",
          allowLethalHook: false,
          isIndirect: true,
        });
        if (u.estaDerrotado) return;
      }

      if (u.statusCondition !== "NONE") {
        if (ab === "Hydration" && weather === "RAIN") {
          ctx.applyStatus(u, "NONE");
          ctx.spawnFloatingText(u.x, u.y - 26, "HYDRATION!", "#38bdf8");
          ctx.playStatusVfx?.(u, "Heal_Bell");
          ctx.playSfx?.("DUN_Heal_Bell", 0.2);
        } else if (ab === "Shed Skin" && ctx.rng.next() < 0.3) {
          ctx.applyStatus(u, "NONE");
          ctx.spawnFloatingText(u.x, u.y - 26, "SHED SKIN!", "#4ade80");
          ctx.playStatusVfx?.(u, "Heal_Bell");
          ctx.playSfx?.("DUN_Heal_Bell", 0.2);
        } else if (ab === "Natural Cure" && ctx.rng.next() < 0.4) {
          ctx.applyStatus(u, "NONE");
          ctx.spawnFloatingText(u.x, u.y - 26, "NATURAL CURE!", "#4ade80");
          ctx.playStatusVfx?.(u, "Heal_Bell");
          ctx.playSfx?.("DUN_Heal_Bell", 0.2);
        }
      }

      if (ab === "Regenerator" && u.currentHp < u.maxHp) {
        ctx.healUnit(u, Math.max(1, Math.floor(u.maxHp * 0.02)), { color: "#4ade80" });
      }

      if (ab === "Healer" && ctx.rng.next() < 0.25) {
        const sickAlly = ctx
          .getAlliesOf(u)
          .find((a) => !a.estaDerrotado && a.statusCondition !== "NONE");
        if (sickAlly) {
          ctx.applyStatus(sickAlly, "NONE");
          ctx.spawnFloatingText(sickAlly.x, sickAlly.y - 26, "HEALER!", "#4ade80");
          ctx.playStatusVfx?.(sickAlly, "Heal_Bell");
          ctx.playSfx?.("DUN_Heal_Bell", 0.2);
        }
      }

      if (ab === "Bad Dreams") {
        for (const foe of ctx.getEnemiesOf(u)) {
          if (!foe.estaDerrotado && foe.statusCondition === "SLEEP") {
            ctx.damageUnit(foe, Math.max(1, Math.floor(foe.maxHp * 0.06)), {
              labelPrefix: "PESADELO -",
              color: "#a855f7",
              allowLethalHook: false,
              isIndirect: true,
            });
          }
        }
      }
    },
  };
}
