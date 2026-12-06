import Phaser from "phaser";
import { WEATHER_META, type WeatherSnapshot } from "../core/BattleField";
import { eggSystem, type DroppedLootItem } from "../core/EggSystem";
import type { TowerRunSummary } from "../core/BattleTowerManager";
import { gameDb } from "../core/GameDatabase";
import { getIvColorHex, isRainbowIv } from "../core/IvColors";
import { playerData } from "../core/PlayerData";
import { PokemonInstance } from "../core/PokemonInstance";
import { ALL_TYPES, TYPE_COLORS } from "../core/TypeChart";
import {
  formatHeldItemSummary,
  getHeldItemRarity,
  getHeldItemTemplate,
} from "../data/heldItems";
import { attemptCapture, isDaytime, resolveBallMultiplier } from "../core/CaptureManager";
import { findMapStage, isNoCaptureBattle } from "../data/kantoMaps";
import { ArenaScene, type BattleResultSummary } from "../phaser/ArenaScene";
import { GRID_HEIGHT, GRID_WIDTH, TILE_SIZE } from "../phaser/ArenaUnit";
import {
  openBattleTowerFloorSelector,
  openBattleTowerResultModal,
} from "./modals/BattleTowerModal";
import { openEvolutionModal } from "./modals/EvolutionModal";
import { mountFusionOverlay, type FusionOverlayController } from "./modals/FusionModal";
import { openHeldItemsModal } from "./modals/HeldItemsModal";
import { openInventoryModal } from "./modals/InventoryModal";
import { openMapEditorModal } from "./modals/MapEditorModal";
import { openMapSelectorModal } from "./modals/MapSelectorModal";
import { openConfirmModal, openModalOverlay } from "./modals/modalUtils";
import { openPokedexModal } from "./modals/PokedexModal";
import { openPostBattleModal } from "./modals/PostBattleModal";
import { openShopModal } from "./modals/ShopModal";
import { openStatusModal } from "./modals/StatusModal";
import { openAutoRepeatModal, openVipModal } from "./modals/VipModal";
import { createPmdPortrait } from "./spriteThumb";

const MULTIPLO_MONEY = 8.0; // 4x over previous 2.0
const MULTIPLO_XP = 100.0;
const MEDIA_BASE_STATUS = 500.0;
const LATE_XP_START_LEVEL = 20.0;
const LATE_XP_EXPONENT = 0.85;
const BOSS_REWARD_MULTIPLIER = 3.0;

const TOUCH_DRAG_OFFSET_Y = 0;

export class AppShell {
  private root: HTMLElement;
  private shellEl!: HTMLElement;
  private arenaScene!: ArenaScene;
  private speedIndex = 0;
  private getSpeedOptions(): number[] {
    return playerData.isVipActive() ? [1, 2, 4, 5] : [1, 2, 4];
  }

  private goldTextEl!: HTMLElement;
  private capTextEl!: HTMLButtonElement;
  private dayNightEl!: HTMLElement;
  private allyCounterEl!: HTMLElement;
  private stageBadgeEl!: HTMLElement;
  private timerBadgeEl!: HTMLElement;
  private weatherBadgeEl!: HTMLElement;
  private arenaWrapperEl!: HTMLElement;
  private rosterPanelEl!: HTMLElement;
  private benchDropBannerEl!: HTMLElement;
  private rosterGridEl!: HTMLElement;
  private sortLvlBtnEl!: HTMLButtonElement;
  private sortIvBtnEl!: HTMLButtonElement;
  private favFilterBtnEl!: HTMLButtonElement;
  private startBtn!: HTMLButtonElement;
  private retryBtn!: HTMLButtonElement;
  private prepFocusBtn!: HTMLButtonElement;
  private mapsBtn!: HTMLButtonElement;
  private speedBtn!: HTMLButtonElement;
  private fusionBtn!: HTMLButtonElement;
  private towerBtn!: HTMLButtonElement;
  private vipBtn!: HTMLButtonElement;
  private autoRepeatBtn!: HTMLButtonElement;
  private autoRepeatTimer: number | null = null;
  private autoToastEl!: HTMLElement;
  private activeFusion: FusionOverlayController | null = null;
  private isArenaDragging = false;
  private dragGhostEl: HTMLElement | null = null;
  private suppressSlotClickUntil = 0;
  private cleanupRosterDrag: (() => void) | null = null;

  constructor(root: HTMLElement) {
    this.root = root;
  }

  private updateDayNightUi(): void {
    if (!this.dayNightEl) return;
    const day = isDaytime();
    this.dayNightEl.textContent = day ? "☀️ Dia" : "🌙 Noite";
    this.dayNightEl.classList.toggle("is-day", day);
    this.dayNightEl.classList.toggle("is-night", !day);
    this.dayNightEl.title = day
      ? "Período atual: Dia (06h–17h59) • Sun Ball 4x e Eevee → Espeon"
      : "Período atual: Noite (18h–05h59) • Dusk Ball 4x e Eevee → Umbreon";
    this.arenaWrapperEl?.classList.toggle("is-night-ambience", !day);
  }

  private updateWeatherBadge(snap: WeatherSnapshot): void {
    if (!this.weatherBadgeEl) return;
    if (snap.type === "NONE") {
      this.weatherBadgeEl.style.display = "none";
      return;
    }
    const meta = WEATHER_META[snap.type];
    this.weatherBadgeEl.style.display = "inline-flex";
    this.weatherBadgeEl.style.borderColor = snap.suppressed ? "#64748b" : meta.color;
    this.weatherBadgeEl.style.color = snap.suppressed ? "#94a3b8" : meta.color;
    this.weatherBadgeEl.title = meta.description;
    this.weatherBadgeEl.textContent = snap.suppressed
      ? `${meta.icon} ${meta.name} (Anulado)`
      : `${meta.icon} ${meta.name}`;
  }

  private showDragGhost(mon: PokemonInstance, clientX: number, clientY: number): void {
    this.hideDragGhost();
    const ghost = document.createElement("div");
    ghost.className = "drag-poke-ghost";
    ghost.append(createPmdPortrait(mon.dexId, mon.isShiny, 48));
    ghost.style.left = `${clientX}px`;
    ghost.style.top = `${clientY}px`;
    document.body.append(ghost);
    this.dragGhostEl = ghost;
  }

  private moveDragGhost(clientX: number, clientY: number): void {
    if (!this.dragGhostEl) return;
    this.dragGhostEl.style.left = `${clientX}px`;
    this.dragGhostEl.style.top = `${clientY}px`;
  }

  private hideDragGhost(): void {
    if (this.dragGhostEl) {
      this.dragGhostEl.remove();
      this.dragGhostEl = null;
    }
  }

  private closeFusionOverlay(): void {
    if (!this.activeFusion) return;
    const f = this.activeFusion;
    this.activeFusion = null;
    f.close();
  }

