import { gameDb } from "../../core/GameDatabase";
import { playerData } from "../../core/PlayerData";
import { PokemonInstance } from "../../core/PokemonInstance";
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

function formatShortDiffLabel(d: StageDifficulty): string {
  const trimmed = d.label.trim();
  if (/^tutorial/i.test(trimmed)) return "Tutorial";
  const m = trimmed.match(/^(\d+)/);
  return m ? `Dif. ${m[1]}` : `Dif. ${d.difficulty}`;
}

interface RegionDef {
  gen: number;
  name: string;
  bannerImage: string;
  accentColor: string;
}

const REGION_DEFS: RegionDef[] = [
  {
    gen: 1,
    name: "Kanto",
    bannerImage: "./assets/ui/regions/kanto.webp",
    accentColor: "#f5c221",
  },
  {
    gen: 2,
    name: "Johto",
    bannerImage: "./assets/ui/regions/johto.webp",
    accentColor: "#38bdf8",
  },
  {
    gen: 3,
    name: "Hoenn",
    bannerImage: "./assets/ui/regions/hoenn.webp",
    accentColor: "#2ebf6b",
  },
  {
    gen: 4,
    name: "Sinnoh",
    bannerImage: "./assets/ui/regions/sinnoh.webp",
    accentColor: "#a78bfa",
  },
  {
    gen: 5,
    name: "Unova",
    bannerImage: "./assets/ui/regions/unova.webp",
    accentColor: "#f472b6",
  },
];

const GEN_ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];

