import type { PmdoMove, PmdoPokemon } from "../types/assets";
import { MAX_HELD_ITEM_SLOTS } from "../data/heldItems";
import { GameDatabase } from "./GameDatabase";
import {
  calculateAllStats,
  NATURE_NAMES,
  type CalculatedStats,
  type StatKey,
} from "./StatusCalculator";

const LEVEL_EXPONENT = 2.041666;
const SCALING_FACTOR = 10;
const BASE_VALUE = 100;
const PERCENTUAL_PENALIDADE_OVO = 0.15;

export const SHINY_CHANCE = 1 / 2048;

export interface SerializedPokemonInstance {
  uniqueId: string;
  dexId: number;
  isShiny: boolean;
  nature: string;
  ability?: string;
  currentLevel: number;
  currentXp: number;
  gen: number;
  basicMoveSlug: string;
  ivs: CalculatedStats;
  heldItemIds?: string[];
  learnedTms?: string[];
  isFavorite?: boolean;
}

export class PokemonInstance {
  public uniqueId: string;
  public dexId: number;
  public isShiny: boolean;
  public nature: string;
  public ability: string;
  public currentLevel: number;
  public currentXp: number;
  public gen: number;
  public basicMoveSlug: string;
  public ivs: CalculatedStats;
  public heldItemIds: string[] = [];
  public learnedTms: string[] = [];
  public isFavorite = false;
  public isBoss = false;

  constructor(data: SerializedPokemonInstance) {
    this.uniqueId = data.uniqueId;
    this.dexId = data.dexId;
    this.isShiny = data.isShiny;
    this.nature = data.nature;
    this.ability = data.ability ?? "";
    this.currentLevel = data.currentLevel;
    this.currentXp = data.currentXp;
    this.gen = data.gen;
    this.basicMoveSlug = data.basicMoveSlug;
    this.ivs = data.ivs;
    this.heldItemIds = Array.isArray(data.heldItemIds)
      ? data.heldItemIds.filter(Boolean).slice(0, MAX_HELD_ITEM_SLOTS)
      : [];
    this.learnedTms = Array.isArray(data.learnedTms)
      ? Array.from(new Set(data.learnedTms.filter(Boolean)))
      : [];
    this.isFavorite = Boolean(data.isFavorite);
  }

  public static pickAbility(db: GameDatabase, dexId: number, preferredSlot?: number): string {
    const list = db.getPokemon(dexId)?.abilities ?? [];
    if (list.length === 0) return "";
    if (preferredSlot !== undefined && preferredSlot >= 0 && preferredSlot < list.length) {
      return list[preferredSlot];
    }
    return list[Math.floor(Math.random() * list.length)];
  }

  public static create(
    db: GameDatabase,
    dexId: number,
    level: number,
    options: {
      isAlly?: boolean;
      minIv?: number;
      gen?: number;
      isShiny?: boolean;
      nature?: string;
      ability?: string;
      isTutorial?: boolean;
      isBoss?: boolean;
      moveSlug?: string;
    } = {}
  ): PokemonInstance {
    const isAlly = options.isAlly ?? true;
    const minIv = options.minIv ?? 0;
    const gen = options.gen ?? 1;
    const isShiny = options.isShiny ?? Math.random() < SHINY_CHANCE;
    const nature =
      options.nature || NATURE_NAMES[Math.floor(Math.random() * NATURE_NAMES.length)];
    const ability = options.ability ?? PokemonInstance.pickAbility(db, dexId);

    const ivs = PokemonInstance.generateIvs(isAlly, minIv, isShiny, options.isTutorial ?? false);
    const basicMoveSlug =
      options.moveSlug ?? PokemonInstance.pickInitialMoveSlug(db, dexId, level);

    const inst = new PokemonInstance({
      uniqueId: `${Date.now().toString(16)}_${Math.floor(Math.random() * 0xffffff).toString(16)}`,
      dexId,
      isShiny,
      nature,
      ability,
      currentLevel: level,
      currentXp: 0,
      gen,
      basicMoveSlug,
      ivs,
    });
    inst.isBoss = options.isBoss ?? false;
    return inst;
  }

  private static generateIvs(
    isAlly: boolean,
    minIv: number,
    isShiny: boolean,
    isTutorial: boolean
  ): CalculatedStats {
    const keys: StatKey[] = ["hp", "atk", "def", "spa", "spd", "spe"];
    const ivs = {} as CalculatedStats;

    if (!isAlly) {
      for (const k of keys) ivs[k] = 33;
      return ivs;
    }

    const diferenca = 33 - minIv;
    const penalidade = Math.round(diferenca * PERCENTUAL_PENALIDADE_OVO);
    const lo = minIv - penalidade;
    for (const k of keys) {
      let roll = Math.floor(Math.random() * (33 - lo + 1)) + lo;
      if (isTutorial && roll < 24) roll = 24;
      ivs[k] = Math.max(roll, minIv);
    }

    if (isShiny) {
      const shuffled = [...keys].sort(() => Math.random() - 0.5);
      ivs[shuffled[0]] = 33;
      ivs[shuffled[1]] = 33;
    }

    return ivs;
  }