  public mount(): void {
    this.root.innerHTML = "";
    const shell = document.createElement("div");
    shell.className = "app-shell";
    this.shellEl = shell;

    // 1. Top Bar with real Godot icons
    const topBar = document.createElement("div");
    topBar.className = "top-bar";

    const navTabs = document.createElement("div");
    navTabs.className = "nav-tabs";

    const invBtn = this.makeTabBtn("./assets/ui/backpack.png", "Itens", () => {
      this.closeFusionOverlay();
      openInventoryModal(() => this.renderRoster(), "items");
    });
    const heldItemsBtn = this.makeTabBtn(
      "",
      "Held Items",
      () => {
        this.closeFusionOverlay();
        openHeldItemsModal(() => {
          this.arenaScene.syncAllyHeldItems();
          this.renderRoster();
        });
      },
      "💎"
    );
    this.towerBtn = this.makeTabBtn(
      "",
      "Battle Tower",
      () => {
        if (this.arenaScene.isBattleActive() || playerData.isInTutorial) return;
        this.closeFusionOverlay();
        openBattleTowerFloorSelector((floor) => {
          this.arenaScene.evacuateAllies();
          this.renderRoster();
          void this.arenaScene.loadBattleTower(floor);
        });
      },
      "🏰"
    );
    this.towerBtn.style.display = playerData.isBattleTowerUnlocked() ? "inline-flex" : "none";
    const shopBtn = this.makeTabBtn("./assets/ui/shop.png", "Loja", () => {
      this.closeFusionOverlay();
      openShopModal();
    });
    const dexBtn = this.makeTabBtn("./assets/ui/pokedex.png", "Pokédex", () => {
      this.closeFusionOverlay();
      openPokedexModal();
    });
    this.fusionBtn = this.makeTabBtn("./assets/ui/fusion.png", "Fusão", () => {
      if (this.activeFusion) {
        this.closeFusionOverlay();
        return;
      }
      this.fusionBtn.classList.add("active");
      this.activeFusion = mountFusionOverlay(
        this.arenaWrapperEl,
        (id) => this.arenaScene.isInstanceInArena(id),
        () => this.renderRoster(),
        () => {
          this.activeFusion = null;
          this.fusionBtn.classList.remove("active");
          this.renderRoster();
        }
      );
      this.renderRoster();
    });
    const editorBtn = this.makeTabBtn("./assets/ui/map.png", "Criar Mapa", () => {
      if (this.arenaScene.isBattleActive()) return;
      this.closeFusionOverlay();
      openMapEditorModal(
        playerData.currentMapId,
        playerData.currentDifficulty,
        (mapId, diff) => {
          this.arenaScene.evacuateAllies();
          void this.arenaScene.loadStage(mapId, diff);
        }
      );
    });
    const resetBtn = this.makeTabBtn(
      "",
      "Novo Save",
      () => {
        this.closeFusionOverlay();
        openConfirmModal(
          "Reiniciar Save",
          "Deseja apagar o progresso atual e recomeçar do Tutorial?",
          "Sim, Reiniciar",
          () => {
            this.arenaScene.evacuateAllies();
            playerData.startNewGame(gameDb);
            void this.arenaScene.loadStage(playerData.currentMapId, playerData.currentDifficulty);
            this.renderRoster();
          }
        );
      },
      "🔄"
    );

    this.vipBtn = this.makeTabBtn(
      "",
      "VIP",
      () => {
        openVipModal(() => this.refreshHeaderStats());
      },
      "👑"
    );

    navTabs.append(
      invBtn,
      heldItemsBtn,
      this.towerBtn,
      shopBtn,
      dexBtn,
      this.fusionBtn,
      this.vipBtn,
      editorBtn,
      resetBtn
    );

    if (import.meta.env.DEV) {
      const devBtn = this.makeTabBtn(
        "",
        "Dev Tests",
        () => {
          if (this.arenaScene.isBattleActive()) return;
          this.closeFusionOverlay();
          void this.openDevTestsModal();
        },
        "🧪"
      );
      navTabs.append(devBtn);
    }

    const topRight = document.createElement("div");
    topRight.className = "top-right-info";

    this.capTextEl = document.createElement("button");
    this.capTextEl.className = "cap-pill";
    this.capTextEl.style.cursor = "pointer";
    this.capTextEl.title = "Clique para ver suas Insígnias de Kanto";
    this.capTextEl.addEventListener("click", () =>
      openInventoryModal(() => this.renderRoster(), "badges")
    );

    this.dayNightEl = document.createElement("div");
    this.dayNightEl.className = "day-night-pill";

    this.goldTextEl = document.createElement("div");
    this.goldTextEl.className = "gold-pill";

    topRight.append(this.dayNightEl, this.capTextEl, this.goldTextEl);
    window.setInterval(() => this.updateDayNightUi(), 60_000);
    topBar.append(navTabs, topRight);

    // 2. Main Body (Arena + Right Sidebar)
    const body = document.createElement("div");
    body.className = "main-body";

    const arenaWrapper = document.createElement("div");
    arenaWrapper.className = "arena-wrapper";
    this.arenaWrapperEl = arenaWrapper;

    const phaserMount = document.createElement("div");
    phaserMount.id = "phaser-mount";

    const hudOverlay = document.createElement("div");
    hudOverlay.id = "arena-hud-overlay";
    hudOverlay.className = "arena-hud-layer";

    const hudLeft = document.createElement("div");
    hudLeft.className = "arena-hud-top-left";
    this.stageBadgeEl = document.createElement("div");
    this.stageBadgeEl.className = "stage-badge";
    hudLeft.append(this.stageBadgeEl);

    this.allyCounterEl = document.createElement("div");
    this.allyCounterEl.className = "ally-counter";
    this.allyCounterEl.textContent = "0/1";

    this.timerBadgeEl = document.createElement("div");
    this.timerBadgeEl.className = "battle-timer-badge";
    this.timerBadgeEl.textContent = "Tempo: 0.00s";

    this.weatherBadgeEl = document.createElement("div");
    this.weatherBadgeEl.className = "battle-weather-badge";
    this.weatherBadgeEl.style.display = "none";

    this.autoToastEl = document.createElement("div");
    this.autoToastEl.style.cssText =
      "position:absolute;bottom:8px;left:50%;transform:translateX(-50%);z-index:20;padding:4px 10px;border-radius:999px;background:rgba(14,18,29,0.92);border:1px solid #f5c221;color:#f5c221;font-size:11px;font-weight:700;display:none;pointer-events:none;white-space:nowrap;max-width:92%;overflow:hidden;text-overflow:ellipsis;";

    arenaWrapper.append(
      phaserMount,
      hudOverlay,
      hudLeft,
      this.allyCounterEl,
      this.timerBadgeEl,
      this.weatherBadgeEl,
      this.autoToastEl
    );

    // Right Sidebar
    const sidebar = document.createElement("div");
    sidebar.className = "sidebar";

    const rosterPanel = document.createElement("div");
    rosterPanel.className = "roster-panel";
    this.rosterPanelEl = rosterPanel;

    const benchDropBanner = document.createElement("div");
    benchDropBanner.className = "bench-drop-banner";
    benchDropBanner.textContent = "↩ Solte aqui para devolver ao banco";
    benchDropBanner.style.display = "none";
    this.benchDropBannerEl = benchDropBanner;

    const filterRow = document.createElement("div");
    filterRow.className = "filter-row";

    const sortLvlBtn = document.createElement("button");
    sortLvlBtn.type = "button";
    sortLvlBtn.className = "filter-btn";
    sortLvlBtn.textContent = "Lvl";
    sortLvlBtn.addEventListener("click", () => {
      if (playerData.activeSortType !== "level") {
        playerData.activeSortType = "level";
        playerData.activeSortDesc = true;
      } else if (playerData.activeSortDesc) {
        playerData.activeSortDesc = false;
      } else {
        playerData.activeSortType = "default";
        playerData.activeSortDesc = true;
      }
      this.renderRoster();
    });
    this.sortLvlBtnEl = sortLvlBtn;

    const sortIvBtn = document.createElement("button");
    sortIvBtn.type = "button";
    sortIvBtn.className = "filter-btn";
    sortIvBtn.textContent = "IV";
    sortIvBtn.addEventListener("click", () => {
      if (playerData.activeSortType !== "iv") {
        playerData.activeSortType = "iv";
        playerData.activeSortDesc = true;
      } else if (playerData.activeSortDesc) {
        playerData.activeSortDesc = false;
      } else {
        playerData.activeSortType = "default";
        playerData.activeSortDesc = true;
      }
      this.renderRoster();
    });
    this.sortIvBtnEl = sortIvBtn;

    const favFilterBtn = document.createElement("button");
    favFilterBtn.type = "button";
    favFilterBtn.className = "filter-btn filter-fav-btn";
    favFilterBtn.textContent = "♡";
    favFilterBtn.addEventListener("click", () => {
      playerData.activeFavFilter = !playerData.activeFavFilter;
      this.renderRoster();
    });
    this.favFilterBtnEl = favFilterBtn;

    const typeSelect = document.createElement("select");
    typeSelect.id = "roster-type-filter";
    typeSelect.name = "rosterTypeFilter";
    typeSelect.className = "filter-select";
    for (const t of ["All", ...ALL_TYPES]) {
      const opt = document.createElement("option");
      opt.value = t;
      opt.textContent = t === "All" ? "Todos" : t;
      opt.style.backgroundColor = "#141824";
      opt.style.color = t === "All" ? "#f2f5fa" : TYPE_COLORS[t] ?? "#f2f5fa";
      opt.style.fontWeight = "800";
      typeSelect.append(opt);
    }

    const syncTypeSelectColor = () => {
      const c = typeSelect.value === "All" ? "" : TYPE_COLORS[typeSelect.value] ?? "";
      typeSelect.style.color = c || "#ffffff";
      typeSelect.style.borderColor = c || "";
    };

    typeSelect.value = playerData.activeTypeFilter;
    syncTypeSelectColor();
    typeSelect.addEventListener("change", () => {
      playerData.activeTypeFilter = typeSelect.value;
      syncTypeSelectColor();
      this.renderRoster();
    });

    filterRow.append(sortLvlBtn, sortIvBtn, favFilterBtn, typeSelect);

    this.rosterGridEl = document.createElement("div");
    this.rosterGridEl.className = "roster-grid";
    rosterPanel.append(this.benchDropBannerEl, filterRow, this.rosterGridEl);

    const actions = document.createElement("div");
    actions.className = "sidebar-actions";

    this.mapsBtn = document.createElement("button");
    this.mapsBtn.className = "btn btn-accent";
    this.mapsBtn.innerHTML = `<img src="./assets/ui/map.png" class="tab-icon" alt="" /> Selecionar Mapa`;
    this.mapsBtn.addEventListener("click", () => {
      if (this.arenaScene.isBattleActive() || playerData.isInTutorial) return;
      this.closeFusionOverlay();
      this.arenaScene.evacuateAllies();
      playerData.retryStageKey = "";
      playerData.retrySquad = [];
      this.updateRetryButton();
      this.renderRoster();
      openMapSelectorModal((mapId, diff) => {
        void this.arenaScene.loadStage(mapId, diff);
      });
    });

    const startRow = document.createElement("div");
    startRow.className = "start-row";

    this.retryBtn = document.createElement("button");
    this.retryBtn.className = "btn btn-secondary";
    this.retryBtn.textContent = "Repetir Time";
    this.retryBtn.style.display = "none";
    this.retryBtn.addEventListener("click", () => this.applyRetrySquad());

    this.prepFocusBtn = document.createElement("button");
    this.prepFocusBtn.type = "button";
    this.prepFocusBtn.className = "btn btn-card";
    this.prepFocusBtn.textContent = "👁️ Focos";
    this.prepFocusBtn.title = "Mostrar ou ocultar todas as setas de foco na preparação";
    this.prepFocusBtn.addEventListener("click", () => {
      const active = this.arenaScene.toggleShowAllPrepFocus();
      this.prepFocusBtn.className = `btn ${active ? "btn-accent" : "btn-card"}`;
    });

    this.startBtn = document.createElement("button");
    this.startBtn.className = "btn btn-primary";
    this.startBtn.textContent = "Iniciar Batalha";
    this.startBtn.disabled = true;
    this.startBtn.addEventListener("click", () => this.onStartBattleClicked());

    this.autoRepeatBtn = document.createElement("button");
    this.autoRepeatBtn.type = "button";
    this.autoRepeatBtn.className = "btn btn-secondary";
    this.autoRepeatBtn.textContent = "🔁 Auto";
    this.autoRepeatBtn.style.display = "none";
    this.autoRepeatBtn.addEventListener("click", () => {
      if (this.arenaScene.isBattleActive() && playerData.autoRepeat.enabled) {
        playerData.autoRepeat.enabled = false;
        if (this.autoRepeatTimer !== null) {
          window.clearTimeout(this.autoRepeatTimer);
          this.autoRepeatTimer = null;
        }
        playerData.notify();
        this.refreshHeaderStats();
        return;
      }
      openAutoRepeatModal(() => this.refreshHeaderStats());
    });

    startRow.append(this.retryBtn, this.prepFocusBtn, this.autoRepeatBtn, this.startBtn);

    this.speedBtn = document.createElement("button");
    this.speedBtn.className = "btn btn-accent";
    this.speedBtn.textContent = "⚡ Speed: 1x";
    this.speedBtn.style.display = "none";
    this.speedBtn.addEventListener("click", () => {
      const opts = this.getSpeedOptions();
      this.speedIndex = (this.speedIndex + 1) % opts.length;
      const mult = opts[this.speedIndex];
      this.speedBtn.textContent = `⚡ Speed: ${mult}x`;
      this.arenaScene.setSpeedMultiplier(mult);
    });

    actions.append(this.mapsBtn, startRow, this.speedBtn);
    sidebar.append(rosterPanel, actions);
    body.append(arenaWrapper, sidebar);
    shell.append(topBar, body);

    const rotateOverlay = document.createElement("div");
    rotateOverlay.className = "rotate-phone-overlay";
    rotateOverlay.innerHTML = `
      <svg class="rotate-phone-icon" viewBox="0 0 64 64" width="68" height="68" fill="none" stroke="#f5c221" stroke-width="3">
        <rect x="18" y="8" width="28" height="48" rx="5" fill="#141824"/>
        <circle cx="32" cy="49" r="2" fill="#f5c221"/>
        <line x1="27" y1="13" x2="37" y2="13" stroke-linecap="round"/>
      </svg>
      <div style="font-size:20px;color:#f5c221;font-weight:800">Gire o celular</div>
      <div style="font-size:13px;color:#cdd6e8;max-width:280px;line-height:1.4">
        Pokémon Arena foi feito para jogar na horizontal (paisagem).
      </div>
    `;

    this.root.append(shell, rotateOverlay);

    const syncOverlayBounds = () => {
      const canvas = phaserMount.querySelector("canvas");
      if (!canvas) return;
      const wRect = arenaWrapper.getBoundingClientRect();
      const cRect = canvas.getBoundingClientRect();
      if (cRect.width <= 0 || cRect.height <= 0) return;
      hudOverlay.style.left = `${cRect.left - wRect.left}px`;
      hudOverlay.style.top = `${cRect.top - wRect.top}px`;
      hudOverlay.style.width = `${cRect.width}px`;
      hudOverlay.style.height = `${cRect.height}px`;
    };

    // 3. Boot Phaser 3 into phaserMount
    this.arenaScene = new ArenaScene();
    this.arenaScene.setHudOverlay(hudOverlay);
    this.arenaScene.setCallbacks({
      onStageReady: (stage, diff, maxAllies) => {
        this.setBattleActiveLayout(false);
        this.stageBadgeEl.textContent = this.arenaScene.isInBattleTower()
          ? `🏰 ${stage.name}`
          : `${stage.name} • Dif. ${diff.label}`;
        this.updateAllyCounter(0, maxAllies);
        this.updateRetryButton();
        this.prepFocusBtn.style.display = "inline-flex";
        this.prepFocusBtn.className = `btn ${this.arenaScene.getShowAllPrepFocus() ? "btn-accent" : "btn-card"}`;
        this.mapsBtn.disabled = playerData.isInTutorial;
        this.speedBtn.style.display = "none";
        this.renderRoster();
        requestAnimationFrame(syncOverlayBounds);
      },
      onBattleTowerWaveChanged: (floor, isBoss) => {
        this.stageBadgeEl.textContent = isBoss
          ? `🏰 Battle Tower • Andar ${floor} 👑 BOSS`
          : `🏰 Battle Tower • Andar ${floor}`;
      },
      onBattleTowerRunEnded: (summary) => this.handleBattleTowerRunEnded(summary),
      onAllyCountChanged: (count, maxAllies) => {
        this.updateAllyCounter(count, maxAllies);
        this.renderRoster();
      },
      onInspectPokemon: (instance, isBoss) => {
        const isAlly = playerData.roster.some((r) => r.uniqueId === instance.uniqueId);
        const canRemove =
          isAlly &&
          !this.arenaScene.isBattleActive() &&
          this.arenaScene.isInstanceInArena(instance.uniqueId);
        if (isAlly && !this.arenaScene.isBattleActive()) {
          this.arenaScene.setPinnedPrepUnit(instance.uniqueId);
        }
        const inArena = isAlly && this.arenaScene.isInstanceInArena(instance.uniqueId);
        openStatusModal(
          instance,
          isAlly,
          isBoss,
          () => {
            this.arenaScene.syncAllyHeldItems();
            this.renderRoster();
          },
          "status",
          undefined,
          canRemove
            ? () => {
                this.arenaScene.removeAlly(instance.uniqueId);
                this.renderRoster();
              }
            : undefined,
          this.arenaScene.getUnitHeldItems(instance.uniqueId),
          () => this.arenaScene.getLiveUnitSnapshot(instance.uniqueId),
          () => this.arenaScene.setPinnedPrepUnit(null),
          true,
          isAlly
            ? {
                inArena,
                isBattleActive: this.arenaScene.isBattleActive(),
                onSold: () => this.renderRoster(),
              }
            : undefined
        );
      },
      onArenaDragStart: (inst) => {
        this.isArenaDragging = true;
        this.benchDropBannerEl.classList.remove("is-fusion");
        this.benchDropBannerEl.textContent = "↩ Solte aqui para devolver ao banco";
        this.rosterPanelEl.classList.add("is-drop-remove");
        this.benchDropBannerEl.style.display = "block";
        this.showDragGhost(inst, -999, -999);
      },
      onArenaDragMove: (cx, cy, outsideArena) => {
        this.moveDragGhost(cx, cy);
        this.rosterPanelEl.classList.toggle("is-drop-hover", outsideArena);
      },
      onArenaDragEnd: () => {
        this.isArenaDragging = false;
        this.hideDragGhost();
        this.rosterPanelEl.classList.remove("is-drop-remove", "is-drop-hover");
        if (!this.activeFusion) {
          this.benchDropBannerEl.style.display = "none";
        }
      },
      onTimerUpdated: (sec) => {
        this.timerBadgeEl.textContent = `Tempo: ${sec.toFixed(2)}s`;
      },
      onWeatherChanged: (snap) => this.updateWeatherBadge(snap),
      onBattleEnded: (summary) => this.handleBattleEnded(summary),
    });

    new Phaser.Game({
      type: Phaser.AUTO,
      parent: phaserMount,
      width: 15 * TILE_SIZE,
      height: 11 * TILE_SIZE,
      backgroundColor: "#0d111a",
      pixelArt: true,
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      scene: [this.arenaScene],
    });

    window.addEventListener("pokemon-arena:navigate-stage", (ev) => {
      const detail = (ev as CustomEvent<{ mapId?: string; difficulty?: number }>).detail;
      if (!detail?.mapId || this.arenaScene.isBattleActive() || playerData.isInTutorial) return;
      const targetDiff = detail.difficulty ?? 1;
      const found = findMapStage(detail.mapId, targetDiff);
      if (!found || !playerData.isStageDifficultyUnlocked(found.map, targetDiff)) return;
      playerData.currentMapId = detail.mapId;
      playerData.currentDifficulty = targetDiff;
      playerData.notify();
      void this.arenaScene.loadStage(detail.mapId, targetDiff);
    });

    const resizeObs = new ResizeObserver(() => requestAnimationFrame(syncOverlayBounds));
    resizeObs.observe(arenaWrapper);
    window.addEventListener("resize", syncOverlayBounds);
    requestAnimationFrame(syncOverlayBounds);

    // 4. Subscribe to PlayerData updates
    playerData.subscribe(() => {
      this.refreshHeaderStats();
      this.renderRoster();
    });
    this.refreshHeaderStats();
    this.renderRoster();
  }

