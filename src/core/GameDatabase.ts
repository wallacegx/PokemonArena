import { customMapsStore } from "./CustomMapsStore";
import { eggSystem } from "./EggSystem";
import { getKantoMaps, isNoCaptureBattle, setLoadedKantoMaps, type KantoMapsFile } from "../data/kantoMaps";
import type {
  BattleTowerPoolFile,
  MoveEffectsPmdoFile,
  MovesPmdoFile,
  PmdoMove,
  PmdoMoveEffectEntry,
  PmdoPokemon,
  PokedexPmdoFile,
  SfxPmdoEntry,
  SfxPmdoIndexFile,
  TilesetPmdoEntry,
  TilesetsPmdoIndexFile,
  VfxPmdoEntry,
  VfxPmdoIndexFile,
} from "../types/assets";

const VFX_ALIASES: Record<string, string> = {
  Psychic: "Psycho_Cut",
  Blizzard: "Ice_Pieces",
  Heat_Wave: "Flamethrower",
  Leaf_Storm: "Leaf_Storm_Hit",
  Petal_Blizzard: "Petal_Dance_Flower_Pink",
  Snow: "Ice_Pieces",
  Silver_Wind: "Gust_Wind",
  Ominous_Wind: "Gust_Wind",
  White: "Assurance_Hit",
};

export const MAX_DEX_ID = 649;

export interface GenerationDef {
  gen: number;
  name: string;
  min: number;
  max: number;
}

export const GENERATIONS: GenerationDef[] = [
  { gen: 1, name: "Kanto", min: 1, max: 151 },
  { gen: 2, name: "Johto", min: 152, max: 251 },
  { gen: 3, name: "Hoenn", min: 252, max: 386 },
  { gen: 4, name: "Sinnoh", min: 387, max: 493 },
  { gen: 5, name: "Unova", min: 494, max: 649 },
];


const STATUS_LABELS_PT: Record<string, string> = {
  CONFUSION: "Confusão",
  BURN: "Queimar",
  PARALYSIS: "Paralisar",
  POISON: "Veneno",
  BAD_POISON: "Veneno Grave",
  SLEEP: "Sono",
  FREEZE: "Congelar",
  FLINCH: "Flinch",
  IMMOBILIZED: "Imobilizado",
  TRI_ATTACK: "Queimar/Paralisar/Congelar",
};

const STAT_LABELS_PT: Record<string, string> = {
  atk: "Atk",
  def: "Def",
  spa: "SpA",
  spd: "SpD",
  spe: "Spe",
  accuracy: "Acc",
  evasion: "Eva",
};

export function formatMoveEffectSummary(
  eff: PmdoMoveEffectEntry | undefined,
  chanceMult = 1,
  moveSlug?: string
): string {
  const parts: string[] = [];
  if (moveSlug) {
    const specialHints: Record<string, string> = {
      solar_beam: "Sol: -50% CD • Chuva/Areia/Gelo: -33% dano",
      solar_blade: "Sol: -50% CD • Chuva/Areia/Gelo: -33% dano",
      electro_shot: "Chuva: -50% CD",
      super_fang: "50% HP atual (25% Boss)",
      self_destruct: "50% HP alvo • -99% HP próprio",
      explosion: "50% HP alvo • -99% HP próprio",
      sonic_boom: "Dano 10% HP máx. (5% Boss)",
      dragon_rage: "Dano = HP perdido",
      seismic_toss: "Dano = Nível",
      night_shade: "Dano = Nível",
      psywave: "Dano 0.5x–1.5x Nível",
      endeavor: "Iguala HP ao seu",
      final_gambit: "Dano = HP atual (fica c/ 1)",
      magnitude: "Pow 10–150 aleatório",
      low_kick: "Pow por peso (20–120)",
      grass_knot: "Pow por peso (20–120)",
      heavy_slam: "Pow por peso (40–120)",
      heat_crash: "Pow por peso (40–120)",
      eruption: "Mais dano c/ HP cheio",
      water_spout: "Mais dano c/ HP cheio",
      flail: "Mais dano c/ HP baixo",
      reversal: "Mais dano c/ HP baixo",
      crush_grip: "Mais dano c/ HP alvo alto",
      wring_out: "Mais dano c/ HP alvo alto",
      foul_play: "Usa ATK do alvo",
      guillotine: "Chance OHKO (20% Boss)",
      horn_drill: "Chance OHKO (20% Boss)",
      fissure: "Chance OHKO (20% Boss)",
      sheer_cold: "Chance OHKO (20% Boss; não afeta Ice)",
      wrap: "Prende 4.5s (DoT)",
      bind: "Prende 4.5s (DoT)",
      fire_spin: "Prende 4.5s (DoT)",
      whirlpool: "Prende 4.5s (DoT)",
      sand_tomb: "Prende 4.5s (DoT)",
      clamp: "Prende 4.5s (DoT)",
      magma_storm: "Prende 4.5s (DoT)",
      infestation: "Prende 4.5s (DoT)",
      fly: "Invulnerável antes do hit",
      bounce: "Invulnerável antes do hit",
      dig: "Invulnerável antes do hit",
      dive: "Invulnerável antes do hit",
      phantom_force: "Invulnerável • Fura Protect",
      shadow_force: "Invulnerável • Fura Protect",
      feint: "Fura Protect",
      hyperspace_hole: "Fura Protect",
      hyperspace_fury: "Fura Protect",
      future_sight: "Cai após 2.5s",
      doom_desire: "Cai após 2.5s",
    };
    const hint = specialHints[moveSlug];
    if (hint) parts.push(hint);
    if (moveSlug === "blaze_kick" && !eff?.highCrit) {
      parts.push("Crítico alto");
    }
  }
  if (!eff) return parts.join(" • ");

  if (eff.hits && eff.hits > 1) {
    parts.push(`${eff.hits}x hits`);
  }
  if (eff.status) {
    const label = STATUS_LABELS_PT[eff.status] ?? eff.status;
    const rawPct = eff.statusChance ?? 100;
    const pct = Math.min(100, Math.round(rawPct * chanceMult));
    parts.push(pct < 100 ? `${pct}% ${label}` : label);
  }
  if (eff.selfStats) {
    const statList = Object.entries(eff.selfStats)
      .filter(([, v]) => typeof v === "number" && v !== 0)
      .map(([k, v]) => `${(v as number) > 0 ? "+" : ""}${v} ${STAT_LABELS_PT[k] ?? k}`);
    if (statList.length > 0) {
      const pct = Math.min(100, Math.round((eff.statChance ?? 100) * chanceMult));
      const prefix = pct < 100 ? `${pct}% ` : "";
      parts.push(`${prefix}${statList.join(", ")} (si)`);
    }
  }
  if (eff.targetStats) {
    const statList = Object.entries(eff.targetStats)
      .filter(([, v]) => typeof v === "number" && v !== 0)
      .map(([k, v]) => `${(v as number) > 0 ? "+" : ""}${v} ${STAT_LABELS_PT[k] ?? k}`);
    if (statList.length > 0) {
      const pct = Math.min(100, Math.round((eff.statChance ?? 100) * chanceMult));
      const prefix = pct < 100 ? `${pct}% ` : "";
      parts.push(`${prefix}${statList.join(", ")} (alvo)`);
    }
  }
  if (eff.drainPct && eff.drainPct > 0) {
    parts.push(`Drena ${eff.drainPct}%`);
  }
  if (eff.recoilPct && eff.recoilPct > 0) {
    parts.push(`Recuo ${eff.recoilPct}%`);
  }
  if (eff.highCrit) {
    parts.push("Crítico alto");
  }
  if (eff.selfConfusion) {
    parts.push("Confunde usuário após");
  }
  if (eff.doubleIfStatus && eff.doubleIfStatus.length > 0) {
    parts.push("2x dano c/ status");
  } else if (eff.doubleIfUserStatus) {
    parts.push("2x dano se usuário c/ status");
  }

  return parts.join(" • ");
}

