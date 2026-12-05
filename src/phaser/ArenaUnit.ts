import { createUnitHudDom } from "../ui/unitHudShared";
import Phaser from "phaser";
import type { WeatherType } from "../core/BattleField";
import type {
  BattleEventBus,
  BattleHookContext,
  BattleUnitView,
  BeforeDamageEvent,
  BeforeDirectDamageEvent,
  BeforeStatStageEvent,
  DirectDamageOptions,
  HealUnitOptions,
  LethalDamageEvent,
  ModifyStatEvent,
  StatusAppliedEvent,
} from "../core/BattleHooks";
import type { GameDatabase } from "../core/GameDatabase";
import type { GridPoint } from "../core/GridAStar";
import { computeHeldItemModifiers, type AggregatedHeldModifiers } from "../core/HeldItemSystem";
import {
  moveHasFriendlyFire,
  resolveMoveHitbox,
  type ResolvedMoveHit,
} from "../core/MoveGeometry";
import type { PokemonInstance } from "../core/PokemonInstance";
import {
  getHeldItemRarity,
  getHeldItemTemplate,
  type HeldItemInstance,
  type HeldItemStatKey,
} from "../data/heldItems";
import { SeededRng } from "../core/Rng";
import {
  calculateDamage,
  OHKO_MOVE_SLUGS,
  resolveTypeEffectiveness,
  type CalculatedStats,
  type DamageResult,
  type StatKey,
} from "../core/StatusCalculator";
import {
  getSpeciesUltimate,
  pickBestHealAlly,
  type UltimateSpec,
} from "../core/UltimateSystem";
import type {
  AnimDataFile,
  Direction8,
  EssentialAnimName,
  PmdoMove,
  StatStageKey,
} from "../types/assets";
import { animKey, AssetBridge, spriteSheetKey, vectorToDirection8 } from "./AssetBridge";

export const TILE_SIZE = 32;
export const GRID_WIDTH = 17;
export const GRID_HEIGHT = 11;

const MOVE_ANIM_DURATION_MS = 250;
const PROJECTILE_ANIM_DURATION_MS = 200;

const TRAPPING_MOVE_SLUGS = new Set([
  "wrap",
  "bind",
  "fire_spin",
  "whirlpool",
  "sand_tomb",
  "clamp",
  "magma_storm",
  "infestation",
]);
export type SemiInvulnState = "NONE" | "AIR" | "UNDERGROUND" | "UNDERWATER" | "SHADOW";

interface SemiInvulnConfig {
  state: Exclude<SemiInvulnState, "NONE">;
  label: string;
  vfx: string;
  sfx: string;
  spriteDeltaY: number;
  spriteAlpha: number;
  shadowScale: number;
  shadowAlpha: number;
}

const SEMI_INVULN_CONFIG: Record<string, SemiInvulnConfig> = {
  fly: { state: "AIR", label: "🪽 VOOU!", vfx: "Wing_Attack", sfx: "DUN_Fly", spriteDeltaY: -30, spriteAlpha: 0.22, shadowScale: 0.5, shadowAlpha: 0.3 },
  bounce: { state: "AIR", label: "🪽 SALTOU!", vfx: "Wing_Attack", sfx: "DUN_Fly", spriteDeltaY: -30, spriteAlpha: 0.22, shadowScale: 0.5, shadowAlpha: 0.3 },
  dig: { state: "UNDERGROUND", label: "🕳️ CAVOU!", vfx: "Dig", sfx: "DUN_Dig", spriteDeltaY: 10, spriteAlpha: 0.08, shadowScale: 1.15, shadowAlpha: 0.65 },
  dive: { state: "UNDERWATER", label: "🌊 MERGULHOU!", vfx: "Dive", sfx: "DUN_Dive", spriteDeltaY: 10, spriteAlpha: 0.12, shadowScale: 1.15, shadowAlpha: 0.55 },
  phantom_force: { state: "SHADOW", label: "👻 SUMIU!", vfx: "Dark_Void_Sparkle", sfx: "DUN_Snadow_Sneak_2", spriteDeltaY: 0, spriteAlpha: 0.08, shadowScale: 0.7, shadowAlpha: 0.25 },
  shadow_force: { state: "SHADOW", label: "👻 SUMIU!", vfx: "Charge_Up", sfx: "DUN_Night_Shade_3", spriteDeltaY: 0, spriteAlpha: 0.08, shadowScale: 0.7, shadowAlpha: 0.25 },
};

const AIR_COUNTER_HIT_SLUGS = new Set([
  "thunder",
  "hurricane",
  "sky_uppercut",
  "smack_down",
  "gust",
  "twister",
  "thousand_arrows",
]);
const AIR_COUNTER_DOUBLE_SLUGS = new Set(["gust", "twister"]);
const UNDERGROUND_COUNTER_HIT_SLUGS = new Set(["earthquake", "magnitude", "fissure"]);
const UNDERGROUND_COUNTER_DOUBLE_SLUGS = new Set(["earthquake", "magnitude"]);
const UNDERWATER_COUNTER_HIT_SLUGS = new Set(["surf", "whirlpool"]);
const UNDERWATER_COUNTER_DOUBLE_SLUGS = new Set(["surf", "whirlpool"]);
const PROTECT_BREAKING_SLUGS = new Set([
  "shadow_force",
  "phantom_force",
  "feint",
  "hyperspace_hole",
  "hyperspace_fury",
]);
const DELAYED_MOVE_SLUGS = new Set(["future_sight", "doom_desire"]);

const STAT_STAGE_META: Record<
  StatStageKey,
  { label: string; vfx: string; upColor: string; downColor: string }
> = {
  atk: { label: "ATK", vfx: "Stat_Red_Ring", upColor: "#f87171", downColor: "#fb923c" },
  def: { label: "DEF", vfx: "Stat_Blue_Ring", upColor: "#60a5fa", downColor: "#f97316" },
  spa: { label: "SpA", vfx: "Stat_Purple_Ring", upColor: "#c084fc", downColor: "#fb923c" },
  spd: { label: "SpD", vfx: "Stat_Green_Ring", upColor: "#4ade80", downColor: "#f97316" },
  spe: { label: "SPE", vfx: "Stat_Yellow_Ring", upColor: "#facc15", downColor: "#f97316" },
  acc: { label: "ACC", vfx: "Stat_Yellow_Ring", upColor: "#fde047", downColor: "#94a3b8" },
};

function stageMultiplier(stage: number): number {
  return stage >= 0 ? (2 + stage) / 2 : 2 / (2 - stage);
}

export interface ActionPlan {
  executor: ArenaUnit;
  type: "wait" | "move" | "attack" | "ultimate" | "transform";
  startPos: GridPoint;
  path?: GridPoint[];
  target?: ArenaUnit;
  move?: PmdoMove;
  precomputedDamage?: DamageResult;
  inflictStatus?: string;
  ultimate?: UltimateSpec;
}

export interface ArenaContext {
  db: GameDatabase;
  assets: AssetBridge;
  rng: SeededRng;
  speedMult: number;
  gridWidth: number;
  gridHeight: number;
  hooks: BattleEventBus;
  hookCtx: BattleHookContext;
  getAllUnits: () => ArenaUnit[];
  getEnemiesOf: (unit: ArenaUnit) => ArenaUnit[];
  getAlliesOf?: (unit: ArenaUnit) => ArenaUnit[];
  isWalkable: (x: number, y: number) => boolean;
  isProjectilePassable?: (x: number, y: number) => boolean;
  getUnitAt: (x: number, y: number) => ArenaUnit | null;
  findPath: (from: GridPoint, to: GridPoint) => GridPoint[];
  isTileReserved?: (gx: number, gy: number) => boolean;
  spawnFloatingText: (
    x: number,
    y: number,
    text: string,
    color: string,
    isCrit?: boolean,
    effectiveness?: number
  ) => void;
  playMoveVfx: (
    attacker: ArenaUnit,
    target: ArenaUnit,
    move: PmdoMove,
    resolved?: ResolvedMoveHit,
    vfxScale?: number
  ) => Promise<void>;
  playStatusVfx?: (unit: ArenaUnit, vfxName: string) => void;
  playSfx?: (sfxName: string, volume?: number) => void;
  getBattleTime?: () => number;
  getWeather?: () => WeatherType;
  setWeather?: (weather: WeatherType, durationSec: number, sourceName: string) => void;
  onMultiTargetAttack?: (hitCount: number, friendlyFireCount: number) => void;
  onUnitDefeated: (unit: ArenaUnit) => void;
  onSpeedChanged?: () => void;
}


const spriteBoundsCache = new Map<string, { topY: number; bottomY: number }>();

function measureOpaqueBoundsY(
  cacheKey: string,
  source: CanvasImageSource | null,
  fw: number,
  fh: number
): { topY: number; bottomY: number } {
  const cached = spriteBoundsCache.get(cacheKey);
  if (cached !== undefined) return cached;
  const fallback = { topY: 0, bottomY: Math.max(0, fh - 1) };
  if (!source || fw <= 0 || fh <= 0 || typeof document === "undefined") {
    return fallback;
  }

  let topY = 0;
  let bottomY = Math.max(0, fh - 1);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = fw;
    canvas.height = fh;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (ctx) {
      ctx.drawImage(source, 0, 0, fw, fh, 0, 0, fw, fh);
      const data = ctx.getImageData(0, 0, fw, fh).data;
      let foundTop = false;
      for (let y = 0; y < fh; y++) {
        const rowOffset = y * fw * 4;
        for (let x = 0; x < fw; x++) {
          if (data[rowOffset + x * 4 + 3] > 20) {
            topY = y;
            foundTop = true;
            break;
          }
        }
        if (foundTop) break;
      }
      if (!foundTop) return fallback;

      for (let y = fh - 1; y >= topY; y--) {
        const rowOffset = y * fw * 4;
        let foundBottom = false;
        for (let x = 0; x < fw; x++) {
          if (data[rowOffset + x * 4 + 3] > 20) {
            bottomY = y;
            foundBottom = true;
            break;
          }
        }
        if (foundBottom) break;
      }
    }
  } catch {
    return fallback;
  }

  const res = { topY, bottomY };
  spriteBoundsCache.set(cacheKey, res);
  return res;
}

const STATUS_STYLE: Record<string, { abbr: string; bg: string; label: string; color: string; vfx: string }> = {
  BURN: { abbr: "BRN", bg: "#e67e22", label: "BRN!", color: "#f97316", vfx: "Burned" },
  PARALYSIS: { abbr: "PAR", bg: "#d4ac0d", label: "PAR!", color: "#facc15", vfx: "Lightning" },
  POISON: { abbr: "PSN", bg: "#8e44ad", label: "PSN!", color: "#c084fc", vfx: "Bubbles_Purple" },
  BAD_POISON: { abbr: "TOX", bg: "#6c2bd9", label: "TOX!", color: "#a855f7", vfx: "Bubbles_Purple" },
  SLEEP: { abbr: "SLP", bg: "#2980b9", label: "SLP!", color: "#60a5fa", vfx: "Sleep_Z" },
  FREEZE: { abbr: "FRZ", bg: "#00acc1", label: "FRZ!", color: "#38bdf8", vfx: "Ice_Pieces" },
  CONFUSION: { abbr: "CNF", bg: "#9b59b6", label: "CONFUSO!", color: "#c084fc", vfx: "Confuse_Ray" },
  FLINCH: { abbr: "FLN", bg: "#7f8c8d", label: "RECUOU!", color: "#94a3b8", vfx: "" },
};

export class ArenaUnit extends Phaser.GameObjects.Container implements BattleUnitView {
  public instanceData: PokemonInstance;
  public get level(): number {
    return this.instanceData.currentLevel;
  }
  public get weightKg(): number {
    return this.db.getPokemon(this.transformedDexId ?? this.instanceData.dexId)?.weight_kg ?? 50;
  }
  public isAlly: boolean;
  public isBoss: boolean;
  public isFixed = false;
  public gridX: number;
  public gridY: number;
  public facingDir: Direction8 = "S";
  public animData: AnimDataFile | null = null;

  public calculatedStats: CalculatedStats;
  public maxHp = 100;
  public currentHp = 100;
  public estaDerrotado = false;

  public statusCondition = "NONE";
  public flinched = false;
  public toxicCounter = 0;

  public targetEnemy: ArenaUnit | null = null;
  public isActing = false;
  public attackCooldownSec = 0;
  public moveCooldownSec = 0;
  public referenceBattleSpeed = 100;
  public currentEnergy = 0;
  public maxEnergy = 100;
  public ultimateSpec: UltimateSpec;

  private statusTimeRemainingSec = 0;
  private statusVfxPulseSec = 0;
  private immobilizedSec = 0;
  private statusTickTimerSec = 1.5;
  private protectUntilSec = -1;
  private counterUntilSec = -1;
  private counterMult = 2.0;
  private forcedTargetUnit: ArenaUnit | null = null;
  private forcedTargetUntilSec = -1;
  private destinyBondUntilSec = -1;
  private perishRemainingSec = 0;
  private perishBy: ArenaUnit | null = null;
  private aquaRingRemainingSec = 0;
  private aquaRingTickSec = 0;
  private aquaRingPct = 0.045;
  private leechSeedBy: ArenaUnit | null = null;
  private leechSeedRemainingSec = 0;
  private leechSeedTickSec = 0;
  private leechSeedDrainPct = 0.1;
  private boundBy: ArenaUnit | null = null;
  private boundMoveName = "";
  private boundRemainingSec = 0;
  private boundTickSec = 0;
  public semiInvulnState: SemiInvulnState = "NONE";
  public get isSemiInvulnerable(): boolean {
    return this.semiInvulnState !== "NONE";
  }
  public statStages: Record<StatStageKey, number> = {
    atk: 0,
    def: 0,
    spa: 0,
    spd: 0,
    spe: 0,
    acc: 0,
  };

  // Battle metrics
  public statsDanoCausado = 0;
  public statsDanoCurado = 0;
  public statsDanoRecebido = 0;
  public statsDanoMitigado = 0;
  public statsAtaquesRealizados = 0;
  public statsTempoVivo = 0;
  public statsDanoFisico = 0;
  public statsDanoEspecial = 0;
  public statsDanoIndireto = 0;
  public statsDanoBasico = 0;
  public statsDanoUltimate = 0;
  public statsDanoOutros = 0;
  public statsRecebidoFisico = 0;
  public statsRecebidoEspecial = 0;
  public statsRecebidoIndireto = 0;
  public killedBy: { sourceName: string; moveName: string; damage: number; isUltimate?: boolean } | null = null;

  public hudOffsetY = 22;
  private isOccludedFront = false;

  private db: GameDatabase;
  private sprite: Phaser.GameObjects.Sprite;
  private shadow: Phaser.GameObjects.Ellipse;
  private baseSpriteOffsetY = 0;
  private bossAura: Phaser.GameObjects.Ellipse | null = null;
  private shinyAura: Phaser.GameObjects.Ellipse | null = null;
  private shinySparkleEvent: Phaser.Time.TimerEvent | null = null;

  private hudEl: HTMLElement | null = null;
  private hpFillEl: HTMLElement | null = null;
  private hpGhostEl: HTMLElement | null = null;
  private hpTextEl: HTMLElement | null = null;
  private energyWrapEl: HTMLElement | null = null;
  private energyFillEl: HTMLElement | null = null;
  private heldRowEl: HTMLElement | null = null;
  private statusEl: HTMLElement | null = null;
  private stagesRowEl: HTMLElement | null = null;
  private qmarkEl: HTMLElement | null = null;
  private hudWorldW = 0;
  private hudWorldH = 0;
  private lastHudX = Number.NaN;
  private lastHudY = Number.NaN;
  private lastHudW = 0;
  private lastHudH = 0;

  private revealed = true;
  private isPlayingAttackAnim = false;
  private heldItemsCache: HeldItemInstance[] = [];
  private spentHeldTemplateIds = new Set<string>();
  private cachedHeldMods: AggregatedHeldModifiers | null = null;
  private cachedHeldModsTime = -1;
  private lastBattleTimeSec = 0;
  private battleHooks: BattleEventBus | null = null;
  private transformedDexId: number | null = null;
  private transformedAbility: string | null = null;
  private basicMoveOverride: PmdoMove | null = null;
  private lastAssetBridge: AssetBridge | null = null;

