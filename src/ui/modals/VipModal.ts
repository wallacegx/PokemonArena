import { gameDb } from "../../core/GameDatabase";
import { playerData, type AutoRepeatTargetRule } from "../../core/PlayerData";
import { ITEMS_CATALOG } from "../../data/items";
import { findMapStage, isNoCaptureBattle } from "../../data/kantoMaps";
import { createPmdPortrait } from "../spriteThumb";
import { openModalOverlay } from "./modalUtils";

const AUTO_BALL_OPTIONS = [
  "SKIP",
  "PokeBall",
  "GreatBall",
  "UltraBall",
  "QuickBall",
  "TimerBall",
  "HeavyBall",
  "RepeatBall",
  "DuskBall",
  "SunBall",
];

export function openVipModal(onChanged: () => void): void {
  openModalOverlay("👑 Passe VIP (Teste)", (body, close) => {
    const active = playerData.isVipActive();
    const days = playerData.getVipDaysRemaining();

    const statusCard = document.createElement("div");
    statusCard.className = "sub-panel";
    statusCard.style.padding = "12px";
    statusCard.style.borderColor = active ? "#f5c221" : "var(--border)";
    statusCard.style.background = active
      ? "rgba(245, 194, 33, 0.10)"
      : "var(--bg-panel-dark)";
    statusCard.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
        <div style="font-size:15px;font-weight:800;color:${active ? "#f5c221" : "#e2e8f0"}">
          ${active ? "👑 VIP Ativo" : "Passe VIP Inativo"}
        </div>
        <div style="font-size:12px;font-weight:700;color:${active ? "#6ef5a4" : "#9aa7c2"}">
          ${active ? `${days} dia(s) restante(s)` : "Conta Free"}
        </div>
      </div>
      <div style="font-size:11.5px;color:#cbd5e1;margin-top:6px;line-height:1.45">
        Modo de teste local: clique abaixo para simular a ativação de 30 dias até a integração com servidor e pagamentos (Neon).
      </div>
    `;

    const perksCard = document.createElement("div");
    perksCard.className = "sub-panel";
    perksCard.style.padding = "12px";
    perksCard.style.display = "flex";
    perksCard.style.flexDirection = "column";
    perksCard.style.gap = "6px";
    perksCard.style.fontSize = "12px";
    perksCard.innerHTML = `
      <div style="font-weight:800;color:#7dd3fc;margin-bottom:2px">Benefícios inclusos no VIP</div>
      <div>⚡ <strong>Velocidade 5× na Arena</strong> (+25% mais rápido que o máximo Free 4×)</div>
      <div>🔁 <strong>Auto-Repeat de Fase</strong> com ordem de prioridade e escolha de Poké Ball por espécie</div>
      <div>🐣 <strong>Abrir Todos os Ovos</strong> em lote na Mochila, destacando Shinies e maiores IVs</div>
    `;

    const actions = document.createElement("div");
    actions.style.display = "flex";
    actions.style.gap = "8px";
    actions.style.flexWrap = "wrap";
    actions.style.justifyContent = "flex-end";

    // TODO: Replace test activation with server-validated purchase / Neon webhook
    const activateBtn = document.createElement("button");
    activateBtn.type = "button";
    activateBtn.className = "btn btn-primary";
    activateBtn.textContent = active ? "👑 +30 Dias VIP (Teste)" : "👑 Comprar VIP 30 Dias (Teste)";
    activateBtn.addEventListener("click", () => {
      playerData.activateVipDays(30);
      onChanged();
      close();
    });

    actions.append(activateBtn);

    if (active) {
      const resetBtn = document.createElement("button");
      resetBtn.type = "button";
      resetBtn.className = "btn btn-secondary";
      resetBtn.textContent = "Desativar VIP (Teste)";
      resetBtn.addEventListener("click", () => {
        playerData.clearVipForTest();
        onChanged();
        close();
      });
      actions.append(resetBtn);
    }

    body.append(statusCard, perksCard, actions);
  });
}

export function openAutoRepeatModal(onChanged: () => void): void {
  openModalOverlay("🔁 Auto-Repeat (VIP)", (body, close, overlayEl) => {
    overlayEl.querySelector(".modal-card")?.classList.add("modal-card-wide");

    const found = findMapStage(playerData.currentMapId, playerData.currentDifficulty);
    const noCapture = !found || isNoCaptureBattle(found.map);

    // Collect wild catchable species from current stage & difficulty
    const stageDexIds: number[] = [];
    if (found && !noCapture) {
      for (const e of found.diff.presetEnemies) {
        if (!stageDexIds.includes(e.dexId)) stageDexIds.push(e.dexId);
      }
      for (const e of found.diff.encounters) {
        if (!stageDexIds.includes(e.dexId)) stageDexIds.push(e.dexId);
      }
    }

    // Merge existing priority order with current stage species
    const existingRules = new Map(playerData.autoRepeat.rules.map((r) => [r.dexId, r.ballId]));
    const orderedRules: AutoRepeatTargetRule[] = [];
    for (const r of playerData.autoRepeat.rules) {
      if (stageDexIds.includes(r.dexId)) {
        orderedRules.push({ dexId: r.dexId, ballId: r.ballId });
      }
    }
    for (const dexId of stageDexIds) {
      if (!orderedRules.some((r) => r.dexId === dexId)) {
        orderedRules.push({
          dexId,
          ballId: existingRules.get(dexId) ?? "PokeBall",
        });
      }
    }

    let enabled = playerData.autoRepeat.enabled;
    let fallbackBallId = playerData.autoRepeat.fallbackBallId || "SKIP";

    const topPanel = document.createElement("div");
    topPanel.className = "sub-panel";
    topPanel.style.display = "flex";
    topPanel.style.justifyContent = "space-between";
    topPanel.style.alignItems = "center";
    topPanel.style.flexWrap = "wrap";
    topPanel.style.gap = "8px";

    const stageInfo = document.createElement("div");
    stageInfo.style.fontSize = "12px";
    stageInfo.innerHTML = found
      ? `<strong style="color:#f5c221">${found.map.name}</strong> • Dif. ${found.diff.label}<div style="font-size:11px;color:#9aa7c2">Repete automaticamente após vitória (pausa se perder).</div>`
      : `<span style="color:#9aa7c2">Selecione um mapa selvagem primeiro.</span>`;

    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    const syncToggleBtn = () => {
      toggleBtn.className = `btn ${enabled ? "btn-primary" : "btn-secondary"}`;
      toggleBtn.textContent = enabled ? "🔁 Auto-Repeat: LIGADO" : "⏸️ Auto-Repeat: DESLIGADO";
    };
    syncToggleBtn();
    toggleBtn.addEventListener("click", () => {
      enabled = !enabled;
      syncToggleBtn();
    });
    topPanel.append(stageInfo, toggleBtn);

    const listWrap = document.createElement("div");
    listWrap.className = "sub-panel";
    listWrap.style.display = "flex";
    listWrap.style.flexDirection = "column";
    listWrap.style.gap = "6px";
    listWrap.style.flex = "1";
    listWrap.style.minHeight = "120px";
    listWrap.style.overflowY = "auto";

    const buildBallSelect = (current: string, onChange: (val: string) => void) => {
      const sel = document.createElement("select");
      sel.className = "inv-filter-select";
      for (const id of AUTO_BALL_OPTIONS) {
        const opt = document.createElement("option");
        opt.value = id;
        if (id === "SKIP") {
          opt.textContent = "Não capturar";
        } else {
          const def = ITEMS_CATALOG[id];
          opt.textContent = `${def?.name ?? id} (${playerData.getItemQty(id)})`;
        }
        opt.selected = current === id;
        sel.append(opt);
      }
      sel.addEventListener("change", () => onChange(sel.value));
      return sel;
    };

    const renderList = () => {
      listWrap.innerHTML = "";
      if (noCapture) {
        const msg = document.createElement("div");
        msg.style.fontSize = "12px";
        msg.style.color = "#9aa7c2";
        msg.textContent =
          "Este mapa é de Ginásio/Treinador (sem captura). O Auto-Repeat ainda repete a fase para farmar XP e Gold!";
        listWrap.append(msg);
        return;
      }

      const hint = document.createElement("div");
      hint.style.fontSize = "11px";
      hint.style.color = "#7dd3fc";
      hint.style.fontWeight = "700";
      hint.textContent = "Ordem de prioridade de captura (1º de cima para baixo):";
      listWrap.append(hint);

      orderedRules.forEach((rule, idx) => {
        const sp = gameDb.getPokemon(rule.dexId);
        const row = document.createElement("div");
        row.className = "sub-panel";
        row.style.display = "flex";
        row.style.alignItems = "center";
        row.style.justifyContent = "space-between";
        row.style.gap = "8px";
        row.style.padding = "6px 8px";
        row.style.flexWrap = "wrap";

        const left = document.createElement("div");
        left.style.display = "flex";
        left.style.alignItems = "center";
        left.style.gap = "8px";
        left.innerHTML = `<span style="font-size:11px;font-weight:800;color:#f5c221;min-width:18px">#${idx + 1}</span>`;
        left.append(createPmdPortrait(rule.dexId, false, 28, { trimPadding: true, maxUpscale: 1.8 }));
        const nameEl = document.createElement("span");
        nameEl.style.fontSize = "12.5px";
        nameEl.style.fontWeight = "700";
        nameEl.textContent = sp?.name ?? `#${rule.dexId}`;
        left.append(nameEl);

        const right = document.createElement("div");
        right.style.display = "flex";
        right.style.alignItems = "center";
        right.style.gap = "4px";

        const upBtn = document.createElement("button");
        upBtn.type = "button";
        upBtn.className = "btn btn-card";
        upBtn.style.padding = "3px 7px";
        upBtn.style.fontSize = "10px";
        upBtn.textContent = "▲";
        upBtn.disabled = idx === 0;
        upBtn.addEventListener("click", () => {
          [orderedRules[idx - 1], orderedRules[idx]] = [orderedRules[idx], orderedRules[idx - 1]];
          renderList();
        });

        const downBtn = document.createElement("button");
        downBtn.type = "button";
        downBtn.className = "btn btn-card";
        downBtn.style.padding = "3px 7px";
        downBtn.style.fontSize = "10px";
        downBtn.textContent = "▼";
        downBtn.disabled = idx === orderedRules.length - 1;
        downBtn.addEventListener("click", () => {
          [orderedRules[idx], orderedRules[idx + 1]] = [orderedRules[idx + 1], orderedRules[idx]];
          renderList();
        });

        const ballSel = buildBallSelect(rule.ballId, (v) => {
          rule.ballId = v;
        });

        right.append(upBtn, downBtn, ballSel);
        row.append(left, right);
        listWrap.append(row);
      });

      const fbRow = document.createElement("div");
      fbRow.style.display = "flex";
      fbRow.style.justifyContent = "space-between";
      fbRow.style.alignItems = "center";
      fbRow.style.gap = "8px";
      fbRow.style.marginTop = "4px";
      fbRow.style.flexWrap = "wrap";
      fbRow.innerHTML = `<span style="font-size:11.5px;color:#cbd5e1">Se acabar a bola ou vier outro Pokémon:</span>`;
      fbRow.append(
        buildBallSelect(fallbackBallId, (v) => {
          fallbackBallId = v;
        })
      );
      listWrap.append(fbRow);
    };

    renderList();

    const footer = document.createElement("div");
    footer.style.display = "flex";
    footer.style.justifyContent = "flex-end";
    footer.style.gap = "8px";

    const saveBtn = document.createElement("button");
    saveBtn.type = "button";
    saveBtn.className = "btn btn-primary";
    saveBtn.textContent = "Salvar Configuração";
    saveBtn.addEventListener("click", () => {
      // Preserve rules from other maps while updating current stage rules at front
      const otherRules = playerData.autoRepeat.rules.filter((r) => !stageDexIds.includes(r.dexId));
      playerData.autoRepeat = {
        enabled,
        rules: [...orderedRules, ...otherRules],
        fallbackBallId,
      };
      playerData.notify();
      onChanged();
      close();
    });

    footer.append(saveBtn);
    body.append(topPanel, listWrap, footer);
  });
}
