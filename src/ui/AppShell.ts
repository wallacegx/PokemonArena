import Phaser from "phaser";
import { WEATHER_META, type WeatherSnapshot } from "../core/BattleField";
import { eggSystem, type DroppedLootItem } from "../core/EggSystem";
import type { TowerRunSummary } from "../core/BattleTowerManager";
import { gameDb } from "../core/GameDatabase";
import { getIvColorHex, isRainbowIv } from "../core/IvColors";
import { playerData } from "../core/PlayerData";
import type { PokemonInstance } from "../core/PokemonInstance";
import { ALL_TYPES, TYPE_COLORS } from "../core/TypeChart";
import {
  formatHeldItemSummary,
  getHeldItemRarity,
  getHeldItemTemplate,
} from "../data/heldItems";
import { isNoCaptureBattle } from "../data/kantoMaps";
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
import { createPmdPortrait } from "./spriteThumb";

const MULTIPLO_MONEY = 8.0; // 4x over previous 2.0
const MULTIPLO_XP = 100.0;
const MEDIA_BASE_STATUS = 500.0;
const LATE_XP_START_LEVEL = 20.0;
const LATE_XP_EXPONENT = 0.85;
const BOSS_REWARD_MULTIPLIER = 3.0;

const TOUCH_DRAG_OFFSET_Y = 48;

export class AppShell {
  private root: HTMLElement;
  private shellEl!: HTMLElement;
  private arenaScene!: ArenaScene;
  private selectedRosterId: string | null = null;
  private speedIndex = 0;
  private readonly speedOptions = [1, 2, 4];

  private goldTextEl!: HTMLElement;
  private capTextEl!: HTMLButtonElement;
  private allyCounterEl!: HTMLElement;
  private stageBadgeEl!: HTMLElement;
  private prepHintEl!: HTMLElement;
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
  private activeContextMenu: HTMLElement | null = null;
  private activeFusion: FusionOverlayController | null = null;
  private isArenaDragging = false;
  private dragGhostEl: HTMLElement | null = null;
  private suppressSlotClickUntil = 0;
  private cleanupRosterDrag: (() => void) | null = null;