  constructor(
    scene: Phaser.Scene,
    db: GameDatabase,
    instance: PokemonInstance,
    gridX: number,
    gridY: number,
    isAlly: boolean,
    isBoss: boolean
  ) {
    super(scene, gridX * TILE_SIZE + TILE_SIZE / 2, gridY * TILE_SIZE + TILE_SIZE / 2);
    this.db = db;
    this.instanceData = instance;
    this.isAlly = isAlly;
    this.isBoss = isBoss || instance.isBoss;
    this.instanceData.isBoss = this.isBoss;
    this.gridX = gridX;
    this.gridY = gridY;
    this.facingDir = "S";

    this.calculatedStats = instance.getCalculatedStats(db);
    this.maxHp = Math.max(1, this.calculatedStats.hp);
    this.currentHp = this.maxHp;
    this.ultimateSpec = getSpeciesUltimate(instance.dexId, db);
    this.maxEnergy = this.ultimateSpec.manaCost;

    const shadowScale = this.isBoss ? 1.32 : 1;
    this.shadow = scene.add.ellipse(0, 9, 18 * shadowScale, 8 * shadowScale, 0x000000, 0.45);
    this.sprite = scene.add.sprite(0, 0, "__DEFAULT");
    this.sprite.setOrigin(0.5, 0.5);
    if (this.isBoss) {
      this.sprite.setScale(1.26);
    }

    const childNodes: Phaser.GameObjects.GameObject[] = [this.shadow];

    if (this.isBoss) {
      this.bossAura = scene.add.ellipse(0, 9, 30, 14, 0xff3b30, 0.24);
      this.bossAura.setStrokeStyle(1.5, 0xffc83d, 0.95);
      childNodes.push(this.bossAura);
      scene.tweens.add({
        targets: this.bossAura,
        scaleX: 1.15,
        scaleY: 1.15,
        alpha: 0.38,
        duration: 900,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    } else if (instance.isShiny) {
      this.shinyAura = scene.add.ellipse(0, 9, 24, 11, 0xffd54f, 0.18);
      this.shinyAura.setStrokeStyle(1.2, 0xfff176, 0.85);
      childNodes.push(this.shinyAura);
      scene.tweens.add({
        targets: this.shinyAura,
        scaleX: 1.12,
        scaleY: 1.12,
        alpha: 0.3,
        duration: 1100,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    }

    if (instance.isShiny) {
      this.shinySparkleEvent = scene.time.addEvent({
        delay: 680,
        loop: true,
        callback: () => {
          if (!this.revealed || this.estaDerrotado || !this.scene) return;
          const ox = (Math.random() - 0.5) * (this.isBoss ? 24 : 18);
          const oy = -Math.random() * 14;
          const glint = this.scene.add
            .text(this.x + ox, this.y + oy, "✦", {
              fontFamily: "Outfit, Arial, sans-serif",
              fontSize: "9px",
              fontStyle: "bold",
              color: "#fff49c",
              stroke: "#b8860b",
              strokeThickness: 2,
              resolution: 2,
            })
            .setOrigin(0.5)
            .setDepth(this.depth + 2);
          this.scene.tweens.add({
            targets: glint,
            y: glint.y - 10,
            alpha: 0,
            scale: 1.35,
            duration: 520,
            ease: "Cubic.easeOut",
            onComplete: () => glint.destroy(),
          });
        },
      });
    }

    childNodes.push(this.sprite);
    this.add(childNodes);
    this.setDepth(10 + gridY);
    scene.add.existing(this);

    const onAnimFrame = (
      anim: Phaser.Animations.Animation,
      frame: Phaser.Animations.AnimationFrame
    ) => {
      this.syncShadowToAnimFrame(anim, (frame?.index ?? 1) - 1);
    };
    this.sprite.on(Phaser.Animations.Events.ANIMATION_START, onAnimFrame);
    this.sprite.on(Phaser.Animations.Events.ANIMATION_UPDATE, onAnimFrame);
  }

  public attachHud(layer: HTMLElement, worldW: number, worldH: number): void {
    this.detachHud();

    const dom = createUnitHudDom({
      isAlly: this.isAlly,
      isBoss: this.isBoss,
      isShiny: this.instanceData.isShiny,
      gen: this.instanceData.gen || 1,
      effectiveLevel: this.instanceData.getVirtualLevel(),
      maxHp: this.maxHp,
      currentHp: this.currentHp,
    });
    const activeDexId = this.transformedDexId ?? this.instanceData.dexId;
    const species = this.db.getPokemon(activeDexId) ?? this.instanceData.getSpecies(this.db);
    dom.hudEl.dataset.species = species.name;
    dom.hudEl.dataset.dexId = String(activeDexId);
    layer.append(dom.hudEl);

    const qmark = document.createElement("div");
    qmark.className = "unit-qmark";
    qmark.innerHTML = `<img src="./assets/ui/question_mark.webp" alt="?" />`;
    layer.append(qmark);

    this.hudEl = dom.hudEl;
    this.hpFillEl = dom.hpFillEl;
    this.hpGhostEl = dom.hpGhostEl;
    this.hpTextEl = dom.hpTextEl;
    this.energyWrapEl = dom.energyWrapEl;
    this.energyFillEl = dom.energyFillEl;
    this.heldRowEl = dom.heldRowEl;
    this.statusEl = dom.statusEl;
    this.stagesRowEl = dom.stagesRowEl;
    this.qmarkEl = qmark;

    this.lastHudX = Number.NaN;
    this.setRevealed(this.revealed);
    this.refreshHpBar();
    this.refreshEnergyBar();
    this.refreshHeldItemHud();
    this.refreshStatStagesHud();
    this.syncHudPosition(worldW, worldH);
  }

  private hitFocusTimer: number | null = null;

  private pulseHudHitFocus(): void {
    if (!this.hudEl) return;
    this.hudEl.classList.add("is-hit-focus");
    if (this.hitFocusTimer !== null) {
      window.clearTimeout(this.hitFocusTimer);
    }
    this.hitFocusTimer = window.setTimeout(() => {
      this.hudEl?.classList.remove("is-hit-focus");
      this.hitFocusTimer = null;
    }, 800);
  }

  private detachHud(): void {
    if (this.hitFocusTimer !== null) {
      window.clearTimeout(this.hitFocusTimer);
      this.hitFocusTimer = null;
    }
    this.hudEl?.remove();
    this.qmarkEl?.remove();
    this.hudEl = null;
    this.hpFillEl = null;
    this.hpGhostEl = null;
    this.hpTextEl = null;
    this.energyWrapEl = null;
    this.energyFillEl = null;
    this.heldRowEl = null;
    this.statusEl = null;
    this.stagesRowEl = null;
    this.qmarkEl = null;
  }

  public syncHudPosition(worldW: number, worldH: number): void {
    this.hudWorldW = worldW;
    this.hudWorldH = worldH;
    if (!this.hudEl || worldW <= 0 || worldH <= 0) return;
    if (
      this.x === this.lastHudX &&
      this.y === this.lastHudY &&
      worldW === this.lastHudW &&
      worldH === this.lastHudH
    ) {
      return;
    }
    this.lastHudX = this.x;
    this.lastHudY = this.y;
    this.lastHudW = worldW;
    this.lastHudH = worldH;
    const xPct = (this.x / worldW) * 100;
    const yTopPct = ((this.y - this.hudOffsetY) / worldH) * 100;
    this.hudEl.style.left = `${xPct}%`;
    this.hudEl.style.top = `${yTopPct}%`;
    this.hudEl.style.zIndex = String((this.isBoss ? 30 : 10) + this.gridY);

    if (this.qmarkEl) {
      this.qmarkEl.style.left = `${xPct}%`;
      this.qmarkEl.style.top = `${(this.y / worldH) * 100}%`;
    }
  }

  public isSpriteRevealed(): boolean {
    return this.revealed;
  }

  public setOcclusionFade(occluded: boolean): void {
    this.isOccludedFront = occluded;
    this.hudEl?.classList.toggle("is-occluded", occluded && !this.estaDerrotado);
    if (this.estaDerrotado || this.semiInvulnState !== "NONE" || !this.sprite?.scene) {
      return;
    }
    this.sprite.setAlpha(occluded ? 0.58 : 1);
  }

  public get uniqueId(): string {
    return this.instanceData.uniqueId;
  }

  public get ability(): string {
    return this.transformedAbility ?? this.instanceData.getAbility(this.db);
  }

  public setBattleHooks(bus: BattleEventBus | null): void {
    this.battleHooks = bus;
  }

  public get isTransformed(): boolean {
    return this.transformedDexId !== null;
  }

  public getActiveBasicMove(): PmdoMove {
    return this.basicMoveOverride ?? this.instanceData.getBasicMove(this.db);
  }

  public get types(): string[] {
    if (this.transformedDexId !== null) {
      return this.db.getPokemon(this.transformedDexId)?.types ?? this.instanceData.getSpecies(this.db).types;
    }
    return this.instanceData.getSpecies(this.db).types;
  }

  public getHeldItems(): HeldItemInstance[] {
    return [...this.heldItemsCache];
  }

  public markHeldItemSpent(templateId: string): void {
    this.spentHeldTemplateIds.add(templateId);
    if (!this.heldRowEl) return;
    const badges = this.heldRowEl.querySelectorAll<HTMLElement>(
      `.unit-held-badge[data-template-id="${templateId}"], .unit-held-badge[data-reactive-kind="${templateId}"]`
    );
    badges.forEach((b) => b.classList.add("is-spent"));
  }

  private refreshHeldItemHud(): void {
    if (!this.heldRowEl) return;
    this.heldRowEl.innerHTML = "";
    if (this.heldItemsCache.length === 0) {
      this.heldRowEl.style.display = "none";
      return;
    }
    this.heldRowEl.style.display = "inline-flex";
    for (const item of this.heldItemsCache) {
      const tpl = getHeldItemTemplate(item.templateId);
      if (!tpl) continue;
      const rar = getHeldItemRarity(item.level);
      const badge = document.createElement("div");
      badge.className = "unit-held-badge";
      badge.dataset.templateId = item.templateId;
      if (tpl.reactiveKind) {
        badge.dataset.reactiveKind = tpl.reactiveKind;
      }
      badge.style.borderColor = rar.color;
      badge.style.boxShadow = `0 0 6px ${rar.color}55, 0 2px 5px rgba(0, 0, 0, 0.75)`;
      if (
        this.spentHeldTemplateIds.has(item.templateId) ||
        (tpl.reactiveKind && this.spentHeldTemplateIds.has(tpl.reactiveKind))
      ) {
        badge.classList.add("is-spent");
      }

      const img = document.createElement("img");
      img.src = tpl.icon;
      img.className = "unit-held-icon";
      img.alt = tpl.name;
      badge.append(img);

      if (item.level > 0) {
        const lvl = document.createElement("span");
        lvl.className = "unit-held-lvl";
        lvl.textContent = `+${item.level}`;
        badge.append(lvl);
      }

      this.heldRowEl.append(badge);
    }
  }

  public setHeldItems(items: HeldItemInstance[]): void {
    this.heldItemsCache = [...items];
    this.spentHeldTemplateIds.clear();
    this.cachedHeldMods = null;
    this.cachedHeldModsTime = -1;
    this.lastBattleTimeSec = 0;
    const prevMax = this.maxHp;
    this.maxHp = this.getStat("hp");
    if (this.currentHp === prevMax) {
      this.currentHp = this.maxHp;
    } else {
      this.currentHp = Math.min(this.maxHp, this.currentHp);
    }
    this.refreshHpBar();
    this.refreshHeldItemHud();
  }

  public getHeldModifiers(battleTimeSec = this.lastBattleTimeSec): AggregatedHeldModifiers {
    if (
      this.cachedHeldMods &&
      (!this.cachedHeldMods.hasScaling || Math.abs(battleTimeSec - this.cachedHeldModsTime) < 0.25)
    ) {
      return this.cachedHeldMods;
    }
    const computed = computeHeldItemModifiers(this.heldItemsCache, battleTimeSec);
    this.cachedHeldMods = computed;
    this.cachedHeldModsTime = battleTimeSec;
    return computed;
  }

  public getStat(key: StatKey): number {
    let val = this.calculatedStats[key] ?? 0;
    let hookMult = 1;
    if (this.battleHooks) {
      const ev: ModifyStatEvent = {
        unit: this,
        stat: key,
        multiplier: 1,
        battleTimeSec: this.lastBattleTimeSec,
      };
      this.battleHooks.emitModifyStat(ev);
      hookMult = ev.multiplier;
    } else {
      hookMult = this.getHeldModifiers().statMults[key as HeldItemStatKey] ?? 1;
    }

    if (key === "hp") return Math.max(1, Math.floor(val * hookMult));

    val *= stageMultiplier(this.statStages[key] ?? 0);
    val *= hookMult;
    if (key === "spe") {
      if (this.statusCondition === "PARALYSIS") {
        val *= 0.7;
      }
      return Math.max(1, Math.floor(val));
    }
    return Math.max(1, Math.floor(val));
  }

  public modifySpeedStage(delta: number, ctx: ArenaContext): void {
    this.modifyStatStage("spe", delta, ctx);
  }

  public modifyStatStage(
    stat: StatStageKey,
    delta: number,
    ctx: ArenaContext,
    source?: ArenaUnit
  ): void {
    if (this.estaDerrotado || delta === 0) return;
    const stageEv: BeforeStatStageEvent = {
      target: this,
      stat,
      delta,
      source,
      cancel: false,
    };
    ctx.hooks.emitBeforeStatStage(stageEv, ctx.hookCtx);
    if (stageEv.cancel) {
      if (stageEv.cancelLabel) {
        ctx.spawnFloatingText(this.x, this.y - 24, stageEv.cancelLabel, "#94a3b8");
      }
      ctx.playStatusVfx?.(this, "Protect_Blue");
      ctx.playSfx?.("DUN_Protect", 0.2);
      return;
    }

    const prev = this.statStages[stat] ?? 0;
    const next = Math.max(-6, Math.min(6, prev + delta));
    const meta = STAT_STAGE_META[stat];
    if (next === prev) {
      const capLabel = delta > 0 ? `${meta.label} MAX` : `${meta.label} MIN`;
      ctx.spawnFloatingText(this.x, this.y - 24, capLabel, "#94a3b8");
      return;
    }
    this.statStages[stat] = next;
    this.refreshStatStagesHud();
    const label = delta > 0 ? `${meta.label} +${delta}` : `${meta.label} ${delta}`;
    const color = delta > 0 ? meta.upColor : meta.downColor;
    ctx.spawnFloatingText(this.x, this.y - 24, label, color);
    ctx.playStatusVfx?.(this, meta.vfx);
    ctx.playSfx?.(delta > 0 ? "DUN_Stat_Up" : "DUN_Stat_Down", 0.2);
    if (stat === "spe") {
      ctx.onSpeedChanged?.();
    }
  }

  private refreshStatStagesHud(): void {
    if (!this.stagesRowEl) return;
    const keys: StatStageKey[] = ["atk", "def", "spa", "spd", "spe", "acc"];
    const active = keys.filter((k) => (this.statStages[k] ?? 0) !== 0);
    if (active.length === 0) {
      this.stagesRowEl.style.display = "none";
      this.stagesRowEl.innerHTML = "";
      return;
    }
    this.stagesRowEl.innerHTML = "";
    this.stagesRowEl.style.display = "flex";
    for (const k of active) {
      const val = this.statStages[k] ?? 0;
      const chip = document.createElement("span");
      chip.className = `unit-stage-chip ${val > 0 ? "is-buff" : "is-debuff"}`;
      chip.textContent = `${STAT_STAGE_META[k].label}${val > 0 ? `+${val}` : val}`;
      this.stagesRowEl.append(chip);
    }
  }

  public clearNegativeStatStages(ctx: ArenaContext): boolean {
    let cleared = false;
    let clearedSpeed = false;
    for (const key of Object.keys(this.statStages) as StatStageKey[]) {
      if ((this.statStages[key] ?? 0) < 0) {
        this.statStages[key] = 0;
        cleared = true;
        if (key === "spe") clearedSpeed = true;
      }
    }
    if (cleared) {
      this.refreshStatStagesHud();
    }
    if (clearedSpeed) {
      ctx.onSpeedChanged?.();
    }
    return cleared;
  }

  public resetAllStatStages(ctx: ArenaContext): boolean {
    let changed = false;
    let changedSpeed = false;
    for (const key of Object.keys(this.statStages) as StatStageKey[]) {
      if ((this.statStages[key] ?? 0) !== 0) {
        this.statStages[key] = 0;
        changed = true;
        if (key === "spe") changedSpeed = true;
      }
    }
    if (changed) {
      this.refreshStatStagesHud();
    }
    if (changedSpeed) {
      ctx.onSpeedChanged?.();
    }
    return changed;
  }

  public async loadVisuals(assets: AssetBridge): Promise<void> {
    this.lastAssetBridge = assets;
    await this.loadVisualsForDex(assets, this.transformedDexId ?? this.instanceData.dexId);
  }

  private async loadVisualsForDex(assets: AssetBridge, dexId: number): Promise<void> {
    const species = this.db.getPokemon(dexId) ?? this.instanceData.getSpecies(this.db);
    const variant = this.instanceData.isShiny ? "shiny" : "normal";
    this.animData = await assets.ensurePokemonLoaded(this.scene, species.sprite_id, variant);
    if (!this.scene || !this.active || !this.shadow?.scene || !this.sprite?.scene) return;

    if (this.animData) {
      const bossMult = this.isBoss ? 1.26 : 1;
      const shadowW =
        (this.animData.shadow_size === 2 ? 26 : this.animData.shadow_size === 0 ? 14 : 20) *
        bossMult;
      this.shadow.setSize(shadowW, Math.round(shadowW * 0.45));
      this.playAnim("Idle", this.facingDir);
      const idleEntry = this.animData.animations.Idle ?? this.animData.animations.Walk;
      if (idleEntry) {
        const texKey = spriteSheetKey(
          this.animData.sprite_id,
          this.animData.variant,
          idleEntry.Sheet
        );
        const tex = this.scene.textures.exists(texKey) ? this.scene.textures.get(texKey) : null;
        const source = (tex?.getSourceImage() as CanvasImageSource | null) ?? null;
        const bounds = measureOpaqueBoundsY(
          `${this.animData.sprite_id}:${idleEntry.Sheet}`,
          source,
          idleEntry.FrameWidth,
          idleEntry.FrameHeight
        );
        const idleShadowPair = idleEntry.ShadowOffsets?.[0]?.[0];
        const feetFromCenter = (bounds.bottomY + 1 - idleEntry.FrameHeight * 0.5) * bossMult;
        const spriteOffsetY = idleShadowPair
          ? Math.round(9 - idleShadowPair[1] * bossMult)
          : Math.min(Math.round(10 - feetFromCenter), Math.round(6 * bossMult));
        this.baseSpriteOffsetY = spriteOffsetY;
        this.sprite.setY(spriteOffsetY);
        this.syncShadowToAnimFrame(
          this.sprite.anims?.currentAnim ?? null,
          (this.sprite.anims?.currentFrame?.index ?? 1) - 1
        );

        const headTopY = spriteOffsetY + (bounds.topY - idleEntry.FrameHeight * 0.5) * bossMult;
        const clearance = this.isBoss ? 7 : 5;
        this.hudOffsetY = Math.max(14, Math.round(-headTopY) + clearance);
        this.lastHudX = Number.NaN;
        if (this.hudWorldW > 0 && this.hudWorldH > 0) {
          this.syncHudPosition(this.hudWorldW, this.hudWorldH);
        }
      }
    }
  }

  private syncShadowToAnimFrame(
    anim: Phaser.Animations.Animation | null,
    frameIdx: number
  ): void {
    if (!this.shadow?.scene) return;
    if (this.semiInvulnState !== "NONE") return;

    const bossMult = this.isBoss ? 1.26 : 1;
    const parts = anim?.key.split(":") ?? [];
    const animName = (parts[3] as EssentialAnimName | undefined) ?? "Idle";
    const dir = (parts[4] as Direction8 | undefined) ?? this.facingDir;

    const entry = this.animData?.animations[animName] ?? this.animData?.animations.Idle;
    const offsets = entry?.ShadowOffsets;
    if (!this.animData || !offsets || offsets.length === 0) {
      this.shadow.setPosition(0, 9);
      this.bossAura?.setPosition(0, 9);
      this.shinyAura?.setPosition(0, 9);
      return;
    }

    const dirIdx = Math.max(0, this.animData.direction_order.indexOf(dir));
    const dirRow = offsets[Math.min(dirIdx, offsets.length - 1)] ?? offsets[0];
    if (!dirRow || dirRow.length === 0) return;

    const pair = dirRow[Math.min(Math.max(0, frameIdx), dirRow.length - 1)] ?? dirRow[0];
    const sx = pair[0] * bossMult;
    const sy = this.baseSpriteOffsetY + pair[1] * bossMult;
    this.shadow.setPosition(sx, sy);
    this.bossAura?.setPosition(sx, sy);
    this.shinyAura?.setPosition(sx, sy);
  }

  public setRevealed(revealed: boolean): void {
    this.revealed = revealed;
    this.sprite.setVisible(revealed);
    this.shadow.setVisible(revealed);
    this.bossAura?.setVisible(revealed && !this.estaDerrotado);
    this.shinyAura?.setVisible(revealed && !this.estaDerrotado);
    if (this.hudEl) {
      this.hudEl.style.display = revealed && !this.estaDerrotado ? "flex" : "none";
    }
    if (this.qmarkEl) {
      this.qmarkEl.style.display = !revealed && !this.estaDerrotado ? "block" : "none";
    }
  }

  public setGridPosition(gx: number, gy: number): void {
    this.gridX = gx;
    this.gridY = gy;
    this.setPosition(gx * TILE_SIZE + TILE_SIZE / 2, gy * TILE_SIZE + TILE_SIZE / 2);
    this.setDepth(this.estaDerrotado ? 2 : 10 + gy);
  }

  public setBattleSpeedScale(refSpeed: number, carryOverHp?: number): void {
    this.statStages = { atk: 0, def: 0, spa: 0, spd: 0, spe: 0, acc: 0 };
    this.statusCondition = "NONE";
    this.flinched = false;
    this.toxicCounter = 0;
    this.isActing = false;
    this.statusTimeRemainingSec = 0;
    this.statusVfxPulseSec = 0;
    this.immobilizedSec = 0;
    this.statusTickTimerSec = 1.5;
    this.protectUntilSec = -1;
    this.counterUntilSec = -1;
    this.forcedTargetUnit = null;
    this.forcedTargetUntilSec = -1;
    this.destinyBondUntilSec = -1;
    this.perishRemainingSec = 0;
    this.perishBy = null;
    this.aquaRingRemainingSec = 0;
    this.aquaRingTickSec = 0;
    this.leechSeedBy = null;
    this.leechSeedRemainingSec = 0;
    this.leechSeedTickSec = 0;
    this.leechSeedDrainPct = 0.1;
    this.boundBy = null;
    this.forcedTargetUnit = null;
    this.forcedTargetUntilSec = -1;
    this.destinyBondUntilSec = -1;
    this.perishRemainingSec = 0;
    this.perishBy = null;
    this.aquaRingRemainingSec = 0;
    this.boundMoveName = "";
    this.boundRemainingSec = 0;
    this.boundTickSec = 0;
    this.semiInvulnState = "NONE";
    this.scene?.tweens?.killTweensOf([this.sprite, this.shadow]);
    this.sprite?.setY(this.baseSpriteOffsetY);
    this.isOccludedFront = false;
    this.sprite?.setAlpha(1);
    this.shadow?.setScale(1, 1);
    this.shadow?.setAlpha(1);
    this.syncShadowToAnimFrame(
      this.sprite?.anims?.currentAnim ?? null,
      (this.sprite?.anims?.currentFrame?.index ?? 1) - 1
    );
    this.lastBattleTimeSec = 0;
    this.spentHeldTemplateIds.clear();
    this.statsDanoCausado = 0;
    this.statsDanoCurado = 0;
    this.statsDanoRecebido = 0;
    this.statsDanoMitigado = 0;
    this.statsAtaquesRealizados = 0;
    this.statsTempoVivo = 0;
    this.statsDanoFisico = 0;
    this.statsDanoEspecial = 0;
    this.statsDanoIndireto = 0;
    this.statsDanoBasico = 0;
    this.statsDanoUltimate = 0;
    this.statsDanoOutros = 0;
    this.statsRecebidoFisico = 0;
    this.statsRecebidoEspecial = 0;
    this.statsRecebidoIndireto = 0;
    this.killedBy = null;
    this.transformedDexId = null;
    if (this.hudEl) {
      this.hudEl.dataset.species = this.instanceData.getSpecies(this.db).name;
      this.hudEl.dataset.dexId = String(this.instanceData.dexId);
    }
    this.transformedAbility = null;
    this.basicMoveOverride = null;
    this.ultimateSpec = getSpeciesUltimate(this.instanceData.dexId, this.db);
    this.maxEnergy = this.ultimateSpec.manaCost;
    this.currentEnergy = 0;
    this.referenceBattleSpeed = Math.max(1, refSpeed);
    this.calculatedStats = this.instanceData.getCalculatedStats(this.db);
    this.maxHp = this.getStat("hp");
    this.currentHp =
      carryOverHp !== undefined && carryOverHp > 0
        ? Math.min(this.maxHp, Math.round(carryOverHp))
        : this.maxHp;
    const rate = this.getSpeedRate();
    this.attackCooldownSec = 0.15 / rate;
    this.moveCooldownSec = 0.12 / rate;
    this.refreshHpBar();
    this.refreshEnergyBar();
    this.refreshHeldItemHud();
    this.refreshStatStagesHud();
  }

  public refreshEnergyBar(): void {
    if (!this.energyFillEl) return;
    const ratio = Math.max(0, Math.min(1, this.currentEnergy / Math.max(1, this.maxEnergy)));
    const isFull = ratio >= 1;
    this.energyFillEl.style.width = `${(ratio * 100).toFixed(1)}%`;
    this.energyFillEl.classList.toggle("is-full", isFull);
    this.energyWrapEl?.classList.toggle("is-full", isFull);
  }

  public gainEnergy(rawAmount: number, isBasicAttack: boolean): void {
    if (this.estaDerrotado || rawAmount <= 0) return;
    const mods = this.getHeldModifiers(this.lastBattleTimeSec);
    const base = rawAmount + (isBasicAttack ? mods.energyFlatOnAttack : 0);
    const gained = Math.max(1, Math.round(base * (1 + mods.energyGainPct)));
    this.currentEnergy = Math.min(this.maxEnergy, this.currentEnergy + gained);
    this.refreshEnergyBar();
  }

  public updateBattleSpeedScale(refSpeed: number): void {
    this.referenceBattleSpeed = Math.max(1, refSpeed);
  }

  private getSpeedRate(): number {
    const speed = this.getStat("spe");
    const ref = Math.max(1, this.referenceBattleSpeed);
    const ratio = Math.max(0.1, speed / ref);
    return Math.max(0.6, Math.min(1.85, Math.pow(ratio, 0.42)));
  }

  private getMoveIntervalSec(): number {
    return Math.max(0.22, 0.48 / this.getSpeedRate());
  }

  private getMoveCooldownMultiplier(move: PmdoMove, ctx?: ArenaContext): number {
    const weather = ctx?.getWeather?.() ?? "NONE";
    if ((move.slug === "solar_beam" || move.slug === "solar_blade") && weather === "SUN") {
      return 0.5;
    }
    if (move.slug === "electro_shot" && weather === "RAIN") {
      return 0.5;
    }
    return 1.0;
  }

  private getAttackIntervalSec(move: PmdoMove, ctx?: ArenaContext): number {
    const mult = this.getMoveCooldownMultiplier(move, ctx);
    return Math.max(0.35, (this.db.getMoveCooldownSec(move) / this.getSpeedRate()) * mult);
  }

  public tickTimers(dtSec: number, ctx: ArenaContext): void {
    if (this.estaDerrotado) return;
    this.lastBattleTimeSec = ctx.getBattleTime?.() ?? this.lastBattleTimeSec;

    const airDur = this.getHeldModifiers(this.lastBattleTimeSec).airBalloonDurationSec;
    if (
      airDur > 0 &&
      this.lastBattleTimeSec > airDur &&
      !this.spentHeldTemplateIds.has("air_balloon")
    ) {
      this.markHeldItemSpent("air_balloon");
    }

    if (this.immobilizedSec > 0) {
      this.immobilizedSec = Math.max(0, this.immobilizedSec - dtSec);
    }

    if (this.aquaRingRemainingSec > 0 && !this.estaDerrotado) {
      this.aquaRingRemainingSec -= dtSec;
      this.aquaRingTickSec -= dtSec;
      if (this.aquaRingTickSec <= 0 && this.aquaRingRemainingSec >= 0) {
        this.aquaRingTickSec += 1.5;
        if (this.currentHp < this.maxHp) {
          const heal = Math.max(1, Math.round(this.maxHp * this.aquaRingPct));
          this.healHp(heal, ctx, { label: `+${heal}`, color: "#38bdf8", vfx: "Stat_Green_Ring" });
        }
      }
    }

    if (this.perishRemainingSec > 0 && !this.estaDerrotado) {
      this.perishRemainingSec -= dtSec;
      if (this.perishRemainingSec <= 0) {
        const caster = this.perishBy;
        this.perishBy = null;
        const pct = this.isBoss ? 0.2 : 0.45;
        const dmg = Math.max(1, Math.round(this.maxHp * pct));
        const casterDex = caster ? caster.transformedDexId ?? caster.instanceData.dexId : undefined;
        const casterName =
          caster && casterDex !== undefined
            ? caster.db.getPokemon(casterDex)?.name ?? caster.instanceData.getSpecies(caster.db).name
            : "Perish Song";
        const dealt = this.dealDirectDamage(dmg, ctx, {
          labelPrefix: "🎵 -",
          color: "#c084fc",
          vfx: "Dark_Pulse",
          allowLethalHook: true,
          sourceName: casterName,
          moveName: "Perish Song",
        });
        if (dealt > 0 && caster && !caster.estaDerrotado) {
          caster.statsDanoCausado += dealt;
          caster.statsDanoUltimate += dealt;
        }
      }
    }

    if (this.leechSeedRemainingSec > 0) {
      this.leechSeedRemainingSec -= dtSec;
      this.leechSeedTickSec -= dtSec;
      if (this.leechSeedTickSec <= 0 && this.leechSeedRemainingSec >= 0) {
        this.leechSeedTickSec += 2.0;
        const seeder = this.leechSeedBy;
        if (seeder && !seeder.estaDerrotado) {
          const seederDex = seeder.transformedDexId ?? seeder.instanceData.dexId;
          const seederName =
            seeder.db.getPokemon(seederDex)?.name ??
            seeder.instanceData.getSpecies(seeder.db).name;
          const drainAmt = Math.max(1, Math.round(this.maxHp * this.leechSeedDrainPct));
          const dealt = this.dealDirectDamage(drainAmt, ctx, {
            labelPrefix: "🌱 -",
            color: "#4ade80",
            vfx: "Stat_Green_Ring",
            isIndirect: true,
            sourceName: seederName,
            moveName: "Leech Seed",
          });
          if (dealt > 0 && !seeder.estaDerrotado) {
            seeder.statsDanoCausado += dealt;
            seeder.statsDanoIndireto += dealt;
            seeder.statsDanoUltimate += dealt;
            seeder.healHp(dealt, ctx, { color: "#4ade80" });
          }
        } else {
          this.leechSeedRemainingSec = 0;
          this.leechSeedBy = null;
        }
      }
      if (this.leechSeedRemainingSec <= 0) {
        this.leechSeedBy = null;
      }
    }

    if (this.boundRemainingSec > 0 && !this.estaDerrotado) {
      this.boundRemainingSec -= dtSec;
      this.boundTickSec -= dtSec;
      if (this.boundTickSec <= 0 && this.boundRemainingSec >= 0) {
        this.boundTickSec += 1.5;
        const binder = this.boundBy;
        const binderDex = binder ? binder.transformedDexId ?? binder.instanceData.dexId : undefined;
        const binderName =
          (binderDex !== undefined ? binder?.db.getPokemon(binderDex)?.name : undefined) ??
          "Efeito";
        const trapDmg = Math.max(1, Math.round(this.maxHp / 12));
        const dealt = this.dealDirectDamage(trapDmg, ctx, {
          labelPrefix: "⛓️ -",
          color: "#fb923c",
          isIndirect: true,
          sourceName: binderName,
          moveName: this.boundMoveName || "Armadilha",
        });
        if (dealt > 0 && binder && !binder.estaDerrotado) {
          binder.statsDanoCausado += dealt;
          binder.statsDanoIndireto += dealt;
        }
      }
      if (this.boundRemainingSec <= 0) {
        this.boundBy = null;
        this.boundMoveName = "";
      }
    }

    if (this.statusCondition === "SLEEP" || this.statusCondition === "FREEZE") {
      this.statusTimeRemainingSec -= dtSec;
      this.statusVfxPulseSec -= dtSec;
      if (this.statusVfxPulseSec <= 0 && this.statusTimeRemainingSec > 0) {
        this.statusVfxPulseSec = 1.0;
        const sigla = this.statusCondition === "SLEEP" ? "SLP" : "FRZ";
        ctx.spawnFloatingText(
          this.x,
          this.y - 22,
          sigla,
          this.statusCondition === "SLEEP" ? "#3498db" : "#9be2f5"
        );
        ctx.playStatusVfx?.(this, this.statusCondition === "SLEEP" ? "Sleep_Z" : "Ice_Pieces");
      }
      if (this.statusTimeRemainingSec <= 0) {
        this.applyStatus("NONE", ctx);
      }
    } else {
      if (this.statusCondition === "CONFUSION") {
        this.statusTimeRemainingSec -= dtSec;
        if (this.statusTimeRemainingSec <= 0) {
          this.applyStatus("NONE", ctx);
        }
      }
      if (!this.isActing) {
        if (this.attackCooldownSec > 0) {
          this.attackCooldownSec = Math.max(0, this.attackCooldownSec - dtSec);
        }
        if (this.moveCooldownSec > 0) {
          this.moveCooldownSec = Math.max(0, this.moveCooldownSec - dtSec);
        }
      }
    }

    this.statusTickTimerSec -= dtSec;
    if (this.statusTickTimerSec <= 0) {
      this.statusTickTimerSec += 1.5;
      this.processStatusTick(ctx);
    }
  }

  public isReadyToPlan(): boolean {
    return (
      !this.estaDerrotado &&
      !this.isActing &&
      this.statusCondition !== "SLEEP" &&
      this.statusCondition !== "FREEZE" &&
      (this.attackCooldownSec <= 0 || this.moveCooldownSec <= 0)
    );
  }

  public playAnim(name: EssentialAnimName, dir: Direction8 = this.facingDir): void {
    if (!this.animData || !this.revealed) return;
    const key = animKey(this.animData.sprite_id, this.animData.variant, name, dir);
    if (this.scene.anims.exists(key)) {
      if (this.sprite.anims.currentAnim?.key !== key || !this.sprite.anims.isPlaying) {
        this.sprite.play(key);
      }
    }
  }

  public refreshHpBar(): void {
    const ratio = Math.max(0, Math.min(1, this.currentHp / Math.max(1, this.maxHp)));
    const pctStr = `${(ratio * 100).toFixed(2)}%`;
    if (this.hpFillEl) {
      this.hpFillEl.style.width = pctStr;
    }
    if (this.hpGhostEl) {
      this.hpGhostEl.style.width = pctStr;
    }
    if (this.hpTextEl) {
      this.hpTextEl.textContent = `${Math.max(0, Math.round(this.currentHp))}/${Math.round(this.maxHp)}`;
    }
    if (this.statusEl) {
      const st = STATUS_STYLE[this.statusCondition];
      if (this.statusCondition !== "NONE" && st) {
        this.statusEl.style.display = "inline-block";
        this.statusEl.style.background = st.bg;
        this.statusEl.textContent = st.abbr;
      } else {
        this.statusEl.style.display = "none";
        this.statusEl.textContent = "";
      }
    }
  }

  public planAction(ctx: ArenaContext): ActionPlan {
    if (
      this.estaDerrotado ||
      this.isActing ||
      this.statusCondition === "SLEEP" ||
      this.statusCondition === "FREEZE"
    ) {
      return { executor: this, type: "wait", startPos: { x: this.gridX, y: this.gridY } };
    }
    this.lastBattleTimeSec = ctx.getBattleTime?.() ?? 0;
    if (this.counterUntilSec > this.lastBattleTimeSec) {
      return { executor: this, type: "wait", startPos: { x: this.gridX, y: this.gridY } };
    }

    if (this.attackCooldownSec > 0 && this.moveCooldownSec > 0) {
      return { executor: this, type: "wait", startPos: { x: this.gridX, y: this.gridY } };
    }

    const move = this.getActiveBasicMove();

    if (this.flinched) {
      this.flinched = false;
      ctx.spawnFloatingText(this.x, this.y - 22, "RECUOU", "#94a3b8");
      this.attackCooldownSec = Math.max(this.attackCooldownSec, this.getAttackIntervalSec(move, ctx) * 0.5);
      this.moveCooldownSec = Math.max(this.moveCooldownSec, this.getMoveIntervalSec() * 0.5);
      return { executor: this, type: "wait", startPos: { x: this.gridX, y: this.gridY } };
    }

    if (
      this.forcedTargetUnit &&
      !this.forcedTargetUnit.estaDerrotado &&
      this.forcedTargetUntilSec > this.lastBattleTimeSec
    ) {
      this.targetEnemy = this.forcedTargetUnit;
    } else if (!this.targetEnemy || this.targetEnemy.estaDerrotado) {
      this.findNearestEnemy(ctx);
    }
    if (!this.targetEnemy) {
      return { executor: this, type: "wait", startPos: { x: this.gridX, y: this.gridY } };
    }

    const rollParalysisSkip = (forAttack: boolean): boolean => {
      if (this.statusCondition !== "PARALYSIS" || ctx.rng.next() >= 0.15) return false;
      ctx.spawnFloatingText(this.x, this.y - 22, "PAR", "#f1c40f");
      ctx.playStatusVfx?.(this, "Lightning");
      if (forAttack) {
        this.attackCooldownSec = Math.max(0.5, this.getAttackIntervalSec(move, ctx) * 0.65);
      } else {
        this.moveCooldownSec = Math.max(0.45, this.getMoveIntervalSec());
      }
      return true;
    };

    // Ditto Godot-style Transform: must walk into melee range (1 tile) before transforming
    if (this.instanceData.dexId === 132 && this.transformedDexId === null) {
      const candidates = ctx
        .getEnemiesOf(this)
        .filter((e) => !e.estaDerrotado && !(e.instanceData.dexId === 132 && !e.isTransformed))
        .sort(
          (a, b) =>
            (a.gridX - this.gridX) ** 2 +
            (a.gridY - this.gridY) ** 2 -
            ((b.gridX - this.gridX) ** 2 + (b.gridY - this.gridY) ** 2)
        );
      if (candidates.length > 0) {
        const copyTarget = candidates[0];
        this.targetEnemy = copyTarget;
        const cheb = Math.max(
          Math.abs(copyTarget.gridX - this.gridX),
          Math.abs(copyTarget.gridY - this.gridY)
        );
        if (cheb <= 1) {
          if (this.attackCooldownSec <= 0) {
            if (rollParalysisSkip(true)) {
              return { executor: this, type: "wait", startPos: { x: this.gridX, y: this.gridY } };
            }
            return {
              executor: this,
              type: "transform",
              startPos: { x: this.gridX, y: this.gridY },
              target: copyTarget,
            };
          }
          return { executor: this, type: "wait", startPos: { x: this.gridX, y: this.gridY } };
        }

        if (this.moveCooldownSec <= 0 && this.immobilizedSec <= 0) {
          if (rollParalysisSkip(false)) {
            return { executor: this, type: "wait", startPos: { x: this.gridX, y: this.gridY } };
          }
          const bestMelee = this.findBestAttackPosition(copyTarget, this.db.getMove("tackle"), ctx);
          if (bestMelee) {
            const path = ctx.findPath({ x: this.gridX, y: this.gridY }, bestMelee.tile);
            if (path.length > 1) {
              return {
                executor: this,
                type: "move",
                startPos: { x: this.gridX, y: this.gridY },
                path,
                target: copyTarget,
              };
            }
          }
        }
        return { executor: this, type: "wait", startPos: { x: this.gridX, y: this.gridY } };
      }
    }

    // Ultimate dispatch when energy bar is full
    if (this.currentEnergy >= this.maxEnergy && this.attackCooldownSec <= 0) {
      const ult = this.ultimateSpec ?? getSpeciesUltimate(this.instanceData.dexId, this.db);
      const ultMove = this.db.getMove(ult.moveSlug);
      let ultReady = false;
      if (
        ult.kind === "weather" ||
        ult.kind === "buff_self" ||
        ult.kind === "buff_team" ||
        ult.kind === "protect" ||
        ult.kind === "counter" ||
        ult.kind === "taunt_aura" ||
        ult.kind === "destiny_bond" ||
        ult.kind === "haze" ||
        ult.kind === "perish_song"
      ) {
        ultReady = true;
      } else if (ult.kind === "pain_split") {
        const foes = ctx.getEnemiesOf(this).filter((e) => !e.estaDerrotado);
        ultReady = foes.length > 0;
      } else if (ult.kind === "heal_self") {
        ultReady = this.currentHp < this.maxHp * 0.8;
      } else if (ult.kind === "heal_ally") {
        const allies = ctx.getAlliesOf?.(this) ?? [this];
        if (ult.teamHeal) {
          const rad = ult.auraRadius ?? 99;
          ultReady = allies.some(
            (a) =>
              !a.estaDerrotado &&
              Math.max(Math.abs(a.gridX - this.gridX), Math.abs(a.gridY - this.gridY)) <= rad &&
              a.currentHp < a.maxHp * 0.9
          );
        } else {
          const estHeal = Math.max(1, Math.round(this.maxHp * (ult.healPct ?? 0.38)));
          ultReady = pickBestHealAlly(allies, estHeal) !== null;
        }
      } else if (ult.kind === "damage" || ult.kind === "status_enemy") {
        const pickedTarget = this.pickUltimateEnemyTarget(ult, ultMove, ctx);
        if (pickedTarget) {
          if (rollParalysisSkip(true)) {
            return { executor: this, type: "wait", startPos: { x: this.gridX, y: this.gridY } };
          }
          return {
            executor: this,
            type: "ultimate",
            startPos: { x: this.gridX, y: this.gridY },
            target: pickedTarget,
            move: ultMove,
            ultimate: ult,
          };
        }
      }

      if (ultReady) {
        if (rollParalysisSkip(true)) {
          return { executor: this, type: "wait", startPos: { x: this.gridX, y: this.gridY } };
        }
        return {
          executor: this,
          type: "ultimate",
          startPos: { x: this.gridX, y: this.gridY },
          target: this.targetEnemy ?? undefined,
          move: ultMove,
          ultimate: ult,
        };
      }
    }

    if (
      this.db.isTargetInMoveRange(
        this.gridX,
        this.gridY,
        this.targetEnemy.gridX,
        this.targetEnemy.gridY,
        move
      )
    ) {
      if (this.attackCooldownSec <= 0) {
        if (rollParalysisSkip(true)) {
          return { executor: this, type: "wait", startPos: { x: this.gridX, y: this.gridY } };
        }

        if (this.statusCondition === "CONFUSION" && ctx.rng.next() < 0.33) {
          ctx.spawnFloatingText(this.x, this.y - 22, "CONFUSO", "#c084fc");
          ctx.playStatusVfx?.(this, "Confuse_Ray");
          const confusionMove: PmdoMove = {
            ...move,
            slug: "__confusion__",
            name: "Confusion",
            type: "__TYPELESS__",
            category: "Physical",
            base_power: 40,
            accuracy: -1,
          };
          const selfRes = calculateDamage(this, this, confusionMove, ctx.rng, { preventCrit: true });
          this.applyDamageResult(selfRes, ctx);
          this.applyCooldown(move, ctx);
          return { executor: this, type: "wait", startPos: { x: this.gridX, y: this.gridY } };
        }

        const curSim = this.simulateHitAt({ x: this.gridX, y: this.gridY }, this.targetEnemy, move, ctx);
        const curTactical = curSim.hitEnemiesCount * 35 - curSim.hitAlliesCount * 50;
        if (
          ((moveHasFriendlyFire(move) && curSim.hitAlliesCount > 0) || curSim.hitEnemiesCount === 0) &&
          this.immobilizedSec <= 0 &&
          this.moveCooldownSec <= 0
        ) {
          const better = this.findBestAttackPosition(this.targetEnemy, move, ctx);
          if (better && better.tacticalScore > curTactical) {
            const repositionPath = ctx.findPath({ x: this.gridX, y: this.gridY }, better.tile);
            if (repositionPath.length > 1 && repositionPath.length <= 4) {
              return {
                executor: this,
                type: "move",
                startPos: { x: this.gridX, y: this.gridY },
                path: repositionPath,
              };
            }
          }
        }

        const eff = ctx.db.getMoveEffect(move.slug);
        const hits = Math.max(1, eff?.hits ?? move.number_of_hits ?? 1);
        const dmg = hits === 1 ? this.computeDamageForMove(this.targetEnemy, move, ctx) : undefined;
        return {
          executor: this,
          type: "attack",
          startPos: { x: this.gridX, y: this.gridY },
          target: this.targetEnemy,
          move,
          precomputedDamage: dmg,
        };
      }
      return { executor: this, type: "wait", startPos: { x: this.gridX, y: this.gridY } };
    }

    if (this.moveCooldownSec > 0) {
      return { executor: this, type: "wait", startPos: { x: this.gridX, y: this.gridY } };
    }

    if (this.immobilizedSec > 0) {
      ctx.spawnFloatingText(this.x, this.y - 22, "PRESO", "#cbd5e1");
      this.moveCooldownSec = this.getMoveIntervalSec();
      return { executor: this, type: "wait", startPos: { x: this.gridX, y: this.gridY } };
    }

    if (rollParalysisSkip(false)) {
      return { executor: this, type: "wait", startPos: { x: this.gridX, y: this.gridY } };
    }

    const bestPos = this.findBestAttackPosition(this.targetEnemy, move, ctx);
    if (bestPos) {
      const path = ctx.findPath({ x: this.gridX, y: this.gridY }, bestPos.tile);
      if (path.length > 1) {
        return {
          executor: this,
          type: "move",
          startPos: { x: this.gridX, y: this.gridY },
          path,
        };
      }
    }

    return { executor: this, type: "wait", startPos: { x: this.gridX, y: this.gridY } };
  }

  private simulateHitAt(
    pos: GridPoint,
    target: ArenaUnit,
    move: PmdoMove,
    ctx: ArenaContext
  ): ResolvedMoveHit {
    return resolveMoveHitbox({
      attacker: this,
      attackerPos: pos,
      primaryTarget: target,
      move,
      spec: this.db.getMoveGridRange(move),
      allUnits: ctx.getAllUnits(),
      isWalkable: ctx.isWalkable,
      isProjectilePassable: ctx.isProjectilePassable,
      gridWidth: ctx.gridWidth,
      gridHeight: ctx.gridHeight,
      battleTimeSec: ctx.getBattleTime?.() ?? this.lastBattleTimeSec,
    });
  }

  private findNearestEnemy(ctx: ArenaContext): void {
    const enemies = ctx.getEnemiesOf(this).filter((e) => !e.estaDerrotado);
    const move = this.getActiveBasicMove();

    let chosen: ArenaUnit | null = null;
    let bestSq = Infinity;
    for (const enemy of enemies) {
      if (this.db.isTargetInMoveRange(this.gridX, this.gridY, enemy.gridX, enemy.gridY, move)) {
        const d2 = (enemy.gridX - this.gridX) ** 2 + (enemy.gridY - this.gridY) ** 2;
        if (d2 < bestSq) {
          bestSq = d2;
          chosen = enemy;
        }
      }
    }
    if (chosen) {
      this.targetEnemy = chosen;
      return;
    }

    let bestPathLen = Infinity;
    for (const enemy of enemies) {
      const path = ctx.findPath({ x: this.gridX, y: this.gridY }, { x: enemy.gridX, y: enemy.gridY });
      if (path.length > 0 && path.length < bestPathLen) {
        bestPathLen = path.length;
        chosen = enemy;
      }
    }
    this.targetEnemy = chosen;
  }

  private findLivingEnemyInRange(move: PmdoMove, ctx: ArenaContext): ArenaUnit | null {
    const enemies = ctx.getEnemiesOf(this).filter((e) => !e.estaDerrotado);
    let best: ArenaUnit | null = null;
    let bestSq = Infinity;
    for (const enemy of enemies) {
      if (!ctx.db.isTargetInMoveRange(this.gridX, this.gridY, enemy.gridX, enemy.gridY, move)) {
        continue;
      }
      const d2 = (enemy.gridX - this.gridX) ** 2 + (enemy.gridY - this.gridY) ** 2;
      if (d2 < bestSq) {
        bestSq = d2;
        best = enemy;
      }
    }
    return best;
  }

  private pickUltimateEnemyTarget(
    ult: UltimateSpec,
    ultMove: PmdoMove,
    ctx: ArenaContext
  ): ArenaUnit | null {
    const basicMove = this.getActiveBasicMove();
    const ultSpec = this.db.getMoveGridRange(ultMove);
    const isDashDive = ultMove.pmdo_hitbox.action_type === "DashAction" && ult.targetMode === "farthest";
    const effRange = isDashDive
      ? Math.max(4, ultSpec.maxDist + 2)
      : Math.max(1, ultSpec.maxDist + ult.extraRadius);

    const candidates = ctx.getEnemiesOf(this).filter((e) => {
      if (e.estaDerrotado) return false;
      if (isDashDive) {
        const cheb = Math.max(Math.abs(e.gridX - this.gridX), Math.abs(e.gridY - this.gridY));
        return cheb <= effRange;
      }
      if (ultSpec.isRoomOrFloor || ultMove.range === "AROUND") {
        const cheb = Math.max(Math.abs(e.gridX - this.gridX), Math.abs(e.gridY - this.gridY));
        return cheb <= effRange;
      }
      return (
        this.db.isTargetInMoveRange(this.gridX, this.gridY, e.gridX, e.gridY, ultMove) ||
        this.db.isTargetInMoveRange(this.gridX, this.gridY, e.gridX, e.gridY, basicMove)
      );
    });
    if (candidates.length === 0) return null;

    const d2 = (e: ArenaUnit) => (e.gridX - this.gridX) ** 2 + (e.gridY - this.gridY) ** 2;

    switch (ult.targetMode) {
      case "highest_hp":
        return [...candidates].sort((a, b) =>
          b.currentHp !== a.currentHp ? b.currentHp - a.currentHp : d2(a) - d2(b)
        )[0];
      case "farthest":
        return [...candidates].sort((a, b) => d2(b) - d2(a))[0];
      default:
        if (this.targetEnemy && candidates.includes(this.targetEnemy)) {
          return this.targetEnemy;
        }
        return [...candidates].sort((a, b) => d2(a) - d2(b))[0];
    }
  }

  private findBestAttackPosition(
    target: ArenaUnit,
    move: PmdoMove,
    ctx: ArenaContext
  ): { tile: GridPoint; tacticalScore: number } | null {
    const spec = this.db.getMoveGridRange(move);
    const r = Math.max(1, spec.maxDist);
    const minX = Math.max(0, target.gridX - r);
    const maxX = Math.min(ctx.gridWidth - 1, target.gridX + r);
    const minY = Math.max(0, target.gridY - r);
    const maxY = Math.min(ctx.gridHeight - 1, target.gridY + r);

    const candidates: Array<{ x: number; y: number; dist: number }> = [];
    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        if (!ctx.isWalkable(x, y) || ctx.getUnitAt(x, y) !== null || ctx.isTileReserved?.(x, y)) {
          continue;
        }
        if (!this.db.isTargetInMoveRange(x, y, target.gridX, target.gridY, move)) continue;
        const dist = Math.abs(x - this.gridX) + Math.abs(y - this.gridY);
        candidates.push({ x, y, dist });
      }
    }
    if (candidates.length === 0) return null;

    candidates.sort((a, b) => a.dist - b.dist);
    const limit = Math.min(candidates.length, 24);

    let best: GridPoint | null = null;
    let bestTotalScore = -Infinity;
    let bestTacticalScore = -Infinity;

    for (let i = 0; i < limit; i++) {
      const cand = candidates[i];
      const path = ctx.findPath({ x: this.gridX, y: this.gridY }, { x: cand.x, y: cand.y });
      if (path.length <= 0) continue;

      const sim = this.simulateHitAt({ x: cand.x, y: cand.y }, target, move, ctx);
      if (sim.hitEnemiesCount === 0 && move.pmdo_hitbox.action_type !== "ThrowAction") {
        continue;
      }
      const tacticalScore = sim.hitEnemiesCount * 35 - sim.hitAlliesCount * 50;
      const totalScore = tacticalScore - path.length * 4;
      if (totalScore > bestTotalScore) {
        bestTotalScore = totalScore;
        bestTacticalScore = tacticalScore;
        best = { x: cand.x, y: cand.y };
      }
    }
    return best ? { tile: best, tacticalScore: bestTacticalScore } : null;
  }

  public async executeAction(plan: ActionPlan, ctx: ArenaContext): Promise<void> {
    if (plan.type === "wait" || this.isActing || this.estaDerrotado) return;
    this.isActing = true;
    try {
      await this.executeActionInternal(plan, ctx);
    } finally {
      this.isActing = false;
    }
  }

  private async executeTransform(target: ArenaUnit, ctx: ArenaContext): Promise<void> {
    if (this.estaDerrotado || !target || target.estaDerrotado) return;
    this.facingDir = vectorToDirection8(target.gridX - this.gridX, target.gridY - this.gridY);

    const copyDexId = target.transformedDexId ?? target.instanceData.dexId;
    const copySpecies = this.db.getPokemon(copyDexId);
    this.transformedDexId = copyDexId;
    if (this.hudEl && copySpecies) {
      this.hudEl.dataset.species = copySpecies.name;
      this.hudEl.dataset.dexId = String(copyDexId);
    }
    this.transformedAbility = target.ability;

    // Copy calculated stats except own HP (exact Godot Transform rule)
    const ownMaxHpStat = this.calculatedStats.hp;
    this.calculatedStats = { ...target.calculatedStats, hp: ownMaxHpStat };

    const copiedBasic = target.getActiveBasicMove();
    this.basicMoveOverride = copiedBasic;
    this.ultimateSpec = target.ultimateSpec;
    this.maxEnergy = target.maxEnergy;
    this.currentEnergy = Math.min(this.currentEnergy, this.maxEnergy);
    this.refreshEnergyBar();

    ctx.spawnFloatingText(this.x, this.y - 32, "TRANSFORMOU!", "#e879f9");
    ctx.playStatusVfx?.(this, "Stat_Purple_Ring");
    ctx.playSfx?.("DUN_Status", 0.28);

    const assets = this.lastAssetBridge ?? ctx.assets;
    if (assets) {
      this.lastAssetBridge = assets;
      void assets.preloadMoveAssets(this.scene, this.db, copiedBasic);
      void assets.preloadMoveAssets(this.scene, this.db, this.db.getMove(this.ultimateSpec.moveSlug));
      await this.loadVisualsForDex(assets, copyDexId);
    }

    ctx.onSpeedChanged?.();
    const rate = this.getSpeedRate();
    this.attackCooldownSec = 0.45 / rate;
    this.moveCooldownSec = 0.3 / rate;
  }

  private async executeActionInternal(plan: ActionPlan, ctx: ArenaContext): Promise<void> {
    if (plan.type === "transform" && plan.target) {
      await this.executeTransform(plan.target, ctx);
      return;
    }

    if (plan.type === "move" && plan.path && plan.path.length > 1) {
      this.moveCooldownSec = this.getMoveIntervalSec();
      const next = plan.path[1];
      this.facingDir = vectorToDirection8(next.x - this.gridX, next.y - this.gridY);
      this.gridX = next.x;
      this.gridY = next.y;
      this.setDepth(10 + next.y);
      this.playAnim("Walk", this.facingDir);

      await new Promise<void>((resolve) => {
        if (!this.scene || !this.active) {
          resolve();
          return;
        }
        this.scene.tweens.add({
          targets: this,
          x: next.x * TILE_SIZE + TILE_SIZE / 2,
          y: next.y * TILE_SIZE + TILE_SIZE / 2,
          duration: Math.max(40, MOVE_ANIM_DURATION_MS / ctx.speedMult),
          ease: "Linear",
          onComplete: () => resolve(),
        });
      });

      if (!this.estaDerrotado && this.scene && this.active) {
        this.playAnim("Idle", this.facingDir);
      }
      return;
    }

    if (plan.type === "attack" && plan.target && plan.move) {
      let currentTarget: ArenaUnit = plan.target;
      const move = plan.move;
      if (currentTarget.estaDerrotado) return;

      const MAX_CHAIN_CASTS = 5;
      for (let castIndex = 0; castIndex < MAX_CHAIN_CASTS; castIndex++) {
        if (this.estaDerrotado || currentTarget.estaDerrotado) break;

        this.facingDir = vectorToDirection8(
          currentTarget.gridX - this.gridX,
          currentTarget.gridY - this.gridY
        );
        const animKind: EssentialAnimName =
          move.category === "Special" && this.animData?.animations.Special ? "Special" : "Attack";

        // Accuracy check when lowered via Mud-Slap / Octazooka / Night Daze etc.
        const isSureHit =
          move.accuracy === -1 ||
          this.ability === "No Guard" ||
          currentTarget.ability === "No Guard" ||
          this.ability === "Keen Eye";
        const accStage = this.statStages.acc ?? 0;
        if (!isSureHit && accStage < 0) {
          const hitProb = Math.max(0.45, 3 / (3 - accStage));
          if (ctx.rng.next() > hitProb) {
            await this.playAttackAndHit(animKind, ctx, async () => {
              ctx.spawnFloatingText(currentTarget.x, currentTarget.y - 24, "ERROU!", "#94a3b8");
            });
            break;
          }
        }

        if (castIndex === 0) {
          const pre = await this.runPreStrikePhase(move, ctx);
          if (pre === "cancelled") {
            break;
          }
          if (this.estaDerrotado || currentTarget.estaDerrotado) break;
        }

        if (DELAYED_MOVE_SLUGS.has(move.slug)) {
          this.scheduleDelayedMoveStrike(currentTarget, move, ctx, 1, false);
          this.gainEnergy(8 + this.db.getMoveCooldownTicks(move), true);
          break;
        }

        const eff = ctx.db.getMoveEffect(move.slug);
        const totalHits = Math.max(1, eff?.hits ?? move.number_of_hits ?? 1);
        let totalDealt = 0;
        let executedHits = 0;
        const dealtByTarget = new Map<ArenaUnit, number>();

        for (let hitIdx = 0; hitIdx < totalHits; hitIdx++) {
          if (this.estaDerrotado || currentTarget.estaDerrotado) break;

          const resolved = this.simulateHitAt(
            { x: this.gridX, y: this.gridY },
            currentTarget,
            move,
            ctx
          );
          const hitUnits = (
            resolved.targets.length > 0
              ? resolved.targets
              : move.pmdo_hitbox.action_type === "ThrowAction" ||
                  move.pmdo_hitbox.action_type === "AttackAction"
                ? [currentTarget]
                : []
          ) as ArenaUnit[];

          if (hitIdx === 0 && resolved.dashDestination && move.category === "Physical") {
            const dest = resolved.dashDestination;
            if (
              (dest.x !== this.gridX || dest.y !== this.gridY) &&
              ctx.isWalkable(dest.x, dest.y) &&
              ctx.getUnitAt(dest.x, dest.y) === null &&
              !ctx.isTileReserved?.(dest.x, dest.y)
            ) {
              this.gridX = dest.x;
              this.gridY = dest.y;
              this.setDepth(10 + dest.y);
              await new Promise<void>((r) => {
                if (!this.scene || !this.active) {
                  r();
                  return;
                }
                this.scene.tweens.add({
                  targets: this,
                  x: dest.x * TILE_SIZE + TILE_SIZE / 2,
                  y: dest.y * TILE_SIZE + TILE_SIZE / 2,
                  duration: Math.max(55, Math.round(140 / ctx.speedMult)),
                  ease: "Quad.easeOut",
                  onComplete: () => r(),
                });
              });
            }
          }

          if (hitIdx === 0) {
            await this.playAttackAndHit(animKind, ctx, async () => {
              await ctx.playMoveVfx(this, currentTarget, move, resolved);
            });
          } else {
            await new Promise<void>((r) =>
              this.scene.time.delayedCall(Math.max(45, Math.round(90 / ctx.speedMult)), () => r())
            );
            if (this.estaDerrotado) break;
            await ctx.playMoveVfx(this, currentTarget, move, resolved);
          }

          if (this.estaDerrotado) break;

          this.statsAtaquesRealizados += 1;
          executedHits += 1;
          let friendlyHitsThisSwing = 0;
          let livingHitsThisSwing = 0;

          let magShown = false;
          for (const hitUnit of hitUnits) {
            if (hitUnit.estaDerrotado) continue;
            const dmg =
              castIndex === 0 &&
              hitIdx === 0 &&
              totalHits === 1 &&
              hitUnit === currentTarget &&
              plan.precomputedDamage &&
              move.slug !== "magnitude"
                ? plan.precomputedDamage
                : this.computeDamageForMove(hitUnit, move, ctx);
            if (!magShown && dmg.magnitudeLevel !== undefined) {
              magShown = true;
              ctx.spawnFloatingText(this.x, this.y - 32, `MAGNITUDE ${dmg.magnitudeLevel}!`, "#f59e0b");
            }
            const dealt = hitUnit.applyDamageResult(dmg, ctx, this, move);
            if (dealt <= 0) continue;

            livingHitsThisSwing += 1;
            totalDealt += dealt;
            dealtByTarget.set(hitUnit, (dealtByTarget.get(hitUnit) ?? 0) + dealt);
            if (hitUnit.isAlly !== this.isAlly) {
              this.statsDanoCausado += dealt;
            } else if (hitUnit !== this) {
              friendlyHitsThisSwing += 1;
              ctx.spawnFloatingText(hitUnit.x, hitUnit.y - 34, "FOGO AMIGO!", "#fbbf24");
            }
          }

          if (livingHitsThisSwing >= 2 || friendlyHitsThisSwing > 0) {
            ctx.onMultiTargetAttack?.(livingHitsThisSwing, friendlyHitsThisSwing);
          }
        }

        if (executedHits > 0 && !this.estaDerrotado) {
          this.gainEnergy(8 + this.db.getMoveCooldownTicks(move), true);
        }

        if (totalDealt > 0) {
          let targetIdx = 0;
          for (const [damagedUnit, dealtOnUnit] of dealtByTarget.entries()) {
            ctx.hooks.emitAfterDamage(
              {
                attacker: this,
                defender: damagedUnit,
                move,
                totalDealt: dealtOnUnit,
                hitCount: executedHits,
                battleTimeSec: ctx.getBattleTime?.() ?? this.lastBattleTimeSec,
                isFirstTargetOfSwing: targetIdx === 0,
              },
              ctx.hookCtx
            );
            targetIdx += 1;
            if (this.estaDerrotado) return;
          }
        }

        if (eff && totalDealt > 0 && !this.estaDerrotado) {
          // Drain moves (Absorb, Mega Drain, Giga Drain, Leech Life, Drain Punch, Horn Leech, Draining Kiss)
          if (eff.drainPct && eff.drainPct > 0) {
            const heal = Math.max(1, Math.floor((totalDealt * eff.drainPct) / 100));
            this.healHp(heal, ctx, { color: "#2ebf6b", vfx: "Stat_Green_Ring" });
          }

          // Recoil self-damage moves (Take Down, Double-Edge, Flare Blitz, Brave Bird, Wild Charge, etc.)
          if (
            eff.recoilPct &&
            eff.recoilPct > 0 &&
            this.ability !== "Rock Head" &&
            this.ability !== "Magic Guard"
          ) {
            const recoil = Math.max(1, Math.floor((totalDealt * eff.recoilPct) / 100));
            this.dealDirectDamage(recoil, ctx, {
              labelPrefix: "RECOIL -",
              color: "#fb923c",
              allowLethalHook: true,
              isIndirect: true,
            });
            if (this.estaDerrotado) return;
          }

          // Self-confusion (Thrash, Outrage, Petal Dance)
          if (eff.selfConfusion && ctx.rng.next() < 0.35) {
            this.applyStatus("CONFUSION", ctx);
          }
        }

        const suppressSecondary = this.ability === "Sheer Force";

        // Secondary status infliction (Poison Sting, Ember, Ice Beam, Bite, Psybeam, Tri Attack, etc.)
        if (!suppressSecondary && eff?.status && totalDealt > 0) {
          const statusChance = eff.statusChance ?? 100;
          for (const [damagedUnit, dealtOnUnit] of dealtByTarget.entries()) {
            if (damagedUnit.estaDerrotado || dealtOnUnit <= 0) continue;
            if (statusChance >= 100 || ctx.rng.next() * 100 < statusChance) {
              let chosenStatus = eff.status;
              if (chosenStatus === "TRI_ATTACK") {
                const triPool = ["BURN", "PARALYSIS", "FREEZE"] as const;
                chosenStatus = triPool[ctx.rng.rangeInt(0, triPool.length - 1)];
              }
              damagedUnit.applyStatus(chosenStatus, ctx, this);
            }
          }
        }

        // Stat stage buffs / debuffs (selfStats & targetStats)
        if (!suppressSecondary && (eff?.selfStats || eff?.targetStats) && totalDealt > 0) {
          const statChance = eff.statChance ?? 100;
          if (statChance >= 100 || ctx.rng.next() * 100 < statChance) {
            if (eff.selfStats && !this.estaDerrotado) {
              for (const [stat, delta] of Object.entries(eff.selfStats) as Array<[StatStageKey, number]>) {
                this.modifyStatStage(stat, delta, ctx, this);
              }
            }
            if (eff.targetStats) {
              for (const [damagedUnit, dealtOnUnit] of dealtByTarget.entries()) {
                if (damagedUnit.estaDerrotado || dealtOnUnit <= 0) continue;
                for (const [stat, delta] of Object.entries(eff.targetStats) as Array<[StatStageKey, number]>) {
                  damagedUnit.modifyStatStage(stat, delta, ctx, this);
                }
              }
            }
          }
        }

        if (totalDealt > 0 && !this.estaDerrotado && TRAPPING_MOVE_SLUGS.has(move.slug)) {
          for (const [damagedUnit, dealtOnUnit] of dealtByTarget.entries()) {
            if (!damagedUnit.estaDerrotado && dealtOnUnit > 0) {
              damagedUnit.applyBindingTrap(this, move.name, ctx, 4.5);
            }
          }
        }

        if (!this.estaDerrotado && (move.slug === "self_destruct" || move.slug === "explosion")) {
          const selfCut = Math.max(1, Math.floor(this.currentHp * 0.99));
          this.dealDirectDamage(selfCut, ctx, {
            labelPrefix: "-",
            color: "#fb923c",
            allowLethalHook: false,
            isIndirect: true,
          });
        }
        if (totalDealt > 0 && !this.estaDerrotado && move.slug === "final_gambit" && this.currentHp > 1) {
          this.dealDirectDamage(this.currentHp - 1, ctx, {
            labelPrefix: "-",
            color: "#ef4444",
            allowLethalHook: false,
            isIndirect: true,
          });
        }

        if (this.estaDerrotado) return;

        // Quick Claw chained multi-cast check
        const quickChance = this.getHeldModifiers(
          ctx.getBattleTime?.() ?? this.lastBattleTimeSec
        ).quickClawChance;
        if (quickChance <= 0 || castIndex + 1 >= MAX_CHAIN_CASTS || ctx.rng.next() >= quickChance) {
          break;
        }
        const nextTarget =
          !currentTarget.estaDerrotado &&
          ctx.db.isTargetInMoveRange(
            this.gridX,
            this.gridY,
            currentTarget.gridX,
            currentTarget.gridY,
            move
          )
            ? currentTarget
            : this.findLivingEnemyInRange(move, ctx);
        if (!nextTarget) break;
        currentTarget = nextTarget;
        ctx.spawnFloatingText(
          this.x,
          this.y - 30,
          castIndex === 0 ? "QUICK CLAW!" : `QUICK CLAW x${castIndex + 2}!`,
          "#facc15"
        );
        ctx.playStatusVfx?.(this, "Stat_Yellow_Ring");
        ctx.playSfx?.("DUN_Flash", 0.2);
      }

      if (!this.estaDerrotado) {
        if (this.getMoveCooldownMultiplier(move, ctx) < 1) {
          const weather = ctx.getWeather?.() ?? "NONE";
          ctx.spawnFloatingText(
            this.x,
            this.y - 26,
            weather === "RAIN" ? "🌧️ CD -50%!" : "☀️ CD -50%!",
            "#fde047"
          );
        }
        this.applyCooldown(move, ctx);
      }
      return;
    }

    if (plan.type === "ultimate" && plan.ultimate) {
      await this.executeUltimate(plan.ultimate, plan.target, ctx);
    }
  }

  private async executeUltimate(
    ult: UltimateSpec,
    primaryTarget: ArenaUnit | undefined,
    ctx: ArenaContext
  ): Promise<void> {
    if (this.estaDerrotado) return;
    this.currentEnergy = 0;
    this.refreshEnergyBar();

    const move = this.db.getMove(ult.moveSlug);
    const basicMove = this.getActiveBasicMove();
    const fallbackTarget =
      primaryTarget && !primaryTarget.estaDerrotado
        ? primaryTarget
        : this.targetEnemy && !this.targetEnemy.estaDerrotado
          ? this.targetEnemy
          : this;

    if (fallbackTarget !== this) {
      this.facingDir = vectorToDirection8(
        fallbackTarget.gridX - this.gridX,
        fallbackTarget.gridY - this.gridY
      );
    }

    ctx.spawnFloatingText(this.x, this.y - 34, `⚡ ${ult.moveName.toUpperCase()}!`, "#fde047", false);
    ctx.playStatusVfx?.(this, "Stat_Yellow_Ring");

    const nowSec = ctx.getBattleTime?.() ?? this.lastBattleTimeSec;

    if (ult.kind === "weather" && ult.weather) {
      await this.playAttackAndHit("Special", ctx, async () => {
        ctx.setWeather?.(ult.weather!, 25, ult.moveName);
      });
      if (!this.estaDerrotado) this.applyCooldown(basicMove, ctx);
      return;
    }

    if (ult.kind === "protect") {
      await this.playAttackAndHit("Special", ctx, async () => {
        this.protectUntilSec = nowSec + (ult.protectSec ?? 2.2);
        ctx.playStatusVfx?.(this, "Protect_Yellow");
        ctx.playSfx?.("DUN_Protect", 0.25);
      });
      if (!this.estaDerrotado) this.applyCooldown(basicMove, ctx);
      return;
    }

    if (ult.kind === "counter") {
      await this.playAttackAndHit("Special", ctx, async () => {
        this.counterUntilSec = nowSec + (ult.counterSec ?? 3.5);
        this.counterMult = ult.counterMult ?? 2.0;
        ctx.spawnFloatingText(this.x, this.y - 28, "CONTRA-ATAQUE!", "#f97316");
        ctx.playStatusVfx?.(this, "Protect_Yellow");
        ctx.playSfx?.("DUN_Protect", 0.25);
      });
      if (!this.estaDerrotado) this.applyCooldown(basicMove, ctx);
      return;
    }

    if (ult.kind === "taunt_aura") {
      await this.playAttackAndHit("Special", ctx, async () => {
        if (ult.selfStats) {
          for (const [k, delta] of Object.entries(ult.selfStats) as Array<[StatStageKey, number]>) {
            this.modifyStatStage(k, delta, ctx, this);
          }
        }
        const rad = ult.auraRadius ?? 4;
        const dur = ult.tauntSec ?? 3.5;
        for (const enemy of ctx.getEnemiesOf(this)) {
          if (enemy.estaDerrotado) continue;
          const dist = Math.max(Math.abs(enemy.gridX - this.gridX), Math.abs(enemy.gridY - this.gridY));
          if (dist <= rad) {
            enemy.forcedTargetUnit = this;
            enemy.forcedTargetUntilSec = nowSec + dur;
            enemy.targetEnemy = this;
            ctx.spawnFloatingText(enemy.x, enemy.y - 24, "PROVOCADO!", "#f97316");
            if (ult.enemyStats) {
              for (const [k, delta] of Object.entries(ult.enemyStats) as Array<[StatStageKey, number]>) {
                enemy.modifyStatStage(k, delta, ctx, this);
              }
            }
          }
        }
        ctx.playStatusVfx?.(this, "Stat_Red_Ring");
        ctx.playSfx?.("DUN_Status", 0.24);
      });
      if (!this.estaDerrotado) this.applyCooldown(basicMove, ctx);
      return;
    }

    if (ult.kind === "destiny_bond") {
      await this.playAttackAndHit("Special", ctx, async () => {
        this.destinyBondUntilSec = nowSec + (ult.destinyBondSec ?? 5.0);
        ctx.spawnFloatingText(this.x, this.y - 28, "VÍNCULO!", "#c084fc");
        ctx.playStatusVfx?.(this, "Stat_Purple_Ring");
        ctx.playSfx?.("DUN_Status", 0.24);
      });
      if (!this.estaDerrotado) this.applyCooldown(basicMove, ctx);
      return;
    }

    if (ult.kind === "haze") {
      await this.playAttackAndHit("Special", ctx, async () => {
        for (const u of ctx.getAllUnits()) {
          if (!u.estaDerrotado) {
            u.resetAllStatStages(ctx);
          }
        }
        ctx.spawnFloatingText(this.x, this.y - 28, "HAZE! BUFFS ZERADOS", "#94a3b8");
        ctx.playStatusVfx?.(this, "Stat_Blue_Ring");
        ctx.playSfx?.("DUN_Status", 0.24);
      });
      if (!this.estaDerrotado) this.applyCooldown(basicMove, ctx);
      return;
    }

    if (ult.kind === "perish_song") {
      await this.playAttackAndHit("Special", ctx, async () => {
        const rad = ult.auraRadius ?? 4;
        const sec = ult.perishSec ?? 4.5;
        for (const enemy of ctx.getEnemiesOf(this)) {
          if (enemy.estaDerrotado) continue;
          const dist = Math.max(Math.abs(enemy.gridX - this.gridX), Math.abs(enemy.gridY - this.gridY));
          if (dist <= rad) {
            enemy.perishRemainingSec = sec;
            enemy.perishBy = this;
            ctx.spawnFloatingText(enemy.x, enemy.y - 26, "🎵 CANTO FATAL!", "#c084fc");
          }
        }
        ctx.playStatusVfx?.(this, "Stat_Purple_Ring");
        ctx.playSfx?.("DUN_Status", 0.25);
      });
      if (!this.estaDerrotado) this.applyCooldown(basicMove, ctx);
      return;
    }

    if (ult.kind === "pain_split") {
      await this.playAttackAndHit("Special", ctx, async () => {
        const foes = ctx
          .getEnemiesOf(this)
          .filter((e) => !e.estaDerrotado)
          .sort((a, b) => b.currentHp - a.currentHp);
        const target = foes[0];
        if (target) {
          const avg = Math.max(1, Math.round((this.currentHp + target.currentHp) / 2));
          if (avg > this.currentHp) {
            this.healHp(avg - this.currentHp, ctx, { color: "#4ade80", vfx: "Stat_Green_Ring" });
          }
          if (target.currentHp > avg) {
            const rawDiff = target.currentHp - avg;
            const cap = target.isBoss ? Math.max(1, Math.round(target.maxHp * 0.2)) : rawDiff;
            const dmg = Math.min(cap, rawDiff);
            const selfDex = this.transformedDexId ?? this.instanceData.dexId;
            const selfName =
              this.db.getPokemon(selfDex)?.name ?? this.instanceData.getSpecies(this.db).name;
            const dealt = target.dealDirectDamage(dmg, ctx, {
              labelPrefix: "PAIN -",
              color: "#e879f9",
              vfx: "Dark_Pulse",
              allowLethalHook: true,
              sourceName: selfName,
              moveName: "Pain Split",
            });
            if (dealt > 0) {
              this.statsDanoCausado += dealt;
              this.statsDanoUltimate += dealt;
            }
          }
        }
        ctx.playSfx?.("DUN_Status", 0.24);
      });
      if (!this.estaDerrotado) this.applyCooldown(basicMove, ctx);
      return;
    }

    if (ult.kind === "heal_self") {
      await this.playAttackAndHit("Special", ctx, async () => {
        if (ult.cleanseStatus && this.statusCondition !== "NONE") {
          this.applyStatus("NONE", ctx);
        }
        let pct = ult.healPct ?? 0.45;
        if (
          (ult.moveSlug === "synthesis" ||
            ult.moveSlug === "moonlight" ||
            ult.moveSlug === "morning_sun") &&
          (ctx.getWeather?.() ?? "NONE") === "SUN"
        ) {
          pct = 0.6;
        }
        const healAmt = Math.max(1, Math.round(this.maxHp * pct));
        this.healHp(healAmt, ctx, { color: "#4ade80", vfx: "Stat_Green_Ring" });
        ctx.playSfx?.("DUN_Heal", 0.25);
        if (ult.regenSec && ult.regenSec > 0 && !this.estaDerrotado) {
          this.aquaRingRemainingSec = ult.regenSec;
          this.aquaRingTickSec = 1.5;
          this.aquaRingPct = ult.regenPct ?? 0.045;
        }
        if (ult.selfSleepSec && ult.selfSleepSec > 0 && !this.estaDerrotado) {
          this.statusCondition = "SLEEP";
          this.statusTimeRemainingSec = ult.selfSleepSec;
          this.statusVfxPulseSec = 0.6;
          this.refreshHpBar();
          ctx.spawnFloatingText(this.x, this.y - 26, "SLP!", "#3498db");
        }
      });
      if (!this.estaDerrotado) this.applyCooldown(basicMove, ctx);
      return;
    }

    if (ult.kind === "heal_ally") {
      await this.playAttackAndHit("Special", ctx, async () => {
        const allies = ctx.getAlliesOf?.(this) ?? [this];
        const pct = ult.healPct ?? 0.38;
        if (ult.teamHeal) {
          const rad = ult.auraRadius ?? 99;
          for (const ally of allies) {
            if (ally.estaDerrotado) continue;
            const dist = Math.max(Math.abs(ally.gridX - this.gridX), Math.abs(ally.gridY - this.gridY));
            if (dist > rad) continue;
            if (ult.cleanseStatus && ally.statusCondition !== "NONE") {
              ally.applyStatus("NONE", ctx);
            }
            const amt = Math.max(1, Math.round(ally.maxHp * pct));
            ally.healHp(amt, ctx, { color: "#4ade80", vfx: "Stat_Green_Ring" });
          }
          ctx.playSfx?.("DUN_Heal_Bell", 0.25);
        } else {
          const healAmt = Math.max(1, Math.round(this.maxHp * pct));
          const chosen = pickBestHealAlly(allies, healAmt) ?? this;
          if (ult.cleanseStatus && chosen.statusCondition !== "NONE") {
            chosen.applyStatus("NONE", ctx);
          }
          chosen.healHp(healAmt, ctx, { color: "#4ade80", vfx: "Stat_Green_Ring" });
          ctx.playSfx?.("DUN_Heal", 0.25);
        }
      });
      if (!this.estaDerrotado) this.applyCooldown(basicMove, ctx);
      return;
    }

    if (ult.kind === "buff_self") {
      if (ult.moveSlug === "splash") {
        await this.playAttackAndHit("Special", ctx, async () => {
          if (this.scene && this.sprite?.scene) {
            const baseY = this.baseSpriteOffsetY;
            this.sprite.setY(baseY);
            this.scene.tweens.add({
              targets: this.sprite,
              y: baseY - 12,
              duration: Math.max(60, Math.round(110 / ctx.speedMult)),
              yoyo: true,
              repeat: 1,
              ease: "Sine.easeOut",
            });
          }
          ctx.spawnFloatingText(this.x, this.y - 26, "💦 Mas nada aconteceu!", "#7dd3fc");
          ctx.playSfx?.("DUN_Attack", 0.25);
        });
        if (!this.estaDerrotado) this.applyCooldown(basicMove, ctx);
        return;
      }

      await this.playAttackAndHit("Special", ctx, async () => {
        if (ult.hpCostPct && ult.hpCostPct > 0) {
          const hpCost = Math.max(1, Math.floor(this.currentHp * ult.hpCostPct));
          this.dealDirectDamage(hpCost, ctx, {
            labelPrefix: "-",
            color: "#fb923c",
            allowLethalHook: false,
            isIndirect: true,
          });
        }
        if (ult.selfStats && !this.estaDerrotado) {
          for (const [stat, delta] of Object.entries(ult.selfStats) as Array<[StatStageKey, number]>) {
            this.modifyStatStage(stat, delta, ctx, this);
          }
        }
      });
      if (!this.estaDerrotado) this.applyCooldown(basicMove, ctx);
      return;
    }

    if (ult.kind === "buff_team") {
      await this.playAttackAndHit("Special", ctx, async () => {
        const allies = ctx.getAlliesOf?.(this) ?? [this];
        const rad = ult.auraRadius ?? 3;
        const nearby = allies.filter((a) => {
          if (a.estaDerrotado) return false;
          if (ult.excludeSelf && a.uniqueId === this.uniqueId) return false;
          return Math.max(Math.abs(a.gridX - this.gridX), Math.abs(a.gridY - this.gridY)) <= rad;
        });

        if (ult.targetMode === "strongest_ally") {
          const bestAlly = [...nearby].sort(
            (a, b) =>
              Math.max(b.getStat("atk"), b.getStat("spa")) -
              Math.max(a.getStat("atk"), a.getStat("spa"))
          )[0];
          if (!bestAlly) {
            ctx.spawnFloatingText(this.x, this.y - 24, "SEM ALVO!", "#94a3b8");
            return;
          }
          if (ult.cleanseStatus && bestAlly.statusCondition !== "NONE") {
            bestAlly.applyStatus("NONE", ctx);
          }
          if (ult.teamStats) {
            for (const [stat, delta] of Object.entries(ult.teamStats) as Array<[StatStageKey, number]>) {
              bestAlly.modifyStatStage(stat, delta, ctx, this);
            }
          }
          return;
        }

        if (nearby.length === 0) {
          ctx.spawnFloatingText(this.x, this.y - 24, "SEM ALVO!", "#94a3b8");
          return;
        }
        for (const ally of nearby) {
          if (ult.cleanseStatus && ally.statusCondition !== "NONE") {
            ally.applyStatus("NONE", ctx);
          }
          if (ult.teamStats) {
            for (const [stat, delta] of Object.entries(ult.teamStats) as Array<[StatStageKey, number]>) {
              ally.modifyStatStage(stat, delta, ctx, this);
            }
          }
        }
      });
      if (!this.estaDerrotado) this.applyCooldown(basicMove, ctx);
      return;
    }

    // Target enemy ultimates ("status_enemy" & "damage")
    const resolved = resolveMoveHitbox({
      attacker: this,
      attackerPos: { x: this.gridX, y: this.gridY },
      primaryTarget: fallbackTarget,
      move,
      spec: this.db.getMoveGridRange(move),
      allUnits: ctx.getAllUnits(),
      isWalkable: ctx.isWalkable,
      isProjectilePassable: ctx.isProjectilePassable,
      gridWidth: ctx.gridWidth,
      gridHeight: ctx.gridHeight,
      battleTimeSec: nowSec,
      extraRadius: ult.extraRadius,
    });

    if (ult.kind === "status_enemy") {
      await this.playAttackAndHit("Special", ctx, async () => {
        await ctx.playMoveVfx(this, fallbackTarget, move, resolved, ult.vfxScale);
      });
      if (this.estaDerrotado) return;
      const enemies = (
        resolved.targets.length > 0
          ? resolved.targets
          : ctx
              .getEnemiesOf(this)
              .filter(
                (e) =>
                  !e.estaDerrotado &&
                  Math.max(Math.abs(e.gridX - fallbackTarget.gridX), Math.abs(e.gridY - fallbackTarget.gridY)) <=
                    Math.max(1, ult.extraRadius)
              )
      ) as ArenaUnit[];
      for (const foe of enemies) {
        if (foe.estaDerrotado || foe.isAlly === this.isAlly) continue;
        if (ult.moveSlug === "leech_seed") {
          foe.applyLeechSeed(this, ctx, 10, ult.leechSeedPct ?? 0.1);
        }
        if (ult.enemyStatus) {
          foe.applyStatus(ult.enemyStatus, ctx, this);
        }
        if (ult.enemyStats) {
          for (const [stat, delta] of Object.entries(ult.enemyStats) as Array<[StatStageKey, number]>) {
            foe.modifyStatStage(stat, delta, ctx, this);
          }
        }
      }
      if (!this.estaDerrotado) this.applyCooldown(basicMove, ctx);
      return;
    }

    // Damaging Ultimate with pre-strike charge, delayed strike, mana-scaled damage, Dash dive, trap, and recharge
    const preUlt = await this.runPreStrikePhase(move, ctx);
    if (preUlt === "cancelled" || this.estaDerrotado) {
      if (!this.estaDerrotado) this.applyCooldown(basicMove, ctx);
      return;
    }

    if (DELAYED_MOVE_SLUGS.has(move.slug)) {
      this.scheduleDelayedMoveStrike(fallbackTarget, move, ctx, ult.damageMult, true, ult.vfxScale);
      if (!this.estaDerrotado) this.applyCooldown(basicMove, ctx);
      return;
    }

    if (resolved.dashDestination && move.category === "Physical") {
      const dest = resolved.dashDestination;
      if (
        (dest.x !== this.gridX || dest.y !== this.gridY) &&
        ctx.isWalkable(dest.x, dest.y) &&
        ctx.getUnitAt(dest.x, dest.y) === null &&
        !ctx.isTileReserved?.(dest.x, dest.y)
      ) {
        this.gridX = dest.x;
        this.gridY = dest.y;
        this.setDepth(10 + dest.y);
        await new Promise<void>((r) => {
          if (!this.scene || !this.active) {
            r();
            return;
          }
          this.scene.tweens.add({
            targets: this,
            x: dest.x * TILE_SIZE + TILE_SIZE / 2,
            y: dest.y * TILE_SIZE + TILE_SIZE / 2,
            duration: Math.max(55, Math.round(140 / ctx.speedMult)),
            ease: "Quad.easeOut",
            onComplete: () => r(),
          });
        });
      }
    }
    if (this.estaDerrotado) return;

    const animKind: EssentialAnimName =
      move.category === "Special" && this.animData?.animations.Special ? "Special" : "Attack";
    const hitUnits = (
      resolved.targets.length > 0
        ? resolved.targets
        : fallbackTarget !== this
          ? [fallbackTarget]
          : []
    ) as ArenaUnit[];

    await this.playAttackAndHit(animKind, ctx, async () => {
      await ctx.playMoveVfx(this, fallbackTarget, move, resolved, ult.vfxScale);
    });
    if (this.estaDerrotado) return;

    const eff = ctx.db.getMoveEffect(move.slug);
    let totalDealt = 0;
    const dealtByTarget = new Map<ArenaUnit, number>();
    let friendlyHits = 0;
    let livingHits = 0;

    let magUltShown = false;
    for (const hitUnit of hitUnits) {
      if (hitUnit.estaDerrotado) continue;
      const dmg = this.computeDamageForMove(hitUnit, move, ctx, ult.damageMult);
      if (!magUltShown && dmg.magnitudeLevel !== undefined) {
        magUltShown = true;
        ctx.spawnFloatingText(this.x, this.y - 32, `MAGNITUDE ${dmg.magnitudeLevel}!`, "#f59e0b");
      }
      const dealt = hitUnit.applyDamageResult(dmg, ctx, this, move, true);
      if (dealt <= 0) continue;
      livingHits += 1;
      totalDealt += dealt;
      dealtByTarget.set(hitUnit, (dealtByTarget.get(hitUnit) ?? 0) + dealt);
      if (hitUnit.isAlly !== this.isAlly) {
        this.statsDanoCausado += dealt;
      } else if (hitUnit !== this) {
        friendlyHits += 1;
        ctx.spawnFloatingText(hitUnit.x, hitUnit.y - 34, "FOGO AMIGO!", "#fbbf24");
      }
    }

    if (livingHits >= 2 || friendlyHits > 0) {
      ctx.onMultiTargetAttack?.(livingHits, friendlyHits);
    }

    if (totalDealt > 0) {
      let targetIdx = 0;
      for (const [damagedUnit, dealtOnUnit] of dealtByTarget.entries()) {
        ctx.hooks.emitAfterDamage(
          {
            attacker: this,
            defender: damagedUnit,
            move,
            totalDealt: dealtOnUnit,
            hitCount: 1,
            battleTimeSec: nowSec,
            isFirstTargetOfSwing: targetIdx === 0,
          },
          ctx.hookCtx
        );
        targetIdx += 1;
        if (this.estaDerrotado) return;
      }
    }

    const suppressSecondary = this.ability === "Sheer Force";
    if (!suppressSecondary && eff && totalDealt > 0 && !this.estaDerrotado) {
      if (eff.drainPct && eff.drainPct > 0) {
        const heal = Math.max(1, Math.floor((totalDealt * eff.drainPct) / 100));
        this.healHp(heal, ctx, { color: "#2ebf6b", vfx: "Stat_Green_Ring" });
      }
      if (eff.status) {
        const statusChance = Math.min(100, (eff.statusChance ?? 100) * 2);
        for (const [damagedUnit, dealtOnUnit] of dealtByTarget.entries()) {
          if (damagedUnit.estaDerrotado || dealtOnUnit <= 0) continue;
          if (statusChance >= 100 || ctx.rng.next() * 100 < statusChance) {
            damagedUnit.applyStatus(eff.status, ctx, this);
          }
        }
      }
      if (eff.selfStats || eff.targetStats) {
        const statChance = Math.min(100, (eff.statChance ?? 100) * 2);
        if (statChance >= 100 || ctx.rng.next() * 100 < statChance) {
          if (eff.selfStats && !this.estaDerrotado) {
            for (const [stat, delta] of Object.entries(eff.selfStats) as Array<[StatStageKey, number]>) {
              this.modifyStatStage(stat, delta, ctx, this);
            }
          }
          if (eff.targetStats) {
            for (const [damagedUnit, dealtOnUnit] of dealtByTarget.entries()) {
              if (damagedUnit.estaDerrotado || dealtOnUnit <= 0) continue;
              for (const [stat, delta] of Object.entries(eff.targetStats) as Array<[StatStageKey, number]>) {
                damagedUnit.modifyStatStage(stat, delta, ctx, this);
              }
            }
          }
        }
      }
    }

    if (totalDealt > 0 && !this.estaDerrotado && TRAPPING_MOVE_SLUGS.has(move.slug)) {
      for (const [damagedUnit, dealtOnUnit] of dealtByTarget.entries()) {
        if (!damagedUnit.estaDerrotado && dealtOnUnit > 0) {
          damagedUnit.applyBindingTrap(this, move.name, ctx, 4.5);
        }
      }
    }

    if (!this.estaDerrotado && (move.slug === "self_destruct" || move.slug === "explosion")) {
      const selfCut = Math.max(1, Math.floor(this.currentHp * 0.99));
      this.dealDirectDamage(selfCut, ctx, {
        labelPrefix: "-",
        color: "#fb923c",
        allowLethalHook: false,
        isIndirect: true,
      });
    }
    if (totalDealt > 0 && !this.estaDerrotado && move.slug === "final_gambit" && this.currentHp > 1) {
      this.dealDirectDamage(this.currentHp - 1, ctx, {
        labelPrefix: "-",
        color: "#ef4444",
        allowLethalHook: false,
        isIndirect: true,
      });
    }

    if (!this.estaDerrotado && this.getMoveCooldownMultiplier(move, ctx) < 1) {
      const weather = ctx.getWeather?.() ?? "NONE";
      const refund = Math.round(ult.manaCost * 0.3);
      if (refund > 0) {
        this.currentEnergy = Math.min(this.maxEnergy, this.currentEnergy + refund);
        this.refreshEnergyBar();
      }
      ctx.spawnFloatingText(
        this.x,
        this.y - 26,
        weather === "RAIN" ? "🌧️ CARGA RÁPIDA!" : "☀️ CARGA RÁPIDA!",
        "#fde047"
      );
    }

    if (!this.estaDerrotado) {
      this.applyCooldown(basicMove, ctx);
    }
  }

  public applyLeechSeed(
    caster: ArenaUnit,
    ctx: ArenaContext,
    durationSec = 10,
    drainPct = 0.1
  ): void {
    if (this.estaDerrotado) return;
    if (this.types.includes("Grass")) {
      ctx.spawnFloatingText(this.x, this.y - 26, "IMUNE!", "#94a3b8");
      return;
    }
    this.leechSeedBy = caster;
    this.leechSeedRemainingSec = durationSec;
    this.leechSeedTickSec = 1.6;
    this.leechSeedDrainPct = drainPct;
    ctx.spawnFloatingText(this.x, this.y - 26, "🌱 SEMEADO!", "#4ade80");
    ctx.playStatusVfx?.(this, "Stat_Green_Ring");
  }

  public applyBindingTrap(
    caster: ArenaUnit,
    moveName: string,
    ctx: ArenaContext,
    durationSec = 4.5
  ): void {
    if (this.estaDerrotado) return;
    this.boundBy = caster;
    this.boundMoveName = moveName;
    this.boundRemainingSec = durationSec;
    this.boundTickSec = 1.5;
    this.immobilizedSec = Math.max(this.immobilizedSec, durationSec);
    ctx.spawnFloatingText(this.x, this.y - 26, "⛓️ PRESO!", "#f97316");
  }

  private async runPreStrikePhase(
    move: PmdoMove,
    ctx: ArenaContext
  ): Promise<"ok" | "cancelled"> {
    if (move.slug === "skull_bash") {
      this.modifyStatStage("def", 1, ctx, this);
    }

    const invuln = SEMI_INVULN_CONFIG[move.slug];
    if (!invuln) {
      return "ok";
    }

    this.semiInvulnState = invuln.state;
    ctx.playStatusVfx?.(this, invuln.vfx);
    ctx.playSfx?.(invuln.sfx, 0.28);
    ctx.spawnFloatingText(this.x, this.y - 28, invuln.label, "#a5f3fc");

    const origY = this.baseSpriteOffsetY;
    const tweenMs = Math.max(80, Math.round(160 / ctx.speedMult));
    if (this.scene && this.sprite?.scene) {
      this.scene.tweens.killTweensOf([this.sprite, this.shadow]);
      this.scene.tweens.add({
        targets: this.sprite,
        y: origY + invuln.spriteDeltaY,
        alpha: invuln.spriteAlpha,
        duration: tweenMs,
        ease: "Power2",
      });
      if (this.shadow?.scene) {
        this.scene.tweens.add({
          targets: this.shadow,
          scaleX: invuln.shadowScale,
          scaleY: invuln.shadowScale,
          alpha: invuln.shadowAlpha,
          duration: tweenMs,
          ease: "Power2",
        });
      }
    }

    try {
      await new Promise<void>((r) => {
        if (!this.scene) {
          r();
          return;
        }
        this.scene.time.delayedCall(Math.max(200, Math.round(580 / ctx.speedMult)), () => r());
      });
    } finally {
      this.semiInvulnState = "NONE";
      this.scene?.tweens?.killTweensOf([this.sprite, this.shadow]);
      if (!this.estaDerrotado && this.sprite?.scene) {
        this.sprite.setY(origY);
        this.sprite.setAlpha(this.isOccludedFront ? 0.58 : 1);
      }
      if (!this.estaDerrotado && this.shadow?.scene) {
        this.shadow.setScale(1, 1);
        this.shadow.setAlpha(1);
        this.syncShadowToAnimFrame(
          this.sprite?.anims?.currentAnim ?? null,
          (this.sprite?.anims?.currentFrame?.index ?? 1) - 1
        );
      }
    }
    return this.estaDerrotado ? "cancelled" : "ok";
  }

  private scheduleDelayedMoveStrike(
    target: ArenaUnit,
    move: PmdoMove,
    ctx: ArenaContext,
    extraPowerMult: number,
    isUltimate: boolean,
    vfxScale?: number
  ): void {
    const animKind: EssentialAnimName = this.animData?.animations.Special ? "Special" : "Attack";
    this.playAnim(animKind, this.facingDir);
    ctx.spawnFloatingText(target.x, target.y - 28, "🔮 PREVISTO!", "#c084fc");
    if (!this.scene) return;
    const delayMs = Math.max(500, Math.round(2400 / ctx.speedMult));
    this.scene.time.delayedCall(delayMs, () => {
      if (!this.scene?.sys?.isActive() || target.estaDerrotado) return;
      if (!ctx.getEnemiesOf(this).some((e) => !e.estaDerrotado)) return;
      const resolved = this.simulateHitAt({ x: this.gridX, y: this.gridY }, target, move, ctx);
      void ctx.playMoveVfx(this, target, move, resolved, vfxScale);
      const dmg = this.computeDamageForMove(target, move, ctx, extraPowerMult);
      const dealt = target.applyDamageResult(dmg, ctx, this, move, isUltimate);
      if (dealt > 0 && target.isAlly !== this.isAlly) {
        this.statsDanoCausado += dealt;
        ctx.spawnFloatingText(target.x, target.y - 34, "💥 PREVISTO!", "#e879f9");
      }
    });
  }

  private computeDamageForMove(
    target: ArenaUnit,
    move: PmdoMove,
    ctx: ArenaContext,
    extraPowerMult = 1
  ): DamageResult {
    const nowSec = ctx.getBattleTime?.() ?? this.lastBattleTimeSec;
    let semiInvulnMult = 1;
    if (target.semiInvulnState !== "NONE") {
      const noGuard = this.ability === "No Guard" || target.ability === "No Guard";
      let hits = noGuard;
      if (!hits) {
        if (target.semiInvulnState === "AIR" && AIR_COUNTER_HIT_SLUGS.has(move.slug)) {
          hits = true;
          if (AIR_COUNTER_DOUBLE_SLUGS.has(move.slug)) semiInvulnMult = 2;
        } else if (
          target.semiInvulnState === "UNDERGROUND" &&
          UNDERGROUND_COUNTER_HIT_SLUGS.has(move.slug)
        ) {
          hits = true;
          if (UNDERGROUND_COUNTER_DOUBLE_SLUGS.has(move.slug)) semiInvulnMult = 2;
        } else if (
          target.semiInvulnState === "UNDERWATER" &&
          UNDERWATER_COUNTER_HIT_SLUGS.has(move.slug)
        ) {
          hits = true;
          if (UNDERWATER_COUNTER_DOUBLE_SLUGS.has(move.slug)) semiInvulnMult = 2;
        }
      }
      if (!hits) {
        const missLabel =
          target.semiInvulnState === "AIR"
            ? "🪽 NO AR!"
            : target.semiInvulnState === "UNDERGROUND"
              ? "🕳️ SUBTERRÂNEO!"
              : target.semiInvulnState === "UNDERWATER"
                ? "🌊 SUBMERSO!"
                : "👻 SUMIU!";
        ctx.spawnFloatingText(target.x, target.y - 24, missLabel, "#94a3b8");
        return { damage: 0, mitigated: 0, isCrit: false, effectiveness: 0 };
      }
      if (!noGuard) {
        ctx.spawnFloatingText(
          target.x,
          target.y - 24,
          semiInvulnMult > 1 ? "💥 COUNTER x2!" : "⚡ COUNTER!",
          "#fbbf24"
        );
      }
    }
    if (target.protectUntilSec > nowSec) {
      if (PROTECT_BREAKING_SLUGS.has(move.slug)) {
        target.protectUntilSec = 0;
        ctx.spawnFloatingText(target.x, target.y - 24, "💥 QUEBROU PROTECT!", "#f43f5e");
      } else {
        ctx.spawnFloatingText(target.x, target.y - 24, "PROTECT!", "#fde047");
        ctx.playStatusVfx?.(target, "Protect_Yellow");
        ctx.playSfx?.("DUN_Protect", 0.2);
        return { damage: 0, mitigated: 0, isCrit: false, effectiveness: 0 };
      }
    }
    const eff = ctx.db.getMoveEffect(move.slug);
    let powerMultiplier = extraPowerMult * semiInvulnMult;
    if (move.slug === "solar_beam" || move.slug === "solar_blade") {
      const weather = ctx.getWeather?.() ?? "NONE";
      if (weather === "RAIN" || weather === "SANDSTORM" || weather === "HAIL") {
        powerMultiplier *= 2 / 3;
      }
    }
    if (eff?.doubleIfStatus) {
      if (
        (eff.doubleIfStatus.includes("ANY") && target.statusCondition !== "NONE") ||
        eff.doubleIfStatus.includes(target.statusCondition)
      ) {
        powerMultiplier = 2 * powerMultiplier;
      }
    } else if (eff?.doubleIfUserStatus && this.statusCondition !== "NONE") {
      powerMultiplier = 2 * powerMultiplier;
    }
    const beforeEv: BeforeDamageEvent = {
      attacker: this,
      defender: target,
      move,
      battleTimeSec: nowSec,
      powerMultiplier,
      attackerTypeBoostMult: 1.0,
      defenderTypeReductionMult: 1.0,
      damageMultiplier: 1.0,
      highCrit: Boolean(eff?.highCrit),
      cancel: false,
    };
    ctx.hooks.emitBeforeDamage(beforeEv, ctx.hookCtx);
    if (beforeEv.cancel) {
      if (beforeEv.cancelLabel) {
        ctx.spawnFloatingText(target.x, target.y - 24, beforeEv.cancelLabel, "#94a3b8");
      }
      ctx.playStatusVfx?.(target, "Protect_Blue");
      ctx.playSfx?.("DUN_Protect", 0.18);
      return { damage: 0, mitigated: 0, isCrit: false, effectiveness: 0 };
    }
    if (OHKO_MOVE_SLUGS.has(move.slug)) {
      const ohkoEff = resolveTypeEffectiveness(move.type, target.types, {
        ignoreGhostImmunity: beforeEv.ignoreGhostImmunity,
        ignoreImmunityTypes: beforeEv.ignoreImmunityTypes,
      });
      const iceImmune = move.slug === "sheer_cold" && target.types.includes("Ice");
      if (ohkoEff === 0 || iceImmune) {
        ctx.spawnFloatingText(target.x, target.y - 24, "IMUNE!", "#94a3b8");
        return { damage: 0, mitigated: 0, isCrit: false, effectiveness: 0 };
      }
      if (target.ability === "Sturdy") {
        ctx.spawnFloatingText(target.x, target.y - 24, "🛡️ STURDY!", "#fbbf24");
        return { damage: 0, mitigated: 0, isCrit: false, effectiveness: 0 };
      }
      const ohkoChance = Math.max(0.15, Math.min(0.45, 0.3 + (this.level - target.level) * 0.01));
      if (ctx.rng.next() >= ohkoChance) {
        ctx.spawnFloatingText(target.x, target.y - 24, "💨 OHKO ERROU!", "#94a3b8");
        return { damage: 0, mitigated: 0, isCrit: false, effectiveness: 0 };
      }
      if (target.isBoss) {
        ctx.spawnFloatingText(target.x, target.y - 28, "💥 IMPACTO BOSS!", "#ef4444");
        return {
          damage: Math.max(1, Math.round(target.maxHp * 0.2)),
          mitigated: 0,
          isCrit: false,
          effectiveness: 1.0,
          isOhko: true,
        };
      }
      ctx.spawnFloatingText(target.x, target.y - 28, "☠️ OHKO!", "#ef4444");
      return {
        damage: Math.max(1, target.currentHp),
        mitigated: 0,
        isCrit: false,
        effectiveness: 1.0,
        isOhko: true,
      };
    }
    return calculateDamage(this, target, move, ctx.rng, {
      powerMultiplier: beforeEv.powerMultiplier * beforeEv.damageMultiplier,
      highCrit: beforeEv.highCrit,
      preventCrit: beforeEv.preventCrit,
      critChanceBonus: (beforeEv.critChanceBonus ?? 0) + Math.max(0, this.statStages.acc ?? 0) * 0.06,
      critMultBonus: beforeEv.critMultBonus,
      ignoreBurnPenalty: beforeEv.ignoreBurnPenalty,
      ignoreGhostImmunity: beforeEv.ignoreGhostImmunity,
      ignoreImmunityTypes: beforeEv.ignoreImmunityTypes,
      attackerTypeBoostMult: beforeEv.attackerTypeBoostMult,
      defenderTypeReductionMult: beforeEv.defenderTypeReductionMult,
    });
  }

  private async playAttackAndHit(
    animName: EssentialAnimName,
    ctx: ArenaContext,
    onHit: () => Promise<void>
  ): Promise<void> {
    if (!this.animData) {
      await onHit();
      return;
    }
    const chosenName: EssentialAnimName | null = this.animData.animations[animName]
      ? animName
      : this.animData.animations.Attack
        ? "Attack"
        : null;
    const entry = chosenName ? this.animData.animations[chosenName] : undefined;
    const key = chosenName
      ? animKey(this.animData.sprite_id, this.animData.variant, chosenName, this.facingDir)
      : "";
    const phaserAnim = key ? this.scene.anims.get(key) : null;
    if (!chosenName || !entry || !phaserAnim || phaserAnim.repeat === -1) {
      await onHit();
      return;
    }

    const hitFrameIdx = entry.HitFrame ?? Math.floor(entry.FrameCount / 2);
    const tickMs = 1000 / (this.animData.frame_rate_base || 60);
    const rawMs = entry.Durations.reduce((a, b) => a + Math.max(1, b) * tickMs, 0) || 400;
    const timeScale = Math.min(3, Math.max(1, ctx.speedMult));

    let hitTriggered = false;
    let hitPromise: Promise<void> | null = null;
    this.isPlayingAttackAnim = true;

    await new Promise<void>((resolve) => {
      let done = false;
      let safetyTimer = 0;

      const onUpdate = (_anim: Phaser.Animations.Animation, frame: Phaser.Animations.AnimationFrame) => {
        if (!hitTriggered && frame.index - 1 >= hitFrameIdx) {
          hitTriggered = true;
          hitPromise = onHit();
        }
      };

      const finish = () => {
        if (done) return;
        done = true;
        window.clearTimeout(safetyTimer);
        this.isPlayingAttackAnim = false;
        if (!this.scene || !this.active || !this.sprite?.scene) {
          resolve();
          return;
        }
        this.sprite.off(Phaser.Animations.Events.ANIMATION_UPDATE, onUpdate);
        this.sprite.off(Phaser.Animations.Events.ANIMATION_COMPLETE, finish);
        this.sprite.off(Phaser.Animations.Events.ANIMATION_STOP, finish);
        if (this.sprite.anims) {
          this.sprite.anims.timeScale = 1;
        }
        if (!hitTriggered) {
          hitTriggered = true;
          hitPromise = onHit();
        }
        if (!this.estaDerrotado) {
          this.playAnim("Idle", this.facingDir);
        }
        resolve();
      };

      safetyTimer = window.setTimeout(finish, Math.max(450, Math.round(rawMs / timeScale) + 350));

      this.sprite.on(Phaser.Animations.Events.ANIMATION_UPDATE, onUpdate);
      this.sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, finish);
      this.sprite.once(Phaser.Animations.Events.ANIMATION_STOP, finish);
      this.sprite.anims.timeScale = timeScale;
      this.sprite.play(key);
    });

    if (hitPromise) await hitPromise;
  }

  private applyCooldown(move: PmdoMove, ctx?: ArenaContext): void {
    this.attackCooldownSec = this.getAttackIntervalSec(move, ctx);
  }

  public healHp(amount: number, ctx: ArenaContext, opts?: HealUnitOptions): number {
    if (this.estaDerrotado || amount <= 0) return 0;
    const nowSec = ctx.getBattleTime?.() ?? this.lastBattleTimeSec;
    const mods = this.getHeldModifiers(nowSec);
    const weather = ctx.getWeather?.() ?? "NONE";
    const weatherHealBonus = weather !== "NONE" ? (mods.weatherRockBonus[weather] ?? 0) : 0;
    const totalBonus = mods.healReceivedBonusPct + weatherHealBonus;
    const scaledAmount = totalBonus > 0 ? Math.max(1, Math.round(amount * (1 + totalBonus))) : amount;
    const prevHp = this.currentHp;
    this.currentHp = Math.min(this.maxHp, this.currentHp + Math.floor(scaledAmount));
    const healed = Math.max(0, this.currentHp - prevHp);
    if (healed <= 0) return 0;
    this.statsDanoCurado += healed;
    this.refreshHpBar();
    if (!opts?.silent) {
      const displayLabel = opts?.label?.startsWith("SITRUS +") ? `SITRUS +${healed}` : opts?.label;
      ctx.spawnFloatingText(
        this.x,
        this.y - 22,
        displayLabel ?? `+${healed}`,
        opts?.color ?? "#4ade80"
      );
    }
    if (opts?.vfx) {
      ctx.playStatusVfx?.(this, opts.vfx);
    }
    return healed;
  }

  public dealDirectDamage(amount: number, ctx: ArenaContext, opts?: DirectDamageOptions): number {
    if (this.estaDerrotado || amount <= 0) return 0;
    if (opts?.isIndirect && this.ability === "Magic Guard") return 0;
    const nowSec = ctx.getBattleTime?.() ?? this.lastBattleTimeSec;
    if (!opts?.isIndirect && this.protectUntilSec > nowSec) {
      ctx.spawnFloatingText(this.x, this.y - 24, "PROTECT!", "#fde047");
      ctx.playStatusVfx?.(this, "Protect_Yellow");
      ctx.playSfx?.("DUN_Protect", 0.2);
      return 0;
    }
    const beforeDirect: BeforeDirectDamageEvent = {
      unit: this,
      amount,
      isIndirect: opts?.isIndirect,
      battleTimeSec: ctx.getBattleTime?.() ?? this.lastBattleTimeSec,
      cancel: false,
    };
    ctx.hooks.emitBeforeDirectDamage(beforeDirect, ctx.hookCtx);
    if (beforeDirect.cancel) {
      if (beforeDirect.cancelLabel) {
        ctx.spawnFloatingText(this.x, this.y - 24, beforeDirect.cancelLabel, "#f59e0b");
      }
      return 0;
    }
    let clamped = Math.min(Math.floor(amount), this.currentHp);
    if (opts?.allowLethalHook && this.currentHp - clamped <= 0) {
      const lethalEv: LethalDamageEvent = {
        defender: this,
        incomingDamage: clamped,
      };
      ctx.hooks.emitLethalDamage(lethalEv, ctx.hookCtx);
      if (lethalEv.surviveWithHp && lethalEv.surviveWithHp > 0) {
        clamped = Math.max(0, this.currentHp - lethalEv.surviveWithHp);
        if (lethalEv.consumedLabel) {
          ctx.spawnFloatingText(
            this.x,
            this.y - 32,
            lethalEv.consumedLabel,
            lethalEv.consumedColor ?? "#f5c221"
          );
        }
        ctx.playStatusVfx?.(this, "Protect_Yellow");
        ctx.playSfx?.("DUN_Protect", 0.24);
      }
    }
    if (clamped <= 0) return 0;
    this.currentHp -= clamped;
    this.statsDanoRecebido += clamped;
    this.statsRecebidoIndireto += clamped;
    if (this.currentHp <= 0 && !this.killedBy) {
      const rawPrefix = (opts?.labelPrefix ?? "").trim();
      let effectName = "Dano Indireto";
      if (rawPrefix.includes("BRN")) effectName = "Queimadura (BRN)";
      else if (rawPrefix.includes("TOX")) effectName = "Veneno Grave (TOX)";
      else if (rawPrefix.includes("PSN")) effectName = "Veneno (PSN)";
      else if (rawPrefix.includes("LIFE ORB")) effectName = "Life Orb";
      else if (rawPrefix.includes("REF")) effectName = "Reflect / Espinhos";
      else if (rawPrefix.includes("SAND")) effectName = "Sandstorm";
      else if (rawPrefix.includes("HAIL")) effectName = "Hail";
      else if (rawPrefix.length > 0) effectName = rawPrefix.replace(/[-:]+$/, "").trim() || "Dano Indireto";
      this.killedBy = {
        sourceName: opts?.sourceName ?? "Efeito",
        moveName: opts?.moveName ?? effectName,
        damage: clamped,
      };
    }
    this.refreshHpBar();
    ctx.spawnFloatingText(
      this.x,
      this.y - 22,
      `${opts?.labelPrefix ?? "-"}${clamped}`,
      opts?.color ?? "#ff4d4d"
    );
    if (opts?.vfx) {
      ctx.playStatusVfx?.(this, opts.vfx);
    }
    if (this.currentHp <= 0) {
      this.faint(ctx);
    } else {
      this.pulseHudHitFocus();
    }
    return clamped;
  }

  public receiveDamage(attacker: ArenaUnit, move: PmdoMove, ctx: ArenaContext): number {
    const res = calculateDamage(attacker, this, move, ctx.rng);
    return this.applyDamageResult(res, ctx, attacker, move);
  }

  public applyDamageResult(
    res: DamageResult,
    ctx: ArenaContext,
    attacker?: ArenaUnit,
    move?: PmdoMove,
    isUltimate = false
  ): number {
    if (this.estaDerrotado || res.damage <= 0) return 0;
    let effective = Math.min(res.damage, this.currentHp);
    if (this.currentHp - effective <= 0 && res.damage > 0) {
      const lethalEv: LethalDamageEvent = {
        defender: this,
        attacker,
        move,
        incomingDamage: res.damage,
      };
      ctx.hooks.emitLethalDamage(lethalEv, ctx.hookCtx);
      if (lethalEv.surviveWithHp && lethalEv.surviveWithHp > 0) {
        effective = Math.max(0, this.currentHp - lethalEv.surviveWithHp);
        if (lethalEv.consumedLabel) {
          ctx.spawnFloatingText(
            this.x,
            this.y - 32,
            lethalEv.consumedLabel,
            lethalEv.consumedColor ?? "#f5c221"
          );
        }
        ctx.playStatusVfx?.(this, "Protect_Yellow");
        ctx.playSfx?.("DUN_Protect", 0.24);
      }
    }
    this.currentHp -= effective;

    const nowSec = ctx.getBattleTime?.() ?? this.lastBattleTimeSec;
    if (
      effective > 0 &&
      this.counterUntilSec > nowSec &&
      attacker &&
      attacker !== this &&
      !attacker.estaDerrotado &&
      move &&
      attacker.isAlly !== this.isAlly
    ) {
      const cap = attacker.isBoss
        ? Math.max(1, Math.round(attacker.maxHp * 0.25))
        : attacker.maxHp;
      const reflectDmg = Math.min(cap, Math.max(1, Math.round(effective * this.counterMult)));
      const selfDex = this.transformedDexId ?? this.instanceData.dexId;
      const selfName =
        this.db.getPokemon(selfDex)?.name ?? this.instanceData.getSpecies(this.db).name;
      const reflected = attacker.dealDirectDamage(reflectDmg, ctx, {
        labelPrefix: "COUNTER -",
        color: "#fb923c",
        vfx: "Hit_Neutral",
        allowLethalHook: true,
        sourceName: selfName,
        moveName: "Counter",
      });
      if (reflected > 0) {
        this.statsDanoCausado += reflected;
        this.statsDanoUltimate += reflected;
      }
    }

    const ratio = res.damage > 0 ? effective / res.damage : 1;
    this.statsDanoRecebido += effective;
    this.statsDanoMitigado += Math.round(res.mitigated * ratio);

    if (effective > 0) {
      if (move?.category === "Physical") {
        this.statsRecebidoFisico += effective;
      } else if (move?.category === "Special") {
        this.statsRecebidoEspecial += effective;
      } else {
        this.statsRecebidoIndireto += effective;
      }

      if (attacker && attacker.isAlly !== this.isAlly) {
        if (move?.category === "Physical") {
          attacker.statsDanoFisico += effective;
        } else if (move?.category === "Special") {
          attacker.statsDanoEspecial += effective;
        } else {
          attacker.statsDanoIndireto += effective;
        }
        if (isUltimate) {
          attacker.statsDanoUltimate += effective;
        } else {
          attacker.statsDanoBasico += effective;
        }
      }
    }

    if (
      this.currentHp <= 0 &&
      this.destinyBondUntilSec > nowSec &&
      attacker &&
      attacker !== this &&
      !attacker.estaDerrotado &&
      attacker.isAlly !== this.isAlly
    ) {
      const dbDmg = attacker.isBoss
        ? Math.max(1, Math.round(attacker.maxHp * 0.2))
        : attacker.currentHp;
      const selfDex = this.transformedDexId ?? this.instanceData.dexId;
      const selfName =
        this.db.getPokemon(selfDex)?.name ?? this.instanceData.getSpecies(this.db).name;
      const dealtDb = attacker.dealDirectDamage(dbDmg, ctx, {
        labelPrefix: "DESTINY -",
        color: "#c084fc",
        vfx: "Dark_Pulse",
        allowLethalHook: !attacker.isBoss,
        sourceName: selfName,
        moveName: "Destiny Bond",
      });
      if (dealtDb > 0) {
        this.statsDanoCausado += dealtDb;
        this.statsDanoUltimate += dealtDb;
      }
    }

    if (this.currentHp <= 0 && !this.killedBy) {
      if (attacker && move) {
        const atkDex = attacker.transformedDexId ?? attacker.instanceData.dexId;
        const atkName = attacker.db.getPokemon(atkDex)?.name ?? attacker.instanceData.getSpecies(attacker.db).name;
        this.killedBy = {
          sourceName: atkName,
          moveName: move.name,
          damage: effective,
          isUltimate,
        };
      } else {
        this.killedBy = {
          sourceName: "Confusão",
          moveName: "Auto-dano",
          damage: effective,
        };
      }
    }

    this.refreshHpBar();
    ctx.spawnFloatingText(
      this.x,
      this.y - 24,
      `${effective}`,
      "#ff4d4d",
      res.isCrit,
      res.effectiveness
    );

    if (this.currentHp <= 0) {
      this.faint(ctx);
    } else {
      this.pulseHudHitFocus();
      this.gainEnergy(Math.max(4, Math.min(20, Math.round((effective / Math.max(1, this.maxHp)) * 55))), false);
      if (this.isPlayingAttackAnim) {
        this.sprite.setTint(0xff6b6b);
        this.scene.time.delayedCall(Math.max(70, 140 / ctx.speedMult), () => {
          if (!this.estaDerrotado) this.sprite.clearTint();
        });
      } else {
        this.playAnim("Hurt", this.facingDir);
        this.scene.time.delayedCall(Math.max(80, 180 / ctx.speedMult), () => {
          if (!this.estaDerrotado && !this.isPlayingAttackAnim) {
            this.playAnim("Idle", this.facingDir);
          }
        });
      }
    }
    return effective;
  }

  private processStatusTick(ctx: ArenaContext): void {
    if (this.estaDerrotado) return;
    ctx.hooks.emitActionEnd(
      {
        unit: this,
        battleTimeSec: ctx.getBattleTime?.() ?? this.lastBattleTimeSec,
      },
      ctx.hookCtx
    );
    if (this.estaDerrotado) return;

    if (
      (this.statusCondition === "POISON" || this.statusCondition === "BAD_POISON") &&
      this.ability === "Poison Heal"
    ) {
      if (this.currentHp < this.maxHp) {
        const heal = Math.max(1, Math.floor(this.maxHp * 0.06));
        this.healHp(heal, ctx, { label: `+${heal}`, color: "#4ade80", vfx: "Stat_Green_Ring" });
      }
      return;
    }

    if (
      this.statusCondition === "POISON" ||
      this.statusCondition === "BAD_POISON" ||
      this.statusCondition === "BURN"
    ) {
      let pct = 0.03;
      let tag = "BRN";
      let color = "#e67e22";
      let vfxName = "Burned";

      if (this.statusCondition === "POISON") {
        pct = 0.04;
        tag = "PSN";
        color = "#a855f7";
        vfxName = "Bubbles_Purple";
      } else if (this.statusCondition === "BAD_POISON") {
        this.toxicCounter = Math.min(5, this.toxicCounter + 1);
        pct = Math.min(0.15, 0.03 * this.toxicCounter);
        tag = "TOX";
        color = "#9333ea";
        vfxName = "Bubbles_Purple";
      }

      const dmg = Math.max(1, Math.floor(this.maxHp * pct));
      this.dealDirectDamage(dmg, ctx, {
        labelPrefix: `${tag} -`,
        color,
        vfx: vfxName,
        allowLethalHook: false,
        isIndirect: true,
      });
    }
  }

  public applyStatus(statusName: string, ctx: ArenaContext, source?: ArenaUnit): void {
    if (this.estaDerrotado) return;
    const clean = statusName.toUpperCase().trim();
    const prevParalyzed = this.statusCondition === "PARALYSIS";

    if (clean === "NONE") {
      this.statusCondition = "NONE";
      this.statusTimeRemainingSec = 0;
      this.statusVfxPulseSec = 0;
      this.toxicCounter = 0;
      this.refreshHpBar();
      if (prevParalyzed) ctx.onSpeedChanged?.();
      return;
    }

    // Transient combat disruptions do not overwrite major status conditions
    if (clean === "FLINCH") {
      const flinchEv: StatusAppliedEvent = { target: this, statusName: clean, cancel: false };
      ctx.hooks.emitStatusApplied(flinchEv, ctx.hookCtx);
      if (flinchEv.cancel) {
        if (flinchEv.cancelLabel) {
          ctx.spawnFloatingText(this.x, this.y - 26, flinchEv.cancelLabel, "#94a3b8");
        }
        return;
      }
      this.flinched = true;
      ctx.spawnFloatingText(this.x, this.y - 26, "RECUOU!", "#94a3b8");
      return;
    }
    if (clean === "IMMOBILIZED") {
      const immobEv: StatusAppliedEvent = { target: this, statusName: clean, cancel: false };
      ctx.hooks.emitStatusApplied(immobEv, ctx.hookCtx);
      if (immobEv.cancel) {
        if (immobEv.cancelLabel) {
          ctx.spawnFloatingText(this.x, this.y - 26, immobEv.cancelLabel, "#94a3b8");
        }
        return;
      }
      this.immobilizedSec = Math.max(this.immobilizedSec, 2.0);
      ctx.spawnFloatingText(this.x, this.y - 26, "PRESO!", "#cbd5e1");
      return;
    }

    // Elemental type immunities matching Pokémon rules (Poison Barb lets Poison affect Steel)
    const unitTypes = this.types;
    const canPoisonSteel =
      (source?.getHeldModifiers(ctx.getBattleTime?.() ?? this.lastBattleTimeSec).immunityBreakers.Steel ??
        0) > 0;
    if (
      (clean === "POISON" || clean === "BAD_POISON") &&
      (unitTypes.includes("Poison") || (unitTypes.includes("Steel") && !canPoisonSteel))
    ) {
      return;
    }
    if (clean === "BURN" && unitTypes.includes("Fire")) return;
    if (clean === "PARALYSIS" && unitTypes.includes("Electric")) return;
    if (clean === "FREEZE" && unitTypes.includes("Ice")) return;

    if (this.statusCondition !== "NONE") return;

    const statusEv: StatusAppliedEvent = {
      target: this,
      statusName: clean,
      cancel: false,
    };
    ctx.hooks.emitStatusApplied(statusEv, ctx.hookCtx);
    if (statusEv.cancel) {
      if (statusEv.cancelLabel) {
        ctx.spawnFloatingText(this.x, this.y - 28, statusEv.cancelLabel, "#94a3b8");
      }
      return;
    }

    this.statusCondition = clean;
    if (clean === "BAD_POISON") this.toxicCounter = 0;
    else if (clean === "SLEEP" || clean === "FREEZE") {
      this.statusTimeRemainingSec = 2.2;
      this.statusVfxPulseSec = 0.8;
    } else if (clean === "CONFUSION") {
      this.statusTimeRemainingSec = ctx.rng.rangeFloat(3.8, 5.5);
    }

    const style = STATUS_STYLE[clean];
    if (style) {
      ctx.spawnFloatingText(this.x, this.y - 28, style.label, style.color);
      if (style.vfx) {
        ctx.playStatusVfx?.(this, style.vfx);
      }
    }

    this.refreshHpBar();
    if (!prevParalyzed && this.statusCondition === "PARALYSIS") {
      ctx.onSpeedChanged?.();
    }
  }

  private faint(ctx: ArenaContext): void {
    this.estaDerrotado = true;
    this.statusCondition = "NONE";
    this.semiInvulnState = "NONE";
    this.leechSeedRemainingSec = 0;
    this.leechSeedTickSec = 0;
    this.leechSeedDrainPct = 0.1;
    this.leechSeedBy = null;
    this.boundRemainingSec = 0;
    this.boundBy = null;
    this.scene?.tweens?.killTweensOf([this.sprite, this.shadow]);
    this.sprite?.setY(this.baseSpriteOffsetY);
    this.shadow?.setScale(1, 1);
    this.shadow?.setAlpha(1);
    if (this.hudEl) this.hudEl.style.display = "none";
    if (this.qmarkEl) this.qmarkEl.style.display = "none";
    this.bossAura?.setVisible(false);
    this.shinyAura?.setVisible(false);
    this.shinySparkleEvent?.remove(false);
    this.shinySparkleEvent = null;
    this.sprite.setAlpha(0.35);
    this.sprite.setTint(0x666677);
    this.sprite.anims.stop();
    this.setDepth(2);
    ctx.onUnitDefeated(this);
  }

  public override destroy(fromScene?: boolean): void {
    this.shinySparkleEvent?.remove(false);
    this.shinySparkleEvent = null;
    this.detachHud();
    super.destroy(fromScene);
  }
}

export { PROJECTILE_ANIM_DURATION_MS };