  private makeTabBtn(
    iconPath: string,
    label: string,
    onClick: () => void,
    emojiIcon?: string
  ): HTMLButtonElement {
    const btn = document.createElement("button");
    btn.className = "btn btn-tab";
    if (iconPath) {
      btn.innerHTML = `<img src="${iconPath}" class="tab-icon" alt="" /><span class="tab-label">${label}</span>`;
      btn.title = label;
      btn.setAttribute("aria-label", label);
    } else if (emojiIcon) {
      btn.innerHTML = `<span class="tab-emoji" aria-hidden="true">${emojiIcon}</span><span class="tab-label">${label}</span>`;
      btn.title = `${emojiIcon} ${label}`;
      btn.setAttribute("aria-label", `${emojiIcon} ${label}`);
    } else {
      btn.textContent = label;
      btn.title = label;
    }
    btn.addEventListener("click", onClick);
    return btn;
  }

  private setBattleActiveLayout(active: boolean): void {
    this.shellEl?.classList.toggle("is-battle-active", active);
    requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
  }

  private refreshHeaderStats(): void {
    this.goldTextEl.innerHTML = `<img src="./assets/ui/moeda.png" class="coin-icon" alt="G" /><span>${playerData.money} G</span>`;
    this.capTextEl.textContent = `Level Cap: ${playerData.getCurrentLevelCap()}`;
    this.updateDayNightUi();
    if (this.towerBtn) {
      this.towerBtn.style.display = playerData.isBattleTowerUnlocked() ? "inline-flex" : "none";
    }
    if (this.mapsBtn && (!this.arenaScene || !this.arenaScene.isBattleActive())) {
      this.mapsBtn.disabled = playerData.isInTutorial;
    }
    const vip = playerData.isVipActive();
    if (this.vipBtn) {
      this.vipBtn.style.borderColor = vip ? "#f5c221" : "";
      this.vipBtn.style.color = vip ? "#f5c221" : "";
    }
    const opts = this.getSpeedOptions();
    if (this.speedIndex >= opts.length) {
      this.speedIndex = opts.length - 1;
    }
    if (this.autoRepeatBtn) {
      const canAuto = vip && !playerData.isInTutorial && !this.arenaScene?.isInBattleTower();
      this.autoRepeatBtn.style.display = canAuto ? "inline-flex" : "none";
      const running = canAuto && playerData.autoRepeat.enabled;
      this.autoRepeatBtn.className = `btn ${running ? "btn-accent" : "btn-card"}`;
      this.autoRepeatBtn.textContent =
        running && this.arenaScene?.isBattleActive()
          ? "⏹️ Parar Auto"
          : running
            ? "🔁 Auto: ON"
            : "🔁 Auto";
    }
  }