export function getGenForDex(dexId: number): number {
  for (const g of GENERATIONS) {
    if (dexId >= g.min && dexId <= g.max) return g.gen;
  }
  return 1;
}

export const CATCH_RATES_GEN1: Record<number, number> = {
  1: 45, 2: 45, 3: 45, 4: 45, 5: 45, 6: 45, 7: 45, 8: 45, 9: 45,
  10: 255, 11: 120, 12: 45, 13: 255, 14: 120, 15: 45, 16: 255, 17: 120, 18: 45,
  19: 255, 20: 127, 21: 255, 22: 90, 23: 255, 24: 90, 25: 190, 26: 75,
  27: 255, 28: 90, 29: 235, 30: 120, 31: 45, 32: 235, 33: 120, 34: 45,
  35: 150, 36: 25, 37: 190, 38: 75, 39: 170, 40: 50, 41: 255, 42: 90,
  43: 255, 44: 120, 45: 45, 46: 190, 47: 75, 48: 190, 49: 75, 50: 255, 51: 50,
  52: 255, 53: 90, 54: 190, 55: 75, 56: 190, 57: 75, 58: 190, 59: 75,
  60: 255, 61: 120, 62: 45, 63: 200, 64: 100, 65: 50, 66: 180, 67: 90, 68: 45,
  69: 255, 70: 120, 71: 45, 72: 190, 73: 60, 74: 255, 75: 120, 76: 45,
  77: 190, 78: 60, 79: 190, 80: 75, 81: 190, 82: 60, 83: 45, 84: 190, 85: 45,
  86: 190, 87: 75, 88: 190, 89: 75, 90: 190, 91: 60, 92: 190, 93: 90, 94: 45,
  95: 45, 96: 190, 97: 75, 98: 225, 99: 60, 100: 190, 101: 60, 102: 90, 103: 45,
  104: 190, 105: 75, 106: 45, 107: 45, 108: 45, 109: 190, 110: 60, 111: 120, 112: 60,
  113: 30, 114: 45, 115: 45, 116: 225, 117: 75, 118: 225, 119: 60, 120: 225, 121: 60,
  122: 45, 123: 45, 124: 45, 125: 45, 126: 45, 127: 45, 128: 45, 129: 255, 130: 45,
  131: 45, 132: 35, 133: 45, 134: 45, 135: 45, 136: 45, 137: 45, 138: 45, 139: 45,
  140: 45, 141: 45, 142: 45, 143: 25, 144: 3, 145: 3, 146: 3, 147: 45, 148: 45, 149: 45,
  150: 3, 151: 45,
};

const PMDO_ITEM_MAP: Record<string, { itemId: string; label: string }> = {
  evo_fire_stone: { itemId: "FireStone", label: "Fire Stone" },
  evo_water_stone: { itemId: "WaterStone", label: "Water Stone" },
  evo_thunder_stone: { itemId: "ThunderStone", label: "Thunder Stone" },
  evo_leaf_stone: { itemId: "LeafStone", label: "Leaf Stone" },
  evo_moon_stone: { itemId: "MoonStone", label: "Moon Stone" },
  evo_lunar_ribbon: { itemId: "MoonStone", label: "Moon Stone" },
  evo_sun_stone: { itemId: "SunStone", label: "Sun Stone" },
  evo_sun_ribbon: { itemId: "SunStone", label: "Sun Stone" },
  evo_shiny_stone: { itemId: "ShinyStone", label: "Shiny Stone" },
  evo_dusk_stone: { itemId: "DuskStone", label: "Dusk Stone" },
  evo_dawn_stone: { itemId: "DawnStone", label: "Dawn Stone" },
  evo_ice_stone: { itemId: "IceStone", label: "Ice Stone" },
  evo_link_cable: { itemId: "TradeCable", label: "Trade Cable" },
  evo_kings_rock: { itemId: "KingsRock", label: "King's Rock" },
  evo_electirizer: { itemId: "Electirizer", label: "Electirizer" },
  evo_magmarizer: { itemId: "Magmarizer", label: "Magmarizer" },
  evo_protector: { itemId: "Protector", label: "Protector" },
  evo_reaper_cloth: { itemId: "ReaperCloth", label: "Reaper Cloth" },
  evo_prism_scale: { itemId: "PrismScale", label: "Prism Scale" },
  held_metal_coat: { itemId: "MetalCoat", label: "Metal Coat" },
  held_dragon_scale: { itemId: "DragonScale", label: "Dragon Scale" },
};