  public static pickInitialMoveSlug(db: GameDatabase, dexId: number, level: number): string {
    const mon = db.getPokemon(dexId);
    if (!mon) return db.fallbackMove.slug;

    const learnable = db.getLearnableDamagingMoves(dexId, level);
    const stabs = learnable.filter((m) => mon.types.includes(m.type));

    if (stabs.length >= 2) {
      const last = stabs[stabs.length - 1];
      const secondLast = stabs[stabs.length - 2];
      return Math.random() < 0.5 ? last.slug : secondLast.slug;
    }
    if (stabs.length === 1) {
      return stabs[0].slug;
    }
    return learnable[learnable.length - 1].slug;
  }

  public getSpecies(db: GameDatabase): PmdoPokemon {
    return db.getPokemon(this.dexId)!;
  }

  public getBasicMove(db: GameDatabase): PmdoMove {
    return db.getMove(this.basicMoveSlug);
  }

  public hasLearnedTm(slug: string): boolean {
    return this.learnedTms.includes(slug) || this.basicMoveSlug === slug;
  }

  public learnTm(slug: string): void {
    if (slug && !this.learnedTms.includes(slug)) {
      this.learnedTms.push(slug);
    }
  }

  public getAbility(db: GameDatabase): string {
    if (this.ability) return this.ability;
    const fallback = db.getPokemon(this.dexId)?.abilities?.[0] ?? "";
    if (fallback) this.ability = fallback;
    return fallback;
  }

  public getVirtualLevel(): number {
    return this.currentLevel + (this.gen - 1) * 100;
  }

  public getXpRequired(): number {
    return Math.floor(Math.pow(this.getVirtualLevel(), LEVEL_EXPONENT) * SCALING_FACTOR) + BASE_VALUE;
  }

  public getCalculatedStats(db: GameDatabase): CalculatedStats {
    const species = this.getSpecies(db);
    return calculateAllStats(
      species.base_stats,
      this.ivs,
      this.getVirtualLevel(),
      this.nature,
      this.isBoss
    );
  }

  public getIvPerfectionPercentage(): number {
    const sum =
      this.ivs.hp +
      this.ivs.atk +
      this.ivs.def +
      this.ivs.spa +
      this.ivs.spd +
      this.ivs.spe;
    return (sum / 198.0) * 100.0;
  }

  public giveXp(
    amount: number,
    levelCap: number,
    db: GameDatabase
  ): { leveledUp: boolean; canEvolveTo: number | null } {
    if (this.currentLevel > levelCap) {
      return { leveledUp: false, canEvolveTo: null };
    }

    let req = this.getXpRequired();
    if (this.currentLevel === levelCap && this.currentXp >= req) {
      this.currentXp = req;
      return { leveledUp: false, canEvolveTo: null };
    }

    this.currentXp += amount;
    let leveledUp = false;

    while (this.currentXp >= req) {
      if (this.currentLevel >= levelCap) {
        this.currentXp = req;
        break;
      }
      this.currentXp -= req;
      this.currentLevel += 1;
      leveledUp = true;
      req = this.getXpRequired();
    }

    if (this.currentLevel === levelCap && this.currentXp > req) {
      this.currentXp = req;
    }

    const evo = db.getLevelEvolution(this.dexId);
    const canEvolveTo = evo && this.currentLevel >= evo.minLevel ? evo.targetDexId : null;
    return { leveledUp, canEvolveTo };
  }

  public toJSON(): SerializedPokemonInstance {
    return {
      uniqueId: this.uniqueId,
      dexId: this.dexId,
      isShiny: this.isShiny,
      nature: this.nature,
      ability: this.ability || undefined,
      currentLevel: this.currentLevel,
      currentXp: this.currentXp,
      gen: this.gen,
      basicMoveSlug: this.basicMoveSlug,
      ivs: { ...this.ivs },
      heldItemIds: [...this.heldItemIds],
      ...(this.learnedTms.length > 0 ? { learnedTms: [...this.learnedTms] } : {}),
      ...(this.isFavorite ? { isFavorite: true } : {}),
    };
  }

  public static fromJSON(raw: SerializedPokemonInstance): PokemonInstance {
    return new PokemonInstance(raw);
  }
}
