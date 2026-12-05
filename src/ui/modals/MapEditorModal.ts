import { customMapsStore } from "../../core/CustomMapsStore";
import { gameDb, GENERATIONS, getGenForDex, MAX_DEX_ID } from "../../core/GameDatabase";
import type { GridPoint } from "../../core/GridAStar";
import {
  getKantoMaps,
  type EncounterSlot,
  type MapStageDef,
  type PresetEnemy,
} from "../../data/kantoMaps";
import { openConfirmModal, openModalOverlay } from "./modalUtils";
import {
  createPmdPortrait,
  getCachedPmdSpriteFrame,
  loadPmdSpriteFrame,
} from "../spriteThumb";

interface FireRedSourceEntry {
  id: string;
  name: string;
  category: "tileset" | "map" | "props" | "pmdo";
  file: string;
  width: number;
  height: number;
  tileSize: number;
  gen?: number;
  version?: string;
  pro?: boolean;
  universal?: boolean;
  biomes?: Array<{ id: string; label: string; startRow: number; tileCount: number }>;
}

type EditorTool = "studio" | "wall" | "spawn" | "encounters";

interface StampSelection {
  img: HTMLImageElement | HTMLCanvasElement;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  cols: number;
  rows: number;
  srcTileSize: number;
}

interface ActiveCropState {
  entryId: string;
  img: HTMLImageElement;
  cx: number;
  cy: number;
  cw: number;
  ch: number;
  step: number;
  onNudgeUpdate: (cx: number, cy: number, cw: number, ch: number) => void;
}

interface UndoSnapshot {
  ground: ImageData;
  overlay: ImageData;
  walls: Set<string>;
  obstacles: Set<string>;
}

function formatMoveOption(slug: string): string {
  const mv = gameDb.getMove(slug);
  return `${mv.name} • ${mv.type} • Pow ${mv.base_power} • ${mv.range}`;
}

function getRarityColor(pct: number): string {
  if (pct >= 33) return "#2ebf6b";
  if (pct >= 20) return "#338cd9";
  if (pct >= 10) return "#9b59b6";
  return "#f5c221";
}

interface PokemonAutocompleteOptions {
  idPrefix: string;
  initialDex: number;
  genFilter: number | "all";
  searchText: string;
  onGenFilterChange: (nextGen: number | "all") => void;
  onSearchTextChange: (nextText: string) => void;
  onSelect: (dexId: number) => void;
}

interface PokemonAutocompleteHandle {
  element: HTMLDivElement;
  getSelectedDex: () => number;
}

function createPokemonAutocomplete(opts: PokemonAutocompleteOptions): PokemonAutocompleteHandle {
  let currentDex = opts.initialDex;
  let currentGen = opts.genFilter;
  let visibleMatches: number[] = [];
  let highlightIdx = 0;

  const wrap = document.createElement("div");
  wrap.className = "poke-picker-wrap";

  const selectedBar = document.createElement("button");
  selectedBar.type = "button";
  selectedBar.className = "poke-picker-selected";
  selectedBar.style.width = "100%";
  selectedBar.style.cursor = "pointer";
  selectedBar.title = "Clique para buscar outro Pokémon";

  const renderSelectedBar = () => {
    selectedBar.innerHTML = "";
    const sp = gameDb.getPokemon(currentDex);
    const portrait = createPmdPortrait(currentDex, false, 26);
    const label = document.createElement("span");
    label.style.flex = "1";
    label.style.textAlign = "left";
    label.textContent = `#${String(currentDex).padStart(3, "0")} ${sp?.name ?? `#${currentDex}`}${
      sp?.types.length ? ` (${sp.types.join("/")})` : ""
    }`;
    const genTag = document.createElement("span");
    genTag.style.fontSize = "11px";
    genTag.style.color = "#f5c221";
    genTag.textContent = `G${getGenForDex(currentDex)} ▼`;
    selectedBar.append(portrait, label, genTag);
  };
  renderSelectedBar();

  const filterRow = document.createElement("div");
  filterRow.style.display = "grid";
  filterRow.style.gridTemplateColumns = "118px 1fr";
  filterRow.style.gap = "6px";

  const genPick = document.createElement("select");
  genPick.id = `${opts.idPrefix}-gen-filter`;
  genPick.name = `${opts.idPrefix}GenFilter`;
  genPick.className = "filter-select";
  const allOpt = document.createElement("option");
  allOpt.value = "all";
  allOpt.textContent = "Todas (1–649)";
  if (currentGen === "all") allOpt.selected = true;
  genPick.append(allOpt);
  for (const g of GENERATIONS) {
    const o = document.createElement("option");
    o.value = String(g.gen);
    o.textContent = `G${g.gen} ${g.name}`;
    if (currentGen === g.gen) o.selected = true;
    genPick.append(o);
  }

  const searchInput = document.createElement("input");
  searchInput.id = `${opts.idPrefix}-dex-search`;
  searchInput.name = `${opts.idPrefix}DexSearch`;
  searchInput.type = "text";
  searchInput.autocomplete = "off";
  searchInput.className = "filter-select";
  searchInput.placeholder = "Digite o nome ou # (ex: pikachu, 448)...";
  searchInput.value = opts.searchText;

  filterRow.append(genPick, searchInput);

  const resultsEl = document.createElement("div");
  resultsEl.className = "poke-picker-results";
  resultsEl.style.display = "none";

  const closeResults = () => {
    resultsEl.style.display = "none";
  };

  const selectDex = (dexId: number) => {
    currentDex = dexId;
    renderSelectedBar();
    closeResults();
    opts.onSelect(dexId);
  };

  const renderResults = () => {
    resultsEl.innerHTML = "";
    const rawQ = searchInput.value.trim().toLowerCase();
    const numQ = rawQ.startsWith("#") ? rawQ.slice(1) : rawQ;
    const range =
      currentGen === "all"
        ? { min: 1, max: MAX_DEX_ID }
        : GENERATIONS.find((g) => g.gen === currentGen) ?? { min: 1, max: MAX_DEX_ID };

    const collect = (minDex: number, maxDex: number): number[] => {
      const out: number[] = [];
      for (let d = minDex; d <= maxDex; d++) {
        const sp = gameDb.getPokemon(d);
        if (!sp) continue;
        if (rawQ) {
          const hit =
            String(d).includes(numQ) ||
            String(d).padStart(3, "0").includes(numQ) ||
            sp.name.toLowerCase().includes(rawQ);
          if (!hit) continue;
        }
        out.push(d);
      }
      return out;
    };

    let allMatches = collect(range.min, range.max);
    let fellBackAll = false;
    if (allMatches.length === 0 && rawQ && currentGen !== "all") {
      allMatches = collect(1, MAX_DEX_ID);
      fellBackAll = allMatches.length > 0;
    }

    visibleMatches = allMatches.slice(0, 30);
    if (highlightIdx >= visibleMatches.length) {
      highlightIdx = Math.max(0, visibleMatches.length - 1);
    }

    if (fellBackAll) {
      const note = document.createElement("div");
      note.style.fontSize = "11px";
      note.style.color = "#f5c221";
      note.style.padding = "2px 6px";
      note.textContent = `Sem resultados na G${currentGen} — mostrando todas as gerações:`;
      resultsEl.append(note);
    }

    if (visibleMatches.length === 0) {
      const empty = document.createElement("div");
      empty.style.fontSize = "12px";
      empty.style.color = "#9aa7c2";
      empty.style.padding = "6px 8px";
      empty.textContent = "Nenhum Pokémon encontrado.";
      resultsEl.append(empty);
      return;
    }

    visibleMatches.forEach((dexId, idx) => {
      const sp = gameDb.getPokemon(dexId);
      const optBtn = document.createElement("button");
      optBtn.type = "button";
      optBtn.className = `poke-picker-option${idx === highlightIdx || dexId === currentDex ? " is-active" : ""}`;

      const left = document.createElement("span");
      left.style.display = "flex";
      left.style.alignItems = "center";
      left.style.gap = "7px";
      left.append(createPmdPortrait(dexId, false, 22));

      const nameSpan = document.createElement("span");
      nameSpan.textContent = `#${String(dexId).padStart(3, "0")} ${sp?.name ?? `#${dexId}`}`;
      const typeSpan = document.createElement("span");
      typeSpan.style.fontSize = "11px";
      typeSpan.style.color = "#9aa7c2";
      typeSpan.textContent = sp?.types.length ? `(${sp.types.join("/")})` : "";
      left.append(nameSpan, typeSpan);

      const genSpan = document.createElement("span");
      genSpan.style.fontSize = "11px";
      genSpan.style.color = "#f5c221";
      genSpan.textContent = `G${getGenForDex(dexId)}`;

      optBtn.append(left, genSpan);
      optBtn.addEventListener("mousedown", (e) => {
        e.preventDefault();
        selectDex(dexId);
      });
      resultsEl.append(optBtn);
    });

    if (allMatches.length > visibleMatches.length) {
      const more = document.createElement("div");
      more.style.fontSize = "11px";
      more.style.color = "#9aa7c2";
      more.style.padding = "3px 6px";
      more.textContent = `Mostrando ${visibleMatches.length} de ${allMatches.length} — digite para filtrar.`;
      resultsEl.append(more);
    }
  };

  const openResults = () => {
    renderResults();
    resultsEl.style.display = "flex";
  };

  selectedBar.addEventListener("click", () => {
    if (resultsEl.style.display === "none") {
      openResults();
      searchInput.focus();
      searchInput.select();
    } else {
      closeResults();
    }
  });

  genPick.addEventListener("change", () => {
    currentGen = genPick.value === "all" ? "all" : Number(genPick.value);
    opts.onGenFilterChange(currentGen);
    highlightIdx = 0;
    openResults();
  });

  searchInput.addEventListener("focus", () => {
    highlightIdx = 0;
    openResults();
  });

  searchInput.addEventListener("input", () => {
    opts.onSearchTextChange(searchInput.value);
    highlightIdx = 0;
    openResults();
  });

  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (resultsEl.style.display === "none") openResults();
      else if (visibleMatches.length > 0) {
        highlightIdx = (highlightIdx + 1) % visibleMatches.length;
        renderResults();
        (resultsEl.querySelectorAll(".poke-picker-option")[highlightIdx] as HTMLElement | undefined)?.scrollIntoView({
          block: "nearest",
        });
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (visibleMatches.length > 0) {
        highlightIdx = (highlightIdx - 1 + visibleMatches.length) % visibleMatches.length;
        renderResults();
        (resultsEl.querySelectorAll(".poke-picker-option")[highlightIdx] as HTMLElement | undefined)?.scrollIntoView({
          block: "nearest",
        });
      }
    } else if (e.key === "Enter") {
      if (resultsEl.style.display !== "none" && visibleMatches.length > 0) {
        e.preventDefault();
        selectDex(visibleMatches[highlightIdx] ?? visibleMatches[0]);
      }
    } else if (e.key === "Escape") {
      closeResults();
    }
  });

  searchInput.addEventListener("blur", () => {
    setTimeout(() => {
      if (!wrap.contains(document.activeElement)) {
        closeResults();
      }
    }, 120);
  });

  wrap.append(selectedBar, filterRow, resultsEl);
  return {
    element: wrap,
    getSelectedDex: () => currentDex,
  };
}

function populateMoveSelect(
  selectEl: HTMLSelectElement,
  dexId: number,
  level: number,
  selectedSlug: string
): void {
  selectEl.innerHTML = "";
  const autoOpt = document.createElement("option");
  autoOpt.value = "";
  autoOpt.textContent = "Automático (pelo nível)";
  if (!selectedSlug) autoOpt.selected = true;
  selectEl.append(autoOpt);

  const mon = gameDb.getPokemon(dexId);
  const shownSlugs = new Set<string>();

  if (mon) {
    const lvlMoves = [...mon.learnset.level_up]
      .filter((lu) => lu.level <= level)
      .sort((a, b) => a.level - b.level);

    const grpLearn = document.createElement("optgroup");
    grpLearn.label = `Por Nível (até Lv. ${level})`;
    for (const lu of lvlMoves) {
      if (shownSlugs.has(lu.move_slug)) continue;
      const mv = gameDb.movesBySlug.get(lu.move_slug);
      if (!mv || mv.released === false || mv.base_power <= 0 || mv.category === "Status") continue;
      shownSlugs.add(lu.move_slug);
      const opt = document.createElement("option");
      opt.value = mv.slug;
      opt.textContent = `[Lv.${lu.level}] ${formatMoveOption(mv.slug)}`;
      if (mv.slug === selectedSlug) opt.selected = true;
      grpLearn.append(opt);
    }
    if (grpLearn.children.length > 0) {
      selectEl.append(grpLearn);
    }

    const tmMoves = gameDb.getSpeciesTeachableDamagingMoves(dexId);
    const grpTm = document.createElement("optgroup");
    grpTm.label = `TMs / HMs de ${mon.name}`;
    for (const mv of tmMoves) {
      if (shownSlugs.has(mv.slug)) continue;
      shownSlugs.add(mv.slug);
      const opt = document.createElement("option");
      opt.value = mv.slug;
      opt.textContent = `[TM] ${formatMoveOption(mv.slug)}`;
      if (mv.slug === selectedSlug) opt.selected = true;
      grpTm.append(opt);
    }
    if (grpTm.children.length > 0) {
      selectEl.append(grpTm);
    }
  }

  if (selectedSlug && !shownSlugs.has(selectedSlug)) {
    const mv = gameDb.movesBySlug.get(selectedSlug);
    if (mv) {
      const opt = document.createElement("option");
      opt.value = mv.slug;
      opt.textContent = `[Atual] ${formatMoveOption(mv.slug)}`;
      opt.selected = true;
      selectEl.append(opt);
    }
  }
}