const MANUAL_ITEM_EVOLUTIONS: Array<{ fromDex: number; toDex: number; itemId: string; label: string }> = [
  { fromDex: 64, toDex: 65, itemId: "TradeCable", label: "Trade Cable" },
  { fromDex: 67, toDex: 68, itemId: "TradeCable", label: "Trade Cable" },
  { fromDex: 75, toDex: 76, itemId: "TradeCable", label: "Trade Cable" },
  { fromDex: 93, toDex: 94, itemId: "TradeCable", label: "Trade Cable" },
  { fromDex: 525, toDex: 526, itemId: "TradeCable", label: "Trade Cable" },
  { fromDex: 533, toDex: 534, itemId: "TradeCable", label: "Trade Cable" },
  { fromDex: 588, toDex: 589, itemId: "TradeCable", label: "Trade Cable" },
  { fromDex: 616, toDex: 617, itemId: "TradeCable", label: "Trade Cable" },
];

export interface GridRangeSpec {
  maxDist: number;
  chebyshev: boolean;
  lineOnly: boolean;
  isRoomOrFloor: boolean;
  isProjectile: boolean;
}

export interface EvolutionOption {
  targetDexId: number;
  targetSlug: string;
  targetName: string;
  minLevel: number;
}

export interface EvolutionTargetInfo {
  targetDexId: number;
  targetName: string;
  method: string;
  minLevel?: number;
  itemId?: string;
}

export interface MoveCooldownEntry {
  cooldown: number;
  classId: string;
  source: "za" | "class_avg";
}

export interface MoveCooldownsFile {
  source: string;
  generated_at: string;
  za_matched_count: number;
  total_damaging_moves: number;
  moves: Record<string, MoveCooldownEntry>;
}

export interface EggGroupMeta {
  id: string;
  label: string;
  icon: string;
  color: string;
}

export interface SpeciesEggMeta {
  dexId: number;
  speciesGen: number;
  eggGroups: string[];
  captureRate: number;
  familyMinCatchRate: number;
  eggClass: 1 | 2;
  dropsTier2: boolean;
  bst: number;
  isBaby: boolean;
  isLegendary: boolean;
  isMythical: boolean;
  evolvesFrom: number | null;
  evolutionChainId: number;
  legendWeight: number;
}

export interface SpeciesEggsFile {
  source: string;
  eggGroups: EggGroupMeta[];
  species: Record<string, SpeciesEggMeta>;
}

export interface SpeciesLocationInfo {
  mapId: string;
  mapName: string;
  difficulty: number;
  diffLabel: string;
  chancePct: number;
  lvlMin: number;
  lvlMax: number;
}

const SPECIES_LV1_BASIC_FALLBACK: Record<number, string> = {
  60: "water_gun",
  63: "confusion",
  66: "karate_chop",
  104: "mud_slap",
  175: "fairy_wind",
  200: "astonish",
  273: "absorb",
  280: "confusion",
  307: "confusion",
  320: "water_gun",
  325: "confusion",
  355: "astonish",
  371: "bite",
  380: "confusion",
  381: "confusion",
  401: "bug_bite",
  417: "thunder_shock",
  418: "water_gun",
  438: "rock_throw",
  492: "magical_leaf",
  517: "confusion",
  551: "bite",
  559: "bite",
  577: "confusion",
  613: "powder_snow",
};

export class GameDatabase {
  public readonly movesBySlug = new Map<string, PmdoMove>();
  public readonly movesById = new Map<number, PmdoMove>();
  public readonly moveCooldownsBySlug = new Map<string, MoveCooldownEntry>();
  public readonly moveEffectsBySlug = new Map<string, PmdoMoveEffectEntry>();
  public readonly pokemonByDex = new Map<number, PmdoPokemon>();
  public readonly pokemonBySlug = new Map<string, PmdoPokemon>();
  public readonly vfxByName = new Map<string, VfxPmdoEntry>();
  public readonly tilesetsByName = new Map<string, TilesetPmdoEntry>();
  public readonly sfxByName = new Map<string, SfxPmdoEntry>();
  public readonly eggGroupsList: EggGroupMeta[] = [];
  public readonly eggGroupsById = new Map<string, EggGroupMeta>();
  public readonly speciesEggMetaByDex = new Map<number, SpeciesEggMeta>();

  private familyByDex = new Map<number, number>();
  private evoItemsByEvolvedDex = new Map<number, string[]>();
  private speciesByEggGroup = new Map<string, number[]>();
  private speciesByChainId = new Map<number, number[]>();
  private cachedAllDamagingMoves: PmdoMove[] = [];
  private battleTowerPool: BattleTowerPoolFile | null = null;

  public fallbackMove!: PmdoMove;

