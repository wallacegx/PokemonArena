import { eggSystem } from "../../core/EggSystem";
import { gameDb, GENERATIONS, MAX_DEX_ID } from "../../core/GameDatabase";
import { getIvColorHex } from "../../core/IvColors";
import { playerData } from "../../core/PlayerData";
import { ITEMS_CATALOG } from "../../data/items";
import { getKantoMaps } from "../../data/kantoMaps";
import { createPmdPortrait } from "../spriteThumb";
import { openModalOverlay, renderTypeBadges } from "./modalUtils";

type DexTab = "status" | "evolutions" | "eggs" | "locations" | "registry";

export function openPokedexModal(initialDexId?: number): void {
  openModalOverlay(
    `Pokédex Nacional (${playerData.pokedexCaptured.size}/${MAX_DEX_ID} Capturados)`,
    (body, _close, overlayEl) => {
      overlayEl.querySelector(".modal-card")?.classList.add("modal-card-wide");

      let selectedDex =
        initialDexId ??
        (playerData.pokedexCaptured.size > 0
          ? Array.from(playerData.pokedexCaptured)[0]
          : playerData.pokedexSeen.size > 0
            ? Array.from(playerData.pokedexSeen)[0]
            : 1);
      let activeGen: number | "all" =
        GENERATIONS.find((g) => selectedDex >= g.min && selectedDex <= g.max)?.gen ?? 1;
      let activeEggGroup: string | "all" = "all";
      let searchQuery = "";
      let activeTab: DexTab = "status";
      let showShiny = false;

      // Top Gen tabs + Egg Group filter + Search bar
      const filterBar = document.createElement("div");
      filterBar.style.display = "flex";
      filterBar.style.flexWrap = "wrap";
      filterBar.style.alignItems = "center";
      filterBar.style.justifyContent = "space-between";
      filterBar.style.gap = "8px";

      const genTabs = document.createElement("div");
      genTabs.className = "tab-strip";

      const rightControls = document.createElement("div");
      rightControls.style.display = "flex";
      rightControls.style.alignItems = "center";
      rightControls.style.gap = "6px";
      rightControls.style.flexWrap = "wrap";

      const eggFilterSelect = document.createElement("select");
      eggFilterSelect.id = "pokedex-egg-filter";
      eggFilterSelect.name = "pokedexEggFilter";
      eggFilterSelect.className = "filter-select";

      const populateEggSelect = () => {
        eggFilterSelect.innerHTML = "";
        const allOpt = document.createElement("option");
        allOpt.value = "all";
        allOpt.textContent = "🥚 Todos Egg Groups";
        eggFilterSelect.append(allOpt);

        for (const eg of gameDb.eggGroupsList) {
          const count = gameDb.getSpeciesInEggGroup(eg.id).length;
          const opt = document.createElement("option");
          opt.value = eg.id;
          opt.textContent =
            eg.id === "Undiscovered"
              ? `Sem Ovo / Lendários (${count})`
              : `${eg.label} (${count})`;
          eggFilterSelect.append(opt);
        }
        eggFilterSelect.value = activeEggGroup;
      };
      populateEggSelect();

      const searchInput = document.createElement("input");
      searchInput.id = "pokedex-search-input";
      searchInput.name = "pokedexSearchInput";
      searchInput.className = "filter-select";
      searchInput.type = "text";
      searchInput.placeholder = "Buscar # ou nome...";
      searchInput.style.minWidth = "155px";

      rightControls.append(eggFilterSelect, searchInput);
      filterBar.append(genTabs, rightControls);
      body.append(filterBar);

      const activeGroupBanner = document.createElement("div");
      body.append(activeGroupBanner);

      const split = document.createElement("div");
      split.className = "pokedex-split";

      const gridPanel = document.createElement("div");
      gridPanel.className = "sub-panel pokedex-pane";
      gridPanel.style.overflowY = "auto";

      const grid = document.createElement("div");
      grid.style.display = "grid";
      grid.style.gridTemplateColumns = "repeat(auto-fill, minmax(84px, 1fr))";
      grid.style.gap = "6px";
      gridPanel.append(grid);

      const detailsPanel = document.createElement("div");
      detailsPanel.className = "sub-panel pokedex-pane";
      detailsPanel.style.overflowY = "auto";
      detailsPanel.style.display = "flex";
      detailsPanel.style.flexDirection = "column";
      detailsPanel.style.gap = "10px";

      let observer: IntersectionObserver | null = null;

      const selectPokemon = (dexId: number, switchTab?: DexTab) => {
        selectedDex = dexId;
        showShiny = false;
        if (switchTab) activeTab = switchTab;
        if (activeGen !== "all") {
          const g = GENERATIONS.find((x) => dexId >= x.min && dexId <= x.max);
          if (g) activeGen = g.gen;
        }
        renderGenTabs();
        renderAll();
      };

      const applyEggGroupFilter = (groupId: string | "all") => {
        activeEggGroup = groupId;
        eggFilterSelect.value = groupId;
        if (groupId !== "all") {
          activeGen = "all";
        }
        renderGenTabs();
        renderAll();
      };

      const renderGenTabs = () => {
        genTabs.innerHTML = "";
        const tabs: Array<{ id: number | "all"; label: string }> = [
          ...GENERATIONS.map((g) => ({ id: g.gen, label: `G${g.gen} ${g.name}` })),
          { id: "all", label: `Todas (${MAX_DEX_ID})` },
        ];
        for (const t of tabs) {
          const btn = document.createElement("button");
          btn.className = `tab-pill ${activeGen === t.id ? "active" : ""}`;
          btn.style.fontSize = "11px";
          btn.style.padding = "5px 9px";
          btn.textContent = t.label;
          btn.addEventListener("click", () => {
            activeGen = t.id;
            renderGenTabs();
            renderGrid();
            renderGroupBanner();
          });
          genTabs.append(btn);
        }
      };

      const renderGroupBanner = () => {
        activeGroupBanner.innerHTML = "";
        if (activeEggGroup === "all") {
          activeGroupBanner.style.display = "none";
          return;
        }
        const egMeta = gameDb.getEggGroupMeta(activeEggGroup);
        if (!egMeta) {
          activeGroupBanner.style.display = "none";
          return;
        }
        activeGroupBanner.style.display = "block";

        const genRange =
          activeGen === "all"
            ? { min: 1, max: MAX_DEX_ID }
            : GENERATIONS.find((g) => g.gen === activeGen) ?? { min: 1, max: MAX_DEX_ID };

        const matchCount = gameDb
          .getSpeciesInEggGroup(activeEggGroup)
          .filter((d) => d >= genRange.min && d <= genRange.max).length;

        const chip = document.createElement("div");
        chip.className = "dex-filter-chip";
        chip.style.borderColor = egMeta.color;

        const left = document.createElement("div");
        left.style.display = "flex";
        left.style.alignItems = "center";
        left.style.gap = "8px";
        left.innerHTML = `
          <img src="./assets/items/${egMeta.icon}" alt="${egMeta.label}" />
          <span>Egg Group <strong style="color:${egMeta.color}">${egMeta.label}</strong> • <strong>${matchCount}</strong> espécie(s) neste filtro</span>
        `;

        const clearBtn = document.createElement("button");
        clearBtn.type = "button";
        clearBtn.className = "btn btn-card";
        clearBtn.style.padding = "2px 8px";
        clearBtn.style.fontSize = "11px";
        clearBtn.textContent = "✕ Limpar";
        clearBtn.addEventListener("click", () => applyEggGroupFilter("all"));

        chip.append(left, clearBtn);
        activeGroupBanner.append(chip);
      };

      const renderDetails = () => {
        detailsPanel.innerHTML = "";
        const mon = gameDb.getPokemon(selectedDex);
        if (!mon) return;

        const seen = playerData.pokedexSeen.has(selectedDex);
        const caught = playerData.pokedexCaptured.has(selectedDex);
        const caughtShiny = playerData.pokedexCapturedShiny.has(selectedDex);
        const stats = playerData.pokedexStats.get(selectedDex);
        const eggMeta = gameDb.getSpeciesEggMeta(selectedDex);

        const header = document.createElement("div");
        header.style.display = "flex";
        header.style.alignItems = "center";
        header.style.justifyContent = "space-between";
        header.style.gap = "10px";

        const leftHead = document.createElement("div");
        leftHead.style.display = "flex";
        leftHead.style.alignItems = "center";
        leftHead.style.gap = "10px";

        const portrait = createPmdPortrait(selectedDex, seen && showShiny, 60, { trimPadding: true, maxUpscale: 2.5 });
        if (!seen) portrait.style.filter = "brightness(0) invert(0.32)";

        const titleWrap = document.createElement("div");
        titleWrap.style.display = "flex";
        titleWrap.style.flexDirection = "column";
        titleWrap.style.gap = "4px";
        titleWrap.innerHTML = `<div style="font-size:16px;color:#f5c221">#${String(selectedDex).padStart(3, "0")} ${seen ? mon.name : "???"}</div>`;
        if (seen) {
          titleWrap.append(renderTypeBadges(mon.types));

          if (eggMeta) {
            const eggRow = document.createElement("div");
            eggRow.style.display = "flex";
            eggRow.style.flexWrap = "wrap";
            eggRow.style.alignItems = "center";
            eggRow.style.gap = "4px";
            eggRow.style.marginTop = "2px";

            for (const gId of eggMeta.eggGroups) {
              const gInfo = gameDb.getEggGroupMeta(gId);
              const pill = document.createElement("button");
              pill.type = "button";
              pill.className = "dex-egg-pill";
              pill.style.borderColor = gInfo?.color ?? "#64748b";
              pill.title = `Explorar Egg Group ${gInfo?.label ?? gId}`;
              pill.innerHTML = `<img src="./assets/items/${gInfo?.icon ?? "Mystery_Egg.png"}" alt="${gInfo?.label ?? gId}" /><span>${gInfo?.label ?? gId}</span>`;
              pill.addEventListener("click", () => {
                activeTab = "eggs";
                renderDetails();
              });
              eggRow.append(pill);
            }

            if (!eggMeta.isLegendary && !eggMeta.isMythical && selectedDex !== 132 && selectedDex !== 201) {
              const clsBadge = document.createElement("span");
              clsBadge.className = `dex-egg-class-badge ${eggMeta.eggClass === 2 ? "is-c2" : "is-c1"}`;
              clsBadge.textContent =
                eggMeta.eggClass === 2 ? `★ Classe 2 (CR ${eggMeta.captureRate})` : `Classe 1 (CR ${eggMeta.captureRate})`;
              eggRow.append(clsBadge);
            }

            titleWrap.append(eggRow);
          }
        }

        leftHead.append(portrait, titleWrap);

        const hasShiny =
          playerData.pokedexSeenShiny.has(selectedDex) ||
          playerData.pokedexCapturedShiny.has(selectedDex);
        const canToggleShiny = seen && hasShiny;
        if (!canToggleShiny && showShiny) showShiny = false;

        const shinyBtn = document.createElement("button");
        shinyBtn.className = `btn ${showShiny ? "btn-accent" : "btn-card"}`;
        shinyBtn.style.padding = "6px 8px";
        shinyBtn.disabled = !canToggleShiny;
        shinyBtn.title = canToggleShiny
          ? "Alternar forma Shiny"
          : "Aviste ou capture a versão Shiny para liberar";
        if (!canToggleShiny) shinyBtn.style.opacity = "0.35";
        shinyBtn.innerHTML = `<img src="./assets/ui/shiny.png" style="width:18px;height:18px" alt="Shiny" />`;
        shinyBtn.addEventListener("click", () => {
          if (!canToggleShiny) return;
          showShiny = !showShiny;
          renderDetails();
        });

        header.append(leftHead, shinyBtn);
        detailsPanel.append(header);

        const tabs = document.createElement("div");
        tabs.className = "tab-strip";
        const tabDefs: Array<[DexTab, string]> = [
          ["status", "📊 Dados"],
          ["evolutions", "Evoluções"],
          ["eggs", "🥚 Ovos & Família"],
          ["locations", "Locais"],
          ["registry", "Registro"],
        ];
        for (const [id, label] of tabDefs) {
          const tb = document.createElement("button");
          tb.className = `tab-pill ${activeTab === id ? "active" : ""}`;
          tb.style.fontSize = "11px";
          tb.style.padding = "5px 9px";
          tb.textContent = label;
          tb.addEventListener("click", () => {
            activeTab = id;
            renderDetails();
          });
          tabs.append(tb);
        }
        detailsPanel.append(tabs);

        const tabBody = document.createElement("div");
        tabBody.style.display = "flex";
        tabBody.style.flexDirection = "column";
        tabBody.style.gap = "8px";

        if (!seen) {
          const unk = document.createElement("div");
          unk.className = "sub-panel";
          unk.style.fontSize = "12px";
          unk.style.color = "#9aa7c2";
          unk.textContent = "Pokémon ainda não avistado. Enfrente-o em batalha para revelar os dados!";
          tabBody.append(unk);
        } else if (activeTab === "status") {
          const bs = mon.base_stats;
          const rows: Array<[string, number]> = [
            ["HP", bs.hp],
            ["Attack", bs.atk],
            ["Defense", bs.def],
            ["Sp. Atk", bs.spa],
            ["Sp. Def", bs.spd],
            ["Speed", bs.spe],
          ];
          for (const [label, val] of rows) {
            const pct = Math.min(100, (val / 180) * 100);
            const r = document.createElement("div");
            r.style.display = "flex";
            r.style.flexDirection = "column";
            r.style.gap = "2px";
            r.innerHTML = `
              <div style="display:flex;justify-content:space-between;font-size:12px">
                <span style="color:#9aa7c2">${label}</span>
                <span style="color:#fff">${val}</span>
              </div>
              <div class="progress-track">
                <div class="progress-fill" style="width:${pct}%;background:${val >= 100 ? "#2ebf6b" : val >= 70 ? "#338cd9" : "#f5c221"}"></div>
              </div>
            `;
            tabBody.append(r);
          }

          const dropsWrap = document.createElement("div");
          dropsWrap.style.marginTop = "6px";
          dropsWrap.style.display = "flex";
          dropsWrap.style.flexDirection = "column";
          dropsWrap.style.gap = "6px";
          tabBody.append(dropsWrap);

          const refGen = activeGen === "all" ? eggMeta?.speciesGen ?? 1 : activeGen;
          const drops = eggSystem.getDropsForSpecies(selectedDex, refGen);
          const dropsTitle = document.createElement("div");
          dropsTitle.style.fontSize = "12px";
          dropsTitle.style.fontWeight = "800";
          dropsTitle.style.color = "#f5c221";
          dropsTitle.textContent = `🎁 O que ${mon.name} Dropa (Gen ${refGen})`;
          dropsWrap.append(dropsTitle);

          const dropsList = document.createElement("div");
          dropsList.style.display = "flex";
          dropsList.style.flexDirection = "column";
          dropsList.style.gap = "5px";

          for (const d of drops) {
            const def = ITEMS_CATALOG[d.itemId];
            if (!def) continue;
            const row = document.createElement("div");
            row.className = "dex-drop-row";
            row.style.borderColor = def.color;

            const iconHtml = def.icon
              ? `<img src="${def.icon}" alt="${def.name}" />`
              : `<span style="width:24px;height:24px;border-radius:6px;display:inline-flex;align-items:center;justify-content:center;background:rgba(255,255,255,0.08);color:${def.color};font-size:10px;font-weight:900">${def.shortLabel}</span>`;

            const minPct = (d.baseChance * 100).toFixed(d.baseChance < 0.01 ? 1 : 0);
            const maxPct = (d.baseChance * 400).toFixed(d.baseChance * 4 < 0.01 ? 1 : 1);

            row.innerHTML = `
              ${iconHtml}
              <div style="flex:1;min-width:0">
                <div style="color:#fff;font-weight:700">${def.name}</div>
                <div style="font-size:10.5px;color:#9aa7c2">${def.category === "EGG" ? "Sobe raridade ao dropar (20–25%)" : "Item Evolutivo"}</div>
              </div>
              <span style="color:#6ef5a4;font-weight:800;white-space:nowrap">${minPct}% → ${maxPct}%</span>
            `;
            dropsList.append(row);
          }
          dropsWrap.append(dropsList);
        } else if (activeTab === "evolutions") {
          const evos = gameDb.getEvolutionTargets(selectedDex);
          if (evos.length === 0) {
            const none = document.createElement("div");
            none.className = "sub-panel";
            none.style.fontSize = "12px";
            none.style.color = "#9aa7c2";
            none.textContent = "Este Pokémon não possui evoluções disponíveis.";
            tabBody.append(none);
          } else {
            for (const evo of evos) {
              const row = document.createElement("div");
              row.className = "sub-panel";
              row.style.display = "flex";
              row.style.alignItems = "center";
              row.style.gap = "10px";
              row.style.cursor = "pointer";
              row.append(createPmdPortrait(evo.targetDexId, false, 36, { trimPadding: true, maxUpscale: 1.9 }));
              const txt = document.createElement("div");
              txt.innerHTML = `<div style="font-size:13px;color:#fff">${evo.targetName}</div><div style="font-size:11px;color:#f5c221">${evo.method}</div>`;
              row.append(txt);
              row.addEventListener("click", () => selectPokemon(evo.targetDexId));
              tabBody.append(row);
            }
          }
        } else if (activeTab === "eggs") {
          // 1. Egg Group & Class summary card
          if (eggMeta) {
            const infoCard = document.createElement("div");
            infoCard.className = "sub-panel";
            infoCard.style.display = "flex";
            infoCard.style.flexDirection = "column";
            infoCard.style.gap = "6px";
            infoCard.style.fontSize = "11.5px";

            const classText = eggMeta.isLegendary || eggMeta.isMythical
              ? `<span style="color:#f5c221;font-weight:800">★ Lendário / Mítico</span>`
              : eggMeta.eggClass === 2
                ? `<span style="color:#f5c221;font-weight:800">★ Classe 2 (Raro — CR da família ${eggMeta.familyMinCatchRate} ≤ 45)</span>`
                : `<span style="color:#7dd3fc;font-weight:700">Classe 1 (Comum — CR da família ${eggMeta.familyMinCatchRate} > 45)</span>`;

            const dropTierText = eggMeta.isLegendary || eggMeta.isMythical
              ? "Dropa Mystery Egg Legendary (2% → 8%)"
              : eggMeta.dropsTier2
                ? "Dropa Ovos Classe 2 (inclui espécies raras)"
                : "Dropa Ovos Classe 1";

            infoCard.innerHTML = `
              <div style="display:flex;justify-content:space-between;gap:8px">
                <span style="color:#9aa7c2">Classificação</span>
                ${classText}
              </div>
              <div style="display:flex;justify-content:space-between;gap:8px">
                <span style="color:#9aa7c2">Catch Rate / BST / Peso</span>
                <span>CR <strong>${eggMeta.captureRate}</strong> • BST <strong>${eggMeta.bst}</strong> • <strong>${gameDb.getPokemon(selectedDex)?.weight_kg ?? 50} kg</strong></span>
              </div>
              <div style="display:flex;justify-content:space-between;gap:8px">
                <span style="color:#9aa7c2">Tier de Drop</span>
                <span style="color:${eggMeta.dropsTier2 ? "#f5c221" : "#cdd6e8"}">${dropTierText}</span>
              </div>
            `;
            tabBody.append(infoCard);
          }



          // 3. Full Evolutionary Family
          const chainMembers = gameDb.getEvolutionChainMembers(selectedDex);
          if (chainMembers.length > 0) {
            const famTitle = document.createElement("div");
            famTitle.style.fontSize = "12px";
            famTitle.style.fontWeight = "800";
            famTitle.style.color = "#7dd3fc";
            famTitle.textContent = `🌳 Família Evolutiva (${chainMembers.length})`;
            tabBody.append(famTitle);

            const famRow = document.createElement("div");
            famRow.className = "dex-family-row";
            for (const fDex of chainMembers) {
              const fMon = gameDb.getPokemon(fDex);
              if (!fMon) continue;
              const fSeen = playerData.pokedexSeen.has(fDex);
              const fCard = document.createElement("button");
              fCard.type = "button";
              fCard.className = `dex-family-card${fDex === selectedDex ? " is-current" : ""}`;
              const port = createPmdPortrait(fDex, false, 32, { trimPadding: true, maxUpscale: 1.85 });
              if (!fSeen) port.style.filter = "brightness(0) invert(0.32)";
              const lbl = document.createElement("div");
              lbl.style.fontSize = "10px";
              lbl.style.color = fSeen ? "#fff" : "#9aa7c2";
              lbl.textContent = fSeen ? fMon.name : `#${fDex}`;
              fCard.append(port, lbl);
              fCard.addEventListener("click", () => selectPokemon(fDex, "eggs"));
              famRow.append(fCard);
            }
            tabBody.append(famRow);
          }

          // 4. Companions in each Egg Group
          const groups = eggMeta?.eggGroups ?? [];
          for (const groupId of groups) {
            const gInfo = gameDb.getEggGroupMeta(groupId);
            if (groupId === "Ditto" || groupId === "Undiscovered") {
              const spCard = document.createElement("div");
              spCard.className = "sub-panel";
              spCard.style.fontSize = "11.5px";
              spCard.style.color = "#cdd6e8";
              spCard.textContent =
                groupId === "Ditto"
                  ? "Ditto é único em seu Egg Group e tem 12% base de dropar Mystery Egg!"
                  : "Grupo Undiscovered (Lendários / Míticos / Unown) — dropa diretamente Mystery Egg.";
              tabBody.append(spCard);
              continue;
            }

            const members = gameDb.getSpeciesInEggGroup(groupId);
            const gHead = document.createElement("div");
            gHead.style.display = "flex";
            gHead.style.alignItems = "center";
            gHead.style.justifyContent = "space-between";
            gHead.style.gap = "8px";
            gHead.style.marginTop = "4px";

            const gLeft = document.createElement("div");
            gLeft.style.display = "flex";
            gLeft.style.alignItems = "center";
            gLeft.style.gap = "6px";
            gLeft.style.fontSize = "12px";
            gLeft.style.fontWeight = "800";
            gLeft.innerHTML = `
              <img src="./assets/items/${gInfo?.icon ?? "Mystery_Egg.png"}" style="width:18px;height:18px;image-rendering:pixelated" alt="" />
              <span style="color:${gInfo?.color ?? "#f5c221"}">Grupo ${gInfo?.label ?? groupId} (${members.length})</span>
            `;

            const filterBtn = document.createElement("button");
            filterBtn.type = "button";
            filterBtn.className = "btn btn-card";
            filterBtn.style.fontSize = "10.5px";
            filterBtn.style.padding = "2px 8px";
            filterBtn.textContent = "🔍 Filtrar Pokédex";
            filterBtn.addEventListener("click", () => applyEggGroupFilter(groupId));

            gHead.append(gLeft, filterBtn);
            tabBody.append(gHead);

            const cGrid = document.createElement("div");
            cGrid.className = "dex-companion-grid";
            for (const cDex of members) {
              const cMon = gameDb.getPokemon(cDex);
              const cMeta = gameDb.getSpeciesEggMeta(cDex);
              if (!cMon) continue;
              const cSeen = playerData.pokedexSeen.has(cDex);

              const chip = document.createElement("button");
              chip.type = "button";
              chip.className = `dex-companion-chip${cDex === selectedDex ? " is-current" : ""}`;
              chip.title = cSeen
                ? `#${String(cDex).padStart(3, "0")} ${cMon.name}${cMeta?.eggClass === 2 ? " (Classe 2)" : ""}`
                : `#${String(cDex).padStart(3, "0")} ???`;

              const cPort = createPmdPortrait(cDex, false, 28, { trimPadding: true, maxUpscale: 1.75 });
              if (!cSeen) cPort.style.filter = "brightness(0) invert(0.32)";
              chip.append(cPort);

              if (cMeta?.eggClass === 2) {
                const c2 = document.createElement("span");
                c2.className = "dex-companion-c2";
                c2.textContent = "★";
                chip.append(c2);
              }

              chip.addEventListener("click", () => selectPokemon(cDex, "eggs"));
              cGrid.append(chip);
            }
            tabBody.append(cGrid);
          }
        } else if (activeTab === "locations") {
          const locs = gameDb.getSpeciesLocations(selectedDex);
          if (locs.length === 0) {
            const none = document.createElement("div");
            none.className = "sub-panel";
            none.style.fontSize = "12px";
            none.style.color = "#9aa7c2";
            none.textContent = "Obtido via Ovos, Evolução, Tutorial ou Batalhas Especiais.";
            tabBody.append(none);
          } else {
            const allMaps = getKantoMaps();
            for (const loc of locs) {
              const mapDef = allMaps.find((m) => m.id === loc.mapId);
              const unlocked = mapDef ? playerData.isStageDifficultyUnlocked(mapDef, loc.difficulty) : false;

              const row = document.createElement("div");
              row.className = "sub-panel";
              row.style.display = "flex";
              row.style.justifyContent = "space-between";
              row.style.alignItems = "center";
              row.style.gap = "8px";
              row.style.fontSize = "12px";

              const info = document.createElement("div");
              info.innerHTML = `
                <div style="color:#fff">${loc.mapName}</div>
                <div style="font-size:11px;color:#9aa7c2">Dif. ${loc.diffLabel} • Lv.${loc.lvlMin}–${loc.lvlMax} • <span style="color:#2ebf6b">${loc.chancePct.toFixed(1)}%</span></div>
              `;

              const goBtn = document.createElement("button");
              goBtn.type = "button";
              goBtn.className = `btn ${unlocked ? "btn-primary" : "btn-secondary"}`;
              goBtn.style.fontSize = "11px";
              goBtn.style.padding = "4px 9px";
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
              tabBody.append(row);
            }
          }
        } else {
          const perf = stats?.bestPerfection ?? 0;
          const reg = document.createElement("div");
          reg.className = "sub-panel";
          reg.style.display = "flex";
          reg.style.flexDirection = "column";
          reg.style.gap = "6px";
          reg.style.fontSize = "12px";
          reg.innerHTML = `
            <div style="display:flex;justify-content:space-between"><span style="color:#9aa7c2">Status</span><span style="color:${caught ? "#2ebf6b" : "#f5c221"}">${caught ? "Capturado" : "Avistado"}</span></div>
            <div style="display:flex;justify-content:space-between"><span style="color:#9aa7c2">Visto</span><span>${stats?.seen ?? 0}</span></div>
            <div style="display:flex;justify-content:space-between"><span style="color:#9aa7c2">Derrotado</span><span>${stats?.defeated ?? 0}</span></div>
            <div style="display:flex;justify-content:space-between"><span style="color:#9aa7c2">Capturado</span><span>${stats?.captured ?? 0} (${caughtShiny ? "★ Shiny" : "Normal"})</span></div>
            <div style="display:flex;justify-content:space-between"><span style="color:#9aa7c2">Melhor IV</span><span style="color:${getIvColorHex(perf)}">${perf > 0 ? `${perf.toFixed(1)}%` : "-"}</span></div>
          `;
          tabBody.append(reg);
        }

        detailsPanel.append(tabBody);
      };

      const renderGrid = () => {
        observer?.disconnect();
        grid.innerHTML = "";

        const genRange =
          activeGen === "all"
            ? { min: 1, max: MAX_DEX_ID }
            : GENERATIONS.find((g) => g.gen === activeGen) ?? { min: 1, max: MAX_DEX_ID };

        const q = searchQuery.trim().toLowerCase();

        observer = new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (!entry.isIntersecting) continue;
              const holder = entry.target as HTMLElement;
              if (holder.dataset.loaded === "1") continue;
              holder.dataset.loaded = "1";
              const dexId = Number(holder.dataset.dex);
              const shiny = holder.dataset.shiny === "1";
              const seenFlag = holder.dataset.seen === "1";
              const p = createPmdPortrait(dexId, shiny, 36, { trimPadding: true, maxUpscale: 1.9 });
              if (!seenFlag) p.style.filter = "brightness(0) invert(0.32)";
              holder.innerHTML = "";
              holder.append(p);
              observer?.unobserve(holder);
            }
          },
          { root: gridPanel, rootMargin: "160px" }
        );

        for (let dex = genRange.min; dex <= genRange.max; dex++) {
          const mon = gameDb.getPokemon(dex);
          if (!mon) continue;

          if (activeEggGroup !== "all") {
            const egMeta = gameDb.getSpeciesEggMeta(dex);
            if (!egMeta || !egMeta.eggGroups.includes(activeEggGroup)) continue;
          }

          const seen = playerData.pokedexSeen.has(dex);
          const caught = playerData.pokedexCaptured.has(dex);
          const caughtShiny = playerData.pokedexCapturedShiny.has(dex);

          if (q) {
            const matchNum = String(dex).includes(q);
            const matchName = seen && mon.name.toLowerCase().includes(q);
            if (!matchNum && !matchName) continue;
          }

          const isSelected = selectedDex === dex;

          const card = document.createElement("button");
          card.className = "btn btn-card";
          card.style.position = "relative";
          card.style.flexDirection = "column";
          card.style.padding = "6px 4px";
          card.style.gap = "3px";
          card.style.borderColor = isSelected ? "#f5c221" : caught ? "#2ebf6b" : "#283044";
          card.style.borderWidth = isSelected ? "2px" : "1px";

          const seenShiny = playerData.pokedexSeenShiny.has(dex) || caughtShiny;
          if (seenShiny) {
            const shinyIcon = document.createElement("img");
            shinyIcon.src = "./assets/ui/shiny.png";
            shinyIcon.alt = caughtShiny ? "Shiny capturado" : "Shiny avistado";
            shinyIcon.title = caughtShiny ? "Shiny capturado" : "Shiny avistado";
            shinyIcon.style.position = "absolute";
            shinyIcon.style.top = "3px";
            shinyIcon.style.left = "3px";
            shinyIcon.style.width = "13px";
            shinyIcon.style.height = "13px";
            shinyIcon.style.imageRendering = "pixelated";
            if (!caughtShiny) shinyIcon.style.opacity = "0.45";
            card.append(shinyIcon);
          }

          if (caught) {
            const ball = document.createElement("img");
            ball.src = "./assets/ui/pixel_bola_pokedex.png";
            ball.alt = "Capturado";
            ball.style.position = "absolute";
            ball.style.top = "3px";
            ball.style.right = "3px";
            ball.style.width = "14px";
            ball.style.height = "14px";
            ball.style.imageRendering = "pixelated";
            card.append(ball);
          }

          const num = document.createElement("div");
          num.style.fontSize = "10px";
          num.style.color = caught ? "#f5c221" : "#9aa7c2";
          num.textContent = `#${String(dex).padStart(3, "0")}`;

          const portraitSlot = document.createElement("div");
          portraitSlot.style.width = "36px";
          portraitSlot.style.height = "36px";
          portraitSlot.style.display = "inline-flex";
          portraitSlot.style.alignItems = "center";
          portraitSlot.style.justifyContent = "center";
          portraitSlot.dataset.dex = String(dex);
          portraitSlot.dataset.shiny = caughtShiny ? "1" : "0";
          portraitSlot.dataset.seen = seen ? "1" : "0";
          observer.observe(portraitSlot);

          const name = document.createElement("div");
          name.style.fontSize = "10px";
          name.style.color = seen ? "#fff" : "#7d8aa6";
          name.style.maxWidth = "100%";
          name.style.overflow = "hidden";
          name.style.textOverflow = "ellipsis";
          name.style.whiteSpace = "nowrap";
          name.textContent = seen ? mon.name : "???";

          card.append(num, portraitSlot, name);
          card.addEventListener("click", () => {
            selectedDex = dex;
            showShiny = false;
            renderAll();
          });

          grid.append(card);
        }
      };

      const renderAll = () => {
        renderGroupBanner();
        renderGrid();
        renderDetails();
      };

      eggFilterSelect.addEventListener("change", () => {
        applyEggGroupFilter(eggFilterSelect.value);
      });

      searchInput.addEventListener("input", () => {
        searchQuery = searchInput.value;
        renderGrid();
      });

      split.append(gridPanel, detailsPanel);
      body.append(split);
      renderGenTabs();
      renderAll();
    }
  );
}
