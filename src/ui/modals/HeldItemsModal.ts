import { gameDb } from "../../core/GameDatabase";
import {
  autoFuseAllHeldItems,
  canFuseHeldItems,
  FORGE_NEW_HELD_ITEM_DUST_COST,
  forgeHeldItemWithDust,
  fuseHeldItems,
  getHeldItemRecycleDust,
  getHeldItemUpgradeDustCost,
  recycleHeldItems,
  upgradeHeldItemWithDust,
} from "../../core/HeldItemSystem";
import { playerData } from "../../core/PlayerData";
import type { PokemonInstance } from "../../core/PokemonInstance";
import {
  formatHeldItemSummary,
  getHeldItemRarity,
  getHeldItemTemplate,
  HELD_ITEM_TEMPLATE_LIST,
  MAX_HELD_ITEM_LEVEL,
  type HeldItemCategory,
  type HeldItemInstance,
} from "../../data/heldItems";
import { openConfirmModal, openModalOverlay } from "./modalUtils";

const CATEGORY_FILTERS: Array<{ id: "all" | HeldItemCategory; label: string }> = [
  { id: "all", label: "Todos" },
  { id: "stat", label: "Stats" },
  { id: "tradeoff", label: "Trade-off" },
  { id: "type_boost", label: "Damage Buff" },
  { id: "type_reduction", label: "Resist Buff" },
  { id: "sustain", label: "Sustentação" },
  { id: "scaling", label: "Scaling 90s" },
  { id: "allin", label: "All-In 30s" },
  { id: "reactive", label: "Reativos" },
];

export function renderHeldItemBadge(
  item: HeldItemInstance,
  holderName?: string | null
): HTMLElement {
  const tpl = getHeldItemTemplate(item.templateId);
  const rarity = getHeldItemRarity(item.level);

  const card = document.createElement("div");
  card.className = "sub-panel";
  card.style.padding = "8px";
  card.style.display = "flex";
  card.style.flexDirection = "column";
  card.style.gap = "4px";
  card.style.borderColor = rarity.color;
  card.style.background = "rgba(18, 24, 38, 0.9)";

  const row = document.createElement("div");
  row.style.display = "flex";
  row.style.alignItems = "center";
  row.style.gap = "8px";

  if (tpl?.icon) {
    const iconEl = document.createElement("img");
    iconEl.src = tpl.icon;
    iconEl.alt = "";
    iconEl.style.width = "32px";
    iconEl.style.height = "32px";
    iconEl.style.imageRendering = "pixelated";
    iconEl.style.flexShrink = "0";
    row.append(iconEl);
  }

  const textCol = document.createElement("div");
  textCol.style.flex = "1";
  textCol.style.minWidth = "0";
  textCol.style.display = "flex";
  textCol.style.flexDirection = "column";
  textCol.style.gap = "3px";

  const top = document.createElement("div");
  top.style.display = "flex";
  top.style.justifyContent = "space-between";
  top.style.alignItems = "center";
  top.style.gap = "6px";

  const title = document.createElement("span");
  title.style.fontSize = "12px";
  title.style.fontWeight = "800";
  title.style.color = rarity.color;
  title.textContent = `${tpl ? tpl.name : item.templateId} +${item.level}`;

  const rarPill = document.createElement("span");
  rarPill.style.fontSize = "9.5px";
  rarPill.style.fontWeight = "700";
  rarPill.style.padding = "1px 6px";
  rarPill.style.borderRadius = "999px";
  rarPill.style.background = `${rarity.color}22`;
  rarPill.style.color = rarity.color;
  rarPill.textContent = rarity.label;
  top.append(title, rarPill);

  const desc = document.createElement("div");
  desc.style.fontSize = "11px";
  desc.style.color = "#dbe4f3";
  desc.textContent = tpl ? formatHeldItemSummary(tpl, item.level) : "";

  textCol.append(top, desc);
  row.append(textCol);
  card.append(row);

  if (holderName) {
    const holder = document.createElement("div");
    holder.style.fontSize = "10px";
    holder.style.fontWeight = "700";
    holder.style.color = "#f5c221";
    holder.textContent = `Equipado em: ${holderName}`;
    card.append(holder);
  }
  return card;
}