  public async load(): Promise<void> {
    this.movesBySlug.clear();
    this.movesById.clear();
    this.moveCooldownsBySlug.clear();
    this.moveEffectsBySlug.clear();
    this.pokemonByDex.clear();
    this.pokemonBySlug.clear();
    this.vfxByName.clear();
    this.tilesetsByName.clear();
    this.sfxByName.clear();
    this.eggGroupsList.length = 0;
    this.eggGroupsById.clear();
    this.speciesEggMetaByDex.clear();
    this.familyByDex.clear();
    this.evoItemsByEvolvedDex.clear();
    this.speciesByEggGroup.clear();
    this.speciesByChainId.clear();
    this.cachedAllDamagingMoves = [];

    const [movesJson, pokedexJson, vfxJson, tilesetsJson, sfxJson, kantoJson, speciesEggsJson, cooldownsJson, moveEffectsJson, battleTowerPoolJson] = await Promise.all([
      fetch("./assets/data/moves_pmdo.json").then((r) => r.json() as Promise<MovesPmdoFile>),
      fetch("./assets/data/pokedex_pmdo.json").then((r) => r.json() as Promise<PokedexPmdoFile>),
      fetch("./assets/vfx/vfx_pmdo_index.json")
        .then((r) => r.json() as Promise<VfxPmdoIndexFile>)
        .catch(() => null),
      fetch("./assets/tilesets/tilesets_pmdo_index.json")
        .then((r) => r.json() as Promise<TilesetsPmdoIndexFile>)
        .catch(() => null),
      fetch("./assets/sfx/sfx_pmdo_index.json")
        .then((r) => r.json() as Promise<SfxPmdoIndexFile>)
        .catch(() => null),
      fetch("./assets/data/kanto_maps.json")
        .then((r) => r.json() as Promise<KantoMapsFile>)
        .catch(() => null),
      fetch("./assets/data/species_eggs_gen1_5.json")
        .then((r) => r.json() as Promise<SpeciesEggsFile>)
        .catch(() => null),
      fetch("./assets/data/move_cooldowns.json")
        .then((r) => r.json() as Promise<MoveCooldownsFile>)
        .catch(() => null),
      fetch("./assets/data/move_effects_pmdo.json")
        .then((r) => r.json() as Promise<MoveEffectsPmdoFile>)
        .catch(() => null),
      fetch("./assets/data/battle_tower_pool.json")
        .then((r) => r.json() as Promise<BattleTowerPoolFile>)
        .catch(() => null),
    ]);

    this.battleTowerPool = battleTowerPoolJson;

    if (kantoJson && Array.isArray(kantoJson.stages)) {
      customMapsStore.applyOverrides(kantoJson.stages, true);
      setLoadedKantoMaps(kantoJson.stages);
    }

    if (speciesEggsJson) {
      for (const eg of speciesEggsJson.eggGroups ?? []) {
        this.eggGroupsList.push(eg);
        this.eggGroupsById.set(eg.id, eg);
      }
      for (const meta of Object.values(speciesEggsJson.species ?? {})) {
        if (meta.dexId > MAX_DEX_ID) continue;
        this.speciesEggMetaByDex.set(meta.dexId, meta);
        for (const groupId of meta.eggGroups) {
          const list = this.speciesByEggGroup.get(groupId) ?? [];
          list.push(meta.dexId);
          this.speciesByEggGroup.set(groupId, list);
        }
        const chainList = this.speciesByChainId.get(meta.evolutionChainId) ?? [];
        chainList.push(meta.dexId);
        this.speciesByChainId.set(meta.evolutionChainId, chainList);
      }
      for (const list of this.speciesByEggGroup.values()) {
        list.sort((a, b) => a - b);
      }
      for (const list of this.speciesByChainId.values()) {
        list.sort((a, b) => {
          const ma = this.speciesEggMetaByDex.get(a);
          const mb = this.speciesEggMetaByDex.get(b);
          const rootA = ma?.evolvesFrom === null ? 0 : ma?.isBaby ? 0 : 1;
          const rootB = mb?.evolvesFrom === null ? 0 : mb?.isBaby ? 0 : 1;
          return rootA - rootB || a - b;
        });
      }
    }
    eggSystem.loadFromSpeciesMeta(speciesEggsJson);

    if (cooldownsJson?.moves) {
      for (const [slug, entry] of Object.entries(cooldownsJson.moves)) {
        this.moveCooldownsBySlug.set(slug, entry);
      }
    }

    if (moveEffectsJson?.effects) {
      for (const [slug, entry] of Object.entries(moveEffectsJson.effects)) {
        this.moveEffectsBySlug.set(slug, entry);
      }
    }

    for (const mv of Object.values(movesJson.moves)) {
      this.movesBySlug.set(mv.slug, mv);
      this.movesById.set(mv.move_id, mv);
    }
    this.cachedAllDamagingMoves = Array.from(this.movesBySlug.values())
      .filter((m) => m.base_power > 0 && m.category !== "Status")
      .sort((a, b) => a.name.localeCompare(b.name));

    for (const mon of Object.values(pokedexJson.entries)) {
      if (mon.dex_id > MAX_DEX_ID) continue;
      this.pokemonByDex.set(mon.dex_id, mon);
      this.pokemonBySlug.set(mon.slug, mon);
    }

    if (vfxJson) {
      for (const [k, v] of Object.entries(vfxJson.effects)) {
        this.vfxByName.set(k, v);
      }
    }
    if (tilesetsJson) {
      for (const [k, v] of Object.entries(tilesetsJson.tilesets)) {
        this.tilesetsByName.set(k, v);
      }
    }
    if (sfxJson) {
      for (const [k, v] of Object.entries(sfxJson.sounds)) {
        this.sfxByName.set(k, v);
      }
    }

    this.fallbackMove =
      this.movesBySlug.get("tackle") ??
      this.movesBySlug.get("pound") ??
      Array.from(this.movesBySlug.values()).find((m) => m.base_power > 0)!;

    this.buildEvolutionFamilies();
    this.buildEvolutionItemDrops();
  }

