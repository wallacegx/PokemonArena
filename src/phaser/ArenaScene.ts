import Phaser from "phaser";
import { createAbilityCombatHook } from "../core/AbilitySystem";
import {
  FieldState,
  WEATHER_META,
  createWeatherCombatHook,
  type WeatherSnapshot,
} from "../core/BattleField";
import {
  BattleEventBus,
  createHeldItemCombatHook,
  type BattleHookContext,
  type BattleUnitView,
} from "../core/BattleHooks";
import {
  buildTowerWaveEnemies,
  generateTowerRewards,
  isTowerBossFloor,
  TOWER_MAX_ALLIES,
  TOWER_MAX_FLOORS,
  type TowerRunSummary,
} from "../core/BattleTowerManager";
import { gameDb } from "../core/GameDatabase";
import { computeHeldItemModifiers, createHeldItemInstance } from "../core/HeldItemSystem";
import type { DevTestStageDef } from "../dev/devTestStages";
import { GridAStar, type GridPoint } from "../core/GridAStar";
import {
  moveHasFriendlyFire,
  resolveMoveHitbox,
  type ResolvedMoveHit,
} from "../core/MoveGeometry";
import { playerData, type RetrySquadEntry } from "../core/PlayerData";
import { PokemonInstance, SHINY_CHANCE } from "../core/PokemonInstance";
import { SeededRng } from "../core/Rng";
import {
  getReferenceSpeedForLevel,
  MVP_WEIGHT_DAMAGE_DEALT,
  MVP_WEIGHT_DAMAGE_MITIGATED,
  MVP_WEIGHT_DAMAGE_RECEIVED,
} from "../core/StatusCalculator";
import { getSpeciesUltimate } from "../core/UltimateSystem";
import type { HeldItemInstance } from "../data/heldItems";
import type { LiveUnitCombatSnapshot } from "../ui/modals/StatusModal";
import {
  BATTLE_TOWER_MAP_ID,
  findMapStage,
  isNoCaptureBattle,
  type MapStageDef,
  type StageDifficulty,
} from "../data/kantoMaps";
import type { PmdoMove } from "../types/assets";
import {
  ArenaUnit,
  GRID_HEIGHT,
  GRID_WIDTH,
  PROJECTILE_ANIM_DURATION_MS,
  TILE_SIZE,
  type ActionPlan,
  type ArenaContext,
} from "./ArenaUnit";
import {
  AssetBridge,
  TYPE_BOLT_COLORS,
  TYPE_FALLBACK_FX,
  resolveDirectionalVfx,
} from "./AssetBridge";

export interface UnitBattleStats {
  instance: PokemonInstance;
  name: string;
  level: number;
  damageDealt: number;
  damageHealed: number;
  damageReceived: number;
  damageMitigated: number;
  damagePhysical: number;
  damageSpecial: number;
  damageIndirect: number;
  damageBasic: number;
  damageUltimate: number;
  damageOther: number;
  receivedPhysical: number;
  receivedSpecial: number;
  receivedIndirect: number;
  basicMoveName: string;
  ultimateMoveName: string;
  killedBy: { sourceName: string; moveName: string; damage: number; isUltimate?: boolean } | null;
  fainted: boolean;
  attacksPerSec: number;
  score: number;
  relevancePct: number;
  isAlly: boolean;
  isBoss: boolean;
  isMvp: boolean;
}

export interface BattleResultSummary {
  victory: boolean;
  durationSeconds: number;
  mapStage: MapStageDef;
  difficulty: StageDifficulty;
  participatingAllies: PokemonInstance[];
  enemiesForCapture: PokemonInstance[];
  alliesStats: UnitBattleStats[];
  enemiesStats: UnitBattleStats[];
}

export interface ArenaCallbacks {
  onStageReady?: (stage: MapStageDef, diff: StageDifficulty, maxAllies: number) => void;
  onAllyCountChanged?: (count: number, maxAllies: number) => void;
  onInspectPokemon?: (instance: PokemonInstance, isBoss: boolean) => void;
  onTimerUpdated?: (seconds: number) => void;
  onBattleEnded?: (summary: BattleResultSummary) => void;
  onBattleTowerWaveChanged?: (floor: number, isBoss: boolean) => void;
  onBattleTowerRunEnded?: (summary: TowerRunSummary) => void;
  onWeatherChanged?: (snap: WeatherSnapshot) => void;
  onArenaDragStart?: (instance: PokemonInstance) => void;
  onArenaDragMove?: (clientX: number, clientY: number, outsideArena: boolean) => void;
  onArenaDragEnd?: () => void;
}

const TOUCH_DRAG_OFFSET_Y = 0;

export class ArenaScene extends Phaser.Scene {
  public readonly assets = new AssetBridge();
  public readonly battleHooks = new BattleEventBus();
  public readonly fieldState = new FieldState();
  private astar = new GridAStar(15, 11);
  private gridWidth = 15;
  private gridHeight = 11;
  private walls = new Set<string>();
  private obstacles = new Set<string>();
  private mapLayer!: Phaser.GameObjects.Container;
  private hoverHighlight!: Phaser.GameObjects.Rectangle;
  private tacticalRangeGfx!: Phaser.GameObjects.Graphics;
  private tacticalArrowGfx!: Phaser.GameObjects.Graphics;
  private weatherOverlay!: Phaser.GameObjects.Rectangle;
  private showAllPrepFocus = false;
  private hoveredPrepUnit: ArenaUnit | null = null;
  private pinnedPrepUnitId: string | null = null;
  private dragPreviewState: {
    instance: PokemonInstance;
    gx: number;
    gy: number;
    movingUnit?: ArenaUnit;
  } | null = null;

  private allies: ArenaUnit[] = [];
  private enemies: ArenaUnit[] = [];
  private allUnits: ArenaUnit[] = [];

  private currentMap!: MapStageDef;
  private currentDiff!: StageDifficulty;
  private callbacks: ArenaCallbacks = {};
  private hudOverlayEl: HTMLElement | null = null;

  private battleStarted = false;
  private battleFinished = false;
  private isStartingBattle = false;
  private battleGeneration = 0;
  private reservedTiles = new Map<string, string>();
  private battleTime = 0;
  private tickAccumulator = 0;
  private speedMult = 1;
  private battleRefSpeed = 100;
  private rng = new SeededRng();
  private faintCount = 0;
  private multiTargetAttacks = 0;
  private friendlyFireHits = 0;
  private devTestMode = false;
  private devTestStageId: string | null = null;
  private combatEventLog: string[] = [];

  private towerMode = false;
  private towerStartFloor = 1;
  private towerCurrentFloor = 1;
  private towerFloorsCleared = 0;
  private towerHighestCleared = 0;

  private draggedArenaUnit: ArenaUnit | null = null;
  private dragStartTime = 0;
  private dragStartPointer = new Phaser.Math.Vector2();
  private cleanupWindowDrag: (() => void) | null = null;

  constructor() {
    super({ key: "ArenaScene" });
  }

  public setCallbacks(cb: ArenaCallbacks): void {
    this.callbacks = cb;
  }

  public setHudOverlay(el: HTMLElement): void {
    this.hudOverlayEl = el;
    const worldW = this.gridWidth * TILE_SIZE;
    const worldH = this.gridHeight * TILE_SIZE;
    for (const u of this.allUnits) {
      u.attachHud(el, worldW, worldH);
    }
  }

  public create(): void {
    this.cameras.main.setBackgroundColor("#0d111a");
    this.cameras.main.setBounds(0, 0, GRID_WIDTH * TILE_SIZE, GRID_HEIGHT * TILE_SIZE);
    this.cameras.main.centerOn((GRID_WIDTH * TILE_SIZE) / 2, (GRID_HEIGHT * TILE_SIZE) / 2);

    this.mapLayer = this.add.container(0, 0).setDepth(0);
    this.hoverHighlight = this.add
      .rectangle(0, 0, TILE_SIZE - 2, TILE_SIZE - 2, 0x2ebf6b, 0.28)
      .setStrokeStyle(2, 0x2ebf6b, 0.9)
      .setDepth(5)
      .setVisible(false);
    this.tacticalRangeGfx = this.add.graphics().setDepth(6);
    this.tacticalArrowGfx = this.add.graphics().setDepth(25);
    this.weatherOverlay = this.add
      .rectangle(0, 0, GRID_WIDTH * TILE_SIZE, GRID_HEIGHT * TILE_SIZE, 0x000000, 0)
      .setOrigin(0, 0)
      .setDepth(90);
    this.fieldState.setOnChanged((snap) => this.handleWeatherChanged(snap));

    this.input.mouse?.disableContextMenu();
    this.setupPointerControls();
    this.resetBattleHooks();
    if (import.meta.env.DEV) {
      const win = window as unknown as Record<string, unknown>;
      win.__pokemonArenaDebug = () => ({
        devTestMode: this.devTestMode,
        devTestStageId: this.devTestStageId,
        battleStarted: this.battleStarted,
        battleFinished: this.battleFinished,
        battleTime: this.battleTime,
        weather: this.fieldState.getSnapshot(this.allUnits),
        multiTargetAttacks: this.multiTargetAttacks,
        friendlyFireHits: this.friendlyFireHits,
        combatEventLog: [...this.combatEventLog],
        hooks: this.battleHooks.getHookIds(),
        hookCounters: this.battleHooks.getCounters(),
        allies: this.allies.map((u) => ({
          name: u.instanceData.getSpecies(gameDb).name,
          ability: u.ability,
          hp: u.currentHp,
          maxHp: u.maxHp,
          energy: u.currentEnergy,
          maxEnergy: u.maxEnergy,
          ultimate: u.ultimateSpec.moveName,
          defeated: u.estaDerrotado,
        })),
        enemies: this.enemies.map((u) => ({
          name: u.instanceData.getSpecies(gameDb).name,
          ability: u.ability,
          hp: u.currentHp,
          maxHp: u.maxHp,
          energy: u.currentEnergy,
          maxEnergy: u.maxEnergy,
          ultimate: u.ultimateSpec.moveName,
          defeated: u.estaDerrotado,
        })),
      });
      win.__loadDevStage = async (id: string) => {
        const mod = await import("../dev/devTestStages");
        const found = mod.DEV_TEST_STAGES.find((s) => s.id === id);
        if (!found) return false;
        await this.loadDevTestStage(found);
        return true;
      };
      win.__startDevBattle = async (speed = 4) => {
        this.setSpeedMultiplier(speed);
        await this.startBattle();
      };
    }
    void this.loadStage(playerData.currentMapId, playerData.currentDifficulty);
  }

  public setPinnedPrepUnit(uniqueId: string | null): void {
    this.pinnedPrepUnitId = uniqueId;
    if (!this.battleStarted) {
      this.renderTacticalPrepOverlay();
    }
  }

  public isDevTestMode(): boolean {
    return this.devTestMode;
  }

  public getDevTestStageId(): string | null {
    return this.devTestStageId;
  }

  private handleWeatherChanged(snap: WeatherSnapshot): void {
    const meta = WEATHER_META[snap.effectiveType];
    if (this.weatherOverlay) {
      this.weatherOverlay.setFillStyle(meta.tintHex, meta.tintAlpha);
    }
    this.callbacks.onWeatherChanged?.(snap);
  }

  private resetBattleHooks(): void {
    this.battleGeneration += 1;
    this.pinnedPrepUnitId = null;
    this.reservedTiles.clear();
    this.multiTargetAttacks = 0;
    this.friendlyFireHits = 0;
    this.combatEventLog = [];
    this.fieldState.clear(this.allUnits);
    this.battleHooks.clear();
    this.battleHooks.resetCounters();
    this.battleHooks.register(createHeldItemCombatHook());
    this.battleHooks.register(createWeatherCombatHook(this.fieldState, () => this.allUnits));
    this.battleHooks.register(createAbilityCombatHook(this.fieldState, () => this.allUnits));
  }

