import {
  attemptCapture,
  CAPTURE_SPEED_LIMIT_SECONDS,
  getCaptureSpeedBonusPercent,
  getChancePreview,
  resolveBallMultiplier,
} from "../../core/CaptureManager";
import { isNoCaptureBattle } from "../../data/kantoMaps";
import { EGG_RARITY_META, type DroppedLootItem } from "../../core/EggSystem";
import { gameDb } from "../../core/GameDatabase";
import { getIvColorHex, isRainbowIv } from "../../core/IvColors";
import { playerData } from "../../core/PlayerData";
import { PokemonInstance } from "../../core/PokemonInstance";
import { NATURES, type StatKey } from "../../core/StatusCalculator";
import { ITEMS_CATALOG } from "../../data/items";
import type { BattleResultSummary, UnitBattleStats } from "../../phaser/ArenaScene";
import { createPmdPortrait } from "../spriteThumb";
import { openModalOverlay } from "./modalUtils";

const BALL_PRIORITY = ["PokeBall", "GreatBall", "UltraBall", "QuickBall", "TimerBall", "HeavyBall", "RepeatBall", "DuskBall", "SunBall"];

const STAT_ABBR: Record<StatKey, string> = {
  hp: "HP",
  atk: "Atk",
  def: "Def",
  spa: "SpA",
  spd: "SpD",
  spe: "Spe",
};

const TRAINER_TIPS = [
  "Posicione Pokémon com alto HP e Defesa na linha de frente para proteger atacantes frágeis!",
  "Ataques físicos usam Attack; golpes especiais usam Sp. Atk. Confira os status do seu Pokémon clicando nele.",
  "Vantagem de tipo causa 1.6x ou mais de dano em Mystery Dungeon — troque o golpe ativo no painel de Status!",
  "Fusão Pokémon permite combinar membros da mesma família evolutiva para subir os IVs até 100%.",
  "Quanto mais rápida for a vitória na arena, maior o bônus de velocidade na chance de captura!",
  "Great Ball (1.5x) e Ultra Ball (2.0x) fazem enorme diferença em rotas mais difíceis e bosses.",
  "Evolution Stones na Loja evoluem Pokémon como Pikachu, Vulpix, Growlithe, Eevee, Poliwag e Gengar.",
  "Vencer líderes de Ginásio desbloqueia Insígnias de Kanto e aumenta seu Level Cap até o nível 100!",
  "Pokémon com IV 100% ganham borda Arco-Íris especial e escalam muito mais forte nos níveis altos.",
];

interface BallRowAtlas {
  idle: [number, number, number, number];
  left: [number, number, number, number];
  right: [number, number, number, number];
  pause: [number, number, number, number];
  flash: [number, number, number, number];
  sparkle1: [number, number, number, number];
  sparkle2: [number, number, number, number];
  openFail: [number, number, number, number];
}

const BALL_ATLAS: Record<string, BallRowAtlas> = {
  PokeBall: {
    idle: [277, 0, 16, 28],
    left: [261, 0, 16, 28],
    right: [293, 0, 16, 28],
    pause: [277, 0, 16, 28],
    flash: [131, 0, 16, 28],
    sparkle1: [310, 0, 16, 28],
    sparkle2: [326, 0, 16, 28],
    openFail: [148, 0, 16, 28],
  },
  GreatBall: {
    idle: [114, 27, 16, 26],
    left: [261, 27, 16, 26],
    right: [293, 27, 16, 26],
    pause: [114, 27, 16, 26],
    flash: [131, 27, 16, 26],
    sparkle1: [310, 27, 16, 26],
    sparkle2: [326, 27, 16, 26],
    openFail: [148, 27, 16, 26],
  },
  UltraBall: {
    idle: [114, 53, 16, 26],
    left: [261, 53, 16, 26],
    right: [293, 53, 16, 26],
    pause: [277, 53, 16, 26],
    flash: [131, 53, 16, 26],
    sparkle1: [310, 53, 16, 26],
    sparkle2: [326, 53, 16, 26],
    openFail: [148, 53, 16, 26],
  },
};

function loadSpriteImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => resolve(null);
    im.src = src;
  });
}

function buildBallFrames(
  atlas: BallRowAtlas,
  shakes: number,
  caught: boolean,
  isGuaranteed: boolean
): Array<{ rect: [number, number, number, number]; durUnits: number }> {
  if (caught && isGuaranteed) {
    return [
      { rect: atlas.idle, durUnits: 2 },
      { rect: atlas.flash, durUnits: 1 },
      { rect: atlas.idle, durUnits: 0.5 },
      { rect: atlas.sparkle1, durUnits: 1 },
      { rect: atlas.sparkle2, durUnits: 2.4 },
    ];
  }

  const frames: Array<{ rect: [number, number, number, number]; durUnits: number }> = [
    { rect: atlas.idle, durUnits: 6 },
  ];
  const wobbleCount = caught ? 3 : Math.min(3, Math.max(0, shakes));
  for (let i = 0; i < wobbleCount; i++) {
    frames.push({ rect: atlas.left, durUnits: 2 });
    frames.push({ rect: atlas.idle, durUnits: 1 });
    frames.push({ rect: atlas.right, durUnits: 2 });
    frames.push({ rect: atlas.idle, durUnits: i === wobbleCount - 1 && !caught ? 4 : 5 });
  }
  if (caught) {
    frames.push({ rect: atlas.pause, durUnits: 5 });
    frames.push({ rect: atlas.flash, durUnits: 1 });
    frames.push({ rect: atlas.idle, durUnits: 0.5 });
    frames.push({ rect: atlas.sparkle1, durUnits: 0.8 });
    frames.push({ rect: atlas.sparkle2, durUnits: 2.2 });
  } else {
    frames.push({ rect: atlas.flash, durUnits: 1 });
    frames.push({ rect: atlas.idle, durUnits: 0.5 });
    frames.push({ rect: atlas.openFail, durUnits: 2.2 });
  }
  return frames;
}

