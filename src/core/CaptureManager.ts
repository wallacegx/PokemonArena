const TICKS_POR_SEGUNDO = 1.0 / 0.05;
const TEMPO_LIMITE_SEGUNDOS = 60.0;
const TICKS_LIMITE = TEMPO_LIMITE_SEGUNDOS * TICKS_POR_SEGUNDO;
const BONUS_MAXIMO_PERCENTUAL = 100.0;
const LEVEL_DECAY_RATE = 9.0 / 99.0; // 1.00 no Lv.1 -> 0.10 no Lv.100 (-90%)

export const CAPTURE_SPEED_LIMIT_SECONDS = TEMPO_LIMITE_SEGUNDOS;

// Quartis reais de peso (kg) calculados sobre as 649 espécies do jogo
export const HEAVY_BALL_Q25_KG = 10.1;
export const HEAVY_BALL_Q50_KG = 29.0;
export const HEAVY_BALL_Q75_KG = 61.0;

export function isDaytime(date: Date = new Date()): boolean {
  const hour = date.getHours();
  return hour >= 6 && hour < 18;
}

export interface BallMultiplierContext {
  battleSeconds: number;
  weightKg?: number;
  alreadyCaught?: boolean;
  date?: Date;
}

export function resolveBallMultiplier(
  ballId: string,
  ctx: BallMultiplierContext
): { multiplier: number; reason?: string } {
  const sec = Math.max(0, ctx.battleSeconds);
  switch (ballId) {
    case "PokeBall":
      return { multiplier: 1.0 };
    case "GreatBall":
      return { multiplier: 2.0 };
    case "UltraBall":
      return { multiplier: 3.5 };
    case "QuickBall": {
      if (sec <= 15.0) {
        return { multiplier: 5.0, reason: "≤15s" };
      }
      return { multiplier: 1.0, reason: ">15s" };
    }
    case "TimerBall": {
      if (sec <= 15.0) return { multiplier: 1.0, reason: "≤15s" };
      if (sec >= 45.0) return { multiplier: 5.0, reason: "≥45s" };
      const t = (sec - 15.0) / 30.0;
      const mult = Number((1.0 + t * 4.0).toFixed(2));
      return { multiplier: mult, reason: `${sec.toFixed(0)}s` };
    }
    case "HeavyBall": {
      const w = Math.max(0, ctx.weightKg ?? 0);
      if (w >= HEAVY_BALL_Q75_KG) return { multiplier: 5.5, reason: `${w}kg (Top 25%)` };
      if (w >= HEAVY_BALL_Q50_KG) return { multiplier: 4.0, reason: `${w}kg (Q3)` };
      if (w >= HEAVY_BALL_Q25_KG) return { multiplier: 2.0, reason: `${w}kg (Q2)` };
      return { multiplier: 1.0, reason: `${w}kg (Leve)` };
    }
    case "RepeatBall":
      return ctx.alreadyCaught
        ? { multiplier: 6.0, reason: "Já capturado" }
        : { multiplier: 1.0, reason: "Novo" };
    case "DuskBall":
      return !isDaytime(ctx.date)
        ? { multiplier: 4.0, reason: "Noite" }
        : { multiplier: 1.0, reason: "Dia" };
    case "SunBall":
      return isDaytime(ctx.date)
        ? { multiplier: 4.0, reason: "Dia" }
        : { multiplier: 1.0, reason: "Noite" };
    default:
      return { multiplier: 1.0 };
  }
}

export function getCaptureSpeedBonusPercent(
  battleSeconds: number,
  isTutorial = false
): number {
  if (isTutorial) return BONUS_MAXIMO_PERCENTUAL;
  const ticksBatalha = Math.max(0, battleSeconds) * TICKS_POR_SEGUNDO;
  const ticksEconomizados = Math.max(0, TICKS_LIMITE - ticksBatalha);
  return TICKS_LIMITE > 1
    ? ticksEconomizados * (BONUS_MAXIMO_PERCENTUAL / (TICKS_LIMITE - 1.0))
    : 0.0;
}

export function getChancePreview(
  catchRate: number,
  pokeLvl: number,
  battleSeconds: number,
  ballMultiplier: number,
  isTutorial = false
): number {
  if (isTutorial) return 100.0;
  const safeCr = Math.max(1, catchRate);
  const fatorBase = (Math.pow(safeCr, 0.72) / Math.pow(255.0, 0.72)) * 0.7;
  const bonusVelocidade = getCaptureSpeedBonusPercent(battleSeconds, false);
  const levelFactor = 1.0 / (1.0 + LEVEL_DECAY_RATE * Math.max(0, pokeLvl - 1));

  const chancePercentual =
    fatorBase * (1.0 + bonusVelocidade / 100.0) * ballMultiplier * levelFactor * 100.0;

  return Math.max(0.0, Math.min(100.0, chancePercentual));
}

/**
 * Returns 0..4 successful shakes (4 = caught!).
 */
export function attemptCapture(
  catchRate: number,
  pokeLvl: number,
  battleSeconds: number,
  ballMultiplier: number,
  isTutorial = false
): { shakes: number; caught: boolean; chance: number } {
  if (isTutorial) {
    return { shakes: 4, caught: true, chance: 100 };
  }
  const chance = getChancePreview(catchRate, pokeLvl, battleSeconds, ballMultiplier, false);
  const perCheck = Math.pow(chance / 100.0, 0.25);
  let shakes = 0;
  for (let i = 0; i < 4; i++) {
    if (Math.random() < perCheck) {
      shakes++;
    } else {
      break;
    }
  }
  return { shakes, caught: shakes === 4, chance };
}
