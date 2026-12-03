import { gameDb } from "../../core/GameDatabase";
import { playerData } from "../../core/PlayerData";
import {
  getKantoMaps,
  isNoCaptureBattle,
  stageKey,
  type MapStageDef,
  type StageDifficulty,
} from "../../data/kantoMaps";
import { createArenaScaledSprite, createPmdPortrait } from "../spriteThumb";
import { openModalOverlay } from "./modalUtils";

function formatRequirementStage(reqKey: string): string {
  for (const m of getKantoMaps()) {
    for (const d of m.difficulties) {
      if (stageKey(m.id, d.difficulty) === reqKey) {
        return `${m.name}${m.difficulties.length > 1 ? ` (Dif. ${d.label})` : ""}`;
      }
    }
  }
  return reqKey;
}

function getRarityStyle(pct: number): { color: string; label: string } {
  if (pct >= 33) return { color: "#2ebf6b", label: "Comum" };
  if (pct >= 20) return { color: "#338cd9", label: "Incomum" };
  if (pct >= 10) return { color: "#9b59b6", label: "Raro" };
  return { color: "#f5c221", label: "Super Raro" };
}

function getHighestCompletedDiff(map: MapStageDef): number {
  let highest = 0;
  for (const d of map.difficulties) {
    if (playerData.mapCleared[stageKey(map.id, d.difficulty)]) {
      highest = Math.max(highest, d.difficulty);
    }
  }
  return highest;
}

function isDifficultyUnlocked(
  map: MapStageDef,
  diff: StageDifficulty,
  idx: number,
  highestCompleted: number
): boolean {
  if (!playerData.isMapUnlocked(map.requirementStageKey)) return false;
  if (idx === 0) return true;
  if (playerData.mapCleared[stageKey(map.id, diff.difficulty)]) return true;
  return diff.difficulty <= highestCompleted + 1;
}

function getDefaultDifficultyForMap(map: MapStageDef): number {
  if (map.difficulties.length === 0) return 1;
  const highest = getHighestCompletedDiff(map);
  const lastDiff = map.difficulties[map.difficulties.length - 1].difficulty;
  const target = Math.min(highest + 1, lastDiff);
  const exact = map.difficulties.find((d) => d.difficulty === target);
  if (exact) return exact.difficulty;
  // Fallback to highest unlocked difficulty in array
  let chosen = map.difficulties[0].difficulty;
  map.difficulties.forEach((d, idx) => {
    if (isDifficultyUnlocked(map, d, idx, highest)) {
      chosen = d.difficulty;
    }
  });
  return chosen;
}

function openLockedMapNotice(map: MapStageDef): void {
  const reqText = map.requirementStageKey
    ? formatRequirementStage(map.requirementStageKey)
    : "etapa anterior";
  openModalOverlay("Mapa Bloqueado", (warnBody, closeWarn) => {
    const msg = document.createElement("div");
    msg.className = "sub-panel";
    msg.style.fontSize = "14px";
    msg.style.color = "#e6ecf7";
    msg.style.textAlign = "center";
    msg.textContent = `Vença ${reqText} para desbloquear ${map.name}!`;

    const btnRow = document.createElement("div");
    btnRow.style.display = "flex";
    btnRow.style.justifyContent = "center";

    const okBtn = document.createElement("button");
    okBtn.className = "btn btn-primary";
    okBtn.textContent = "OK";
    okBtn.style.minWidth = "110px";
    okBtn.addEventListener("click", closeWarn);

    btnRow.append(okBtn);
    warnBody.append(msg, btnRow);
  });
}

