import { stageKey, type MapStageDef } from "../data/kantoMaps";
import {
  MAX_HELD_ITEM_LEVEL,
  MAX_HELD_ITEM_SLOTS,
  type HeldItemInstance,
} from "../data/heldItems";
import { migrateLegacyItemId } from "./EggSystem";
import { createHeldItemInstance } from "./HeldItemSystem";
import { GameDatabase } from "./GameDatabase";
import { PokemonInstance, type SerializedPokemonInstance } from "./PokemonInstance";

const SAVE_STORAGE_KEY = "pokemon_arena_pmd_save_v1";

export interface KantoBadgeDef {
  index: number;
  name: string;
  gymName: string;
  mapId: string;
  reqDiff: number;
  capValue: number;
  color: string;
}

export const KANTO_BADGES: KantoBadgeDef[] = [
  { index: 0, name: "Insígnia Rocha", gymName: "Pewter Gym", mapId: "pewter_gym", reqDiff: 3, capValue: 30, color: "#9e9e9e" },
  { index: 1, name: "Insígnia Cascata", gymName: "Cerulean Gym", mapId: "cerulean_gym", reqDiff: 3, capValue: 40, color: "#338cd9" },
  { index: 2, name: "Insígnia Trovão", gymName: "Vermilion Gym", mapId: "vermilion_gym", reqDiff: 3, capValue: 50, color: "#f5c221" },
  { index: 3, name: "Insígnia Arco-Íris", gymName: "Celadon Gym", mapId: "celadon_gym", reqDiff: 4, capValue: 60, color: "#2ebf6b" },
  { index: 4, name: "Insígnia Pântano", gymName: "Saffron Gym", mapId: "saffron_gym", reqDiff: 3, capValue: 70, color: "#e5b822" },
  { index: 5, name: "Insígnia Alma", gymName: "Fuchsia Gym", mapId: "fuchsia_gym", reqDiff: 3, capValue: 80, color: "#b548c7" },
  { index: 6, name: "Insígnia Vulcão", gymName: "Cinnabar Gym", mapId: "cinnabar_gym", reqDiff: 1, capValue: 90, color: "#e04242" },
  { index: 7, name: "Insígnia Terra", gymName: "Viridian Gym", mapId: "viridian_gym", reqDiff: 2, capValue: 100, color: "#79c947" },
];

export interface PokedexSpeciesStats {
  seen: number;
  defeated: number;
  captured: number;
  seenShiny: number;
  defeatedShiny: number;
  capturedShiny: number;
  bestPerfection: number;
}

export interface RetrySquadEntry {
  instanceId: string;
  x: number;
  y: number;
}

export interface AutoRepeatTargetRule {
  dexId: number;
  ballId: string;
}

export interface AutoRepeatConfig {
  enabled: boolean;
  rules: AutoRepeatTargetRule[];
  fallbackBallId: string;
}

interface SavePayload {
  money: number;
  items: Record<string, number>;
  isInTutorial: boolean;
  currentMapId: string;
  currentDifficulty: number;
  mapCleared: Record<string, boolean>;
  mapBestTimes: Record<string, number>;
  roster: SerializedPokemonInstance[];
  pokedexSeen: number[];
  pokedexCaptured: number[];
  pokedexSeenShiny: number[];
  pokedexCapturedShiny: number[];
  pokedexStats: Record<number, PokedexSpeciesStats>;
  heldItems?: HeldItemInstance[];
  towerDust?: number;
  battleTowerMaxFloor?: number;
  vipExpiresAt?: number;
  autoRepeat?: AutoRepeatConfig;
}

type Listener = () => void;

export class PlayerDataStore {
  public money = 500;
  public items: Record<string, number> = {};
  public isInTutorial = true;
  public currentMapId = "tutorial";
  public currentDifficulty = 1;
  public mapCleared: Record<string, boolean> = {};
  public mapBestTimes: Record<string, number> = {};
  public roster: PokemonInstance[] = [];
  public heldItems: HeldItemInstance[] = [];
  public towerDust = 0;
  public battleTowerMaxFloor = 1;
  public vipExpiresAt = 0;
  public autoRepeat: AutoRepeatConfig = {
    enabled: false,
    rules: [],
    fallbackBallId: "SKIP",
  };

  public pokedexSeen = new Set<number>();
  public pokedexCaptured = new Set<number>();
  public pokedexSeenShiny = new Set<number>();
  public pokedexCapturedShiny = new Set<number>();
  public pokedexStats = new Map<number, PokedexSpeciesStats>();

  public retryStageKey = "";
  public retrySquad: RetrySquadEntry[] = [];

