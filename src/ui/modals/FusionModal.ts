import { gameDb } from "../../core/GameDatabase";
import { getIvColorHex, isRainbowIv } from "../../core/IvColors";
import { playerData } from "../../core/PlayerData";
import type { PokemonInstance } from "../../core/PokemonInstance";
import type { StatKey } from "../../core/StatusCalculator";
import { createPmdPortrait } from "../spriteThumb";

const LOCK_COSTS = [0, 100, 200, 500, 1500, 5000, 10000, 20000, 999999];
const MAX_LOCKS = 7;
const STAT_ROWS: Array<{ key: StatKey; label: string }> = [
  { key: "hp", label: "HP" },
  { key: "atk", label: "Attack" },
  { key: "def", label: "Defense" },
  { key: "spa", label: "Sp. Atk" },
  { key: "spd", label: "Sp. Def" },
  { key: "spe", label: "Speed" },
];

export interface FusionOverlayController {
  element: HTMLElement;
  getBaseMon: () => PokemonInstance | null;
  getSacMon: () => PokemonInstance | null;
  handleRosterClick: (mon: PokemonInstance) => void;
  handleRosterDrop: (mon: PokemonInstance, clientX: number, clientY: number) => boolean;
  highlightDropTarget: (clientX: number, clientY: number) => void;
  clearDropHighlight: () => void;
  refresh: () => void;
  close: () => void;
}