  private resolvePromotionEvoItem(
    fromDex: number,
    toDex: number,
    details: Array<Record<string, unknown>>
  ): { itemId: string; label: string } | null {
    if (fromDex === 440 && toDex === 113) {
      return { itemId: "OvalStone", label: "Oval Stone" };
    }
    if (fromDex === 207 && toDex === 472) {
      return { itemId: "RazorFang", label: "Razor Fang" };
    }
    if (fromDex === 215 && toDex === 461) {
      return { itemId: "RazorClaw", label: "Razor Claw" };
    }
    if (fromDex === 137 && toDex === 233) {
      return { itemId: "UpGrade", label: "Up-Grade" };
    }
    if (fromDex === 233 && toDex === 474) {
      return { itemId: "DubiousDisc", label: "Dubious Disc" };
    }
    if (
      (fromDex === 133 && (toDex === 196 || toDex === 197)) ||
      (fromDex === 447 && toDex === 448)
    ) {
      return { itemId: "HappinessStone", label: "Happiness Stone" };
    }
    for (const det of details) {
      const itemNum = typeof det.ItemNum === "string" ? det.ItemNum : "";
      const mapped = PMDO_ITEM_MAP[itemNum];
      if (mapped) return mapped;
    }
    const hasFriendship = details.some((d) => String(d.$type ?? "").includes("EvoFriendship"));
    if (hasFriendship && !details.some((x) => x.ItemNum)) {
      return { itemId: "HappinessStone", label: "Happiness Stone (Amizade)" };
    }
    return null;
  }

  private buildEvolutionItemDrops(): void {
    const addEvoItem = (targetDex: number, itemId: string) => {
      if (targetDex > MAX_DEX_ID) return;
      const list = this.evoItemsByEvolvedDex.get(targetDex) ?? [];
      if (!list.includes(itemId)) {
        list.push(itemId);
        this.evoItemsByEvolvedDex.set(targetDex, list);
      }
    };

    for (const mon of this.pokemonByDex.values()) {
      for (const promo of mon.promotions ?? []) {
        const details = promo.details ?? [];
        const hasNonBaseReqForm = details.some(
          (det) => Array.isArray(det.ReqForms) && !det.ReqForms.includes(0)
        );
        if (hasNonBaseReqForm) continue;

        const target = this.pokemonBySlug.get(promo.result);
        if (!target || target.dex_id > MAX_DEX_ID) continue;

        const resolved = this.resolvePromotionEvoItem(mon.dex_id, target.dex_id, details);
        if (resolved) {
          addEvoItem(target.dex_id, resolved.itemId);
        }
      }
    }

    for (const entry of MANUAL_ITEM_EVOLUTIONS) {
      addEvoItem(entry.toDex, entry.itemId);
    }
  }

  private buildEvolutionFamilies(): void {
    const adj = new Map<number, Set<number>>();
    const link = (a: number, b: number) => {
      if (a > MAX_DEX_ID || b > MAX_DEX_ID) return;
      if (!adj.has(a)) adj.set(a, new Set());
      if (!adj.has(b)) adj.set(b, new Set());
      adj.get(a)!.add(b);
      adj.get(b)!.add(a);
    };

    for (const [d, m] of this.pokemonByDex) {
      if (m.promotions) {
        for (const p of m.promotions) {
          const t = this.pokemonBySlug.get(p.result);
          if (t && t.dex_id <= MAX_DEX_ID) link(d, t.dex_id);
        }
      }
      if (m.promote_from) {
        const prev = this.pokemonBySlug.get(m.promote_from);
        if (prev && prev.dex_id <= MAX_DEX_ID) link(prev.dex_id, d);
      }
    }
    for (const st of MANUAL_ITEM_EVOLUTIONS) {
      link(st.fromDex, st.toDex);
    }

    let familyCounter = 1;
    for (const d of this.pokemonByDex.keys()) {
      if (this.familyByDex.has(d)) continue;
      const fid = familyCounter++;
      const queue = [d];
      this.familyByDex.set(d, fid);
      while (queue.length > 0) {
        const cur = queue.shift()!;
        for (const next of adj.get(cur) ?? []) {
          if (!this.familyByDex.has(next)) {
            this.familyByDex.set(next, fid);
            queue.push(next);
          }
        }
      }
    }
  }

  public getPokemon(dexId: number): PmdoPokemon | undefined {
    return this.pokemonByDex.get(dexId);
  }

  public getPokemonBySlug(slug: string): PmdoPokemon | undefined {
    return this.pokemonBySlug.get(slug.toLowerCase());
  }

  public getMove(slug: string): PmdoMove {
    return this.movesBySlug.get(slug) ?? this.fallbackMove;
  }

  public getAllDamagingMoves(): PmdoMove[] {
    return this.cachedAllDamagingMoves;
  }

  public getCatchRate(dexId: number): number {
    return (
      this.speciesEggMetaByDex.get(dexId)?.captureRate ??
      CATCH_RATES_GEN1[dexId] ??
      this.pokemonByDex.get(dexId)?.catch_rate ??
      45
    );
  }

  public getRequiredEvoItemsForSpecies(dexId: number): string[] {
    return this.evoItemsByEvolvedDex.get(dexId) ?? [];
  }

  public getEvolutionsForItem(
    itemId: string
  ): Array<{ fromDexId: number; targetDexId: number; targetName: string }> {
    const out: Array<{ fromDexId: number; targetDexId: number; targetName: string }> = [];
    for (let d = 1; d <= MAX_DEX_ID; d++) {
      if (d === 133 && itemId === "HappinessStone") {
        const esp = this.getPokemon(196);
        const umb = this.getPokemon(197);
        if (esp) out.push({ fromDexId: 133, targetDexId: 196, targetName: esp.name });
        if (umb) out.push({ fromDexId: 133, targetDexId: 197, targetName: umb.name });
        continue;
      }
      const target = this.getItemEvolutionTarget(d, itemId);
      if (target) {
        out.push({ fromDexId: d, targetDexId: target.targetDexId, targetName: target.targetName });
      }
    }
    return out;
  }