export function openHeldItemsModal(onChanged?: () => void): void {
  openModalOverlay("Held Items — Inventário & Fusão (+0 a +26)", (body, _close, overlay) => {
    const modalCard = overlay.querySelector(".modal-card");
    modalCard?.classList.add("modal-card-wide");

    let activeFilter: "all" | HeldItemCategory = "all";
    let slotA: string | null = null;
    let slotB: string | null = null;
    let feedbackText = "";

    const topControls = document.createElement("div");
    topControls.style.display = "flex";
    topControls.style.flexWrap = "wrap";
    topControls.style.justifyContent = "space-between";
    topControls.style.alignItems = "center";
    topControls.style.gap = "8px";

    const filterRow = document.createElement("div");
    filterRow.className = "tab-strip";
    filterRow.style.flexWrap = "wrap";

    const dustBar = document.createElement("div");
    dustBar.className = "sub-panel";
    dustBar.style.display = "flex";
    dustBar.style.flexWrap = "wrap";
    dustBar.style.alignItems = "center";
    dustBar.style.justifyContent = "space-between";
    dustBar.style.gap = "8px";
    dustBar.style.padding = "8px 10px";

    const dustLabel = document.createElement("div");
    dustLabel.style.fontSize = "13px";
    dustLabel.style.fontWeight = "800";
    dustLabel.style.color = "#c084fc";

    const dustActions = document.createElement("div");
    dustActions.style.display = "flex";
    dustActions.style.flexWrap = "wrap";
    dustActions.style.gap = "6px";

    const autoFuseBtn = document.createElement("button");
    autoFuseBtn.className = "btn btn-accent";
    autoFuseBtn.textContent = "⚡ Auto-Fundir Pares";

    const forgeNewBtn = document.createElement("button");
    forgeNewBtn.className = "btn btn-primary";
    forgeNewBtn.textContent = `🔨 Forjar +0 (${FORGE_NEW_HELD_ITEM_DUST_COST} ✨)`;

    const recycleTabBtn = document.createElement("button");
    recycleTabBtn.className = "btn btn-secondary";
    recycleTabBtn.textContent = "♻️ Reciclar Livres";

    dustActions.append(autoFuseBtn, forgeNewBtn, recycleTabBtn);
    dustBar.append(dustLabel, dustActions);

    const feedbackBanner = document.createElement("div");
    feedbackBanner.style.fontSize = "12px";
    feedbackBanner.style.color = "#4ade80";
    feedbackBanner.style.fontWeight = "700";
    feedbackBanner.style.display = "none";

    const fusionPanel = document.createElement("div");
    fusionPanel.className = "sub-panel";
    fusionPanel.style.display = "flex";
    fusionPanel.style.flexDirection = "column";
    fusionPanel.style.gap = "8px";
    fusionPanel.style.padding = "10px";

    const grid = document.createElement("div");
    grid.style.display = "grid";
    grid.style.gridTemplateColumns = "repeat(auto-fill, minmax(215px, 1fr))";
    grid.style.alignContent = "start";
    grid.style.gap = "8px";
    grid.style.padding = "4px";
    grid.style.flex = "1";
    grid.style.minHeight = "0";
    grid.style.overflowY = "auto";

    const render = () => {
      if (slotA && !playerData.getHeldItemByUid(slotA)) slotA = null;
      if (slotB && !playerData.getHeldItemByUid(slotB)) slotB = null;

      filterRow.innerHTML = "";
      for (const f of CATEGORY_FILTERS) {
        const b = document.createElement("button");
        b.className = `tab-pill ${activeFilter === f.id ? "active" : ""}`;
        b.textContent = f.label;
        b.addEventListener("click", () => {
          activeFilter = f.id;
          render();
        });
        filterRow.append(b);
      }

      if (feedbackText) {
        feedbackBanner.style.display = "block";
        feedbackBanner.textContent = feedbackText;
      } else {
        feedbackBanner.style.display = "none";
      }

      dustLabel.textContent = `✨ Poeira da Torre: ${playerData.towerDust.toLocaleString("pt-BR")}`;
      forgeNewBtn.disabled = playerData.towerDust < FORGE_NEW_HELD_ITEM_DUST_COST;

      const equippedSet = playerData.getEquippedHeldItemUids();
      const freeInFilter = playerData.heldItems.filter((it) => {
        if (equippedSet.has(it.uid)) return false;
        if (activeFilter === "all") return true;
        return getHeldItemTemplate(it.templateId)?.category === activeFilter;
      });
      const totalTabDust = freeInFilter.reduce(
        (acc, it) => acc + getHeldItemRecycleDust(it.level),
        0
      );
      recycleTabBtn.disabled = freeInFilter.length === 0;
      recycleTabBtn.textContent =
        freeInFilter.length > 0
          ? `♻️ Reciclar ${freeInFilter.length} (+${totalTabDust} ✨)`
          : "♻️ Reciclar Livres";

      const itemA = slotA ? playerData.getHeldItemByUid(slotA) : undefined;
      const itemB = slotB ? playerData.getHeldItemByUid(slotB) : undefined;
      const canFuse =
        Boolean(itemA && itemB) && canFuseHeldItems(itemA!, itemB!, equippedSet);
      const canDustUpgrade =
        Boolean(itemA && !itemB && itemA.level < MAX_HELD_ITEM_LEVEL && !equippedSet.has(itemA.uid));
      const dustUpgradeCost = itemA ? getHeldItemUpgradeDustCost(itemA.level) : 0;

      fusionPanel.innerHTML = "";
      const fTitle = document.createElement("div");
      fTitle.style.fontSize = "12.5px";
      fTitle.style.fontWeight = "800";
      fTitle.style.color = "#f5c221";
      fTitle.textContent =
        "Fusão de Held Items (+N + +N → +(N+1), máximo +26 • Sem custo de Gold)";

      const fRow = document.createElement("div");
      fRow.style.display = "grid";
      fRow.style.gridTemplateColumns = "1fr auto 1fr auto";
      fRow.style.alignItems = "center";
      fRow.style.gap = "8px";

      const renderSlotBox = (item: HeldItemInstance | undefined, label: string, onClear: () => void) => {
        const box = document.createElement("div");
        box.className = "sub-panel";
        box.style.padding = "8px";
        box.style.minHeight = "56px";
        box.style.cursor = item ? "pointer" : "default";
        if (!item) {
          box.innerHTML = `<div style="font-size:11px;color:#7f8ea8">${label}: clique num item livre abaixo</div>`;
          return box;
        }
        const tpl = getHeldItemTemplate(item.templateId);
        const rar = getHeldItemRarity(item.level);
        box.style.borderColor = rar.color;
        box.innerHTML = `
          <div style="display:flex;align-items:center;gap:8px">
            ${tpl?.icon ? `<img src="${tpl.icon}" alt="" style="width:28px;height:28px;image-rendering:pixelated;flex-shrink:0" />` : ""}
            <div style="min-width:0">
              <div style="font-size:11.5px;font-weight:800;color:${rar.color}">${tpl?.name ?? item.templateId} +${item.level}</div>
              <div style="font-size:10.5px;color:#cdd6e8">${tpl ? formatHeldItemSummary(tpl, item.level) : ""}</div>
              <div style="font-size:9.5px;color:#94a3b8;margin-top:2px">Clique para limpar</div>
            </div>
          </div>
        `;
        box.addEventListener("click", onClear);
        return box;
      };

      const plusSpan = document.createElement("div");
      plusSpan.style.fontWeight = "800";
      plusSpan.style.color = "#9aa7c2";
      plusSpan.textContent = "+";

      const fuseBtn = document.createElement("button");
      fuseBtn.className = "btn btn-primary";
      fuseBtn.textContent = canFuse && itemA ? `Fundir → +${itemA.level + 1}` : "Fundir";
      fuseBtn.disabled = !canFuse;
      fuseBtn.addEventListener("click", () => {
        if (!itemA || !itemB) return;
        const nextItem = fuseHeldItems(playerData, itemA.uid, itemB.uid);
        if (nextItem) {
          const tpl = getHeldItemTemplate(nextItem.templateId);
          feedbackText = `Evolução concluída: ${tpl?.name ?? nextItem.templateId} +${nextItem.level}!`;
          slotA = null;
          slotB = null;
          onChanged?.();
          render();
        }
      });

      const btnCol = document.createElement("div");
      btnCol.style.display = "flex";
      btnCol.style.flexDirection = "column";
      btnCol.style.gap = "5px";
      btnCol.append(fuseBtn);

      if (canDustUpgrade && itemA) {
        const dustUpBtn = document.createElement("button");
        dustUpBtn.className = "btn btn-accent";
        dustUpBtn.style.fontSize = "11px";
        dustUpBtn.style.padding = "5px 9px";
        dustUpBtn.disabled = playerData.towerDust < dustUpgradeCost;
        dustUpBtn.textContent = `✨ +1 (${dustUpgradeCost.toLocaleString("pt-BR")} ✨)`;
        dustUpBtn.title =
          playerData.towerDust >= dustUpgradeCost
            ? `Subir ${getHeldItemTemplate(itemA.templateId)?.name ?? itemA.templateId} para +${itemA.level + 1} usando Poeira`
            : `Poeira insuficiente (precisa ${dustUpgradeCost})`;
        dustUpBtn.addEventListener("click", () => {
          const next = upgradeHeldItemWithDust(playerData, itemA.uid);
          if (next) {
            const tpl = getHeldItemTemplate(next.templateId);
            feedbackText = `Forja concluída: ${tpl?.name ?? next.templateId} +${next.level}!`;
            slotA = next.level < MAX_HELD_ITEM_LEVEL ? next.uid : null;
            onChanged?.();
            render();
          }
        });
        btnCol.append(dustUpBtn);
      }

      fRow.append(
        renderSlotBox(itemA, "Item 1", () => {
          slotA = null;
          render();
        }),
        plusSpan,
        renderSlotBox(itemB, "Item 2", () => {
          slotB = null;
          render();
        }),
        btnCol
      );
      fusionPanel.append(fTitle, fRow);

      grid.innerHTML = "";
      const filtered = playerData.heldItems
        .filter((it) => {
          if (activeFilter === "all") return true;
          return getHeldItemTemplate(it.templateId)?.category === activeFilter;
        })
        .sort((a, b) => b.level - a.level || a.templateId.localeCompare(b.templateId));

      if (filtered.length === 0) {
        const empty = document.createElement("div");
        empty.style.gridColumn = "1 / -1";
        empty.style.padding = "18px";
        empty.style.textAlign = "center";
        empty.style.color = "#9aa7c2";
        empty.textContent =
          playerData.heldItems.length === 0
            ? "Você ainda não possui Held Items. Jogue a Battle Tower para conquistar recompensas!"
            : "Nenhum Held Item nessa categoria.";
        grid.append(empty);
      } else {
        for (const it of filtered) {
          const holder = playerData.getHolderOfHeldItem(it.uid);
          const holderName = holder ? holder.getSpecies(gameDb).name : null;
          const card = renderHeldItemBadge(it, holderName);
          const selected = it.uid === slotA || it.uid === slotB;
          if (selected) {
            card.style.boxShadow = "0 0 0 2px #f5c221";
          }
          if (!holder) {
            const recRow = document.createElement("div");
            recRow.style.display = "flex";
            recRow.style.justifyContent = "flex-end";
            recRow.style.marginTop = "2px";
            const dustVal = getHeldItemRecycleDust(it.level);
            const recBtn = document.createElement("button");
            recBtn.type = "button";
            recBtn.className = "btn btn-secondary";
            recBtn.style.fontSize = "10px";
            recBtn.style.padding = "2px 7px";
            recBtn.textContent = `♻️ +${dustVal} ✨`;
            recBtn.title = `Reciclar por ${dustVal} Poeira da Torre`;
            recBtn.addEventListener("click", (e) => {
              e.stopPropagation();
              const gained = recycleHeldItems(playerData, new Set([it.uid]));
              if (gained > 0) {
                if (slotA === it.uid) slotA = null;
                if (slotB === it.uid) slotB = null;
                feedbackText = `Reciclado por +${gained} ✨ Poeira da Torre.`;
                onChanged?.();
                render();
              }
            });
            recRow.append(recBtn);
            card.append(recRow);
          }

          const isFree = !holder && it.level < MAX_HELD_ITEM_LEVEL;
          card.style.cursor = isFree ? "pointer" : "default";
          if (isFree) {
            card.addEventListener("click", () => {
              if (slotA === it.uid) {
                slotA = null;
              } else if (slotB === it.uid) {
                slotB = null;
              } else if (!slotA) {
                slotA = it.uid;
              } else if (!slotB) {
                slotB = it.uid;
              } else {
                slotA = it.uid;
              }
              render();
            });
          }
          grid.append(card);
        }
      }
    };

    autoFuseBtn.addEventListener("click", () => {
      const res = autoFuseAllHeldItems(playerData);
      if (res.fusionsCount === 0) {
        feedbackText = "Nenhum par livre idêntico disponível para fundir.";
      } else {
        feedbackText = `${res.fusionsCount} fusão(ões) automática(s) realizada(s)!`;
        slotA = null;
        slotB = null;
        onChanged?.();
      }
      render();
    });

    forgeNewBtn.addEventListener("click", () => {
      openModalOverlay(`🔨 Forjar Held Item (+0 • ${FORGE_NEW_HELD_ITEM_DUST_COST} ✨)`, (fBody, fClose, fOverlay) => {
        fOverlay.querySelector(".modal-card")?.classList.add("modal-card-wide");
        let fCat: "all" | HeldItemCategory = "all";
        let search = "";

        const fTop = document.createElement("div");
        fTop.style.display = "flex";
        fTop.style.flexWrap = "wrap";
        fTop.style.gap = "8px";
        fTop.style.alignItems = "center";
        fTop.style.justifyContent = "space-between";

        const fTabs = document.createElement("div");
        fTabs.className = "tab-strip";
        fTabs.style.flexWrap = "wrap";

        const searchInput = document.createElement("input");
        searchInput.type = "text";
        searchInput.placeholder = "Buscar item...";
        searchInput.style.padding = "6px 10px";
        searchInput.style.borderRadius = "8px";
        searchInput.style.border = "1px solid var(--border)";
        searchInput.style.background = "var(--bg-card)";
        searchInput.style.color = "#fff";
        searchInput.style.fontSize = "12px";

        const fGrid = document.createElement("div");
        fGrid.style.display = "grid";
        fGrid.style.gridTemplateColumns = "repeat(auto-fill, minmax(215px, 1fr))";
        fGrid.style.alignContent = "start";
        fGrid.style.gap = "8px";
        fGrid.style.padding = "4px";
        fGrid.style.flex = "1";
        fGrid.style.minHeight = "0";
        fGrid.style.overflowY = "auto";

        const renderForge = () => {
          fTabs.innerHTML = "";
          for (const c of CATEGORY_FILTERS) {
            const b = document.createElement("button");
            b.className = `tab-pill ${fCat === c.id ? "active" : ""}`;
            b.textContent = c.label;
            b.addEventListener("click", () => {
              fCat = c.id;
              renderForge();
            });
            fTabs.append(b);
          }

          fGrid.innerHTML = "";
          const q = search.trim().toLowerCase();
          const list = HELD_ITEM_TEMPLATE_LIST.filter((t) => {
            if (fCat !== "all" && t.category !== fCat) return false;
            if (!q) return true;
            return (
              t.name.toLowerCase().includes(q) ||
              formatHeldItemSummary(t, 0).toLowerCase().includes(q)
            );
          });

          for (const tpl of list) {
            const c = renderHeldItemBadge({ uid: "preview", templateId: tpl.id, level: 0 }, null);
            c.style.cursor = playerData.towerDust >= FORGE_NEW_HELD_ITEM_DUST_COST ? "pointer" : "not-allowed";
            c.addEventListener("click", () => {
              const created = forgeHeldItemWithDust(playerData, tpl.id);
              if (created) {
                feedbackText = `Forjado: ${tpl.name} +0 (-${FORGE_NEW_HELD_ITEM_DUST_COST} ✨)!`;
                onChanged?.();
                fClose();
                render();
              }
            });
            fGrid.append(c);
          }
        };

        searchInput.addEventListener("input", () => {
          search = searchInput.value;
          renderForge();
        });

        fTop.append(fTabs, searchInput);
        fBody.append(fTop, fGrid);
        renderForge();
      });
    });

    recycleTabBtn.addEventListener("click", () => {
      const eq = playerData.getEquippedHeldItemUids();
      const targets = playerData.heldItems.filter((it) => {
        if (eq.has(it.uid)) return false;
        if (activeFilter === "all") return true;
        return getHeldItemTemplate(it.templateId)?.category === activeFilter;
      });
      if (targets.length === 0) return;
      const totalDust = targets.reduce((acc, it) => acc + getHeldItemRecycleDust(it.level), 0);
      openConfirmModal(
        "Reciclar Held Items",
        `Reciclar ${targets.length} Held Item(ns) livre(s) por +${totalDust.toLocaleString("pt-BR")} ✨ Poeira da Torre?`,
        `Reciclar (+${totalDust} ✨)`,
        () => {
          const gained = recycleHeldItems(
            playerData,
            new Set(targets.map((t) => t.uid))
          );
          if (gained > 0) {
            slotA = null;
            slotB = null;
            feedbackText = `Reciclados ${targets.length} item(ns) por +${gained.toLocaleString("pt-BR")} ✨!`;
            onChanged?.();
            render();
          }
        }
      );
    });

    topControls.append(filterRow);
    body.append(dustBar, topControls, feedbackBanner, fusionPanel, grid);
    render();
  });
}

