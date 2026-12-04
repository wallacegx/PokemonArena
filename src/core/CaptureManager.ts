const TICKS_POR_SEGUNDO = 1.0 / 0.05;
const TEMPO_LIMITE_SEGUNDOS = 60.0;
const TICKS_LIMITE = TEMPO_LIMITE_SEGUNDOS * TICKS_POR_SEGUNDO;
const BONUS_MAXIMO_PERCENTUAL = 100.0;
const DIVISOR_TAXA_BASE = 200.0;
const PENALIDADE_LINEAR_POR_LVL = 0.808;

export const CAPTURE_SPEED_LIMIT_SECONDS = TEMPO_LIMITE_SEGUNDOS;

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
  const taxaAjustada = Math.ceil(catchRate / 2.0);
  const fatorBase = taxaAjustada / DIVISOR_TAXA_BASE;
  const bonusVelocidade = getCaptureSpeedBonusPercent(battleSeconds, false);

  const chanceAntesDoNivel = fatorBase * (1.0 + bonusVelocidade / 100.0) * ballMultiplier;
  const chancePercentual = chanceAntesDoNivel * 100.0;
  const penalidadeNivel = Math.max(0, pokeLvl - 1) * PENALIDADE_LINEAR_POR_LVL;

  return Math.max(0.0, Math.min(100.0, chancePercentual - penalidadeNivel));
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