export function openMapSelectorModal(
  onSelectStage: (mapId: string, difficulty: number) => void
): void {
  openModalOverlay("Selecionar Mapa", (body, close, overlay) => {
    const card = overlay.querySelector(".modal-card");
    card?.classList.add("modal-card-wide", "map-selector-modal");
    body.style.overflow = "hidden";

    const maps = getKantoMaps().filter((m) => m.id !== "tutorial" && !m.hiddenInMapSelector);
    if (maps.length === 0) {
      const empty = document.createElement("div");
      empty.className = "sub-panel";
      empty.textContent = "Nenhum mapa encontrado.";
      body.append(empty);
      return;
    }

    let selectedMap: MapStageDef =
      maps.find(
        (m) => m.id === playerData.currentMapId && playerData.isMapUnlocked(m.requirementStageKey)
      ) ??
      [...maps].reverse().find((m) => playerData.isMapUnlocked(m.requirementStageKey)) ??
      maps[0];

    let selectedRegionGen = selectedMap.gen || 1;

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

    // View 1: Region selector submenu
    const regionsView = document.createElement("div");
    regionsView.className = "map-regions-view";

    const regionsHeader = document.createElement("div");
    regionsHeader.className = "map-regions-header";

    const regionsTitle = document.createElement("div");
    regionsTitle.className = "map-regions-title";
    regionsTitle.textContent = "Selecionar Região";

    const regionsSub = document.createElement("div");
    regionsSub.className = "map-regions-sub";
    regionsSub.textContent = "Escolha uma região para explorar suas rotas e ginásios";

    regionsHeader.append(regionsTitle, regionsSub);

    const regionsGrid = document.createElement("div");
    regionsGrid.className = "map-regions-grid";

    const regionsFooter = document.createElement("div");
    regionsFooter.className = "map-regions-footer";

    const regionsCloseBtn = document.createElement("button");
    regionsCloseBtn.type = "button";
    regionsCloseBtn.className = "btn btn-secondary";
    regionsCloseBtn.textContent = "Voltar";
    regionsCloseBtn.addEventListener("click", close);

    const regionsContinueBtn = document.createElement("button");
    regionsContinueBtn.type = "button";
    regionsContinueBtn.className = "btn btn-primary";
    regionsContinueBtn.textContent = `Continuar (${selectedMap.name})`;

    regionsFooter.append(regionsCloseBtn, regionsContinueBtn);
    regionsView.append(regionsHeader, regionsGrid, regionsFooter);

    // View 2: Selected region maps + preview
    const layout = document.createElement("div");
    layout.className = "map-selector-layout";
    layout.style.display = "none";

    // Left main area: header (title + diff pills) + split (unobstructed map | encounters/enemies)
    const previewCol = document.createElement("div");
    previewCol.className = "map-preview-col";

    const previewHeader = document.createElement("div");
    previewHeader.className = "map-preview-header";

    const stageSplit = document.createElement("div");
    stageSplit.className = "map-stage-split";

    const stageViewport = document.createElement("div");
    stageViewport.className = "map-stage-viewport";

    const encountersCol = document.createElement("div");
    encountersCol.className = "map-encounters-col";

    stageSplit.append(stageViewport, encountersCol);
    previewCol.append(previewHeader, stageSplit);

    // Right column: compact region bar + scrollable map list + Voltar / Confirmar
    const listCol = document.createElement("div");
    listCol.className = "map-list-col";

    const regionBar = document.createElement("div");
    regionBar.className = "map-region-bar";

    const backRegionsBtn = document.createElement("button");
    backRegionsBtn.type = "button";
    backRegionsBtn.className = "tab-pill map-back-regions-btn";
    backRegionsBtn.textContent = "← Regiões";

    const regionBarBadge = document.createElement("div");
    regionBarBadge.className = "map-region-bar-badge";

    regionBar.append(backRegionsBtn, regionBarBadge);

    const listScroll = document.createElement("div");
    listScroll.className = "map-list-scroll";

    const actionsRow = document.createElement("div");
    actionsRow.className = "map-list-actions";

    const backBtn = document.createElement("button");
    backBtn.type = "button";
    backBtn.className = "btn btn-secondary";
    backBtn.textContent = "Voltar";
    backBtn.addEventListener("click", close);

    const confirmBtn = document.createElement("button");
    confirmBtn.type = "button";
    confirmBtn.className = "btn btn-primary";
    confirmBtn.textContent = "Confirmar";
    confirmBtn.addEventListener("click", () => {
      if (!selectedMap || selectedMap.difficulties.length === 0) return;
      close();
      onSelectStage(selectedMap.id, selectedDiff);
    });

    actionsRow.append(backBtn, confirmBtn);
    listCol.append(regionBar, listScroll, actionsRow);

    layout.append(previewCol, listCol);
    body.append(regionsView, layout);

    let activeScrollBtn: HTMLButtonElement | null = null;
    let activeResizeObserver: ResizeObserver | null = null;

    const renderPreview = () => {
      activeResizeObserver?.disconnect();
      activeResizeObserver = null;
      previewHeader.innerHTML = "";
      stageViewport.innerHTML = "";
      encountersCol.innerHTML = "";

      const diff =
        selectedMap.difficulties.find((d) => d.difficulty === selectedDiff) ??
        selectedMap.difficulties[0];
      if (!diff) {
        confirmBtn.disabled = true;
        return;
      }
      confirmBtn.disabled = !playerData.isMapUnlocked(selectedMap.requirementStageKey);

      const curStageKey = stageKey(selectedMap.id, diff.difficulty);
      const isCleared = Boolean(playerData.mapCleared[curStageKey]);
      const bestTime = playerData.mapBestTimes[curStageKey];

      // 1. Header top row: Map name + active difficulty level range + best time badge
      const titleRow = document.createElement("div");
      titleRow.className = "map-preview-title-row";

      const titleLeft = document.createElement("div");
      titleLeft.className = "map-preview-title-left";

      if (selectedMap.isGym) {
        const gymBadge = document.createElement("span");
        gymBadge.className = "type-badge";
        gymBadge.style.background = "#d49b1a";
        gymBadge.style.color = "#111";
        gymBadge.textContent = "GYM";
        titleLeft.append(gymBadge);
      }

      const mapTitle = document.createElement("div");
      mapTitle.className = "map-preview-title-text";
      mapTitle.style.color = selectedMap.isGym ? "#f5c221" : "#ffffff";
      mapTitle.textContent = `${selectedMap.name} — Dif. ${diff.label}`;
      titleLeft.append(mapTitle);

      titleRow.append(titleLeft);

      if (isCleared && bestTime !== undefined) {
        const bestBadge = document.createElement("div");
        bestBadge.className = "map-best-time-badge";
        bestBadge.textContent = `Melhor Tempo: ${bestTime.toFixed(2)}s`;
        titleRow.append(bestBadge);
      }

      // 2. Compact horizontal difficulty pills row (outside the map!)
      const diffRow = document.createElement("div");
      diffRow.className = "map-diff-row";

      const highestCompleted = getHighestCompletedDiff(selectedMap);
      selectedMap.difficulties.forEach((d, idx) => {
        const diffUnlocked = isDifficultyUnlocked(selectedMap, d, idx, highestCompleted);
        const diffCleared = Boolean(playerData.mapCleared[stageKey(selectedMap.id, d.difficulty)]);
        const isSelected = d.difficulty === diff.difficulty;

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = [
          "tab-pill",
          "map-diff-pill",
          isSelected ? "active" : "",
          diffCleared ? "is-cleared" : "",
          !diffUnlocked ? "is-locked" : "",
        ]
          .filter(Boolean)
          .join(" ");
        btn.disabled = !diffUnlocked;

        if (!diffUnlocked) {
          const lock = document.createElement("img");
          lock.src = "./assets/ui/lock.png";
          lock.alt = "Bloqueado";
          lock.className = "map-diff-lock-icon";

          const lbl = document.createElement("span");
          lbl.textContent = formatShortDiffLabel(d);

          btn.append(lock, lbl);
          btn.title = `Vença a dificuldade anterior para desbloquear (${d.label})`;
        } else {
          btn.title = `Dif. ${d.label}`;
          btn.textContent = diffCleared
            ? `✓ ${formatShortDiffLabel(d)}`
            : formatShortDiffLabel(d);
          btn.addEventListener("click", () => {
            selectedDiff = d.difficulty;
            renderPreview();
          });
        }

        diffRow.append(btn);
      });

      previewHeader.append(titleRow, diffRow);

      // 3. Unobstructed map canvas box with exact grid aspect ratio (typically 15/11)
      const gridW = diff.gridWidth || 17;
      const gridH = diff.gridHeight || 11;
      const worldW = gridW * 32;
      const worldH = gridH * 32;

      const canvasBox = document.createElement("div");
      canvasBox.className = "map-stage-canvas-box";
      canvasBox.style.aspectRatio = `${gridW} / ${gridH}`;

      const syncBoxFit = () => {
        const vw = stageViewport.clientWidth;
        const vh = stageViewport.clientHeight;
        if (vw <= 0 || vh <= 0) return;
        const ratio = gridW / gridH;
        if (vw / vh > ratio) {
          const h = Math.floor(vh);
          canvasBox.style.height = `${h}px`;
          canvasBox.style.width = `${Math.floor(h * ratio)}px`;
        } else {
          const w = Math.floor(vw);
          canvasBox.style.width = `${w}px`;
          canvasBox.style.height = `${Math.floor(w / ratio)}px`;
        }
      };

      const bgImg = document.createElement("img");
      bgImg.className = "map-stage-bg";
      bgImg.src = diff.image.startsWith("data:") ? diff.image : `./assets/${diff.image}`;
      bgImg.alt = `${selectedMap.name} ${diff.label}`;

      canvasBox.append(bgImg);

      const hudLayer = document.createElement("div");
      hudLayer.className = "arena-hud-layer";
      canvasBox.append(hudLayer);

      const kindLabel = selectedMap.isGym
        ? "Ginásio"
        : selectedMap.isTrainerBattle
          ? "Batalha de Treinadores"
          : diff.encounters.length > 0
            ? "Rota Selvagem"
            : "Batalha Fixa";
      const enemyCount = diff.presetEnemies.length;
      const modePill = document.createElement("div");
      modePill.className = "map-overlay-pill";
      modePill.textContent = `${kindLabel} • ${enemyCount} ${enemyCount === 1 ? "inimigo" : "inimigos"}`;
      titleLeft.append(modePill);

      for (const preset of diff.presetEnemies) {
        const xPct = ((preset.x * 32 + 16) / worldW) * 100;
        const yCenterPct = ((preset.y * 32 + 16) / worldH) * 100;

        const isWildHidden =
          !isNoCaptureBattle(selectedMap) &&
          !preset.isBoss &&
          !preset.isFixed &&
          diff.encounters.length > 0;
        if (isWildHidden) {
          const qm = document.createElement("div");
          qm.className = "unit-qmark";
          qm.title = "Encontro selvagem aleatório";
          qm.innerHTML = `<img src="./assets/ui/question_mark.webp" alt="?" />`;
          qm.style.left = `${xPct}%`;
          qm.style.top = `${yCenterPct}%`;
          qm.style.width = `${(1 / gridW) * 100}%`;
          qm.style.height = `${(1 / gridH) * 100}%`;
          hudLayer.append(qm);
          continue;
        }

        const marker = document.createElement("div");
        marker.className = "map-preview-marker";
        marker.style.left = `${xPct}%`;
        marker.style.top = `${yCenterPct}%`;
        marker.style.width = `${(1 / gridW) * 100}%`;
        marker.style.height = `${(1 / gridH) * 100}%`;
        marker.style.zIndex = String(10 + preset.y);

        const species = gameDb.getPokemon(preset.dexId);
        const speciesName = species?.name ?? `#${preset.dexId}`;
        marker.title = `${preset.isBoss ? "[BOSS] " : ""}${speciesName} Lv.${preset.level}`;

        const unitGen = Math.max(1, selectedMap.gen || 1);
        const badgeGen = Math.min(5, unitGen);

        const hud = document.createElement("div");
        hud.className = `unit-hud is-enemy${preset.isBoss ? " is-boss" : ""}`;
        hud.style.left = `${xPct}%`;
        hud.style.top = `${((preset.y * 32 + 16 - 40) / worldH) * 100}%`;

        if (preset.isBoss) {
          const crownRow = document.createElement("div");
          crownRow.className = "unit-boss-crown-row";
          crownRow.innerHTML = `<img src="./assets/ui/crown.png" class="unit-boss-crown" alt="Boss" /><span class="unit-boss-pill">BOSS</span>`;
          hud.append(crownRow);
        }

        const header = document.createElement("div");
        header.className = "unit-hud-header";
        const genBadge = document.createElement("span");
        genBadge.className = `unit-gen-badge gen-${badgeGen}`;
        genBadge.textContent = GEN_ROMAN[unitGen - 1] ?? `G${unitGen}`;
        const nameSpan = document.createElement("span");
        nameSpan.className = "unit-name";
        nameSpan.textContent = speciesName;
        const lvlSpan = document.createElement("span");
        lvlSpan.className = "unit-lvl-badge";
        lvlSpan.textContent = `Lv.${preset.level}`;
        header.append(genBadge, nameSpan, lvlSpan);

        const track = document.createElement("div");
        track.className = "unit-hp-track";
        const ghost = document.createElement("div");
        ghost.className = "unit-hp-ghost";
        ghost.style.width = "100%";
        const fill = document.createElement("div");
        fill.className = `unit-hp-fill ${preset.isBoss ? "boss" : "enemy"}`;
        fill.style.width = "100%";
        track.append(ghost, fill);

        if (preset.isBoss) {
          const hpText = document.createElement("div");
          hpText.className = "unit-hp-text";
          const maxHp = PokemonInstance.create(gameDb, preset.dexId, preset.level, {
            isAlly: false,
            isBoss: true,
            gen: unitGen,
          }).getCalculatedStats(gameDb).hp;
          hpText.textContent = `${Math.round(maxHp)}/${Math.round(maxHp)}`;
          track.append(hpText);
        }

        const energyWrap = document.createElement("div");
        energyWrap.className = "unit-energy-wrap";
        const energyTrack = document.createElement("div");
        energyTrack.className = "unit-energy-track";
        const energyFill = document.createElement("div");
        energyFill.className = "unit-energy-fill";
        energyTrack.append(energyFill);
        energyWrap.append(energyTrack);

        const barsWrap = document.createElement("div");
        barsWrap.className = "unit-bars-wrap";
        barsWrap.append(track, energyWrap);
        hud.append(header, barsWrap);
        hudLayer.append(hud);

        const scaledSprite = createArenaScaledSprite(
          preset.dexId,
          false,
          gridW,
          gridH,
          preset.isBoss,
          (hudOffsetY) => {
            hud.style.top = `${((preset.y * 32 + 16 - hudOffsetY) / worldH) * 100}%`;
          }
        );
        marker.append(scaledSprite);
        canvasBox.append(marker);
      }

      stageViewport.append(canvasBox);

      // 4. Side info column: Wild Encounters (for wild routes) or Preset Enemies (for Gyms / Trainers)
      const hasWildEncounters = !isNoCaptureBattle(selectedMap) && diff.encounters.length > 0;

      const encHeader = document.createElement("div");
      encHeader.className = "map-encounters-header";

      const encTitle = document.createElement("span");
      encTitle.className = "map-encounters-title";

      const encCount = document.createElement("span");
      encCount.className = "map-encounters-count";

      const encList = document.createElement("div");
      encList.className = "map-encounters-list";

      if (hasWildEncounters) {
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

        encTitle.textContent = "Encontros Selvagens";
        encCount.textContent = `${sorted.length}`;

        for (const item of sorted) {
          const rar = getRarityStyle(item.pct);
          const isSeen = playerData.pokedexSeen.has(item.dexId);
          const speciesName = gameDb.getPokemon(item.dexId)?.name ?? `#${item.dexId}`;
          const lvlText =
            item.lvlMin === item.lvlMax ? `Lv.${item.lvlMin}` : `Lv.${item.lvlMin}-${item.lvlMax}`;
          const roundedInt = Math.abs(item.pct - Math.round(item.pct)) < 0.05;
          const pctText = roundedInt ? `${Math.round(item.pct)}%` : `${item.pct.toFixed(1)}%`;

          const row = document.createElement("div");
          row.className = "wild-encounter-card";
          row.title = `${isSeen ? speciesName : "???"} • ${rar.label} (${pctText}) • ${lvlText}`;

          const box = document.createElement("div");
          box.className = "wild-encounter-box";
          box.style.border = `2px solid ${rar.color}`;

          const portrait = createPmdPortrait(item.dexId, false, 30);
          if (!isSeen) {
            portrait.style.filter = "brightness(0) drop-shadow(0 0 1px rgba(210, 224, 255, 0.45))";
          }
          box.append(portrait);

          const info = document.createElement("div");
          info.className = "wild-encounter-info";

          const nameEl = document.createElement("div");
          nameEl.className = "wild-encounter-name";
          nameEl.textContent = isSeen ? speciesName : "???";

          const subEl = document.createElement("div");
          subEl.className = "wild-encounter-sub";
          subEl.innerHTML = `<span style="color:${rar.color};font-weight:700">${rar.label}</span> · ${lvlText}`;

          info.append(nameEl, subEl);

          const pctEl = document.createElement("div");
          pctEl.className = "wild-encounter-pct";
          pctEl.textContent = pctText;

          row.append(box, info, pctEl);
          encList.append(row);
        }
      } else {
        encTitle.textContent = selectedMap.isGym ? "Time do Ginásio" : "Inimigos da Fase";
        encCount.textContent = `${diff.presetEnemies.length}`;

        const sortedPresets = [...diff.presetEnemies].sort((a, b) => {
          if (a.isBoss !== b.isBoss) return a.isBoss ? -1 : 1;
          return b.level - a.level;
        });

        for (const preset of sortedPresets) {
          const speciesName = gameDb.getPokemon(preset.dexId)?.name ?? `#${preset.dexId}`;

          const row = document.createElement("div");
          row.className = `wild-encounter-card${preset.isBoss ? " is-boss" : ""}`;

          const box = document.createElement("div");
          box.className = "wild-encounter-box";
          box.style.border = preset.isBoss ? "2px solid #f5c221" : "2px solid #485878";

          const portrait = createPmdPortrait(preset.dexId, false, 30);
          box.append(portrait);

          const info = document.createElement("div");
          info.className = "wild-encounter-info";

          const nameEl = document.createElement("div");
          nameEl.className = "wild-encounter-name";
          nameEl.textContent = speciesName;

          const subEl = document.createElement("div");
          subEl.className = "wild-encounter-sub";
          if (preset.isBoss) {
            subEl.innerHTML = `<span style="color:#f5c221;font-weight:800">Chefe</span>`;
          } else {
            subEl.textContent = selectedMap.isTrainerBattle ? "Treinador" : "Guardião";
          }

          info.append(nameEl, subEl);

          const lvlEl = document.createElement("div");
          lvlEl.className = "wild-encounter-pct";
          lvlEl.textContent = `Lv.${preset.level}`;

          row.append(box, info, lvlEl);
          encList.append(row);
        }
      }

      encHeader.append(encTitle, encCount);
      encountersCol.append(encHeader, encList);

      requestAnimationFrame(syncBoxFit);
      if (typeof ResizeObserver !== "undefined") {
        activeResizeObserver = new ResizeObserver(syncBoxFit);
        activeResizeObserver.observe(stageViewport);
      }
    };

    const renderMapList = () => {
      listScroll.innerHTML = "";
      activeScrollBtn = null;

      const regionDef = REGION_DEFS.find((r) => r.gen === selectedRegionGen);
      regionBarBadge.textContent = regionDef
        ? `${regionDef.name} · G${regionDef.gen}`
        : `Região G${selectedRegionGen}`;

      for (const map of maps) {
        if ((map.gen || 1) !== selectedRegionGen) continue;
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
        btn.type = "button";
        const isSelected = map.id === selectedMap.id;
        btn.className = `map-list-item${isSelected ? " selected" : ""}`;
        btn.style.background = statusBg;
        if (!unlocked) btn.style.opacity = "0.65";

        const nameSpan = document.createElement("span");
        nameSpan.textContent = `${map.isGym ? "[GYM] " : ""}${map.name}`;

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

    const showMapsForRegion = (gen: number) => {
      selectedRegionGen = gen;
      const regionMaps = maps.filter((m) => (m.gen || 1) === gen);
      if (regionMaps.length === 0) return;

      if ((selectedMap.gen || 1) !== gen) {
        selectedMap =
          [...regionMaps].reverse().find((m) => playerData.isMapUnlocked(m.requirementStageKey)) ??
          regionMaps[0];
        selectedDiff = getDefaultDifficultyForMap(selectedMap);
      }

      regionsView.style.display = "none";
      layout.style.display = "grid";

      renderMapList();
      renderPreview();

      requestAnimationFrame(() => {
        activeScrollBtn?.scrollIntoView({ block: "center" });
      });
    };

    const renderRegions = () => {
      regionsGrid.innerHTML = "";
      const activeRegionGen = selectedMap.gen || 1;

      for (const region of REGION_DEFS) {
        const regionMaps = maps.filter((m) => (m.gen || 1) === region.gen);
        const hasMaps = regionMaps.length > 0;
        const isCurrentRegion = hasMaps && region.gen === activeRegionGen;

        const totalDiffs = regionMaps.reduce((acc, m) => acc + m.difficulties.length, 0);
        const clearedDiffs = regionMaps.reduce(
          (acc, m) =>
            acc +
            m.difficulties.filter((d) =>
              Boolean(playerData.mapCleared[stageKey(m.id, d.difficulty)])
            ).length,
          0
        );

        const cardBtn = document.createElement("button");
        cardBtn.type = "button";
        cardBtn.className = [
          "map-region-card",
          hasMaps ? "is-available" : "is-coming-soon",
          isCurrentRegion ? "is-current" : "",
        ]
          .filter(Boolean)
          .join(" ");
        cardBtn.disabled = !hasMaps;
        cardBtn.style.setProperty("--region-accent", region.accentColor);

        const bgImg = document.createElement("img");
        bgImg.className = "map-region-bg";
        bgImg.src = region.bannerImage;
        bgImg.alt = region.name;

        const bgFade = document.createElement("div");
        bgFade.className = "map-region-bg-fade";

        const meta = document.createElement("div");
        meta.className = "map-region-meta";

        const topLine = document.createElement("div");
        topLine.className = "map-region-name-row";

        const nameEl = document.createElement("span");
        nameEl.className = "map-region-name";
        nameEl.textContent = region.name;

        const genTag = document.createElement("span");
        genTag.className = "map-region-gen-tag";
        genTag.textContent = `G${region.gen}`;

        topLine.append(nameEl, genTag);

        if (isCurrentRegion) {
          const curTag = document.createElement("span");
          curTag.className = "map-region-current-tag";
          curTag.textContent = "Atual";
          topLine.append(curTag);
        }

        const subLine = document.createElement("div");
        subLine.className = "map-region-progress";
        subLine.textContent = hasMaps
          ? `${regionMaps.length} mapas • ${clearedDiffs}/${totalDiffs} fases`
          : "Em breve";

        meta.append(topLine, subLine);

        const rightEnd = document.createElement("div");
        rightEnd.className = "map-region-right";
        if (hasMaps) {
          rightEnd.textContent = "›";
        } else {
          const lock = document.createElement("img");
          lock.src = "./assets/ui/lock.png";
          lock.alt = "Bloqueado";
          lock.className = "map-region-lock";
          rightEnd.append(lock);
        }

        cardBtn.append(bgImg, bgFade, meta, rightEnd);

        if (hasMaps) {
          cardBtn.addEventListener("click", () => showMapsForRegion(region.gen));
        }

        regionsGrid.append(cardBtn);
      }
    };

    const showRegionsView = () => {
      activeResizeObserver?.disconnect();
      activeResizeObserver = null;
      layout.style.display = "none";
      regionsView.style.display = "flex";
      regionsContinueBtn.textContent = `Continuar (${selectedMap.name})`;
      renderRegions();
    };

    backRegionsBtn.addEventListener("click", showRegionsView);
    regionsContinueBtn.addEventListener("click", () => showMapsForRegion(selectedMap.gen || 1));

    showRegionsView();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        close();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    const cleanupObserver = new MutationObserver(() => {
      if (!overlay.isConnected) {
        activeResizeObserver?.disconnect();
        activeResizeObserver = null;
        window.removeEventListener("keydown", onKeyDown);
        cleanupObserver.disconnect();
      }
    });
    cleanupObserver.observe(document.body, { childList: true });
  });
}