  public getDropLocationsForEvoItem(
    itemId: string
  ): Array<{
    mapId: string;
    mapName: string;
    difficulty: number;
    diffLabel: string;
    lvlMin: number;
    lvlMax: number;
    speciesNames: string[];
  }> {
    const dropDexIds: number[] = [];
    for (const [dexId, items] of this.evoItemsByEvolvedDex.entries()) {
      if (items.includes(itemId)) dropDexIds.push(dexId);
    }
    const byKey = new Map<
      string,
      {
        mapId: string;
        mapName: string;
        difficulty: number;
        diffLabel: string;
        lvlMin: number;
        lvlMax: number;
        speciesNames: string[];
      }
    >();
    for (const d of dropDexIds) {
      const spName = this.getPokemon(d)?.name ?? `#${d}`;
      for (const loc of this.getSpeciesLocations(d)) {
        const key = `${loc.mapId}_${loc.difficulty}`;
        const prev = byKey.get(key);
        if (prev) {
          prev.lvlMin = Math.min(prev.lvlMin, loc.lvlMin);
          prev.lvlMax = Math.max(prev.lvlMax, loc.lvlMax);
          if (!prev.speciesNames.includes(spName)) prev.speciesNames.push(spName);
        } else {
          byKey.set(key, {
            mapId: loc.mapId,
            mapName: loc.mapName,
            difficulty: loc.difficulty,
            diffLabel: loc.diffLabel,
            lvlMin: loc.lvlMin,
            lvlMax: loc.lvlMax,
            speciesNames: [spName],
          });
        }
      }
    }
    return Array.from(byKey.values()).sort((a, b) => a.lvlMin - b.lvlMin || a.mapName.localeCompare(b.mapName));
  }

  public getSpeciesEggMeta(dexId: number): SpeciesEggMeta | undefined {
    return this.speciesEggMetaByDex.get(dexId);
  }

  public getEggGroupMeta(groupId: string): EggGroupMeta | undefined {
    return this.eggGroupsById.get(groupId);
  }

  public getSpeciesInEggGroup(groupId: string): number[] {
    return this.speciesByEggGroup.get(groupId) ?? [];
  }

  public getEvolutionChainMembers(dexId: number): number[] {
    const meta = this.speciesEggMetaByDex.get(dexId);
    if (meta) {
      return this.speciesByChainId.get(meta.evolutionChainId) ?? [dexId];
    }
    const fid = this.familyByDex.get(dexId);
    if (!fid) return [dexId];
    const out: number[] = [];
    for (const [d, f] of this.familyByDex) {
      if (f === fid) out.push(d);
    }
    return out.sort((a, b) => a - b);
  }

  public getLevelEvolution(dexId: number): EvolutionOption | null {
    const mon = this.pokemonByDex.get(dexId);
    if (!mon || !mon.promotions || mon.promotions.length === 0) return null;
    for (const promo of mon.promotions) {
      const target = this.pokemonBySlug.get(promo.result);
      if (!target || target.dex_id > MAX_DEX_ID) continue;
      for (const det of promo.details) {
        if (typeof det.Level === "number") {
          return {
            targetDexId: target.dex_id,
            targetSlug: target.slug,
            targetName: target.name,
            minLevel: det.Level,
          };
        }
      }
    }
    return null;
  }

  public getItemEvolutionTarget(
    dexId: number,
    itemId: string
  ): { targetDexId: number; targetName: string } | null {
    if (dexId === 133 && itemId === "HappinessStone") {
      const hour = new Date().getHours();
      const targetDex = hour >= 6 && hour < 18 ? 196 : 197; // Espeon (dia) / Umbreon (noite)
      const sp = this.pokemonByDex.get(targetDex);
      if (sp) return { targetDexId: sp.dex_id, targetName: sp.name };
    }
    const mon = this.pokemonByDex.get(dexId);
    if (mon?.promotions) {
      for (const promo of mon.promotions) {
        const details = promo.details ?? [];
        const hasNonBaseReqForm = details.some(
          (det) => Array.isArray(det.ReqForms) && !det.ReqForms.includes(0)
        );
        if (hasNonBaseReqForm) continue;
        const target = this.pokemonBySlug.get(promo.result);
        if (!target || target.dex_id > MAX_DEX_ID) continue;
        const resolved = this.resolvePromotionEvoItem(mon.dex_id, target.dex_id, details);
        if (resolved && resolved.itemId === itemId) {
          return { targetDexId: target.dex_id, targetName: target.name };
        }
      }
    }

    const manual = MANUAL_ITEM_EVOLUTIONS.find(
      (e) => e.fromDex === dexId && e.itemId === itemId
    );
    if (manual) {
      const sp = this.pokemonByDex.get(manual.toDex);
      if (sp) return { targetDexId: sp.dex_id, targetName: sp.name };
    }
    return null;
  }

