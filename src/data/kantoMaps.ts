import type { GridPoint } from "../core/GridAStar";

export interface EncounterSlot {
  dexId: number;
  lvlMin: number;
  lvlMax: number;
  chance: number;
  isBoss: boolean;
  kind: "fixed" | "random";
  moveSlug?: string;
}

export interface PresetEnemy {
  x: number;
  y: number;
  dexId: number;
  level: number;
  isBoss: boolean;
  isFixed?: boolean;
  moveSlug?: string;
}

export interface StageDifficulty {
  difficulty: number;
  label: string;
  sceneKey: string;
  image: string;
  gridWidth: number;
  gridHeight: number;
  walls: GridPoint[];
  obstacles?: GridPoint[];
  presetEnemies: PresetEnemy[];
  encounters: EncounterSlot[];
}

export const BATTLE_TOWER_MAP_ID = "battle_tower";

export interface MapStageDef {
  id: string;
  name: string;
  subtitle: string;
  isGym: boolean;
  isTrainerBattle?: boolean;
  gen: number;
  hiddenInMapSelector?: boolean;
  capRange?: string;
  capMax?: number;
  requirementStageKey?: string;
  difficulties: StageDifficulty[];
}

export function isNoCaptureBattle(
  map: Pick<MapStageDef, "isGym" | "isTrainerBattle">
): boolean {
  return Boolean(map.isGym || map.isTrainerBattle);
}

export function createBattleTowerMapStage(): MapStageDef {
  return {
    id: BATTLE_TOWER_MAP_ID,
    name: "Battle Tower",
    subtitle: "Desafio infinito de 100 andares",
    isGym: false,
    gen: 2,
    hiddenInMapSelector: true,
    difficulties: [
      {
        difficulty: 1,
        label: "Torre",
        sceneKey: BATTLE_TOWER_MAP_ID,
        image: "__BATTLE_TOWER__",
        gridWidth: 17,
        gridHeight: 11,
        walls: [],
        presetEnemies: [],
        encounters: [],
      },
    ],
  };
}

export interface KantoMapsFile {
  source: string;
  sceneCount: number;
  stageCount: number;
  stages: MapStageDef[];
}

let loadedKantoMaps: MapStageDef[] = [];

export function setLoadedKantoMaps(stages: MapStageDef[]): void {
  loadedKantoMaps = stages;
}

export function getKantoMaps(): MapStageDef[] {
  return loadedKantoMaps;
}

export function stageKey(mapId: string, difficulty: number): string {
  return `${mapId}_${difficulty}`;
}

export function findMapStage(
  mapId: string,
  difficulty: number
): { map: MapStageDef; diff: StageDifficulty } | null {
  if (mapId === BATTLE_TOWER_MAP_ID) {
    const towerMap =
      loadedKantoMaps.find((m) => m.id === BATTLE_TOWER_MAP_ID) ?? createBattleTowerMapStage();
    const diff = towerMap.difficulties[0];
    return { map: towerMap, diff };
  }
  const map = loadedKantoMaps.find((m) => m.id === mapId) ?? loadedKantoMaps[0];
  if (!map) return null;
  const diff = map.difficulties.find((d) => d.difficulty === difficulty) ?? map.difficulties[0];
  return { map, diff };
}