interface CaptureResultFeedback {
  ivPct: number;
  prevBestIv: number;
  isNewIvRecord: boolean;
  isFirstOfSpecies: boolean;
}

async function playBallCatchAnimation(
  ballId: string,
  shakes: number,
  caught: boolean,
  speciesName: string,
  isGuaranteed: boolean,
  feedback?: CaptureResultFeedback
): Promise<void> {
  const stage = document.createElement("div");
  stage.className = "capture-stage-overlay";

  const panel = document.createElement("div");
  panel.className = "capture-stage-panel";

  const atlas = BALL_ATLAS[ballId] ?? BALL_ATLAS.PokeBall;
  const scale = 4;
  const canvas = document.createElement("canvas");
  canvas.width = 16 * scale;
  canvas.height = 28 * scale;
  canvas.style.imageRendering = "pixelated";
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;

  panel.append(canvas);
  stage.append(panel);
  document.body.append(stage);

  const img = await loadSpriteImage("./assets/ui/balls_catch.png");
  const sequence = buildBallFrames(atlas, shakes, caught, isGuaranteed);
  const unitMs = 1000 / 9; // exact speed: 9.0 FPS from Balls_Catch.tres

  for (const step of sequence) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (img) {
      const [sx, sy, sw, sh] = step.rect;
      const dy = (28 - sh) * scale;
      ctx.drawImage(img, sx, sy, sw, sh, 0, dy, sw * scale, sh * scale);
    }
    await new Promise((r) => window.setTimeout(r, Math.max(40, Math.round(step.durUnits * unitMs))));
  }

  panel.innerHTML = "";
  const resultWrap = document.createElement("div");
  resultWrap.style.display = "flex";
  resultWrap.style.flexDirection = "column";
  resultWrap.style.alignItems = "center";
  resultWrap.style.gap = "8px";
  resultWrap.style.padding = "12px";
  resultWrap.style.textAlign = "center";

  const pop = document.createElement("div");
  pop.className = "capture-pop-label";
  pop.style.color = caught ? "#2ebf6b" : "#e04242";
  pop.textContent = caught ? "CAPTURADO!" : "ESCAPOU!";

  const sub = document.createElement("div");
  sub.style.fontSize = "12px";
  sub.style.color = "#cdd6e8";
  sub.textContent = caught
    ? `${speciesName} entrou no seu banco!`
    : `${speciesName} escapou da Pokébola!`;

  resultWrap.append(pop, sub);

  if (caught && feedback) {
    const ivBox = document.createElement("div");
    ivBox.className = "capture-iv-feedback";

    const ivValue = document.createElement("div");
    ivValue.className = `capture-iv-pill${isRainbowIv(feedback.ivPct) ? " is-rainbow" : ""}`;
    ivValue.style.borderColor = getIvColorHex(feedback.ivPct);
    ivValue.style.color = getIvColorHex(feedback.ivPct);
    ivValue.textContent = `IV ${feedback.ivPct.toFixed(1)}%`;
    ivBox.append(ivValue);

    const recordBadge = document.createElement("div");
    if (feedback.isNewIvRecord) {
      recordBadge.className = "capture-record-badge is-record";
      recordBadge.textContent = `★ Novo Recorde IV! (antes ${feedback.prevBestIv.toFixed(1)}%)`;
    } else if (feedback.isFirstOfSpecies) {
      recordBadge.className = "capture-record-badge is-new-species";
      recordBadge.textContent = "✨ Nova espécie na Pokédex!";
    } else {
      recordBadge.className = "capture-record-badge is-muted";
      recordBadge.textContent = `Melhor da espécie: ${feedback.prevBestIv.toFixed(1)}%`;
    }
    ivBox.append(recordBadge);
    resultWrap.append(ivBox);
  }

  panel.append(resultWrap);

  const waitMs = caught && feedback ? 2100 : 1250;
  await new Promise<void>((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      stage.removeEventListener("click", finish);
      resolve();
    };
    const timer = window.setTimeout(finish, waitMs);
    stage.addEventListener("click", finish);
  });
  stage.remove();
}