  private updateAllyCounter(count: number, maxAllies: number): void {
    this.allyCounterEl.textContent = `${count}/${maxAllies}`;
    this.allyCounterEl.classList.toggle("full", count >= maxAllies);
    if (!this.arenaScene.isBattleActive()) {
      this.startBtn.disabled = count === 0;
    }
  }

  private updateRetryButton(): void {
    if (this.arenaScene?.isInBattleTower()) {
      this.retryBtn.style.display = "none";
      return;
    }
    const key = `${playerData.currentMapId}_${playerData.currentDifficulty}`;
    const hasRetry = playerData.retryStageKey === key && playerData.retrySquad.length > 0;
    this.retryBtn.style.display = hasRetry ? "inline-flex" : "none";
  }

  private applyRetrySquad(): void {
    if (this.arenaScene.isBattleActive()) return;
    this.arenaScene.evacuateAllies();
    for (const entry of playerData.retrySquad) {
      const inst = playerData.roster.find((p) => p.uniqueId === entry.instanceId);
      if (inst) {
        this.arenaScene.placeAlly(inst, entry.x, entry.y);
      }
    }
    this.renderRoster();
  }

  private onStartBattleClicked(): void {
    if (this.arenaScene.isBattleActive() || this.arenaScene.getAllyCount() === 0) return;
    this.closeFusionOverlay();

    if (!this.arenaScene.isInBattleTower()) {
      playerData.retryStageKey = `${playerData.currentMapId}_${playerData.currentDifficulty}`;
      playerData.retrySquad = this.arenaScene.getRetrySquad();
    }

    this.startBtn.disabled = true;
    this.retryBtn.style.display = "none";
    this.prepFocusBtn.style.display = "none";
    this.mapsBtn.disabled = true;
    const opts = this.getSpeedOptions();
    if (this.speedIndex >= opts.length) this.speedIndex = opts.length - 1;
    this.speedBtn.style.display = "inline-flex";
    this.speedBtn.textContent = `⚡ Speed: ${opts[this.speedIndex]}x`;
    this.timerBadgeEl.textContent = "⏳ Preparando...";
    this.arenaScene.setSpeedMultiplier(opts[this.speedIndex]);
    this.setBattleActiveLayout(true);
    void this.arenaScene.startBattle();
  }