  public getEvolutionTargets(dexId: number): EvolutionTargetInfo[] {
    const out: EvolutionTargetInfo[] = [];
    const seen = new Set<number>();
    const mon = this.pokemonByDex.get(dexId);
    if (mon?.promotions) {
      for (const promo of mon.promotions) {
        const details = promo.details ?? [];
        const hasNonBaseReqForm = details.some(
          (det) => Array.isArray(det.ReqForms) && !det.ReqForms.includes(0)
        );
        if (hasNonBaseReqForm) continue;
        const target = this.pokemonBySlug.get(promo.result);
        if (!target || target.dex_id > MAX_DEX_ID || seen.has(target.dex_id)) continue;

        const lvlDet = details.find((d) => typeof d.Level === "number");
        if (lvlDet && typeof lvlDet.Level === "number") {
          seen.add(target.dex_id);
          out.push({
            targetDexId: target.dex_id,
            targetName: target.name,
            method: `Nível ${lvlDet.Level}`,
            minLevel: lvlDet.Level,
          });
          continue;
        }

        const resolved = this.resolvePromotionEvoItem(mon.dex_id, target.dex_id, details);
        if (resolved) {
          seen.add(target.dex_id);
          let methodLabel = resolved.label;
          if (mon.dex_id === 133 && target.dex_id === 196) {
            methodLabel = "Happiness Stone (Dia 06h–18h)";
          } else if (mon.dex_id === 133 && target.dex_id === 197) {
            methodLabel = "Happiness Stone (Noite 18h–06h)";
          }
          out.push({
            targetDexId: target.dex_id,
            targetName: target.name,
            method: methodLabel,
            itemId: resolved.itemId,
          });
        }
      }
    }

    for (const st of MANUAL_ITEM_EVOLUTIONS) {
      if (st.fromDex === dexId && !seen.has(st.toDex)) {
        const target = this.pokemonByDex.get(st.toDex);
        if (!target || target.dex_id > MAX_DEX_ID) continue;
        seen.add(st.toDex);
        out.push({
          targetDexId: target.dex_id,
          targetName: target.name,
          method: st.label,
          itemId: st.itemId,
        });
      }
    }
    return out;
  }

  public areInSameEvolutionFamily(dexA: number, dexB: number): boolean {
    if (dexA === dexB) return true;
    const famA = this.familyByDex.get(dexA);
    const famB = this.familyByDex.get(dexB);
    return famA !== undefined && famA === famB;
  }

  public getSpeciesLocations(dexId: number): SpeciesLocationInfo[] {
    const out: SpeciesLocationInfo[] = [];
    for (const map of getKantoMaps()) {
      if (map.id === "tutorial" || isNoCaptureBattle(map)) continue;
      for (const d of map.difficulties) {
        const randomEncs = d.encounters.filter((e) => e.kind === "random" && !e.isBoss);
        const totalChance = randomEncs.reduce((acc, e) => acc + e.chance, 0);
        for (const enc of d.encounters) {
          if (enc.dexId !== dexId) continue;
          const pct =
            enc.kind === "random" && totalChance > 0 ? (enc.chance / totalChance) * 100 : 100;
          out.push({
            mapId: map.id,
            mapName: map.name,
            difficulty: d.difficulty,
            diffLabel: d.label,
            chancePct: pct,
            lvlMin: enc.lvlMin,
            lvlMax: enc.lvlMax,
          });
        }
      }
    }
    return out;
  }

  public getMoveCooldownTicks(move: PmdoMove): number {
    const entry = this.moveCooldownsBySlug.get(move.slug);
    if (entry && entry.cooldown > 0) return entry.cooldown;
    if (move.base_power >= 100) return 10;
    if (move.base_power >= 75) return 8;
    if (move.base_power >= 55) return 7;
    return 6;
  }

  public getTmPrice(move: PmdoMove): number {
    const eff = this.getMoveEffect(move.slug);
    const hits = Math.max(1, eff?.hits ?? move.number_of_hits ?? 1);
    const powVal = move.base_power > 0 ? move.base_power : 75;
    const cdSec = Math.max(0.8, this.getMoveCooldownSec(move));
    const dps = (powVal * hits) / cdSec;

    const hb = move.pmdo_hitbox;
    const at = hb.action_type;
    let rngMult = 1.0;
    if (
      move.range === "TWO_TILES" ||
      move.range === "TWO_TILES_CORNERS" ||
      move.range === "TRHEE_IN_FRONT"
    ) {
      rngMult = 1.15;
    } else if (move.range === "AROUND" || move.range === "STRAIGHT_LINE") {
      rngMult = 1.25;
    } else if (move.range === "SPECIAL" || at === "WaveMotionAction") {
      rngMult = 1.4;
    } else if (move.range === "ROOM" || move.range === "FLOOR") {
      rngMult = 1.5;
    }
    if ((hb.explosion_range ?? 0) > 0 || (at === "OffsetAction" && (hb.hit_area ?? 0) > 0)) {
      rngMult += 0.12;
    }

    let effMult = 1.0;
    if (eff?.status) {
      effMult += 0.15 * ((eff.statusChance ?? 100) / 100);
    }
    if (eff?.selfStats || eff?.targetStats) {
      effMult += 0.12;
    }
    if ((eff?.drainPct ?? 0) > 0) {
      effMult += 0.15;
    }
    if (eff?.highCrit) {
      effMult += 0.12;
    }
    if ((eff?.recoilPct ?? 0) > 0 || eff?.selfConfusion) {
      effMult -= 0.1;
    }

    const raw = Math.pow(dps, 1.32) * 16.5 * rngMult * effMult;
    return Math.max(500, Math.min(8000, Math.round(raw / 100) * 100));
  }

  public getMoveCooldownSec(move: PmdoMove): number {
    return Number((this.getMoveCooldownTicks(move) * 0.14).toFixed(2));
  }

  public getMoveCooldownInfo(slug: string): MoveCooldownEntry | undefined {
    return this.moveCooldownsBySlug.get(slug);
  }