export function openHeldItemPickerForPokemon(
  pokemon: PokemonInstance,
  slotIndex: number,
  onEquipped: () => void
): void {
  const speciesName = pokemon.getSpecies(gameDb).name;
  openModalOverlay(`Equipar Held Item — ${speciesName}`, (body, close) => {
    const currentUid = pokemon.heldItemIds[slotIndex] ?? null;

    if (currentUid) {
      const cur = playerData.getHeldItemByUid(currentUid);
      if (cur) {
        const curBox = document.createElement("div");
        curBox.style.display = "flex";
        curBox.style.justifyContent = "space-between";
        curBox.style.alignItems = "center";
        curBox.style.gap = "8px";

        const badge = renderHeldItemBadge(cur, null);
        badge.style.flex = "1";
        const removeBtn = document.createElement("button");
        removeBtn.className = "btn btn-danger";
        removeBtn.textContent = "Desequipar";
        removeBtn.addEventListener("click", () => {
          playerData.equipHeldItem(pokemon, slotIndex, null);
          onEquipped();
          close();
        });
        curBox.append(badge, removeBtn);
        body.append(curBox);
      }
    }

    const list = document.createElement("div");
    list.style.display = "grid";
    list.style.gridTemplateColumns = "repeat(auto-fill, minmax(210px, 1fr))";
    list.style.gap = "8px";
    list.style.maxHeight = "340px";
    list.style.overflowY = "auto";

    const available = [...playerData.heldItems].sort(
      (a, b) => b.level - a.level || a.templateId.localeCompare(b.templateId)
    );

    if (available.length === 0) {
      const empty = document.createElement("div");
      empty.style.padding = "16px";
      empty.style.color = "#9aa7c2";
      empty.textContent =
        "Nenhum Held Item na mochila. Conquiste itens na Battle Tower!";
      list.append(empty);
    } else {
      for (const it of available) {
        const holder = playerData.getHolderOfHeldItem(it.uid);
        const holderName =
          holder && holder.uniqueId !== pokemon.uniqueId
            ? holder.getSpecies(gameDb).name
            : null;
        const card = renderHeldItemBadge(it, holderName);
        card.style.cursor = "pointer";
        if (it.uid === currentUid) {
          card.style.boxShadow = "0 0 0 2px #f5c221";
        }
        card.addEventListener("click", () => {
          playerData.equipHeldItem(pokemon, slotIndex, it.uid);
          onEquipped();
          close();
        });
        list.append(card);
      }
    }

    body.append(list);
  });
}