  private handleBattleTowerRunEnded(summary: TowerRunSummary): void {
    this.setBattleActiveLayout(false);
    this.speedBtn.style.display = "none";
    this.mapsBtn.disabled = playerData.isInTutorial;
    openBattleTowerResultModal(
      summary,
      () => {
        void this.arenaScene.loadStage(playerData.currentMapId, playerData.currentDifficulty);
        this.renderRoster();
      },
      () => {
        this.arenaScene.syncAllyHeldItems();
        this.renderRoster();
      }
    );
  }

  private handleBattleEnded(summary: BattleResultSummary): void {
    this.setBattleActiveLayout(false);
    this.speedBtn.style.display = "none";
    this.mapsBtn.disabled = playerData.isInTutorial;

    if (import.meta.env.DEV && this.arenaScene.isDevTestMode()) {
      const stageId = this.arenaScene.getDevTestStageId();
      openModalOverlay("🧪 Resultado do Teste Dev", (body, close) => {
        const info = document.createElement("div");
        info.className = "sub-panel";
        info.style.padding = "12px";
        info.innerHTML = `
          <div style="font-weight:800;font-size:15px;color:${summary.victory ? "#4ade80" : "#f87171"};margin-bottom:6px;">
            ${summary.victory ? "✅ Vitória dos Aliados" : "❌ Vitória dos Inimigos"} • ${summary.durationSeconds.toFixed(2)}s
          </div>
          <div style="font-size:12px;color:#cbd5e1;">
            Cenário: <strong>${summary.mapStage.name}</strong> (save do jogador não foi alterado).
          </div>
        `;
        const row = document.createElement("div");
        row.style.display = "flex";
        row.style.gap = "8px";
        row.style.justifyContent = "flex-end";
        row.style.marginTop = "12px";

        const replayBtn = document.createElement("button");
        replayBtn.type = "button";
        replayBtn.className = "btn btn-primary";
        replayBtn.textContent = "Recarregar Fase Dev";
        replayBtn.addEventListener("click", () => {
          close();
          if (stageId) {
            void import("../dev/devTestStages").then((mod) => {
              const found = mod.DEV_TEST_STAGES.find((s) => s.id === stageId);
              if (found) void this.arenaScene.loadDevTestStage(found);
            });
          }
        });

        const backBtn = document.createElement("button");
        backBtn.type = "button";
        backBtn.className = "btn btn-secondary";
        backBtn.textContent = "Voltar ao Jogo";
        backBtn.addEventListener("click", () => {
          close();
          this.arenaScene.evacuateAllies();
          void this.arenaScene.loadStage(playerData.currentMapId, playerData.currentDifficulty);
          this.renderRoster();
        });

        const reportBtn = document.createElement("button");
        reportBtn.type = "button";
        reportBtn.className = "btn btn-info";
        reportBtn.textContent = "📊 Relatório";
        reportBtn.addEventListener("click", () => {
          close();
          openPostBattleModal(
            { ...summary, enemiesForCapture: [] },
            0,
            0,
            false,
            () => {},
            [],
            "stats"
          );
        });

        row.append(backBtn, reportBtn, replayBtn);
        body.append(info, row);
      });
      return;
    }

    let goldDelta = 0;
    let xpGranted = 0;

    if (summary.victory) {
      const isTutorialCapture =
        playerData.isInTutorial && summary.mapStage.id === "tutorial";

      if (!isTutorialCapture) {
        playerData.recordStageVictory(
          summary.mapStage.id,
          summary.difficulty.difficulty,
          summary.durationSeconds
        );
      }

      for (const enemy of summary.enemiesForCapture) {
        const bs = enemy.getSpecies(gameDb).base_stats;
        const bst = bs.hp + bs.atk + bs.def + bs.spa + bs.spd + bs.spe;
        const vLvl = enemy.getVirtualLevel();
        const lateCurve =
          vLvl <= LATE_XP_START_LEVEL
            ? 1.0
            : Math.pow(vLvl / LATE_XP_START_LEVEL, LATE_XP_EXPONENT);
        const bossMult = enemy.isBoss ? BOSS_REWARD_MULTIPLIER : 1.0;
        goldDelta += Math.floor((bst / MEDIA_BASE_STATUS) * vLvl * MULTIPLO_MONEY * bossMult);
        xpGranted += Math.floor(
          (bst / MEDIA_BASE_STATUS) * vLvl * MULTIPLO_XP * lateCurve * bossMult
        );
      }

      if (goldDelta > 0) playerData.addMoney(goldDelta);

      const levelCap = playerData.getCurrentLevelCap();
      const evoQueue: Array<{ inst: PokemonInstance; targetDex: number }> = [];
      if (xpGranted > 0 && summary.participatingAllies.length > 0) {
        const perAlly = Math.floor(xpGranted / summary.participatingAllies.length);
        for (const ally of summary.participatingAllies) {
          const res = ally.giveXp(perAlly, levelCap, gameDb);
          if (res.canEvolveTo) {
            evoQueue.push({ inst: ally, targetDex: res.canEvolveTo });
          }
        }
      }
      const droppedItems: DroppedLootItem[] = [];
      if (!isNoCaptureBattle(summary.mapStage) && !isTutorialCapture) {
        for (const enemy of summary.enemiesForCapture) {
          const drops = eggSystem.rollLootForDefeatedEnemy(enemy);
          for (const drop of drops) {
            playerData.addItem(drop.id, 1);
            droppedItems.push(drop);
          }
        }
      }

      playerData.notify();

      if (
        playerData.isVipActive() &&
        playerData.autoRepeat.enabled &&
        !isTutorialCapture &&
        !this.arenaScene.isInBattleTower()
      ) {
        const capInfo = !isNoCaptureBattle(summary.mapStage)
          ? this.runAutoRepeatCapture(summary)
          : "";
        this.renderRoster();
        this.refreshHeaderStats();
        this.showAutoToast(
          `🔁 Auto: +${goldDelta} G${droppedItems.length > 0 ? ` • +${droppedItems.length} drop(s)` : ""}${capInfo ? ` • ${capInfo}` : ""}`
        );
        if (this.autoRepeatTimer !== null) window.clearTimeout(this.autoRepeatTimer);
        this.autoRepeatTimer = window.setTimeout(async () => {
          this.autoRepeatTimer = null;
          if (!playerData.autoRepeat.enabled || !playerData.isVipActive()) return;
          await this.arenaScene.loadStage(summary.mapStage.id, summary.difficulty.difficulty);
          this.applyRetrySquad();
          if (this.arenaScene.getAllyCount() > 0 && playerData.autoRepeat.enabled) {
            this.onStartBattleClicked();
          }
        }, 450);
        return;
      }

      openPostBattleModal(
        summary,
        goldDelta,
        xpGranted,
        isTutorialCapture,
        (capturedMon) => {
          if (isTutorialCapture && capturedMon) {
            // Exact Godot MainScene.gd:536-541: remove Tauros, end Tutorial, load Rota 1!
            playerData.completeTutorial();
            void this.arenaScene.loadStage("rota_1", 1);
            this.renderRoster();
            return;
          }
          void this.arenaScene.loadStage(summary.mapStage.id, summary.difficulty.difficulty);
          if (evoQueue.length > 0) {
            const first = evoQueue[0];
            openEvolutionModal(first.inst, first.targetDex, () => this.renderRoster());
          }
        },
        droppedItems
      );
    } else {
      if (playerData.autoRepeat.enabled) {
        playerData.autoRepeat.enabled = false;
        playerData.notify();
        this.refreshHeaderStats();
      }
      const loss = Math.min(playerData.money, Math.floor(playerData.money * 0.1));
      if (loss > 0) {
        playerData.spendMoney(loss);
        goldDelta = -loss;
      }
      openPostBattleModal(summary, goldDelta, 0, false, () => {
        void this.arenaScene.loadStage(summary.mapStage.id, summary.difficulty.difficulty);
      });
    }
  }