export function openMapEditorModal(
  initialMapId: string,
  initialDifficulty: number,
  onApplied: (mapId: string, difficulty: number) => void
): void {
  openModalOverlay("Criador & Editor de Fases (Gen 1–5)", (body, close, overlay) => {
    const card = overlay.querySelector(".modal-card");
    card?.classList.add("modal-card-wide");
    body.style.overflow = "hidden";

    const stages = getKantoMaps();
    let activeMapId = initialMapId;
    let activeDiffNum = initialDifficulty;
    let activeTool: EditorTool = "spawn";

    const TILE = 32;
    const GRID_W = 15;
    const GRID_H = 11;

    // Working copy for active stage/difficulty
    let workingGen = 1;
    let workingIsGym = false;
    let workingIsTrainerBattle = false;
    let workingMapName = "";
    let workingSubtitle = "";
    let workingDiffLabel = "";
    let workingWalls = new Set<string>();
    let workingObstacles = new Set<string>();
    let collisionBrush: "wall" | "obstacle" = "wall";
    let workingSpawns: PresetEnemy[] = [];
    let workingEncounters: EncounterSlot[] = [];
    let selectedSpawnIdx = -1;

    // Brush defaults for newly placed spawns
    let brushDexId = 16;
    let brushLevel = 5;
    let brushIsBoss = false;
    let brushIsFixed = false;
    let brushMoveSlug = "";
    let spawnGenFilter: number | "all" = "all";
    let spawnSearch = "";

    // Encounter editor form state
    let encGenFilter: number | "all" = "all";
    let encSearch = "";
    let encDexId = 16;
    let encLvlMin = 2;
    let encLvlMax = 4;
    let encChance = 40;
    let encKind: "random" | "fixed" = "random";
    let encIsBoss = false;
    let encMoveSlug = "";
    let editingEncounterIdx: number | null = null;

    const arenaCanvas = document.createElement("canvas");
    arenaCanvas.width = GRID_W * TILE;
    arenaCanvas.height = GRID_H * TILE;
    arenaCanvas.style.width = "480px";
    arenaCanvas.style.height = "352px";
    arenaCanvas.style.imageRendering = "pixelated";
    arenaCanvas.style.border = "2px solid #f5c221";
    arenaCanvas.style.borderRadius = "8px";
    arenaCanvas.style.cursor = "crosshair";
    const arenaCtx = arenaCanvas.getContext("2d")!;
    arenaCtx.imageSmoothingEnabled = false;

    const bgBuffer = document.createElement("canvas");
    bgBuffer.width = GRID_W * TILE;
    bgBuffer.height = GRID_H * TILE;
    const bgCtx = bgBuffer.getContext("2d")!;
    bgCtx.imageSmoothingEnabled = false;

    const groundBuffer = document.createElement("canvas");
    groundBuffer.width = GRID_W * TILE;
    groundBuffer.height = GRID_H * TILE;
    const groundCtx = groundBuffer.getContext("2d", { willReadFrequently: true })!;
    groundCtx.imageSmoothingEnabled = false;

    const overlayBuffer = document.createElement("canvas");
    overlayBuffer.width = GRID_W * TILE;
    overlayBuffer.height = GRID_H * TILE;
    const overlayCtx = overlayBuffer.getContext("2d", { willReadFrequently: true })!;
    overlayCtx.imageSmoothingEnabled = false;

    let activeLayer: "ground" | "overlay" = "ground";
    let eraserMode = false;
    let eyedropperMode = false;
    let arenaHoverCell: { gx: number; gy: number } | null = null;
    const undoStack: UndoSnapshot[] = [];

    const compositeBg = () => {
      bgCtx.imageSmoothingEnabled = false;
      bgCtx.clearRect(0, 0, bgBuffer.width, bgBuffer.height);
      bgCtx.drawImage(groundBuffer, 0, 0);
      bgCtx.drawImage(overlayBuffer, 0, 0);
    };

    // Top bar: stage dropdown + New Map / New Diff + Gen + Mode + Tool tabs
    const topControls = document.createElement("div");
    topControls.className = "sub-panel";
    topControls.style.display = "flex";
    topControls.style.flexDirection = "column";
    topControls.style.gap = "6px";
    topControls.style.padding = "8px 10px";

    const row1 = document.createElement("div");
    row1.style.display = "flex";
    row1.style.flexWrap = "wrap";
    row1.style.gap = "6px";
    row1.style.alignItems = "center";

    const stageSelect = document.createElement("select");
    stageSelect.id = "map-editor-stage-select";
    stageSelect.name = "mapEditorStageSelect";
    stageSelect.className = "filter-select";
    stageSelect.style.minWidth = "220px";

    const refreshStageSelect = () => {
      stageSelect.innerHTML = "";
      for (const st of stages) {
        for (const d of st.difficulties) {
          const opt = document.createElement("option");
          opt.value = `${st.id}::${d.difficulty}`;
          const gPrefix = st.gen > 1 ? `[G${st.gen}] ` : "";
          opt.textContent = `${gPrefix}${st.name} — Dif. ${d.label}`;
          if (st.id === activeMapId && d.difficulty === activeDiffNum) {
            opt.selected = true;
          }
          stageSelect.append(opt);
        }
      }
    };

    const newMapBtn = document.createElement("button");
    newMapBtn.className = "btn btn-primary";
    newMapBtn.style.padding = "6px 10px";
    newMapBtn.style.fontSize = "11px";
    newMapBtn.textContent = "+ Novo Mapa";

    const newDiffBtn = document.createElement("button");
    newDiffBtn.className = "btn btn-card";
    newDiffBtn.style.padding = "6px 10px";
    newDiffBtn.style.fontSize = "11px";
    newDiffBtn.textContent = "+ Nova Dif.";

    const genSelect = document.createElement("select");
    genSelect.id = "map-editor-stage-gen";
    genSelect.name = "mapEditorStageGen";
    genSelect.className = "filter-select";
    for (const g of GENERATIONS) {
      const opt = document.createElement("option");
      opt.value = String(g.gen);
      opt.textContent = `Gen ${g.gen} (${g.name})`;
      genSelect.append(opt);
    }

    const modeSelect = document.createElement("select");
    modeSelect.id = "map-editor-stage-mode";
    modeSelect.name = "mapEditorStageMode";
    modeSelect.className = "filter-select";
    modeSelect.innerHTML = `
      <option value="wild">Rota Selvagem (?)</option>
      <option value="trainer">Batalha de Treinador</option>
      <option value="gym">Ginásio [GYM]</option>
    `;

    const mapNameInput = document.createElement("input");
    mapNameInput.id = "map-editor-map-name";
    mapNameInput.name = "mapEditorMapName";
    mapNameInput.className = "filter-select";
    mapNameInput.placeholder = "Nome do mapa";
    mapNameInput.style.minWidth = "130px";
    mapNameInput.style.flex = "1";

    const diffLabelInput = document.createElement("input");
    diffLabelInput.id = "map-editor-diff-label";
    diffLabelInput.name = "mapEditorDiffLabel";
    diffLabelInput.className = "filter-select";
    diffLabelInput.placeholder = "Label Dif.";
    diffLabelInput.style.width = "105px";

    row1.append(
      stageSelect,
      newMapBtn,
      newDiffBtn,
      genSelect,
      modeSelect,
      mapNameInput,
      diffLabelInput
    );

    const row2 = document.createElement("div");
    row2.style.display = "flex";
    row2.style.flexWrap = "wrap";
    row2.style.gap = "6px";
    row2.style.alignItems = "center";

    const toolButtons: Record<EditorTool, HTMLButtonElement> = {
      studio: document.createElement("button"),
      wall: document.createElement("button"),
      spawn: document.createElement("button"),
      encounters: document.createElement("button"),
    };
    const toolLabels: Record<EditorTool, string> = {
      studio: "🎨 Mapa & Tileset",
      wall: "🧱 Paredes & Obst.",
      spawn: "👾 Spawns",
      encounters: "🌿 Encontros Selvagens",
    };

    const layerBar = document.createElement("div");
    layerBar.style.display = "none";
    layerBar.style.flexWrap = "wrap";
    layerBar.style.gap = "5px";
    layerBar.style.alignItems = "center";
    layerBar.style.marginLeft = "auto";

    const layerGroundBtn = document.createElement("button");
    layerGroundBtn.type = "button";
    layerGroundBtn.textContent = "🌱 Chão (Cam. 1)";

    const layerOverlayBtn = document.createElement("button");
    layerOverlayBtn.type = "button";
    layerOverlayBtn.textContent = "🌳 Objetos (Cam. 2)";

    const eyedropperBtn = document.createElement("button");
    eyedropperBtn.type = "button";
    eyedropperBtn.title = "Pegar qualquer tile 32×32 direto da Arena (ou Alt+Clique)";
    eyedropperBtn.textContent = "💧 Pegar Tile";

    const eraserBtn = document.createElement("button");
    eraserBtn.type = "button";
    eraserBtn.textContent = "🧽 Borracha Obj.";

    const undoBtn = document.createElement("button");
    undoBtn.type = "button";
    undoBtn.className = "btn btn-card";
    undoBtn.style.padding = "4px 8px";
    undoBtn.style.fontSize = "11px";
    undoBtn.textContent = "↩️ Desfazer (0)";

    const clearOverlayBtn = document.createElement("button");
    clearOverlayBtn.type = "button";
    clearOverlayBtn.className = "btn btn-secondary";
    clearOverlayBtn.style.padding = "4px 8px";
    clearOverlayBtn.style.fontSize = "11px";
    clearOverlayBtn.textContent = "🧹 Limpar Obj.";

    layerBar.append(layerGroundBtn, layerOverlayBtn, eyedropperBtn, eraserBtn, undoBtn, clearOverlayBtn);

    const canvasLegend = document.createElement("div");
    canvasLegend.style.fontSize = "11px";
    canvasLegend.style.color = "#9aa7c2";

    const refreshLayerBar = () => {
      layerBar.style.display = activeTool === "studio" ? "flex" : "none";
      layerGroundBtn.className = `btn ${
        activeLayer === "ground" && !eraserMode && !eyedropperMode ? "btn-accent" : "btn-card"
      }`;
      layerGroundBtn.style.padding = "4px 8px";
      layerGroundBtn.style.fontSize = "11px";

      layerOverlayBtn.className = `btn ${
        activeLayer === "overlay" && !eraserMode && !eyedropperMode ? "btn-accent" : "btn-card"
      }`;
      layerOverlayBtn.style.padding = "4px 8px";
      layerOverlayBtn.style.fontSize = "11px";

      eyedropperBtn.className = `btn ${eyedropperMode ? "btn-info" : "btn-card"}`;
      eyedropperBtn.style.padding = "4px 8px";
      eyedropperBtn.style.fontSize = "11px";

      eraserBtn.className = `btn ${eraserMode ? "btn-primary" : "btn-card"}`;
      eraserBtn.style.padding = "4px 8px";
      eraserBtn.style.fontSize = "11px";

      undoBtn.textContent = `↩️ Desfazer (${undoStack.length})`;
      undoBtn.disabled = undoStack.length === 0;
    };

    const refreshToolButtons = () => {
      (Object.keys(toolButtons) as EditorTool[]).forEach((k) => {
        toolButtons[k].className = `btn ${activeTool === k ? "btn-accent" : "btn-card"}`;
        toolButtons[k].style.padding = "5px 10px";
        toolButtons[k].style.fontSize = "12px";
      });
      canvasLegend.textContent =
        activeTool === "studio"
          ? "Esq: carimba • Alt+Esq (ou 💧): copia tile da arena • Dir: Parede/Obstáculo • Setas ajustam recorte • Ctrl+Z desfaz."
          : activeTool === "wall"
            ? "Vermelho = Parede (bloqueia passo e tiros) • Ciano = Obstáculo (bloqueia passo, tiros passam) • Clique/arraste no grid."
            : "Ouro = Boss • Azul = Fixo • Verde (?) = Selvagem • Arraste um spawn para mover • Clique vazio adiciona • Direito remove.";
      refreshLayerBar();
    };

    (Object.keys(toolButtons) as EditorTool[]).forEach((k) => {
      toolButtons[k].textContent = toolLabels[k];
      toolButtons[k].addEventListener("click", () => {
        activeTool = k;
        refreshToolButtons();
        drawArenaCanvas();
        renderRightInspector();
      });
      row2.append(toolButtons[k]);
    });
    refreshToolButtons();
    row2.append(layerBar);
    topControls.append(row1, row2);

    // Workspace split: Left = Arena 15x11 preview, Right = Tool inspector
    const workspace = document.createElement("div");
    workspace.style.display = "grid";
    workspace.style.gridTemplateColumns = "484px minmax(0, 1fr)";
    workspace.style.gap = "12px";
    workspace.style.flex = "1";
    workspace.style.minHeight = "0";

    const leftCol = document.createElement("div");
    leftCol.style.display = "flex";
    leftCol.style.flexDirection = "column";
    leftCol.style.gap = "6px";
    leftCol.style.minHeight = "0";
    leftCol.style.overflowY = "auto";
    leftCol.append(arenaCanvas, canvasLegend);

    const rightCol = document.createElement("div");
    rightCol.className = "sub-panel";
    rightCol.style.minHeight = "0";
    rightCol.style.overflowY = "auto";
    rightCol.style.display = "flex";
    rightCol.style.flexDirection = "column";
    rightCol.style.gap = "8px";

    workspace.append(leftCol, rightCol);

    // Footer action bar
    const footer = document.createElement("div");
    footer.className = "sub-panel";
    footer.style.display = "flex";
    footer.style.flexWrap = "wrap";
    footer.style.gap = "8px";
    footer.style.justifyContent = "space-between";
    footer.style.alignItems = "center";
    footer.style.padding = "8px 10px";

    const statusInfo = document.createElement("div");
    statusInfo.style.fontSize = "12px";
    statusInfo.style.color = "#cdd6e8";

    const btnGroup = document.createElement("div");
    btnGroup.style.display = "flex";
    btnGroup.style.gap = "6px";
    btnGroup.style.flexWrap = "wrap";

    const importJsonInput = document.createElement("input");
    importJsonInput.type = "file";
    importJsonInput.accept = "application/json,.json";
    importJsonInput.style.display = "none";

    const importJsonBtn = document.createElement("button");
    importJsonBtn.className = "btn btn-card";
    importJsonBtn.style.fontSize = "11px";
    importJsonBtn.style.padding = "6px 9px";
    importJsonBtn.textContent = "Importar JSON";

    const exportJsonBtn = document.createElement("button");
    exportJsonBtn.className = "btn btn-card";
    exportJsonBtn.style.fontSize = "11px";
    exportJsonBtn.style.padding = "6px 9px";
    exportJsonBtn.textContent = "Exportar JSON";

    const exportPngBtn = document.createElement("button");
    exportPngBtn.className = "btn btn-info";
    exportPngBtn.style.fontSize = "11px";
    exportPngBtn.style.padding = "6px 9px";
    exportPngBtn.textContent = "Baixar PNG";

    const deleteDiffBtn = document.createElement("button");
    deleteDiffBtn.className = "btn btn-secondary";
    deleteDiffBtn.style.fontSize = "11px";
    deleteDiffBtn.style.padding = "6px 9px";
    deleteDiffBtn.textContent = "Excluir Dif.";

    const deleteMapBtn = document.createElement("button");
    deleteMapBtn.className = "btn btn-secondary";
    deleteMapBtn.style.fontSize = "11px";
    deleteMapBtn.style.padding = "6px 9px";
    deleteMapBtn.textContent = "🗑️ Excluir Mapa";

    const resetBtn = document.createElement("button");
    resetBtn.className = "btn btn-secondary";
    resetBtn.style.fontSize = "11px";
    resetBtn.style.padding = "6px 9px";
    resetBtn.textContent = "Restaurar Original";

    const saveContinueBtn = document.createElement("button");
    saveContinueBtn.className = "btn btn-card";
    saveContinueBtn.style.fontSize = "11px";
    saveContinueBtn.style.padding = "6px 10px";
    saveContinueBtn.textContent = "Salvar (Continuar)";
    saveContinueBtn.title = "Salva o mapa atual no rascunho local sem fechar o editor";

    let saveDiskBtn: HTMLButtonElement | null = null;
    if (import.meta.env.DEV) {
      saveDiskBtn = document.createElement("button");
      saveDiskBtn.className = "btn btn-accent";
      saveDiskBtn.style.fontSize = "11px";
      saveDiskBtn.style.padding = "6px 10px";
      saveDiskBtn.textContent = "💾 Gravar Tudo no Projeto";
      saveDiskBtn.title =
        "Grava o mapa atual e todas as edições salvas direto em kanto_maps.json e public/assets/maps/*.png";
    }

    const saveApplyBtn = document.createElement("button");
    saveApplyBtn.className = "btn btn-primary";
    saveApplyBtn.style.fontSize = "12px";
    saveApplyBtn.style.padding = "6px 12px";
    saveApplyBtn.textContent = "Salvar & Aplicar na Arena";

    btnGroup.append(
      importJsonInput,
      importJsonBtn,
      exportJsonBtn,
      exportPngBtn,
      deleteDiffBtn,
      deleteMapBtn,
      resetBtn,
      saveContinueBtn,
      ...(saveDiskBtn ? [saveDiskBtn] : []),
      saveApplyBtn
    );
    footer.append(statusInfo, btnGroup);

    body.append(topControls, workspace, footer);

    const getCurrentStageDiff = () => {
      const st = stages.find((s) => s.id === activeMapId) ?? stages[0];
      const diff = st.difficulties.find((d) => d.difficulty === activeDiffNum) ?? st.difficulties[0];
      return { st, diff };
    };

    const updateStatusBar = () => {
      const { st, diff } = getCurrentStageDiff();
      statusInfo.textContent = `${diff.sceneKey} • Gen ${workingGen} • ${workingSpawns.length} spawn(s) • ${workingEncounters.length} encontro(s) • ${workingWalls.size} paredes • ${workingObstacles.size} obst.`;

      const isWholeCustom = customMapsStore.isCustomStage(st.id);
      const isCustomDiff = customMapsStore.isCustomDifficulty(st.id, diff.difficulty);
      deleteMapBtn.style.display = isWholeCustom ? "inline-flex" : "none";
      resetBtn.style.display = isWholeCustom ? "none" : "inline-flex";
      deleteDiffBtn.style.display =
        (isWholeCustom && st.difficulties.length > 1) || (!isWholeCustom && isCustomDiff)
          ? "inline-flex"
          : "none";
    };

    const pendingSpriteRedraws = new Set<number>();

    const drawArenaCanvas = () => {
      arenaCtx.clearRect(0, 0, arenaCanvas.width, arenaCanvas.height);
      arenaCtx.drawImage(bgBuffer, 0, 0);

      for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
          const px = x * TILE;
          const py = y * TILE;
          const key = `${x},${y}`;
          if (workingWalls.has(key)) {
            arenaCtx.fillStyle = "rgba(224, 66, 66, 0.42)";
            arenaCtx.fillRect(px, py, TILE, TILE);
            arenaCtx.strokeStyle = "rgba(255, 120, 120, 0.85)";
            arenaCtx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
          } else if (workingObstacles.has(key)) {
            arenaCtx.fillStyle = "rgba(56, 189, 248, 0.38)";
            arenaCtx.fillRect(px, py, TILE, TILE);
            arenaCtx.strokeStyle = "rgba(103, 232, 249, 0.9)";
            arenaCtx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
            arenaCtx.beginPath();
            arenaCtx.moveTo(px + 6, py + TILE - 6);
            arenaCtx.lineTo(px + TILE - 6, py + 6);
            arenaCtx.stroke();
          } else {
            arenaCtx.strokeStyle = "rgba(255, 255, 255, 0.18)";
            arenaCtx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
          }
        }
      }

      workingSpawns.forEach((sp, idx) => {
        const cx = sp.x * TILE + TILE / 2;
        const cy = sp.y * TILE + TILE / 2;
        const isWildSlot = !workingIsGym && !workingIsTrainerBattle && !sp.isBoss && !sp.isFixed;

        if (idx === selectedSpawnIdx) {
          arenaCtx.strokeStyle = "#f5c221";
          arenaCtx.lineWidth = 3;
          arenaCtx.beginPath();
          arenaCtx.arc(cx, cy, 15, 0, Math.PI * 2);
          arenaCtx.stroke();
        }

        if (isWildSlot) {
          arenaCtx.fillStyle = "#15803d";
          arenaCtx.beginPath();
          arenaCtx.arc(cx, cy, 11, 0, Math.PI * 2);
          arenaCtx.fill();
          arenaCtx.strokeStyle = "#ffffff";
          arenaCtx.lineWidth = 1.5;
          arenaCtx.stroke();
          arenaCtx.lineWidth = 1;

          arenaCtx.fillStyle = "#ffffff";
          arenaCtx.font = "bold 10px Inter, sans-serif";
          arenaCtx.textAlign = "center";
          arenaCtx.textBaseline = "middle";
          arenaCtx.fillText("?", cx, cy);
          return;
        }

        arenaCtx.fillStyle = sp.isBoss
          ? "rgba(217, 119, 6, 0.42)"
          : "rgba(37, 99, 235, 0.36)";
        arenaCtx.beginPath();
        arenaCtx.arc(cx, cy, 13, 0, Math.PI * 2);
        arenaCtx.fill();
        arenaCtx.strokeStyle = sp.isBoss ? "#f5c221" : "#60a5fa";
        arenaCtx.lineWidth = 2;
        arenaCtx.stroke();
        arenaCtx.lineWidth = 1;

        const frame = getCachedPmdSpriteFrame(sp.dexId);
        if (frame) {
          const maxBox = 34;
          const scale = Math.min(maxBox / frame.sw, maxBox / frame.sh);
          const dw = Math.round(frame.sw * scale);
          const dh = Math.round(frame.sh * scale);
          const prevSmoothing = arenaCtx.imageSmoothingEnabled;
          arenaCtx.imageSmoothingEnabled = false;
          arenaCtx.drawImage(
            frame.img,
            0,
            0,
            frame.sw,
            frame.sh,
            Math.round(cx - dw / 2),
            Math.round(cy - dh / 2),
            dw,
            dh
          );
          arenaCtx.imageSmoothingEnabled = prevSmoothing;
        } else {
          arenaCtx.fillStyle = "#ffffff";
          arenaCtx.font = "bold 9px Inter, sans-serif";
          arenaCtx.textAlign = "center";
          arenaCtx.textBaseline = "middle";
          arenaCtx.fillText(`#${sp.dexId}`, cx, cy);

          if (frame === undefined && !pendingSpriteRedraws.has(sp.dexId)) {
            pendingSpriteRedraws.add(sp.dexId);
            void loadPmdSpriteFrame(sp.dexId).then((loaded) => {
              pendingSpriteRedraws.delete(sp.dexId);
              if (loaded && arenaCanvas.isConnected) {
                drawArenaCanvas();
              }
            });
          }
        }

        if (sp.isBoss) {
          arenaCtx.fillStyle = "#d97706";
          arenaCtx.beginPath();
          arenaCtx.arc(cx + 10, cy - 11, 5.5, 0, Math.PI * 2);
          arenaCtx.fill();
          arenaCtx.strokeStyle = "#ffffff";
          arenaCtx.lineWidth = 1;
          arenaCtx.stroke();

          arenaCtx.fillStyle = "#ffffff";
          arenaCtx.font = "bold 7px Inter, sans-serif";
          arenaCtx.textAlign = "center";
          arenaCtx.textBaseline = "middle";
          arenaCtx.fillText("★", cx + 10, cy - 10.5);
        }
      });

      if (activeTool === "studio" && arenaHoverCell) {
        const px = arenaHoverCell.gx * TILE;
        const py = arenaHoverCell.gy * TILE;
        if (eyedropperMode) {
          arenaCtx.save();
          arenaCtx.strokeStyle = "#38bdf8";
          arenaCtx.lineWidth = 2;
          arenaCtx.setLineDash([4, 2]);
          arenaCtx.strokeRect(px + 1, py + 1, TILE - 2, TILE - 2);
          arenaCtx.restore();
        } else if (eraserMode) {
          arenaCtx.save();
          arenaCtx.strokeStyle = "#f87171";
          arenaCtx.lineWidth = 2;
          arenaCtx.setLineDash([4, 3]);
          arenaCtx.strokeRect(px + 1, py + 1, TILE - 2, TILE - 2);
          arenaCtx.restore();
        } else if (stampSelection) {
          const dw = stampSelection.cols * TILE;
          const dh = stampSelection.rows * TILE;
          arenaCtx.save();
          arenaCtx.beginPath();
          arenaCtx.rect(0, 0, arenaCanvas.width, arenaCanvas.height);
          arenaCtx.clip();
          arenaCtx.globalAlpha = 0.72;
          arenaCtx.imageSmoothingEnabled = false;
          arenaCtx.drawImage(
            stampSelection.img,
            stampSelection.sx,
            stampSelection.sy,
            stampSelection.sw,
            stampSelection.sh,
            px,
            py,
            dw,
            dh
          );
          arenaCtx.globalAlpha = 1;
          arenaCtx.strokeStyle = "rgba(56, 189, 248, 0.45)";
          arenaCtx.lineWidth = 1;
          for (let c = 1; c < stampSelection.cols; c++) {
            arenaCtx.beginPath();
            arenaCtx.moveTo(px + c * TILE, py);
            arenaCtx.lineTo(px + c * TILE, py + dh);
            arenaCtx.stroke();
          }
          for (let r = 1; r < stampSelection.rows; r++) {
            arenaCtx.beginPath();
            arenaCtx.moveTo(px, py + r * TILE);
            arenaCtx.lineTo(px + dw, py + r * TILE);
            arenaCtx.stroke();
          }
          arenaCtx.strokeStyle = "#38bdf8";
          arenaCtx.lineWidth = 2;
          arenaCtx.strokeRect(px + 1, py + 1, dw - 2, dh - 2);
          arenaCtx.restore();
        }
      }

      refreshLayerBar();
      updateStatusBar();
    };

    const pushUndoSnapshot = () => {
      undoStack.push({
        ground: groundCtx.getImageData(0, 0, groundBuffer.width, groundBuffer.height),
        overlay: overlayCtx.getImageData(0, 0, overlayBuffer.width, overlayBuffer.height),
        walls: new Set(workingWalls),
        obstacles: new Set(workingObstacles),
      });
      if (undoStack.length > 25) {
        undoStack.shift();
      }
      refreshLayerBar();
    };

    const performUndo = () => {
      const snap = undoStack.pop();
      if (!snap) return;
      groundCtx.putImageData(snap.ground, 0, 0);
      overlayCtx.putImageData(snap.overlay, 0, 0);
      workingWalls = new Set(snap.walls);
      workingObstacles = new Set(snap.obstacles);
      compositeBg();
      drawArenaCanvas();
      updateStatusBar();
    };

    const sampleTileFromArena = (gx: number, gy: number) => {
      const patch = document.createElement("canvas");
      patch.width = TILE;
      patch.height = TILE;
      const pctx = patch.getContext("2d")!;
      pctx.imageSmoothingEnabled = false;
      pctx.drawImage(bgBuffer, gx * TILE, gy * TILE, TILE, TILE, 0, 0, TILE, TILE);
      stampSelection = {
        img: patch,
        sx: 0,
        sy: 0,
        sw: TILE,
        sh: TILE,
        cols: 1,
        rows: 1,
        srcTileSize: TILE,
      };
      eyedropperMode = false;
      eraserMode = false;
      refreshLayerBar();
      drawArenaCanvas();
      renderRightInspector();
    };

    layerGroundBtn.addEventListener("click", () => {
      activeLayer = "ground";
      eraserMode = false;
      eyedropperMode = false;
      refreshLayerBar();
      drawArenaCanvas();
      renderRightInspector();
    });
    layerOverlayBtn.addEventListener("click", () => {
      activeLayer = "overlay";
      eraserMode = false;
      eyedropperMode = false;
      refreshLayerBar();
      drawArenaCanvas();
      renderRightInspector();
    });
    eyedropperBtn.addEventListener("click", () => {
      eyedropperMode = !eyedropperMode;
      if (eyedropperMode) eraserMode = false;
      refreshLayerBar();
      drawArenaCanvas();
    });
    eraserBtn.addEventListener("click", () => {
      eraserMode = !eraserMode;
      if (eraserMode) eyedropperMode = false;
      refreshLayerBar();
      drawArenaCanvas();
    });
    undoBtn.addEventListener("click", performUndo);
    clearOverlayBtn.addEventListener("click", () => {
      pushUndoSnapshot();
      overlayCtx.clearRect(0, 0, overlayBuffer.width, overlayBuffer.height);
      compositeBg();
      drawArenaCanvas();
    });

    const loadSelectedStageIntoEditor = () => {
      const { st, diff } = getCurrentStageDiff();
      const prevGen = workingGen;
      workingGen = st.gen || 1;
      if (prevGen !== workingGen) {
        selectedMapSourceId = "";
        sourceSearch = "";
        selectedTilesetId = "";
      }
      activeCrop = null;
      gridOriginLock = null;
      workingIsGym = Boolean(st.isGym);
      workingIsTrainerBattle = Boolean(st.isTrainerBattle);
      workingMapName = st.name;
      workingSubtitle = st.subtitle;
      workingDiffLabel = diff.label;
      workingWalls = new Set(diff.walls.map((w) => `${w.x},${w.y}`));
      workingObstacles = new Set((diff.obstacles ?? []).map((o) => `${o.x},${o.y}`));
      workingSpawns = diff.presetEnemies.map((e) => ({ ...e }));
      editingEncounterIdx = null;
      workingEncounters = diff.encounters.map((e) => ({ ...e }));
      selectedSpawnIdx = workingSpawns.length > 0 ? 0 : -1;
      undoStack.length = 0;

      genSelect.value = String(workingGen);
      modeSelect.value = workingIsGym ? "gym" : workingIsTrainerBattle ? "trainer" : "wild";
      mapNameInput.value = workingMapName;
      diffLabelInput.value = workingDiffLabel;
      spawnGenFilter = workingGen;
      encGenFilter = workingGen;
      const genRange = GENERATIONS.find((g) => g.gen === workingGen);
      if (genRange) {
        if (getGenForDex(brushDexId) !== workingGen) brushDexId = genRange.min;
        if (getGenForDex(encDexId) !== workingGen) encDexId = genRange.min;
      }

      const img = new Image();
      img.onload = () => {
        groundCtx.imageSmoothingEnabled = false;
        groundCtx.clearRect(0, 0, groundBuffer.width, groundBuffer.height);
        groundCtx.drawImage(img, 0, 0, groundBuffer.width, groundBuffer.height);
        overlayCtx.clearRect(0, 0, overlayBuffer.width, overlayBuffer.height);
        compositeBg();
        drawArenaCanvas();
      };
      img.src = diff.image.startsWith("data:") ? diff.image : `./assets/${diff.image}`;
      refreshLayerBar();
      updateStatusBar();
      renderRightInspector();
    };

    refreshStageSelect();

    stageSelect.addEventListener("change", () => {
      const [mid, dStr] = stageSelect.value.split("::");
      activeMapId = mid;
      activeDiffNum = Number(dStr);
      loadSelectedStageIntoEditor();
    });

    genSelect.addEventListener("change", () => {
      workingGen = Number(genSelect.value) || 1;
      spawnGenFilter = workingGen;
      encGenFilter = workingGen;
      sourceSearch = "";
      selectedMapSourceId = "";
      selectedTilesetId = "";
      activeCrop = null;
      gridOriginLock = null;
      const genRange = GENERATIONS.find((g) => g.gen === workingGen);
      if (genRange) {
        if (getGenForDex(brushDexId) !== workingGen) brushDexId = genRange.min;
        if (getGenForDex(encDexId) !== workingGen) encDexId = genRange.min;
      }
      updateStatusBar();
      renderRightInspector();
    });

    modeSelect.addEventListener("change", () => {
      workingIsGym = modeSelect.value === "gym";
      workingIsTrainerBattle = modeSelect.value === "trainer";
      drawArenaCanvas();
      renderRightInspector();
    });

    mapNameInput.addEventListener("input", () => {
      workingMapName = mapNameInput.value;
    });
    diffLabelInput.addEventListener("input", () => {
      workingDiffLabel = diffLabelInput.value;
    });

    newMapBtn.addEventListener("click", () => {
      const gen = Number(genSelect.value) || 2;
      const genInfo = GENERATIONS.find((g) => g.gen === gen) ?? GENERATIONS[1];
      const uid = `custom_g${gen}_${Date.now().toString(36).slice(-4)}`;
      const { diff: templateDiff } = getCurrentStageDiff();
      const borderWalls: GridPoint[] = [];
      for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
          if (x === 0 || x === GRID_W - 1 || y === 0 || y === GRID_H - 1) {
            borderWalls.push({ x, y });
          }
        }
      }
      const newStage: MapStageDef = {
        id: uid,
        name: `Nova Fase ${genInfo.name}`,
        subtitle: `Cenário ${genInfo.name} (Gen ${gen})`,
        isGym: false,
        gen,
        capRange: "0-100",
        difficulties: [
          {
            difficulty: 1,
            label: "1 (Lv. 5–10)",
            sceneKey: `${uid}_1`,
            image: templateDiff.image,
            gridWidth: GRID_W,
            gridHeight: GRID_H,
            walls: borderWalls,
            obstacles: [],
            presetEnemies: [
              { x: 10, y: 5, dexId: genInfo.min, level: 5, isBoss: false, isFixed: false },
            ],
            encounters: [
              { dexId: genInfo.min, lvlMin: 5, lvlMax: 8, chance: 50, isBoss: false, kind: "random" },
            ],
          },
        ],
      };
      stages.push(newStage);
      customMapsStore.upsertCustomStage(newStage);
      activeMapId = uid;
      activeDiffNum = 1;
      refreshStageSelect();
      loadSelectedStageIntoEditor();
    });

    newDiffBtn.addEventListener("click", () => {
      const { st, diff } = getCurrentStageDiff();
      const nextDiffNum = Math.max(...st.difficulties.map((d) => d.difficulty)) + 1;
      const newDiff = {
        difficulty: nextDiffNum,
        label: `${nextDiffNum}`,
        sceneKey: `${st.id}_${nextDiffNum}`,
        image: diff.image.startsWith("data:") ? diff.image : diff.image,
        gridWidth: GRID_W,
        gridHeight: GRID_H,
        walls: diff.walls.map((w) => ({ ...w })),
        obstacles: (diff.obstacles ?? []).map((o) => ({ ...o })),
        presetEnemies: diff.presetEnemies.map((e) => ({ ...e })),
        encounters: diff.encounters.map((e) => ({ ...e })),
      };
      st.difficulties.push(newDiff);
      customMapsStore.upsertCustomStage(structuredClone(st));
      activeDiffNum = nextDiffNum;
      refreshStageSelect();
      loadSelectedStageIntoEditor();
    });

    // Source assets state
    let sources: FireRedSourceEntry[] = [];
    let studioSourceTab: "tileset" | "map" | "props" | "pmdo" = "map";
    let mapInteractionMode: "stamp" | "crop15x11" = "crop15x11";
    let selectedMapSourceId = "";
    let sourceSearch = "";
    let cropZoomMode: "auto" | "1x" | "1.5x" | "2x" | "full" = "auto";
    let cropSnapMode: "tile" | "fine" | "free" = "tile";
    let stampTileMode: "32" | "24" | "16" | "auto" = "32";
    let selectedTilesetId = "";
    let selectedPropsId = "";
    let selectedPmdoId = "";
    let showAllGenSources = false;
    let stampSelection: StampSelection | null = null;
    let activeCrop: ActiveCropState | null = null;
    let gridOriginLock: { ox: number; oy: number } | null = null;
    let activeCropNudgeFn: ((dx: number, dy: number, dz: number) => void) | null = null;
    let sourceLoadToken = 0;

    const renderRightInspector = () => {
      rightCol.innerHTML = "";
      activeCropNudgeFn = null;

      if (activeTool === "wall") {
        rightCol.innerHTML = `
          <div style="color:#f5c221;font-size:14px;font-weight:800">Paredes & Obstáculos</div>
          <div style="font-size:12px;color:#cdd6e8;line-height:1.35">Escolha o pincel e clique/arraste no grid 15×11 à esquerda. Pintar um tipo por cima do outro converte o tile.</div>
        `;

        const brushRow = document.createElement("div");
        brushRow.style.display = "grid";
        brushRow.style.gridTemplateColumns = "1fr 1fr";
        brushRow.style.gap = "8px";
        brushRow.style.marginTop = "4px";

        const isWallBrush = collisionBrush === "wall";
        const wallBrushBtn = document.createElement("button");
        wallBrushBtn.type = "button";
        wallBrushBtn.className = `btn ${isWallBrush ? "btn-accent" : "btn-card"}`;
        wallBrushBtn.style.minHeight = "44px";
        wallBrushBtn.style.flexDirection = "column";
        wallBrushBtn.style.alignItems = "flex-start";
        wallBrushBtn.style.padding = "8px 10px";
        wallBrushBtn.innerHTML = `
          <span style="font-weight:800;color:${isWallBrush ? "#7f1d1d" : "#fca5a5"}">🧱 Parede (Vermelho)</span>
          <span style="font-size:11px;color:${isWallBrush ? "#1e293b" : "#cbd5e1"};font-weight:600">Bloqueia passo, dash e tiros</span>
        `;
        wallBrushBtn.addEventListener("click", () => {
          collisionBrush = "wall";
          renderRightInspector();
        });

        const isObsBrush = collisionBrush === "obstacle";
        const obsBrushBtn = document.createElement("button");
        obsBrushBtn.type = "button";
        obsBrushBtn.className = `btn ${isObsBrush ? "btn-accent" : "btn-card"}`;
        obsBrushBtn.style.minHeight = "44px";
        obsBrushBtn.style.flexDirection = "column";
        obsBrushBtn.style.alignItems = "flex-start";
        obsBrushBtn.style.padding = "8px 10px";
        obsBrushBtn.innerHTML = `
          <span style="font-weight:800;color:${isObsBrush ? "#0c4a6e" : "#67e8f9"}">🌊 Obstáculo (Ciano)</span>
          <span style="font-size:11px;color:${isObsBrush ? "#1e293b" : "#cbd5e1"};font-weight:600">Bloqueia passo/dash; tiros passam</span>
        `;
        obsBrushBtn.addEventListener("click", () => {
          collisionBrush = "obstacle";
          renderRightInspector();
        });

        brushRow.append(wallBrushBtn, obsBrushBtn);

        const actionsRow = document.createElement("div");
        actionsRow.style.display = "flex";
        actionsRow.style.flexWrap = "wrap";
        actionsRow.style.gap = "8px";
        actionsRow.style.marginTop = "6px";

        const clearBtn = document.createElement("button");
        clearBtn.type = "button";
        clearBtn.className = "btn btn-secondary";
        clearBtn.style.minHeight = "36px";
        clearBtn.textContent = "Limpar Internas (Manter Borda)";
        clearBtn.addEventListener("click", () => {
          pushUndoSnapshot();
          workingWalls.clear();
          workingObstacles.clear();
          for (let y = 0; y < GRID_H; y++) {
            for (let x = 0; x < GRID_W; x++) {
              if (x === 0 || x === GRID_W - 1 || y === 0 || y === GRID_H - 1) {
                workingWalls.add(`${x},${y}`);
              }
            }
          }
          drawArenaCanvas();
          updateStatusBar();
        });

        const clearObsBtn = document.createElement("button");
        clearObsBtn.type = "button";
        clearObsBtn.className = "btn btn-secondary";
        clearObsBtn.style.minHeight = "36px";
        clearObsBtn.textContent = "Limpar Só Obstáculos";
        clearObsBtn.addEventListener("click", () => {
          pushUndoSnapshot();
          workingObstacles.clear();
          drawArenaCanvas();
          updateStatusBar();
        });

        actionsRow.append(clearBtn, clearObsBtn);
        rightCol.append(brushRow, actionsRow);
        return;
      }

      if (activeTool === "spawn") {
        const activeSp =
          selectedSpawnIdx >= 0 && selectedSpawnIdx < workingSpawns.length
            ? workingSpawns[selectedSpawnIdx]
            : null;

        const title = document.createElement("div");
        title.style.display = "flex";
        title.style.justifyContent = "space-between";
        title.style.alignItems = "center";
        title.innerHTML = `<span style="color:#f5c221;font-size:14px">${
          activeSp
            ? `Editando Spawn (${activeSp.x},${activeSp.y})`
            : "Novo Spawn (clique no grid)"
        }</span>`;

        if (activeSp) {
          const delBtn = document.createElement("button");
          delBtn.className = "btn btn-secondary";
          delBtn.style.padding = "3px 8px";
          delBtn.style.fontSize = "11px";
          delBtn.textContent = "Remover Spawn";
          delBtn.addEventListener("click", () => {
            workingSpawns.splice(selectedSpawnIdx, 1);
            selectedSpawnIdx = workingSpawns.length > 0 ? Math.min(selectedSpawnIdx, workingSpawns.length - 1) : -1;
            drawArenaCanvas();
            renderRightInspector();
          });
          title.append(delBtn);
        }

        const curDex = activeSp ? activeSp.dexId : brushDexId;
        const curLvl = activeSp ? activeSp.level : brushLevel;
        const curBoss = activeSp ? activeSp.isBoss : brushIsBoss;
        const curFixed = activeSp ? Boolean(activeSp.isFixed) : brushIsFixed;
        const curMove = activeSp ? (activeSp.moveSlug ?? "") : brushMoveSlug;
        const noCaptureMode = workingIsGym || workingIsTrainerBattle;
        const isWildSlot = !noCaptureMode && !curFixed && !curBoss;

        const flagsRow = document.createElement("div");
        flagsRow.style.display = "flex";
        flagsRow.style.flexWrap = "wrap";
        flagsRow.style.gap = "12px";

        const fixedLbl = document.createElement("label");
        fixedLbl.style.fontSize = "12px";
        fixedLbl.style.display = "flex";
        fixedLbl.style.alignItems = "center";
        fixedLbl.style.gap = "5px";
        const fixedChk = document.createElement("input");
        fixedChk.id = "map-editor-spawn-fixed";
        fixedChk.name = "mapEditorSpawnFixed";
        fixedChk.type = "checkbox";
        fixedChk.checked = noCaptureMode ? true : curFixed;
        if (noCaptureMode) {
          fixedChk.disabled = true;
          fixedLbl.title = "No modo Ginásio / Treinador todos os spawns são fixos.";
        }
        fixedLbl.append(fixedChk, "Spawn Fixo (escolher Pokémon)");

        const bossLbl = document.createElement("label");
        bossLbl.style.fontSize = "12px";
        bossLbl.style.display = "flex";
        bossLbl.style.alignItems = "center";
        bossLbl.style.gap = "5px";
        const bossChk = document.createElement("input");
        bossChk.id = "map-editor-spawn-boss";
        bossChk.name = "mapEditorSpawnBoss";
        bossChk.type = "checkbox";
        bossChk.checked = curBoss;
        bossLbl.append(bossChk, "Boss (Coroa)");

        flagsRow.append(fixedLbl, bossLbl);

        const listTitle = document.createElement("div");
        listTitle.style.fontSize = "12px";
        listTitle.style.color = "#f5c221";
        listTitle.style.marginTop = "4px";
        listTitle.textContent = `Spawns no Grid (${workingSpawns.length})`;

        const spawnList = document.createElement("div");
        spawnList.style.display = "flex";
        spawnList.style.flexDirection = "column";
        spawnList.style.gap = "4px";

        const renderSpawnList = () => {
          spawnList.innerHTML = "";
          listTitle.textContent = `Spawns no Grid (${workingSpawns.length})`;
          workingSpawns.forEach((sp, idx) => {
            const spIsWild = !noCaptureMode && !sp.isBoss && !sp.isFixed;
            const row = document.createElement("button");
            row.className = `btn ${idx === selectedSpawnIdx ? "btn-accent" : "btn-card"}`;
            row.style.padding = "5px 8px";
            row.style.fontSize = "11px";
            row.style.justifyContent = "flex-start";
            row.style.gap = "6px";
            if (spIsWild) {
              row.textContent = `(${sp.x},${sp.y}) [?] Encontro Selvagem`;
            } else {
              const spName = gameDb.getPokemon(sp.dexId)?.name ?? `#${sp.dexId}`;
              const mv = sp.moveSlug ? gameDb.getMove(sp.moveSlug) : null;
              const kindTag = sp.isBoss ? "BOSS" : "Fixo";
              const textSpan = document.createElement("span");
              textSpan.textContent = `(${sp.x},${sp.y}) [${kindTag}] ${spName} Lv.${sp.level}${mv ? ` • ${mv.name} (${mv.range})` : ""}`;
              row.append(createPmdPortrait(sp.dexId, false, 20), textSpan);
            }
            row.addEventListener("click", () => {
              selectedSpawnIdx = idx;
              drawArenaCanvas();
              renderRightInspector();
            });
            spawnList.append(row);
          });
        };

        const applySpawnFlags = () => {
          brushIsFixed = noCaptureMode ? true : fixedChk.checked;
          brushIsBoss = bossChk.checked;
          if (activeSp) {
            activeSp.isFixed = noCaptureMode ? true : fixedChk.checked;
            activeSp.isBoss = bossChk.checked;
            drawArenaCanvas();
          }
          renderRightInspector();
        };
        fixedChk.addEventListener("change", applySpawnFlags);
        bossChk.addEventListener("change", applySpawnFlags);

        if (isWildSlot) {
          const wildCard = document.createElement("div");
          wildCard.className = "sub-panel";
          wildCard.style.display = "flex";
          wildCard.style.flexDirection = "column";
          wildCard.style.gap = "8px";
          wildCard.style.padding = "10px";
          wildCard.style.borderColor = "rgba(62, 207, 117, 0.45)";

          const wildTitle = document.createElement("div");
          wildTitle.style.color = "#66e38f";
          wildTitle.style.fontWeight = "700";
          wildTitle.style.fontSize = "13px";
          wildTitle.textContent = "? Slot de Encontro Selvagem";

          const wildDesc = document.createElement("div");
          wildDesc.style.fontSize = "12px";
          wildDesc.style.color = "#cdd6e8";
          wildDesc.style.lineHeight = "1.4";
          wildDesc.textContent =
            workingEncounters.length > 0
              ? `Pokémon, nível e golpe deste slot são sorteados automaticamente da tabela Encontros Selvagens (${workingEncounters.length} ${workingEncounters.length === 1 ? "entrada configurada" : "entradas configuradas"}) ao iniciar a batalha.`
              : "Este slot sorteará Pokémon, nível e golpe da tabela Encontros Selvagens ao iniciar a batalha. Adicione pelo menos 1 espécie lá ou marque Spawn Fixo acima.";

          const goEncBtn = document.createElement("button");
          goEncBtn.type = "button";
          goEncBtn.className = "btn btn-accent";
          goEncBtn.style.padding = "6px 10px";
          goEncBtn.style.fontSize = "12px";
          goEncBtn.textContent = "🌿 Configurar Encontros Selvagens →";
          goEncBtn.addEventListener("click", () => {
            activeTool = "encounters";
            refreshToolButtons();
            renderRightInspector();
          });

          wildCard.append(wildTitle, wildDesc, goEncBtn);
          renderSpawnList();
          rightCol.append(title, flagsRow, wildCard, listTitle, spawnList);
          return;
        }

        const spawnPicker = createPokemonAutocomplete({
          idPrefix: "spawn",
          initialDex: curDex,
          genFilter: spawnGenFilter,
          searchText: spawnSearch,
          onGenFilterChange: (nextGen) => {
            spawnGenFilter = nextGen;
          },
          onSearchTextChange: (nextText) => {
            spawnSearch = nextText;
          },
          onSelect: (newDex) => {
            const nl = Math.max(1, Math.min(100, Number(lvlInput.value) || 5));
            populateMoveSelect(moveSelect, newDex, nl, moveSelect.value);
            syncSpawnChange(newDex);
          },
        });

        const moveSelect = document.createElement("select");
        moveSelect.id = "map-editor-spawn-move";
        moveSelect.name = "mapEditorSpawnMove";
        moveSelect.className = "filter-select";
        populateMoveSelect(moveSelect, curDex, curLvl, curMove);

        const lvlRow = document.createElement("div");
        lvlRow.style.display = "grid";
        lvlRow.style.gridTemplateColumns = "80px 1fr";
        lvlRow.style.gap = "6px";
        lvlRow.style.alignItems = "center";

        const lvlLbl = document.createElement("span");
        lvlLbl.style.fontSize = "12px";
        lvlLbl.style.color = "#cdd6e8";
        lvlLbl.textContent = "Nível:";

        const lvlInput = document.createElement("input");
        lvlInput.id = "map-editor-spawn-level";
        lvlInput.name = "mapEditorSpawnLevel";
        lvlInput.type = "number";
        lvlInput.min = "1";
        lvlInput.max = "100";
        lvlInput.value = String(curLvl);
        lvlInput.className = "filter-select";
        lvlRow.append(lvlLbl, lvlInput);

        const syncSpawnChange = (overrideDex?: number) => {
          const dVal = overrideDex ?? spawnPicker.getSelectedDex();
          const lVal = Math.max(1, Math.min(100, Number(lvlInput.value) || 5));
          const mVal = moveSelect.value;
          brushDexId = dVal;
          brushLevel = lVal;
          brushIsFixed = noCaptureMode ? true : fixedChk.checked;
          brushIsBoss = bossChk.checked;
          brushMoveSlug = mVal;
          if (activeSp) {
            activeSp.dexId = dVal;
            activeSp.level = lVal;
            activeSp.isFixed = brushIsFixed;
            activeSp.isBoss = brushIsBoss;
            if (mVal) activeSp.moveSlug = mVal;
            else delete activeSp.moveSlug;
            drawArenaCanvas();
            renderSpawnList();
          }
        };

        const onLvlUpdate = () => {
          const nd = spawnPicker.getSelectedDex();
          const nl = Math.max(1, Math.min(100, Number(lvlInput.value) || 5));
          populateMoveSelect(moveSelect, nd, nl, moveSelect.value);
          syncSpawnChange(nd);
        };
        moveSelect.addEventListener("change", () => syncSpawnChange());
        lvlInput.addEventListener("input", onLvlUpdate);
        lvlInput.addEventListener("change", onLvlUpdate);

        renderSpawnList();
        rightCol.append(title, flagsRow, spawnPicker.element, moveSelect, lvlRow, listTitle, spawnList);
        return;
      }

      if (activeTool === "encounters") {
        const title = document.createElement("div");
        title.style.color = "#f5c221";
        title.style.fontSize = "14px";
        title.textContent = "Tabela de Encontros Selvagens";

        const formBox = document.createElement("div");
        formBox.className = "sub-panel";
        formBox.style.display = "flex";
        formBox.style.flexDirection = "column";
        formBox.style.gap = "6px";
        formBox.style.padding = "8px";

        const encPicker = createPokemonAutocomplete({
          idPrefix: "enc",
          initialDex: encDexId,
          genFilter: encGenFilter,
          searchText: encSearch,
          onGenFilterChange: (nextGen) => {
            encGenFilter = nextGen;
          },
          onSearchTextChange: (nextText) => {
            encSearch = nextText;
          },
          onSelect: (newDex) => {
            encDexId = newDex;
            const maxL = Math.max(1, Math.min(100, Number(lvlMaxIn.value) || encLvlMax));
            populateMoveSelect(eMoveSelect, encDexId, maxL, eMoveSelect.value);
          },
        });

        const eMoveSelect = document.createElement("select");
        eMoveSelect.id = "enc-move-select";
        eMoveSelect.name = "encMoveSelect";
        eMoveSelect.className = "filter-select";
        populateMoveSelect(eMoveSelect, encDexId, encLvlMax, encMoveSlug);

        const numRow = document.createElement("div");
        numRow.style.display = "grid";
        numRow.style.gridTemplateColumns = "1fr 1fr 1fr 1fr";
        numRow.style.gap = "5px";

        const lvlMinIn = document.createElement("input");
        lvlMinIn.id = "enc-lvl-min";
        lvlMinIn.name = "encLvlMin";
        lvlMinIn.type = "number";
        lvlMinIn.min = "1";
        lvlMinIn.max = "100";
        lvlMinIn.value = String(encLvlMin);
        lvlMinIn.className = "filter-select";
        lvlMinIn.title = "Nível Mínimo";

        const lvlMaxIn = document.createElement("input");
        lvlMaxIn.id = "enc-lvl-max";
        lvlMaxIn.name = "encLvlMax";
        lvlMaxIn.type = "number";
        lvlMaxIn.min = "1";
        lvlMaxIn.max = "100";
        lvlMaxIn.value = String(encLvlMax);
        lvlMaxIn.className = "filter-select";
        lvlMaxIn.title = "Nível Máximo";

        const chanceIn = document.createElement("input");
        chanceIn.id = "enc-chance";
        chanceIn.name = "encChance";
        chanceIn.type = "number";
        chanceIn.min = "1";
        chanceIn.max = "1000";
        chanceIn.value = String(encChance);
        chanceIn.className = "filter-select";
        chanceIn.title = "Peso / Chance";

        const kindSel = document.createElement("select");
        kindSel.id = "enc-kind";
        kindSel.name = "encKind";
        kindSel.className = "filter-select";
        kindSel.innerHTML = `<option value="random">Aleatório</option><option value="fixed">Fixo</option>`;
        kindSel.value = encKind;

        numRow.append(lvlMinIn, lvlMaxIn, chanceIn, kindSel);

        const bottomFormRow = document.createElement("div");
        bottomFormRow.style.display = "flex";
        bottomFormRow.style.justifyContent = "space-between";
        bottomFormRow.style.alignItems = "center";

        const eBossLbl = document.createElement("label");
        eBossLbl.style.fontSize = "12px";
        eBossLbl.style.display = "flex";
        eBossLbl.style.alignItems = "center";
        eBossLbl.style.gap = "5px";
        const eBossChk = document.createElement("input");
        eBossChk.id = "enc-is-boss";
        eBossChk.name = "encIsBoss";
        eBossChk.type = "checkbox";
        eBossChk.checked = encIsBoss;
        eBossLbl.append(eBossChk, "Boss");

        if (editingEncounterIdx !== null && editingEncounterIdx >= workingEncounters.length) {
          editingEncounterIdx = null;
        }
        const isEditingEnc = editingEncounterIdx !== null;

        const btnGroup = document.createElement("div");
        btnGroup.style.display = "flex";
        btnGroup.style.gap = "5px";
        btnGroup.style.alignItems = "center";

        if (isEditingEnc) {
          const cancelEditBtn = document.createElement("button");
          cancelEditBtn.className = "btn btn-secondary";
          cancelEditBtn.style.padding = "5px 8px";
          cancelEditBtn.style.fontSize = "11.5px";
          cancelEditBtn.textContent = "Cancelar";
          cancelEditBtn.addEventListener("click", () => {
            editingEncounterIdx = null;
            renderRightInspector();
          });
          btnGroup.append(cancelEditBtn);
        }

        const addEncBtn = document.createElement("button");
        addEncBtn.className = "btn btn-primary";
        addEncBtn.style.padding = "5px 12px";
        addEncBtn.style.fontSize = "12px";
        addEncBtn.textContent = isEditingEnc ? "💾 Salvar Edição" : "+ Adicionar Encontro";
        btnGroup.append(addEncBtn);

        bottomFormRow.append(eBossLbl, btnGroup);
        formBox.append(encPicker.element, eMoveSelect, numRow, bottomFormRow);

        const onEncLvlChange = () => {
          const maxL = Math.max(1, Math.min(100, Number(lvlMaxIn.value) || encLvlMax));
          populateMoveSelect(eMoveSelect, encPicker.getSelectedDex(), maxL, eMoveSelect.value);
        };
        lvlMaxIn.addEventListener("input", onEncLvlChange);
        lvlMaxIn.addEventListener("change", onEncLvlChange);

        addEncBtn.addEventListener("click", () => {
          encDexId = encPicker.getSelectedDex();
          encLvlMin = Math.max(1, Math.min(100, Number(lvlMinIn.value) || 1));
          encLvlMax = Math.max(encLvlMin, Math.min(100, Number(lvlMaxIn.value) || encLvlMin));
          encChance = Math.max(1, Number(chanceIn.value) || 10);
          encKind = kindSel.value === "fixed" ? "fixed" : "random";
          encIsBoss = eBossChk.checked;
          encMoveSlug = eMoveSelect.value;

          const entry = {
            dexId: encDexId,
            lvlMin: encLvlMin,
            lvlMax: encLvlMax,
            chance: encChance,
            isBoss: encIsBoss,
            kind: encKind,
            ...(encMoveSlug ? { moveSlug: encMoveSlug } : {}),
          };
          if (editingEncounterIdx !== null && editingEncounterIdx < workingEncounters.length) {
            workingEncounters[editingEncounterIdx] = entry;
            editingEncounterIdx = null;
          } else {
            workingEncounters.push(entry);
          }
          drawArenaCanvas();
          renderRightInspector();
        });

        const listWrap = document.createElement("div");
        listWrap.style.display = "flex";
        listWrap.style.flexDirection = "column";
        listWrap.style.gap = "5px";

        const randTotal = workingEncounters
          .filter((e) => e.kind === "random" && !e.isBoss)
          .reduce((acc, e) => acc + e.chance, 0);

        workingEncounters.forEach((enc, idx) => {
          const sp = gameDb.getPokemon(enc.dexId);
          const pct =
            enc.kind === "random" && !enc.isBoss && randTotal > 0
              ? (enc.chance / randTotal) * 100
              : 100;
          const isRowEditing = editingEncounterIdx === idx;
          const row = document.createElement("div");
          row.className = "sub-panel";
          row.style.display = "flex";
          row.style.justifyContent = "space-between";
          row.style.alignItems = "center";
          row.style.gap = "6px";
          row.style.padding = "6px 8px";
          row.style.borderColor = isRowEditing ? "#38bdf8" : getRarityColor(pct);
          if (isRowEditing) {
            row.style.background = "rgba(56, 189, 248, 0.12)";
          }
          row.style.fontSize = "12px";

          const mvText = enc.moveSlug
            ? ` • ${gameDb.getMove(enc.moveSlug).name} (${gameDb.getMove(enc.moveSlug).range})`
            : "";
          const info = document.createElement("div");
          info.innerHTML = `<div><strong>#${String(enc.dexId).padStart(3, "0")} ${sp?.name ?? "?"}</strong> ${enc.isBoss ? "[BOSS]" : enc.kind === "fixed" ? "[FIXO]" : `${pct.toFixed(1)}%`}</div><div style="font-size:11px;color:#9aa7c2">Lv.${enc.lvlMin}–${enc.lvlMax} • Peso: ${enc.chance}${mvText}</div>`;

          const rowBtns = document.createElement("div");
          rowBtns.style.display = "flex";
          rowBtns.style.gap = "4px";
          rowBtns.style.flexShrink = "0";

          const editBtn = document.createElement("button");
          editBtn.className = "btn btn-secondary";
          editBtn.style.padding = "3px 8px";
          editBtn.style.fontSize = "11px";
          editBtn.title = "Editar encontro";
          editBtn.textContent = "✏️";
          editBtn.addEventListener("click", () => {
            encDexId = enc.dexId;
            encLvlMin = enc.lvlMin;
            encLvlMax = enc.lvlMax;
            encChance = enc.chance;
            encKind = enc.kind;
            encIsBoss = enc.isBoss;
            encMoveSlug = enc.moveSlug ?? "";
            encSearch = "";
            editingEncounterIdx = idx;
            renderRightInspector();
          });

          const rem = document.createElement("button");
          rem.className = "btn btn-secondary";
          rem.style.padding = "3px 8px";
          rem.style.fontSize = "11px";
          rem.textContent = "X";
          rem.addEventListener("click", () => {
            workingEncounters.splice(idx, 1);
            if (editingEncounterIdx === idx) {
              editingEncounterIdx = null;
            } else if (editingEncounterIdx !== null && editingEncounterIdx > idx) {
              editingEncounterIdx -= 1;
            }
            drawArenaCanvas();
            renderRightInspector();
          });

          rowBtns.append(editBtn, rem);
          row.append(info, rowBtns);
          listWrap.append(row);
        });

        rightCol.append(title, formBox, listWrap);
        return;
      }

      if (activeTool === "studio") {
        const genName = GENERATIONS.find((g) => g.gen === workingGen)?.name ?? `Gen ${workingGen}`;

        const fileInput = document.createElement("input");
        fileInput.type = "file";
        fileInput.accept = "image/png,image/webp,image/*";
        fileInput.style.display = "none";
        fileInput.addEventListener("change", () => {
          const f = fileInput.files?.[0];
          if (!f) return;
          const reader = new FileReader();
          reader.onload = () => {
            const im = new Image();
            im.onload = () => {
              activeCrop = null;
      gridOriginLock = null;
              pushUndoSnapshot();
              groundCtx.imageSmoothingEnabled = false;
              groundCtx.clearRect(0, 0, groundBuffer.width, groundBuffer.height);
              groundCtx.drawImage(im, 0, 0, groundBuffer.width, groundBuffer.height);
              overlayCtx.clearRect(0, 0, overlayBuffer.width, overlayBuffer.height);
              compositeBg();
              drawArenaCanvas();
            };
            im.src = String(reader.result);
          };
          reader.readAsDataURL(f);
        });

        const sourceTabRow = document.createElement("div");
        sourceTabRow.style.display = "flex";
        sourceTabRow.style.flexWrap = "wrap";
        sourceTabRow.style.gap = "6px";
        sourceTabRow.style.alignItems = "center";

        const tabMapBtn = document.createElement("button");
        tabMapBtn.type = "button";
        tabMapBtn.className = `btn ${studioSourceTab === "map" ? "btn-accent" : "btn-card"}`;
        tabMapBtn.style.fontSize = "11px";
        tabMapBtn.style.padding = "5px 9px";
        tabMapBtn.textContent = "🗺️ Recortar Mapa";
        tabMapBtn.addEventListener("click", () => {
          studioSourceTab = "map";
          renderRightInspector();
        });

        const tabTilesetBtn = document.createElement("button");
        tabTilesetBtn.type = "button";
        tabTilesetBtn.className = `btn ${studioSourceTab === "tileset" ? "btn-accent" : "btn-card"}`;
        tabTilesetBtn.style.fontSize = "11px";
        tabTilesetBtn.style.padding = "5px 9px";
        tabTilesetBtn.textContent = "✨ Tilesets";
        tabTilesetBtn.addEventListener("click", () => {
          studioSourceTab = "tileset";
          renderRightInspector();
        });

        const tabPropsBtn = document.createElement("button");
        tabPropsBtn.type = "button";
        tabPropsBtn.className = `btn ${studioSourceTab === "props" ? "btn-accent" : "btn-card"}`;
        tabPropsBtn.style.fontSize = "11px";
        tabPropsBtn.style.padding = "5px 9px";
        tabPropsBtn.textContent = "🪨 Props Coringa";
        tabPropsBtn.title = "Props transparentes universais (auto-ativa Camada 2 Objetos)";
        tabPropsBtn.addEventListener("click", () => {
          studioSourceTab = "props";
          activeLayer = "overlay";
          eraserMode = false;
          eyedropperMode = false;
          refreshLayerBar();
          renderRightInspector();
        });

        const tabPmdoBtn = document.createElement("button");
        tabPmdoBtn.type = "button";
        tabPmdoBtn.className = `btn ${studioSourceTab === "pmdo" ? "btn-accent" : "btn-card"}`;
        tabPmdoBtn.style.fontSize = "11px";
        tabPmdoBtn.style.padding = "5px 9px";
        tabPmdoBtn.textContent = "🌀 PMDO";
        tabPmdoBtn.title = "Tilesets 2D oficiais de Mystery Dungeon (24×24)";
        tabPmdoBtn.addEventListener("click", () => {
          studioSourceTab = "pmdo";
          renderRightInspector();
        });

        const uploadBtn = document.createElement("button");
        uploadBtn.type = "button";
        uploadBtn.className = "btn btn-info";
        uploadBtn.style.fontSize = "11px";
        uploadBtn.style.padding = "5px 9px";
        uploadBtn.textContent = "📁 PNG Custom";
        uploadBtn.addEventListener("click", () => fileInput.click());

        const allGenLbl = document.createElement("label");
        allGenLbl.style.display =
          studioSourceTab === "props" || studioSourceTab === "pmdo" ? "none" : "inline-flex";
        allGenLbl.style.alignItems = "center";
        allGenLbl.style.gap = "4px";
        allGenLbl.style.fontSize = "11px";
        allGenLbl.style.color = "#cdd6e8";
        allGenLbl.style.marginLeft = "auto";
        allGenLbl.style.whiteSpace = "nowrap";
        const allGenChk = document.createElement("input");
        allGenChk.type = "checkbox";
        allGenChk.checked = showAllGenSources;
        allGenChk.addEventListener("change", () => {
          showAllGenSources = allGenChk.checked;
          renderRightInspector();
        });
        allGenLbl.append(allGenChk, "Todas Gens");
        sourceTabRow.append(fileInput, tabMapBtn, tabTilesetBtn, tabPropsBtn, tabPmdoBtn, uploadBtn, allGenLbl);

        const controlsRow = document.createElement("div");
        controlsRow.style.display = "flex";
        controlsRow.style.flexWrap = "wrap";
        controlsRow.style.gap = "6px";
        controlsRow.style.alignItems = "center";

        const searchIn = document.createElement("input");
        searchIn.id = "map-editor-source-search";
        searchIn.name = "mapEditorSourceSearch";
        searchIn.type = "text";
        searchIn.className = "filter-select";
        searchIn.style.flex = "1";
        searchIn.style.minWidth = "130px";
        searchIn.placeholder =
          studioSourceTab === "props"
            ? "Filtrar props..."
            : studioSourceTab === "pmdo"
              ? "Buscar bioma PMDO..."
              : studioSourceTab === "tileset"
                ? `Buscar tileset (${genName})...`
                : `Buscar local de ${genName}...`;
        searchIn.value = sourceSearch;
        controlsRow.append(searchIn);

        const modeSel = document.createElement("select");
        modeSel.id = "map-editor-studio-mode";
        modeSel.className = "filter-select";
        modeSel.style.width = "142px";
        if (studioSourceTab === "map") {
          const optCrop = document.createElement("option");
          optCrop.value = "crop15x11";
          optCrop.textContent = "📐 Recorte 15×11";
          const optStamp = document.createElement("option");
          optStamp.value = "stamp";
          optStamp.textContent = "🖌️ Pegar Pedaço N×M";
          if (mapInteractionMode === "crop15x11") optCrop.selected = true;
          else optStamp.selected = true;
          modeSel.append(optCrop, optStamp);
          controlsRow.append(modeSel);
        }

        const snapSelect = document.createElement("select");
        snapSelect.id = "map-editor-crop-snap";
        snapSelect.name = "mapEditorCropSnap";
        snapSelect.className = "filter-select";
        snapSelect.style.width = "102px";
        const snapOpts: Array<{ id: typeof cropSnapMode; label: string }> = [
          { id: "tile", label: "Snap: Grid" },
          { id: "fine", label: "Snap: 4px" },
          { id: "free", label: "Snap: 1px" },
        ];
        for (const s of snapOpts) {
          const opt = document.createElement("option");
          opt.value = s.id;
          opt.textContent = s.label;
          if (cropSnapMode === s.id) opt.selected = true;
          snapSelect.append(opt);
        }
        controlsRow.append(snapSelect);

        const zoomSelect = document.createElement("select");
        zoomSelect.id = "map-editor-crop-zoom";
        zoomSelect.name = "mapEditorCropZoom";
        zoomSelect.className = "filter-select";
        zoomSelect.style.width = "138px";
        if (studioSourceTab === "map" && mapInteractionMode === "crop15x11") {
          const zoomOpts: Array<{ id: typeof cropZoomMode; label: string }> = [
            { id: "auto", label: "Auto 1:1 (15×11)" },
            { id: "1x", label: "16px/tile (240×176)" },
            { id: "1.5x", label: "24px/tile (360×264)" },
            { id: "2x", label: "32px/tile (480×352)" },
            { id: "full", label: "Mapa Inteiro" },
          ];
          for (const z of zoomOpts) {
            const opt = document.createElement("option");
            opt.value = z.id;
            opt.textContent = z.label;
            if (cropZoomMode === z.id) opt.selected = true;
            zoomSelect.append(opt);
          }
          controlsRow.append(zoomSelect);
        }

        const stampTileSelect = document.createElement("select");
        stampTileSelect.id = "map-editor-stamp-tile";
        stampTileSelect.name = "mapEditorStampTile";
        stampTileSelect.className = "filter-select";
        stampTileSelect.style.width = "122px";
        if (studioSourceTab === "map" && mapInteractionMode === "stamp") {
          const tileOpts: Array<{ id: typeof stampTileMode; label: string }> = [
            { id: "32", label: "Tile: 32px" },
            { id: "24", label: "Tile: 24px" },
            { id: "16", label: "Tile: 16px" },
            { id: "auto", label: "Tile: Auto" },
          ];
          for (const t of tileOpts) {
            const opt = document.createElement("option");
            opt.value = t.id;
            opt.textContent = t.label;
            if (stampTileMode === t.id) opt.selected = true;
            stampTileSelect.append(opt);
          }
          controlsRow.append(stampTileSelect);
        }

        const picker = document.createElement("select");
        picker.id = "map-editor-source-picker";
        picker.className = "filter-select";

        const nudgeBar = document.createElement("div");
        nudgeBar.style.display =
          studioSourceTab === "map" && mapInteractionMode === "crop15x11" ? "flex" : "none";
        nudgeBar.style.flexWrap = "wrap";
        nudgeBar.style.gap = "4px";
        nudgeBar.style.alignItems = "center";
        nudgeBar.style.padding = "5px 7px";
        nudgeBar.style.borderRadius = "6px";
        nudgeBar.style.background = "rgba(15, 23, 42, 0.72)";
        nudgeBar.style.border = "1px solid #334155";

        const makeNudgeBtn = (label: string, title: string, onClick: () => void) => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "btn btn-card";
          b.style.padding = "3px 7px";
          b.style.fontSize = "11px";
          b.title = title;
          b.textContent = label;
          b.addEventListener("click", onClick);
          return b;
        };

        const stepBtns: Record<typeof cropSnapMode, HTMLButtonElement> = {
          free: makeNudgeBtn("1px", "Mover de 1 em 1 pixel", () => {
            cropSnapMode = "free";
            snapSelect.value = "free";
            refreshNudgeReadout();
          }),
          fine: makeNudgeBtn("4px", "Mover de 4 em 4 pixels", () => {
            cropSnapMode = "fine";
            snapSelect.value = "fine";
            refreshNudgeReadout();
          }),
          tile: makeNudgeBtn("Tile", "Mover 1 tile inteiro", () => {
            cropSnapMode = "tile";
            snapSelect.value = "tile";
            refreshNudgeReadout();
          }),
        };

        const lockGridBtn = makeNudgeBtn(
          "📌 Travar Grid",
          "Trava a origem (offset) da grade no alinhamento atual do recorte",
          () => {
            if (gridOriginLock) {
              gridOriginLock = null;
            } else if (activeCrop) {
              const s = activeCrop.step || 16;
              gridOriginLock = { ox: activeCrop.cx % s, oy: activeCrop.cy % s };
            }
            refreshNudgeReadout();
          }
        );

        const cropReadout = document.createElement("span");
        cropReadout.style.fontSize = "11px";
        cropReadout.style.color = "#f5c221";
        cropReadout.style.marginLeft = "auto";

        const applyCropNudge = (dxSign: number, dySign: number, zoomTileDelta: number) => {
          if (!activeCrop) return;
          const curStep =
            cropSnapMode === "free" ? 1 : cropSnapMode === "fine" ? 4 : activeCrop.step;
          let nextCw = activeCrop.cw;
          let nextCh = activeCrop.ch;
          if (zoomTileDelta !== 0) {
            nextCw = Math.max(
              GRID_W * 8,
              Math.min(activeCrop.img.width, activeCrop.cw + zoomTileDelta * GRID_W)
            );
            nextCh = Math.max(
              GRID_H * 8,
              Math.min(activeCrop.img.height, activeCrop.ch + zoomTileDelta * GRID_H)
            );
            // Keep exact 15:11 aspect when clamping to image edges
            if (nextCw / GRID_W !== nextCh / GRID_H) {
              const pxPerTile = Math.max(
                8,
                Math.min(
                  Math.floor(activeCrop.img.width / GRID_W),
                  Math.floor(activeCrop.img.height / GRID_H),
                  Math.round(nextCw / GRID_W)
                )
              );
              nextCw = pxPerTile * GRID_W;
              nextCh = pxPerTile * GRID_H;
            }
          }
          const nextCx = Math.max(
            0,
            Math.min(activeCrop.img.width - nextCw, activeCrop.cx + dxSign * curStep)
          );
          const nextCy = Math.max(
            0,
            Math.min(activeCrop.img.height - nextCh, activeCrop.cy + dySign * curStep)
          );
          activeCrop.cx = nextCx;
          activeCrop.cy = nextCy;
          activeCrop.cw = nextCw;
          activeCrop.ch = nextCh;
          activeCrop.onNudgeUpdate(nextCx, nextCy, nextCw, nextCh);
          refreshNudgeReadout();
        };
        activeCropNudgeFn =
          studioSourceTab === "map" && mapInteractionMode === "crop15x11" ? applyCropNudge : null;

        const refreshNudgeReadout = () => {
          (Object.keys(stepBtns) as Array<typeof cropSnapMode>).forEach((k) => {
            stepBtns[k].className = `btn ${cropSnapMode === k ? "btn-accent" : "btn-card"}`;
          });
          if (gridOriginLock) {
            lockGridBtn.className = "btn btn-info";
            lockGridBtn.textContent = `📌 Grid (+${gridOriginLock.ox},+${gridOriginLock.oy})`;
          } else {
            lockGridBtn.className = "btn btn-card";
            lockGridBtn.textContent = "📌 Travar Grid";
          }
          lockGridBtn.disabled = !gridOriginLock && !activeCrop;
          if (!activeCrop) {
            cropReadout.textContent = "Clique no mapa para posicionar";
            return;
          }
          const pxTile = Math.round((activeCrop.cw / GRID_W) * 10) / 10;
          cropReadout.textContent = `(${activeCrop.cx},${activeCrop.cy}) • ${activeCrop.cw}×${activeCrop.ch} (${pxTile}px/tile)`;
        };

        const lblNudge = document.createElement("span");
        lblNudge.style.fontSize = "11px";
        lblNudge.style.color = "#9aa7c2";
        lblNudge.textContent = "Ajuste:";

        nudgeBar.append(
          lblNudge,
          stepBtns.free,
          stepBtns.fine,
          stepBtns.tile,
          makeNudgeBtn("←", "Mover recorte para esquerda", () => applyCropNudge(-1, 0, 0)),
          makeNudgeBtn("↑", "Mover recorte para cima", () => applyCropNudge(0, -1, 0)),
          makeNudgeBtn("↓", "Mover recorte para baixo", () => applyCropNudge(0, 1, 0)),
          makeNudgeBtn("→", "Mover recorte para direita", () => applyCropNudge(1, 0, 0)),
          makeNudgeBtn("➖ Zoom", "Aproxima (+detalhe / -1px por tile)", () => applyCropNudge(0, 0, -1)),
          makeNudgeBtn("➕ Zoom", "Afasta (+área / +1px por tile)", () => applyCropNudge(0, 0, 1)),
          lockGridBtn,
          cropReadout
        );

        const biomeBar = document.createElement("div");
        biomeBar.style.display = "flex";
        biomeBar.style.flexWrap = "wrap";
        biomeBar.style.gap = "4px";

        const hint = document.createElement("div");
        hint.style.fontSize = "11px";
        hint.style.color = "#cdd6e8";

        const srcScroll = document.createElement("div");
        srcScroll.style.maxHeight = "48vh";
        srcScroll.style.overflow = "auto";
        srcScroll.style.border = "1px solid #3f4c6b";
        srcScroll.style.borderRadius = "6px";
        srcScroll.style.backgroundColor = "#161b26";
        srcScroll.style.backgroundImage =
          "linear-gradient(45deg, #202737 25%, transparent 25%), linear-gradient(-45deg, #202737 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #202737 75%), linear-gradient(-45deg, transparent 75%, #202737 75%)";
        srcScroll.style.backgroundSize = "16px 16px";
        srcScroll.style.backgroundPosition = "0 0, 0 8px, 8px -8px, -8px 0px";

        const srcCanvas = document.createElement("canvas");
        srcCanvas.style.display = "block";
        srcCanvas.style.imageRendering = "pixelated";
        srcCanvas.style.cursor = "crosshair";
        srcScroll.append(srcCanvas);

        const isStampMode = studioSourceTab !== "map" || mapInteractionMode === "stamp";

        const formatStampHint = () => {
          const layerLabel = activeLayer === "overlay" ? "Objetos (Cam. 2)" : "Chão (Cam. 1)";
          if (!stampSelection) {
            if (studioSourceTab === "props") {
              return `Cam. 2 (Objetos) ativa! Clique num prop transparente abaixo para carimbar sobre o mapa (Dir: Parede).`;
            }
            return `Clique ou arraste tiles abaixo, ou use 💧 Pegar Tile (Alt+Clique na Arena) → ${layerLabel}.`;
          }
          return `Seleção: ${stampSelection.cols}×${stampSelection.rows} tile(s) (${stampSelection.sw}×${stampSelection.sh}px) • Esq: carimba em ${layerLabel} • Dir: Parede`;
        };

        const getTargetCropBox = (entry: FireRedSourceEntry): [number, number] => {
          if (cropZoomMode === "1x") return [240, 176];
          if (cropZoomMode === "1.5x") return [360, 264];
          if (cropZoomMode === "2x") return [480, 352];
          const ts = entry.tileSize || 16;
          return [15 * ts, 11 * ts];
        };

        const getCropSize = (im: HTMLImageElement, entry: FireRedSourceEntry): [number, number] => {
          if (cropZoomMode === "full") return [im.width, im.height];
          const [tw, th] = getTargetCropBox(entry);
          return [Math.min(im.width, tw), Math.min(im.height, th)];
        };

        const loadSelectedSource = (filtered: FireRedSourceEntry[]) => {
          const activeId =
            studioSourceTab === "tileset"
              ? selectedTilesetId
              : studioSourceTab === "props"
                ? selectedPropsId
                : studioSourceTab === "pmdo"
                  ? selectedPmdoId
                  : selectedMapSourceId;
          const entry = filtered.find((m) => m.id === activeId) ?? filtered[0];
          biomeBar.innerHTML = "";
          const reqToken = ++sourceLoadToken;

          if (!entry) {
            srcCanvas.width = 0;
            srcCanvas.height = 0;
            hint.textContent = "Nenhuma fonte encontrada neste filtro.";
            refreshNudgeReadout();
            return;
          }

          if (entry.biomes && entry.biomes.length > 0) {
            const stride = entry.tileSize || 32;
            for (const b of entry.biomes) {
              const btn = document.createElement("button");
              btn.type = "button";
              btn.className = "btn btn-card";
              btn.style.fontSize = "10.5px";
              btn.style.padding = "3px 7px";
              btn.textContent = `${b.label} (${b.tileCount})`;
              btn.addEventListener("click", () => {
                const scale = srcCanvas.clientWidth > 0 ? srcCanvas.clientWidth / srcCanvas.width : 1;
                srcScroll.scrollTo({
                  top: Math.max(0, Math.round(b.startRow * stride * scale)),
                  behavior: "smooth",
                });
              });
              biomeBar.append(btn);
            }
          }

          const im = new Image();
          im.onload = () => {
            if (reqToken !== sourceLoadToken || !srcCanvas.isConnected) return;
            srcCanvas.width = im.width;
            srcCanvas.height = im.height;
            srcCanvas.style.width =
              studioSourceTab !== "map" && im.width <= 512
                ? `${Math.max(im.width, 384)}px`
                : `${Math.max(im.width, 480)}px`;
            srcCanvas.style.maxWidth = studioSourceTab !== "map" ? "none" : "100%";

            const sctx = srcCanvas.getContext("2d")!;
            sctx.imageSmoothingEnabled = false;
            const srcTile =
              studioSourceTab === "map" && mapInteractionMode === "stamp"
                ? stampTileMode === "auto"
                  ? entry.tileSize || 32
                  : Number(stampTileMode)
                : entry.tileSize || 32;

            let lastCropRect: { cx: number; cy: number; cw: number; ch: number } | null =
              activeCrop && activeCrop.entryId === entry.id
                ? { cx: activeCrop.cx, cy: activeCrop.cy, cw: activeCrop.cw, ch: activeCrop.ch }
                : null;
            let activeDragRect: { sx: number; sy: number; sw: number; sh: number; cols: number; rows: number } | null =
              null;
            let draggingSel = false;
            let dragAnchor = { x: 0, y: 0 };

            const drawGridRect = (
              rx: number,
              ry: number,
              rw: number,
              rh: number,
              cols: number,
              rows: number,
              borderColor: string,
              gridColor: string,
              lw: number
            ) => {
              sctx.save();
              sctx.strokeStyle = gridColor;
              sctx.lineWidth = Math.max(1, Math.round(lw * 0.5));
              sctx.beginPath();
              for (let gx = 1; gx < cols; gx++) {
                const x = rx + (rw * gx) / cols;
                sctx.moveTo(x, ry);
                sctx.lineTo(x, ry + rh);
              }
              for (let gy = 1; gy < rows; gy++) {
                const y = ry + (rh * gy) / rows;
                sctx.moveTo(rx, y);
                sctx.lineTo(rx + rw, y);
              }
              sctx.stroke();
              sctx.strokeStyle = borderColor;
              sctx.lineWidth = lw;
              sctx.strokeRect(rx, ry, rw, rh);
              sctx.restore();
            };

            const redrawOverlay = (
              hoverCrop: { cx: number; cy: number; cw: number; ch: number } | null
            ) => {
              sctx.clearRect(0, 0, im.width, im.height);
              sctx.drawImage(im, 0, 0);

              if (isStampMode) {
                const boxToDraw =
                  activeDragRect ??
                  (stampSelection &&
                  !(stampSelection.img instanceof HTMLCanvasElement) &&
                  stampSelection.img.src === im.src
                    ? stampSelection
                    : null);
                if (boxToDraw) {
                  drawGridRect(
                    boxToDraw.sx,
                    boxToDraw.sy,
                    boxToDraw.sw,
                    boxToDraw.sh,
                    boxToDraw.cols,
                    boxToDraw.rows,
                    "#f5c221",
                    "rgba(245, 194, 33, 0.55)",
                    Math.max(2, Math.round(im.width / 220))
                  );
                }
              } else {
                const calcOverlayCells = (box: { cw: number; ch: number }) => {
                  if (cropZoomMode === "full") return { cols: GRID_W, rows: GRID_H };
                  const [tw] = getTargetCropBox(entry);
                  const unit = activeCrop && activeCrop.entryId === entry.id && box.cw === activeCrop.cw
                    ? Math.max(8, activeCrop.cw / GRID_W)
                    : tw / GRID_W;
                  return {
                    cols: Math.max(1, Math.min(GRID_W, Math.round(box.cw / unit))),
                    rows: Math.max(1, Math.min(GRID_H, Math.round(box.ch / unit))),
                  };
                };
                if (lastCropRect) {
                  const lc = calcOverlayCells(lastCropRect);
                  drawGridRect(
                    lastCropRect.cx,
                    lastCropRect.cy,
                    lastCropRect.cw,
                    lastCropRect.ch,
                    lc.cols,
                    lc.rows,
                    "#f5c221",
                    "rgba(245, 194, 33, 0.35)",
                    Math.max(2, Math.round(im.width / 240))
                  );
                }
                if (hoverCrop) {
                  const hc = calcOverlayCells(hoverCrop);
                  drawGridRect(
                    hoverCrop.cx,
                    hoverCrop.cy,
                    hoverCrop.cw,
                    hoverCrop.ch,
                    hc.cols,
                    hc.rows,
                    "#38bdf8",
                    "rgba(56, 189, 248, 0.45)",
                    Math.max(2, Math.round(im.width / 260))
                  );
                }
              }
            };

            const getCanvasCoords = (ev: MouseEvent) => {
              const rect = srcCanvas.getBoundingClientRect();
              const x = Math.max(0, Math.min(im.width - 1, ((ev.clientX - rect.left) / rect.width) * im.width));
              const y = Math.max(0, Math.min(im.height - 1, ((ev.clientY - rect.top) / rect.height) * im.height));
              return { x, y };
            };

            const getStep = () =>
              cropSnapMode === "free" ? 1 : cropSnapMode === "fine" ? 4 : srcTile;

            const buildStampBox = (ax: number, ay: number, bx: number, by: number) => {
              const step = getStep();
              const ox = gridOriginLock && cropSnapMode === "tile" ? gridOriginLock.ox % step : 0;
              const oy = gridOriginLock && cropSnapMode === "tile" ? gridOriginLock.oy % step : 0;
              const snapFloorX = (v: number) => Math.floor((v - ox) / step) * step + ox;
              const snapFloorY = (v: number) => Math.floor((v - oy) / step) * step + oy;
              const minX = Math.max(0, snapFloorX(Math.min(ax, bx)));
              const minY = Math.max(0, snapFloorY(Math.min(ay, by)));
              const rawSpanW = Math.max(srcTile, Math.abs(snapFloorX(bx) - snapFloorX(ax)) + srcTile);
              const rawSpanH = Math.max(srcTile, Math.abs(snapFloorY(by) - snapFloorY(ay)) + srcTile);
              const cols = Math.max(1, Math.min(GRID_W, Math.round(rawSpanW / srcTile)));
              const rows = Math.max(1, Math.min(GRID_H, Math.round(rawSpanH / srcTile)));
              const sw = Math.min(im.width - minX, cols * srcTile);
              const sh = Math.min(im.height - minY, rows * srcTile);
              return {
                sx: minX,
                sy: minY,
                sw: Math.max(1, sw),
                sh: Math.max(1, sh),
                cols: Math.max(1, Math.floor(sw / srcTile) || 1),
                rows: Math.max(1, Math.floor(sh / srcTile) || 1),
              };
            };

            const computeCropRect = (ev: MouseEvent) => {
              const { x: px, y: py } = getCanvasCoords(ev);
              const [cropW, cropH] = getCropSize(im, entry);
              const step = getStep();
              const ox = gridOriginLock && cropSnapMode === "tile" ? gridOriginLock.ox % step : 0;
              const oy = gridOriginLock && cropSnapMode === "tile" ? gridOriginLock.oy % step : 0;
              const snappedX = Math.round((px - cropW / 2 - ox) / step) * step + ox;
              const snappedY = Math.round((py - cropH / 2 - oy) / step) * step + oy;
              const cx = Math.max(0, Math.min(im.width - cropW, snappedX));
              const cy = Math.max(0, Math.min(im.height - cropH, snappedY));
              return { cx, cy, cw: cropW, ch: cropH };
            };

            const applyCropRectToGround = (r: { cx: number; cy: number; cw: number; ch: number }) => {
              lastCropRect = r;
              groundCtx.imageSmoothingEnabled = false;
              groundCtx.clearRect(0, 0, groundBuffer.width, groundBuffer.height);
              const [tw, th] = getTargetCropBox(entry);
              const isSmallPartial =
                cropZoomMode !== "full" && (r.cw < tw || r.ch < th) && !activeCropNudgeZoomed(r, tw, th);
              if (isSmallPartial) {
                const tilePx = tw / GRID_W;
                const dstW = Math.round((r.cw / tilePx) * TILE);
                const dstH = Math.round((r.ch / tilePx) * TILE);
                const dstX = Math.max(0, Math.floor((GRID_W - Math.round(r.cw / tilePx)) / 2) * TILE);
                const dstY = Math.max(0, Math.floor((GRID_H - Math.round(r.ch / tilePx)) / 2) * TILE);
                groundCtx.fillStyle = "#000000";
                groundCtx.fillRect(0, 0, groundBuffer.width, groundBuffer.height);
                groundCtx.drawImage(im, r.cx, r.cy, r.cw, r.ch, dstX, dstY, dstW, dstH);
              } else {
                groundCtx.drawImage(im, r.cx, r.cy, r.cw, r.ch, 0, 0, groundBuffer.width, groundBuffer.height);
              }
              overlayCtx.clearRect(0, 0, overlayBuffer.width, overlayBuffer.height);
              compositeBg();
              drawArenaCanvas();
              redrawOverlay(null);
            };

            const activeCropNudgeZoomed = (
              r: { cw: number; ch: number },
              tw: number,
              th: number
            ) => r.cw < tw && r.ch < th && Math.abs(r.cw / GRID_W - r.ch / GRID_H) < 0.05;

            const commitDragSelection = () => {
              if (!draggingSel || !activeDragRect) return;
              draggingSel = false;
              eraserMode = false;
              eyedropperMode = false;
              stampSelection = {
                img: im,
                ...activeDragRect,
                srcTileSize: srcTile,
              };
              activeDragRect = null;
              hint.textContent = formatStampHint();
              refreshLayerBar();
              redrawOverlay(null);
            };

            hint.textContent = isStampMode
              ? formatStampHint()
              : `Clique em ${entry.name} para recortar 15×11; use ← ↑ ↓ → ou Zoom acima para ajustar por pixel.`;

            redrawOverlay(null);
            refreshNudgeReadout();

            if (isStampMode) {
              srcCanvas.onmousedown = (ev) => {
                if (ev.button !== 0) return;
                ev.preventDefault();
                const pt = getCanvasCoords(ev);
                draggingSel = true;
                dragAnchor = pt;
                activeDragRect = buildStampBox(pt.x, pt.y, pt.x, pt.y);
                hint.textContent = `Selecionando: ${activeDragRect.cols}×${activeDragRect.rows} tiles (${activeDragRect.sw}×${activeDragRect.sh}px)`;
                redrawOverlay(null);
              };
              srcCanvas.onmousemove = (ev) => {
                if (!draggingSel) return;
                const pt = getCanvasCoords(ev);
                activeDragRect = buildStampBox(dragAnchor.x, dragAnchor.y, pt.x, pt.y);
                hint.textContent = `Selecionando: ${activeDragRect.cols}×${activeDragRect.rows} tiles (${activeDragRect.sw}×${activeDragRect.sh}px)`;
                redrawOverlay(null);
              };
              srcCanvas.onmouseup = () => {
                commitDragSelection();
              };
              srcCanvas.onmouseleave = () => {
                if (draggingSel) commitDragSelection();
              };
              srcCanvas.onclick = null;
            } else {
              srcCanvas.onmousedown = null;
              srcCanvas.onmouseup = null;
              srcCanvas.onmousemove = (ev) => {
                const r = computeCropRect(ev);
                const pxPerTile = Math.round((r.cw / GRID_W) * 10) / 10;
                hint.textContent = `Hover: ${r.cw}×${r.ch}px (${pxPerTile}px/tile) • Pos (${r.cx}, ${r.cy}) • Clique para aplicar e ajustar fino`;
                redrawOverlay(r);
              };
              srcCanvas.onmouseleave = () => {
                hint.textContent = `Clique em ${entry.name} para recortar 15×11; use ← ↑ ↓ → ou Zoom acima para ajustar por pixel.`;
                redrawOverlay(null);
              };
              srcCanvas.onclick = (ev) => {
                const r = computeCropRect(ev);
                pushUndoSnapshot();
                activeCrop = {
                  entryId: entry.id,
                  img: im,
                  cx: r.cx,
                  cy: r.cy,
                  cw: r.cw,
                  ch: r.ch,
                  step: srcTile,
                  onNudgeUpdate: (nx, ny, nw, nh) => {
                    applyCropRectToGround({ cx: nx, cy: ny, cw: nw, ch: nh });
                  },
                };
                applyCropRectToGround(r);
                refreshNudgeReadout();
              };
            }
          };
          im.src = `./assets/${entry.file}`;
        };

        const populateSourcePicker = () => {
          const allForTab = sources.filter((s) => s.category === studioSourceTab);
          const isUniversalTab = studioSourceTab === "props" || studioSourceTab === "pmdo";
          const genForTab = allForTab.filter((s) => (s.gen ?? 1) === workingGen);
          const rawPool =
            isUniversalTab || showAllGenSources || genForTab.length === 0 ? allForTab : genForTab;

          // In "Tilesets", show clean Super Tilesets + FireRed Clássico before Pro sheets
          const pool =
            studioSourceTab === "tileset"
              ? [...rawPool].sort((a, b) => {
                  const rank = (x: FireRedSourceEntry) =>
                    x.id.startsWith("super_tileset_") ? 0 : x.id === "tileset_32x32" ? 1 : 2;
                  return rank(a) - rank(b);
                })
              : rawPool;

          const q = sourceSearch.trim().toLowerCase();
          const filtered = q
            ? pool.filter(
                (m) =>
                  m.name.toLowerCase().includes(q) ||
                  (m.version ?? "").toLowerCase().includes(q)
              )
            : pool;

          if (studioSourceTab === "tileset") {
            if (!filtered.some((t) => t.id === selectedTilesetId)) {
              selectedTilesetId =
                filtered.find((t) => t.id === `super_tileset_g${workingGen}`)?.id ??
                filtered[0]?.id ??
                "";
            }
          } else if (studioSourceTab === "props") {
            if (!filtered.some((p) => p.id === selectedPropsId)) {
              selectedPropsId = filtered[0]?.id ?? "";
            }
          } else if (studioSourceTab === "pmdo") {
            if (!filtered.some((p) => p.id === selectedPmdoId)) {
              selectedPmdoId = filtered[0]?.id ?? "";
            }
          } else {
            if (!filtered.some((m) => m.id === selectedMapSourceId)) {
              selectedMapSourceId = filtered[0]?.id ?? "";
              activeCrop = null;
              gridOriginLock = null;
            }
          }

          picker.innerHTML = "";
          if (filtered.length === 0) {
            const emptyOpt = document.createElement("option");
            emptyOpt.value = "";
            emptyOpt.textContent = "Nenhuma fonte encontrada neste filtro";
            emptyOpt.disabled = true;
            emptyOpt.selected = true;
            picker.append(emptyOpt);
          } else {
            const curId =
              studioSourceTab === "tileset"
                ? selectedTilesetId
                : studioSourceTab === "props"
                  ? selectedPropsId
                  : studioSourceTab === "pmdo"
                    ? selectedPmdoId
                    : selectedMapSourceId;
            for (const item of filtered) {
              const opt = document.createElement("option");
              opt.value = item.id;
              if (studioSourceTab === "tileset" || studioSourceTab === "props" || studioSourceTab === "pmdo") {
                const ts = item.tileSize || 32;
                const totalTiles = item.biomes
                  ? item.biomes.reduce((acc, b) => acc + b.tileCount, 0)
                  : Math.floor(item.width / ts) * Math.floor(item.height / ts);
                const gTag =
                  !isUniversalTab && showAllGenSources && item.gen ? `[G${item.gen}] ` : "";
                opt.textContent =
                  studioSourceTab === "pmdo" || studioSourceTab === "props"
                    ? `${item.name} (${ts}px • ${totalTiles} tiles)`
                    : `${gTag}${item.name} (${totalTiles} tiles)`;
              } else {
                const verTag =
                  item.version && item.version !== "FRLG" && !item.name.includes(`(${item.version})`)
                    ? ` [${item.version}]`
                    : "";
                const gTag = showAllGenSources && item.gen ? `[G${item.gen}] ` : "";
                opt.textContent = `${gTag}${item.name}${verTag} (${item.width}×${item.height})`;
              }
              if (item.id === curId) opt.selected = true;
              picker.append(opt);
            }
          }

          loadSelectedSource(filtered);
        };

        searchIn.addEventListener("input", () => {
          sourceSearch = searchIn.value;
          populateSourcePicker();
        });

        modeSel.addEventListener("change", () => {
          mapInteractionMode = modeSel.value === "crop15x11" ? "crop15x11" : "stamp";
          renderRightInspector();
        });

        snapSelect.addEventListener("change", () => {
          cropSnapMode = snapSelect.value as typeof cropSnapMode;
          refreshNudgeReadout();
        });

        zoomSelect.addEventListener("change", () => {
          cropZoomMode = zoomSelect.value as typeof cropZoomMode;
          if (cropZoomMode === "1x") stampTileMode = "16";
          else if (cropZoomMode === "1.5x") stampTileMode = "24";
          else if (cropZoomMode === "2x") stampTileMode = "32";
          populateSourcePicker();
        });

        stampTileSelect.addEventListener("change", () => {
          stampTileMode = stampTileSelect.value as typeof stampTileMode;
          populateSourcePicker();
        });

        picker.addEventListener("change", () => {
          if (studioSourceTab === "tileset") selectedTilesetId = picker.value;
          else if (studioSourceTab === "props") selectedPropsId = picker.value;
          else if (studioSourceTab === "pmdo") selectedPmdoId = picker.value;
          else {
            selectedMapSourceId = picker.value;
            activeCrop = null;
            gridOriginLock = null;
          }
          populateSourcePicker();
        });

        const copyStageBar = document.createElement("div");
        copyStageBar.style.display = "flex";
        copyStageBar.style.flexWrap = "wrap";
        copyStageBar.style.gap = "5px";
        copyStageBar.style.alignItems = "center";
        copyStageBar.style.padding = "5px 7px";
        copyStageBar.style.borderRadius = "6px";
        copyStageBar.style.background = "rgba(15, 23, 42, 0.72)";
        copyStageBar.style.border = "1px solid #334155";

        const copyLbl = document.createElement("span");
        copyLbl.style.fontSize = "11px";
        copyLbl.style.fontWeight = "700";
        copyLbl.style.color = "#cbd5e1";
        copyLbl.textContent = "📋 Copiar de:";

        const copySourceSel = document.createElement("select");
        copySourceSel.id = "map-editor-copy-source";
        copySourceSel.className = "filter-select";
        copySourceSel.style.flex = "1";
        copySourceSel.style.minWidth = "155px";
        copySourceSel.style.height = "28px";
        copySourceSel.style.fontSize = "11px";

        let preferredVal = "";
        for (const st of stages) {
          for (const d of st.difficulties) {
            if (st.id === activeMapId && d.difficulty === activeDiffNum) continue;
            const opt = document.createElement("option");
            const val = `${st.id}::${d.difficulty}`;
            opt.value = val;
            const gPrefix = st.gen > 1 ? `[G${st.gen}] ` : "";
            opt.textContent = `${gPrefix}${st.name} — Dif. ${d.label}`;
            copySourceSel.append(opt);
            if (!preferredVal && st.id === activeMapId) {
              preferredVal = val;
            }
          }
        }
        if (preferredVal) copySourceSel.value = preferredVal;

        const applyCopyFromSelectedStage = (copyCollision: boolean) => {
          const [srcMapId, srcDiffStr] = copySourceSel.value.split("::");
          const srcSt = stages.find((s) => s.id === srcMapId);
          const srcDiff = srcSt?.difficulties.find((d) => d.difficulty === Number(srcDiffStr));
          if (!srcSt || !srcDiff) return;

          const ov = customMapsStore.get(srcDiff.sceneKey);
          const imgSrc = ov?.imageDataUrl ?? srcDiff.image;
          if (!imgSrc || imgSrc.startsWith("__")) return;

          pushUndoSnapshot();

          if (copyCollision) {
            const wList = ov?.walls ?? srcDiff.walls;
            const oList = ov?.obstacles ?? srcDiff.obstacles ?? [];
            workingWalls = new Set(wList.map((w) => `${w.x},${w.y}`));
            workingObstacles = new Set(oList.map((o) => `${o.x},${o.y}`));
          }

          const im = new Image();
          im.onload = () => {
            groundCtx.imageSmoothingEnabled = false;
            groundCtx.clearRect(0, 0, groundBuffer.width, groundBuffer.height);
            groundCtx.drawImage(im, 0, 0, groundBuffer.width, groundBuffer.height);
            overlayCtx.clearRect(0, 0, overlayBuffer.width, overlayBuffer.height);
            compositeBg();
            drawArenaCanvas();
            updateStatusBar();
            statusInfo.textContent = copyCollision
              ? `✅ Sprite + Paredes/Obst. copiados de "${srcSt.name} (${srcDiff.label})"! Pokémon mantidos.`
              : `✅ Só sprite copiada de "${srcSt.name} (${srcDiff.label})"! Pokémon e paredes mantidos.`;
          };
          im.src = imgSrc.startsWith("data:")
            ? imgSrc
            : `./assets/${imgSrc}?t=${Date.now()}`;
        };

        const copySpriteOnlyBtn = document.createElement("button");
        copySpriteOnlyBtn.type = "button";
        copySpriteOnlyBtn.className = "btn btn-info";
        copySpriteOnlyBtn.style.fontSize = "11px";
        copySpriteOnlyBtn.style.padding = "4px 8px";
        copySpriteOnlyBtn.textContent = "🖼️ Só Sprite";
        copySpriteOnlyBtn.title = "Copia apenas o visual (chão/objetos) sem mexer nos Pokémon ou paredes";
        copySpriteOnlyBtn.addEventListener("click", () => applyCopyFromSelectedStage(false));

        const copySpriteWallsBtn = document.createElement("button");
        copySpriteWallsBtn.type = "button";
        copySpriteWallsBtn.className = "btn btn-card";
        copySpriteWallsBtn.style.fontSize = "11px";
        copySpriteWallsBtn.style.padding = "4px 8px";
        copySpriteWallsBtn.textContent = "🖼️+🧱 Sprite e Paredes";
        copySpriteWallsBtn.title = "Copia visual + paredes + obstáculos mantendo os Pokémon atuais";
        copySpriteWallsBtn.addEventListener("click", () => applyCopyFromSelectedStage(true));

        copyStageBar.append(copyLbl, copySourceSel, copySpriteOnlyBtn, copySpriteWallsBtn);

        rightCol.append(sourceTabRow, copyStageBar, controlsRow, picker, nudgeBar, biomeBar, hint, srcScroll);
        populateSourcePicker();
        return;
      }
    };

    // Arena canvas pointer interaction
    let painting = false;
    let paintButton = 0;
    let wallPaintMode: boolean | null = null;
    let draggingSpawnIdx = -1;

    const toggleWallTile = (gx: number, gy: number, isDrag: boolean) => {
      const key = `${gx},${gy}`;
      const primary = collisionBrush === "wall" ? workingWalls : workingObstacles;
      const secondary = collisionBrush === "wall" ? workingObstacles : workingWalls;
      if (!isDrag) wallPaintMode = !primary.has(key);
      if (wallPaintMode) {
        primary.add(key);
        secondary.delete(key);
      } else {
        primary.delete(key);
      }
      drawArenaCanvas();
      updateStatusBar();
    };

    const applyArenaClick = (ev: MouseEvent, isDrag: boolean) => {
      const rect = arenaCanvas.getBoundingClientRect();
      const gx = Math.floor((((ev.clientX - rect.left) / rect.width) * arenaCanvas.width) / TILE);
      const gy = Math.floor((((ev.clientY - rect.top) / rect.height) * arenaCanvas.height) / TILE);
      if (gx < 0 || gx >= GRID_W || gy < 0 || gy >= GRID_H) return;

      if (activeTool === "wall") {
        if (!isDrag) pushUndoSnapshot();
        toggleWallTile(gx, gy, isDrag);
      } else if (activeTool === "studio") {
        if (paintButton === 2) {
          if (!isDrag) pushUndoSnapshot();
          toggleWallTile(gx, gy, isDrag);
        } else if (paintButton === 0) {
          if (eyedropperMode || ev.altKey) {
            if (!isDrag) sampleTileFromArena(gx, gy);
            return;
          }
          if (eraserMode) {
            if (!isDrag) pushUndoSnapshot();
            overlayCtx.clearRect(gx * TILE, gy * TILE, TILE, TILE);
            compositeBg();
            drawArenaCanvas();
          } else if (stampSelection) {
            if (isDrag && (stampSelection.cols > 1 || stampSelection.rows > 1)) {
              return;
            }
            if (!isDrag) pushUndoSnapshot();
            const targetCtx = activeLayer === "overlay" ? overlayCtx : groundCtx;
            targetCtx.imageSmoothingEnabled = false;
            targetCtx.drawImage(
              stampSelection.img,
              stampSelection.sx,
              stampSelection.sy,
              stampSelection.sw,
              stampSelection.sh,
              gx * TILE,
              gy * TILE,
              stampSelection.cols * TILE,
              stampSelection.rows * TILE
            );
            compositeBg();
            drawArenaCanvas();
          }
        }
      } else if (activeTool === "spawn") {
        if (!isDrag) {
          const idx = workingSpawns.findIndex((s) => s.x === gx && s.y === gy);
          if (ev.button === 2) {
            if (idx >= 0) {
              workingSpawns.splice(idx, 1);
              selectedSpawnIdx = workingSpawns.length > 0 ? Math.min(idx, workingSpawns.length - 1) : -1;
              drawArenaCanvas();
              renderRightInspector();
            }
            return;
          }
          if (idx >= 0) {
            selectedSpawnIdx = idx;
            draggingSpawnIdx = idx;
            arenaCanvas.style.cursor = "grabbing";
          } else {
            workingSpawns.push({
              x: gx,
              y: gy,
              dexId: brushDexId,
              level: brushLevel,
              isBoss: brushIsBoss,
              isFixed: brushIsFixed,
              ...(brushMoveSlug ? { moveSlug: brushMoveSlug } : {}),
            });
            selectedSpawnIdx = workingSpawns.length - 1;
            draggingSpawnIdx = selectedSpawnIdx;
            arenaCanvas.style.cursor = "grabbing";
          }
          drawArenaCanvas();
          renderRightInspector();
        } else if (draggingSpawnIdx >= 0) {
          const sp = workingSpawns[draggingSpawnIdx];
          const occupiedByOther = workingSpawns.some(
            (other, i) => i !== draggingSpawnIdx && other.x === gx && other.y === gy
          );
          if (
            sp &&
            (sp.x !== gx || sp.y !== gy) &&
            !workingWalls.has(`${gx},${gy}`) &&
            !workingObstacles.has(`${gx},${gy}`) &&
            !occupiedByOther
          ) {
            sp.x = gx;
            sp.y = gy;
            drawArenaCanvas();
          }
        }
      }
    };

    const onWindowKeyDown = (ev: KeyboardEvent) => {
      if (!arenaCanvas.isConnected) {
        window.removeEventListener("keydown", onWindowKeyDown);
        return;
      }
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "z" && !ev.shiftKey) {
        const tag = (document.activeElement as HTMLElement | null)?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA") return;
        if (undoStack.length > 0) {
          ev.preventDefault();
          performUndo();
        }
        return;
      }
      if (activeCropNudgeFn && activeTool === "studio") {
        const tag = (document.activeElement as HTMLElement | null)?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
        if (ev.key === "ArrowLeft") {
          ev.preventDefault();
          activeCropNudgeFn(-1, 0, 0);
        } else if (ev.key === "ArrowRight") {
          ev.preventDefault();
          activeCropNudgeFn(1, 0, 0);
        } else if (ev.key === "ArrowUp") {
          ev.preventDefault();
          activeCropNudgeFn(0, -1, 0);
        } else if (ev.key === "ArrowDown") {
          ev.preventDefault();
          activeCropNudgeFn(0, 1, 0);
        } else if (ev.key === "=" || ev.key === "+") {
          ev.preventDefault();
          activeCropNudgeFn(0, 0, -1);
        } else if (ev.key === "-") {
          ev.preventDefault();
          activeCropNudgeFn(0, 0, 1);
        }
      }
    };
    window.addEventListener("keydown", onWindowKeyDown);

    arenaCanvas.addEventListener("contextmenu", (e) => e.preventDefault());
    arenaCanvas.addEventListener("mousedown", (e) => {
      painting = true;
      paintButton = e.button;
      applyArenaClick(e, false);
    });
    const onWindowMouseUp = () => {
      if (!arenaCanvas.isConnected) {
        window.removeEventListener("mouseup", onWindowMouseUp);
        return;
      }
      const wasDraggingSpawn = draggingSpawnIdx >= 0;
      painting = false;
      paintButton = 0;
      wallPaintMode = null;
      draggingSpawnIdx = -1;
      arenaCanvas.style.cursor = "crosshair";
      if (wasDraggingSpawn) {
        renderRightInspector();
      }
    };
    window.addEventListener("mouseup", onWindowMouseUp);
    arenaCanvas.addEventListener("mousemove", (e) => {
      if (activeTool === "studio") {
        const rect = arenaCanvas.getBoundingClientRect();
        const gx = Math.floor((((e.clientX - rect.left) / rect.width) * arenaCanvas.width) / TILE);
        const gy = Math.floor((((e.clientY - rect.top) / rect.height) * arenaCanvas.height) / TILE);
        const nextHover = gx >= 0 && gx < GRID_W && gy >= 0 && gy < GRID_H ? { gx, gy } : null;
        if (
          nextHover?.gx !== arenaHoverCell?.gx ||
          nextHover?.gy !== arenaHoverCell?.gy
        ) {
          arenaHoverCell = nextHover;
          if (!painting) drawArenaCanvas();
        }
      }
      if (painting) applyArenaClick(e, true);
    });
    arenaCanvas.addEventListener("mouseleave", () => {
      if (arenaHoverCell) {
        arenaHoverCell = null;
        drawArenaCanvas();
      }
    });

    // Save / Export / Import / Reset handlers
    const persistCurrentDraft = (): { st: MapStageDef; diffNum: number } => {
      const { st, diff } = getCurrentStageDiff();
      const wallsArr: GridPoint[] = Array.from(workingWalls).map((k) => {
        const [x, y] = k.split(",").map(Number);
        return { x, y };
      });
      const obstaclesArr: GridPoint[] = Array.from(workingObstacles).map((k) => {
        const [x, y] = k.split(",").map(Number);
        return { x, y };
      });
      const dataUrl = bgBuffer.toDataURL("image/png");
      customMapsStore.set({
        sceneKey: diff.sceneKey,
        imageDataUrl: dataUrl,
        walls: wallsArr,
        obstacles: obstaclesArr,
        presetEnemies: workingSpawns.map((s) => ({ ...s })),
        encounters: workingEncounters.map((e) => ({ ...e })),
        isGym: workingIsGym,
        isTrainerBattle: workingIsTrainerBattle,
        gen: workingGen,
        mapName: workingMapName.trim() || st.name,
        subtitle: workingSubtitle,
        diffLabel: workingDiffLabel.trim() || diff.label,
        updatedAt: Date.now(),
      });
      customMapsStore.applyOverrides(stages);
      return { st, diffNum: diff.difficulty };
    };

    saveContinueBtn.addEventListener("click", () => {
      const { st, diffNum } = persistCurrentDraft();
      refreshStageSelect();
      updateStatusBar();
      statusInfo.textContent = `✅ "${st.name}" (Dif. ${diffNum}) salvo! Pode trocar para o próximo mapa.`;
    });

    saveDiskBtn?.addEventListener("click", async () => {
      if (!saveDiskBtn) return;
      persistCurrentDraft();
      customMapsStore.applyOverrides(stages);
      const prevText = saveDiskBtn.textContent;
      saveDiskBtn.disabled = true;
      saveDiskBtn.textContent = "⏳ Gravando...";
      try {
        const res = await fetch("/__dev/save-maps", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ stages }),
        });
        const result = (await res.json()) as {
          ok?: boolean;
          stageCount?: number;
          savedImages?: number;
          error?: string;
        };
        if (!res.ok || !result.ok) {
          throw new Error(result.error || `HTTP ${res.status}`);
        }
        customMapsStore.clearAll();
        await gameDb.load();
        const reloaded = getKantoMaps();
        stages.length = 0;
        stages.push(...reloaded);
        refreshStageSelect();
        updateStatusBar();
        statusInfo.textContent = `✅ Gravado no projeto (${result.stageCount ?? stages.length} mapas, ${result.savedImages ?? 0} PNGs)! Agora rode Publicar_GitHub.bat.`;
      } catch (err) {
        statusInfo.textContent = `❌ Erro ao gravar no disco: ${err instanceof Error ? err.message : String(err)}`;
      } finally {
        saveDiskBtn.disabled = false;
        saveDiskBtn.textContent = prevText ?? "💾 Gravar Tudo no Projeto";
      }
    });

    saveApplyBtn.addEventListener("click", () => {
      const { st, diffNum } = persistCurrentDraft();
      close();
      onApplied(st.id, diffNum);
    });

    exportJsonBtn.addEventListener("click", () => {
      const { st, diff } = getCurrentStageDiff();
      const wallsArr: GridPoint[] = Array.from(workingWalls).map((k) => {
        const [x, y] = k.split(",").map(Number);
        return { x, y };
      });
      const obstaclesArr: GridPoint[] = Array.from(workingObstacles).map((k) => {
        const [x, y] = k.split(",").map(Number);
        return { x, y };
      });
      const payload = {
        id: st.id,
        name: workingMapName.trim() || st.name,
        subtitle: workingSubtitle,
        isGym: workingIsGym,
        isTrainerBattle: workingIsTrainerBattle,
        gen: workingGen,
        difficulty: {
          ...diff,
          label: workingDiffLabel.trim() || diff.label,
          image: bgBuffer.toDataURL("image/png"),
          walls: wallsArr,
          obstacles: obstaclesArr,
          presetEnemies: workingSpawns,
          encounters: workingEncounters,
        },
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${diff.sceneKey}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });

    importJsonBtn.addEventListener("click", () => importJsonInput.click());
    importJsonInput.addEventListener("change", () => {
      const f = importJsonInput.files?.[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          const d = parsed.difficulty ?? parsed;
          if (typeof parsed.gen === "number") workingGen = parsed.gen;
          if (typeof parsed.isGym === "boolean") workingIsGym = parsed.isGym;
          if (typeof parsed.isTrainerBattle === "boolean") workingIsTrainerBattle = parsed.isTrainerBattle;
          if (typeof parsed.name === "string") workingMapName = parsed.name;
          if (typeof d.label === "string") workingDiffLabel = d.label;
          if (Array.isArray(d.walls)) {
            workingWalls = new Set(d.walls.map((w: GridPoint) => `${w.x},${w.y}`));
          }
          workingObstacles = Array.isArray(d.obstacles)
            ? new Set(d.obstacles.map((o: GridPoint) => `${o.x},${o.y}`))
            : new Set();
          if (Array.isArray(d.presetEnemies)) {
            workingSpawns = d.presetEnemies;
          }
          if (Array.isArray(d.encounters)) {
            editingEncounterIdx = null;
      workingEncounters = d.encounters;
          }
          genSelect.value = String(workingGen);
          modeSelect.value = workingIsGym ? "gym" : workingIsTrainerBattle ? "trainer" : "wild";
          mapNameInput.value = workingMapName;
          diffLabelInput.value = workingDiffLabel;
          if (typeof d.image === "string") {
            const im = new Image();
            im.onload = () => {
              groundCtx.imageSmoothingEnabled = false;
              groundCtx.clearRect(0, 0, groundBuffer.width, groundBuffer.height);
              groundCtx.drawImage(im, 0, 0, groundBuffer.width, groundBuffer.height);
              overlayCtx.clearRect(0, 0, overlayBuffer.width, overlayBuffer.height);
              compositeBg();
              drawArenaCanvas();
            };
            im.src = d.image.startsWith("data:") ? d.image : `./assets/${d.image}`;
          } else {
            drawArenaCanvas();
          }
          renderRightInspector();
        } catch {
          // ignore malformed JSON
        }
      };
      reader.readAsText(f);
    });

    exportPngBtn.addEventListener("click", () => {
      const { diff } = getCurrentStageDiff();
      const link = document.createElement("a");
      link.download = `${diff.sceneKey}.png`;
      link.href = bgBuffer.toDataURL("image/png");
      link.click();
    });

    deleteDiffBtn.addEventListener("click", () => {
      const { st, diff } = getCurrentStageDiff();
      openConfirmModal(
        "Excluir Dificuldade",
        `Excluir permanentemente a dificuldade "${diff.label}" de "${st.name}"?`,
        "Excluir Dif.",
        async () => {
          customMapsStore.removeCustomDifficulty(st.id, diff.difficulty);
          await gameDb.load();
          const refreshed = getKantoMaps();
          stages.length = 0;
          stages.push(...refreshed);
          const sameStage = stages.find((s) => s.id === st.id) ?? stages[0];
          activeMapId = sameStage?.id ?? "rota_1";
          activeDiffNum = sameStage?.difficulties[0]?.difficulty ?? 1;
          refreshStageSelect();
          loadSelectedStageIntoEditor();
        }
      );
    });

    deleteMapBtn.addEventListener("click", () => {
      const { st } = getCurrentStageDiff();
      openConfirmModal(
        "Excluir Mapa",
        `Excluir permanentemente o mapa criado "${st.name}" e todas as suas dificuldades?`,
        "Excluir Mapa",
        async () => {
          customMapsStore.removeCustomStage(st.id);
          await gameDb.load();
          close();
          onApplied("rota_1", 1);
        }
      );
    });

    resetBtn.addEventListener("click", async () => {
      const { st, diff } = getCurrentStageDiff();
      customMapsStore.remove(diff.sceneKey);
      await gameDb.load();
      close();
      onApplied(st.id, diff.difficulty);
    });

    // Init: load FireRed sources index + current stage
    loadSelectedStageIntoEditor();
    void fetch("./assets/firered_sources/index.json")
      .then((r) => r.json() as Promise<{ sources: FireRedSourceEntry[] }>)
      .then((json) => {
        sources = json.sources ?? [];
        renderRightInspector();
      })
      .catch(() => {
        renderRightInspector();
      });
  });
}
