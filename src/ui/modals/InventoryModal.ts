import { EGG_RARITY_META, eggSystem } from "../../core/EggSystem";
import { gameDb } from "../../core/GameDatabase";
import { getIvColorHex } from "../../core/IvColors";
import { KANTO_BADGES, playerData } from "../../core/PlayerData";
import { getKantoMaps } from "../../data/kantoMaps";
import type { PokemonInstance } from "../../core/PokemonInstance";
import { ITEMS_CATALOG, type ItemDef } from "../../data/items";
import { createPmdPortrait, createTrimmedItemIcon } from "../spriteThumb";
import { openEvolutionModal } from "./EvolutionModal";
import { openModalOverlay } from "./modalUtils";
import { openStatusModal } from "./StatusModal";

const GEN_ROMAN = ["I", "II", "III", "IV", "V"];

type InvCategoryFilter = "all" | "EGG" | "BALL" | "MISC";

function renderItemIcon(def: ItemDef, sizePx: number): HTMLElement {
  if (def.icon) {
    return createTrimmedItemIcon(def.icon, def.name, sizePx, 2.4);
  }
  const badge = document.createElement("div");
  badge.style.width = `${sizePx}px`;
  badge.style.height = `${sizePx}px`;
  badge.style.borderRadius = "50%";
  badge.style.background = def.color;
  badge.style.display = "flex";
  badge.style.alignItems = "center";
  badge.style.justifyContent = "center";
  badge.style.fontSize = `${Math.max(11, Math.round(sizePx * 0.34))}px`;
  badge.style.fontWeight = "900";
  badge.style.color = "#fff";
  badge.style.textShadow = "0 1px 2px #000";
  badge.textContent = def.shortLabel;
  return badge;
}