export function openMapSelectorModal(
  onSelectStage: (mapId: string, difficulty: number) => void
): void {
  openModalOverlay("Selecionar Mapa de Kanto", (body, close, overlay) => {
    const card = overlay.querySelector(".modal-card");
    card?.classList.add("modal-card-wide");
    body.style.overflow = "hidden";

    const maps = getKantoMaps().filter((m) => m.id !== "tutorial" && !m.hiddenInMapSelector);
    if (maps.length === 0) {
      const empty = document.createElement("div");
      empty.className = "sub-panel";
      empty.textContent = "Nenhum mapa encontrado.";
      body.append(empty);
      return;
    }

    let filterGen: number | "all" = "all";

    let selectedMap: MapStageDef =
      maps.find(
        (m) => m.id === playerData.currentMapId && playerData.isMapUnlocked(m.requirementStageKey)
      ) ??
      [...maps].reverse().find((m) => playerData.isMapUnlocked(m.requirementStageKey)) ??
      maps[0];

    const highestInit = getHighestCompletedDiff(selectedMap);
    const currentDiffObj = selectedMap.difficulties.find(
      (d) => d.difficulty === playerData.currentDifficulty
    );
    const currentDiffIdx = currentDiffObj ? selectedMap.difficulties.indexOf(currentDiffObj) : -1;
    let selectedDiff =
      selectedMap.id === playerData.currentMapId &&
      currentDiffObj &&
      isDifficultyUnlocked(selectedMap, currentDiffObj, currentDiffIdx, highestInit)
        ? currentDiffObj.difficulty
        : getDefaultDifficultyForMap(selectedMap);

    const layout = document.createElement("div");
    layout.className = "map-selector-layout";

    // Left column: live stage preview
    const previewCol = document.createElement("div");
    previewCol.className = "map-preview-col";

    const previewHeader = document.createElement("div");
    previewHeader.className = "map-preview-header";

    const stageViewport = document.createElement("div");
    stageViewport.className = "map-stage-viewport";

    previewCol.append(previewHeader, stageViewport);

    // Right column: scrollable map list + Voltar / Confirmar
    const listCol = document.createElement("div");
    listCol.className = "map-list-col";

    const listHeader = document.createElement("div");
    listHeader.style.fontSize = "13px";
    listHeader.style.color = "#f5c221";
    listHeader.style.fontWeight = "800";
    listHeader.textContent = "Mapas das Regiões";

    const genFilterRow = document.createElement("div");
    genFilterRow.style.display = "flex";
    genFilterRow.style.flexWrap = "wrap";
    genFilterRow.style.gap = "4px";

    const listScroll = document.createElement("div");
    listScroll.className = "map-list-scroll";

    const actionsRow = document.createElement("div");
    actionsRow.className = "map-list-actions";

    const backBtn = document.createElement("button");
    backBtn.className = "btn btn-secondary";
    backBtn.textContent = "Voltar";
    backBtn.addEventListener("click", close);

    const confirmBtn = document.createElement("button");
    confirmBtn.className = "btn btn-primary";
    confirmBtn.textContent = "Confirmar";
    confirmBtn.addEventListener("click", () => {
      if (!selectedMap || selectedMap.difficulties.length === 0) return;
      close();
      onSelectStage(selectedMap.id, selectedDiff);
    });

    actionsRow.append(backBtn, confirmBtn);
    listCol.append(listHeader, genFilterRow, listScroll, actionsRow);

    layout.append(previewCol, listCol);
    body.append(layout);

    let activeScrollBtn: HTMLButtonElement | null = null;

    const renderPreview = () => {
      previewHeader.innerHTML = "";
      stageViewport.innerHTML = "";

      const diff =
        selectedMap.difficulties.find((d) => d.difficulty === selectedDiff) ??
        selectedMap.difficulties[0];
      if (!diff) {
        confirmBtn.disabled = true;
        return;
      }
      confirmBtn.disabled = !playerData.isMapUnlocked(selectedMap.requirementStageKey);

      const titleLeft = document.createElement("div");
      titleLeft.style.display = "flex";
      titleLeft.style.alignItems = "center";
      titleLeft.style.gap = "8px";
      titleLeft.style.flexWrap = "wrap";

      if (selectedMap.isGym) {
        const gymBadge = document.createElement("span");
        gymBadge.className = "type-badge";
        gymBadge.style.background = "#d49b1a";
        gymBadge.style.color = "#111";
        gymBadge.textContent = "GYM";
        titleLeft.append(gymBadge);
      }

      const mapTitle = document.createElement("div");
      mapTitle.style.fontSize = "16px";
      mapTitle.style.fontWeight = "800";
      mapTitle.style.color = selectedMap.isGym ? "#f5c221" : "#ffffff";
      mapTitle.textContent = `${selectedMap.name} — Dif. ${diff.label}`;
      titleLeft.append(mapTitle);

      previewHeader.append(titleLeft);

      // Canvas box with exact grid aspect ratio (typically 15/11)
      const gridW = diff.gridWidth || 15;
      const gridH = diff.gridHeight || 11;

      const canvasBox = document.createElement("div");
      canvasBox.className = "map-stage-canvas-box";
      canvasBox.style.aspectRatio = `${gridW} / ${gridH}`;

      // Fit cleanly inside stageViewport regardless of whether container is wider or taller than 15:11
      const syncBoxFit = () => {
        const vw = stageViewport.clientWidth - 8;
        const vh = stageViewport.clientHeight - 8;
        if (vw <= 0 || vh <= 0) return;
        const ratio = gridW / gridH;
        if (vw / vh > ratio) {
          canvasBox.style.height = "100%";
          canvasBox.style.width = `${Math.floor(vh * ratio)}px`;
        } else {
          canvasBox.style.width = "100%";
          canvasBox.style.height = `${Math.floor(vw / ratio)}px`;
        }
      };

      const bgImg = document.createElement("img");
      bgImg.className = "map-stage-bg";
      bgImg.src = diff.image.startsWith("data:") ? diff.image : `./assets/${diff.image}`;
      bgImg.alt = `${selectedMap.name} ${diff.label}`;

      const gridOverlay = document.createElement("div");
      gridOverlay.className = "map-stage-grid-overlay";
      gridOverlay.style.backgroundSize = `${100 / gridW}% ${100 / gridH}%`;

      canvasBox.append(bgImg, gridOverlay);

      // Render preset enemies directly at their exact tile coordinates
      for (const preset of diff.presetEnemies) {
        const marker = document.createElement("div");
        marker.className = "map-preview-marker";
        marker.style.left = `${((preset.x + 0.5) / gridW) * 100}%`;
        marker.style.top = `${((preset.y + 0.5) / gridH) * 100}%`;
        marker.style.width = `${(1 / gridW) * 100}%`;
        marker.style.height = `${(1 / gridH) * 100}%`;

        const isWildHidden =
          !isNoCaptureBattle(selectedMap) &&
          !preset.isBoss &&
          !preset.isFixed &&
          diff.encounters.length > 0;
        if (isWildHidden) {
          const qm = document.createElement("img");
          qm.src = "./assets/ui/question_mark.webp";
          qm.alt = "?";
          qm.className = "map-preview-qmark";
          qm.title = "Encontro selvagem aleatório";
          marker.append(qm);
        } else {
          const speciesName = gameDb.getPokemon(preset.dexId)?.name ?? `#${preset.dexId}`;
          marker.title = `${preset.isBoss ? "[BOSS] " : ""}${speciesName} Lv.${preset.level}`;

          const scaledSprite = createArenaScaledSprite(
            preset.dexId,
            false,
            gridW,
            gridH,
            preset.isBoss
          );

          if (preset.isBoss) {
            const crown = document.createElement("img");
            crown.src = "./assets/ui/crown.png";
            crown.alt = "Boss";
            crown.className = "map-preview-boss-crown";
            marker.append(crown);
          }

          const tag = document.createElement("div");
          tag.className = "map-preview-enemy-tag";
          if (preset.isBoss) tag.style.borderColor = "#f5c221";
          tag.textContent = `${speciesName} Lv.${preset.level}`;

          marker.append(scaledSprite, tag);
        }

        canvasBox.append(marker);
      }

      // Top-left overlay: Best time (when cleared) & enemy summary
      const topLeft = document.createElement("div");
      topLeft.className = "map-overlay-top-left";

      const curStageKey = stageKey(selectedMap.id, diff.difficulty);
      const isCleared = Boolean(playerData.mapCleared[curStageKey]);
      const bestTime = playerData.mapBestTimes[curStageKey];

      if (isCleared && bestTime !== undefined) {
        const bestPill = document.createElement("div");
        bestPill.className = "map-overlay-pill";
        bestPill.style.color = "#f5c221";
        bestPill.textContent = `Melhor Tempo: ${bestTime.toFixed(2)}s`;
        topLeft.append(bestPill);
      }

      const infoPill = document.createElement("div");
      infoPill.className = "map-overlay-pill";
      const kindLabel = selectedMap.isGym
        ? "Ginásio"
        : selectedMap.isTrainerBattle
          ? "Batalha de Treinadores"
          : diff.encounters.length > 0
            ? "Rota Selvagem"
            : "Batalha Fixa";
      infoPill.textContent = `${kindLabel} • ${diff.presetEnemies.length} inimigo(s)`;
      topLeft.append(infoPill);

      // Bottom-right overlay: Wild Encounters (%) + Difficulty Selector buttons
      const bottomRight = document.createElement("div");
      bottomRight.className = "map-overlay-bottom-right";

      if (!isNoCaptureBattle(selectedMap) && diff.encounters.length > 0) {
        const encPanel = document.createElement("div");
        encPanel.className = "wild-encounters-panel";

        const encHeader = document.createElement("div");
        encHeader.style.fontSize = "12px";
        encHeader.style.fontWeight = "800";
        encHeader.style.color = "#f5c221";
        encHeader.style.textShadow = "1px 1px 0 #000";
        encHeader.textContent = "Encontros Selvagens";

        const encRow = document.createElement("div");
        encRow.className = "wild-encounters-row";

        const randomEncs = diff.encounters.filter((e) => e.kind === "random" && !e.isBoss);
        const weightSource = randomEncs.length > 0 ? randomEncs : diff.encounters;
        const totalWeight = weightSource.reduce((acc, e) => acc + e.chance, 0);

        const dedup = new Map<number, { chanceSum: number; lvlMin: number; lvlMax: number }>();
        for (const enc of diff.encounters) {
          const prev = dedup.get(enc.dexId);
          if (!prev) {
            dedup.set(enc.dexId, {
              chanceSum: enc.chance,
              lvlMin: enc.lvlMin,
              lvlMax: enc.lvlMax,
            });
          } else {
            prev.chanceSum += enc.chance;
            prev.lvlMin = Math.min(prev.lvlMin, enc.lvlMin);
            prev.lvlMax = Math.max(prev.lvlMax, enc.lvlMax);
          }
        }

        const sorted = Array.from(dedup.entries())
          .map(([dexId, agg]) => ({
            dexId,
            pct: totalWeight > 0 ? (agg.chanceSum / totalWeight) * 100 : 100,
            lvlMin: agg.lvlMin,
            lvlMax: agg.lvlMax,
          }))
          .sort((a, b) => b.pct - a.pct);

        for (const item of sorted) {
          const rar = getRarityStyle(item.pct);
          const isSeen = playerData.pokedexSeen.has(item.dexId);
          const speciesName = gameDb.getPokemon(item.dexId)?.name ?? `#${item.dexId}`;

          const slot = document.createElement("div");
          slot.className = "wild-encounter-slot";
          const lvlText =
            item.lvlMin === item.lvlMax ? `Lv.${item.lvlMin}` : `Lv.${item.lvlMin}-${item.lvlMax}`;
          slot.title = `${isSeen ? speciesName : "???"} • ${rar.label} (${item.pct.toFixed(1)}%) • ${lvlText}`;

          const box = document.createElement("div");
          box.className = "wild-encounter-box";
          box.style.border = `2px solid ${rar.color}`;

          const portrait = createPmdPortrait(item.dexId, false, 36);
          if (!isSeen) {
            portrait.style.filter = "brightness(0)";
          }
          box.append(portrait);

          const pctLbl = document.createElement("div");
          pctLbl.style.fontSize = "11px";
          pctLbl.style.fontWeight = "800";
          pctLbl.style.color = "#ffffff";
          pctLbl.style.textShadow = "1px 1px 0 #000";
          const roundedInt = Math.abs(item.pct - Math.round(item.pct)) < 0.05;
          pctLbl.textContent = roundedInt ? `${Math.round(item.pct)}%` : `${item.pct.toFixed(1)}%`;

          const lvlLbl = document.createElement("div");
          lvlLbl.style.fontSize = "9px";
          lvlLbl.style.color = "#d8e0ef";
          lvlLbl.style.textShadow = "1px 1px 0 #000";
          lvlLbl.textContent = lvlText;

          slot.append(box, pctLbl, lvlLbl);
          encRow.append(slot);
        }

        encPanel.append(encHeader, encRow);
        bottomRight.append(encPanel);
      }

      // Difficulty buttons inside bottom-right overlay
      const diffRow = document.createElement("div");
      diffRow.className = "map-diff-row";

      const highestCompleted = getHighestCompletedDiff(selectedMap);
      selectedMap.difficulties.forEach((d, idx) => {
        const diffUnlocked = isDifficultyUnlocked(selectedMap, d, idx, highestCompleted);
        const diffCleared = Boolean(playerData.mapCleared[stageKey(selectedMap.id, d.difficulty)]);

        const btn = document.createElement("button");
        btn.className = `map-diff-btn${d.difficulty === diff.difficulty ? " selected" : ""}`;
        btn.style.background = !diffUnlocked
          ? "#1c2b2e"
          : diffCleared
            ? "#27ae60"
            : "#167d7f";
        btn.disabled = !diffUnlocked;

        if (!diffUnlocked) {
          const lock = document.createElement("img");
          lock.src = "./assets/ui/lock.png";
          lock.alt = "Bloqueado";
          lock.style.width = "18px";
          lock.style.height = "18px";
          lock.style.objectFit = "contain";
          btn.append(lock);
          btn.title = "Vença a dificuldade anterior para desbloquear";
        } else {
          btn.textContent = `Dif. ${d.label}`;
          btn.addEventListener("click", () => {
            selectedDiff = d.difficulty;
            renderPreview();
          });
        }

        diffRow.append(btn);
      });

      bottomRight.append(diffRow);
      canvasBox.append(topLeft, bottomRight);
      stageViewport.append(canvasBox);
      requestAnimationFrame(syncBoxFit);
    };

    const renderGenFilter = () => {
      genFilterRow.innerHTML = "";
      const options: Array<{ id: number | "all"; label: string }> = [
        { id: "all", label: "Todas" },
        { id: 1, label: "G1" },
        { id: 2, label: "G2" },
        { id: 3, label: "G3" },
        { id: 4, label: "G4" },
        { id: 5, label: "G5" },
      ];
      for (const opt of options) {
        const count =
          opt.id === "all" ? maps.length : maps.filter((m) => (m.gen || 1) === opt.id).length;
        const btn = document.createElement("button");
        btn.className = `tab-pill ${filterGen === opt.id ? "active" : ""}`;
        btn.style.fontSize = "10px";
        btn.style.padding = "3px 7px";
        btn.textContent = opt.id === "all" ? `Todas (${count})` : `${opt.label}${count > 0 ? "" : "·0"}`;
        btn.disabled = opt.id !== "all" && count === 0;
        btn.addEventListener("click", () => {
          filterGen = opt.id;
          renderGenFilter();
          renderMapList();
        });
        genFilterRow.append(btn);
      }
    };

    const renderMapList = () => {
      listScroll.innerHTML = "";
      activeScrollBtn = null;

      for (const map of maps) {
        if (filterGen !== "all" && (map.gen || 1) !== filterGen) continue;
        const unlocked = playerData.isMapUnlocked(map.requirementStageKey);
        const clearedCount = map.difficulties.filter((d) =>
          Boolean(playerData.mapCleared[stageKey(map.id, d.difficulty)])
        ).length;
        const totalDiffs = map.difficulties.length;

        const statusBg = !unlocked
          ? "#1e2736"
          : clearedCount >= totalDiffs && totalDiffs > 0
            ? "#27ae60"
            : clearedCount > 0
              ? "#d35400"
              : "#167d7f";

        const btn = document.createElement("button");
        const isSelected = map.id === selectedMap.id;
        btn.className = `map-list-item${isSelected ? " selected" : ""}`;
        btn.style.background = statusBg;
        if (!unlocked) btn.style.opacity = "0.65";

        const nameSpan = document.createElement("span");
        const genPrefix = map.gen && map.gen > 1 ? `[G${map.gen}] ` : "";
        nameSpan.textContent = `${genPrefix}${map.isGym ? "[GYM] " : ""}${map.name}`;

        const rightSpan = document.createElement("span");
        rightSpan.style.display = "inline-flex";
        rightSpan.style.alignItems = "center";
        rightSpan.style.gap = "4px";
        rightSpan.style.fontSize = "11px";

        if (!unlocked) {
          const lock = document.createElement("img");
          lock.src = "./assets/ui/lock.png";
          lock.alt = "Bloqueado";
          lock.style.width = "16px";
          lock.style.height = "16px";
          lock.style.objectFit = "contain";
          rightSpan.append(lock);
          btn.title = `Bloqueado — vença ${formatRequirementStage(map.requirementStageKey ?? "")}`;
        } else {
          rightSpan.style.opacity = "0.9";
          rightSpan.textContent = `${clearedCount}/${totalDiffs}`;
        }

        btn.append(nameSpan, rightSpan);

        btn.addEventListener("click", () => {
          if (!unlocked) {
            openLockedMapNotice(map);
            return;
          }
          selectedMap = map;
          selectedDiff = getDefaultDifficultyForMap(map);
          renderMapList();
          renderPreview();
        });

        if (isSelected) {
          activeScrollBtn = btn;
        }
        listScroll.append(btn);
      }
    };

    renderGenFilter();
    renderMapList();
    renderPreview();

    requestAnimationFrame(() => {
      activeScrollBtn?.scrollIntoView({ block: "center" });
    });
  });
}
