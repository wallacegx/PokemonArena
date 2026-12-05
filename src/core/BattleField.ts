import type { BattleHook, BattleUnitView } from "./BattleHooks";

export type WeatherType = "NONE" | "SUN" | "RAIN" | "SANDSTORM" | "HAIL";

export interface WeatherMeta {
  type: WeatherType;
  name: string;
  icon: string;
  color: string;
  tintHex: number;
  tintAlpha: number;
  description: string;
}

export const WEATHER_META: Record<WeatherType, WeatherMeta> = {
  NONE: {
    type: "NONE",
    name: "",
    icon: "",
    color: "#94a3b8",
    tintHex: 0x000000,
    tintAlpha: 0,
    description: "",
  },
  SUN: {
    type: "SUN",
    name: "Sol Forte",
    icon: "☀️",
    color: "#f59e0b",
    tintHex: 0xfbbf24,
    tintAlpha: 0.1,
    description: "+50% Fogo • -50% Água • Ativa Chlorophyll / Solar Power",
  },
  RAIN: {
    type: "RAIN",
    name: "Chuva",
    icon: "🌧️",
    color: "#38bdf8",
    tintHex: 0x38bdf8,
    tintAlpha: 0.11,
    description: "+50% Água • -50% Fogo • Ativa Swift Swim / Rain Dish",
  },
  SANDSTORM: {
    type: "SANDSTORM",
    name: "Tempestade de Areia",
    icon: "🏜️",
    color: "#d97706",
    tintHex: 0xd97706,
    tintAlpha: 0.12,
    description: "Dano por ação (imunes: Rock/Ground/Steel) • +50% SpD Rock",
  },
  HAIL: {
    type: "HAIL",
    name: "Granizo",
    icon: "❄️",
    color: "#7dd3fc",
    tintHex: 0x93c5fd,
    tintAlpha: 0.11,
    description: "Dano por ação (imunes: Ice) • Ativa Ice Body / Snow Cloak • -33% Solar Beam",
  },
};

export interface WeatherSnapshot {
  type: WeatherType;
  effectiveType: WeatherType;
  remainingSec: number;
  suppressed: boolean;
  sourceName?: string;
}

/**
 * Tracks battle-wide weather state (PMDO MapStatus equivalent for Weather).
 */
export class FieldState {
  private weather: WeatherType = "NONE";
  private remainingSec = 0;
  private sourceName?: string;
  private onChanged?: (snap: WeatherSnapshot) => void;
  private lastSuppressed = false;

  public setOnChanged(cb: ((snap: WeatherSnapshot) => void) | undefined): void {
    this.onChanged = cb;
  }

  public clear(units: BattleUnitView[] = []): void {
    const hadWeather = this.weather !== "NONE";
    this.weather = "NONE";
    this.remainingSec = 0;
    this.sourceName = undefined;
    this.lastSuppressed = false;
    if (hadWeather) {
      this.onChanged?.(this.getSnapshot(units));
    }
  }

  public getRawWeather(): WeatherType {
    return this.weather;
  }

  public getRemainingSec(): number {
    return this.remainingSec;
  }

  public isWeatherSuppressed(units: BattleUnitView[]): boolean {
    return units.some(
      (u) => !u.estaDerrotado && (u.ability === "Cloud Nine" || u.ability === "Air Lock")
    );
  }

  public getEffectiveWeather(units: BattleUnitView[]): WeatherType {
    if (this.weather === "NONE") return "NONE";
    return this.isWeatherSuppressed(units) ? "NONE" : this.weather;
  }

  public getSnapshot(units: BattleUnitView[]): WeatherSnapshot {
    const suppressed = this.weather !== "NONE" && this.isWeatherSuppressed(units);
    return {
      type: this.weather,
      effectiveType: suppressed ? "NONE" : this.weather,
      remainingSec: Math.max(0, this.remainingSec),
      suppressed,
      sourceName: this.sourceName,
    };
  }

