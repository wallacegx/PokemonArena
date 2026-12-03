import type { GridPoint } from "./GridAStar";
import type { EncounterSlot, MapStageDef, PresetEnemy } from "../data/kantoMaps";

const CUSTOM_MAPS_STORAGE_KEY = "pokemon_arena_custom_maps_v1";
const CUSTOM_STAGES_STORAGE_KEY = "pokemon_arena_custom_stages_v1";

export interface CustomMapOverride {
  sceneKey: string;
  imageDataUrl?: string;
  walls?: GridPoint[];
  obstacles?: GridPoint[];
  presetEnemies?: PresetEnemy[];
  encounters?: EncounterSlot[];
  isGym?: boolean;
  isTrainerBattle?: boolean;
  gen?: number;
  mapName?: string;
  subtitle?: string;
  diffLabel?: string;
  updatedAt: number;
}

class CustomMapsStore {
  private overrides = new Map<string, CustomMapOverride>();
  private customStages: MapStageDef[] = [];
  private builtInStageIds = new Set<string>();
  private builtInDiffKeys = new Set<string>();

  constructor() {
    this.load();
  }

  public load(): void {
    this.overrides.clear();
    this.customStages = [];

    const raw = localStorage.getItem(CUSTOM_MAPS_STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as Record<string, CustomMapOverride>;
        for (const [k, v] of Object.entries(parsed)) {
          this.overrides.set(k, v);
        }
      } catch {
        // ignore corrupted custom maps storage
      }
    }

    const rawStages = localStorage.getItem(CUSTOM_STAGES_STORAGE_KEY);
    if (rawStages) {
      try {
        const parsedStages = JSON.parse(rawStages) as MapStageDef[];
        if (Array.isArray(parsedStages)) {
          this.customStages = parsedStages;
        }
      } catch {
        // ignore corrupted custom stages storage
      }
    }
  }

  private save(): void {
    const obj = Object.fromEntries(this.overrides.entries());
    localStorage.setItem(CUSTOM_MAPS_STORAGE_KEY, JSON.stringify(obj));
    localStorage.setItem(CUSTOM_STAGES_STORAGE_KEY, JSON.stringify(this.customStages));
  }

  public get(sceneKey: string): CustomMapOverride | undefined {
    return this.overrides.get(sceneKey);
  }

  public set(override: CustomMapOverride): void {
    this.overrides.set(override.sceneKey, override);
    this.save();
  }

  public remove(sceneKey: string): void {
    this.overrides.delete(sceneKey);
    this.save();
  }

  public clearAll(): void {
    this.overrides.clear();
    this.customStages = [];
    this.save();
  }

  public upsertCustomStage(stage: MapStageDef): void {
    const idx = this.customStages.findIndex((s) => s.id === stage.id);
    if (idx >= 0) {
      this.customStages[idx] = stage;
    } else {
      this.customStages.push(stage);
    }
    this.save();
  }

  public removeCustomDifficulty(mapId: string, difficulty: number): boolean {
    const targetPrefix = `${mapId}_${difficulty}`;
    this.overrides.delete(targetPrefix);

    const stage = this.customStages.find((s) => s.id === mapId);
    if (!stage) {
      this.save();
      return false;
    }

    const removedDiff = stage.difficulties.find((d) => d.difficulty === difficulty);
    if (removedDiff?.sceneKey) {
      this.overrides.delete(removedDiff.sceneKey);
    }

    const beforeLen = stage.difficulties.length;
    stage.difficulties = stage.difficulties.filter((d) => d.difficulty !== difficulty);
    if (stage.difficulties.length === 0) {
      this.customStages = this.customStages.filter((s) => s.id !== mapId);
    }
    this.save();
    return stage.difficulties.length !== beforeLen || Boolean(removedDiff);
  }

  public removeCustomStage(mapId: string): void {
    const stage = this.customStages.find((s) => s.id === mapId);
    if (stage) {
      for (const d of stage.difficulties) {
        if (d.sceneKey) this.overrides.delete(d.sceneKey);
      }
    }
    for (const key of Array.from(this.overrides.keys())) {
      if (key.startsWith(`${mapId}_`)) {
        this.overrides.delete(key);
      }
    }
    this.customStages = this.customStages.filter((s) => s.id !== mapId);
    this.save();
  }

  public isCustomStage(mapId: string): boolean {
    if (this.builtInStageIds.has(mapId)) return false;
    return this.customStages.some((s) => s.id === mapId);
  }

  public isCustomDifficulty(mapId: string, difficulty: number): boolean {
    if (this.builtInDiffKeys.has(`${mapId}::${difficulty}`)) return false;
    const stage = this.customStages.find((s) => s.id === mapId);
    return Boolean(stage?.difficulties.some((d) => d.difficulty === difficulty));
  }

  public applyOverrides(stages: MapStageDef[], isFreshBase = false): void {
    if (isFreshBase || this.builtInStageIds.size === 0) {
      this.builtInStageIds.clear();
      this.builtInDiffKeys.clear();
      for (const s of stages) {
        this.builtInStageIds.add(s.id);
        for (const d of s.difficulties) {
          this.builtInDiffKeys.add(`${s.id}::${d.difficulty}`);
        }
      }
    }

    for (const cs of this.customStages) {
      const existing = stages.find((s) => s.id === cs.id);
      if (existing) {
        for (const d of cs.difficulties) {
          if (!existing.difficulties.some((ed) => ed.difficulty === d.difficulty)) {
            existing.difficulties.push(structuredClone(d));
          }
        }
      } else {
        stages.push(structuredClone(cs));
      }
    }

    for (const st of stages) {
      for (const diff of st.difficulties) {
        const ov = this.overrides.get(diff.sceneKey);
        if (!ov) continue;
        if (ov.imageDataUrl) {
          diff.image = ov.imageDataUrl;
        }
        if (ov.walls) {
          diff.walls = ov.walls.map((w) => ({ ...w }));
        }
        if (ov.obstacles) {
          diff.obstacles = ov.obstacles.map((o) => ({ ...o }));
        }
        if (ov.presetEnemies) {
          diff.presetEnemies = ov.presetEnemies.map((e) => ({ ...e }));
        }
        if (ov.encounters) {
          diff.encounters = ov.encounters.map((e) => ({ ...e }));
        }
        if (typeof ov.isGym === "boolean") {
          st.isGym = ov.isGym;
        }
        if (typeof ov.isTrainerBattle === "boolean") {
          st.isTrainerBattle = ov.isTrainerBattle;
        }
        if (typeof ov.gen === "number") {
          st.gen = ov.gen;
        }
        if (ov.mapName) {
          st.name = ov.mapName;
        }
        if (ov.subtitle) {
          st.subtitle = ov.subtitle;
        }
        if (ov.diffLabel) {
          diff.label = ov.diffLabel;
        }
      }
    }
  }
}

export const customMapsStore = new CustomMapsStore();