export function openInventoryModal(
  onRosterChanged: () => void,
  initialTab: "items" | "badges" = "items"
): void {
  openModalOverlay("Mochila", (body, close, overlayEl) => {
    overlayEl.querySelector(".modal-card")?.classList.add("modal-card-wide");

    let activeTab: "items" | "badges" = initialTab;
    let badgeRegionGen = 1;
    let catFilter: InvCategoryFilter = "all";
    let genFilter: number | "all" = "all";
    let selectedItemId: string | null = null;
    let lastHatched: {
      pokemon: PokemonInstance;
      eggName: string;
      poolDexIds: number[];
      animate: boolean;
    } | null = null;
    let lastBatchHatched: {
      eggName: string;
      mons: PokemonInstance[];
    } | null = null;
    let rouletteTimer: number | null = null;
    const clearRouletteTimer = () => {
      if (rouletteTimer !== null) {
        window.clearTimeout(rouletteTimer);
        rouletteTimer = null;
      }
    };

    const tabStrip = document.createElement("div");
    tabStrip.className = "tab-strip post-battle-header-tabs";

    const itemsTabBtn = document.createElement("button");
    itemsTabBtn.className = "tab-pill";
    itemsTabBtn.textContent = "🎒 Itens";

    const badgesTabBtn = document.createElement("button");
    badgesTabBtn.className = "tab-pill";
    badgesTabBtn.textContent = "🏅 Insígnias";

    tabStrip.append(itemsTabBtn, badgesTabBtn);

    const modalHeader = overlayEl.querySelector(".modal-header") as HTMLElement | null;
    const headerCloseBtn = modalHeader?.querySelector(":scope > button") as HTMLElement | null;
    if (modalHeader && headerCloseBtn) {
      modalHeader.insertBefore(tabStrip, headerCloseBtn);
    }

    const content = document.createElement("div");
    content.style.display = "flex";
    content.style.flexDirection = "column";
    content.style.gap = "8px";
    content.style.flex = "1";
    content.style.minHeight = "0";

    const render = () => {
      itemsTabBtn.classList.toggle("active", activeTab === "items");
      badgesTabBtn.classList.toggle("active", activeTab === "badges");
      content.innerHTML = "";

      if (activeTab === "items") {
        // Compact single-line dropdown filters
        const filterBar = document.createElement("div");
        filterBar.className = "inv-filter-bar";

        const catSelect = document.createElement("select");
        catSelect.className = "inv-filter-select";
        const filters: Array<{ key: InvCategoryFilter; label: string }> = [
          { key: "all", label: "Filtro: Todos" },
          { key: "EGG", label: "🥚 Ovos" },
          { key: "BALL", label: "🔴 Pokébolas" },
          { key: "MISC", label: "💎 Evolutivos" },
        ];
        for (const f of filters) {
          const opt = document.createElement("option");
          opt.value = f.key;
          opt.textContent = f.label;
          opt.selected = catFilter === f.key;
          catSelect.append(opt);
        }
        catSelect.addEventListener("change", () => {
          catFilter = catSelect.value as InvCategoryFilter;
          render();
        });
        filterBar.append(catSelect);

        if (catFilter === "EGG") {
          const genSelect = document.createElement("select");
          genSelect.className = "inv-filter-select";
          const genOpts: Array<{ key: number | "all"; label: string }> = [
            { key: "all", label: "Todas Gens" },
            { key: 1, label: "Gen 1" },
            { key: 2, label: "Gen 2" },
            { key: 3, label: "Gen 3" },
            { key: 4, label: "Gen 4" },
            { key: 5, label: "Gen 5" },
          ];
          for (const gOpt of genOpts) {
            const opt = document.createElement("option");
            opt.value = String(gOpt.key);
            opt.textContent = gOpt.label;
            opt.selected = genFilter === gOpt.key;
            genSelect.append(opt);
          }
          genSelect.addEventListener("change", () => {
            genFilter = genSelect.value === "all" ? "all" : Number(genSelect.value);
            render();
          });
          filterBar.append(genSelect);
        }
        content.append(filterBar);

        const owned: Array<[string, number]> =
          catFilter === "MISC"
            ? Object.values(ITEMS_CATALOG)
                .filter((def) => def.category === "STONE")
                .map((def): [string, number] => [def.id, playerData.getItemQty(def.id)])
                .sort((a, b) => {
                  const hasA = a[1] > 0 ? 1 : 0;
                  const hasB = b[1] > 0 ? 1 : 0;
                  if (hasA !== hasB) return hasB - hasA;
                  return ITEMS_CATALOG[a[0]].name.localeCompare(ITEMS_CATALOG[b[0]].name);
                })
            : Object.entries(playerData.items)
                .filter(([id, qty]) => {
                  if (qty <= 0) return false;
                  const def = ITEMS_CATALOG[id];
                  if (!def) return false;
                  if (catFilter === "EGG") {
                    if (def.category !== "EGG") return false;
                    if (genFilter !== "all" && (def.gen ?? 1) !== genFilter) return false;
                    return true;
                  }
                  if (catFilter === "BALL") return def.category === "BALL";
                  return true;
                })
                .sort((a, b) => {
                  const da = ITEMS_CATALOG[a[0]];
                  const db = ITEMS_CATALOG[b[0]];
                  if (da.category === "EGG" && db.category !== "EGG") return -1;
                  if (db.category === "EGG" && da.category !== "EGG") return 1;
                  return (
                    (db.gen ?? 0) - (da.gen ?? 0) ||
                    (db.rarity ?? -1) - (da.rarity ?? -1) ||
                    da.name.localeCompare(db.name)
                  );
                });

        if (
          selectedItemId &&
          (!ITEMS_CATALOG[selectedItemId] ||
            (catFilter !== "MISC" && playerData.getItemQty(selectedItemId) <= 0))
        ) {
          selectedItemId = null;
        }
        if (!selectedItemId && owned.length > 0) {
          selectedItemId = owned[0][0];
        }

        if (owned.length === 0 && !lastHatched) {
          const empty = document.createElement("div");
          empty.className = "sub-panel";
          empty.style.color = "#9aa7c2";
          empty.textContent =
            catFilter === "EGG"
              ? "Nenhum ovo na mochila ainda. Derrote Pokémon selvagens para dropar Ovos dos grupos de cada espécie!"
              : "Sua mochila está vazia neste filtro. Visite a Loja ou derrote Pokémon na arena para dropar Ovos.";
          content.append(empty);
          return;
        }

        const layout = document.createElement("div");
        layout.className = "inventory-layout";

        // Left: Visual Item & Egg Grid
        const gridPanel = document.createElement("div");
        gridPanel.className = "sub-panel inv-slot-grid-wrap";

        const grid = document.createElement("div");
        grid.className = "inv-slot-grid";

        for (const [id, qty] of owned) {
          const def = ITEMS_CATALOG[id];
          if (!def) continue;
          const isSel = selectedItemId === id;
          const slot = document.createElement("button");
          slot.type = "button";
          slot.className = `inv-slot${isSel ? " is-selected" : ""}`;
          slot.style.borderColor = def.color;
          if (qty <= 0) slot.style.opacity = "0.45";
          slot.title = `${def.name} (x${qty})`;

          if (def.category === "EGG" && def.gen) {
            const gBadge = document.createElement("span");
            gBadge.className = `unit-gen-badge gen-${def.gen} inv-slot-gen-badge`;
            gBadge.textContent = GEN_ROMAN[def.gen - 1] ?? `G${def.gen}`;
            slot.append(gBadge);
          }

          if (def.category === "EGG" && qty >= 3 && eggSystem.getNextEggRarityId(id)) {
            const fuseTag = document.createElement("span");
            fuseTag.className = "inv-slot-fuse-tag";
            fuseTag.textContent = "3+";
            fuseTag.title = "Pronto para fundir 3 → 1!";
            slot.append(fuseTag);
          }

          slot.append(renderItemIcon(def, 40));

          const qtyBadge = document.createElement("span");
          qtyBadge.className = "inv-slot-qty";
          qtyBadge.textContent = `x${qty}`;
          slot.append(qtyBadge);

          slot.addEventListener("click", () => {
            selectedItemId = id;
            render();
          });
          grid.append(slot);
        }

        gridPanel.append(grid);

        // Right: Selected Item Details (scrollable body + pinned action footer)
        const details = document.createElement("div");
        details.className = "sub-panel inv-details-panel";

        const detailsScroll = document.createElement("div");
        detailsScroll.className = "inv-details-scroll";
        details.append(detailsScroll);

        clearRouletteTimer();
        if (lastBatchHatched) {
          const batch = lastBatchHatched;
          const sorted = [...batch.mons].sort((a, b) => {
            if (a.isShiny !== b.isShiny) return a.isShiny ? -1 : 1;
            return b.getIvPerfectionPercentage() - a.getIvPerfectionPercentage();
          });
          const shinyCount = sorted.filter((m) => m.isShiny).length;
          const bPanel = document.createElement("div");
          bPanel.className = "sub-panel";
          bPanel.style.borderColor = "#f5c221";
          bPanel.style.background = "rgba(245, 194, 33, 0.08)";
          bPanel.style.display = "flex";
          bPanel.style.flexDirection = "column";
          bPanel.style.gap = "6px";
          bPanel.style.padding = "8px";
          bPanel.innerHTML = `<div style="font-size:12px;font-weight:800;color:#f5c221">👑 ${sorted.length}× ${batch.eggName} chocados!${shinyCount > 0 ? ` • <span style="color:#6ef5a4">★ ${shinyCount} Shiny!</span>` : ""}</div>`;

          const bList = document.createElement("div");
          bList.style.display = "flex";
          bList.style.flexDirection = "column";
          bList.style.gap = "4px";
          bList.style.maxHeight = "180px";
          bList.style.overflowY = "auto";
          for (const m of sorted) {
            const sp = m.getSpecies(gameDb);
            const pct = m.getIvPerfectionPercentage();
            const r = document.createElement("div");
            r.style.display = "flex";
            r.style.alignItems = "center";
            r.style.gap = "8px";
            r.style.padding = "4px 6px";
            r.style.borderRadius = "6px";
            r.style.background = m.isShiny ? "rgba(245, 194, 33, 0.16)" : "rgba(255,255,255,0.04)";
            r.append(createPmdPortrait(m.dexId, m.isShiny, 30, { trimPadding: true, maxUpscale: 1.8 }));
            const inf = document.createElement("div");
            inf.style.flex = "1";
            inf.style.minWidth = "0";
            inf.innerHTML = `<div style="font-size:12px;font-weight:700;color:${m.isShiny ? "#f5c221" : "#fff"}">${m.isShiny ? "★ " : ""}${sp.name}</div><div style="font-size:10.5px;color:#cbd5e1">${m.nature} • IV <span style="color:${getIvColorHex(pct)}">${pct.toFixed(1)}%</span></div>`;
            const stBtn = document.createElement("button");
            stBtn.type = "button";
            stBtn.className = "btn btn-card";
            stBtn.style.padding = "3px 7px";
            stBtn.style.fontSize = "10.5px";
            stBtn.textContent = "📊 Status";
            stBtn.addEventListener("click", () => {
              close();
              openStatusModal(m, true, false, onRosterChanged, "ivs");
            });
            r.append(inf, stBtn);
            bList.append(r);
          }
          bPanel.append(bList);
          detailsScroll.append(bPanel);
        } else if (lastHatched) {
          const hatchedState = lastHatched;
          const { pokemon: hMon, eggName, poolDexIds, animate } = hatchedState;
          if (animate) {
            const rBox = document.createElement("div");
            rBox.className = "sub-panel inv-roulette-box";

            const rHead = document.createElement("div");
            rHead.className = "inv-roulette-head";
            rHead.innerHTML = `<span>🥚 Chocando ${eggName}...</span>`;

            const skipBtn = document.createElement("button");
            skipBtn.type = "button";
            skipBtn.className = "btn btn-secondary";
            skipBtn.style.padding = "2px 8px";
            skipBtn.style.fontSize = "11px";
            skipBtn.textContent = "⚡ Pular";
            rHead.append(skipBtn);

            const viewport = document.createElement("div");
            viewport.className = "inv-roulette-viewport";
            viewport.title = "Clique para pular animação";

            const pointer = document.createElement("div");
            pointer.className = "inv-roulette-pointer";

            const track = document.createElement("div");
            track.className = "inv-roulette-track";

            const TOTAL_SLOTS = 42;
            const WINNER_IDX = 35;
            const SLOT_STEP = 54; // 48px width + 6px gap
            const pool = poolDexIds.length > 0 ? poolDexIds : [hMon.dexId];

            for (let i = 0; i < TOTAL_SLOTS; i++) {
              const isWin = i === WINNER_IDX;
              const slotDex = isWin ? hMon.dexId : pool[Math.floor(Math.random() * pool.length)];
              const slot = document.createElement("div");
              slot.className = "inv-roulette-slot";
              slot.append(
                createPmdPortrait(slotDex, hMon.isShiny, 36, {
                  trimPadding: true,
                  maxUpscale: 2.0,
                })
              );
              track.append(slot);
            }

            viewport.append(pointer, track);
            rBox.append(rHead, viewport);
            detailsScroll.append(rBox);

            const finishRoulette = () => {
              clearRouletteTimer();
              if (lastHatched === hatchedState && hatchedState.animate) {
                hatchedState.animate = false;
                render();
              }
            };

            skipBtn.addEventListener("click", finishRoulette);
            viewport.addEventListener("click", finishRoulette);

            requestAnimationFrame(() => {
              if (!viewport.isConnected) return;
              const vpW = viewport.clientWidth || 260;
              const winnerCenter = WINNER_IDX * SLOT_STEP + 24;
              const jitter = Math.round((Math.random() - 0.5) * 14);
              const finalOffset = -(winnerCenter - vpW / 2 + jitter);
              track.style.transform = "translateX(0px)";
              void track.offsetWidth;
              track.style.transition = "transform 3.1s cubic-bezier(0.06, 0.92, 0.12, 1)";
              track.style.transform = `translateX(${finalOffset}px)`;
              rouletteTimer = window.setTimeout(finishRoulette, 3250);
            });
          } else {
            const sp = hMon.getSpecies(gameDb);
            const hPct = hMon.getIvPerfectionPercentage();

            const hatchBanner = document.createElement("div");
            hatchBanner.className = "sub-panel";
            hatchBanner.style.borderColor = "#2ebf6b";
            hatchBanner.style.background = "rgba(46, 191, 107, 0.14)";
            hatchBanner.style.display = "flex";
            hatchBanner.style.alignItems = "center";
            hatchBanner.style.gap = "10px";
            hatchBanner.style.padding = "8px";

            hatchBanner.append(createPmdPortrait(hMon.dexId, hMon.isShiny, 48, { trimPadding: true, maxUpscale: 2.2 }));
            const hInfo = document.createElement("div");
            hInfo.style.flex = "1";
            hInfo.style.minWidth = "0";
            hInfo.innerHTML = `
              <div style="font-size:11px;color:#6ef5a4;font-weight:800">🐣 Chocou de ${eggName}!</div>
              <div style="font-size:13.5px;color:#fff;font-weight:800">${hMon.isShiny ? "★ " : ""}${sp.name} Lv.${hMon.currentLevel}</div>
              <div style="font-size:11px;color:#cbd5e1">${hMon.nature} • IV <span style="color:${getIvColorHex(hPct)}">${hPct.toFixed(1)}%</span></div>
            `;

            const viewBtn = document.createElement("button");
            viewBtn.type = "button";
            viewBtn.className = "btn btn-card";
            viewBtn.style.padding = "4px 8px";
            viewBtn.style.fontSize = "11px";
            viewBtn.textContent = "📊 Status";
            viewBtn.addEventListener("click", () => {
              close();
              openStatusModal(hMon, true, false, onRosterChanged, "ivs");
            });

            hatchBanner.append(hInfo, viewBtn);
            detailsScroll.append(hatchBanner);
          }
        }

        const selDef = selectedItemId ? ITEMS_CATALOG[selectedItemId] : undefined;
        if (!selDef) {
          const noneMsg = document.createElement("div");
          noneMsg.style.color = "#9aa7c2";
          noneMsg.style.fontSize = "12px";
          noneMsg.textContent = "Selecione um item à esquerda para ver detalhes ou usar.";
          detailsScroll.append(noneMsg);
        } else {
          const selQty = playerData.getItemQty(selDef.id);
          const head = document.createElement("div");
          head.style.display = "flex";
          head.style.alignItems = "center";
          head.style.gap = "10px";
          head.append(renderItemIcon(selDef, 48));

          const titleWrap = document.createElement("div");
          titleWrap.style.flex = "1";
          titleWrap.style.minWidth = "0";

          const rarityMeta =
            selDef.rarity !== undefined
              ? EGG_RARITY_META[selDef.rarity] ?? EGG_RARITY_META[0]
              : null;

          titleWrap.innerHTML = `
            <div style="font-size:15px;font-weight:800;color:#f5c221">${selDef.name} <span style="color:#fff">x${selQty}</span></div>
            ${
              rarityMeta
                ? selDef.category === "EGG"
                  ? `<div style="font-size:11px;font-weight:800;color:${rarityMeta.color}">Raridade: ${rarityMeta.label} • IV mín. ${rarityMeta.minIv}</div>`
                  : `<div style="font-size:11px;font-weight:800;color:${rarityMeta.color}">Raridade: ${rarityMeta.label}</div>`
                : `<div style="font-size:11px;color:#9aa7c2">${selDef.category}</div>`
            }
          `;
          head.append(titleWrap);
          detailsScroll.append(head);

          const descEl = document.createElement("div");
          descEl.style.fontSize = "11.5px";
          descEl.style.color = "#cdd6e8";
          descEl.style.lineHeight = "1.4";
          descEl.style.whiteSpace = "pre-line";
          descEl.textContent = selDef.description;
          detailsScroll.append(descEl);

          const eggDef = selDef.category === "EGG" ? eggSystem.getEgg(selDef.id) : undefined;
          if (eggDef && rarityMeta) {
            const eggStatsRow = document.createElement("div");
            eggStatsRow.style.display = "flex";
            eggStatsRow.style.flexWrap = "wrap";
            eggStatsRow.style.gap = "6px";
            eggStatsRow.style.fontSize = "11px";

            const isMyst = eggDef.groupId === "Mystery";
            eggStatsRow.innerHTML = `
              <span style="padding:2px 7px;border-radius:6px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.22);color:#e2e8f0">Gen ${eggDef.gen} • Classe ${eggDef.tier}</span>
              <span style="padding:2px 7px;border-radius:6px;background:rgba(255,255,255,0.06);border:1px solid ${rarityMeta.color};color:${rarityMeta.color}">IV Mínimo: ${rarityMeta.minIv}/33</span>
              ${
                isMyst
                  ? `<span style="padding:2px 7px;border-radius:6px;background:rgba(245,194,33,0.14);border:1px solid #f5c221;color:#f5c221">Lendário: ${rarityMeta.mysteryLegendPct}%</span>`
                  : ""
              }
            `;
            detailsScroll.append(eggStatsRow);

            // Hatch pool mini portraits
            const poolTitle = document.createElement("div");
            poolTitle.style.fontSize = "11px";
            poolTitle.style.color = "#9aa7c2";
            poolTitle.textContent = `Espécies que podem nascer (${eggDef.hatchPoolDexIds.length}${isMyst ? " + Lendários" : ""}):`;
            detailsScroll.append(poolTitle);

            const poolWrap = document.createElement("div");
            poolWrap.className = "inv-hatch-pool";
            for (const dexId of eggDef.hatchPoolDexIds) {
              const sp = gameDb.getPokemon(dexId);
              const chip = document.createElement("div");
              chip.className = "inv-hatch-mon";
              chip.title = `#${String(dexId).padStart(3, "0")} ${sp?.name ?? dexId}`;
              chip.append(createPmdPortrait(dexId, false, 30, { trimPadding: true, maxUpscale: 1.9 }));
              poolWrap.append(chip);
            }
            detailsScroll.append(poolWrap);

            // Actions: Hatch + Fuse 5 -> 1
            const actionsRow = document.createElement("div");
            actionsRow.style.display = "flex";
            actionsRow.style.flexWrap = "wrap";
            actionsRow.style.gap = "8px";
            actionsRow.style.flexShrink = "0";

            const hatchBtn = document.createElement("button");
            hatchBtn.type = "button";
            hatchBtn.className = "btn btn-primary";
            hatchBtn.style.flex = "1";
            hatchBtn.textContent = "🥚 Chocar Ovo";
            hatchBtn.addEventListener("click", () => {
              const res = eggSystem.hatchEgg(eggDef.id);
              if (!res) return;
              lastBatchHatched = null;
              lastHatched = { pokemon: res.pokemon, eggName: eggDef.name, poolDexIds: [...eggDef.hatchPoolDexIds], animate: true };
              onRosterChanged();
              if (playerData.getItemQty(eggDef.id) <= 0) {
                selectedItemId = null;
              }
              render();
            });
            actionsRow.append(hatchBtn);

            const nextId = eggSystem.getNextEggRarityId(eggDef.id);
            const nextEgg = nextId ? eggSystem.getEgg(nextId) : undefined;
            if (nextEgg) {
              const nextMeta = EGG_RARITY_META[nextEgg.rarity] ?? EGG_RARITY_META[0];
              const fuseBtn = document.createElement("button");
              fuseBtn.type = "button";
              fuseBtn.className = "btn btn-accent";
              fuseBtn.style.flex = "1";
              fuseBtn.disabled = selQty < 3;
              fuseBtn.textContent =
                selQty >= 3
                  ? `🧬 Fundir 3 → 1 ${nextMeta.label}`
                  : `🧬 Fundir 3 → 1 (${selQty}/3)`;
              fuseBtn.addEventListener("click", () => {
                const created = eggSystem.fuseEggs(eggDef.id);
                if (!created) return;
                if (playerData.getItemQty(eggDef.id) <= 0) {
                  selectedItemId = created.id;
                }
                render();
              });
              actionsRow.append(fuseBtn);
            }

            if (selQty >= 2) {
              const vip = playerData.isVipActive();
              const batchBtn = document.createElement("button");
              batchBtn.type = "button";
              batchBtn.className = `btn ${vip ? "btn-primary" : "btn-secondary"}`;
              batchBtn.style.flex = "1";
              batchBtn.disabled = !vip;
              batchBtn.title = vip
                ? `Chocar todos os ${selQty} ovos de uma vez`
                : "Exclusivo VIP: choque todos os ovos em lote";
              batchBtn.textContent = vip ? `👑 Abrir Todos (${selQty})` : `👑 Abrir Todos (VIP)`;
              if (vip) {
                batchBtn.addEventListener("click", () => {
                  const mons: PokemonInstance[] = [];
                  while (playerData.getItemQty(eggDef.id) > 0) {
                    const res = eggSystem.hatchEgg(eggDef.id);
                    if (!res) break;
                    mons.push(res.pokemon);
                  }
                  if (mons.length === 0) return;
                  lastHatched = null;
                  lastBatchHatched = { eggName: eggDef.name, mons };
                  onRosterChanged();
                  selectedItemId = null;
                  render();
                });
              }
              actionsRow.append(batchBtn);
            }

            details.append(actionsRow);
          } else if (selDef.category === "STONE") {
            const evos = gameDb.getEvolutionsForItem(selDef.id);
            if (evos.length > 0) {
              const evLabel = document.createElement("div");
              evLabel.className = "inv-pool-label";
              evLabel.textContent = `Evoluções (${evos.length}):`;
              detailsScroll.append(evLabel);

              const evGrid = document.createElement("div");
              evGrid.className = "inv-hatch-pool";
              for (const ev of evos) {
                const seenTarget = playerData.pokedexSeen.has(ev.targetDexId);
                const seenFrom = playerData.pokedexSeen.has(ev.fromDexId);
                const fromName = gameDb.getPokemon(ev.fromDexId)?.name ?? `#${ev.fromDexId}`;
                const cell = document.createElement("div");
                cell.className = "inv-pool-mon";
                cell.title = seenTarget
                  ? `${seenFrom ? fromName : "???"} → ${ev.targetName}`
                  : "??? (Não avistado na Pokédex)";
                const port = createPmdPortrait(ev.targetDexId, false, 30, {
                  trimPadding: true,
                  maxUpscale: 1.8,
                });
                if (!seenTarget) {
                  port.style.filter = "brightness(0)";
                }
                cell.append(port);
                evGrid.append(cell);
              }
              detailsScroll.append(evGrid);
            }

            const dropLocs = gameDb.getDropLocationsForEvoItem(selDef.id);
            const dropLabel = document.createElement("div");
            dropLabel.className = "inv-pool-label";
            dropLabel.textContent = `Onde dropar (${dropLocs.length}):`;
            detailsScroll.append(dropLabel);

            if (dropLocs.length === 0) {
              const noDrop = document.createElement("div");
              noDrop.style.fontSize = "11px";
              noDrop.style.color = "#9aa7c2";
              noDrop.textContent = "Nenhum mapa selvagem de Kanto dropa este item ainda.";
              detailsScroll.append(noDrop);
            } else {
              const dropList = document.createElement("div");
              dropList.style.display = "flex";
              dropList.style.flexDirection = "column";
              dropList.style.gap = "5px";
              const allMaps = getKantoMaps();
              for (const loc of dropLocs) {
                const mapDef = allMaps.find((m) => m.id === loc.mapId);
                const unlocked = mapDef ? playerData.isStageDifficultyUnlocked(mapDef, loc.difficulty) : false;

                const row = document.createElement("div");
                row.className = "sub-panel";
                row.style.display = "flex";
                row.style.justifyContent = "space-between";
                row.style.alignItems = "center";
                row.style.gap = "8px";
                row.style.padding = "6px 8px";
                row.style.fontSize = "11.5px";

                const info = document.createElement("div");
                info.style.minWidth = "0";
                info.innerHTML = `
                  <div style="color:#fff;font-weight:700">${loc.mapName}</div>
                  <div style="font-size:10.5px;color:#9aa7c2">Dif. ${loc.diffLabel} • Lv.${loc.lvlMin}–${loc.lvlMax} • ${loc.speciesNames.join(", ")}</div>
                `;

                const goBtn = document.createElement("button");
                goBtn.type = "button";
                goBtn.className = `btn ${unlocked ? "btn-primary" : "btn-secondary"}`;
                goBtn.style.fontSize = "10.5px";
                goBtn.style.padding = "3px 8px";
                goBtn.style.flexShrink = "0";
                goBtn.disabled = !unlocked;
                goBtn.textContent = unlocked ? "Ir para ➔" : "🔒 Bloqueado";
                if (unlocked) {
                  goBtn.addEventListener("click", () => {
                    close();
                    window.dispatchEvent(
                      new CustomEvent("pokemon-arena:navigate-stage", {
                        detail: { mapId: loc.mapId, difficulty: loc.difficulty },
                      })
                    );
                  });
                }

                row.append(info, goBtn);
                dropList.append(row);
              }
              detailsScroll.append(dropList);
            }

            const useBtn = document.createElement("button");
            useBtn.type = "button";
            useBtn.className = "btn btn-accent";
            useBtn.style.flexShrink = "0";
            useBtn.disabled = selQty <= 0;
            useBtn.textContent = selQty > 0 ? `Usar ${selDef.name}` : `Sem estoque (${selDef.name})`;
            useBtn.addEventListener("click", () => {
              if (selQty <= 0) return;
              openStoneTargetPicker(selDef, render, onRosterChanged);
            });
            details.append(useBtn);
          }
        }

        layout.append(gridPanel, details);
        content.append(layout);
      } else {
        // Region Badges tab
        const regionStrip = document.createElement("div");
        regionStrip.className = "tab-strip";
        const regions = [
          { gen: 1, name: "Kanto" },
          { gen: 2, name: "Johto" },
          { gen: 3, name: "Hoenn" },
          { gen: 4, name: "Sinnoh" },
          { gen: 5, name: "Unova" },
        ];
        for (const r of regions) {
          const rb = document.createElement("button");
          rb.type = "button";
          rb.className = `tab-pill ${badgeRegionGen === r.gen ? "active" : ""}`;
          rb.textContent = r.name;
          rb.addEventListener("click", () => {
            badgeRegionGen = r.gen;
            render();
          });
          regionStrip.append(rb);
        }
        content.append(regionStrip);

        const FUTURE_REGION_BADGES: Record<number, string[]> = {
          2: ["Zephyr", "Hive", "Plain", "Fog", "Storm", "Mineral", "Glacier", "Rising"],
          3: ["Stone", "Knuckle", "Dynamo", "Heat", "Balance", "Feather", "Mind", "Rain"],
          4: ["Coal", "Forest", "Cobble", "Fen", "Relic", "Mine", "Icicle", "Beacon"],
          5: ["Trio", "Basic", "Insect", "Bolt", "Quake", "Jet", "Freeze", "Legend"],
        };

        if (badgeRegionGen !== 1) {
          const rName = regions.find((r) => r.gen === badgeRegionGen)?.name ?? "Região";
          const soon = document.createElement("div");
          soon.className = "sub-panel";
          soon.style.color = "#9aa7c2";
          soon.style.fontSize = "12px";
          soon.textContent = `Insígnias de ${rName} — serão desbloqueadas junto com os mapas da geração.`;
          content.append(soon);

          const fGrid = document.createElement("div");
          fGrid.className = "badges-grid";
          const names = FUTURE_REGION_BADGES[badgeRegionGen] ?? [];
          const baseNum = (badgeRegionGen - 1) * 8 + 1;
          names.forEach((bName, i) => {
            const card = document.createElement("div");
            card.className = "sub-panel";
            card.style.display = "flex";
            card.style.flexDirection = "column";
            card.style.alignItems = "center";
            card.style.textAlign = "center";
            card.style.gap = "6px";
            card.style.opacity = "0.6";
            const img = document.createElement("img");
            img.src = `./assets/badges/badge_${String(baseNum + i).padStart(2, "0")}.png`;
            img.alt = bName;
            img.style.width = "40px";
            img.style.height = "40px";
            img.style.objectFit = "contain";
            img.style.filter = "grayscale(1) brightness(0.45)";
            const lbl = document.createElement("div");
            lbl.style.fontSize = "12px";
            lbl.style.color = "#cbd5e1";
            lbl.textContent = `${bName} Badge`;
            const sub = document.createElement("div");
            sub.style.fontSize = "10.5px";
            sub.style.color = "#7f8ea8";
            sub.textContent = "Em breve";
            card.append(img, lbl, sub);
            fGrid.append(card);
          });
          content.append(fGrid);
          return;
        }

        const capBanner = document.createElement("div");
        capBanner.className = "sub-panel";
        capBanner.style.display = "flex";
        capBanner.style.justifyContent = "space-between";
        capBanner.style.alignItems = "center";
        capBanner.innerHTML = `
          <div style="font-size:15px;color:#f5c221">Insígnias da Liga Kanto</div>
          <div style="font-size:14px;color:#8fd3ff">Level Cap Atual: <b>${playerData.getCurrentLevelCap()}</b></div>
        `;
        content.append(capBanner);

        const grid = document.createElement("div");
        grid.className = "badges-grid";

        for (const badge of KANTO_BADGES) {
          const unlocked = playerData.isBadgeUnlocked(badge.index);
          const card = document.createElement("div");
          card.className = "sub-panel";
          card.style.display = "flex";
          card.style.flexDirection = "column";
          card.style.alignItems = "center";
          card.style.textAlign = "center";
          card.style.gap = "6px";
          card.style.borderColor = unlocked ? badge.color : "#2e3547";
          card.style.borderWidth = unlocked ? "2px" : "1px";
          if (!unlocked) card.style.opacity = "0.62";

          const emblem = document.createElement("div");
          emblem.style.width = "44px";
          emblem.style.height = "44px";
          emblem.style.borderRadius = "50%";
          emblem.style.display = "flex";
          emblem.style.alignItems = "center";
          emblem.style.justifyContent = "center";
          emblem.style.background = unlocked ? badge.color : "#141824";
          emblem.style.border = `2px solid ${unlocked ? "#fff" : "#3f4c6b"}`;
          const badgeImg = document.createElement("img");
          badgeImg.src = `./assets/badges/badge_${String(badge.index + 1).padStart(2, "0")}.png`;
          badgeImg.alt = badge.name;
          badgeImg.style.width = "30px";
          badgeImg.style.height = "30px";
          badgeImg.style.objectFit = "contain";
          if (!unlocked) {
            badgeImg.style.filter = "grayscale(1) brightness(0.45)";
          }
          emblem.append(badgeImg);

          const title = document.createElement("div");
          title.style.fontSize = "13px";
          title.style.color = unlocked ? "#f5c221" : "#cdd6e8";
          title.textContent = badge.name;

          const req = document.createElement("div");
          req.style.fontSize = "11px";
          req.style.color = unlocked ? "#2ebf6b" : "#9aa7c2";
          req.textContent = unlocked
            ? `Desbloqueada! (Cap ${badge.capValue})`
            : `${badge.gymName} • Dif. ${badge.reqDiff} (Cap ${badge.capValue})`;

          card.append(emblem, title, req);
          grid.append(card);
        }

        content.append(grid);
      }
    };

    itemsTabBtn.addEventListener("click", () => {
      activeTab = "items";
      render();
    });
    badgesTabBtn.addEventListener("click", () => {
      activeTab = "badges";
      render();
    });

    if (!modalHeader || !headerCloseBtn) {
      body.append(tabStrip, content);
    } else {
      body.append(content);
    }
    render();
  });
}