  private startWindowDrag(
    unit: ArenaUnit,
    startClientX: number,
    startClientY: number,
    isTouch = false
  ): void {
    this.cleanupWindowDrag?.();
    this.draggedArenaUnit = unit;
    this.dragStartTime = this.time.now;
    this.dragStartPointer.set(startClientX, startClientY);
    unit.setAlpha(0.55);

    let hasStartedVisualDrag = false;

    const finishDrag = (endX: number, endY: number, cancelled: boolean) => {
      this.cleanupWindowDrag?.();
      this.cleanupWindowDrag = null;
      this.draggedArenaUnit = null;
      unit.setAlpha(1);
      this.hideTileHighlight();
      if (hasStartedVisualDrag) {
        this.callbacks.onArenaDragEnd?.();
      }
      if (cancelled) return;

      const dist = Math.hypot(endX - startClientX, endY - startClientY);
      if (dist < 8 && this.time.now - this.dragStartTime < 280) {
        this.callbacks.onInspectPokemon?.(unit.instanceData, unit.isBoss);
        return;
      }

      const dropY = isTouch ? endY - TOUCH_DRAG_OFFSET_Y : endY;
      const gp = this.clientToGrid(endX, dropY);
      if (!gp) {
        this.removeAlly(unit.instanceData.uniqueId);
        return;
      }
      if (this.isTileValidForAlly(gp.x, gp.y, unit)) {
        unit.setGridPosition(gp.x, gp.y);
        this.renderTacticalPrepOverlay();
      }
    };

    const onMove = (ev: PointerEvent) => {
      const dist = Math.hypot(ev.clientX - startClientX, ev.clientY - startClientY);
      if (!hasStartedVisualDrag && dist >= 8) {
        hasStartedVisualDrag = true;
        this.callbacks.onArenaDragStart?.(unit.instanceData);
      }
      if (!hasStartedVisualDrag) return;

      const targetY = isTouch ? ev.clientY - TOUCH_DRAG_OFFSET_Y : ev.clientY;
      const gp = this.clientToGrid(ev.clientX, targetY);
      if (gp) {
        const valid = this.isTileValidForAlly(gp.x, gp.y, unit);
        this.showTileHighlight(gp.x, gp.y, valid);
        if (valid) {
          const prev = this.dragPreviewState;
          if (!prev || prev.gx !== gp.x || prev.gy !== gp.y || prev.movingUnit !== unit) {
            this.dragPreviewState = { instance: unit.instanceData, gx: gp.x, gy: gp.y, movingUnit: unit };
            this.renderTacticalPrepOverlay();
          }
        }
      } else {
        this.hideTileHighlight();
      }
      this.callbacks.onArenaDragMove?.(ev.clientX, targetY, gp === null);
    };

    const onUp = (ev: PointerEvent) => finishDrag(ev.clientX, ev.clientY, false);
    const onCancel = (ev: PointerEvent) => finishDrag(ev.clientX, ev.clientY, true);

    window.addEventListener("pointermove", onMove, true);
    window.addEventListener("pointerup", onUp, true);
    window.addEventListener("pointercancel", onCancel, true);
    this.cleanupWindowDrag = () => {
      window.removeEventListener("pointermove", onMove, true);
      window.removeEventListener("pointerup", onUp, true);
      window.removeEventListener("pointercancel", onCancel, true);
    };
  }