  public setWeather(
    type: WeatherType,
    durationSec = 25,
    units: BattleUnitView[] = [],
    sourceName?: string
  ): boolean {
    this.weather = type;
    this.remainingSec = type === "NONE" ? 0 : Math.max(0, durationSec);
    this.sourceName = type === "NONE" ? undefined : sourceName;
    this.lastSuppressed = this.weather !== "NONE" && this.isWeatherSuppressed(units);
    this.onChanged?.(this.getSnapshot(units));
    return true;
  }

  public tick(dtSec: number, units: BattleUnitView[]): boolean {
    if (this.weather === "NONE") return false;
    this.remainingSec -= dtSec;
    if (this.remainingSec <= 0) {
      this.weather = "NONE";
      this.remainingSec = 0;
      this.sourceName = undefined;
      this.lastSuppressed = false;
      this.onChanged?.(this.getSnapshot(units));
      return true;
    }
    const suppressedNow = this.isWeatherSuppressed(units);
    if (suppressedNow !== this.lastSuppressed) {
      this.lastSuppressed = suppressedNow;
      this.onChanged?.(this.getSnapshot(units));
    }
    return false;
  }
}

const SAND_IMMUNE_ABILITIES = new Set(["Sand Veil", "Sand Rush", "Sand Force", "Overcoat", "Magic Guard"]);
const HAIL_IMMUNE_ABILITIES = new Set(["Ice Body", "Snow Cloak", "Slush Rush", "Overcoat", "Magic Guard"]);

/**
 * Combat hook applying Weather modifiers and per-action weather damage.
 */
export function createWeatherCombatHook(
  field: FieldState,
  getUnits: () => BattleUnitView[]
): BattleHook {
  return {
    id: "weather_core",
    source: "field",
    priority: 20,

    onModifyStat(event) {
      if (field.getEffectiveWeather(getUnits()) !== "SANDSTORM") return;
      if (event.stat === "spd" && event.unit.types.includes("Rock")) {
        event.multiplier *= 1.5;
      }
    },

    onBeforeDamage(event) {
      const weather = field.getEffectiveWeather(getUnits());
      if (weather === "SUN") {
        if (event.move.type === "Fire") event.damageMultiplier *= 1.5;
        else if (event.move.type === "Water") event.damageMultiplier *= 0.5;
      } else if (weather === "RAIN") {
        if (event.move.type === "Water") event.damageMultiplier *= 1.5;
        else if (event.move.type === "Fire") event.damageMultiplier *= 0.5;
      }
    },

    onActionEnd(event, ctx) {
      const u = event.unit;
      if (u.estaDerrotado) return;
      const weather = field.getEffectiveWeather(getUnits());
      if (weather === "SANDSTORM") {
        const isRockGroundSteel =
          u.types.includes("Rock") || u.types.includes("Ground") || u.types.includes("Steel");
        const hasSmoothRock = (u.getHeldModifiers(event.battleTimeSec).weatherRockBonus.SANDSTORM ?? 0) > 0;
        if (!isRockGroundSteel && !hasSmoothRock && !SAND_IMMUNE_ABILITIES.has(u.ability)) {
          ctx.damageUnit(u, Math.max(1, Math.floor(u.maxHp * 0.03)), {
            labelPrefix: "AREIA -",
            color: "#d97706",
            allowLethalHook: false,
            isIndirect: true,
          });
        }
      } else if (weather === "HAIL") {
        const hasIcyRock = (u.getHeldModifiers(event.battleTimeSec).weatherRockBonus.HAIL ?? 0) > 0;
        if (!u.types.includes("Ice") && !hasIcyRock && !HAIL_IMMUNE_ABILITIES.has(u.ability)) {
          ctx.damageUnit(u, Math.max(1, Math.floor(u.maxHp * 0.03)), {
            labelPrefix: "GELO -",
            color: "#7dd3fc",
            allowLethalHook: false,
            isIndirect: true,
          });
        }
      }
    },
  };
}
