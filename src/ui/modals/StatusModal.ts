import { getAbilityInfo } from "../../core/AbilitySystem";
import { formatMoveEffectSummary, gameDb } from "../../core/GameDatabase";
import { computeHeldItemModifiers } from "../../core/HeldItemSystem";
import { getIvColorHex, isRainbowIv } from "../../core/IvColors";
import { playerData } from "../../core/PlayerData";
import type { PokemonInstance } from "../../core/PokemonInstance";
import {
  calculateAllStats,
  NATURES,
  type CalculatedStats,
  type StatKey,
} from "../../core/StatusCalculator";
import { TYPE_COLORS } from "../../core/TypeChart";
import { getSpeciesUltimate, ULTIMATE_TARGET_LABELS } from "../../core/UltimateSystem";
import {
  formatHeldItemSummary,
  getHeldItemRarity,
  getHeldItemTemplate,
  MAX_HELD_ITEM_SLOTS,
  type HeldItemInstance,
  type HeldItemStatKey,
} from "../../data/heldItems";
import type { StatStageKey } from "../../types/assets";
import { createPmdPortrait } from "../spriteThumb";
import { openHeldItemPickerForPokemon } from "./HeldItemsModal";
import { openConfirmModal, renderTypeBadges } from "./modalUtils";
import { openPokedexModal } from "./PokedexModal";

const GEN_ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];

const RANGE_LABELS: Record<string, string> = {
  IN_FRONT: "1 Tile",
  TWO_TILES: "2 Tiles",
  TRHEE_IN_FRONT: "3 à Frente",
  STRAIGHT_LINE: "Linha Reta",
  AROUND: "Ao Redor",
  ROOM: "Sala",
  FLOOR: "Arena",
  USER: "Usuário",
  IN_FRONT_CORNERS: "1 Tile + Cantos",
  TWO_TILES_CORNERS: "2 Tiles + Cantos",
  SPECIAL: "Especial / Raio",
};

function formatRange(range: string): string {
  return RANGE_LABELS[range] ?? range;
}

export interface LiveUnitCombatSnapshot {
  isBattleActive: boolean;
  battleTimeSec: number;
  currentHp: number;
  maxHp: number;
  currentEnergy: number;
  maxEnergy: number;
  statusCondition: string;
  estaDerrotado: boolean;
  effectiveStats: CalculatedStats;
  statStages: Record<StatStageKey, number>;
  heldStatMults: Record<HeldItemStatKey, number>;
  hasScalingHeld: boolean;
  metrics: {
    damageDealt: number;
    damageHealed: number;
    damageMitigated: number;
  };
}

type StatusTab = "status" | "moves";

interface FloatingWindowEntry {
  el: HTMLElement;
  getTab: () => StatusTab;
  setTab: (tab: "status" | "ivs" | "moves") => void;
  focus: () => void;
  close: () => void;
}

let floatingLayer: HTMLElement | null = null;
const openStatusWindows = new Map<string, FloatingWindowEntry>();
let nextZIndex = 100;
let cascadeCounter = 0;

function ensureFloatingLayer(): HTMLElement {
  if (floatingLayer && floatingLayer.isConnected) return floatingLayer;
  floatingLayer = document.createElement("div");
  floatingLayer.id = "floating-status-layer";
  floatingLayer.className = "floating-windows-layer";
  document.body.append(floatingLayer);
  return floatingLayer;
}

export function closeAllStatusWindows(): void {
  for (const entry of [...openStatusWindows.values()]) {
    entry.close();
  }
  openStatusWindows.clear();
}

export interface StatusSellConfig {
  inArena: boolean;
  isBattleActive: boolean;
  onSold: () => void;
}