  public getMoveGridRange(move: PmdoMove): GridRangeSpec {
    if (move.slug === "tackle") {
      return {
        maxDist: 1,
        chebyshev: true,
        lineOnly: false,
        isRoomOrFloor: false,
        isProjectile: false,
      };
    }
    const hb = move.pmdo_hitbox;
    const rawRange = hb.range ?? 1;
    const isProjectile =
      hb.action_type === "ProjectileAction" ||
      hb.action_type === "ThrowAction" ||
      hb.action_type === "LinearAction" ||
      hb.action_type === "WaveMotionAction";

    switch (move.range) {
      case "IN_FRONT":
      case "IN_FRONT_CORNERS":
      case "TRHEE_IN_FRONT":
        return {
          maxDist: 1,
          chebyshev: true,
          lineOnly: false,
          isRoomOrFloor: false,
          isProjectile,
        };
      case "AROUND":
        return {
          maxDist: Math.max(1, Math.min(2, rawRange)),
          chebyshev: true,
          lineOnly: false,
          isRoomOrFloor: false,
          isProjectile: false,
        };
      case "TWO_TILES":
      case "TWO_TILES_CORNERS":
        return {
          maxDist: 2,
          chebyshev: true,
          lineOnly: false,
          isRoomOrFloor: false,
          isProjectile,
        };
      case "STRAIGHT_LINE":
        return {
          maxDist: Math.max(3, Math.min(6, rawRange || 4)),
          chebyshev: false,
          lineOnly: true,
          isRoomOrFloor: false,
          isProjectile: hb.action_type !== "OffsetAction",
        };
      case "SPECIAL": {
        const dist = Math.max(1, Math.min(8, rawRange || 4));
        const isLine = dist >= 3;
        return {
          maxDist: dist,
          chebyshev: !isLine,
          lineOnly: isLine,
          isRoomOrFloor: false,
          isProjectile: isLine && isProjectile,
        };
      }
      case "ROOM":
      case "FLOOR":
        return {
          maxDist: Math.max(3, Math.min(5, rawRange || 4)),
          chebyshev: true,
          lineOnly: false,
          isRoomOrFloor: true,
          isProjectile: false,
        };
      case "USER":
        return {
          maxDist: 1,
          chebyshev: true,
          lineOnly: false,
          isRoomOrFloor: false,
          isProjectile: false,
        };
      default:
        return {
          maxDist: Math.max(1, Math.min(3, rawRange || 1)),
          chebyshev: true,
          lineOnly: false,
          isRoomOrFloor: false,
          isProjectile,
        };
    }
  }

  public isTargetInMoveRange(
    ax: number,
    ay: number,
    tx: number,
    ty: number,
    move: PmdoMove
  ): boolean {
    const dx = Math.abs(ax - tx);
    const dy = Math.abs(ay - ty);
    if (dx === 0 && dy === 0) return false;
    const spec = this.getMoveGridRange(move);
    if (spec.lineOnly) {
      return (dx === 0 || dy === 0 || dx === dy) && Math.max(dx, dy) <= spec.maxDist;
    }
    return spec.chebyshev
      ? Math.max(dx, dy) <= spec.maxDist
      : dx + dy <= spec.maxDist;
  }

  private getFallbackBasicMove(dexId: number): PmdoMove {
    const slug = SPECIES_LV1_BASIC_FALLBACK[dexId];
    return (slug && this.movesBySlug.get(slug)) || this.fallbackMove;
  }

  public getLearnableDamagingMoves(dexId: number, level: number): PmdoMove[] {
    const mon = this.pokemonByDex.get(dexId);
    if (!mon) return [this.getFallbackBasicMove(dexId)];

    const seen = new Set<string>();
    const out: PmdoMove[] = [];
    const sorted = [...mon.learnset.level_up]
      .filter((m) => m.level <= level)
      .sort((a, b) => a.level - b.level);

    for (const entry of sorted) {
      if (seen.has(entry.move_slug)) continue;
      const mv = this.movesBySlug.get(entry.move_slug);
      if (mv && mv.released !== false && mv.base_power > 0 && mv.category !== "Status") {
        seen.add(entry.move_slug);
        out.push(mv);
      }
    }
    if (out.length === 0) {
      out.push(this.getFallbackBasicMove(dexId));
    }
    return out;
  }

  public getFullLevelUpDamagingMoves(dexId: number): Array<{ level: number; move: PmdoMove }> {
    const mon = this.pokemonByDex.get(dexId);
    if (!mon) return [{ level: 1, move: this.getFallbackBasicMove(dexId) }];

    const seen = new Set<string>();
    const out: Array<{ level: number; move: PmdoMove }> = [];
    const sorted = [...mon.learnset.level_up].sort((a, b) => a.level - b.level);

    for (const entry of sorted) {
      if (seen.has(entry.move_slug)) continue;
      const mv = this.movesBySlug.get(entry.move_slug);
      if (mv && mv.released !== false && mv.base_power > 0 && mv.category !== "Status") {
        seen.add(entry.move_slug);
        out.push({ level: entry.level, move: mv });
      }
    }
    if (out.length === 0) {
      out.push({ level: 1, move: this.getFallbackBasicMove(dexId) });
    }
    return out;
  }

  public getSpeciesTeachableDamagingMoves(dexId: number): PmdoMove[] {
    const mon = this.pokemonByDex.get(dexId);
    if (!mon) return [];

    const seen = new Set<string>();
    const out: PmdoMove[] = [];
    for (const slug of mon.learnset.teach_skills ?? []) {
      if (seen.has(slug)) continue;
      const mv = this.movesBySlug.get(slug);
      if (mv && mv.released !== false && mv.base_power > 0 && mv.category !== "Status") {
        seen.add(slug);
        out.push(mv);
      }
    }
    return out.sort((a, b) => this.getTmPrice(a) - this.getTmPrice(b) || a.name.localeCompare(b.name));
  }

  public getMoveEffect(slug: string): PmdoMoveEffectEntry | undefined {
    return this.moveEffectsBySlug.get(slug);
  }

  public resolveVfxName(name: string): string | null {
    if (!name) return null;
    if (this.vfxByName.has(name)) return name;
    const aliased = VFX_ALIASES[name];
    if (aliased && this.vfxByName.has(aliased)) return aliased;
    return null;
  }

  public getBattleTowerPool(): BattleTowerPoolFile | null {
    return this.battleTowerPool;
  }
}

export const gameDb = new GameDatabase();
