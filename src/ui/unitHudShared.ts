export const GEN_ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];

export interface UnitHudBuildOptions {
  isAlly: boolean;
  isBoss: boolean;
  isShiny: boolean;
  gen: number;
  effectiveLevel: number;
  maxHp?: number;
  currentHp?: number;
}

export interface UnitHudDomRefs {
  hudEl: HTMLDivElement;
  hpFillEl: HTMLDivElement;
  hpGhostEl: HTMLDivElement;
  hpTextEl: HTMLDivElement | null;
  energyWrapEl: HTMLDivElement;
  energyFillEl: HTMLDivElement;
  heldRowEl: HTMLDivElement;
  statusEl: HTMLDivElement;
  stagesRowEl: HTMLDivElement;
}

export function createUnitHudDom(opts: UnitHudBuildOptions): UnitHudDomRefs {
  const unitGen = Math.max(1, opts.gen || 1);
  const badgeGen = Math.min(5, unitGen);
  const romanGen = GEN_ROMAN[unitGen - 1] ?? `G${unitGen}`;

  const hud = document.createElement("div");
  hud.className = `unit-hud ${opts.isAlly ? "is-ally" : "is-enemy"}${opts.isBoss ? " is-boss" : ""}${opts.isShiny ? " is-shiny" : ""}`;

  if (opts.isBoss) {
    const crownRow = document.createElement("div");
    crownRow.className = "unit-boss-crown-row";
    crownRow.innerHTML = `<img src="./assets/ui/crown.png" class="unit-boss-crown" alt="Boss" /><span class="unit-boss-pill">BOSS</span>`;
    hud.append(crownRow);
  }

  // Micro-Plate unificada: geração (I–V) + nível efetivo no mesmo chip compacto, sem fundo preto e sem nome flutuante
  const microPlate = document.createElement("div");
  microPlate.className = `unit-micro-plate gen-${badgeGen}`;

  if (opts.isShiny) {
    const shinyImg = document.createElement("img");
    shinyImg.src = "./assets/ui/shiny.png";
    shinyImg.alt = "Shiny";
    shinyImg.className = "unit-shiny-icon";
    microPlate.append(shinyImg);
  }

  const labelSpan = document.createElement("span");
  labelSpan.className = "unit-micro-label";
  labelSpan.textContent = `${romanGen} · Lv.${opts.effectiveLevel}`;
  microPlate.append(labelSpan);

  const track = document.createElement("div");
  track.className = "unit-hp-track";

  const ghost = document.createElement("div");
  ghost.className = "unit-hp-ghost";
  ghost.style.width = "100%";

  const fill = document.createElement("div");
  fill.className = `unit-hp-fill ${opts.isBoss ? "boss" : opts.isAlly ? "ally" : "enemy"}`;
  fill.style.width = "100%";

  track.append(ghost, fill);

  let hpText: HTMLDivElement | null = null;
  if (opts.isBoss) {
    hpText = document.createElement("div");
    hpText.className = "unit-hp-text";
    if (opts.maxHp !== undefined) {
      const cur = Math.max(0, Math.round(opts.currentHp ?? opts.maxHp));
      hpText.textContent = `${cur}/${Math.round(opts.maxHp)}`;
    }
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

  const heldRow = document.createElement("div");
  heldRow.className = "unit-held-icons";
  barsWrap.append(heldRow);

  const statusChip = document.createElement("div");
  statusChip.className = "unit-status-chip";
  statusChip.style.display = "none";

  const stagesRow = document.createElement("div");
  stagesRow.className = "unit-stages-row";
  stagesRow.style.display = "none";

  hud.append(microPlate, barsWrap, statusChip, stagesRow);

  return {
    hudEl: hud,
    hpFillEl: fill,
    hpGhostEl: ghost,
    hpTextEl: hpText,
    energyWrapEl: energyWrap,
    energyFillEl: energyFill,
    heldRowEl: heldRow,
    statusEl: statusChip,
    stagesRowEl: stagesRow,
  };
}