export function openStatusModal(
  instance: PokemonInstance,
  isAlly: boolean,
  isBoss = false,
  onUpdated?: () => void,
  initialTab: "status" | "ivs" | "moves" = "status",
  anchorPos?: { left: number; top: number },
  onRemoveFromArena?: () => void,
  externalHeldItems?: HeldItemInstance[],
  getLiveSnapshot?: () => LiveUnitCombatSnapshot | null,
  onClosed?: () => void,
  toggleIfOpen = false,
  sellConfig?: StatusSellConfig
): void {
  const requestedTab: StatusTab = initialTab === "moves" ? "moves" : "status";
  const existing = openStatusWindows.get(instance.uniqueId);
  if (existing && existing.el.isConnected) {
    if (toggleIfOpen || existing.getTab() === requestedTab) {
      existing.close();
      return;
    }
    existing.focus();
    existing.setTab(requestedTab);
    return;
  }
  if (existing) {
    openStatusWindows.delete(instance.uniqueId);
  }

  const effectiveBoss = isBoss || instance.isBoss;
  const species = instance.getSpecies(gameDb);
  const stats = calculateAllStats(
    species.base_stats,
    instance.ivs,
    instance.getVirtualLevel(),
    instance.nature,
    effectiveBoss
  );
  const perf = instance.getIvPerfectionPercentage();
  const natureMods = NATURES[instance.nature] ?? {};
  const unitGen = Math.max(1, instance.gen || 1);
  const badgeGen = Math.min(5, unitGen);
  const romanGen = GEN_ROMAN[unitGen - 1] ?? `G${unitGen}`;

  const layer = ensureFloatingLayer();
  const win = document.createElement("div");
  win.className = `status-float-win ${isAlly ? "is-ally" : "is-enemy"}${effectiveBoss ? " is-boss" : ""}`;
  if (isRainbowIv(perf)) {
    win.classList.add("iv-rainbow");
  }

  const slotIdx = cascadeCounter++;
  const isCompactLandscape = window.innerHeight <= 520;
  const winW = isCompactLandscape ? Math.min(310, Math.round(window.innerWidth * 0.46)) : 356;
  const estH = isCompactLandscape ? Math.min(340, window.innerHeight - 16) : 440;
  const stepOffset = (slotIdx % 4) * (isCompactLandscape ? 14 : 26);
  const defaultX = isCompactLandscape
    ? isAlly
      ? 12 + stepOffset
      : Math.max(12, window.innerWidth - winW - 12 - stepOffset)
    : (isAlly ? 24 : Math.round(window.innerWidth * 0.56)) + stepOffset;
  const startLeft =
    anchorPos?.left ?? Math.max(8, Math.min(window.innerWidth - winW - 8, defaultX));
  const startTop =
    anchorPos?.top ??
    Math.max(
      8,
      Math.min(
        Math.max(8, window.innerHeight - estH - 8),
        (isCompactLandscape ? 12 : 68) + (slotIdx % 4) * (isCompactLandscape ? 12 : 24)
      )
    );
  win.style.left = `${startLeft}px`;
  win.style.top = `${startTop}px`;
  win.style.zIndex = String(++nextZIndex);

  const focusWindow = () => {
    win.style.zIndex = String(++nextZIndex);
    win.classList.remove("is-pulsing");
    void win.offsetWidth;
    win.classList.add("is-pulsing");
  };

  let liveTimerId: number | null = null;
  const clearLiveTimer = () => {
    if (liveTimerId !== null) {
      window.clearInterval(liveTimerId);
      liveTimerId = null;
    }
  };

  const closeWindow = () => {
    clearLiveTimer();
    openStatusWindows.delete(instance.uniqueId);
    win.remove();
    onClosed?.();
  };

  // Header (drag handle + role pill + Gen badge + close)
  const header = document.createElement("div");
  header.className = "status-float-header";

  const titleGroup = document.createElement("div");
  titleGroup.className = "status-float-title-group";

  const genBadge = document.createElement("span");
  genBadge.className = `unit-gen-badge gen-${unitGen}`;
  genBadge.textContent = romanGen;

  const rolePill = document.createElement("span");
  rolePill.className = `status-float-role-pill ${
    effectiveBoss ? "is-boss" : isAlly ? "is-ally" : "is-enemy"
  }`;
  rolePill.textContent = effectiveBoss ? "BOSS" : isAlly ? "Aliado" : "Inimigo";

  const titleEl = document.createElement("span");
  titleEl.className = "status-float-title";
  titleEl.style.color = effectiveBoss ? "#ffd54f" : isAlly ? "#6ef5a4" : "#ff9d9d";
  titleEl.textContent = `${instance.isShiny ? "★ " : ""}${species.name} • Nv.${instance.currentLevel}`;

  titleGroup.append(genBadge, rolePill, titleEl);

  const headerCloseBtn = document.createElement("button");
  headerCloseBtn.type = "button";
  headerCloseBtn.className = "btn btn-secondary status-float-close";
  headerCloseBtn.style.padding = "2px 8px";
  headerCloseBtn.style.fontSize = "12px";
  headerCloseBtn.textContent = "✕";
  headerCloseBtn.title = "Fechar janela";
  headerCloseBtn.addEventListener("click", closeWindow);

  header.append(titleGroup, headerCloseBtn);

  // Dragging support on header and non-interactive card surface
  let dragging = false;
  let dragOffsetX = 0;
  let dragOffsetY = 0;

  win.addEventListener("pointerdown", (e) => {
    win.style.zIndex = String(++nextZIndex);
    if (window.innerHeight <= 520 || (window.innerWidth <= 960 && window.innerHeight <= 560)) {
      return;
    }
    const target = e.target as Element | null;
    // Allow touch scrolling inside the modal body on tablets/touch laptops;
    // touch-drag moves the floating window only from its header bar.
    if (e.pointerType !== "mouse" && !target?.closest(".status-float-header")) return;
    if (target && target.closest("button, input, select, a, summary, details, .tab-pill")) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;

    dragging = true;
    const rect = win.getBoundingClientRect();
    dragOffsetX = e.clientX - rect.left;
    dragOffsetY = e.clientY - rect.top;
    try {
      win.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture not supported
    }
    e.preventDefault();
  });

  win.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const rect = win.getBoundingClientRect();
    const maxLeft = Math.max(8, window.innerWidth - rect.width - 8);
    const maxTop = Math.max(8, window.innerHeight - 48);
    const nextLeft = Math.max(8, Math.min(maxLeft, e.clientX - dragOffsetX));
    const nextTop = Math.max(8, Math.min(maxTop, e.clientY - dragOffsetY));
    win.style.left = `${Math.round(nextLeft)}px`;
    win.style.top = `${Math.round(nextTop)}px`;
  });

  const endDrag = (e: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    try {
      win.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };
  win.addEventListener("pointerup", endDrag);
  win.addEventListener("pointercancel", endDrag);

  const body = document.createElement("div");
  body.className = "status-float-body";

  // Top Summary Card
  const topCard = document.createElement("div");
  topCard.className = "sub-panel status-top-card";
  if (isRainbowIv(perf)) {
    topCard.classList.add("iv-rainbow");
  } else {
    topCard.style.borderColor = getIvColorHex(perf);
  }

  const portraitWrap = document.createElement("div");
  portraitWrap.className = "status-top-portrait";
  portraitWrap.append(
    createPmdPortrait(instance.dexId, instance.isShiny, 48, {
      trimPadding: true,
      maxUpscale: 2.2,
    })
  );

  if (instance.isShiny) {
    const shinyCorner = document.createElement("img");
    shinyCorner.src = "./assets/ui/shiny.png";
    shinyCorner.alt = "Shiny";
    shinyCorner.className = "status-portrait-badge is-shiny";
    portraitWrap.append(shinyCorner);
  }
  if (effectiveBoss) {
    const bossCorner = document.createElement("img");
    bossCorner.src = "./assets/ui/crown.png";
    bossCorner.alt = "Boss";
    bossCorner.className = "status-portrait-badge is-boss";
    portraitWrap.append(bossCorner);
  }

  const info = document.createElement("div");
  info.className = "status-top-info";

  const nameLine = document.createElement("div");
  nameLine.className = "status-top-name-row";
  const nameTxt = document.createElement("span");
  nameTxt.className = "status-top-name";
  nameTxt.style.color = effectiveBoss ? "#ffaa00" : "#ffffff";
  nameTxt.textContent = species.name;
  nameLine.append(nameTxt, renderTypeBadges(species.types));

  let syncSellBtn: (() => void) | null = null;

  if (isAlly) {
    const favBtn = document.createElement("button");
    favBtn.type = "button";
    favBtn.className = `status-top-fav-btn${instance.isFavorite ? " is-fav" : ""}`;
    favBtn.textContent = instance.isFavorite ? "♥" : "♡";
    favBtn.title = instance.isFavorite
      ? "Remover dos Favoritos (libera venda)"
      : "Favoritar Pokémon (protege contra venda)";
    favBtn.addEventListener("click", () => {
      const nextFav = playerData.togglePokemonFavorite(instance.uniqueId);
      favBtn.classList.toggle("is-fav", nextFav);
      favBtn.textContent = nextFav ? "♥" : "♡";
      favBtn.title = nextFav
        ? "Remover dos Favoritos (libera venda)"
        : "Favoritar Pokémon (protege contra venda)";
      syncSellBtn?.();
      onUpdated?.();
    });
    nameLine.append(favBtn);
  }

  const metaLine = document.createElement("div");
  metaLine.className = "status-top-meta";
  const effLvl = instance.getVirtualLevel();
  const lvlTxt =
    effLvl !== instance.currentLevel
      ? `Lv.${instance.currentLevel} (Ef.${effLvl})`
      : `Lv.${instance.currentLevel}`;
  metaLine.innerHTML = `${lvlTxt} • <span style="color:#f5c221">${instance.nature}</span> • IV <strong style="color:${getIvColorHex(perf)}">${perf.toFixed(0)}%</strong> • <span style="color:#9aa7c2">${species.weight_kg ?? 50} kg</span>`;

  const xpTrack = document.createElement("div");
  xpTrack.className = "progress-track status-top-xp-track";
  const xpFill = document.createElement("div");
  xpFill.className = "progress-fill";
  xpFill.style.background = "var(--xp-bar-fill)";
  xpFill.style.width = `${Math.min(100, (instance.currentXp / Math.max(1, instance.getXpRequired())) * 100)}%`;
  xpTrack.append(xpFill);

  const xpSub = document.createElement("div");
  xpSub.className = "status-top-sub";
  xpSub.textContent = isAlly
    ? `XP ${instance.currentXp} / ${instance.getXpRequired()}`
    : `${effectiveBoss ? "Boss • " : ""}Golpe: ${gameDb.getMove(instance.basicMoveSlug).name}`;

  info.append(nameLine, metaLine, xpTrack, xpSub);
  topCard.append(portraitWrap, info);
  body.append(topCard);

  let activeTab: StatusTab = requestedTab;
  let tmDetailsOpen = false;

  const tabStrip = document.createElement("div");
  tabStrip.className = "tab-strip";
  const tabBtns: Record<StatusTab, HTMLButtonElement> = {
    status: document.createElement("button"),
    moves: document.createElement("button"),
  };
  tabBtns.status.type = "button";
  tabBtns.moves.type = "button";
  tabBtns.status.textContent = "📊 Status & IVs";
  tabBtns.moves.textContent = "⚔️ Golpes";

  const tabPanel = document.createElement("div");
  tabPanel.className = "sub-panel status-tab-panel";

  const statRows: Array<{ key: StatKey; label: string }> = [
    { key: "hp", label: "HP" },
    { key: "atk", label: "ATK" },
    { key: "def", label: "DEF" },
    { key: "spa", label: "SpA" },
    { key: "spd", label: "SpD" },
    { key: "spe", label: "SPE" },
  ];

  const renderTab = () => {
    clearLiveTimer();
    (Object.keys(tabBtns) as StatusTab[]).forEach((k) => {
      tabBtns[k].className = `tab-pill ${activeTab === k ? "active" : ""}`;
    });
    tabPanel.innerHTML = "";

    if (activeTab === "status") {
      const liveStrip = document.createElement("div");
      liveStrip.className = "status-live-strip";
      liveStrip.style.display = "none";

      const liveRow = document.createElement("div");
      liveRow.className = "status-live-row";
      const liveHpSpan = document.createElement("span");
      liveHpSpan.style.color = "#4ade80";
      const liveEnergySpan = document.createElement("span");
      liveEnergySpan.style.color = "#38bdf8";
      const liveStatusSpan = document.createElement("span");
      liveStatusSpan.className = "status-live-status";
      liveStatusSpan.style.display = "none";
      const liveAccPill = document.createElement("span");
      liveAccPill.style.display = "none";
      const liveTimeSpan = document.createElement("span");
      liveTimeSpan.style.color = "#94a3b8";
      liveTimeSpan.style.marginLeft = "auto";
      liveRow.append(liveHpSpan, liveEnergySpan, liveStatusSpan, liveAccPill, liveTimeSpan);

      const liveMetrics = document.createElement("div");
      liveMetrics.className = "status-live-metrics";
      liveStrip.append(liveRow, liveMetrics);
      tabPanel.append(liveStrip);

      const equippedItems: HeldItemInstance[] = isAlly
        ? instance.heldItemIds
            .map((uid) => playerData.getHeldItemByUid(uid))
            .filter((h): h is HeldItemInstance => Boolean(h))
        : (externalHeldItems ?? []);
      const heldMods0 = computeHeldItemModifiers(equippedItems, 0);

      interface StatRef {
        key: StatKey;
        valEl: HTMLSpanElement;
        metaSpan: HTMLSpanElement;
        baseColor: string;
        baseStatic: number;
        lastMetaKey: string;
      }
      const statRefs: StatRef[] = [];

      const formatHeldMetaHtml = (heldMult: number): string => {
        if (heldMult > 1.001) {
          return ` <span style="color:#38bdf8;font-size:9.5px">+${((heldMult - 1) * 100).toFixed(0)}%</span>`;
        }
        if (heldMult < 0.999) {
          return ` <span style="color:#fb923c;font-size:9.5px">${((heldMult - 1) * 100).toFixed(0)}%</span>`;
        }
        return "";
      };

      const statGrid = document.createElement("div");
      statGrid.className = "status-stat-grid";

      for (const { key, label } of statRows) {
        const mult = natureMods[key] ?? 1;
        const heldMult = heldMods0.statMults[key as HeldItemStatKey] ?? 1;
        const finalVal = Math.max(1, Math.floor(stats[key] * heldMult));
        const modBadge = mult > 1 ? "+" : mult < 1 ? "-" : "";
        const color = mult > 1 ? "#2ebf6b" : mult < 1 ? "#e04242" : "#f8fafc";

        const ivVal = instance.ivs[key];
        const ivPct = (ivVal / 33) * 100;
        const ivColor = getIvColorHex(ivPct);

        const cell = document.createElement("div");
        cell.className = "status-stat-cell";
        cell.title = `${label}: ${finalVal} | IV: ${ivVal}/33 (${ivPct.toFixed(0)}%)`;

        const topRow = document.createElement("div");
        topRow.className = "status-stat-top";

        const lblSpan = document.createElement("span");
        lblSpan.className = "status-stat-lbl";
        lblSpan.style.color = mult === 1 ? "#9aa7c2" : color;
        lblSpan.textContent = modBadge ? `${label}${modBadge}` : label;

        const valWrap = document.createElement("span");
        valWrap.className = "status-stat-val-wrap";
        valWrap.style.color = color;

        const valEl = document.createElement("span");
        valEl.className = "status-stat-val";
        valEl.textContent = String(finalVal);

        const metaSpan = document.createElement("span");
        const initMeta = formatHeldMetaHtml(heldMult);
        metaSpan.innerHTML = initMeta;

        valWrap.append(valEl, metaSpan);
        topRow.append(lblSpan, valWrap);

        const ivRow = document.createElement("div");
        ivRow.className = "status-stat-iv-row";

        const ivTrack = document.createElement("div");
        ivTrack.className = "status-iv-mini-track";
        const ivFill = document.createElement("div");
        ivFill.className = "status-iv-mini-fill";
        ivFill.style.width = `${ivPct}%`;
        ivFill.style.background = ivColor;
        ivTrack.append(ivFill);

        const ivNum = document.createElement("span");
        ivNum.className = "status-iv-mini-num";
        ivNum.style.color = ivColor;
        ivNum.textContent = `${ivVal}`;

        ivRow.append(ivTrack, ivNum);
        cell.append(topRow, ivRow);
        statGrid.append(cell);

        statRefs.push({
          key,
          valEl,
          metaSpan,
          baseColor: color,
          baseStatic: finalVal,
          lastMetaKey: `static:${initMeta}`,
        });
      }
      tabPanel.append(statGrid);

      const abName = instance.getAbility(gameDb);
      const abInfo = getAbilityInfo(abName);
      const ult = getSpeciesUltimate(instance.dexId, gameDb);

      const passivesBox = document.createElement("div");
      passivesBox.className = "status-passives-box";

      const makePassiveRow = (
        tag: string,
        titleText: string,
        titleColor: string,
        descText: string
      ) => {
        const row = document.createElement("button");
        row.type = "button";
        row.className = "status-passive-row";
        row.title = `${descText} (toque para expandir)`;
        row.innerHTML = `
          <div class="status-passive-head">
            <span class="status-passive-tag">${tag}</span>
            <strong class="status-passive-title" style="color:${titleColor}">${titleText}</strong>
          </div>
          <div class="status-passive-desc">${descText}</div>
        `;
        row.addEventListener("click", () => row.classList.toggle("is-expanded"));
        return row;
      };

      passivesBox.append(
        makePassiveRow(
          "Ability",
          abInfo.name,
          abInfo.implemented ? "#38bdf8" : "#cbd5e1",
          abInfo.description
        ),
        makePassiveRow(
          `Ult ⚡${ult.manaCost}`,
          ult.moveName,
          "#fde047",
          ult.description
        )
      );
      tabPanel.append(passivesBox);

      const STATUS_SHORT: Record<string, string> = {
        BURN: "BRN",
        PARALYSIS: "PAR",
        POISON: "PSN",
        BAD_POISON: "TOX",
        SLEEP: "SLP",
        FREEZE: "FRZ",
        CONFUSION: "CNF",
        FLINCH: "FLN",
      };

      const updateLiveDisplays = () => {
        if (!win.isConnected) {
          clearLiveTimer();
          return;
        }
        const snap = getLiveSnapshot?.() ?? null;
        if (!snap || !snap.isBattleActive) {
          liveStrip.style.display = "none";
          for (const ref of statRefs) {
            const heldMult = heldMods0.statMults[ref.key as HeldItemStatKey] ?? 1;
            const metaHtml = formatHeldMetaHtml(heldMult);
            const metaKey = `static:${metaHtml}`;
            ref.valEl.textContent = String(ref.baseStatic);
            ref.valEl.style.color = ref.baseColor;
            if (ref.lastMetaKey !== metaKey) {
              ref.metaSpan.innerHTML = metaHtml;
              ref.lastMetaKey = metaKey;
            }
          }
          liveAccPill.style.display = "none";
          return;
        }

        liveStrip.style.display = "flex";
        liveHpSpan.textContent = snap.estaDerrotado
          ? `KO (0/${snap.maxHp})`
          : `HP ${snap.currentHp}/${snap.maxHp}`;
        liveHpSpan.style.color = snap.estaDerrotado
          ? "#ef4444"
          : snap.currentHp < snap.maxHp * 0.35
            ? "#f87171"
            : "#4ade80";
        liveEnergySpan.textContent = `⚡${snap.currentEnergy}/${snap.maxEnergy}`;
        liveTimeSpan.textContent = `${snap.battleTimeSec.toFixed(1)}s`;

        if (snap.estaDerrotado) {
          liveStatusSpan.style.display = "inline-block";
          liveStatusSpan.textContent = "KO";
        } else if (snap.statusCondition !== "NONE") {
          liveStatusSpan.style.display = "inline-block";
          liveStatusSpan.textContent = STATUS_SHORT[snap.statusCondition] ?? snap.statusCondition;
        } else {
          liveStatusSpan.style.display = "none";
        }

        const accStage = snap.statStages.acc ?? 0;
        if (accStage !== 0) {
          liveAccPill.style.display = "inline-block";
          liveAccPill.className = `status-stage-pill ${accStage > 0 ? "is-buff" : "is-debuff"}`;
          liveAccPill.textContent = `ACC ${accStage > 0 ? `+${accStage}` : accStage}`;
        } else {
          liveAccPill.style.display = "none";
        }

        liveMetrics.textContent = `⚔️ ${snap.metrics.damageDealt}  •  💚 ${snap.metrics.damageHealed}  •  🛡️ ${snap.metrics.damageMitigated}`;

        for (const ref of statRefs) {
          const effVal = snap.effectiveStats[ref.key];
          const heldMult = snap.heldStatMults[ref.key as HeldItemStatKey] ?? 1;
          const stage = ref.key === "hp" ? 0 : (snap.statStages[ref.key as StatStageKey] ?? 0);
          const baselineWithHeld = Math.max(1, Math.floor(stats[ref.key] * heldMult));

          ref.valEl.textContent = String(effVal);
          if (effVal > ref.baseStatic) {
            ref.valEl.style.color = "#4ade80";
          } else if (effVal < ref.baseStatic) {
            ref.valEl.style.color = "#fb7185";
          } else {
            ref.valEl.style.color = ref.baseColor;
          }

          let metaHtml = formatHeldMetaHtml(heldMult);
          if (stage !== 0) {
            metaHtml += ` <span class="status-stage-pill ${stage > 0 ? "is-buff" : "is-debuff"}">${stage > 0 ? `+${stage}` : stage}</span>`;
          } else if (effVal !== baselineWithHeld) {
            const arrow = effVal > baselineWithHeld ? "▲" : "▼";
            const aColor = effVal > baselineWithHeld ? "#38bdf8" : "#fb923c";
            metaHtml += ` <span style="color:${aColor};font-size:9.5px" title="Modificado por Habilidade/Clima/Status">${arrow}</span>`;
          }
          const metaKey = `live:${metaHtml}`;
          if (ref.lastMetaKey !== metaKey) {
            ref.metaSpan.innerHTML = metaHtml;
            ref.lastMetaKey = metaKey;
          }
        }
      };

      updateLiveDisplays();
      if (getLiveSnapshot) {
        liveTimerId = window.setInterval(updateLiveDisplays, 250);
      }

      if (isAlly) {
        const heldSection = document.createElement("div");
        heldSection.className = "status-held-section";

        const heldHdr = document.createElement("div");
        heldHdr.className = "status-held-hdr";
        heldHdr.textContent = "💎 Held Items";
        heldSection.append(heldHdr);

        const heldGrid = document.createElement("div");
        heldGrid.className = "status-held-grid";

        for (let slotIdx = 0; slotIdx < MAX_HELD_ITEM_SLOTS; slotIdx++) {
          const uid = instance.heldItemIds[slotIdx];
          const item = uid ? playerData.getHeldItemByUid(uid) : undefined;
          const slotBtn = document.createElement("button");
          slotBtn.type = "button";
          slotBtn.className = "btn btn-secondary status-held-slot-btn";
          if (item) {
            const tpl = getHeldItemTemplate(item.templateId);
            const rar = getHeldItemRarity(item.level);
            slotBtn.style.borderColor = rar.color;
            slotBtn.title = `${tpl?.name ?? item.templateId} +${item.level}: ${tpl ? formatHeldItemSummary(tpl, item.level) : ""}`;
            slotBtn.innerHTML = `
              ${tpl ? `<img src="${tpl.icon}" alt="" class="status-held-icon" />` : ""}
              <span class="status-held-copy">
                <strong class="status-held-name" style="color:${rar.color}">${tpl?.name ?? item.templateId} +${item.level}</strong>
                <span class="status-held-desc">${tpl ? formatHeldItemSummary(tpl, item.level) : ""}</span>
              </span>
            `;
          } else {
            slotBtn.innerHTML = `<span class="status-held-empty">+ Slot ${slotIdx + 1}</span>`;
          }
          slotBtn.addEventListener("click", () => {
            openHeldItemPickerForPokemon(instance, slotIdx, () => {
              onUpdated?.();
              renderTab();
            });
          });
          heldGrid.append(slotBtn);
        }
        heldSection.append(heldGrid);
        tabPanel.append(heldSection);
      } else if (equippedItems.length > 0) {
        const heldSection = document.createElement("div");
        heldSection.className = "status-held-section";

        const heldHdr = document.createElement("div");
        heldHdr.className = "status-held-hdr";
        heldHdr.textContent = "💎 Held Item";
        heldSection.append(heldHdr);

        const heldGrid = document.createElement("div");
        heldGrid.className = "status-held-grid";

        for (const item of equippedItems) {
          const tpl = getHeldItemTemplate(item.templateId);
          const rar = getHeldItemRarity(item.level);
          const card = document.createElement("div");
          card.className = "status-held-slot-btn is-readonly";
          card.style.borderColor = rar.color;
          card.innerHTML = `
            ${tpl ? `<img src="${tpl.icon}" alt="" class="status-held-icon" />` : ""}
            <span class="status-held-copy">
              <strong class="status-held-name" style="color:${rar.color}">${tpl?.name ?? item.templateId} +${item.level}</strong>
              <span class="status-held-desc">${tpl ? formatHeldItemSummary(tpl, item.level) : ""}</span>
            </span>
          `;
          heldGrid.append(card);
        }
        heldSection.append(heldGrid);
        tabPanel.append(heldSection);
      }
    } else {
      const renderMoveTypePill = (moveType: string) =>
        `<span class="type-badge" style="background:${TYPE_COLORS[moveType] ?? "#777"};font-size:9px;padding:1px 5px;vertical-align:middle">${moveType}</span>`;

      const ult = getSpeciesUltimate(instance.dexId, gameDb);
      const ultMove = gameDb.getMove(ult.moveSlug);
      const focusTag = `${ULTIMATE_TARGET_LABELS[ult.targetMode]}${ult.auraRadius ? ` (≤${ult.auraRadius} tiles)` : ""}`;
      let ultStatsHtml = "";
      if (ult.kind === "damage" && ultMove) {
        const boostedPow = Math.round((ultMove.base_power || 0) * ult.damageMult);
        const ultRangeLabel = formatRange(ultMove.slug === "tackle" ? "IN_FRONT" : ultMove.range);
        const areaExtra = ult.extraRadius > 0 ? ` (+${ult.extraRadius} área)` : "";
        const powText = boostedPow > 0 ? ` • Pow ${boostedPow} (base ${ultMove.base_power})` : "";
        ultStatsHtml = `<div style="font-size:10.5px;font-weight:700;color:#bae6fd;margin-top:3px">${ultMove.category}${powText} • Alcance: ${ultRangeLabel}${areaExtra}</div>`;
      } else if (ultMove) {
        ultStatsHtml = `<div style="font-size:10.5px;font-weight:700;color:#bae6fd;margin-top:3px">${ultMove.category} • Alcance: ${formatRange(ultMove.range)}</div>`;
      }
      const ultCard = document.createElement("div");
      ultCard.className = "sub-panel";
      ultCard.style.padding = "8px";
      ultCard.style.marginBottom = "8px";
      ultCard.style.borderColor = "rgba(56, 189, 248, 0.72)";
      ultCard.style.background = "rgba(14, 165, 233, 0.1)";
      ultCard.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
          <span style="display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:800;color:#7dd3fc">⚡ ${ult.moveName} ${renderMoveTypePill(ult.moveType)}</span>
          <span style="font-size:10px;font-weight:800;color:#fde047;border:1px solid rgba(250,204,21,0.45);border-radius:4px;padding:1px 5px">Ultimate Inata • ${ult.manaCost} Mana</span>
        </div>
        ${ultStatsHtml}
        <div style="font-size:11px;color:#dbe4f3;margin-top:3px">${ult.description}</div>
        <div style="font-size:10px;font-weight:700;color:#7dd3fc;margin-top:3px">🎯 Foco: ${focusTag}</div>
      `;
      tabPanel.append(ultCard);

      const equippedMove = gameDb.getMove(instance.basicMoveSlug);
      const levelEntries = gameDb.getFullLevelUpDamagingMoves(instance.dexId);
      const tmMoves = gameDb.getSpeciesTeachableDamagingMoves(instance.dexId);
      const equippedInLevel = levelEntries.some((entry) => entry.move.slug === equippedMove.slug);

      if (!isAlly || !equippedInLevel) {
        const equippedHeader = document.createElement("div");
        equippedHeader.style.color = "#f5c221";
        equippedHeader.style.fontSize = "12px";
        equippedHeader.style.fontWeight = "700";
        equippedHeader.style.marginBottom = "4px";
        equippedHeader.textContent = isAlly
          ? "⭐ Golpe Equipado Atual"
          : "Golpe Equipado do Oponente";
        tabPanel.append(equippedHeader);

        const activeCard = document.createElement("div");
        activeCard.className = "sub-panel";
        activeCard.style.padding = "8px";
        activeCard.style.marginBottom = "8px";
        activeCard.style.borderColor = "rgba(245, 194, 33, 0.7)";
        activeCard.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
            <span style="display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:700;color:#ffd54f">${equippedMove.name} ${renderMoveTypePill(equippedMove.type)}</span>
            <span style="font-size:10px;font-weight:700;color:#ffd54f;border:1px solid rgba(245,194,33,0.45);border-radius:4px;padding:1px 5px">Equipado</span>
          </div>
          <div style="font-size:11px;color:#dbe4f3;margin-top:2px">${equippedMove.category} • Pow ${equippedMove.base_power} • CD ${gameDb.getMoveCooldownSec(equippedMove).toFixed(1)}s • Acc ${equippedMove.accuracy}% • Alcance: ${formatRange(equippedMove.slug === "tackle" ? "IN_FRONT" : equippedMove.range)}</div>
          ${(() => { const ef = formatMoveEffectSummary(gameDb.getMoveEffect(equippedMove.slug), 1, equippedMove.slug); return ef ? `<div style="font-size:10.5px;color:#fde047;margin-top:2px">✨ ${ef}</div>` : ""; })()}
        `;
        tabPanel.append(activeCard);
      }

      const levelTitle = document.createElement("div");
      levelTitle.style.color = "#f5c221";
      levelTitle.style.fontSize = "12px";
      levelTitle.style.fontWeight = "700";
      levelTitle.style.marginBottom = "5px";
      levelTitle.textContent = `📈 Por Nível (${levelEntries.length})`;
      tabPanel.append(levelTitle);

      const moveList = document.createElement("div");
      moveList.style.display = "flex";
      moveList.style.flexDirection = "column";
      moveList.style.gap = "5px";

      for (const { level, move: mv } of levelEntries) {
        const unlocked = level <= instance.currentLevel;
        const active = instance.basicMoveSlug === mv.slug;
        const btn = document.createElement("button");
        btn.className = `btn ${active ? "btn-accent" : "btn-card"}`;
        btn.style.flexDirection = "column";
        btn.style.alignItems = "stretch";
        btn.style.padding = "7px 8px";
        btn.disabled = !isAlly || !unlocked;
        if (!unlocked) {
          btn.style.opacity = "0.55";
          btn.style.cursor = "not-allowed";
          btn.title = `Desbloqueia no Nível ${level}`;
        }

        const badgeColor = unlocked ? "#6ef5a4" : "#cbd5e1";
        const badgeText = unlocked ? `Lv.${level}` : `🔒 Lv.${level}`;
        btn.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;width:100%">
            <span style="display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:700">${mv.name} ${renderMoveTypePill(mv.type)}</span>
            <span style="font-size:10px;font-weight:800;color:${badgeColor};background:rgba(0,0,0,0.28);border:1px solid rgba(255,255,255,0.18);border-radius:4px;padding:1px 5px;flex-shrink:0">${badgeText}</span>
          </div>
          <div style="font-size:10.5px;opacity:0.85;text-align:left;margin-top:2px">${mv.category} • Pow ${mv.base_power} • CD ${gameDb.getMoveCooldownSec(mv).toFixed(1)}s • Alcance: ${formatRange(mv.slug === "tackle" ? "IN_FRONT" : mv.range)}</div>
          ${(() => { const ef = formatMoveEffectSummary(gameDb.getMoveEffect(mv.slug), 1, mv.slug); return ef ? `<div style="font-size:10px;color:#fde047;text-align:left;margin-top:2px">✨ ${ef}</div>` : ""; })()}
        `;
        if (isAlly && unlocked) {
          btn.addEventListener("click", () => {
            instance.basicMoveSlug = mv.slug;
            playerData.notify();
            onUpdated?.();
            renderTab();
          });
        }
        moveList.append(btn);
      }
      tabPanel.append(moveList);

      const tmDetails = document.createElement("details");
      tmDetails.open = tmDetailsOpen;
      tmDetails.style.marginTop = "10px";
      tmDetails.addEventListener("toggle", () => {
        tmDetailsOpen = tmDetails.open;
      });

      const tmSummary = document.createElement("summary");
      tmSummary.style.cursor = "pointer";
      tmSummary.style.color = "#7dd3fc";
      tmSummary.style.fontSize = "12px";
      tmSummary.style.fontWeight = "700";
      tmSummary.style.marginBottom = "6px";
      tmSummary.textContent = `💿 TMs Compatíveis (${tmMoves.length})`;
      tmDetails.append(tmSummary);

      if (tmMoves.length === 0) {
        const emptyTm = document.createElement("div");
        emptyTm.style.fontSize = "11px";
        emptyTm.style.color = "#9aa7c2";
        emptyTm.textContent = "Nenhum TM de dano compatível.";
        tmDetails.append(emptyTm);
      } else {
        const tmList = document.createElement("div");
        tmList.style.display = "flex";
        tmList.style.flexDirection = "column";
        tmList.style.gap = "5px";

        for (const mv of tmMoves) {
          const isEq = instance.basicMoveSlug === mv.slug;
          const isOwned = isAlly && instance.hasLearnedTm(mv.slug);
          const price = gameDb.getTmPrice(mv);
          const canAfford = playerData.money >= price;

          const card = document.createElement(isAlly ? "button" : "div");
          if (card instanceof HTMLButtonElement) {
            card.type = "button";
            card.className = `btn ${isEq ? "btn-accent" : "btn-card"}`;
            card.style.flexDirection = "column";
            card.style.alignItems = "stretch";
            card.style.textAlign = "left";
            card.style.padding = "7px 8px";
            if (!isOwned && !canAfford) {
              card.style.opacity = "0.62";
              card.title = `Gold insuficiente (precisa ${price} G)`;
            } else if (isOwned && !isEq) {
              card.title = `Equipar ${mv.name} (já comprado neste Pokémon)`;
            } else if (!isOwned) {
              card.title = `Comprar ${mv.name} para ${species.name} por ${price} G`;
            }
          } else {
            card.style.background = isEq ? "rgba(245, 194, 33, 0.14)" : "rgba(255, 255, 255, 0.04)";
            card.style.border = `1px solid ${isEq ? "rgba(245, 194, 33, 0.72)" : "rgba(255, 255, 255, 0.12)"}`;
            card.style.borderRadius = "6px";
            card.style.padding = "6px 8px";
          }

          let badgeHtml: string;
          if (isEq) {
            badgeHtml = `<span style="font-size:10px;font-weight:800;color:#ffd54f;background:rgba(245,194,33,0.16);border:1px solid rgba(245,194,33,0.5);border-radius:4px;padding:1px 5px;flex-shrink:0">TM • Equipado</span>`;
          } else if (isOwned) {
            badgeHtml = `<span style="font-size:10px;font-weight:800;color:#6ef5a4;background:rgba(46,191,107,0.16);border:1px solid rgba(110,245,164,0.45);border-radius:4px;padding:1px 5px;flex-shrink:0">TM • Comprado</span>`;
          } else if (isAlly && !canAfford) {
            badgeHtml = `<span style="font-size:10px;font-weight:800;color:#fb7185;background:rgba(224,66,66,0.14);border:1px solid rgba(251,113,133,0.4);border-radius:4px;padding:1px 5px;flex-shrink:0">TM • ${price} G</span>`;
          } else {
            badgeHtml = `<span style="font-size:10px;font-weight:800;color:#7dd3fc;background:rgba(14,165,233,0.16);border:1px solid rgba(125,211,252,0.4);border-radius:4px;padding:1px 5px;flex-shrink:0">TM • ${price} G</span>`;
          }

          card.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;width:100%">
              <span style="display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;color:${isEq ? "#ffd54f" : "#e5ecf6"}">${mv.name} ${renderMoveTypePill(mv.type)}</span>
              ${badgeHtml}
            </div>
            <div style="font-size:10.5px;color:#9aa7c2;margin-top:2px">${mv.category} • Pow ${mv.base_power} • CD ${gameDb.getMoveCooldownSec(mv).toFixed(1)}s • Alcance: ${formatRange(mv.slug === "tackle" ? "IN_FRONT" : mv.range)}</div>
            ${(() => { const ef = formatMoveEffectSummary(gameDb.getMoveEffect(mv.slug), 1, mv.slug); return ef ? `<div style="font-size:10px;color:#fde047;margin-top:2px">✨ ${ef}</div>` : ""; })()}
          `;

          if (isAlly && !isEq) {
            card.addEventListener("click", () => {
              if (instance.hasLearnedTm(mv.slug)) {
                instance.learnTm(mv.slug);
                instance.basicMoveSlug = mv.slug;
                playerData.notify();
                onUpdated?.();
                renderTab();
                return;
              }
              if (playerData.money < price) return;
              openConfirmModal(
                "Comprar TM",
                `Ensinar TM ${mv.name} para ${species.name} por ${price} G? (Fica salvo apenas neste Pokémon.)`,
                `Comprar (${price} G)`,
                () => {
                  if (!playerData.spendMoney(price)) return;
                  instance.learnTm(mv.slug);
                  instance.basicMoveSlug = mv.slug;
                  playerData.notify();
                  onUpdated?.();
                  renderTab();
                }
              );
            });
          }

          tmList.append(card);
        }
        tmDetails.append(tmList);
      }

      tabPanel.append(tmDetails);
    }
  };

  (Object.keys(tabBtns) as StatusTab[]).forEach((k) => {
    tabBtns[k].addEventListener("click", () => {
      activeTab = k;
      renderTab();
    });
    tabStrip.append(tabBtns[k]);
  });

  const bottomRow = document.createElement("div");
  bottomRow.className = "status-bottom-actions";

  const dexBtn = document.createElement("button");
  dexBtn.type = "button";
  dexBtn.className = "btn btn-accent";
  dexBtn.innerHTML = `<img src="./assets/ui/pokedex.png" class="tab-icon" alt="" /> Pokédex`;
  dexBtn.addEventListener("click", () => {
    playerData.registerSeen(instance.dexId, instance.isShiny);
    openPokedexModal(instance.dexId);
  });

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "btn btn-secondary";
  closeBtn.textContent = "Fechar";
  closeBtn.addEventListener("click", closeWindow);

  if (isAlly && sellConfig) {
    const totalStats = stats.hp + stats.atk + stats.def + stats.spa + stats.spd + stats.spe;
    const baseSellPrice = Math.max(
      1,
      Math.floor((totalStats / 10) * (1.0 + instance.currentLevel * 0.01))
    );
    const sellPrice = instance.isShiny ? baseSellPrice * 124 : baseSellPrice;

    const sellBtn = document.createElement("button");
    sellBtn.type = "button";
    sellBtn.className = "btn btn-secondary status-sell-btn";

    syncSellBtn = () => {
      const blockedReason = sellConfig.isBattleActive
        ? "Em batalha"
        : sellConfig.inArena
          ? "Retire da arena antes de vender"
          : instance.isFavorite
            ? "Protegido (Favorito) — desfavorite no ♥ para vender"
            : playerData.roster.length <= 1
              ? "Você precisa manter pelo menos 1 Pokémon"
              : "";
      sellBtn.disabled = Boolean(blockedReason);
      sellBtn.title = blockedReason || `Vender ${species.name} por ${sellPrice} G`;
      sellBtn.textContent = instance.isFavorite
        ? "🔒 Favorito"
        : sellConfig.inArena
          ? "💰 Na Arena"
          : `💰 Vender (${sellPrice}G)`;
    };

    sellBtn.addEventListener("click", () => {
      if (sellBtn.disabled) return;
      openConfirmModal(
        "Vender Pokémon",
        `Vender ${species.name} (Lv.${instance.currentLevel}) por ${sellPrice} G?`,
        "Sim, Vender",
        () => {
          if (instance.isFavorite || playerData.roster.length <= 1) return;
          playerData.addMoney(sellPrice);
          playerData.removePokemonFromRoster(instance.uniqueId);
          closeWindow();
          sellConfig.onSold();
        }
      );
    });

    syncSellBtn();
    bottomRow.append(dexBtn, sellBtn, closeBtn);
  } else {
    bottomRow.append(dexBtn, closeBtn);
  }

  if (isAlly) {
    body.append(tabStrip, tabPanel);

    const evo = gameDb.getLevelEvolution(instance.dexId);
    if (evo && instance.currentLevel >= evo.minLevel) {
      const evoBtn = document.createElement("button");
      evoBtn.className = "btn btn-primary";
      evoBtn.textContent = `Evoluir para ${evo.targetName}!`;
      evoBtn.addEventListener("click", () => {
        const rect = win.getBoundingClientRect();
        instance.dexId = evo.targetDexId;
        playerData.registerCaptured(
          evo.targetDexId,
          instance.isShiny,
          instance.getIvPerfectionPercentage()
        );
        playerData.notify();
        onUpdated?.();
        closeWindow();
        openStatusModal(
          instance,
          true,
          false,
          onUpdated,
          activeTab,
          { left: Math.round(rect.left), top: Math.round(rect.top) },
          onRemoveFromArena,
          externalHeldItems,
          getLiveSnapshot,
          onClosed,
          false,
          sellConfig
        );
      });
      body.append(evoBtn);
    }

    if (onRemoveFromArena) {
      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "btn btn-secondary";
      removeBtn.style.borderColor = "rgba(239, 68, 68, 0.65)";
      removeBtn.style.color = "#ffb4b4";
      removeBtn.style.fontSize = "12px";
      removeBtn.textContent = "↩ Retirar da Arena";
      removeBtn.addEventListener("click", () => {
        onRemoveFromArena();
        closeWindow();
      });
      body.append(removeBtn);
    }

    body.append(bottomRow);
  } else {
    body.append(tabStrip, tabPanel, bottomRow);
  }

  win.append(header, body);
  layer.append(win);

  openStatusWindows.set(instance.uniqueId, {
    el: win,
    focus: focusWindow,
    close: closeWindow,
    getTab: () => activeTab,
    setTab: (tab) => {
      activeTab = tab === "moves" ? "moves" : "status";
      renderTab();
    },
  });

  renderTab();
}