  constructor(root: HTMLElement) {
    this.root = root;
    window.addEventListener("click", () => this.closeContextMenu());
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

  private closeContextMenu(): void {
    if (this.activeContextMenu) {
      this.activeContextMenu.remove();
      this.activeContextMenu = null;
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
      this.closeContextMenu();
      if (this.activeFusion) {
        this.closeFusionOverlay();
        return;
      }
      this.selectedRosterId = null;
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

    navTabs.append(
      invBtn,
      heldItemsBtn,
      this.towerBtn,
      shopBtn,
      dexBtn,
      this.fusionBtn,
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

    this.goldTextEl = document.createElement("div");
    this.goldTextEl.className = "gold-pill";

    topRight.append(this.capTextEl, this.goldTextEl);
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
    this.prepHintEl = document.createElement("div");
    this.prepHintEl.className = "prep-hint";
    this.prepHintEl.textContent =
      "Arraste ou toque para posicionar • Arraste ao banco para retirar";
    hudLeft.append(this.stageBadgeEl, this.prepHintEl);

    this.allyCounterEl = document.createElement("div");
    this.allyCounterEl.className = "ally-counter";
    this.allyCounterEl.textContent = "0/1";

    this.timerBadgeEl = document.createElement("div");
    this.timerBadgeEl.className = "battle-timer-badge";
    this.timerBadgeEl.textContent = "Tempo: 0.00s";

    this.weatherBadgeEl = document.createElement("div");
    this.weatherBadgeEl.className = "battle-weather-badge";
    this.weatherBadgeEl.style.display = "none";

    arenaWrapper.append(
      phaserMount,
      hudOverlay,
      hudLeft,
      this.allyCounterEl,
      this.timerBadgeEl,
      this.weatherBadgeEl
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

    startRow.append(this.retryBtn, this.prepFocusBtn, this.startBtn);

    this.speedBtn = document.createElement("button");
    this.speedBtn.className = "btn btn-accent";
    this.speedBtn.textContent = "⚡ Speed: 1x";
    this.speedBtn.style.display = "none";
    this.speedBtn.addEventListener("click", () => {
      this.speedIndex = (this.speedIndex + 1) % this.speedOptions.length;
      const mult = this.speedOptions[this.speedIndex];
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
        this.prepHintEl.style.display = "block";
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
          true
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

    const resizeObs = new ResizeObserver(() => requestAnimationFrame(syncOverlayBounds));
    resizeObs.observe(arenaWrapper);
    window.addEventListener("resize", syncOverlayBounds);
    requestAnimationFrame(syncOverlayBounds);

    // 4. Arena Drop + Click-to-place support
    this.wireArenaDropAndClick(arenaWrapper);

    // 5. Subscribe to PlayerData updates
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

  private wireArenaDropAndClick(arenaWrapper: HTMLElement): void {
    arenaWrapper.addEventListener("click", (e) => {
      if (this.arenaScene.isBattleActive() || !this.selectedRosterId) return;
      const gp = this.arenaScene.clientToGrid(e.clientX, e.clientY);
      if (!gp) return;
      const inst = playerData.roster.find((p) => p.uniqueId === this.selectedRosterId);
      if (inst && this.arenaScene.placeAlly(inst, gp.x, gp.y)) {
        this.selectedRosterId = null;
        this.renderRoster();
      }
    });
  }

  private refreshHeaderStats(): void {
    this.goldTextEl.innerHTML = `<img src="./assets/ui/moeda.png" class="coin-icon" alt="G" /><span>${playerData.money} G</span>`;
    this.capTextEl.textContent = `Level Cap: ${playerData.getCurrentLevelCap()}`;
    if (this.towerBtn) {
      this.towerBtn.style.display = playerData.isBattleTowerUnlocked() ? "inline-flex" : "none";
    }
    if (this.mapsBtn && (!this.arenaScene || !this.arenaScene.isBattleActive())) {
      this.mapsBtn.disabled = playerData.isInTutorial;
    }
  }

  private updatePrepHint(): void {
    if (!this.prepHintEl) return;
    if (this.selectedRosterId) {
      const sel = playerData.roster.find((p) => p.uniqueId === this.selectedRosterId);
      const spName = sel ? sel.getSpecies(gameDb).name : "Pokémon";
      this.prepHintEl.textContent = `👆 Toque em um espaço livre na arena para posicionar ${spName}`;
      this.prepHintEl.classList.add("is-selecting");
    } else {
      this.prepHintEl.textContent =
        "Arraste ou toque para posicionar • Arraste ao banco para retirar";
      this.prepHintEl.classList.remove("is-selecting");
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
    this.prepHintEl.style.display = "none";
    this.speedBtn.style.display = "inline-flex";
    this.speedBtn.textContent = `⚡ Speed: ${this.speedOptions[this.speedIndex]}x`;
    this.timerBadgeEl.textContent = "⏳ Preparando...";
    this.arenaScene.setSpeedMultiplier(this.speedOptions[this.speedIndex]);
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

  private openRosterContextMenu(
    mon: PokemonInstance,
    inArena: boolean,
    clientX: number,
    clientY: number
  ): void {
    this.closeContextMenu();
    const sp = mon.getSpecies(gameDb);
    const st = mon.getCalculatedStats(gameDb);
    const totalStats = st.hp + st.atk + st.def + st.spa + st.spd + st.spe;
    const sellPrice = Math.max(
      1,
      Math.floor((totalStats / 10) * (1.0 + mon.currentLevel * 0.01))
    );

    const menu = document.createElement("div");
    menu.className = "context-menu";
    menu.style.left = `${Math.min(window.innerWidth - 180, clientX)}px`;
    menu.style.top = `${Math.min(window.innerHeight - 130, clientY)}px`;
    menu.addEventListener("click", (e) => e.stopPropagation());

    const makeItem = (label: string, disabled: boolean, onClick: () => void) => {
      const btn = document.createElement("button");
      btn.className = "context-menu-item";
      btn.textContent = label;
      btn.disabled = disabled;
      btn.addEventListener("click", () => {
        this.closeContextMenu();
        onClick();
      });
      return btn;
    };

    const makeRemoveCb = () =>
      inArena && !this.arenaScene.isBattleActive()
        ? () => {
            this.arenaScene.removeAlly(mon.uniqueId);
            this.renderRoster();
          }
        : undefined;

    menu.append(
      makeItem("📊 Status & IVs", false, () =>
        openStatusModal(
          mon,
          true,
          false,
          () => this.renderRoster(),
          "status",
          undefined,
          makeRemoveCb(),
          undefined,
          () => this.arenaScene.getLiveUnitSnapshot(mon.uniqueId)
        )
      ),
      makeItem("⚔️ Golpes", false, () =>
        openStatusModal(
          mon,
          true,
          false,
          () => this.renderRoster(),
          "moves",
          undefined,
          makeRemoveCb(),
          undefined,
          () => this.arenaScene.getLiveUnitSnapshot(mon.uniqueId)
        )
      ),
      makeItem(
        mon.isFavorite ? "💔 Desfavoritar" : "♥ Favoritar",
        false,
        () => {
          playerData.togglePokemonFavorite(mon.uniqueId);
          this.renderRoster();
        }
      ),
      makeItem(
        mon.isFavorite ? "🔒 Protegido (Favorito)" : `💰 Vender (+${sellPrice} G)`,
        inArena || playerData.roster.length <= 1 || mon.isFavorite,
        () => {
          openConfirmModal(
            "Vender Pokémon",
            `Vender ${sp.name} (Lv.${mon.currentLevel}) por ${sellPrice} G?`,
            "Sim, Vender",
            () => {
              playerData.addMoney(sellPrice);
              playerData.removePokemonFromRoster(mon.uniqueId);
              this.renderRoster();
            }
          );
        }
      )
    );

    document.body.append(menu);
    this.activeContextMenu = menu;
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

    this.updatePrepHint();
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
        ? "Nenhum favorito ainda. Use ⋮ em um Pokémon → ♥ Favoritar."
        : "Nenhum Pokémon corresponde aos filtros.";
      this.rosterGridEl.append(empty);
      return;
    }
    for (const mon of list) {
      const sp = mon.getSpecies(gameDb);
      const inArena = this.arenaScene ? this.arenaScene.isInstanceInArena(mon.uniqueId) : false;
      const isSelected = !fusion && this.selectedRosterId === mon.uniqueId;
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
      slot.className = `roster-slot${inArena ? " in-arena" : ""}${isSelected ? " selected" : ""}${isFusionBase ? " fusion-base" : ""}${isFusionSac ? " fusion-sac" : ""}${isFusionIneligible ? " fusion-ineligible" : ""}${!isSelected && !isFusionBase && !isFusionSac && isRainbowIv(ivPct) ? " iv-rainbow" : ""}`;
      if (!isSelected && !isFusionBase && !isFusionSac && !isRainbowIv(ivPct)) {
        slot.style.borderColor = getIvColorHex(ivPct);
      }
      slot.title = fusion
        ? isFusionIneligible
          ? `${sp.name} (Indisponível para esta fusão)`
          : `${sp.name} Lv.${mon.currentLevel} • Clique ou arraste para a Fusão`
        : inArena
          ? `${sp.name} Lv.${mon.currentLevel} • IV ${ivPct.toFixed(0)}% (Na arena — arraste da arena ou clique em ⋮ para retirar)`
          : `${sp.name} Lv.${mon.currentLevel} • IV ${ivPct.toFixed(0)}% (Arraste para a arena ou toque para selecionar)`;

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

      const menuBtn = document.createElement("button");
      menuBtn.className = "slot-menu-btn";
      menuBtn.textContent = "⋮";
      menuBtn.title = "Menu do Pokémon (Status / Golpes / Vender)";
      menuBtn.addEventListener("pointerdown", (e) => e.stopPropagation());
      menuBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const r = menuBtn.getBoundingClientRect();
        this.openRosterContextMenu(mon, inArena, r.left, r.bottom + 4);
      });
      slot.append(menuBtn);

      const evo = gameDb.getLevelEvolution(mon.dexId);
      if (evo && mon.currentLevel >= evo.minLevel) {
        const dot = document.createElement("span");
        dot.className = "slot-evo-dot";
        dot.style.right = "22px";
        dot.title = `Pronto para evoluir para ${evo.targetName}!`;
        slot.append(dot);
      }

      const portrait = createPmdPortrait(mon.dexId, mon.isShiny, 60, {
        trimPadding: true,
        maxUpscale: 2.6,
      });

      const lvl = document.createElement("div");
      lvl.className = "slot-lvl";
      lvl.textContent = `Lv ${mon.getVirtualLevel()}`;

      slot.append(portrait, lvl);

      slot.addEventListener("pointerdown", (e) => {
        if (fusion) {
          if (isFusionIneligible) return;
        } else if (inArena || this.arenaScene.isBattleActive()) {
          return;
        }
        if (e.pointerType === "mouse" && e.button !== 0) return;
        if ((e.target as Element | null)?.closest(".slot-menu-btn")) return;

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
            this.selectedRosterId = null;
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
        if (inArena || this.arenaScene.isBattleActive()) return;
        this.selectedRosterId = this.selectedRosterId === mon.uniqueId ? null : mon.uniqueId;
        this.renderRoster();
      });

      slot.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.openRosterContextMenu(mon, inArena, e.clientX, e.clientY);
      });

      this.rosterGridEl.append(slot);
    }
  }
}