function openStoneTargetPicker(
  stone: ItemDef,
  refreshInv: () => void,
  onRosterChanged: () => void
): void {
  openModalOverlay(`Usar ${stone.name}`, (body, close) => {
    const eligible = playerData.roster.filter(
      (mon) => gameDb.getItemEvolutionTarget(mon.dexId, stone.id) !== null
    );

    if (eligible.length === 0) {
      const empty = document.createElement("div");
      empty.className = "sub-panel";
      empty.textContent = `Nenhum Pokémon no seu banco evolui com ${stone.name}.`;
      body.append(empty);
      return;
    }

    const grid = document.createElement("div");
    grid.style.display = "grid";
    grid.style.gridTemplateColumns = "repeat(auto-fill, minmax(175px, 1fr))";
    grid.style.gap = "8px";

    for (const mon of eligible) {
      const sp = mon.getSpecies(gameDb);
      const target = gameDb.getItemEvolutionTarget(mon.dexId, stone.id)!;
      const ivPct = mon.getIvPerfectionPercentage();
      const ivColor = getIvColorHex(ivPct);
      const unitGen = Math.max(1, mon.gen || 1);
      const badgeGen = Math.min(5, unitGen);
      const romanGen = GEN_ROMAN[unitGen - 1] ?? `G${unitGen}`;

      const btn = document.createElement("button");
      btn.className = "btn btn-card";
      btn.style.flexDirection = "column";
      btn.style.alignItems = "center";
      btn.style.gap = "4px";
      btn.style.padding = "8px";
      btn.style.borderColor = ivColor;
      btn.disabled = playerData.getItemQty(stone.id) <= 0;

      const topMeta = document.createElement("div");
      topMeta.style.display = "flex";
      topMeta.style.alignItems = "center";
      topMeta.style.justifyContent = "center";
      topMeta.style.gap = "5px";
      topMeta.innerHTML = `<span class="unit-micro-plate gen-${badgeGen}">${romanGen} · Lv.${mon.currentLevel}</span>${mon.isShiny ? `<span style="color:#fde047;font-size:12px">★</span>` : ""}${mon.isFavorite ? `<span style="color:#ff4d6d;font-size:12px">♥</span>` : ""}`;
      btn.append(topMeta);

      const targetSeen = playerData.pokedexSeen.has(target.targetDexId);
      const spritesRow = document.createElement("div");
      spritesRow.style.display = "flex";
      spritesRow.style.alignItems = "center";
      spritesRow.style.justifyContent = "center";
      spritesRow.style.gap = "8px";

      const srcPort = createPmdPortrait(mon.dexId, mon.isShiny, 38, { trimPadding: true, maxUpscale: 1.9 });
      const arrow = document.createElement("span");
      arrow.style.color = "#9aa7c2";
      arrow.style.fontWeight = "800";
      arrow.style.fontSize = "13px";
      arrow.textContent = "→";

      const dstPort = createPmdPortrait(target.targetDexId, mon.isShiny, 38, { trimPadding: true, maxUpscale: 1.9 });
      if (!targetSeen) {
        dstPort.style.filter = "brightness(0)";
      }

      spritesRow.append(srcPort, arrow, dstPort);
      btn.append(spritesRow);

      const lbl = document.createElement("div");
      lbl.style.fontSize = "12px";
      lbl.style.fontWeight = "800";
      lbl.textContent = `${sp.name} → ${targetSeen ? target.targetName : "?"}`;
      btn.append(lbl);

      const sub = document.createElement("div");
      sub.style.fontSize = "11px";
      sub.style.color = "#cbd5e1";
      sub.innerHTML = `${mon.nature} • IV <strong style="color:${ivColor}">${ivPct.toFixed(0)}%</strong>`;
      btn.append(sub);

      btn.addEventListener("click", () => {
        if (playerData.getItemQty(stone.id) <= 0) return;
        playerData.removeItem(stone.id, 1);
        refreshInv();
        close();
        openEvolutionModal(mon, target.targetDexId, () => {
          onRosterChanged();
          refreshInv();
        });
      });

      grid.append(btn);
    }

    body.append(grid);
  });
}