  private showAutoToast(msg: string): void {
    if (!this.autoToastEl) return;
    this.autoToastEl.textContent = msg;
    this.autoToastEl.style.display = "block";
    window.setTimeout(() => {
      if (this.autoToastEl && this.autoToastEl.textContent === msg) {
        this.autoToastEl.style.display = "none";
      }
    }, 3200);
  }

  private runAutoRepeatCapture(summary: BattleResultSummary): string {
    const catchable = summary.enemiesForCapture;
    if (catchable.length === 0) return "";
    const cfg = playerData.autoRepeat;
    let chosenEnemy: PokemonInstance | null = null;
    let chosenBall = "SKIP";

    for (const rule of cfg.rules) {
      if (rule.ballId === "SKIP") continue;
      if (playerData.getItemQty(rule.ballId) <= 0) continue;
      const match = catchable.find((e) => e.dexId === rule.dexId);
      if (match) {
        chosenEnemy = match;
        chosenBall = rule.ballId;
        break;
      }
    }

    if (!chosenEnemy && cfg.fallbackBallId && cfg.fallbackBallId !== "SKIP") {
      if (playerData.getItemQty(cfg.fallbackBallId) > 0) {
        chosenEnemy = catchable[0];
        chosenBall = cfg.fallbackBallId;
      }
    }

    if (!chosenEnemy || chosenBall === "SKIP") return "";

    playerData.removeItem(chosenBall, 1);
    const sp = chosenEnemy.getSpecies(gameDb);
    const alreadyCaught = playerData.pokedexCaptured.has(chosenEnemy.dexId);
    const { multiplier } = resolveBallMultiplier(chosenBall, {
      battleSeconds: summary.durationSeconds,
      weightKg: sp.weight_kg ?? 0,
      alreadyCaught,
    });
    const res = attemptCapture(
      gameDb.getCatchRate(chosenEnemy.dexId),
      chosenEnemy.currentLevel,
      summary.durationSeconds,
      multiplier,
      false
    );
    if (res.caught) {
      const mon = PokemonInstance.create(gameDb, chosenEnemy.dexId, chosenEnemy.currentLevel, {
        isAlly: true,
        gen: chosenEnemy.gen,
        isShiny: chosenEnemy.isShiny,
        nature: chosenEnemy.nature,
        moveSlug: chosenEnemy.basicMoveSlug,
      });
      playerData.addPokemonToRoster(mon);
      return `Capturou ${mon.isShiny ? "★ " : ""}${sp.name}!`;
    }
    return `${sp.name} escapou`;
  }