export function mountFusionOverlay(
  container: HTMLElement,
  isInstanceInArena: (id: string) => boolean,
  onStateChanged: () => void,
  onClosed: () => void
): FusionOverlayController {
  let baseMon: PokemonInstance | null = null;
  let sacMon: PokemonInstance | null = null;
  let lastFusionChanges: Partial<Record<StatKey, number>> = {};

  const lockedStats: Record<StatKey, boolean> = {
    hp: false,
    atk: false,
    def: false,
    spa: false,
    spd: false,
    spe: false,
  };
  let lockedNature = false;
  let lockedAbility = false;

  const resolveCandidateSacAbility = (
    base: PokemonInstance | null,
    sac: PokemonInstance | null
  ): string | null => {
    if (!base || !sac) return null;
    const baseAbs = gameDb.getPokemon(base.dexId)?.abilities ?? [];
    const sacAbs = gameDb.getPokemon(sac.dexId)?.abilities ?? [];
    const baseAb = base.getAbility(gameDb);
    if (baseAbs.length <= 1 || sacAbs.length <= 1) return baseAb;
    const sacAb = sac.getAbility(gameDb);
    if (base.dexId === sac.dexId) return sacAb;
    const sacIdx = Math.max(0, sacAbs.indexOf(sacAb));
    const targetIdx = Math.min(sacIdx, baseAbs.length - 1);
    return baseAbs[targetIdx] ?? baseAb;
  };

  const canRollNature = (): boolean =>
    Boolean(baseMon && sacMon && baseMon.nature !== sacMon.nature);

  const canRollAbility = (): boolean => {
    if (!baseMon || !sacMon) return false;
    const cand = resolveCandidateSacAbility(baseMon, sacMon);
    return Boolean(cand && cand !== baseMon.getAbility(gameDb));
  };

  const getLockCount = () =>
    Object.values(lockedStats).filter(Boolean).length +
    (canRollNature() && lockedNature ? 1 : 0) +
    (canRollAbility() && lockedAbility ? 1 : 0);

  const getLockCost = () => LOCK_COSTS[Math.min(MAX_LOCKS + 1, getLockCount())];

  const autoLockBetterStats = () => {
    lockedNature = false;
    lockedAbility = false;
    if (!baseMon || !sacMon) {
      for (const k of Object.keys(lockedStats) as StatKey[]) {
        lockedStats[k] = false;
      }
      return;
    }
    for (const { key } of STAT_ROWS) {
      lockedStats[key] = baseMon.ivs[key] > sacMon.ivs[key];
    }
  };

  const overlay = document.createElement("div");
  overlay.className = "fusion-overlay-panel";

  // Top Header Row: Title + Wallet/Lock Cost + Close
  const topRow = document.createElement("div");
  topRow.className = "sub-panel";
  topRow.style.display = "flex";
  topRow.style.alignItems = "center";
  topRow.style.justifyContent = "space-between";
  topRow.style.flexWrap = "wrap";
  topRow.style.gap = "8px";
  topRow.style.padding = "8px 10px";

  const titleEl = document.createElement("div");
  titleEl.style.fontSize = "15px";
  titleEl.style.fontWeight = "800";
  titleEl.style.color = "#f5c221";
  titleEl.textContent = "🧬 Fusão Pokémon";

  const walletAndCost = document.createElement("div");
  walletAndCost.style.display = "flex";
  walletAndCost.style.alignItems = "center";
  walletAndCost.style.flexWrap = "wrap";
  walletAndCost.style.gap = "12px";
  walletAndCost.style.fontSize = "12.5px";

  const walletEl = document.createElement("div");
  walletEl.style.display = "inline-flex";
  walletEl.style.alignItems = "center";
  walletEl.style.gap = "5px";
  walletEl.style.color = "#f5c221";

  const costEl = document.createElement("div");
  costEl.style.display = "inline-flex";
  costEl.style.alignItems = "center";
  costEl.style.gap = "5px";

  walletAndCost.append(walletEl, costEl);

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "btn btn-secondary";
  closeBtn.style.padding = "4px 10px";
  closeBtn.style.fontSize = "12px";
  closeBtn.textContent = "✕ Voltar";

  topRow.append(titleEl, walletAndCost, closeBtn);

  // Side-by-side comparison grid
  const compareGrid = document.createElement("div");
  compareGrid.className = "fusion-compare-grid";

  const basePanel = document.createElement("div");
  basePanel.className = "sub-panel fusion-slot-panel";

  const midControls = document.createElement("div");
  midControls.className = "fusion-mid-controls";

  const swapBtn = document.createElement("button");
  swapBtn.type = "button";
  swapBtn.className = "btn btn-accent";
  swapBtn.textContent = "⇄ Trocar";

  const fuseBtn = document.createElement("button");
  fuseBtn.type = "button";
  fuseBtn.className = "btn btn-primary";
  fuseBtn.textContent = "Fundir!";

  midControls.append(swapBtn, fuseBtn);

  const sacPanel = document.createElement("div");
  sacPanel.className = "sub-panel fusion-slot-panel";

  compareGrid.append(basePanel, midControls, sacPanel);
  overlay.append(topRow, compareGrid);

  const styleCardByIv = (el: HTMLElement, mon: PokemonInstance | null) => {
    el.classList.remove("iv-rainbow");
    if (!mon) {
      el.style.borderColor = "#3f4c6b";
      return;
    }
    const pct = mon.getIvPerfectionPercentage();
    if (isRainbowIv(pct)) {
      el.classList.add("iv-rainbow");
    } else {
      el.style.borderColor = getIvColorHex(pct);
    }
  };

  const render = () => {
    if (baseMon && (!playerData.roster.includes(baseMon) || isInstanceInArena(baseMon.uniqueId))) {
      baseMon = null;
    }
    if (sacMon && (!playerData.roster.includes(sacMon) || isInstanceInArena(sacMon.uniqueId))) {
      sacMon = null;
    }

    const locks = getLockCount();
    const cost = getLockCost();
    const canAfford = playerData.money >= cost;

    walletEl.innerHTML = `<img src="./assets/ui/moeda.png" class="coin-icon" alt="G" /> <span>${playerData.money} G</span>`;
    if (locks > MAX_LOCKS) {
      costEl.innerHTML = `<span style="color:#ff7b7b">Máx. ${MAX_LOCKS} travas!</span>`;
    } else {
      costEl.innerHTML = `<span style="color:${canAfford ? "#f5c221" : "#ff7b7b"}">Locks (${locks}): ${cost} G</span> <img src="./assets/ui/moeda.png" class="coin-icon" alt="G" />`;
    }

    swapBtn.disabled = !baseMon || !sacMon;
    fuseBtn.disabled = !baseMon || !sacMon || locks > MAX_LOCKS || !canAfford;

    // Base Panel
    basePanel.innerHTML = "";
    const baseHeader = document.createElement("div");
    baseHeader.style.display = "flex";
    baseHeader.style.alignItems = "center";
    baseHeader.style.justifyContent = "space-between";
    baseHeader.innerHTML = `<span style="font-size:12px;color:#2ebf6b;font-weight:800">Pokémon Principal</span>`;
    if (baseMon) {
      const clearBaseBtn = document.createElement("button");
      clearBaseBtn.type = "button";
      clearBaseBtn.className = "btn btn-card";
      clearBaseBtn.style.padding = "1px 6px";
      clearBaseBtn.style.fontSize = "11px";
      clearBaseBtn.textContent = "✕";
      clearBaseBtn.title = "Remover Principal";
      clearBaseBtn.addEventListener("click", () => {
        baseMon = null;
        sacMon = null;
        lastFusionChanges = {};
        autoLockBetterStats();
        render();
        onStateChanged();
      });
      baseHeader.append(clearBaseBtn);
    }
    basePanel.append(baseHeader);
    styleCardByIv(basePanel, baseMon);

    if (!baseMon) {
      const empty = document.createElement("div");
      empty.style.padding = "26px 8px";
      empty.style.textAlign = "center";
      empty.style.fontSize = "12px";
      empty.style.color = "#9aa7c2";
      empty.textContent = "Clique ou arraste um Pokémon do Banco à direita";
      basePanel.append(empty);
    } else {
      const sp = baseMon.getSpecies(gameDb);
      const pct = baseMon.getIvPerfectionPercentage();
      const head = document.createElement("div");
      head.style.display = "flex";
      head.style.alignItems = "center";
      head.style.gap = "8px";
      head.append(createPmdPortrait(baseMon.dexId, baseMon.isShiny, 42));
      const meta = document.createElement("div");
      meta.innerHTML = `
        <div style="font-size:13.5px">${baseMon.isShiny ? "★ " : ""}${sp.name} (Lv.${baseMon.currentLevel})</div>
        <div style="font-size:11px;color:${getIvColorHex(pct)}">Perfeição IV: ${pct.toFixed(1)}%</div>
      `;
      head.append(meta);
      basePanel.append(head);

      for (const { key, label } of STAT_ROWS) {
        const val = baseMon.ivs[key];
        const sacVal = sacMon ? sacMon.ivs[key] : val;
        const color = sacMon
          ? val > sacVal
            ? "#2ebf6b"
            : sacVal > val
              ? "#e04242"
              : "#fff"
          : "#fff";

        const row = document.createElement("div");
        row.style.display = "flex";
        row.style.alignItems = "center";
        row.style.justifyContent = "space-between";
        row.style.gap = "6px";
        row.style.fontSize = "12px";

        const statLeft = document.createElement("div");
        const diff = lastFusionChanges[key] ?? 0;
        const diffHtml =
          diff > 0
            ? ` <span style="color:#2ebf6b">▲ +${diff}</span>`
            : diff < 0
              ? ` <span style="color:#e04242">▼ ${diff}</span>`
              : "";
        statLeft.innerHTML = `<span style="color:${color}">${label}: ${val}</span>${diffHtml}`;

        const lockBtn = document.createElement("button");
        lockBtn.type = "button";
        const isLocked = lockedStats[key];
        lockBtn.className = `btn ${isLocked ? "btn-accent" : "btn-card"}`;
        lockBtn.style.padding = "3px 8px";
        lockBtn.style.fontSize = "11px";
        lockBtn.innerHTML = `<img src="./assets/ui/${isLocked ? "lock" : "unlock"}.png" style="width:13px;height:13px" alt="" /> ${isLocked ? "Travado" : "Travar"}`;
        lockBtn.addEventListener("click", () => {
          lockedStats[key] = !lockedStats[key];
          render();
        });

        row.append(statLeft, lockBtn);
        basePanel.append(row);
      }

      // Nature Row
      const natRow = document.createElement("div");
      natRow.style.display = "flex";
      natRow.style.alignItems = "center";
      natRow.style.justifyContent = "space-between";
      natRow.style.gap = "6px";
      natRow.style.fontSize = "12px";
      natRow.style.paddingTop = "3px";
      natRow.style.borderTop = "1px solid rgba(255,255,255,0.08)";
      natRow.innerHTML = `<span style="color:#f5c221">Nature: ${baseMon.nature}</span>`;
      if (canRollNature()) {
        const natLockBtn = document.createElement("button");
        natLockBtn.type = "button";
        natLockBtn.className = `btn ${lockedNature ? "btn-accent" : "btn-card"}`;
        natLockBtn.style.padding = "3px 8px";
        natLockBtn.style.fontSize = "11px";
        natLockBtn.innerHTML = `<img src="./assets/ui/${lockedNature ? "lock" : "unlock"}.png" style="width:13px;height:13px" alt="" /> ${lockedNature ? "Travado" : "Travar"}`;
        natLockBtn.addEventListener("click", () => {
          lockedNature = !lockedNature;
          render();
        });
        natRow.append(natLockBtn);
      }
      basePanel.append(natRow);

      // Ability Row
      const baseAb = baseMon.getAbility(gameDb);
      const abRow = document.createElement("div");
      abRow.style.display = "flex";
      abRow.style.alignItems = "center";
      abRow.style.justifyContent = "space-between";
      abRow.style.gap = "6px";
      abRow.style.fontSize = "12px";
      abRow.innerHTML = `<span style="color:#7dd3fc">Ability: ${baseAb || "—"}</span>`;
      if (canRollAbility()) {
        const abLockBtn = document.createElement("button");
        abLockBtn.type = "button";
        abLockBtn.className = `btn ${lockedAbility ? "btn-accent" : "btn-card"}`;
        abLockBtn.style.padding = "3px 8px";
        abLockBtn.style.fontSize = "11px";
        abLockBtn.innerHTML = `<img src="./assets/ui/${lockedAbility ? "lock" : "unlock"}.png" style="width:13px;height:13px" alt="" /> ${lockedAbility ? "Travado" : "Travar"}`;
        abLockBtn.addEventListener("click", () => {
          lockedAbility = !lockedAbility;
          render();
        });
        abRow.append(abLockBtn);
      }
      basePanel.append(abRow);
    }

    // Sacrifice Panel
    sacPanel.innerHTML = "";
    const sacHeader = document.createElement("div");
    sacHeader.style.display = "flex";
    sacHeader.style.alignItems = "center";
    sacHeader.style.justifyContent = "space-between";
    sacHeader.innerHTML = `<span style="font-size:12px;color:#ff7b7b;font-weight:800">Pokémon Sacrifício</span>`;
    if (sacMon) {
      const clearSacBtn = document.createElement("button");
      clearSacBtn.type = "button";
      clearSacBtn.className = "btn btn-card";
      clearSacBtn.style.padding = "1px 6px";
      clearSacBtn.style.fontSize = "11px";
      clearSacBtn.textContent = "✕";
      clearSacBtn.title = "Remover Sacrifício";
      clearSacBtn.addEventListener("click", () => {
        sacMon = null;
        lastFusionChanges = {};
        autoLockBetterStats();
        render();
        onStateChanged();
      });
      sacHeader.append(clearSacBtn);
    }
    sacPanel.append(sacHeader);
    styleCardByIv(sacPanel, sacMon);

    if (!sacMon) {
      const empty = document.createElement("div");
      empty.style.padding = "26px 8px";
      empty.style.textAlign = "center";
      empty.style.fontSize = "12px";
      empty.style.color = "#9aa7c2";
      empty.textContent = baseMon
        ? "Clique ou arraste outro membro da mesma família no Banco"
        : "Escolha o Principal primeiro";
      sacPanel.append(empty);
    } else {
      const sp = sacMon.getSpecies(gameDb);
      const pct = sacMon.getIvPerfectionPercentage();
      const head = document.createElement("div");
      head.style.display = "flex";
      head.style.alignItems = "center";
      head.style.gap = "8px";
      head.append(createPmdPortrait(sacMon.dexId, sacMon.isShiny, 42));
      const meta = document.createElement("div");
      meta.innerHTML = `
        <div style="font-size:13.5px">${sacMon.isShiny ? "★ " : ""}${sp.name} (Lv.${sacMon.currentLevel})</div>
        <div style="font-size:11px;color:${getIvColorHex(pct)}">Perfeição IV: ${pct.toFixed(1)}%</div>
      `;
      head.append(meta);
      sacPanel.append(head);

      for (const { key, label } of STAT_ROWS) {
        const sVal = sacMon.ivs[key];
        const bVal = baseMon ? baseMon.ivs[key] : sVal;
        const color = baseMon
          ? sVal > bVal
            ? "#2ebf6b"
            : bVal > sVal
              ? "#e04242"
              : "#fff"
          : "#fff";

        const row = document.createElement("div");
        row.style.display = "flex";
        row.style.alignItems = "center";
        row.style.justifyContent = "space-between";
        row.style.gap = "6px";
        row.style.fontSize = "12px";

        const rightPreview = lockedStats[key]
          ? `<span style="color:#7d8aa6">Travado</span>`
          : `<span style="color:#f5c221">${bVal} → [${Math.min(bVal, sVal)} a ${Math.max(bVal, sVal)}]</span>`;

        row.innerHTML = `<span style="color:${color}">${label}: ${sVal}</span>${rightPreview}`;
        sacPanel.append(row);
      }

      // Nature Row (Sacrifice)
      const natSame = baseMon ? baseMon.nature === sacMon.nature : true;
      const sacNatRow = document.createElement("div");
      sacNatRow.style.display = "flex";
      sacNatRow.style.alignItems = "center";
      sacNatRow.style.justifyContent = "space-between";
      sacNatRow.style.gap = "6px";
      sacNatRow.style.fontSize = "12px";
      sacNatRow.style.paddingTop = "3px";
      sacNatRow.style.borderTop = "1px solid rgba(255,255,255,0.08)";
      const natRight = !baseMon || natSame
        ? `<span style="color:#7d8aa6">Igual</span>`
        : lockedNature
          ? `<span style="color:#7d8aa6">Travado</span>`
          : `<span style="color:#f5c221">50/50</span>`;
      sacNatRow.innerHTML = `<span style="color:#f5c221">Nature: ${sacMon.nature}</span>${natRight}`;
      sacPanel.append(sacNatRow);

      // Ability Row (Sacrifice)
      const sacAb = sacMon.getAbility(gameDb);
      const candAb = resolveCandidateSacAbility(baseMon, sacMon);
      const sacAbsLen = (gameDb.getPokemon(sacMon.dexId)?.abilities ?? []).length;
      const baseAbsLen = baseMon ? (gameDb.getPokemon(baseMon.dexId)?.abilities ?? []).length : 1;
      const sacAbRow = document.createElement("div");
      sacAbRow.style.display = "flex";
      sacAbRow.style.alignItems = "center";
      sacAbRow.style.justifyContent = "space-between";
      sacAbRow.style.gap = "6px";
      sacAbRow.style.fontSize = "12px";
      let abRight = `<span style="color:#7d8aa6">Igual</span>`;
      if (baseMon && (baseAbsLen <= 1 || sacAbsLen <= 1)) {
        abRight = `<span style="color:#7d8aa6">Protegida (1 hab.)</span>`;
      } else if (baseMon && candAb && candAb !== baseMon.getAbility(gameDb)) {
        abRight = lockedAbility
          ? `<span style="color:#7d8aa6">Travado</span>`
          : `<span style="color:#7dd3fc">50/50 → ${candAb}</span>`;
      }
      sacAbRow.innerHTML = `<span style="color:#7dd3fc">Ability: ${sacAb || "—"}</span>${abRight}`;
      sacPanel.append(sacAbRow);
    }
  };

  swapBtn.addEventListener("click", () => {
    if (!baseMon || !sacMon) return;
    const tmp = baseMon;
    baseMon = sacMon;
    sacMon = tmp;
    lastFusionChanges = {};
    autoLockBetterStats();
    render();
    onStateChanged();
  });

  fuseBtn.addEventListener("click", () => {
    if (!baseMon || !sacMon) return;
    const locks = getLockCount();
    const cost = getLockCost();
    if (locks > MAX_LOCKS || playerData.money < cost) return;

    if (cost > 0 && !playerData.spendMoney(cost)) return;

    lastFusionChanges = {};
    for (const { key } of STAT_ROWS) {
      if (!lockedStats[key]) {
        const bVal = baseMon.ivs[key];
        const sVal = sacMon.ivs[key];
        const lo = Math.min(bVal, sVal);
        const hi = Math.max(bVal, sVal);
        const newVal = lo + Math.floor(Math.random() * (hi - lo + 1));
        baseMon.ivs[key] = newVal;
        lastFusionChanges[key] = newVal - bVal;
      }
    }

    if (canRollNature() && !lockedNature && Math.random() < 0.5) {
      baseMon.nature = sacMon.nature;
    }

    const candAbility = resolveCandidateSacAbility(baseMon, sacMon);
    if (canRollAbility() && !lockedAbility && candAbility && Math.random() < 0.5) {
      baseMon.ability = candAbility;
    }

    if (sacMon.isShiny) baseMon.isShiny = true;
    playerData.removePokemonFromRoster(sacMon.uniqueId);
    sacMon = null;
    playerData.registerCaptured(
      baseMon.dexId,
      baseMon.isShiny,
      baseMon.getIvPerfectionPercentage()
    );
    playerData.notify();
    autoLockBetterStats();
    render();
    onStateChanged();
  });

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    overlay.remove();
    onClosed();
  };
  closeBtn.addEventListener("click", close);

  const hitPanel = (clientX: number, clientY: number): "base" | "sac" | null => {
    const bRect = basePanel.getBoundingClientRect();
    if (
      clientX >= bRect.left &&
      clientX <= bRect.right &&
      clientY >= bRect.top &&
      clientY <= bRect.bottom
    ) {
      return "base";
    }
    const sRect = sacPanel.getBoundingClientRect();
    if (
      clientX >= sRect.left &&
      clientX <= sRect.right &&
      clientY >= sRect.top &&
      clientY <= sRect.bottom
    ) {
      return "sac";
    }
    return null;
  };

  const clearDropHighlight = () => {
    basePanel.style.boxShadow = "";
    sacPanel.style.boxShadow = "";
  };

  container.append(overlay);
  render();

  return {
    element: overlay,
    getBaseMon: () => baseMon,
    getSacMon: () => sacMon,
    handleRosterClick: (mon) => {
      if (isInstanceInArena(mon.uniqueId)) return;
      lastFusionChanges = {};
      if (baseMon?.uniqueId === mon.uniqueId) {
        baseMon = null;
        sacMon = null;
      } else if (sacMon?.uniqueId === mon.uniqueId) {
        sacMon = null;
      } else if (!baseMon) {
        baseMon = mon;
      } else if (gameDb.areInSameEvolutionFamily(mon.dexId, baseMon.dexId)) {
        sacMon = mon;
      } else {
        return;
      }
      autoLockBetterStats();
      render();
      onStateChanged();
    },
    highlightDropTarget: (clientX, clientY) => {
      clearDropHighlight();
      const target = hitPanel(clientX, clientY);
      if (target === "base") {
        basePanel.style.boxShadow = "0 0 14px rgba(245, 194, 33, 0.55)";
      } else if (target === "sac") {
        sacPanel.style.boxShadow = "0 0 14px rgba(245, 194, 33, 0.55)";
      }
    },
    clearDropHighlight,
    handleRosterDrop: (mon, clientX, clientY) => {
      clearDropHighlight();
      if (isInstanceInArena(mon.uniqueId)) return false;
      const target = hitPanel(clientX, clientY);
      if (!target) return false;
      lastFusionChanges = {};
      if (target === "base") {
        if (sacMon?.uniqueId === mon.uniqueId) sacMon = null;
        baseMon = mon;
        if (sacMon && !gameDb.areInSameEvolutionFamily(sacMon.dexId, baseMon.dexId)) {
          sacMon = null;
        }
      } else {
        if (!baseMon || baseMon.uniqueId === mon.uniqueId) return false;
        if (!gameDb.areInSameEvolutionFamily(mon.dexId, baseMon.dexId)) return false;
        sacMon = mon;
      }
      autoLockBetterStats();
      render();
      onStateChanged();
      return true;
    },
    refresh: render,
    close,
  };
}