function renderNatureLine(natureName: string): HTMLElement {
  const wrap = document.createElement("div");
  wrap.style.fontSize = "11px";
  wrap.style.color = "#f5c221";
  const mods = NATURES[natureName] ?? {};
  const parts: string[] = [];
  for (const [k, mult] of Object.entries(mods) as Array<[StatKey, number]>) {
    if (mult > 1) parts.push(`<span style="color:#2ebf6b">+${STAT_ABBR[k]}</span>`);
    else if (mult < 1) parts.push(`<span style="color:#e04242">-${STAT_ABBR[k]}</span>`);
  }
  wrap.innerHTML =
    parts.length > 0 ? `${natureName} (${parts.join(" ")})` : natureName;
  return wrap;
}

export function openPostBattleModal(
  summary: BattleResultSummary,
  goldDelta: number,
  xpGranted: number,
  isTutorialCapture: boolean,
  onCompleted: (capturedMon: PokemonInstance | null) => void,
  droppedItems: DroppedLootItem[] = [],
  initialTab: "rewards" | "stats" = "rewards"
): void {
  const title = summary.victory ? "Vitória na Arena!" : "Derrota na Arena";
  let capturedMon: PokemonInstance | null = null;

  openModalOverlay(
    title,
    (body, close, overlayEl) => {
      // Tab strip placed in the sticky modal header alongside duration, XP & Gold
      const tabRow = document.createElement("div");
      tabRow.className = "tab-strip post-battle-header-tabs";

      const tabRewards = document.createElement("button");
      tabRewards.className = "tab-pill active";
      tabRewards.innerHTML = `<img src="./assets/ui/trophy.png" class="tab-icon" alt="" /> Recompensas`;

      const tabStats = document.createElement("button");
      tabStats.className = "tab-pill";
      tabStats.innerHTML = `<img src="./assets/ui/stats.png" class="tab-icon" alt="" /> Estatísticas`;

      tabRow.append(tabRewards, tabStats);

      const rewardsContainer = document.createElement("div");
      rewardsContainer.style.display = "flex";
      rewardsContainer.style.flexDirection = "column";
      rewardsContainer.style.gap = "10px";

      const statsContainer = document.createElement("div");
      statsContainer.style.display = "none";
      statsContainer.style.flexDirection = "column";
      statsContainer.style.gap = "10px";

      const switchTab = (which: "rewards" | "stats") => {
        const isR = which === "rewards";
        tabRewards.classList.toggle("active", isR);
        tabStats.classList.toggle("active", !isR);
        rewardsContainer.style.display = isR ? "flex" : "none";
        statsContainer.style.display = isR ? "none" : "flex";
        body.scrollTop = 0;
      };
      tabRewards.addEventListener("click", () => switchTab("rewards"));
      tabStats.addEventListener("click", () => switchTab("stats"));
      if (initialTab === "stats") {
        switchTab("stats");
      }

      // Inject victory/defeat title color + Duration, XP, Gold + Tabs inline in .modal-header
      const modalCard = overlayEl.querySelector(".modal-card") as HTMLElement | null;
      const modalHeader = overlayEl.querySelector(".modal-header") as HTMLElement | null;
      const titleEl = modalHeader?.querySelector(".modal-title") as HTMLElement | null;
      const closeBtn = modalHeader?.querySelector(":scope > button") as HTMLElement | null;
      if (titleEl) {
        titleEl.style.color = summary.victory ? "#52ee94" : "#ff6b6b";
      }

      const headerMeta = document.createElement("div");
      headerMeta.className = "post-battle-header-meta";

      const timeEl = document.createElement("span");
      timeEl.innerHTML = `⏱️ <strong style="color:#fff">${summary.durationSeconds.toFixed(2)}s</strong>`;

      const xpEl = document.createElement("span");
      xpEl.innerHTML = `<strong style="color:var(--xp-bar-accent)">+${xpGranted} XP</strong>`;

      const goldEl = document.createElement("span");
      goldEl.style.display = "inline-flex";
      goldEl.style.alignItems = "center";
      goldEl.style.gap = "4px";
      goldEl.innerHTML = `<strong style="color:${goldDelta >= 0 ? "#f5c221" : "#ff6b6b"}">${goldDelta >= 0 ? "+" : ""}${goldDelta}</strong><img src="./assets/ui/moeda.png" class="coin-icon" alt="G" />`;

      headerMeta.append(timeEl, xpEl, goldEl);
      if (modalHeader && titleEl) {
        modalHeader.classList.add("post-battle-header");
        const headerControls = document.createElement("div");
        headerControls.className = "post-battle-header-controls";
        headerControls.append(tabRow);
        if (closeBtn) headerControls.append(closeBtn);
        titleEl.after(headerMeta, headerControls);
      } else {
        rewardsContainer.append(headerMeta, tabRow);
      }

      if (droppedItems.length > 0) {
        const dropsPanel = document.createElement("div");
        dropsPanel.className = "sub-panel post-battle-drops";

        const dropTitle = document.createElement("div");
        dropTitle.style.fontSize = "12px";
        dropTitle.style.fontWeight = "800";
        dropTitle.style.color = "#f5c221";
        dropTitle.textContent = "🎁 Ovos & Itens Dropados";

        const dropRow = document.createElement("div");
        dropRow.style.display = "flex";
        dropRow.style.flexWrap = "wrap";
        dropRow.style.gap = "8px";

        const grouped = new Map<string, { item: DroppedLootItem; count: number }>();
        for (const item of droppedItems) {
          const prev = grouped.get(item.id);
          if (prev) prev.count++;
          else grouped.set(item.id, { item, count: 1 });
        }

        for (const { item, count } of grouped.values()) {
          const chip = document.createElement("div");
          chip.className = "post-battle-drop-chip";
          chip.style.borderColor = item.color;

          let subLabel = "Item Evolutivo";
          let subColor = item.color;
          if (item.kind === "egg") {
            const meta = EGG_RARITY_META[item.rarity ?? 0] ?? EGG_RARITY_META[0];
            const gLabel = item.gen ? `G${item.gen} • ` : "";
            const tLabel = item.tier ? `C${item.tier} • ` : "";
            subLabel = `${gLabel}${tLabel}${meta.label} • IV mín ${meta.minIv}`;
            subColor = meta.color;
          }

          const visualHtml = item.icon
            ? `<img src="${item.icon}" alt="${item.name}" />`
            : `<span style="width:28px;height:28px;border-radius:6px;display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;background:rgba(255,255,255,0.08);color:${item.color};border:1px solid ${item.color}">${item.shortLabel}</span>`;

          chip.innerHTML = `
            ${visualHtml}
            <div style="display:flex;flex-direction:column;gap:1px">
              <span style="font-size:12px;color:#fff">${item.name}${count > 1 ? ` x${count}` : ""}</span>
              <span style="font-size:10px;color:${subColor}">${subLabel}</span>
            </div>
          `;
          dropRow.append(chip);
        }

        dropsPanel.append(dropTitle, dropRow);
        rewardsContainer.append(dropsPanel);
      }

      // Defeat tips carousel (matching TelaDeCaptura.gd:214-302)
      if (!summary.victory) {
        const tipPanel = document.createElement("div");
        tipPanel.className = "sub-panel";
        tipPanel.style.borderColor = "#f5c221";
        tipPanel.style.display = "flex";
        tipPanel.style.flexDirection = "column";
        tipPanel.style.gap = "8px";

        let tipIdx = Math.floor(Math.random() * TRAINER_TIPS.length);
        const tipHead = document.createElement("div");
        tipHead.style.display = "flex";
        tipHead.style.alignItems = "center";
        tipHead.style.justifyContent = "space-between";

        const prevBtn = document.createElement("button");
        prevBtn.className = "btn btn-card";
        prevBtn.style.padding = "4px 10px";
        prevBtn.textContent = "◀";

        const tipTitle = document.createElement("div");
        tipTitle.style.color = "#f5c221";
        tipTitle.style.display = "flex";
        tipTitle.style.alignItems = "center";
        tipTitle.style.gap = "6px";

        const nextBtn = document.createElement("button");
        nextBtn.className = "btn btn-card";
        nextBtn.style.padding = "4px 10px";
        nextBtn.textContent = "▶";

        const tipBody = document.createElement("div");
        tipBody.style.fontSize = "13px";
        tipBody.style.color = "#e6ecf7";
        tipBody.style.textAlign = "center";

        const renderTip = () => {
          tipTitle.innerHTML = `<img src="./assets/ui/tip.png" style="width:16px;height:16px" alt="" /> Dica de Treinador (${tipIdx + 1}/${TRAINER_TIPS.length})`;
          tipBody.textContent = TRAINER_TIPS[tipIdx];
        };
        prevBtn.addEventListener("click", () => {
          tipIdx = (tipIdx - 1 + TRAINER_TIPS.length) % TRAINER_TIPS.length;
          renderTip();
        });
        nextBtn.addEventListener("click", () => {
          tipIdx = (tipIdx + 1) % TRAINER_TIPS.length;
          renderTip();
        });

        renderTip();
        tipHead.append(prevBtn, tipTitle, nextBtn);
        tipPanel.append(tipHead, tipBody);
        rewardsContainer.append(tipPanel);
      }

      // Wild Capture Section
      const catchable = summary.enemiesForCapture.filter((e) => !e.isBoss);
      const hasCaptureOptions =
        summary.victory && !isNoCaptureBattle(summary.mapStage) && catchable.length > 0;
      if (hasCaptureOptions) {
        const capPanel = document.createElement("div");
        capPanel.className = "sub-panel";
        capPanel.style.display = "flex";
        capPanel.style.flexDirection = "column";
        capPanel.style.gap = "10px";

        const capHeader = document.createElement("div");
        capHeader.style.display = "flex";
        capHeader.style.justifyContent = "space-between";
        capHeader.style.alignItems = "center";
        capHeader.style.flexWrap = "wrap";
        capHeader.style.gap = "8px";

        const capTitleGroup = document.createElement("div");
        capTitleGroup.className = "capture-title-group";

        const capTitle = document.createElement("div");
        capTitle.style.color = "#f5c221";
        capTitle.style.fontSize = "15px";
        capTitle.textContent = "Capturar Pokémon Derrotado (escolha 1)";

        const speedBonus = getCaptureSpeedBonusPercent(
          summary.durationSeconds,
          isTutorialCapture
        );
        const speedPill = document.createElement("div");
        speedPill.className = `capture-speed-pill${speedBonus > 0 ? " is-active" : ""}`;
        if (isTutorialCapture) {
          speedPill.textContent = "⚡ Bônus de Tempo: Garantido (Tutorial)";
        } else if (speedBonus > 0) {
          speedPill.textContent = `⚡ Bônus de Tempo (${summary.durationSeconds.toFixed(1)}s / ${CAPTURE_SPEED_LIMIT_SECONDS}s): +${speedBonus.toFixed(0)}% na taxa base`;
        } else {
          speedPill.textContent = `⏱️ Tempo (${summary.durationSeconds.toFixed(1)}s / ${CAPTURE_SPEED_LIMIT_SECONDS}s): +0% bônus`;
        }
        capTitleGroup.append(capTitle, speedPill);

        const ballRow = document.createElement("div");
        ballRow.className = "capture-ball-row";

        let selectedBall =
          BALL_PRIORITY.find((b) => playerData.getItemQty(b) > 0) ?? "PokeBall";

        const statusMsg = document.createElement("div");
        statusMsg.className = "capture-status-msg";
        statusMsg.style.display = "none";

        const targetsGrid = document.createElement("div");
        targetsGrid.className = "capture-targets-grid";

        let captureResolved = false;

        const renderBallsAndTargets = () => {
          ballRow.innerHTML = "";
          const now = new Date();
          for (const ballId of BALL_PRIORITY) {
            const def = ITEMS_CATALOG[ballId];
            if (!def) continue;
            const qty = playerData.getItemQty(ballId);
            let multText = `${def.catchMultiplier ?? 1}x`;
            if (ballId === "QuickBall" || ballId === "TimerBall" || ballId === "DuskBall" || ballId === "SunBall") {
              const r = resolveBallMultiplier(ballId, { battleSeconds: summary.durationSeconds, date: now });
              multText = `${r.multiplier}x`;
            } else if (ballId === "HeavyBall") {
              multText = "1–5.5x";
            } else if (ballId === "RepeatBall") {
              multText = "1–6x";
            }
            const btn = document.createElement("button");
            btn.className = `btn capture-ball-btn ${selectedBall === ballId ? "btn-accent is-selected" : "btn-card"}`;
            btn.disabled = qty <= 0 || captureResolved;
            btn.title = def.description;
            const iconHtml = def.icon ? `<img src="${def.icon}" alt="" style="width:16px;height:16px;object-fit:contain;image-rendering:pixelated" />` : "";
            btn.innerHTML = `${iconHtml}<span>${def.name} (${qty})</span><span class="capture-ball-mult">${multText}</span>`;
            btn.addEventListener("click", () => {
              selectedBall = ballId;
              renderBallsAndTargets();
            });
            ballRow.append(btn);
          }

          targetsGrid.innerHTML = "";
          const ballQty = playerData.getItemQty(selectedBall);

          catchable.forEach((enemy) => {
            const species = enemy.getSpecies(gameDb);
            const catchRate = gameDb.getCatchRate(enemy.dexId);
            const alreadyCaught = playerData.pokedexCaptured.has(enemy.dexId);
            const { multiplier: ballMult, reason: ballReason } = resolveBallMultiplier(selectedBall, {
              battleSeconds: summary.durationSeconds,
              weightKg: species.weight_kg ?? 0,
              alreadyCaught,
              date: now,
            });
            const chance = getChancePreview(
              catchRate,
              enemy.currentLevel,
              summary.durationSeconds,
              ballMult,
              isTutorialCapture
            );
            const prevBestIv = playerData.pokedexStats.get(enemy.dexId)?.bestPerfection ?? 0;

            const card = document.createElement("button");
            card.className = `btn btn-card capture-target-card${!alreadyCaught ? " is-new-species" : ""}`;
            card.disabled = captureResolved || ballQty <= 0;

            if (enemy.isShiny) {
              const shiny = document.createElement("img");
              shiny.src = "./assets/ui/shiny.png";
              shiny.alt = "Shiny";
              shiny.className = "capture-card-shiny";
              card.append(shiny);
            }

            if (!alreadyCaught) {
              const newBadge = document.createElement("span");
              newBadge.className = "capture-dex-badge is-new";
              newBadge.textContent = "NOVO";
              card.append(newBadge);
            } else {
              const caughtIcon = document.createElement("img");
              caughtIcon.src = "./assets/ui/pixel_bola_pokedex.png";
              caughtIcon.alt = "Já capturado";
              caughtIcon.className = "capture-dex-caught-icon";
              card.append(caughtIcon);
            }

            const portrait = createPmdPortrait(enemy.dexId, enemy.isShiny, 48, {
              trimPadding: true,
              maxUpscale: 2.2,
            });
            const nameLbl = document.createElement("div");
            nameLbl.className = "capture-card-name";
            nameLbl.style.color = enemy.isShiny ? "#f5c221" : "#fff";
            nameLbl.textContent = `${species.name} Lv.${enemy.currentLevel}`;

            const natureLbl = renderNatureLine(enemy.nature);

            const dexSubLbl = document.createElement("div");
            dexSubLbl.className = "capture-card-dex-sub";
            if (!alreadyCaught) {
              dexSubLbl.style.color = "#7dd3fc";
              dexSubLbl.textContent = "Novo na Pokédex";
            } else if (prevBestIv > 0) {
              dexSubLbl.textContent = `Melhor IV: ${prevBestIv.toFixed(1)}%`;
            } else {
              dexSubLbl.textContent = "Na Pokédex";
            }

            const chanceColor =
              chance >= 75 ? "#52ee94" : chance >= 35 ? "#f5c221" : "#fb7185";
            const chanceWrap = document.createElement("div");
            chanceWrap.className = "capture-chance-wrap";

            const chanceLbl = document.createElement("div");
            chanceLbl.className = "capture-chance-lbl";
            chanceLbl.style.color = chanceColor;
            chanceLbl.textContent = ballReason ? `Chance: ${chance.toFixed(1)}% (${ballMult}x • ${ballReason})` : `Chance: ${chance.toFixed(1)}%`;

            const chanceBar = document.createElement("div");
            chanceBar.className = "capture-chance-bar";
            const chanceFill = document.createElement("span");
            chanceFill.style.width = `${Math.max(4, Math.min(100, chance)).toFixed(1)}%`;
            chanceFill.style.background = chanceColor;
            chanceBar.append(chanceFill);

            chanceWrap.append(chanceLbl, chanceBar);
            card.append(portrait, nameLbl, natureLbl, dexSubLbl, chanceWrap);
            card.addEventListener("click", async () => {
              if (captureResolved || playerData.getItemQty(selectedBall) <= 0) return;
              captureResolved = true;
              const usedBall = selectedBall;
              playerData.removeItem(usedBall, 1);

              const res = attemptCapture(
                catchRate,
                enemy.currentLevel,
                summary.durationSeconds,
                ballMult,
                isTutorialCapture
              );

              let prebuiltAlly: PokemonInstance | null = null;
              let feedback: CaptureResultFeedback | undefined;
              if (res.caught) {
                const hadSpeciesBefore = playerData.pokedexCaptured.has(enemy.dexId);
                const prevBestIv = playerData.pokedexStats.get(enemy.dexId)?.bestPerfection ?? 0;
                prebuiltAlly = PokemonInstance.create(gameDb, enemy.dexId, enemy.currentLevel, {
                  isAlly: true,
                  gen: enemy.gen,
                  isShiny: enemy.isShiny,
                  nature: enemy.nature,
                  isTutorial: isTutorialCapture,
                  moveSlug: enemy.basicMoveSlug,
                });
                const ivPct = prebuiltAlly.getIvPerfectionPercentage();
                feedback = {
                  ivPct,
                  prevBestIv,
                  isNewIvRecord: hadSpeciesBefore && ivPct > prevBestIv,
                  isFirstOfSpecies: !hadSpeciesBefore,
                };
              }

              renderBallsAndTargets();
              overlayEl.style.display = "none";
              await playBallCatchAnimation(
                usedBall,
                res.shakes,
                res.caught,
                species.name,
                res.chance >= 100 || isTutorialCapture,
                feedback
              );
              overlayEl.style.display = "flex";

              if (res.caught && prebuiltAlly) {
                playerData.addPokemonToRoster(prebuiltAlly);
                capturedMon = prebuiltAlly;
                statusMsg.style.display = "block";
                statusMsg.style.color = "#2ebf6b";
                statusMsg.textContent = `Sucesso! ${species.name} balançou ${res.shakes}/4 vezes e foi capturado para o seu banco!`;
              } else {
                statusMsg.style.display = "block";
                statusMsg.style.color = "#e04242";
                statusMsg.textContent = `Quase! ${species.name} escapou após ${res.shakes} balançada(s).`;
              }
              close();
            });

            targetsGrid.append(card);
          });
        };

        renderBallsAndTargets();
        capHeader.append(capTitleGroup, ballRow);
        capPanel.append(capHeader, statusMsg, targetsGrid);
        rewardsContainer.append(capPanel);
      }

      // Statistics Tab (3-panel Squad comparison matching TelaDeCaptura.gd)
      const splitStats = document.createElement("div");
      splitStats.style.display = "grid";
      splitStats.style.gridTemplateColumns = "1fr 1.6fr 1fr";
      splitStats.style.gap = "10px";

      let selectedAllyStat: UnitBattleStats | null = summary.alliesStats[0] ?? null;
      let selectedEnemyStat: UnitBattleStats | null = summary.enemiesStats[0] ?? null;

      const allyListPanel = document.createElement("div");
      allyListPanel.className = "sub-panel";
      allyListPanel.style.display = "flex";
      allyListPanel.style.flexDirection = "column";
      allyListPanel.style.gap = "6px";

      const comparePanel = document.createElement("div");
      comparePanel.className = "sub-panel";
      comparePanel.style.display = "grid";
      comparePanel.style.gridTemplateColumns = "1fr 1fr";
      comparePanel.style.gap = "10px";

      const enemyListPanel = document.createElement("div");
      enemyListPanel.className = "sub-panel";
      enemyListPanel.style.display = "flex";
      enemyListPanel.style.flexDirection = "column";
      enemyListPanel.style.gap = "6px";

      const maxTeamDmg = Math.max(
        1,
        ...summary.alliesStats.map((s) => s.damageDealt),
        ...summary.enemiesStats.map((s) => s.damageDealt)
      );
      const maxTeamRecv = Math.max(
        1,
        ...summary.alliesStats.map((s) => s.damageReceived),
        ...summary.enemiesStats.map((s) => s.damageReceived)
      );

      const makeSegmentedBar = (
        phys: number,
        spec: number,
        ind: number,
        scaleMax: number,
        compact = false
      ): HTMLElement => {
        const bar = document.createElement("div");
        bar.className = `report-seg-bar${compact ? " is-compact" : ""}`;
        const total = Math.max(0, phys + spec + ind);
        if (total <= 0 || scaleMax <= 0) return bar;
        const fillPct = Math.max(4, Math.min(100, (total / scaleMax) * 100));
        const physPct = (phys / total) * fillPct;
        const specPct = (spec / total) * fillPct;
        const indPct = (ind / total) * fillPct;

        if (physPct > 0) {
          const s = document.createElement("span");
          s.className = "report-seg-phys";
          s.style.width = `${physPct.toFixed(1)}%`;
          s.title = `Físico: ${phys}`;
          bar.append(s);
        }
        if (specPct > 0) {
          const s = document.createElement("span");
          s.className = "report-seg-spec";
          s.style.width = `${specPct.toFixed(1)}%`;
          s.title = `Especial: ${spec}`;
          bar.append(s);
        }
        if (indPct > 0) {
          const s = document.createElement("span");
          s.className = "report-seg-ind";
          s.style.width = `${indPct.toFixed(1)}%`;
          s.title = `Status / Indireto: ${ind}`;
          bar.append(s);
        }
        return bar;
      };

      const buildCompareCard = (st: UnitBattleStats | null, isAlly: boolean): HTMLElement => {
        const card = document.createElement("div");
        card.className = "sub-panel";
        card.style.borderColor = isAlly ? "#338cd9" : "#e04242";
        card.style.display = "flex";
        card.style.flexDirection = "column";
        card.style.alignItems = "center";
        card.style.gap = "6px";

        if (!st) {
          card.textContent = "Sem dados";
          return card;
        }
        const ivPct = st.instance.getIvPerfectionPercentage();
        const header = document.createElement("div");
        header.style.fontSize = "13px";
        header.style.fontWeight = "800";
        header.style.color = st.isMvp ? "#f5c221" : "#fff";
        header.textContent = `${st.isMvp ? "★ " : ""}${st.name} (Lv.${st.level})`;

        const fatePill = document.createElement("div");
        fatePill.className = `report-fate-pill ${st.fainted ? "is-ko" : "is-alive"}`;
        if (st.fainted && st.killedBy) {
          fatePill.textContent = `💀 Derrotado por: ${st.killedBy.isUltimate ? "⚡ " : ""}${st.killedBy.moveName} (${st.killedBy.sourceName}) — ${st.killedBy.damage}`;
        } else if (st.fainted) {
          fatePill.textContent = "💀 Derrotado";
        } else {
          fatePill.textContent = "✅ Sobreviveu";
        }

        const portrait = createPmdPortrait(st.instance.dexId, st.instance.isShiny, 52);
        const rows = document.createElement("div");
        rows.style.width = "100%";
        rows.style.fontSize = "11px";
        rows.style.display = "flex";
        rows.style.flexDirection = "column";
        rows.style.gap = "5px";

        const dealtRow = document.createElement("div");
        dealtRow.innerHTML = `<div style="display:flex;justify-content:space-between"><span style="color:#9aa7c2">Dano Causado</span><strong style="color:#4fc3f7">${st.damageDealt}</strong></div>`;
        dealtRow.append(makeSegmentedBar(st.damagePhysical, st.damageSpecial, st.damageIndirect, maxTeamDmg));
        const dealtSub = document.createElement("div");
        dealtSub.className = "report-sub-legend";
        dealtSub.textContent = `Fís ${st.damagePhysical} • Esp ${st.damageSpecial} • Eff ${st.damageIndirect}`;
        dealtRow.append(dealtSub);

        const moveBox = document.createElement("div");
        moveBox.className = "report-breakdown-box";
        moveBox.innerHTML = `
          <div style="display:flex;justify-content:space-between"><span>⚔️ ${st.basicMoveName}</span><span style="color:#e2e8f0;font-weight:700">${st.damageBasic}</span></div>
          <div style="display:flex;justify-content:space-between"><span>⚡ ${st.ultimateMoveName}</span><span style="color:#fde047;font-weight:700">${st.damageUltimate}</span></div>
          ${st.damageOther > 0 ? `<div style="display:flex;justify-content:space-between"><span>✨ Outros</span><span style="color:#c084fc;font-weight:700">${st.damageOther}</span></div>` : ""}
        `;

        const recvRow = document.createElement("div");
        recvRow.innerHTML = `<div style="display:flex;justify-content:space-between"><span style="color:#9aa7c2">Dano Recebido</span><strong style="color:#f87171">${st.damageReceived}</strong></div>`;
        recvRow.append(makeSegmentedBar(st.receivedPhysical, st.receivedSpecial, st.receivedIndirect, maxTeamRecv));
        const recvSub = document.createElement("div");
        recvSub.className = "report-sub-legend";
        recvSub.textContent = `Fís ${st.receivedPhysical} • Esp ${st.receivedSpecial} • Eff ${st.receivedIndirect}`;
        recvRow.append(recvSub);

        const extraRows = document.createElement("div");
        extraRows.style.display = "flex";
        extraRows.style.flexDirection = "column";
        extraRows.style.gap = "3px";
        extraRows.innerHTML = `
          <div style="display:flex;justify-content:space-between"><span style="color:#9aa7c2">Cura Feita</span><span style="color:#2ebf6b">${st.damageHealed}</span></div>
          <div style="display:flex;justify-content:space-between"><span style="color:#9aa7c2">Mitigado</span><span style="color:#f5c221">${st.damageMitigated}</span></div>
          <div style="display:flex;justify-content:space-between"><span style="color:#9aa7c2">APS</span><span style="color:#fff">${st.attacksPerSec.toFixed(2)}</span></div>
          <div style="display:flex;justify-content:space-between"><span style="color:#9aa7c2">Relevância</span><span style="color:${getIvColorHex(ivPct)}">${st.relevancePct.toFixed(1)}%</span></div>
        `;

        rows.append(dealtRow, moveBox, recvRow, extraRows);
        card.append(portrait, header, fatePill, rows);
        return card;
      };

      const renderStatsTab = () => {
        const makeUnitBtn = (st: UnitBattleStats, selected: UnitBattleStats | null, onClick: () => void) => {
          const btn = document.createElement("button");
          btn.className = `btn ${selected === st ? "btn-accent" : "btn-card"}`;
          btn.style.fontSize = "11px";
          btn.style.padding = "6px 8px";
          btn.style.flexDirection = "column";
          btn.style.alignItems = "stretch";
          btn.style.gap = "4px";
          const top = document.createElement("div");
          top.style.display = "flex";
          top.style.justifyContent = "space-between";
          top.style.gap = "6px";
          top.innerHTML = `<span>${st.isMvp ? "★ " : ""}${st.fainted ? "💀 " : ""}${st.name}</span><span>${st.relevancePct.toFixed(1)}%</span>`;
          btn.append(top, makeSegmentedBar(st.damagePhysical, st.damageSpecial, st.damageIndirect, maxTeamDmg, true));
          btn.addEventListener("click", onClick);
          return btn;
        };

        allyListPanel.innerHTML = `<div style="color:#6ab7ff;font-size:12px;text-align:center">Time Aliado</div>`;
        for (const st of summary.alliesStats) {
          allyListPanel.append(
            makeUnitBtn(st, selectedAllyStat, () => {
              selectedAllyStat = st;
              renderStatsTab();
            })
          );
        }

        enemyListPanel.innerHTML = `<div style="color:#ff7b7b;font-size:12px;text-align:center">Time Inimigo</div>`;
        for (const st of summary.enemiesStats) {
          enemyListPanel.append(
            makeUnitBtn(st, selectedEnemyStat, () => {
              selectedEnemyStat = st;
              renderStatsTab();
            })
          );
        }

        comparePanel.innerHTML = "";
        comparePanel.append(
          buildCompareCard(selectedAllyStat, true),
          buildCompareCard(selectedEnemyStat, false)
        );
      };

      renderStatsTab();
      const legendRow = document.createElement("div");
      legendRow.style.fontSize = "11px";
      legendRow.style.color = "#9aa7c2";
      legendRow.style.textAlign = "center";
      legendRow.innerHTML =
        `<span style="color:#fb923c">■</span> Físico &nbsp;•&nbsp; <span style="color:#38bdf8">■</span> Especial &nbsp;•&nbsp; <span style="color:#c084fc">■</span> Status / Indireto`;
      splitStats.append(allyListPanel, comparePanel, enemyListPanel);
      statsContainer.append(splitStats, legendRow);

      body.append(rewardsContainer, statsContainer);
      if (!hasCaptureOptions) {
        const footer = document.createElement("div");
        footer.className = "post-battle-footer";

        const footerBtn = document.createElement("button");
        footerBtn.className = "btn btn-primary";
        footerBtn.textContent = "Confirmar";
        footerBtn.addEventListener("click", () => close());

        footer.append(footerBtn);
        if (modalCard) {
          modalCard.append(footer);
        } else {
          body.append(footer);
        }
      }
    },
    () => onCompleted(capturedMon)
  );
}