  private async openDevTestsModal(): Promise<void> {
    if (!import.meta.env.DEV) return;
    const { DEV_TEST_STAGES } = await import("../dev/devTestStages");
    openModalOverlay("🧪 Fases Dev (Sandbox)", (body, close) => {
      const note = document.createElement("div");
      note.style.fontSize = "12px";
      note.style.color = "#9aa7c2";
      note.style.marginBottom = "10px";
      note.textContent =
        "Cenários isolados apenas em modo dev (excluídos do build final e sem alterar seu save).";
      body.append(note);

      for (const stage of DEV_TEST_STAGES) {
        const card = document.createElement("div");
        card.className = "sub-panel";
        card.style.padding = "10px 12px";
        card.style.marginBottom = "8px";
        card.style.display = "flex";
        card.style.justifyContent = "space-between";
        card.style.alignItems = "center";
        card.style.gap = "12px";

        const left = document.createElement("div");
        left.innerHTML = `
          <div style="font-weight:800;color:#f5c221;font-size:13.5px;">${stage.title}</div>
          <div style="font-size:11.5px;color:#cbd5e1;margin-top:2px;">${stage.subtitle}</div>
          <div style="font-size:10.5px;color:#38bdf8;margin-top:4px;">Testa: ${stage.expects.join(" • ")}</div>
        `;

        const loadBtn = document.createElement("button");
        loadBtn.type = "button";
        loadBtn.className = "btn btn-primary";
        loadBtn.textContent = "Carregar";
        loadBtn.addEventListener("click", () => {
          close();
          this.arenaScene.evacuateAllies();
          void this.arenaScene.loadDevTestStage(stage);
        });

        card.append(left, loadBtn);
        body.append(card);
      }
    });
  }

  private openBenchPokemonStatus(mon: PokemonInstance, inArena: boolean): void {
    const isBattle = this.arenaScene.isBattleActive();
    const canRemove = inArena && !isBattle;
    if (inArena && !isBattle) {
      this.arenaScene.setPinnedPrepUnit(mon.uniqueId);
    }
    openStatusModal(
      mon,
      true,
      false,
      () => {
        this.arenaScene.syncAllyHeldItems();
        this.renderRoster();
      },
      "status",
      undefined,
      canRemove
        ? () => {
            this.arenaScene.removeAlly(mon.uniqueId);
            this.renderRoster();
          }
        : undefined,
      undefined,
      () => this.arenaScene.getLiveUnitSnapshot(mon.uniqueId),
      inArena && !isBattle ? () => this.arenaScene.setPinnedPrepUnit(null) : undefined,
      true,
      {
        inArena,
        isBattleActive: isBattle,
        onSold: () => this.renderRoster(),
      }
    );
  }

  private syncFilterControls(): void {
    if (this.sortLvlBtnEl) {
      const isLvl = playerData.activeSortType === "level";
      this.sortLvlBtnEl.textContent = !isLvl ? "Lvl" : playerData.activeSortDesc ? "Lvl ↓" : "Lvl ↑";
      this.sortLvlBtnEl.classList.toggle("active", isLvl);
      this.sortLvlBtnEl.classList.toggle("is-asc", isLvl && !playerData.activeSortDesc);
      this.sortLvlBtnEl.title = !isLvl
        ? "Ordenar por Nível (clique: Maior → Menor)"
        : playerData.activeSortDesc
          ? "Nível: Maior → Menor (clique: Menor → Maior)"
          : "Nível: Menor → Maior (clique: Desativar)";
    }
    if (this.sortIvBtnEl) {
      const isIv = playerData.activeSortType === "iv";
      this.sortIvBtnEl.textContent = !isIv ? "IV" : playerData.activeSortDesc ? "IV ↓" : "IV ↑";
      this.sortIvBtnEl.classList.toggle("active", isIv);
      this.sortIvBtnEl.classList.toggle("is-asc", isIv && !playerData.activeSortDesc);
      this.sortIvBtnEl.title = !isIv
        ? "Ordenar por IV% (clique: Maior → Menor)"
        : playerData.activeSortDesc
          ? "IV%: Maior → Menor (clique: Menor → Maior)"
          : "IV%: Menor → Maior (clique: Desativar)";
    }
    if (this.favFilterBtnEl) {
      this.favFilterBtnEl.textContent = playerData.activeFavFilter ? "♥" : "♡";
      this.favFilterBtnEl.classList.toggle("active", playerData.activeFavFilter);
      this.favFilterBtnEl.title = playerData.activeFavFilter
        ? "Mostrando só Favoritos (clique para mostrar todos)"
        : "Filtrar só Favoritos";
    }
  }

