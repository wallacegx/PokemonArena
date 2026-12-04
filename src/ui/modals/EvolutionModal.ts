import { gameDb } from "../../core/GameDatabase";
import { playerData } from "../../core/PlayerData";
import type { PokemonInstance } from "../../core/PokemonInstance";
import { createPmdPortrait } from "../spriteThumb";
import { openModalOverlay } from "./modalUtils";

// Soma exata da coreografia do EvolutionScene.gd (500 + 1000 + 6*500 + sum(181..10) + 50 + 10)
const TOTAL_GODOT_MS = 5515;

export function openEvolutionModal(
  instance: PokemonInstance,
  targetDexId: number,
  onEvolved: () => void
): void {
  const fromSp = instance.getSpecies(gameDb);
  const toSp = gameDb.getPokemon(targetDexId);
  if (!toSp) return;

  openModalOverlay("✨ Evolução!", (body, close, overlay) => {
    const closeX = overlay.querySelector(".modal-header > button") as HTMLButtonElement | null;
    if (closeX) closeX.style.display = "none";
    overlay.addEventListener(
      "click",
      (e) => {
        if (e.target === overlay) {
          e.stopPropagation();
        }
      },
      true
    );

    const panel = document.createElement("div");
    panel.className = "sub-panel";
    panel.style.display = "flex";
    panel.style.flexDirection = "column";
    panel.style.alignItems = "center";
    panel.style.gap = "14px";
    panel.style.padding = "18px";
    panel.style.border = "3px solid #f5c221";

    const stage = document.createElement("div");
    stage.style.position = "relative";
    stage.style.width = "100%";
    stage.style.minHeight = "210px";
    stage.style.borderRadius = "12px";
    stage.style.overflow = "hidden";
    stage.style.display = "flex";
    stage.style.alignItems = "center";
    stage.style.justifyContent = "center";
    stage.style.background =
      "radial-gradient(circle at center, rgba(96,165,250,0.34) 0%, rgba(15,23,42,0.96) 72%)";
    stage.style.border = "1px solid rgba(245, 194, 33, 0.28)";

    const ring = document.createElement("div");
    ring.style.position = "absolute";
    ring.style.width = "145px";
    ring.style.height = "145px";
    ring.style.borderRadius = "50%";
    ring.style.background =
      "radial-gradient(circle, rgba(255,255,255,0.42) 0%, rgba(96,165,250,0.16) 55%, transparent 72%)";

    const spriteHolder = document.createElement("div");
    spriteHolder.style.position = "relative";
    spriteHolder.style.width = "108px";
    spriteHolder.style.height = "108px";
    spriteHolder.style.display = "flex";
    spriteHolder.style.alignItems = "center";
    spriteHolder.style.justifyContent = "center";

    const fromEl = createPmdPortrait(instance.dexId, instance.isShiny, 96);
    const toEl = createPmdPortrait(targetDexId, instance.isShiny, 96);

    const setSpriteWhite = (el: HTMLElement, isWhite: boolean) => {
      el.style.filter = isWhite
        ? "brightness(0) invert(1) drop-shadow(0 0 10px rgba(255,255,255,0.92))"
        : "none";
    };

    const setSpriteVisible = (el: HTMLElement, visible: boolean, fadeMs = 0) => {
      el.style.transition = fadeMs > 0 ? `opacity ${fadeMs}ms ease-in-out` : "none";
      el.style.opacity = visible ? "1" : "0";
    };

    // Estado inicial fiel ao Godot: old visível em cor original, new oculto
    fromEl.style.position = "absolute";
    toEl.style.position = "absolute";
    setSpriteWhite(fromEl, false);
    setSpriteWhite(toEl, false);
    setSpriteVisible(fromEl, true, 0);
    setSpriteVisible(toEl, false, 0);

    const flashEl = document.createElement("div");
    flashEl.style.position = "absolute";
    flashEl.style.inset = "0";
    flashEl.style.background = "#ffffff";
    flashEl.style.opacity = "0";
    flashEl.style.pointerEvents = "none";

    spriteHolder.append(fromEl, toEl);
    stage.append(ring, spriteHolder, flashEl);

    const progressTrack = document.createElement("div");
    progressTrack.className = "progress-track";
    progressTrack.style.width = "100%";
    progressTrack.style.maxWidth = "340px";
    const progressFill = document.createElement("div");
    progressFill.className = "progress-fill";
    progressFill.style.width = "0%";
    progressFill.style.background = "linear-gradient(90deg, #38bdf8, #f5c221)";
    progressTrack.append(progressFill);

    const msg = document.createElement("div");
    msg.style.fontSize = "15px";
    msg.style.fontWeight = "800";
    msg.style.color = "#f5c221";
    msg.style.textShadow = "1px 1px 0 #000";
    msg.style.textAlign = "center";
    msg.textContent = `O quê? ${fromSp.name} está evoluindo!`;

    const primaryBtn = document.createElement("button");
    primaryBtn.className = "btn btn-secondary";
    primaryBtn.textContent = "❌ Cancelar";

    panel.append(stage, progressTrack, msg, primaryBtn);
    body.append(panel);

    let audio: HTMLAudioElement | null = null;
    try {
      audio = new Audio("./assets/sfx/battle/EVT_Evolution_Start.ogg");
      audio.volume = 0.35;
      void audio.play().catch(() => {});
    } catch {
      audio = null;
    }

    let aborted = false;
    let isConfirmationPhase = false;
    let rafId = 0;
    const activeTimers = new Set<number>();
    const startedAt = performance.now();

    const cleanup = () => {
      window.cancelAnimationFrame(rafId);
      for (const id of activeTimers) window.clearTimeout(id);
      activeTimers.clear();
      window.removeEventListener("keydown", onKeyDown);
      if (audio) {
        try {
          audio.pause();
          audio.currentTime = 0;
        } catch {
          // ignore
        }
      }
    };

    const waitMs = (ms: number) =>
      new Promise<boolean>((resolve) => {
        if (aborted) {
          resolve(false);
          return;
        }
        const id = window.setTimeout(() => {
          activeTimers.delete(id);
          resolve(!aborted);
        }, ms);
        activeTimers.add(id);
      });

    const tickProgress = (now: number) => {
      if (aborted || isConfirmationPhase) return;
      const elapsed = now - startedAt;
      const t = Math.min(1, elapsed / TOTAL_GODOT_MS);
      progressFill.style.width = `${(t * 100).toFixed(1)}%`;
      ring.style.transform = `scale(${(1 + Math.sin(elapsed * 0.014) * 0.12).toFixed(3)})`;
      if (t < 1) {
        rafId = window.requestAnimationFrame(tickProgress);
      }
    };
    rafId = window.requestAnimationFrame(tickProgress);

    const handleCancel = () => {
      if (aborted || isConfirmationPhase) return;
      aborted = true;
      cleanup();
      setSpriteWhite(fromEl, false);
      setSpriteVisible(fromEl, true);
      setSpriteVisible(toEl, false);
      ring.style.opacity = "0.2";
      progressTrack.style.display = "none";
      msg.style.color = "#fb923c";
      msg.textContent = `Você impediu a evolução de ${fromSp.name}!`;
      primaryBtn.className = "btn btn-secondary";
      primaryBtn.textContent = "Fechar";
      isConfirmationPhase = true;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (!isConfirmationPhase && (e.key === "Escape" || e.key === "b" || e.key === "B")) {
        e.preventDefault();
        handleCancel();
      }
    };

    primaryBtn.addEventListener("click", () => {
      if (isConfirmationPhase) {
        cleanup();
        close();
      } else {
        handleCancel();
      }
    });
    window.addEventListener("keydown", onKeyDown);
    closeX?.addEventListener(
      "click",
      () => {
        aborted = true;
        cleanup();
      },
      { once: true }
    );

    const spawnSparkles = () => {
      for (let i = 0; i < 10; i++) {
        const spark = document.createElement("span");
        spark.textContent = "✦";
        spark.style.position = "absolute";
        spark.style.color = "#fde047";
        spark.style.fontSize = "14px";
        spark.style.pointerEvents = "none";
        const angle = (Math.PI * 2 * i) / 10;
        spark.style.left = "50%";
        spark.style.top = "50%";
        spark.style.transform = "translate(-50%, -50%)";
        spark.style.transition = "transform 0.65s ease-out, opacity 0.65s ease-out";
        stage.append(spark);
        requestAnimationFrame(() => {
          spark.style.transform = `translate(calc(-50% + ${Math.round(Math.cos(angle) * 68)}px), calc(-50% + ${Math.round(Math.sin(angle) * 58)}px)) scale(1.3)`;
          spark.style.opacity = "0";
        });
        window.setTimeout(() => spark.remove(), 700);
      }
    };

    // Port exato linha-por-linha de _play_dynamic_animation (EvolutionScene.gd:126-154)
    void (async () => {
      if (!(await waitMs(500))) return;

      setSpriteWhite(fromEl, true);
      if (!(await waitMs(1000))) return;

      setSpriteWhite(toEl, true);
      let oldVisible = true;
      let newVisible = false;
      setSpriteVisible(fromEl, oldVisible);
      setSpriteVisible(toEl, newVisible);

      // Fase lenta: 6 trocas com cross-fade suave dentro de 0.5s
      for (let i = 0; i < 6; i++) {
        oldVisible = !oldVisible;
        newVisible = !newVisible;
        setSpriteVisible(fromEl, oldVisible, 240);
        setSpriteVisible(toEl, newVisible, 240);
        if (!(await waitMs(500))) return;
      }

      // Fase rápida acelerando: 10 trocas com fade proporcional ao ritmo
      let intervaloSec = 0.2;
      for (let i = 0; i < 10; i++) {
        oldVisible = !oldVisible;
        newVisible = !newVisible;
        intervaloSec -= 0.019;
        const stepMs = Math.max(10, Math.round(intervaloSec * 1000));
        const fadeMs = Math.max(10, Math.round(stepMs * 0.75));
        setSpriteVisible(fromEl, oldVisible, fadeMs);
        setSpriteVisible(toEl, newVisible, fadeMs);
        if (!(await waitMs(stepMs))) return;
      }

      // Revelação final fiel ao Godot: new visível branco 50ms -> cor real + flash -> 10ms -> confirmação
      setSpriteVisible(fromEl, false, 0);
      setSpriteVisible(toEl, true, 0);
      if (!(await waitMs(50))) return;

      setSpriteWhite(toEl, false);
      flashEl.style.transition = "none";
      flashEl.style.opacity = "0.95";
      void flashEl.offsetWidth;
      flashEl.style.transition = "opacity 0.45s ease-out";
      flashEl.style.opacity = "0";
      spawnSparkles();

      if (!(await waitMs(10))) return;

      // _enter_confirmation_phase()
      isConfirmationPhase = true;
      progressFill.style.width = "100%";
      ring.style.background =
        "radial-gradient(circle, rgba(245,194,33,0.48) 0%, transparent 72%)";
      msg.style.color = "#4ade80";
      msg.textContent = `Parabéns! Seu ${fromSp.name} evoluiu para ${toSp.name}!`;

      const prevAbility = instance.getAbility(gameDb);
      const prevIdx = fromSp.abilities.indexOf(prevAbility);
      instance.dexId = targetDexId;
      if (!toSp.abilities.includes(prevAbility)) {
        instance.ability =
          toSp.abilities[prevIdx >= 0 ? Math.min(prevIdx, toSp.abilities.length - 1) : 0] ??
          toSp.abilities[0] ??
          "";
      }
      playerData.registerCaptured(
        targetDexId,
        instance.isShiny,
        instance.getIvPerfectionPercentage()
      );
      playerData.notify();
      onEvolved();

      primaryBtn.className = "btn btn-primary";
      primaryBtn.textContent = "Confirmar";
    })();
  });
}