  public activeSortType: "default" | "level" | "iv" = "default";
  public activeSortDesc = true;
  public activeTypeFilter = "All";
  public activeFavFilter = false;

  private listeners = new Set<Listener>();

  public subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  public notify(): void {
    this.save();
    for (const fn of this.listeners) fn();
  }

  public init(db: GameDatabase): void {
    const raw = localStorage.getItem(SAVE_STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as SavePayload;
        this.loadFromPayload(parsed);
        if (this.roster.length > 0) return;
      } catch {
        // Fallback to fresh save
      }
    }
    this.startNewGame(db);
  }

  public startNewGame(db: GameDatabase): void {
    this.money = 500;
    this.items = {
      PokeBall: 10,
      GreatBall: 5,
      UltraBall: 5,
    };
    this.isInTutorial = true;
    this.currentMapId = "tutorial";
    this.currentDifficulty = 1;
    this.mapCleared = {};
    this.mapBestTimes = {};
    this.roster = [];
    this.heldItems = [];
    this.towerDust = 0;
    this.battleTowerMaxFloor = 1;
    this.vipExpiresAt = 0;
    this.autoRepeat = { enabled: false, rules: [], fallbackBallId: "SKIP" };
    this.pokedexSeen.clear();
    this.pokedexCaptured.clear();
    this.pokedexSeenShiny.clear();
    this.pokedexCapturedShiny.clear();
    this.pokedexStats.clear();
    this.retryStageKey = "";
    this.retrySquad = [];

    const tauros = PokemonInstance.create(db, 128, 10, {
      isAlly: true,
      minIv: 20,
      isShiny: false,
      isTutorial: true,
    });
    this.addPokemonToRoster(tauros, false);
    this.notify();
  }

  private loadFromPayload(p: SavePayload): void {
    this.money = p.money ?? 500;
    const migratedItems: Record<string, number> = {};
    for (const [rawId, qty] of Object.entries(p.items ?? {})) {
      if (!qty || qty <= 0) continue;
      if (rawId === "MasterBall" || rawId.startsWith("RareCandy")) continue;
      const canonId = migrateLegacyItemId(rawId);
      migratedItems[canonId] = (migratedItems[canonId] ?? 0) + qty;
    }
    this.items = migratedItems;
    this.isInTutorial = p.isInTutorial ?? false;
    this.currentMapId = p.currentMapId ?? "tutorial";
    this.currentDifficulty = p.currentDifficulty ?? 1;
    this.mapCleared = p.mapCleared ?? {};
    this.mapBestTimes = p.mapBestTimes ?? {};
    this.roster = (p.roster ?? []).map((r) => PokemonInstance.fromJSON(r));
    this.heldItems = Array.isArray(p.heldItems)
      ? p.heldItems.map((hi) => ({
        uid: String(hi.uid),
        templateId: String(hi.templateId),
        level: Math.max(0, Math.min(MAX_HELD_ITEM_LEVEL, Number(hi.level) || 0)),
      }))
      : [];
    this.towerDust = Math.max(0, Math.floor(Number(p.towerDust) || 0));
    this.battleTowerMaxFloor = Math.max(1, Math.min(100, Number(p.battleTowerMaxFloor) || 1));
    this.vipExpiresAt = Math.max(0, Number(p.vipExpiresAt) || 0);
    this.autoRepeat = {
      enabled: Boolean(p.autoRepeat?.enabled),
      rules: Array.isArray(p.autoRepeat?.rules) ? p.autoRepeat.rules : [],
      fallbackBallId: p.autoRepeat?.fallbackBallId || "SKIP",
    };
    this.pokedexSeen = new Set(p.pokedexSeen ?? []);
    this.pokedexCaptured = new Set(p.pokedexCaptured ?? []);
    this.pokedexSeenShiny = new Set(p.pokedexSeenShiny ?? []);
    this.pokedexCapturedShiny = new Set(p.pokedexCapturedShiny ?? []);
    this.pokedexStats = new Map(
      Object.entries(p.pokedexStats ?? {}).map(([k, v]) => [Number(k), v])
    );
  }

  public save(): void {
    const payload: SavePayload = {
      money: this.money,
      items: this.items,
      isInTutorial: this.isInTutorial,
      currentMapId: this.currentMapId,
      currentDifficulty: this.currentDifficulty,
      mapCleared: this.mapCleared,
      mapBestTimes: this.mapBestTimes,
      roster: this.roster.map((p) => p.toJSON()),
      pokedexSeen: Array.from(this.pokedexSeen),
      pokedexCaptured: Array.from(this.pokedexCaptured),
      pokedexSeenShiny: Array.from(this.pokedexSeenShiny),
      pokedexCapturedShiny: Array.from(this.pokedexCapturedShiny),
      pokedexStats: Object.fromEntries(this.pokedexStats.entries()),
      heldItems: this.heldItems,
      towerDust: this.towerDust,
      battleTowerMaxFloor: this.battleTowerMaxFloor,
      vipExpiresAt: this.vipExpiresAt,
      autoRepeat: this.autoRepeat,
    };
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
  }

  public getCurrentLevelCap(): number {
    let cap = 20;
    for (const b of KANTO_BADGES) {
      if (this.isBadgeUnlocked(b.index)) {
        cap = Math.max(cap, b.capValue);
      }
    }
    return Math.min(100, cap);
  }

  public isBadgeUnlocked(badgeIndex: number): boolean {
    const b = KANTO_BADGES[badgeIndex];
    if (!b) return false;
    return Boolean(this.mapCleared[stageKey(b.mapId, b.reqDiff)]);
  }

  public isMapUnlocked(requirementKey?: string): boolean {
    if (!requirementKey) return true;
    return Boolean(this.mapCleared[requirementKey]);
  }

  public isStageDifficultyUnlocked(map: MapStageDef, difficulty: number): boolean {
    if (!this.isMapUnlocked(map.requirementStageKey)) return false;
    const idx = map.difficulties.findIndex((d) => d.difficulty === difficulty);
    if (idx < 0) return false;
    if (idx === 0) return true;
    if (this.mapCleared[stageKey(map.id, difficulty)]) return true;
    let highestCompleted = 0;
    for (const d of map.difficulties) {
      if (this.mapCleared[stageKey(map.id, d.difficulty)]) {
        highestCompleted = Math.max(highestCompleted, d.difficulty);
      }
    }
    return difficulty <= highestCompleted + 1;
  }

  public isBattleTowerUnlocked(): boolean {
    return !this.isInTutorial;
  }

  public isVipActive(now = Date.now()): boolean {
    return this.vipExpiresAt > now;
  }

  public getVipDaysRemaining(now = Date.now()): number {
    if (this.vipExpiresAt <= now) return 0;
    return Math.max(1, Math.ceil((this.vipExpiresAt - now) / 86_400_000));
  }

  // TODO: Replace client test activation with server-validated VIP expiration (Neon/webhook)
  public activateVipDays(days = 30): void {
    const base = Math.max(Date.now(), this.vipExpiresAt);
    this.vipExpiresAt = base + Math.max(1, days) * 86_400_000;
    this.notify();
  }

  public clearVipForTest(): void {
    this.vipExpiresAt = 0;
    this.autoRepeat.enabled = false;
    this.notify();
  }

  public unlockBattleTowerFloor(floor: number): void {
    const clamped = Math.max(1, Math.min(100, Math.floor(floor)));
    if (clamped > this.battleTowerMaxFloor) {
      this.battleTowerMaxFloor = clamped;
      this.notify();
    }
  }

  public addHeldItem(templateId: string, level: number, shouldNotify = true): HeldItemInstance {
    const inst = createHeldItemInstance(templateId, level);
    this.heldItems.push(inst);
    if (shouldNotify) this.notify();
    return inst;
  }

  public getHeldItemByUid(uid: string): HeldItemInstance | undefined {
    return this.heldItems.find((h) => h.uid === uid);
  }

  public getEquippedHeldItemUids(): Set<string> {
    const out = new Set<string>();
    for (const p of this.roster) {
      for (const uid of p.heldItemIds) {
        if (uid) out.add(uid);
      }
    }
    return out;
  }

  public getHolderOfHeldItem(uid: string): PokemonInstance | null {
    for (const p of this.roster) {
      if (p.heldItemIds.includes(uid)) return p;
    }
    return null;
  }

  public equipHeldItem(pokemon: PokemonInstance, slotIndex: number, uid: string | null): void {
    if (slotIndex < 0 || slotIndex >= MAX_HELD_ITEM_SLOTS) return;
    if (uid) {
      // Remove from previous owner if already equipped elsewhere
      for (const p of this.roster) {
        p.heldItemIds = p.heldItemIds.filter((id) => id !== uid);
      }
      pokemon.heldItemIds[slotIndex] = uid;
    } else {
      pokemon.heldItemIds.splice(slotIndex, 1);
    }
    pokemon.heldItemIds = pokemon.heldItemIds.filter(Boolean).slice(0, MAX_HELD_ITEM_SLOTS);
    this.notify();
  }

  public removeHeldItemsByUid(uids: Set<string>, shouldNotify = true): void {
    this.heldItems = this.heldItems.filter((h) => !uids.has(h.uid));
    for (const p of this.roster) {
      p.heldItemIds = p.heldItemIds.filter((id) => !uids.has(id));
    }
    if (shouldNotify) this.notify();
  }

  public getItemQty(itemId: string): number {
    return this.items[itemId] ?? 0;
  }

  public addItem(itemId: string, qty: number): void {
    this.items[itemId] = Math.max(0, (this.items[itemId] ?? 0) + qty);
    this.notify();
  }

  public removeItem(itemId: string, qty: number): void {
    this.items[itemId] = Math.max(0, (this.items[itemId] ?? 0) - qty);
    this.notify();
  }

  public addMoney(amount: number): void {
    this.money = Math.max(0, this.money + amount);
    this.notify();
  }

  public spendMoney(amount: number): boolean {
    if (this.money < amount) return false;
    this.money -= amount;
    this.notify();
    return true;
  }

  public addTowerDust(amount: number, shouldNotify = true): void {
    this.towerDust = Math.max(0, Math.floor(this.towerDust + amount));
    if (shouldNotify) this.notify();
  }

  public spendTowerDust(amount: number, shouldNotify = true): boolean {
    const cost = Math.max(0, Math.floor(amount));
    if (this.towerDust < cost) return false;
    this.towerDust -= cost;
    if (shouldNotify) this.notify();
    return true;
  }

  private ensureStatEntry(dexId: number): PokedexSpeciesStats {
    let entry = this.pokedexStats.get(dexId);
    if (!entry) {
      entry = {
        seen: 0,
        defeated: 0,
        captured: 0,
        seenShiny: 0,
        defeatedShiny: 0,
        capturedShiny: 0,
        bestPerfection: 0,
      };
      this.pokedexStats.set(dexId, entry);
    }
    return entry;
  }

  public registerSeen(dexId: number, isShiny = false): void {
    this.pokedexSeen.add(dexId);
    if (isShiny) this.pokedexSeenShiny.add(dexId);
    const st = this.ensureStatEntry(dexId);
    st.seen += 1;
    if (isShiny) st.seenShiny += 1;
  }

  public registerDefeated(dexId: number, isShiny = false): void {
    const st = this.ensureStatEntry(dexId);
    st.defeated += 1;
    if (isShiny) st.defeatedShiny += 1;
  }

  public registerCaptured(dexId: number, isShiny = false, perfection = 0): void {
    this.pokedexCaptured.add(dexId);
    if (isShiny) this.pokedexCapturedShiny.add(dexId);
    this.registerSeen(dexId, isShiny);
    const st = this.ensureStatEntry(dexId);
    st.captured += 1;
    if (isShiny) st.capturedShiny += 1;
    if (perfection > st.bestPerfection) st.bestPerfection = perfection;
  }

  public addPokemonToRoster(poke: PokemonInstance, shouldNotify = true): void {
    this.roster.push(poke);
    this.registerCaptured(poke.dexId, poke.isShiny, poke.getIvPerfectionPercentage());
    if (shouldNotify) this.notify();
  }

  public togglePokemonFavorite(uniqueId: string): boolean {
    const mon = this.roster.find((p) => p.uniqueId === uniqueId);
    if (!mon) return false;
    mon.isFavorite = !mon.isFavorite;
    this.notify();
    return mon.isFavorite;
  }

  public removePokemonFromRoster(uniqueId: string): void {
    this.roster = this.roster.filter((p) => p.uniqueId !== uniqueId);
    this.notify();
  }

  public removePokemonBySpecies(dexId: number): void {
    for (let i = this.roster.length - 1; i >= 0; i--) {
      if (this.roster[i].dexId === dexId) {
        this.roster.splice(i, 1);
        break;
      }
    }
  }

  public completeTutorial(): void {
    this.removePokemonBySpecies(128);
    this.isInTutorial = false;
    this.mapCleared[stageKey("tutorial", 1)] = true;
    this.currentMapId = "rota_1";
    this.currentDifficulty = 1;
    this.retryStageKey = "";
    this.retrySquad = [];
    this.notify();
  }

  public recordStageVictory(mapId: string, difficulty: number, clearSeconds: number): void {
    const key = stageKey(mapId, difficulty);
    this.mapCleared[key] = true;
    const prev = this.mapBestTimes[key];
    if (prev === undefined || clearSeconds < prev) {
      this.mapBestTimes[key] = clearSeconds;
    }
    this.notify();
  }
}

export const playerData = new PlayerDataStore();