  private setupPointerControls(): void {
    this.events.once("shutdown", () => {
      this.cleanupWindowDrag?.();
      this.cleanupWindowDrag = null;
    });

    this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      const unit = this.getUnitNearWorld(pointer.worldX, pointer.worldY);
      if (!unit) return;

      if (this.battleStarted) {
        if (unit.isAlly || this.isEnemyInspectable(unit)) {
          this.callbacks.onInspectPokemon?.(unit.instanceData, unit.isBoss);
        }
        return;
      }

      if (pointer.rightButtonDown()) {
        if (unit.isAlly) {
          this.removeAlly(unit.instanceData.uniqueId);
        } else if (this.isEnemyInspectable(unit)) {
          this.callbacks.onInspectPokemon?.(unit.instanceData, unit.isBoss);
        }
        return;
      }

      if (unit.isAlly) {
        const raw = pointer.event as PointerEvent | TouchEvent;
        let clientX = 0;
        let clientY = 0;
        const isTouch = "touches" in raw || ("pointerType" in raw && raw.pointerType === "touch");
        if ("touches" in raw && raw.touches.length > 0) {
          clientX = raw.touches[0].clientX;
          clientY = raw.touches[0].clientY;
        } else if ("clientX" in raw) {
          clientX = raw.clientX;
          clientY = raw.clientY;
        }
        this.startWindowDrag(unit, clientX, clientY, isTouch);
      } else if (this.isEnemyInspectable(unit)) {
        this.callbacks.onInspectPokemon?.(unit.instanceData, unit.isBoss);
      }
    });

    this.input.on("pointermove", (pointer: Phaser.Input.Pointer) => {
      if (this.draggedArenaUnit) return;
      const hovered = this.getUnitNearWorld(pointer.worldX, pointer.worldY);
      this.game.canvas.style.cursor =
        hovered && (hovered.isAlly || this.isEnemyInspectable(hovered)) ? "pointer" : "default";
      this.hoverHighlight.setVisible(false);
      if (!this.battleStarted) {
        const nextHover = hovered?.isAlly ? hovered : null;
        if (nextHover !== this.hoveredPrepUnit) {
          this.hoveredPrepUnit = nextHover;
          this.renderTacticalPrepOverlay();
        }
      }
    });

    this.input.on("gameout", () => {
      if (!this.battleStarted && this.hoveredPrepUnit) {
        this.hoveredPrepUnit = null;
        this.renderTacticalPrepOverlay();
      }
    });
  }

  private getUnitNearWorld(wx: number, wy: number): ArenaUnit | null {
    let best: ArenaUnit | null = null;
    let bestDist = 22;
    for (const u of this.allUnits) {
      if (u.estaDerrotado || !u.visible) continue;
      const d = Math.hypot(u.x - wx, u.y - wy);
      if (d <= bestDist) {
        bestDist = d;
        best = u;
      }
    }
    if (best) return best;
    const gp = this.worldToGrid(wx, wy);
    return gp ? this.getUnitAt(gp.x, gp.y) : null;
  }

  private isEnemyInspectable(unit: ArenaUnit): boolean {
    if (
      this.battleStarted ||
      isNoCaptureBattle(this.currentMap) ||
      unit.isBoss ||
      unit.isFixed ||
      !this.currentDiff.encounters.some((e) => e.kind === "random" && !e.isBoss) ||
      this.currentDiff.encounters.length === 0
    ) {
      return true;
    }
    return false;
  }

  public worldToGrid(wx: number, wy: number): GridPoint | null {
    const gx = Math.floor(wx / TILE_SIZE);
    const gy = Math.floor(wy / TILE_SIZE);
    if (!this.astar.isInBounds(gx, gy)) return null;
    return { x: gx, y: gy };
  }

  public clientToGrid(clientX: number, clientY: number): GridPoint | null {
    const canvas = this.game.canvas;
    const rect = canvas.getBoundingClientRect();
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    ) {
      return null;
    }
    const normX = (clientX - rect.left) / rect.width;
    const normY = (clientY - rect.top) / rect.height;
    const wx = normX * this.gridWidth * TILE_SIZE;
    const wy = normY * this.gridHeight * TILE_SIZE;
    return this.worldToGrid(wx, wy);
  }

  public showTileHighlight(
    gx: number,
    gy: number,
    valid: boolean,
    previewInstance?: PokemonInstance
  ): void {
    const color = valid ? 0x2ebf6b : 0xe04242;
    this.hoverHighlight
      .setPosition(gx * TILE_SIZE + TILE_SIZE / 2, gy * TILE_SIZE + TILE_SIZE / 2)
      .setFillStyle(color, 0.28)
      .setStrokeStyle(2, color, 0.95)
      .setVisible(true);
    if (previewInstance && valid && !this.battleStarted) {
      const prev = this.dragPreviewState;
      if (!prev || prev.gx !== gx || prev.gy !== gy || prev.instance.uniqueId !== previewInstance.uniqueId || prev.movingUnit) {
        this.dragPreviewState = { instance: previewInstance, gx, gy };
        this.renderTacticalPrepOverlay();
      }
    } else if (previewInstance && this.dragPreviewState) {
      this.dragPreviewState = null;
      this.renderTacticalPrepOverlay();
    }
  }

  public hideTileHighlight(): void {
    this.hoverHighlight.setVisible(false);
    if (this.dragPreviewState) {
      this.dragPreviewState = null;
      this.renderTacticalPrepOverlay();
    }
  }

  public getShowAllPrepFocus(): boolean {
    return this.showAllPrepFocus;
  }

  public toggleShowAllPrepFocus(): boolean {
    this.showAllPrepFocus = !this.showAllPrepFocus;
    this.renderTacticalPrepOverlay();
    return this.showAllPrepFocus;
  }

  private drawFocusArrowAlongPath(
    gfx: Phaser.GameObjects.Graphics,
    path: GridPoint[],
    color: number,
    alpha: number,
    lineWidth = 2.5
  ): void {
    if (path.length < 2) return;

    // Simplify collinear grid steps into clean waypoints
    const waypoints: GridPoint[] = [path[0]];
    for (let i = 1; i < path.length - 1; i++) {
      const prev = waypoints[waypoints.length - 1];
      const cur = path[i];
      const next = path[i + 1];
      const dx1 = Math.sign(cur.x - prev.x);
      const dy1 = Math.sign(cur.y - prev.y);
      const dx2 = Math.sign(next.x - cur.x);
      const dy2 = Math.sign(next.y - cur.y);
      if (dx1 !== dx2 || dy1 !== dy2) {
        waypoints.push(cur);
      }
    }
    waypoints.push(path[path.length - 1]);
    if (waypoints.length < 2) return;

    const pts = waypoints.map((p) => ({
      x: p.x * TILE_SIZE + TILE_SIZE / 2,
      y: p.y * TILE_SIZE + TILE_SIZE / 2,
    }));

    const first = pts[0];
    const second = pts[1];
    const fdx = second.x - first.x;
    const fdy = second.y - first.y;
    const flen = Math.hypot(fdx, fdy);
    if (flen < 1) return;

    const last = pts[pts.length - 1];
    const prevLast = pts[pts.length - 2];
    const ldx = last.x - prevLast.x;
    const ldy = last.y - prevLast.y;
    const llen = Math.hypot(ldx, ldy);
    if (llen < 1) return;

    if (pts.length === 2 && flen < 12) return;

    const trimStart = Math.min(10, flen * 0.4);
    const trimEnd = Math.min(11, llen * 0.45);
    const sx = first.x + (fdx / flen) * trimStart;
    const sy = first.y + (fdy / flen) * trimStart;
    const ux = ldx / llen;
    const uy = ldy / llen;
    const ex = last.x - ux * trimEnd;
    const ey = last.y - uy * trimEnd;

    gfx.lineStyle(lineWidth, color, alpha);
    gfx.beginPath();
    gfx.moveTo(sx, sy);
    for (let i = 1; i < pts.length - 1; i++) {
      gfx.lineTo(pts[i].x, pts[i].y);
    }
    gfx.lineTo(ex, ey);
    gfx.strokePath();

    const headLen = 7 + lineWidth * 0.6;
    const wing = 4.2 + lineWidth * 0.35;
    const px = -uy;
    const py = ux;
    const bx = ex - ux * headLen;
    const by = ey - uy * headLen;
    gfx.fillStyle(color, alpha);
    gfx.fillTriangle(
      ex,
      ey,
      bx + px * wing,
      by + py * wing,
      bx - px * wing,
      by - py * wing
    );
  }

  private drawFocusArrow(
    gfx: Phaser.GameObjects.Graphics,
    gx1: number,
    gy1: number,
    gx2: number,
    gy2: number,
    color: number,
    alpha: number,
    lineWidth = 2.5
  ): void {
    this.drawFocusArrowAlongPath(
      gfx,
      [
        { x: gx1, y: gy1 },
        { x: gx2, y: gy2 },
      ],
      color,
      alpha,
      lineWidth
    );
  }

  private createSyntheticUnitView(instance: PokemonInstance, gx: number, gy: number): BattleUnitView {
    const stats = instance.getCalculatedStats(gameDb);
    const sp = instance.getSpecies(gameDb);
    const emptyMods = computeHeldItemModifiers([], 0);
    return {
      uniqueId: instance.uniqueId,
      ability: instance.getAbility(gameDb),
      isAlly: true,
      isBoss: instance.isBoss,
      maxHp: stats.hp,
      currentHp: stats.hp,
      estaDerrotado: false,
      statStages: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0, acc: 0 },
      x: gx * TILE_SIZE + TILE_SIZE / 2,
      y: gy * TILE_SIZE + TILE_SIZE / 2,
      gridX: gx,
      gridY: gy,
      types: sp.types,
      statusCondition: "NONE",
      getStat: (key) => stats[key] ?? 10,
      getHeldModifiers: () => emptyMods,
    };
  }

  private renderTacticalPrepOverlay(): void {
    if (!this.tacticalRangeGfx || !this.tacticalArrowGfx) return;
    this.tacticalRangeGfx.clear();
    this.tacticalArrowGfx.clear();
    if (this.battleStarted) return;

    const enemies = this.enemies.filter((e) => !e.estaDerrotado);
    if (enemies.length === 0) return;

    type VirtualAlly = {
      uniqueId: string;
      gx: number;
      gy: number;
      instance: PokemonInstance;
      view: BattleUnitView;
    };

    const virtualAllies: VirtualAlly[] = [];
    for (const a of this.allies) {
      if (a.estaDerrotado) continue;
      if (this.dragPreviewState?.movingUnit === a) {
        const { gx, gy, instance } = this.dragPreviewState;
        virtualAllies.push({
          uniqueId: a.uniqueId,
          gx,
          gy,
          instance,
          view: {
            uniqueId: a.uniqueId,
            ability: a.ability,
            isAlly: true,
            isBoss: a.isBoss,
            maxHp: a.maxHp,
            currentHp: a.currentHp,
            estaDerrotado: false,
            statStages: { ...a.statStages },
            x: gx * TILE_SIZE + TILE_SIZE / 2,
            y: gy * TILE_SIZE + TILE_SIZE / 2,
            gridX: gx,
            gridY: gy,
            types: a.types,
            statusCondition: a.statusCondition,
            getStat: (k) => a.getStat(k),
            getHeldModifiers: () => a.getHeldModifiers(0),
          },
        });
      } else {
        virtualAllies.push({
          uniqueId: a.uniqueId,
          gx: a.gridX,
          gy: a.gridY,
          instance: a.instanceData,
          view: a,
        });
      }
    }

    if (this.dragPreviewState && !this.dragPreviewState.movingUnit) {
      const { gx, gy, instance } = this.dragPreviewState;
      virtualAllies.push({
        uniqueId: instance.uniqueId,
        gx,
        gy,
        instance,
        view: this.createSyntheticUnitView(instance, gx, gy),
      });
    }

    const allPrepViews: BattleUnitView[] = [...virtualAllies.map((v) => v.view), ...enemies];
    const enemyCandidates = enemies.map((e) => ({
      ref: e,
      gx: e.gridX,
      gy: e.gridY,
      view: e as BattleUnitView,
    }));
    const allyCandidates = virtualAllies.map((a) => ({
      ref: a,
      gx: a.gx,
      gy: a.gy,
      view: a.view,
    }));

    const predictFocus = <T>(
      attackerView: BattleUnitView,
      attackerMove: ReturnType<typeof gameDb.getMove>,
      gx: number,
      gy: number,
      candidates: Array<{ ref: T; gx: number; gy: number; view: BattleUnitView }>
    ): { target: T; path: GridPoint[]; inDirectRange: boolean } | null => {
      const spec = gameDb.getMoveGridRange(attackerMove);
      let bestDirect: { ref: T; gx: number; gy: number } | null = null;
      let bestDirectD2 = Number.POSITIVE_INFINITY;
      for (const c of candidates) {
        if (!gameDb.isTargetInMoveRange(gx, gy, c.gx, c.gy, attackerMove)) continue;
        const sim = resolveMoveHitbox({
          attacker: attackerView,
          attackerPos: { x: gx, y: gy },
          primaryTarget: c.view,
          move: attackerMove,
          spec,
          allUnits: allPrepViews,
          isWalkable: (x, y) => this.isWalkable(x, y),
          isProjectilePassable: (x, y) => this.isProjectilePassable(x, y),
          gridWidth: this.gridWidth,
          gridHeight: this.gridHeight,
        });
        const hitsTarget =
          attackerMove.pmdo_hitbox.action_type === "ThrowAction" ||
          sim.impactTiles.some((t) => t.x === c.gx && t.y === c.gy);
        if (!hitsTarget) continue;
        const d2 = (c.gx - gx) ** 2 + (c.gy - gy) ** 2;
        if (d2 < bestDirectD2) {
          bestDirectD2 = d2;
          bestDirect = c;
        }
      }
      if (bestDirect) {
        return {
          target: bestDirect.ref,
          path: [
            { x: gx, y: gy },
            { x: bestDirect.gx, y: bestDirect.gy },
          ],
          inDirectRange: true,
        };
      }

      const sortedByBound = candidates
        .map((c) => ({
          c,
          manhattan: Math.abs(c.gx - gx) + Math.abs(c.gy - gy),
          d2: (c.gx - gx) ** 2 + (c.gy - gy) ** 2,
        }))
        .sort((a, b) => a.manhattan - b.manhattan || a.d2 - b.d2);

      let bestWalk: { ref: T; path: GridPoint[]; d2: number } | null = null;
      for (const item of sortedByBound) {
        if (bestWalk && item.manhattan + 1 > bestWalk.path.length) {
          break;
        }
        const path = this.astar.findPath({ x: gx, y: gy }, { x: item.c.gx, y: item.c.gy });
        if (path.length <= 0) continue;
        if (
          !bestWalk ||
          path.length < bestWalk.path.length ||
          (path.length === bestWalk.path.length && item.d2 < bestWalk.d2)
        ) {
          bestWalk = { ref: item.c.ref, path, d2: item.d2 };
        }
      }
      return bestWalk ? { target: bestWalk.ref, path: bestWalk.path, inDirectRange: false } : null;
    };

    const focusSource: VirtualAlly | null = this.dragPreviewState
      ? virtualAllies.find((a) => a.uniqueId === this.dragPreviewState!.instance.uniqueId) ?? null
      : this.hoveredPrepUnit
        ? virtualAllies.find((a) => a.uniqueId === this.hoveredPrepUnit!.uniqueId) ?? null
        : this.pinnedPrepUnitId
          ? virtualAllies.find((a) => a.uniqueId === this.pinnedPrepUnitId) ?? null
          : null;

    if (focusSource) {
      const { gx: fx, gy: fy, instance, view: focusView } = focusSource;
      const move = instance.getBasicMove(gameDb);
      const isRangedShot =
        move.pmdo_hitbox.action_type === "ProjectileAction" ||
        move.pmdo_hitbox.action_type === "ThrowAction" ||
        move.pmdo_hitbox.action_type === "WaveMotionAction" ||
        move.pmdo_hitbox.action_type === "LinearAction";

      // 1. Shade reachable basic-attack range tiles cleanly on ground with dual-contrast border
      for (let y = 0; y < this.gridHeight; y++) {
        for (let x = 0; x < this.gridWidth; x++) {
          if (x === fx && y === fy) continue;
          if (isRangedShot ? !this.isProjectilePassable(x, y) : !this.isWalkable(x, y)) continue;
          if (gameDb.isTargetInMoveRange(fx, fy, x, y, move)) {
            const rx = x * TILE_SIZE + 2.5;
            const ry = y * TILE_SIZE + 2.5;
            const rw = TILE_SIZE - 5;
            const rh = TILE_SIZE - 5;
            this.tacticalRangeGfx.fillStyle(0x0ea5e9, 0.24);
            this.tacticalRangeGfx.fillRect(rx, ry, rw, rh);
            this.tacticalRangeGfx.lineStyle(2.6, 0x06101f, 0.78);
            this.tacticalRangeGfx.strokeRect(rx, ry, rw, rh);
            this.tacticalRangeGfx.lineStyle(1.4, 0xe0f2fe, 0.94);
            this.tacticalRangeGfx.strokeRect(rx, ry, rw, rh);
          }
        }
      }

      // 2. Green arrow to ally's predicted focus (routing around walls/obstacles) + AoE/FF preview
      const predEnemy = predictFocus(focusView, move, fx, fy, enemyCandidates);
      if (predEnemy) {
        this.drawFocusArrowAlongPath(
          this.tacticalArrowGfx,
          predEnemy.path,
          0x22c55e,
          0.95,
          2.8
        );

        const simHit = resolveMoveHitbox({
          attacker: focusView,
          attackerPos: { x: fx, y: fy },
          primaryTarget: predEnemy.target,
          move,
          spec: gameDb.getMoveGridRange(move),
          allUnits: allPrepViews,
          isWalkable: (x, y) => this.isWalkable(x, y),
          isProjectilePassable: (x, y) => this.isProjectilePassable(x, y),
          gridWidth: this.gridWidth,
          gridHeight: this.gridHeight,
        });

        const hasFF = moveHasFriendlyFire(move);
        const otherAllyTiles = new Set(
          virtualAllies.filter((a) => a.uniqueId !== focusSource.uniqueId).map((a) => `${a.gx},${a.gy}`)
        );

        for (const t of simHit.impactTiles) {
          if (!predEnemy.inDirectRange && simHit.impactTiles.length <= 1) break;
          const hitsAlly = hasFF && otherAllyTiles.has(`${t.x},${t.y}`);
          if (hitsAlly) {
            this.tacticalRangeGfx.fillStyle(0xef4444, 0.42);
            this.tacticalRangeGfx.lineStyle(2, 0xfacc15, 0.95);
          } else {
            this.tacticalRangeGfx.fillStyle(0x22d3ee, 0.3);
            this.tacticalRangeGfx.lineStyle(1.5, 0x67e8f9, 0.75);
          }
          this.tacticalRangeGfx.fillRect(t.x * TILE_SIZE + 2, t.y * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          this.tacticalRangeGfx.strokeRect(t.x * TILE_SIZE + 2, t.y * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        }
      }

      // 3. Red/orange threat arrows from enemies that will focus this ally
      for (const e of enemies) {
        const eMove = e.getActiveBasicMove();
        const ePred = predictFocus(e, eMove, e.gridX, e.gridY, allyCandidates);
        if (ePred && ePred.target.uniqueId === focusSource.uniqueId) {
          const isHidden = !this.isEnemyInspectable(e);
          this.drawFocusArrowAlongPath(
            this.tacticalArrowGfx,
            ePred.path,
            isHidden ? 0xf97316 : 0xef4444,
            0.85,
            2.4
          );
        }
      }
      return;
    }

    // Optional "Show All Focus" overview toggle
    if (this.showAllPrepFocus && virtualAllies.length > 0) {
      for (const a of virtualAllies) {
        const aMove = a.instance.getBasicMove(gameDb);
        const pred = predictFocus(a.view, aMove, a.gx, a.gy, enemyCandidates);
        if (pred) {
          this.drawFocusArrowAlongPath(this.tacticalArrowGfx, pred.path, 0x22c55e, 0.78, 2.2);
        }
      }
      for (const e of enemies) {
        const eMove = e.getActiveBasicMove();
        const pred = predictFocus(e, eMove, e.gridX, e.gridY, allyCandidates);
        if (pred) {
          const isHidden = !this.isEnemyInspectable(e);
          this.drawFocusArrowAlongPath(
            this.tacticalArrowGfx,
            pred.path,
            isHidden ? 0xf97316 : 0xef4444,
            0.62,
            1.8
          );
        }
      }
    }
  }

  public isInBattleTower(): boolean {
    return this.towerMode;
  }

  public async loadBattleTower(startFloor: number): Promise<void> {
    this.devTestMode = false;
    this.devTestStageId = null;
    const found = findMapStage(BATTLE_TOWER_MAP_ID, 1);
    if (!found) return;
    this.towerMode = true;
    this.towerStartFloor = Math.max(1, Math.min(TOWER_MAX_FLOORS, Math.floor(startFloor)));
    this.towerCurrentFloor = this.towerStartFloor;
    this.towerFloorsCleared = 0;
    this.towerHighestCleared = 0;

    this.currentMap = found.map;
    this.currentDiff = found.diff;
    this.battleStarted = false;
    this.battleFinished = false;
    this.battleTime = 0;
    this.tickAccumulator = 0;
    this.faintCount = 0;

    for (const u of this.allUnits) u.destroy();
    this.allies = [];
    this.enemies = [];
    this.allUnits = [];
    this.resetBattleHooks();

    this.gridWidth = found.diff.gridWidth || GRID_WIDTH;
    this.gridHeight = found.diff.gridHeight || GRID_HEIGHT;
    this.astar = new GridAStar(this.gridWidth, this.gridHeight);
    this.scale.setGameSize(this.gridWidth * TILE_SIZE, this.gridHeight * TILE_SIZE);
    this.weatherOverlay?.setSize(this.gridWidth * TILE_SIZE, this.gridHeight * TILE_SIZE);
    this.cameras.main.setBounds(0, 0, this.gridWidth * TILE_SIZE, this.gridHeight * TILE_SIZE);
    this.cameras.main.centerOn((this.gridWidth * TILE_SIZE) / 2, (this.gridHeight * TILE_SIZE) / 2);

    this.walls.clear();
    this.obstacles.clear();
    this.astar.clearAll();
    for (const w of found.diff.walls) {
      this.walls.add(`${w.x},${w.y}`);
      this.astar.setPointSolid(w.x, w.y, true);
    }
    for (const o of found.diff.obstacles ?? []) {
      this.obstacles.add(`${o.x},${o.y}`);
      this.astar.setPointSolid(o.x, o.y, true);
    }

    await this.renderFireRedMap(found.diff);
    this.callbacks.onTimerUpdated?.(0);
    this.callbacks.onStageReady?.(found.map, found.diff, this.getMaxAlliesAllowed());
    this.callbacks.onBattleTowerWaveChanged?.(
      this.towerCurrentFloor,
      isTowerBossFloor(this.towerCurrentFloor)
    );
    this.callbacks.onAllyCountChanged?.(this.allies.length, this.getMaxAlliesAllowed());
    this.hoveredPrepUnit = null;
    this.dragPreviewState = null;
    this.renderTacticalPrepOverlay();
    void this.assets.preloadCommonBattleVfx(this, gameDb);
  }

  public async loadStage(mapId: string, difficulty: number): Promise<void> {
    this.devTestMode = false;
    this.devTestStageId = null;
    this.towerMode = false;
    const found = findMapStage(mapId, difficulty);
    if (!found) return;
    this.currentMap = found.map;
    this.currentDiff = found.diff;

    playerData.currentMapId = found.map.id;
    playerData.currentDifficulty = found.diff.difficulty;
    playerData.save();

    this.battleStarted = false;
    this.battleFinished = false;
    this.battleTime = 0;
    this.tickAccumulator = 0;
    this.faintCount = 0;

    for (const u of this.allUnits) u.destroy();
    this.allies = [];
    this.enemies = [];
    this.allUnits = [];
    this.resetBattleHooks();

    this.gridWidth = found.diff.gridWidth || GRID_WIDTH;
    this.gridHeight = found.diff.gridHeight || GRID_HEIGHT;
    this.astar = new GridAStar(this.gridWidth, this.gridHeight);
    this.scale.setGameSize(this.gridWidth * TILE_SIZE, this.gridHeight * TILE_SIZE);
    this.weatherOverlay?.setSize(this.gridWidth * TILE_SIZE, this.gridHeight * TILE_SIZE);
    this.cameras.main.setBounds(0, 0, this.gridWidth * TILE_SIZE, this.gridHeight * TILE_SIZE);
    this.cameras.main.centerOn((this.gridWidth * TILE_SIZE) / 2, (this.gridHeight * TILE_SIZE) / 2);

    this.walls.clear();
    this.obstacles.clear();
    this.astar.clearAll();
    for (const w of found.diff.walls) {
      this.walls.add(`${w.x},${w.y}`);
      this.astar.setPointSolid(w.x, w.y, true);
    }
    for (const o of found.diff.obstacles ?? []) {
      this.obstacles.add(`${o.x},${o.y}`);
      this.astar.setPointSolid(o.x, o.y, true);
    }

    await this.renderFireRedMap(found.diff);

    // Spawn preset enemies from the baked Godot .tscn (always non-shiny in prep; Shiny rolls on startBattle)
    for (const preset of found.diff.presetEnemies) {
      const inst = PokemonInstance.create(gameDb, preset.dexId, preset.level, {
        isAlly: false,
        gen: found.map.gen,
        isShiny: false,
        isBoss: preset.isBoss,
        moveSlug: preset.moveSlug,
      });
      const unit = new ArenaUnit(
        this,
        gameDb,
        inst,
        preset.x,
        preset.y,
        false,
        preset.isBoss
      );
      unit.setBattleHooks(this.battleHooks);
      unit.isFixed = Boolean(preset.isFixed);
      const hasRandomEncounters = found.diff.encounters.some(
        (e) => e.kind === "random" && !e.isBoss
      );
      const shouldHide =
        !isNoCaptureBattle(found.map) &&
        !preset.isBoss &&
        !preset.isFixed &&
        hasRandomEncounters;
      unit.setRevealed(!shouldHide);
      if (this.hudOverlayEl) {
        unit.attachHud(this.hudOverlayEl, this.gridWidth * TILE_SIZE, this.gridHeight * TILE_SIZE);
      }
      this.enemies.push(unit);
      this.allUnits.push(unit);
      void unit.loadVisuals(this.assets);
    }

    this.callbacks.onTimerUpdated?.(0);
    this.callbacks.onStageReady?.(found.map, found.diff, this.getMaxAlliesAllowed());
    this.callbacks.onAllyCountChanged?.(this.allies.length, this.getMaxAlliesAllowed());
    this.hoveredPrepUnit = null;
    this.dragPreviewState = null;
    this.renderTacticalPrepOverlay();
    void this.assets.preloadCommonBattleVfx(this, gameDb);
  }

  public async loadDevTestStage(stage: DevTestStageDef): Promise<void> {
    this.devTestMode = true;
    this.devTestStageId = stage.id;
    this.towerMode = false;
    this.battleStarted = false;
    this.battleFinished = false;
    this.battleTime = 0;
    this.tickAccumulator = 0;
    this.faintCount = 0;

    for (const u of this.allUnits) u.destroy();
    this.allies = [];
    this.enemies = [];
    this.allUnits = [];
    this.resetBattleHooks();

    this.gridWidth = GRID_WIDTH;
    this.gridHeight = GRID_HEIGHT;
    this.astar = new GridAStar(this.gridWidth, this.gridHeight);
    this.scale.setGameSize(this.gridWidth * TILE_SIZE, this.gridHeight * TILE_SIZE);
    this.weatherOverlay?.setSize(this.gridWidth * TILE_SIZE, this.gridHeight * TILE_SIZE);
    this.cameras.main.setBounds(0, 0, this.gridWidth * TILE_SIZE, this.gridHeight * TILE_SIZE);
    this.cameras.main.centerOn((this.gridWidth * TILE_SIZE) / 2, (this.gridHeight * TILE_SIZE) / 2);

    this.walls.clear();
    this.obstacles.clear();
    this.astar.clearAll();

    const syntheticDiff: StageDifficulty = {
      difficulty: 1,
      label: "DEV",
      sceneKey: stage.id,
      gridWidth: this.gridWidth,
      gridHeight: this.gridHeight,
      image: "__BATTLE_TOWER__",
      walls: [],
      presetEnemies: [],
      encounters: [],
    };
    const syntheticMap: MapStageDef = {
      id: stage.id,
      name: `[DEV] ${stage.title}`,
      subtitle: stage.subtitle,
      gen: 5,
      isGym: true,
      hiddenInMapSelector: true,
      difficulties: [syntheticDiff],
    };
    this.currentMap = syntheticMap;
    this.currentDiff = syntheticDiff;
    await this.renderFireRedMap(syntheticDiff);

    const loads: Promise<void>[] = [];
    const spawnList = (specs: DevTestStageDef["allies"], isAlly: boolean) => {
      for (const spec of specs) {
        const inst = PokemonInstance.create(gameDb, spec.dexId, spec.level, {
          isAlly,
          gen: 1,
          isShiny: false,
          isBoss: Boolean(spec.isBoss),
          ability: spec.ability,
          moveSlug: spec.moveSlug,
        });
        const unit = new ArenaUnit(
          this,
          gameDb,
          inst,
          spec.x,
          spec.y,
          isAlly,
          Boolean(spec.isBoss)
        );
        unit.setBattleHooks(this.battleHooks);
        if (spec.heldItems && spec.heldItems.length > 0) {
          unit.setHeldItems(
            spec.heldItems.map((h) => createHeldItemInstance(h.templateId, h.level))
          );
        }
        unit.setRevealed(true);
        if (this.hudOverlayEl) {
          unit.attachHud(this.hudOverlayEl, this.gridWidth * TILE_SIZE, this.gridHeight * TILE_SIZE);
        }
        if (isAlly) this.allies.push(unit);
        else this.enemies.push(unit);
        this.allUnits.push(unit);
        loads.push(unit.loadVisuals(this.assets));
      }
    };

    spawnList(stage.allies, true);
    spawnList(stage.enemies, false);
    await Promise.all(loads);

    this.callbacks.onTimerUpdated?.(0);
    this.callbacks.onStageReady?.(syntheticMap, syntheticDiff, stage.allies.length);
    this.callbacks.onAllyCountChanged?.(this.allies.length, stage.allies.length);
    this.hoveredPrepUnit = null;
    this.dragPreviewState = null;
    this.renderTacticalPrepOverlay();
  }

  private async renderFireRedMap(diff: StageDifficulty): Promise<void> {
    this.mapLayer.removeAll(true);
    if (diff.image === "__BATTLE_TOWER__") {
      const g = this.add.graphics();
      const totalW = this.gridWidth * TILE_SIZE;
      const totalH = this.gridHeight * TILE_SIZE;
      for (let y = 0; y < this.gridHeight; y++) {
        for (let x = 0; x < this.gridWidth; x++) {
          const isEven = (x + y) % 2 === 0;
          g.fillStyle(isEven ? 0x192136 : 0x1e2842, 1);
          g.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
        }
      }
      g.lineStyle(2, 0xd4af37, 0.45);
      g.strokeRect(4, 4, totalW - 8, totalH - 8);
      g.lineStyle(1.5, 0x60a5fa, 0.28);
      g.strokeCircle(totalW / 2, totalH / 2, TILE_SIZE * 2.2);
      g.lineBetween(totalW / 2, 10, totalW / 2, totalH - 10);
      this.mapLayer.add(g);
      return;
    }
    const texKey = `map:${diff.sceneKey}`;
    const imgUrl = diff.image.startsWith("data:") ? diff.image : `./assets/${diff.image}`;

    if (this.textures.exists(texKey)) {
      this.textures.remove(texKey);
    }

    await new Promise<void>((resolve) => {
      this.load.image(texKey, imgUrl);
      this.load.once(Phaser.Loader.Events.COMPLETE, () => resolve());
      this.load.once(Phaser.Loader.Events.FILE_LOAD_ERROR, () => resolve());
      this.load.start();
    });

    if (this.textures.exists(texKey)) {
      const bg = this.add
        .image(0, 0, texKey)
        .setOrigin(0, 0)
        .setDisplaySize(this.gridWidth * TILE_SIZE, this.gridHeight * TILE_SIZE);
      this.mapLayer.add(bg);
    }
  }

  public isWalkable(x: number, y: number): boolean {
    if (!this.astar.isInBounds(x, y)) return false;
    const key = `${x},${y}`;
    return !this.walls.has(key) && !this.obstacles.has(key);
  }

  public isProjectilePassable(x: number, y: number): boolean {
    if (!this.astar.isInBounds(x, y)) return false;
    return !this.walls.has(`${x},${y}`);
  }

  public getUnitAt(x: number, y: number, ignore?: ArenaUnit): ArenaUnit | null {
    for (const u of this.allUnits) {
      if (u === ignore || u.estaDerrotado) continue;
      if (u.gridX === x && u.gridY === y) return u;
    }
    return null;
  }

  public isTileValidForAlly(gx: number, gy: number, ignore?: ArenaUnit): boolean {
    if (this.battleStarted) return false;
    if (!this.isWalkable(gx, gy)) return false;
    if (this.getUnitAt(gx, gy, ignore) !== null) return false;
    return true;
  }

  public getMaxAlliesAllowed(): number {
    if (this.towerMode) return TOWER_MAX_ALLIES;
    let weighted = 0;
    for (const e of this.enemies) {
      weighted += e.isBoss ? 3 : 1;
    }
    return Math.max(1, Math.min(6, weighted));
  }

  public syncAllyHeldItems(): void {
    for (const a of this.allies) {
      const resolved = a.instanceData.heldItemIds
        .map((uid) => playerData.getHeldItemByUid(uid))
        .filter((h): h is NonNullable<typeof h> => Boolean(h));
      a.setHeldItems(resolved);
    }
  }

  public getUnitHeldItems(uniqueId: string): HeldItemInstance[] {
    const unit = this.allUnits.find((u) => u.uniqueId === uniqueId);
    return unit ? unit.getHeldItems() : [];
  }

  public getLiveUnitSnapshot(uniqueId: string): LiveUnitCombatSnapshot | null {
    const unit = this.allUnits.find((u) => u.uniqueId === uniqueId);
    if (!unit) return null;
    const heldMods = unit.getHeldModifiers(this.battleTime);
    return {
      isBattleActive: this.battleStarted,
      battleTimeSec: this.battleTime,
      currentHp: unit.currentHp,
      maxHp: unit.maxHp,
      currentEnergy: unit.currentEnergy,
      maxEnergy: unit.maxEnergy,
      statusCondition: unit.statusCondition,
      estaDerrotado: unit.estaDerrotado,
      effectiveStats: {
        hp: unit.maxHp,
        atk: unit.getStat("atk"),
        def: unit.getStat("def"),
        spa: unit.getStat("spa"),
        spd: unit.getStat("spd"),
        spe: unit.getStat("spe"),
      },
      statStages: { ...unit.statStages },
      heldStatMults: { ...heldMods.statMults },
      hasScalingHeld: heldMods.hasScaling,
      metrics: {
        damageDealt: Math.round(unit.statsDanoCausado),
        damageHealed: Math.round(unit.statsDanoCurado),
        damageMitigated: Math.round(unit.statsDanoMitigado),
      },
    };
  }

  public getAllyCount(): number {
    return this.allies.length;
  }

  public isInstanceInArena(uniqueId: string): boolean {
    return this.allies.some((a) => a.instanceData.uniqueId === uniqueId);
  }

  public placeAlly(instance: PokemonInstance, gx: number, gy: number): boolean {
    if (this.battleStarted) return false;
    if (this.isInstanceInArena(instance.uniqueId)) return false;
    if (this.allies.length >= this.getMaxAlliesAllowed()) return false;
    if (!this.isTileValidForAlly(gx, gy)) return false;

    const unit = new ArenaUnit(this, gameDb, instance, gx, gy, true, false);
    unit.setBattleHooks(this.battleHooks);
    unit.setHeldItems(
      instance.heldItemIds
        .map((uid) => playerData.getHeldItemByUid(uid))
        .filter((h): h is NonNullable<typeof h> => Boolean(h))
    );
    this.allies.push(unit);
    this.allUnits.push(unit);
    if (this.hudOverlayEl) {
      unit.attachHud(this.hudOverlayEl, this.gridWidth * TILE_SIZE, this.gridHeight * TILE_SIZE);
    }
    playerData.registerSeen(instance.dexId, instance.isShiny);
    void unit.loadVisuals(this.assets);
    this.callbacks.onAllyCountChanged?.(this.allies.length, this.getMaxAlliesAllowed());
    this.renderTacticalPrepOverlay();
    return true;
  }

  public removeAlly(uniqueId: string): void {
    if (this.battleStarted) return;
    const idx = this.allies.findIndex((a) => a.instanceData.uniqueId === uniqueId);
    if (idx === -1) return;
    const [unit] = this.allies.splice(idx, 1);
    this.allUnits = this.allUnits.filter((u) => u !== unit);
    if (this.hoveredPrepUnit === unit) this.hoveredPrepUnit = null;
    unit.destroy();
    this.callbacks.onAllyCountChanged?.(this.allies.length, this.getMaxAlliesAllowed());
    this.renderTacticalPrepOverlay();
  }

  public evacuateAllies(): void {
    for (const a of this.allies) {
      this.allUnits = this.allUnits.filter((u) => u !== a);
      a.destroy();
    }
    this.allies = [];
    this.hoveredPrepUnit = null;
    this.dragPreviewState = null;
    this.callbacks.onAllyCountChanged?.(0, this.getMaxAlliesAllowed());
    this.renderTacticalPrepOverlay();
  }

  public getRetrySquad(): RetrySquadEntry[] {
    return this.allies.map((a) => ({
      instanceId: a.instanceData.uniqueId,
      x: a.gridX,
      y: a.gridY,
    }));
  }

  public isBattleActive(): boolean {
    return this.battleStarted && !this.battleFinished;
  }

  public setSpeedMultiplier(mult: number): void {
    this.speedMult = mult;
  }

  private async revealOrUpgradeEnemyOnBattleStart(enemy: ArenaUnit): Promise<ArenaUnit> {
    if (!playerData.isInTutorial && !enemy.instanceData.isShiny && Math.random() < SHINY_CHANCE) {
      const newInst = PokemonInstance.create(
        gameDb,
        enemy.instanceData.dexId,
        enemy.instanceData.currentLevel,
        {
          isAlly: false,
          gen: this.currentMap.gen,
          isShiny: true,
          isBoss: enemy.isBoss,
          moveSlug: enemy.instanceData.basicMoveSlug,
        }
      );
      const gx = enemy.gridX;
      const gy = enemy.gridY;
      const prevHeld = enemy.getHeldItems();
      const idx = this.enemies.indexOf(enemy);
      const allIdx = this.allUnits.indexOf(enemy);
      enemy.destroy();

      const fresh = new ArenaUnit(this, gameDb, newInst, gx, gy, false, enemy.isBoss);
      fresh.setBattleHooks(this.battleHooks);
      if (prevHeld.length > 0) {
        fresh.setHeldItems(prevHeld);
      }
      fresh.isFixed = enemy.isFixed;
      fresh.setRevealed(true);
      if (this.hudOverlayEl) {
        fresh.attachHud(
          this.hudOverlayEl,
          this.gridWidth * TILE_SIZE,
          this.gridHeight * TILE_SIZE
        );
      }
      if (idx >= 0) this.enemies[idx] = fresh;
      if (allIdx >= 0) this.allUnits[allIdx] = fresh;
      playerData.registerSeen(newInst.dexId, true);
      await fresh.loadVisuals(this.assets);
      return fresh;
    }

    enemy.setRevealed(true);
    playerData.registerSeen(enemy.instanceData.dexId, enemy.instanceData.isShiny);
    return enemy;
  }

  private async preloadAllUnitBattleAssets(): Promise<void> {
    const moves: PmdoMove[] = [];
    for (const u of this.allUnits) {
      moves.push(u.instanceData.getBasicMove(gameDb));
      moves.push(gameDb.getMove(getSpeciesUltimate(u.instanceData.dexId, gameDb).moveSlug));
    }
    await this.assets.preloadBattleAssets(this, gameDb, moves, true);
  }

  public async startBattle(): Promise<void> {
    if (this.battleStarted || this.isStartingBattle || this.allies.length === 0) return;
    this.isStartingBattle = true;
    this.battleFinished = false;
    this.battleTime = 0;
    this.tickAccumulator = 0;
    this.rng = new SeededRng();
    this.hoveredPrepUnit = null;
    this.dragPreviewState = null;
    this.tacticalRangeGfx?.clear();
    this.tacticalArrowGfx?.clear();

    try {
      this.resetBattleHooks();
      if (!this.devTestMode) {
        this.syncAllyHeldItems();
      }

      if (this.devTestMode) {
        // Keep exact preset allies & enemies without rolling wild encounters
      } else if (this.towerMode) {
        await this.spawnBattleTowerWave(this.towerCurrentFloor);
      } else {
        // Roll wild encounters matching arena.gd
        const fixedEncs = this.currentDiff.encounters.filter((e) => e.kind === "fixed" && !e.isBoss);
        const bossEncs = this.currentDiff.encounters.filter((e) => e.isBoss);
        const randomEncs = this.currentDiff.encounters.filter((e) => e.kind === "random" && !e.isBoss);
        const totalChance = randomEncs.reduce((acc, e) => acc + e.chance, 0);

        let bossIdx = 0;
        let fixedIdx = 0;

        if (!isNoCaptureBattle(this.currentMap) && this.currentDiff.encounters.length > 0) {
          for (const enemy of [...this.enemies]) {
            if (enemy.isFixed) {
              await this.revealOrUpgradeEnemyOnBattleStart(enemy);
              continue;
            }
            let chosen = null;
            if (enemy.isBoss) {
              if (bossIdx < bossEncs.length) {
                chosen = bossEncs[bossIdx++];
              }
            } else if (fixedIdx < fixedEncs.length) {
              chosen = fixedEncs[fixedIdx++];
            } else if (randomEncs.length > 0) {
              const roll = Math.random() * totalChance;
              let sum = 0;
              for (const enc of randomEncs) {
                sum += enc.chance;
                if (roll <= sum) {
                  chosen = enc;
                  break;
                }
              }
              if (!chosen) chosen = randomEncs[0];
            }

            if (chosen) {
              const lvl =
                chosen.lvlMin + Math.floor(Math.random() * (chosen.lvlMax - chosen.lvlMin + 1));
              const newInst = PokemonInstance.create(gameDb, chosen.dexId, lvl, {
                isAlly: false,
                gen: this.currentMap.gen,
                isBoss: chosen.isBoss,
                moveSlug: chosen.moveSlug,
              });
              const gx = enemy.gridX;
              const gy = enemy.gridY;
              const idx = this.enemies.indexOf(enemy);
              const allIdx = this.allUnits.indexOf(enemy);
              enemy.destroy();
              const fresh = new ArenaUnit(this, gameDb, newInst, gx, gy, false, chosen.isBoss);
              fresh.setBattleHooks(this.battleHooks);
              fresh.setRevealed(true);
              if (this.hudOverlayEl) {
                fresh.attachHud(
                  this.hudOverlayEl,
                  this.gridWidth * TILE_SIZE,
                  this.gridHeight * TILE_SIZE
                );
              }
              if (idx >= 0) this.enemies[idx] = fresh;
              if (allIdx >= 0) this.allUnits[allIdx] = fresh;
              playerData.registerSeen(newInst.dexId, newInst.isShiny);
              void fresh.loadVisuals(this.assets);
            } else {
              await this.revealOrUpgradeEnemyOnBattleStart(enemy);
            }
          }
        } else {
          for (const enemy of [...this.enemies]) {
            await this.revealOrUpgradeEnemyOnBattleStart(enemy);
          }
        }
      }

      // Preload move VFX, SFX, and common battle VFX in a single parallel batch
      await this.preloadAllUnitBattleAssets();

      // Compute dynamic battle speed ceiling across all living combatants
      this.recomputeBattleSpeedScale(true);
      this.battleHooks.emitBattleStart(this.createContext().hookCtx);

      this.battleStarted = true;
    } finally {
      this.isStartingBattle = false;
    }
  }

  private findFreeTowerEnemyTiles(count: number): GridPoint[] {
    const rightSide: GridPoint[] = [];
    const anyFree: GridPoint[] = [];
    const midX = Math.floor(this.gridWidth / 2);

    for (let x = this.gridWidth - 1; x >= 0; x--) {
      for (let y = 0; y < this.gridHeight; y++) {
        if (!this.isWalkable(x, y)) continue;
        if (this.getUnitAt(x, y) !== null) continue;
        const pt = { x, y };
        if (x >= midX) rightSide.push(pt);
        anyFree.push(pt);
      }
    }

    const chosen: GridPoint[] = [];
    const pickFrom = (source: GridPoint[]) => {
      const pool = [...source];
      while (chosen.length < count && pool.length > 0) {
        const idx = this.rng.rangeInt(0, pool.length - 1);
        const pt = pool.splice(idx, 1)[0];
        if (!chosen.some((c) => c.x === pt.x && c.y === pt.y)) {
          chosen.push(pt);
        }
      }
    };
    pickFrom(rightSide);
    if (chosen.length < count) pickFrom(anyFree);
    return chosen;
  }

  private async spawnBattleTowerWave(floor: number): Promise<void> {
    const pool = gameDb.getBattleTowerPool();
    if (!pool) return;

    for (const oldEnemy of this.enemies) {
      this.allUnits = this.allUnits.filter((u) => u !== oldEnemy);
      oldEnemy.destroy();
    }
    this.enemies = [];

    const aliveCount = this.allies.filter((a) => !a.estaDerrotado).length;
    const specs = buildTowerWaveEnemies(floor, aliveCount, pool, this.rng);
    const tiles = this.findFreeTowerEnemyTiles(specs.length);

    const loads: Promise<void>[] = [];
    specs.forEach((spec, idx) => {
      const pt = tiles[idx];
      if (!pt) return;
      const inst = PokemonInstance.create(gameDb, spec.dexId, spec.level, {
        isAlly: false,
        gen: spec.gen,
        isBoss: spec.isBoss,
      });
      const unit = new ArenaUnit(this, gameDb, inst, pt.x, pt.y, false, spec.isBoss);
      unit.setBattleHooks(this.battleHooks);
      unit.setRevealed(true);
      if (this.hudOverlayEl) {
        unit.attachHud(this.hudOverlayEl, this.gridWidth * TILE_SIZE, this.gridHeight * TILE_SIZE);
      }
      this.enemies.push(unit);
      this.allUnits.push(unit);
      playerData.registerSeen(inst.dexId, inst.isShiny);
      loads.push(unit.loadVisuals(this.assets));
    });

    await Promise.all(loads);
  }

  private recomputeBattleSpeedScale(
    isInitial = false,
    carryOverHpByUid?: Map<string, number>
  ): void {
    const living = this.allUnits.filter((u) => !u.estaDerrotado);
    if (living.length === 0) return;

    if (isInitial) {
      const avgVirtualLevel =
        living.reduce((sum, u) => sum + u.instanceData.getVirtualLevel(), 0) / living.length;
      this.battleRefSpeed = getReferenceSpeedForLevel(avgVirtualLevel);
    }

    for (const u of living) {
      if (isInitial) {
        u.setBattleSpeedScale(
          this.battleRefSpeed,
          carryOverHpByUid?.get(u.instanceData.uniqueId)
        );
      } else {
        u.updateBattleSpeedScale(this.battleRefSpeed);
      }
    }
  }

  private updateOcclusionAlphas(): void {
    for (const front of this.allUnits) {
      if (front.estaDerrotado || !front.isSpriteRevealed()) {
        front.setOcclusionFade(false);
        continue;
      }
      if (front.hudOffsetY < 26) {
        front.setOcclusionFade(false);
        continue;
      }
      let blocksBack = false;
      for (const back of this.allUnits) {
        if (back === front || back.estaDerrotado || !back.isSpriteRevealed()) continue;
        if (back.gridX !== front.gridX) continue;
        const dy = front.gridY - back.gridY;
        if (dy === 1 || (dy === 2 && front.hudOffsetY >= 40)) {
          blocksBack = true;
          break;
        }
      }
      front.setOcclusionFade(blocksBack);
    }
  }

  public update(_time: number, deltaMs: number): void {
    const worldW = this.gridWidth * TILE_SIZE;
    const worldH = this.gridHeight * TILE_SIZE;
    for (const u of this.allUnits) {
      u.syncHudPosition(worldW, worldH);
    }
    this.updateOcclusionAlphas();
    if (!this.battleStarted || this.battleFinished) return;
    const stepMs = 50 / this.speedMult;
    this.tickAccumulator = Math.min(this.tickAccumulator + deltaMs, stepMs * 4);
    let steps = 0;
    while (this.tickAccumulator >= stepMs && steps < 4 && !this.battleFinished) {
      this.tickAccumulator -= stepMs;
      steps += 1;
      this.runBattleTick(0.05);
    }
  }

  private runBattleTick(tickSec: number): void {
    if (this.battleFinished) return;
    const gen = this.battleGeneration;
    this.battleTime += tickSec;
    this.fieldState.tick(tickSec, this.allUnits);
    this.callbacks.onTimerUpdated?.(this.battleTime);

    const ctx = this.createContext();
    for (const u of this.allUnits) {
      if (!u.estaDerrotado) {
        u.statsTempoVivo += tickSec;
        u.tickTimers(tickSec, ctx);
      }
    }

    if (this.checkBattleEnd() || gen !== this.battleGeneration) return;

    const readyUnits = this.allUnits
      .filter((u) => u.isReadyToPlan())
      .sort((a, b) => b.getStat("spe") - a.getStat("spe"));
    if (readyUnits.length === 0) return;

    const tempBlocked: GridPoint[] = [];
    const blockTile = (x: number, y: number) => {
      if (!this.isWalkable(x, y)) return;
      this.astar.setPointSolid(x, y, true);
      tempBlocked.push({ x, y });
    };

    for (const u of this.allUnits) {
      if (!u.estaDerrotado) blockTile(u.gridX, u.gridY);
    }
    for (const key of this.reservedTiles.keys()) {
      const [rx, ry] = key.split(",").map(Number);
      blockTile(rx, ry);
    }

    for (const u of readyUnits) {
      if (u.estaDerrotado || u.isActing || this.battleFinished) continue;

      const uWasWalkable = this.isWalkable(u.gridX, u.gridY);
      if (uWasWalkable) this.astar.setPointSolid(u.gridX, u.gridY, false);

      const plan = u.planAction(ctx);

      if (uWasWalkable && !this.reservedTiles.has(`${u.gridX},${u.gridY}`)) {
        this.astar.setPointSolid(u.gridX, u.gridY, true);
      }

      if (plan.type === "move" && plan.path && plan.path.length > 1) {
        const next = plan.path[1];
        const nextKey = `${next.x},${next.y}`;
        if (
          !this.reservedTiles.has(nextKey) &&
          this.getUnitAt(next.x, next.y) === null &&
          this.isWalkable(next.x, next.y)
        ) {
          this.reservedTiles.set(nextKey, u.uniqueId);
          blockTile(next.x, next.y);
          void this.dispatchUnitAction(u, plan, ctx, gen, nextKey);
        }
      } else if (plan.type === "attack" || plan.type === "ultimate" || plan.type === "transform") {
        void this.dispatchUnitAction(u, plan, ctx, gen);
      }
    }

    for (const pt of tempBlocked) {
      if (this.isWalkable(pt.x, pt.y)) {
        this.astar.setPointSolid(pt.x, pt.y, false);
      }
    }
  }

  private async dispatchUnitAction(
    unit: ArenaUnit,
    plan: ActionPlan,
    ctx: ArenaContext,
    gen: number,
    reservedKey?: string
  ): Promise<void> {
    try {
      await unit.executeAction(plan, ctx);
    } finally {
      if (reservedKey && this.reservedTiles.get(reservedKey) === unit.uniqueId) {
        this.reservedTiles.delete(reservedKey);
      }
      if (gen === this.battleGeneration && !this.battleFinished) {
        this.checkBattleEnd();
      }
    }
  }

  private createContext(): ArenaContext {
    const ctx: ArenaContext = {
      db: gameDb,
      assets: this.assets,
      rng: this.rng,
      speedMult: this.speedMult,
      gridWidth: this.gridWidth,
      gridHeight: this.gridHeight,
      hooks: this.battleHooks,
      hookCtx: undefined as unknown as BattleHookContext,
      getAllUnits: () => this.allUnits,
      getEnemiesOf: (u) => (u.isAlly ? this.enemies : this.allies),
      getAlliesOf: (u) => (u.isAlly ? this.allies : this.enemies),
      isWalkable: (x, y) => this.isWalkable(x, y),
      isProjectilePassable: (x, y) => this.isProjectilePassable(x, y),
      getUnitAt: (x, y) => this.getUnitAt(x, y),
      findPath: (from, to) => this.astar.findPath(from, to),
      isTileReserved: (gx, gy) => this.reservedTiles.has(`${gx},${gy}`),
      spawnFloatingText: (x, y, text, color, isCrit, effectiveness) =>
        this.spawnFloatingText(x, y, text, color, isCrit, effectiveness),
      playMoveVfx: (attacker, target, move, resolved, vfxScale) =>
        this.playMoveVfx(attacker, target, move, resolved, vfxScale),
      playStatusVfx: (unit, vfxName) => this.playStatusVfx(unit, vfxName),
      playSfx: (sfxName, vol) => this.assets.playSfx(this, sfxName, vol),
      getBattleTime: () => this.battleTime,
      getWeather: () => this.fieldState.getEffectiveWeather(this.allUnits),
      setWeather: (weather, durationSec, sourceName) => {
        this.fieldState.setWeather(weather, durationSec, this.allUnits, sourceName);
        if (weather === "SUN") this.playWeatherVfx("Sun", "DUN_Sunny_Day");
        else if (weather === "RAIN") this.playWeatherVfx("Rain", "DUN_Rain_Dance");
        else if (weather === "SANDSTORM") this.playWeatherVfx("Sand_Tomb_Sand", "DUN_Sandstorm");
        else if (weather === "HAIL") this.playWeatherVfx("Hail", "DUN_Hail");
      },
      onMultiTargetAttack: (hitCount, friendlyCount) => {
        if (hitCount >= 2) this.multiTargetAttacks += 1;
        this.friendlyFireHits += friendlyCount;
      },
      onSpeedChanged: () => this.recomputeBattleSpeedScale(false),
      onUnitDefeated: (unit) => {
        this.faintCount += 1;
        if (!unit.isAlly && !this.devTestMode) {
          playerData.registerDefeated(unit.instanceData.dexId, unit.instanceData.isShiny);
        }
        this.recomputeBattleSpeedScale(false);
      },
    };
    ctx.hookCtx = {
      rng: this.rng,
      getBattleTime: () => this.battleTime,
      getWeather: () => this.fieldState.getEffectiveWeather(this.allUnits),
      getAllUnits: () => this.allUnits,
      getEnemiesOf: (unit) => (unit.isAlly ? this.enemies : this.allies),
      getAlliesOf: (unit) => (unit.isAlly ? this.allies : this.enemies),
      getMoveEffect: (slug) => gameDb.getMoveEffect(slug),
      healUnit: (unit, amount, opts) => (unit as ArenaUnit).healHp(amount, ctx, opts),
      damageUnit: (unit, amount, opts) => (unit as ArenaUnit).dealDirectDamage(amount, ctx, opts),
      applyStatus: (unit, statusName) => (unit as ArenaUnit).applyStatus(statusName, ctx),
      modifyStatStage: (unit, stat, delta, source) =>
        (unit as ArenaUnit).modifyStatStage(stat, delta, ctx, source as ArenaUnit | undefined),
      clearNegativeStatStages: (unit) => (unit as ArenaUnit).clearNegativeStatStages(ctx),
      spawnFloatingText: (x, y, text, color, isCrit, effectiveness) =>
        this.spawnFloatingText(x, y, text, color, isCrit, effectiveness),
      playStatusVfx: (unit, vfxName) => this.playStatusVfx(unit as ArenaUnit, vfxName),
      playSfx: (sfxName, vol) => this.assets.playSfx(this, sfxName, vol),
      playWeatherVfx: (vfxName, sfxName) => this.playWeatherVfx(vfxName, sfxName),
    };
    return ctx;
  }

  private spawnFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
    isCrit = false,
    effectiveness = 1.0
  ): void {
    const isUlt = text.startsWith("⚡ ");
    let label = text;
    let finalColor = color;
    let fontSize = isUlt ? 13 : 11;

    if (isUlt) {
      finalColor = "#fde047";
    } else if (effectiveness >= 2.0) {
      label = `${text}!`;
      fontSize = 13;
      finalColor = "#ffaa00";
    } else if (effectiveness > 0 && effectiveness < 1.0) {
      fontSize = 9;
      finalColor = "#9aa7c2";
    } else if (effectiveness === 0) {
      label = "IMUNE";
      finalColor = "#7f8c8d";
    }
    if (isCrit && !isUlt) {
      label = `CRIT ${label}`;
      fontSize = 13;
      finalColor = "#f5c221";
    }

    if (import.meta.env.DEV && !/^\d+!?$/.test(label)) {
      this.combatEventLog.push(label);
      if (this.combatEventLog.length > 80) {
        this.combatEventLog.shift();
      }
    }

    if (this.hudOverlayEl) {
      const worldW = this.gridWidth * TILE_SIZE;
      const worldH = this.gridHeight * TILE_SIZE;
      const el = document.createElement("div");
      el.className = `combat-float-text${isUlt ? " is-ult" : isCrit ? " is-crit" : effectiveness >= 2.0 ? " is-super" : effectiveness > 0 && effectiveness < 1.0 ? " is-nve" : ""}`;
      const jitterX = isUlt ? 0 : (Math.random() - 0.5) * 14;
      const jitterY = isUlt ? 0 : (Math.random() - 0.5) * 6;
      el.style.left = `${((x + jitterX) / worldW) * 100}%`;
      el.style.top = `${((y + jitterY) / worldH) * 100}%`;
      el.style.color = finalColor;
      el.textContent = label;
      const durMs = Math.max(360, Math.round(720 / this.speedMult));
      el.style.animationDuration = `${durMs}ms`;
      this.hudOverlayEl.append(el);
      window.setTimeout(() => el.remove(), durMs + 30);
      return;
    }

    const txt = this.add
      .text(x, y, label, {
        fontFamily: "Inter, Arial, sans-serif",
        fontSize: `${fontSize}px`,
        fontStyle: "bold",
        color: finalColor,
        stroke: "#0a0d14",
        strokeThickness: 3,
        resolution: 3,
      })
      .setOrigin(0.5)
      .setDepth(200);

    this.tweens.add({
      targets: txt,
      y: y - 18,
      alpha: 0,
      duration: Math.max(300, 650 / this.speedMult),
      ease: "Cubic.easeOut",
      onComplete: () => txt.destroy(),
    });
  }

  private playVfxSprite(
    x: number,
    y: number,
    vfxName: string,
    dx = 0,
    dy = 0,
    depth = 160,
    scale = 1
  ): Promise<void> {
    if (!this.scene || !this.sys?.isActive()) {
      return Promise.resolve();
    }
    if (!this.textures.exists(`vfx:${vfxName}`)) {
      return Promise.resolve();
    }
    const entry = gameDb.vfxByName.get(vfxName);
    const { animKey, flipX } = resolveDirectionalVfx(entry, vfxName, dx, dy);
    const playKey = this.anims.exists(animKey) ? animKey : `vfx_anim:${vfxName}`;
    if (!this.anims.exists(playKey)) {
      return Promise.resolve();
    }

    const isTallVerticalVfx = Boolean(
      entry &&
        entry.directions === 1 &&
        entry.frame_height >= 64 &&
        entry.frame_height > entry.frame_width * 1.2
    );
    const spawnY = isTallVerticalVfx ? y + 8 : y;
    const fx = this.add.sprite(x, spawnY, `vfx:${vfxName}`).setDepth(depth).setFlipX(flipX);
    if (isTallVerticalVfx) fx.setOrigin(0.5, 0.92);
    if (scale !== 1) fx.setScale(scale);
    const timeScale = Math.min(2.5, this.speedMult);
    fx.anims.timeScale = timeScale;

    return new Promise<void>((resolve) => {
      let done = false;
      let safetyTimer = 0;
      const finish = () => {
        if (done) return;
        done = true;
        window.clearTimeout(safetyTimer);
        if (fx.scene) {
          fx.off(Phaser.Animations.Events.ANIMATION_COMPLETE, finish);
          fx.off(Phaser.Animations.Events.ANIMATION_STOP, finish);
          fx.destroy();
        }
        resolve();
      };
      const estMs = Math.round(((entry?.frame_count ?? 20) * 55) / Math.max(1, timeScale)) + 450;
      safetyTimer = window.setTimeout(finish, Math.max(1400, estMs));
      fx.once(Phaser.Animations.Events.ANIMATION_COMPLETE, finish);
      fx.once(Phaser.Animations.Events.ANIMATION_STOP, finish);
      fx.play(playKey);
    });
  }

  private playStatusVfx(unit: ArenaUnit, vfxName: string): void {
    const resolved = gameDb.resolveVfxName(vfxName);
    if (!resolved) return;
    if (this.textures.exists(`vfx:${resolved}`)) {
      const entry = gameDb.vfxByName.get(resolved);
      const maxDim = Math.max(entry?.frame_width ?? 32, entry?.frame_height ?? 32);
      const scale = maxDim <= 24 ? 1.35 : maxDim >= 96 ? 0.55 : 0.9;
      void this.playVfxSprite(unit.x, unit.y - 4, resolved, 0, 0, 175, scale);
      return;
    }
    void this.assets.ensureVfxLoaded(this, gameDb, resolved).then((ok) => {
      if (ok && !unit.estaDerrotado) {
        const entry = gameDb.vfxByName.get(resolved);
        const maxDim = Math.max(entry?.frame_width ?? 32, entry?.frame_height ?? 32);
        const scale = maxDim <= 24 ? 1.35 : maxDim >= 96 ? 0.55 : 0.9;
        void this.playVfxSprite(unit.x, unit.y - 4, resolved, 0, 0, 175, scale);
      }
    });
  }

  private playWeatherVfx(vfxName: string, sfxName?: string): void {
    if (sfxName) {
      this.assets.playSfx(this, sfxName, 0.24);
    }
    const resolved = gameDb.resolveVfxName(vfxName);
    if (!resolved) return;
    const cx = (this.gridWidth * TILE_SIZE) / 2;
    const cy = (this.gridHeight * TILE_SIZE) / 2;
    if (this.textures.exists(`vfx:${resolved}`)) {
      void this.playVfxSprite(cx, cy, resolved, 0, 0, 165, 1.5);
      return;
    }
    void this.assets.ensureVfxLoaded(this, gameDb, resolved).then((ok) => {
      if (ok && !this.battleFinished) {
        void this.playVfxSprite(cx, cy, resolved, 0, 0, 165, 1.5);
      }
    });
  }

  private async playMoveVfx(
    attacker: ArenaUnit,
    target: ArenaUnit,
    move: PmdoMove,
    resolved?: ResolvedMoveHit,
    vfxScale = 1
  ): Promise<void> {
    const destX = resolved
      ? resolved.impactCenter.x * TILE_SIZE + TILE_SIZE / 2
      : target.x;
    const destY = resolved
      ? resolved.impactCenter.y * TILE_SIZE + TILE_SIZE / 2
      : target.y;
    const fb = TYPE_FALLBACK_FX[move.type] ?? TYPE_FALLBACK_FX.Normal;
    const dx = destX - attacker.x;
    const dy = destY - attacker.y;

    const resolvedVfx = move.pmdo_hitbox.vfx_anim.anim_indices
      .map((n) => gameDb.resolveVfxName(n))
      .filter((n): n is string => Boolean(n) && this.textures.exists(`vfx:${n}`));

    const vfxQueue =
      resolvedVfx.length > 0
        ? resolvedVfx
        : fb.vfx && this.textures.exists(`vfx:${fb.vfx}`)
          ? [fb.vfx]
          : [];

    const actionSound = move.pmdo_hitbox.vfx_anim.action_sound;
    const explodeSound = move.pmdo_hitbox.vfx_anim.explode_sound;
    const hasAnySfx = Boolean(
      (actionSound && gameDb.sfxByName.has(actionSound)) ||
        (explodeSound && gameDb.sfxByName.has(explodeSound))
    );

    if (actionSound && gameDb.sfxByName.has(actionSound)) {
      this.assets.playSfx(this, actionSound, 0.22);
    } else if (!hasAnySfx && fb.sfx) {
      this.assets.playSfx(this, fb.sfx, 0.2);
    }

    const spec = gameDb.getMoveGridRange(move);
    let impactQueue = vfxQueue;

    if (spec.isProjectile) {
      const firstVfx = vfxQueue[0];
      const firstEntry = firstVfx ? gameDb.vfxByName.get(firstVfx) : undefined;
      const firstIsSpriteProjectile =
        Boolean(firstVfx && firstEntry) &&
        (vfxQueue.length >= 2 ||
          (firstEntry?.directions ?? 1) > 1 ||
          Math.max(firstEntry?.frame_width ?? 99, firstEntry?.frame_height ?? 99) <= 40);

      if (firstVfx && firstIsSpriteProjectile) {
        const { animKey, flipX } = resolveDirectionalVfx(firstEntry, firstVfx, dx, dy);
        const playKey = this.anims.exists(animKey) ? animKey : `vfx_anim:${firstVfx}`;
        const proj = this.add
          .sprite(attacker.x, attacker.y, `vfx:${firstVfx}`)
          .setDepth(155)
          .setFlipX(flipX);
        if (this.anims.exists(playKey)) {
          proj.anims.timeScale = Math.min(2.5, this.speedMult);
          proj.play({ key: playKey, repeat: -1 });
        }
        await new Promise<void>((resolve) => {
          this.tweens.add({
            targets: proj,
            x: destX,
            y: destY,
            duration: Math.max(70, PROJECTILE_ANIM_DURATION_MS / this.speedMult),
            onComplete: () => {
              proj.destroy();
              resolve();
            },
          });
        });
        impactQueue = vfxQueue.length >= 2 ? vfxQueue.slice(1) : [firstVfx];
      } else {
        const boltColor = TYPE_BOLT_COLORS[move.type] ?? 0xf5c221;
        const bolt = this.add.circle(attacker.x, attacker.y, 4.5, boltColor).setDepth(150);
        bolt.setStrokeStyle(1.5, 0xffffff, 0.85);
        await new Promise<void>((resolve) => {
          this.tweens.add({
            targets: bolt,
            x: destX,
            y: destY,
            duration: Math.max(60, PROJECTILE_ANIM_DURATION_MS / this.speedMult),
            onComplete: () => {
              bolt.destroy();
              resolve();
            },
          });
        });
      }
    }

    if (explodeSound && gameDb.sfxByName.has(explodeSound)) {
      this.assets.playSfx(this, explodeSound, 0.22);
    }

    const impactPoints: Array<{ x: number; y: number }> = [];
    if (resolved && resolved.targets.length > 0) {
      for (const hitU of resolved.targets.slice(0, 8)) {
        impactPoints.push({ x: hitU.x, y: hitU.y });
      }
      if (
        (spec.isRoomOrFloor || move.range === "AROUND") &&
        !impactPoints.some((p) => p.x === attacker.x && p.y === attacker.y)
      ) {
        impactPoints.unshift({ x: attacker.x, y: attacker.y });
      }
    } else {
      impactPoints.push({ x: destX, y: destY });
    }

    const pts = impactPoints.slice(0, 8);
    if (impactQueue.length > 0) {
      let delayOffsetMs = 0;
      const stepDelayMs = Math.max(60, Math.round(160 / this.speedMult));
      for (let qi = 0; qi < impactQueue.length; qi++) {
        const vfxName = impactQueue[qi];
        const nextName = impactQueue[qi + 1];
        const isPaired =
          Boolean(nextName) &&
          vfxName.endsWith("_Back") &&
          nextName === `${vfxName.slice(0, -5)}_Front`;

        const triggerLayer = () => {
          if (!this.scene || !this.sys?.isActive()) return;
          if (isPaired && nextName) {
            for (const pt of pts) {
              void this.playVfxSprite(pt.x, pt.y, vfxName, dx, dy, 5, vfxScale);
              void this.playVfxSprite(pt.x, pt.y, nextName, dx, dy, 165, vfxScale);
            }
          } else {
            for (const pt of pts) {
              void this.playVfxSprite(pt.x, pt.y, vfxName, dx, dy, 160, vfxScale);
            }
          }
        };

        if (delayOffsetMs === 0) {
          triggerLayer();
        } else {
          this.time.delayedCall(delayOffsetMs, triggerLayer);
        }
        if (isPaired) qi += 1;
        delayOffsetMs += stepDelayMs;
      }

      // Brief impact beat so damage numbers pop right on visual contact without stalling the arena
      await new Promise<void>((resolve) =>
        this.time.delayedCall(Math.max(45, Math.round(120 / this.speedMult)), () => resolve())
      );
    } else {
      const boltColor = TYPE_BOLT_COLORS[move.type] ?? 0xffffff;
      for (const pt of pts) {
        const flash = this.add.circle(pt.x, pt.y, 10, boltColor, 0.78).setDepth(160);
        this.tweens.add({
          targets: flash,
          scale: 1.8,
          alpha: 0,
          duration: Math.max(80, 180 / this.speedMult),
          onComplete: () => {
            if (flash.scene) flash.destroy();
          },
        });
      }
      await new Promise<void>((resolve) =>
        this.time.delayedCall(Math.max(45, Math.round(100 / this.speedMult)), () => resolve())
      );
    }
  }

  private checkBattleEnd(): boolean {
    if (this.battleFinished || this.isStartingBattle) return true;
    const aliveAllies = this.allies.filter((a) => !a.estaDerrotado);
    const aliveEnemies = this.enemies.filter((e) => !e.estaDerrotado);

    const isVictory = aliveEnemies.length === 0 && aliveAllies.length > 0;
    const isDefeat = aliveAllies.length === 0;
    if (!isVictory && !isDefeat) return false;

    if (this.towerMode) {
      if (isVictory) {
        this.towerFloorsCleared += 1;
        this.towerHighestCleared = this.towerCurrentFloor;
        const nextUnlock = Math.min(TOWER_MAX_FLOORS, this.towerCurrentFloor + 1);
        playerData.unlockBattleTowerFloor(nextUnlock);
        if (this.towerCurrentFloor >= TOWER_MAX_FLOORS) {
          this.finishTowerRun(true);
        } else {
          this.towerCurrentFloor += 1;
          void this.advanceBattleTowerWave();
        }
      } else {
        this.finishTowerRun(false);
      }
      return true;
    }

    this.battleFinished = true;
    this.battleStarted = false;
    const duration = Math.round(this.battleTime * 100) / 100;

    const { alliesStats, enemiesStats } = this.collectBattleStats();
    this.callbacks.onBattleEnded?.({
      victory: isVictory,
      durationSeconds: duration,
      mapStage: this.currentMap,
      difficulty: this.currentDiff,
      participatingAllies: this.allies.map((a) => a.instanceData),
      enemiesForCapture: this.enemies.map((e) => e.instanceData),
      alliesStats,
      enemiesStats,
    });
    return true;
  }

  private async advanceBattleTowerWave(): Promise<void> {
    this.isStartingBattle = true;
    this.battleStarted = false;
    this.battleTime = 0;
    this.tickAccumulator = 0;

    try {
      const carryHp = new Map<string, number>();
      const surviving: ArenaUnit[] = [];
      for (const a of this.allies) {
        if (!a.estaDerrotado && a.currentHp > 0) {
          carryHp.set(a.instanceData.uniqueId, a.currentHp);
          surviving.push(a);
        } else {
          this.allUnits = this.allUnits.filter((u) => u !== a);
          a.destroy();
        }
      }
      this.allies = surviving;
      this.resetBattleHooks();
      this.syncAllyHeldItems();

      await this.spawnBattleTowerWave(this.towerCurrentFloor);
      await this.preloadAllUnitBattleAssets();

      this.recomputeBattleSpeedScale(true, carryHp);
      this.battleHooks.emitBattleStart(this.createContext().hookCtx);
      this.callbacks.onTimerUpdated?.(0);
      this.callbacks.onBattleTowerWaveChanged?.(
        this.towerCurrentFloor,
        isTowerBossFloor(this.towerCurrentFloor)
      );
      this.spawnFloatingText(
        (this.gridWidth * TILE_SIZE) / 2,
        40,
        isTowerBossFloor(this.towerCurrentFloor)
          ? `ANDAR ${this.towerCurrentFloor} — BOSS!`
          : `ANDAR ${this.towerCurrentFloor}`,
        isTowerBossFloor(this.towerCurrentFloor) ? "#f5c221" : "#38bdf8"
      );

      this.battleStarted = true;
    } finally {
      this.isStartingBattle = false;
    }
  }

  private finishTowerRun(completedFloor100: boolean): void {
    this.battleFinished = true;
    this.battleStarted = false;
    const dropped = generateTowerRewards(
      this.towerFloorsCleared,
      this.towerHighestCleared,
      this.rng
    );
    for (const item of dropped) {
      playerData.heldItems.push(item);
    }
    if (dropped.length > 0) {
      playerData.notify();
    }
    const summary: TowerRunSummary = {
      startFloor: this.towerStartFloor,
      highestFloorCleared: this.towerHighestCleared,
      floorsCleared: this.towerFloorsCleared,
      completedFloor100,
      droppedItems: dropped,
      newlyUnlockedFloor: playerData.battleTowerMaxFloor,
    };
    this.callbacks.onBattleTowerRunEnded?.(summary);
  }

  private collectBattleStats(): {
    alliesStats: UnitBattleStats[];
    enemiesStats: UnitBattleStats[];
  } {
    const buildList = (units: ArenaUnit[]): UnitBattleStats[] => {
      const entries: UnitBattleStats[] = units.map((u) => {
        const score =
          u.statsDanoCausado * MVP_WEIGHT_DAMAGE_DEALT +
          u.statsDanoMitigado * MVP_WEIGHT_DAMAGE_MITIGATED +
          u.statsDanoRecebido * MVP_WEIGHT_DAMAGE_RECEIVED;
        const aps = u.statsTempoVivo > 0 ? u.statsAtaquesRealizados / u.statsTempoVivo : 0;
        const accountedDamage = u.statsDanoBasico + u.statsDanoUltimate + u.statsDanoOutros;
        const otherDmg = Math.max(0, u.statsDanoCausado - accountedDamage) + u.statsDanoOutros;
        return {
          instance: u.instanceData,
          name: u.instanceData.getSpecies(gameDb).name,
          level: u.instanceData.currentLevel,
          damageDealt: u.statsDanoCausado,
          damageHealed: u.statsDanoCurado,
          damageReceived: u.statsDanoRecebido,
          damageMitigated: u.statsDanoMitigado,
          damagePhysical: u.statsDanoFisico,
          damageSpecial: u.statsDanoEspecial,
          damageIndirect: u.statsDanoIndireto + otherDmg,
          damageBasic: u.statsDanoBasico,
          damageUltimate: u.statsDanoUltimate,
          damageOther: otherDmg,
          receivedPhysical: u.statsRecebidoFisico,
          receivedSpecial: u.statsRecebidoEspecial,
          receivedIndirect: u.statsRecebidoIndireto,
          basicMoveName: u.getActiveBasicMove().name,
          ultimateMoveName: u.ultimateSpec.moveName,
          killedBy: u.killedBy,
          fainted: u.estaDerrotado,
          attacksPerSec: aps,
          score,
          relevancePct: 0,
          isAlly: u.isAlly,
          isBoss: u.isBoss,
          isMvp: false,
        };
      });

      const totalScore = entries.reduce((acc, e) => acc + e.score, 0);
      let bestIdx = -1;
      let bestScore = -1;
      entries.forEach((e, idx) => {
        e.relevancePct = totalScore > 0 ? (e.score / totalScore) * 100 : 0;
        if (e.score > bestScore) {
          bestScore = e.score;
          bestIdx = idx;
        }
      });
      if (bestIdx !== -1) entries[bestIdx].isMvp = true;
      return entries.sort((a, b) => b.relevancePct - a.relevancePct);
    };

    return {
      alliesStats: buildList(this.allies),
      enemiesStats: buildList(this.enemies),
    };
  }
}