  private renderRoster(): void {
    this.syncFilterControls();
    let list = [...playerData.roster];

    if (playerData.activeFavFilter) {
      list = list.filter((p) => p.isFavorite);
    }

    if (playerData.activeTypeFilter !== "All") {
      list = list.filter((p) =>
        p.getSpecies(gameDb).types.includes(playerData.activeTypeFilter)
      );
    }

    if (playerData.activeSortType === "level") {
      list.sort((a, b) =>
        playerData.activeSortDesc
          ? b.currentLevel - a.currentLevel
          : a.currentLevel - b.currentLevel
      );
    } else if (playerData.activeSortType === "iv") {
      list.sort((a, b) =>
        playerData.activeSortDesc
          ? b.getIvPerfectionPercentage() - a.getIvPerfectionPercentage()
          : a.getIvPerfectionPercentage() - b.getIvPerfectionPercentage()
      );
    }

    const fusion = this.activeFusion;
    const fusionBase = fusion ? fusion.getBaseMon() : null;
    const fusionSac = fusion ? fusion.getSacMon() : null;

    if (fusion) {
      this.benchDropBannerEl.textContent =
        "🧬 Fusão: clique ou arraste para Principal / Sacrifício";
      this.benchDropBannerEl.classList.add("is-fusion");
      this.benchDropBannerEl.style.display = "block";
    } else if (!this.isArenaDragging) {
      this.benchDropBannerEl.textContent = "↩ Solte aqui para devolver ao banco";
      this.benchDropBannerEl.classList.remove("is-fusion");
      this.benchDropBannerEl.style.display = "none";
    }

    this.rosterGridEl.innerHTML = "";
    if (list.length === 0) {
      const empty = document.createElement("div");
      empty.className = "roster-empty-hint";
      empty.textContent = playerData.activeFavFilter
        ? "Nenhum favorito ainda. Toque em um Pokémon → ♥ para favoritar."
        : "Nenhum Pokémon corresponde aos filtros.";
      this.rosterGridEl.append(empty);
      return;
    }
    for (const mon of list) {
      const sp = mon.getSpecies(gameDb);
      const inArena = this.arenaScene ? this.arenaScene.isInstanceInArena(mon.uniqueId) : false;
      const isFusionBase = fusionBase?.uniqueId === mon.uniqueId;
      const isFusionSac = fusionSac?.uniqueId === mon.uniqueId;
      const isFusionIneligible =
        Boolean(fusion) &&
        (inArena ||
          (fusionBase !== null &&
            !isFusionBase &&
            !gameDb.areInSameEvolutionFamily(mon.dexId, fusionBase.dexId)));
      const ivPct = mon.getIvPerfectionPercentage();

      const slot = document.createElement("div");
      slot.className = `roster-slot${inArena ? " in-arena" : ""}${isFusionBase ? " fusion-base" : ""}${isFusionSac ? " fusion-sac" : ""}${isFusionIneligible ? " fusion-ineligible" : ""}${!isFusionBase && !isFusionSac && isRainbowIv(ivPct) ? " iv-rainbow" : ""}`;
      if (!isFusionBase && !isFusionSac && !isRainbowIv(ivPct)) {
        slot.style.borderColor = getIvColorHex(ivPct);
      }
      slot.title = fusion
        ? isFusionIneligible
          ? `${sp.name} (Indisponível para esta fusão)`
          : `${sp.name} Lv.${mon.currentLevel} • Clique ou arraste para a Fusão`
        : inArena
          ? `${sp.name} Lv.${mon.currentLevel} • IV ${ivPct.toFixed(0)}% (Na arena — clique para Status ou arraste da arena)`
          : `${sp.name} Lv.${mon.currentLevel} • IV ${ivPct.toFixed(0)}% (Clique para Status/Golpes ou arraste para a arena)`;

      if (isFusionBase || isFusionSac) {
        const fTag = document.createElement("span");
        fTag.className = `slot-fusion-tag ${isFusionBase ? "is-base" : "is-sac"}`;
        fTag.textContent = isFusionBase ? "BASE" : "SAC";
        slot.append(fTag);
      }

      if (mon.isShiny) {
        const star = document.createElement("span");
        star.className = "slot-shiny";
        star.textContent = "★";
        slot.append(star);
      }

      if (mon.isFavorite) {
        const fav = document.createElement("span");
        fav.className = "slot-fav";
        fav.style.left = mon.isShiny ? "15px" : "3px";
        fav.textContent = "♥";
        fav.title = "Favorito (protegido contra venda)";
        slot.append(fav);
      }

      if (mon.heldItemIds.length > 0) {
        const hInst = playerData.getHeldItemByUid(mon.heldItemIds[0]);
        const hTpl = hInst ? getHeldItemTemplate(hInst.templateId) : undefined;
        if (hInst && hTpl) {
          const rar = getHeldItemRarity(hInst.level);
          const hBadge = document.createElement("div");
          hBadge.className = "slot-held-badge";
          hBadge.style.top = mon.isShiny || mon.isFavorite ? "16px" : "3px";
          hBadge.style.borderColor = rar.color;
          hBadge.title = `${hTpl.name} +${hInst.level}: ${formatHeldItemSummary(hTpl, hInst.level)}`;

          const hImg = document.createElement("img");
          hImg.src = hTpl.icon;
          hImg.alt = hTpl.name;
          hImg.className = "slot-held-icon";
          hBadge.append(hImg);

          if (hInst.level > 0) {
            const hLvl = document.createElement("span");
            hLvl.className = "slot-held-lvl";
            hLvl.textContent = `+${hInst.level}`;
            hBadge.append(hLvl);
          }
          slot.append(hBadge);
        }
      }

      const evo = gameDb.getLevelEvolution(mon.dexId);
      if (evo && mon.currentLevel >= evo.minLevel) {
        const dot = document.createElement("span");
        dot.className = "slot-evo-dot";
        dot.title = `Pronto para evoluir para ${evo.targetName}!`;
        slot.append(dot);
      }

      const portrait = createPmdPortrait(mon.dexId, mon.isShiny, 60, {
        trimPadding: true,
        maxUpscale: 2.6,
      });

      const lvl = document.createElement("div");
      lvl.className = "slot-lvl";
      lvl.textContent = `Lv.${mon.getVirtualLevel()}`;

      const xpReq = Math.max(1, mon.getXpRequired());
      const xpPct =
        mon.currentLevel >= 100
          ? 100
          : Math.max(0, Math.min(100, (mon.currentXp / xpReq) * 100));
      const xpRow = document.createElement("div");
      xpRow.className = "slot-xp-row";
      const xpLabel = document.createElement("span");
      xpLabel.className = "slot-xp-label";
      xpLabel.textContent = "XP";
      const xpTrack = document.createElement("div");
      xpTrack.className = "slot-xp-track";
      const xpFill = document.createElement("div");
      xpFill.className = "slot-xp-fill";
      xpFill.style.width = `${xpPct.toFixed(1)}%`;
      xpTrack.append(xpFill);
      xpRow.append(xpLabel, xpTrack);

      slot.append(portrait, lvl, xpRow);

      slot.addEventListener("pointerdown", (e) => {
        if (fusion) {
          if (isFusionIneligible) return;
        } else if (inArena || this.arenaScene.isBattleActive()) {
          return;
        }
        if (e.pointerType === "mouse" && e.button !== 0) return;

        this.cleanupRosterDrag?.();
        const isTouch = e.pointerType === "touch";
        const startX = e.clientX;
        const startY = e.clientY;
        let dragging = false;

        const finish = (endX: number, endY: number, cancelled: boolean) => {
          this.cleanupRosterDrag?.();
          this.cleanupRosterDrag = null;
          this.hideDragGhost();
          this.arenaScene.hideTileHighlight();
          this.activeFusion?.clearDropHighlight();
          slot.style.opacity = "";

          if (!dragging || cancelled) return;
          this.suppressSlotClickUntil = performance.now() + 250;

          if (this.activeFusion) {
            this.activeFusion.handleRosterDrop(mon, endX, endY);
            return;
          }

          const gp = this.arenaScene.clientToGrid(endX, endY);
          if (gp && this.arenaScene.placeAlly(mon, gp.x, gp.y)) {
            this.renderRoster();
          }
        };

        const onMove = (ev: PointerEvent) => {
          const dx = ev.clientX - startX;
          const dy = ev.clientY - startY;
          const targetY = isTouch ? ev.clientY - TOUCH_DRAG_OFFSET_Y : ev.clientY;
          if (!dragging) {
            const shouldStartDrag =
              ev.pointerType === "touch"
                ? Math.abs(dx) > Math.abs(dy) && dx < -12
                : Math.hypot(dx, dy) >= 10;
            if (!shouldStartDrag) return;
            dragging = true;
            slot.style.opacity = "0.55";
            this.showDragGhost(mon, ev.clientX, targetY);
          }

          this.moveDragGhost(ev.clientX, targetY);
          if (this.activeFusion) {
            this.activeFusion.highlightDropTarget(ev.clientX, targetY);
            return;
          }

          const gp = this.arenaScene.clientToGrid(ev.clientX, targetY);
          if (gp) {
            this.arenaScene.showTileHighlight(
              gp.x,
              gp.y,
              this.arenaScene.isTileValidForAlly(gp.x, gp.y),
              mon
            );
          } else {
            this.arenaScene.hideTileHighlight();
          }
        };

        const onUp = (ev: PointerEvent) =>
          finish(ev.clientX, isTouch ? ev.clientY - TOUCH_DRAG_OFFSET_Y : ev.clientY, false);
        const onCancel = (ev: PointerEvent) =>
          finish(ev.clientX, isTouch ? ev.clientY - TOUCH_DRAG_OFFSET_Y : ev.clientY, true);

        window.addEventListener("pointermove", onMove, true);
        window.addEventListener("pointerup", onUp, true);
        window.addEventListener("pointercancel", onCancel, true);
        this.cleanupRosterDrag = () => {
          window.removeEventListener("pointermove", onMove, true);
          window.removeEventListener("pointerup", onUp, true);
          window.removeEventListener("pointercancel", onCancel, true);
        };
      });

      slot.addEventListener("click", () => {
        if (performance.now() < this.suppressSlotClickUntil) return;
        if (this.activeFusion) {
          this.activeFusion.handleRosterClick(mon);
          return;
        }
        this.openBenchPokemonStatus(mon, inArena);
      });

      this.rosterGridEl.append(slot);
    }
  }
}
