import {
  isTowerBossFloor,
  TOWER_LEVEL_STEP,
  TOWER_MAX_FLOORS,
  type TowerRunSummary,
} from "../../core/BattleTowerManager";
import { playerData } from "../../core/PlayerData";
import { openHeldItemsModal, renderHeldItemBadge } from "./HeldItemsModal";
import { openModalOverlay } from "./modalUtils";

export function openBattleTowerFloorSelector(onSelectFloor: (floor: number) => void): void {
  openModalOverlay("🏰 Battle Tower — Selecionar Andar", (body, close, overlay) => {
    const card = overlay.querySelector(".modal-card");
    card?.classList.add("modal-card-wide");

    const maxUnlocked = Math.max(1, Math.min(TOWER_MAX_FLOORS, playerData.battleTowerMaxFloor));

    const info = document.createElement("div");
    info.className = "sub-panel";
    info.style.padding = "10px";
    info.style.fontSize = "12px";
    info.style.color = "#dbe4f3";
    info.style.lineHeight = "1.5";
    info.innerHTML = `
      <div><strong style="color:#f5c221">Andares Desbloqueados:</strong> 1 até <strong>${maxUnlocked}</strong> / ${TOWER_MAX_FLOORS}</div>
      <div style="color:#9aa7c2;margin-top:4px">
        • HP dos aliados continua entre ondas • Sem captura, XP ou Gold (recompensa exclusiva de Held Items)<br/>
        • Boss a cada 5 andares • Andar <code>F</code> gera inimigos nível <code>F×10 + (0..9)</code>
      </div>
    `;

    const quickRow = document.createElement("div");
    quickRow.style.display = "flex";
    quickRow.style.justifyContent = "space-between";
    quickRow.style.alignItems = "center";
    quickRow.style.gap = "8px";
    quickRow.style.flexWrap = "wrap";

    const highestBtn = document.createElement("button");
    highestBtn.className = "btn btn-accent";
    highestBtn.textContent = `🚀 Entrar no Andar ${maxUnlocked} (Nv. ${maxUnlocked * TOWER_LEVEL_STEP}~${maxUnlocked * TOWER_LEVEL_STEP + 9})`;
    highestBtn.addEventListener("click", () => {
      close();
      onSelectFloor(maxUnlocked);
    });

    const itemsBtn = document.createElement("button");
    itemsBtn.className = "btn btn-secondary";
    itemsBtn.textContent = "💎 Ver / Fundir Held Items";
    itemsBtn.addEventListener("click", () => openHeldItemsModal());

    quickRow.append(highestBtn, itemsBtn);

    const grid = document.createElement("div");
    grid.style.display = "grid";
    grid.style.gridTemplateColumns = "repeat(auto-fill, minmax(96px, 1fr))";
    grid.style.gap = "6px";
    grid.style.flex = "1";
    grid.style.minHeight = "150px";
    grid.style.overflowY = "auto";
    grid.style.paddingRight = "4px";

    for (let floor = 1; floor <= TOWER_MAX_FLOORS; floor++) {
      const unlocked = floor <= maxUnlocked;
      const boss = isTowerBossFloor(floor);
      const btn = document.createElement("button");
      btn.className = `btn ${unlocked ? (boss ? "btn-accent" : "btn-secondary") : "btn-secondary"}`;
      btn.disabled = !unlocked;
      btn.style.flexDirection = "column";
      btn.style.padding = "7px 6px";
      btn.style.gap = "2px";
      btn.style.opacity = unlocked ? "1" : "0.35";
      if (boss && unlocked) {
        btn.style.borderColor = "#f5c221";
      }
      btn.innerHTML = `
        <span style="font-size:12px;font-weight:800">${boss ? "👑 " : ""}Andar ${floor}</span>
        <span style="font-size:10px;color:#cbd5e1">Nv. ${floor * TOWER_LEVEL_STEP}–${floor * TOWER_LEVEL_STEP + 9}</span>
      `;
      if (unlocked) {
        btn.addEventListener("click", () => {
          close();
          onSelectFloor(floor);
        });
      }
      grid.append(btn);
    }

    body.append(info, quickRow, grid);
  });
}

export function openBattleTowerResultModal(
  summary: TowerRunSummary,
  onExitTower: () => void,
  onHeldItemsChanged?: () => void
): void {
  const title = summary.completedFloor100
    ? "🏆 Battle Tower — Andar 100 Concluído!"
    : "🏰 Battle Tower — Fim da Run";

  openModalOverlay(title, (body, close, overlay) => {
    const card = overlay.querySelector(".modal-card");
    card?.classList.add("modal-card-wide");

    const statsPanel = document.createElement("div");
    statsPanel.className = "sub-panel";
    statsPanel.style.padding = "10px 12px";
    statsPanel.style.display = "grid";
    statsPanel.style.gridTemplateColumns = "repeat(auto-fit, minmax(150px, 1fr))";
    statsPanel.style.gap = "8px";
    statsPanel.innerHTML = `
      <div><div style="font-size:11px;color:#9aa7c2">Andar Inicial</div><div style="font-size:15px;font-weight:800">${summary.startFloor}</div></div>
      <div><div style="font-size:11px;color:#9aa7c2">Maior Andar Vencido</div><div style="font-size:15px;font-weight:800;color:#f5c221">${summary.highestFloorCleared || "Nenhum"}</div></div>
      <div><div style="font-size:11px;color:#9aa7c2">Ondas Concluídas</div><div style="font-size:15px;font-weight:800;color:#4ade80">${summary.floorsCleared}</div></div>
      <div><div style="font-size:11px;color:#9aa7c2">Maior Andar Desbloqueado</div><div style="font-size:15px;font-weight:800;color:#38bdf8">${summary.newlyUnlockedFloor}</div></div>
    `;

    const dropsHeader = document.createElement("div");
    dropsHeader.style.fontSize = "13px";
    dropsHeader.style.fontWeight = "800";
    dropsHeader.style.color = "#f5c221";
    dropsHeader.textContent = `🎁 Recompensas Held Items (${summary.droppedItems.length})`;

    const dropsGrid = document.createElement("div");
    dropsGrid.style.display = "grid";
    dropsGrid.style.gridTemplateColumns = "repeat(auto-fill, minmax(210px, 1fr))";
    dropsGrid.style.gap = "8px";
    dropsGrid.style.flex = "1";
    dropsGrid.style.minHeight = "140px";
    dropsGrid.style.overflowY = "auto";

    if (summary.droppedItems.length === 0) {
      const emptyMsg = document.createElement("div");
      emptyMsg.style.gridColumn = "1 / -1";
      emptyMsg.style.padding = "12px";
      emptyMsg.style.textAlign = "center";
      emptyMsg.style.color = "#9aa7c2";
      emptyMsg.textContent = "Vença pelo menos 1 andar para ganhar Held Items.";
      dropsGrid.append(emptyMsg);
    } else {
      for (const item of summary.droppedItems) {
        dropsGrid.append(renderHeldItemBadge(item, null));
      }
    }

    const actions = document.createElement("div");
    actions.style.display = "flex";
    actions.style.justifyContent = "flex-end";
    actions.style.gap = "8px";

    const fuseBtn = document.createElement("button");
    fuseBtn.className = "btn btn-accent";
    fuseBtn.textContent = "⚡ Abrir / Fundir Held Items";
    fuseBtn.addEventListener("click", () => {
      openHeldItemsModal(onHeldItemsChanged);
    });

    const continueBtn = document.createElement("button");
    continueBtn.className = "btn btn-primary";
    continueBtn.textContent = "Voltar ao Mapa";
    continueBtn.addEventListener("click", () => {
      close();
      onExitTower();
    });

    actions.append(fuseBtn, continueBtn);
    body.append(statsPanel, dropsHeader, dropsGrid, actions);
  });
}
