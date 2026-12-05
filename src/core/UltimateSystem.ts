import type { StatStageKey } from "../types/assets";
import type { WeatherType } from "./BattleField";
import { formatMoveEffectSummary, type GameDatabase } from "./GameDatabase";
import { OHKO_MOVE_SLUGS } from "./StatusCalculator";

export type UltimateKind =
  | "damage"
  | "weather"
  | "heal_ally"
  | "heal_self"
  | "buff_self"
  | "buff_team"
  | "protect"
  | "counter"
  | "taunt_aura"
  | "destiny_bond"
  | "pain_split"
  | "haze"
  | "perish_song"
  | "status_enemy";

export type UltimateTargetMode =
  | "nearest"
  | "highest_hp"
  | "farthest"
  | "best_heal_ally"
  | "strongest_ally"
  | "nearby_allies"
  | "self";

export const ULTIMATE_TARGET_LABELS: Record<UltimateTargetMode, string> = {
  nearest: "Mais Próximo",
  highest_hp: "Maior HP (Range)",
  farthest: "Mais Distante (Range)",
  best_heal_ally: "Aliado Ferido",
  strongest_ally: "Aliado Mais Forte",
  nearby_allies: "Aliados Próximos",
  self: "Próprio Pokémon",
};

export interface UltimateSpec {
  moveSlug: string;
  moveName: string;
  moveType: string;
  kind: UltimateKind;
  targetMode: UltimateTargetMode;
  manaCost: number;
  damageMult: number;
  extraRadius: number;
  vfxScale: number;
  auraRadius?: number;
  excludeSelf?: boolean;
  leechSeedPct?: number;
  description: string;
  weather?: WeatherType;
  healPct?: number;
  teamHeal?: boolean;
  cleanseStatus?: boolean;
  selfSleepSec?: number;
  hpCostPct?: number;
  selfStats?: Partial<Record<StatStageKey, number>>;
  teamStats?: Partial<Record<StatStageKey, number>>;
  enemyStatus?: string;
  enemyStats?: Partial<Record<StatStageKey, number>>;
  protectSec?: number;
  counterSec?: number;
  counterMult?: number;
  tauntSec?: number;
  destinyBondSec?: number;
  perishSec?: number;
  regenSec?: number;
  regenPct?: number;
}

interface StatusTemplate {
  kind: Exclude<UltimateKind, "damage">;
  manaCost: number;
  vfxScale: number;
  extraRadius: number;
  targetMode?: UltimateTargetMode;
  auraRadius?: number;
  excludeSelf?: boolean;
  weather?: WeatherType;
  healPct?: number;
  teamHeal?: boolean;
  cleanseStatus?: boolean;
  selfSleepSec?: number;
  hpCostPct?: number;
  selfStats?: Partial<Record<StatStageKey, number>>;
  teamStats?: Partial<Record<StatStageKey, number>>;
  enemyStatus?: string;
  enemyStats?: Partial<Record<StatStageKey, number>>;
  protectSec?: number;
  counterSec?: number;
  counterMult?: number;
  tauntSec?: number;
  destinyBondSec?: number;
  perishSec?: number;
  regenSec?: number;
  regenPct?: number;
  description: string;
}

const STATUS_ULTIMATE_TEMPLATES: Record<string, StatusTemplate> = {
  // Weather setters (80 mana so teams can keep weather rolling)
  sunny_day: {
    kind: "weather",
    manaCost: 80,
    vfxScale: 1.5,
    extraRadius: 0,
    weather: "SUN",
    description: "Invoca Sol Forte na arena por 25s (+50% Fogo, -50% Água).",
  },
  rain_dance: {
    kind: "weather",
    manaCost: 80,
    vfxScale: 1.5,
    extraRadius: 0,
    weather: "RAIN",
    description: "Invoca Chuva na arena por 25s (+50% Água, -50% Fogo).",
  },
  sandstorm: {
    kind: "weather",
    manaCost: 80,
    vfxScale: 1.5,
    extraRadius: 0,
    weather: "SANDSTORM",
    description: "Invoca Tempestade de Areia por 25s (+50% SpD Rock e dano por tick).",
  },
  hail: {
    kind: "weather",
    manaCost: 80,
    vfxScale: 1.5,
    extraRadius: 0,
    weather: "HAIL",
    description: "Invoca Granizo por 25s (dano por tick em não-Ice e ativa Ice Body).",
  },

  // Team & Ally healers
  soft_boiled: {
    kind: "heal_ally",
    manaCost: 110,
    vfxScale: 1.4,
    extraRadius: 0,
    healPct: 0.42,
    description: "Cura o aliado mais necessitado em 42% do HP máx.",
  },
  wish: {
    kind: "heal_ally",
    manaCost: 110,
    vfxScale: 1.4,
    extraRadius: 0,
    healPct: 0.4,
    description: "Cura o aliado mais necessitado em 40% do HP máx.",
  },
  heal_pulse: {
    kind: "heal_ally",
    manaCost: 100,
    vfxScale: 1.35,
    extraRadius: 0,
    healPct: 0.36,
    description: "Cura o aliado mais necessitado em 36% do HP máx.",
  },
  milk_drink: {
    kind: "heal_ally",
    manaCost: 100,
    vfxScale: 1.35,
    extraRadius: 0,
    healPct: 0.38,
    description: "Cura o aliado mais necessitado em 38% do HP máx.",
  },
  aromatherapy: {
    kind: "heal_ally",
    manaCost: 90,
    vfxScale: 1.4,
    extraRadius: 0,
    targetMode: "nearby_allies",
    auraRadius: 4,
    healPct: 0.22,
    teamHeal: true,
    cleanseStatus: true,
    description: "Cura aliados em até 4 tiles em 22% do HP máx. e limpa status negativos.",
  },
  heal_bell: {
    kind: "heal_ally",
    manaCost: 90,
    vfxScale: 1.4,
    extraRadius: 0,
    targetMode: "nearby_allies",
    auraRadius: 4,
    healPct: 0.22,
    teamHeal: true,
    cleanseStatus: true,
    description: "Toca o sino: cura aliados em até 4 tiles em 22% do HP máx. e limpa status.",
  },

  // Self healers
  recover: {
    kind: "heal_self",
    manaCost: 110,
    vfxScale: 1.4,
    extraRadius: 0,
    healPct: 0.48,
    description: "Recupera 48% do próprio HP máximo.",
  },
  roost: {
    kind: "heal_self",
    manaCost: 100,
    vfxScale: 1.4,
    extraRadius: 0,
    healPct: 0.45,
    description: "Pousa e recupera 45% do próprio HP máximo.",
  },
  synthesis: {
    kind: "heal_self",
    manaCost: 100,
    vfxScale: 1.4,
    extraRadius: 0,
    healPct: 0.42,
    description: "Recupera 42% do próprio HP máx. (60% sob Sol Forte).",
  },
  moonlight: {
    kind: "heal_self",
    manaCost: 100,
    vfxScale: 1.4,
    extraRadius: 0,
    healPct: 0.42,
    description: "Recupera 42% do próprio HP máx. (60% sob Sol Forte).",
  },
  morning_sun: {
    kind: "heal_self",
    manaCost: 100,
    vfxScale: 1.4,
    extraRadius: 0,
    healPct: 0.42,
    description: "Recupera 42% do próprio HP máx. (60% sob Sol Forte).",
  },
  rest: {
    kind: "heal_self",
    manaCost: 110,
    vfxScale: 1.4,
    extraRadius: 0,
    healPct: 0.75,
    cleanseStatus: true,
    selfSleepSec: 1.4,
    description: "Cura 75% HP máx. e limpa status, dormindo por 1.4s.",
  },

  // Self buffs
  swords_dance: {
    kind: "buff_self",
    manaCost: 90,
    vfxScale: 1.45,
    extraRadius: 0,
    selfStats: { atk: 2 },
    description: "Dança feroz: ganha ATK +2.",
  },
  nasty_plot: {
    kind: "buff_self",
    manaCost: 90,
    vfxScale: 1.45,
    extraRadius: 0,
    selfStats: { spa: 2 },
    description: "Plano sombrio: ganha SpA +2.",
  },
  dragon_dance: {
    kind: "buff_self",
    manaCost: 100,
    vfxScale: 1.5,
    extraRadius: 0,
    selfStats: { atk: 1, spe: 1 },
    description: "Dança mística: ganha ATK +1 e SPE +1.",
  },
  quiver_dance: {
    kind: "buff_self",
    manaCost: 110,
    vfxScale: 1.5,
    extraRadius: 0,
    selfStats: { spa: 1, spd: 1, spe: 1 },
    description: "Dança graciosa: ganha SpA +1, SpD +1 e SPE +1.",
  },
  shell_smash: {
    kind: "buff_self",
    manaCost: 110,
    vfxScale: 1.5,
    extraRadius: 0,
    selfStats: { atk: 2, spa: 2, spe: 2, def: -1, spd: -1 },
    description: "Quebra a casca: ATK/SpA/SPE +2, DEF/SpD -1.",
  },
  calm_mind: {
    kind: "buff_self",
    manaCost: 90,
    vfxScale: 1.4,
    extraRadius: 0,
    selfStats: { spa: 1, spd: 1 },
    description: "Foco absoluto: ganha SpA +1 e SpD +1.",
  },
  bulk_up: {
    kind: "buff_self",
    manaCost: 90,
    vfxScale: 1.4,
    extraRadius: 0,
    selfStats: { atk: 1, def: 1 },
    description: "Encorpa os músculos: ganha ATK +1 e DEF +1.",
  },
  coil: {
    kind: "buff_self",
    manaCost: 100,
    vfxScale: 1.4,
    extraRadius: 0,
    selfStats: { atk: 1, def: 1, acc: 1 },
    description: "Enrola-se para atacar: ATK +1, DEF +1 e ACC +1.",
  },
  cosmic_power: {
    kind: "buff_self",
    manaCost: 90,
    vfxScale: 1.4,
    extraRadius: 0,
    selfStats: { def: 1, spd: 1 },
    description: "Poder cósmico: ganha DEF +1 e SpD +1.",
  },
  curse: {
    kind: "buff_self",
    manaCost: 90,
    vfxScale: 1.35,
    extraRadius: 0,
    selfStats: { atk: 1, def: 1, spe: -1 },
    description: "Maldição tática: ganha ATK +1, DEF +1 e SPE -1.",
  },
  iron_defense: {
    kind: "buff_self",
    manaCost: 80,
    vfxScale: 1.35,
    extraRadius: 0,
    selfStats: { def: 2 },
    description: "Blindagem metálica: ganha DEF +2.",
  },
  acid_armor: {
    kind: "buff_self",
    manaCost: 80,
    vfxScale: 1.35,
    extraRadius: 0,
    selfStats: { def: 2 },
    description: "Corpo fluido: ganha DEF +2.",
  },
  barrier: {
    kind: "buff_self",
    manaCost: 80,
    vfxScale: 1.35,
    extraRadius: 0,
    selfStats: { def: 2 },
    description: "Barreira psíquica: ganha DEF +2.",
  },
  amnesia: {
    kind: "buff_self",
    manaCost: 80,
    vfxScale: 1.35,
    extraRadius: 0,
    selfStats: { spd: 2 },
    description: "Mente vazia: ganha SpD +2.",
  },
  agility: {
    kind: "buff_self",
    manaCost: 80,
    vfxScale: 1.35,
    extraRadius: 0,
    selfStats: { spe: 2 },
    description: "Velocidade extrema: ganha SPE +2.",
  },
  withdraw: {
    kind: "buff_self",
    manaCost: 70,
    vfxScale: 1.3,
    extraRadius: 0,
    selfStats: { def: 1 },
    description: "Recolhe no casco: ganha DEF +1.",
  },
  harden: {
    kind: "buff_self",
    manaCost: 70,
    vfxScale: 1.3,
    extraRadius: 0,
    selfStats: { def: 1 },
    description: "Endurece a carapaça: ganha DEF +1.",
  },
  growth: {
    kind: "buff_self",
    manaCost: 80,
    vfxScale: 1.35,
    extraRadius: 0,
    selfStats: { atk: 1, spa: 1 },
    description: "Cresce em combate: ganha ATK +1 e SpA +1.",
  },
  work_up: {
    kind: "buff_self",
    manaCost: 80,
    vfxScale: 1.35,
    extraRadius: 0,
    selfStats: { atk: 1, spa: 1 },
    description: "Aquecimento de luta: ganha ATK +1 e SpA +1.",
  },
  belly_drum: {
    kind: "buff_self",
    manaCost: 110,
    vfxScale: 1.5,
    extraRadius: 0,
    hpCostPct: 0.25,
    selfStats: { atk: 4 },
    description: "Sacrifica 25% HP atual e ganha ATK +4!",
  },
  transform: {
    kind: "buff_self",
    manaCost: 70,
    vfxScale: 1.4,
    extraRadius: 0,
    description:
      "Ao chegar em alcance melee (1 tile), transforma-se no inimigo, copiando espécie, stats (exceto HP), golpe básico e Ultimate!",
  },
  splash: {
    kind: "buff_self",
    manaCost: 60,
    vfxScale: 1.2,
    extraRadius: 0,
    description: "Pula sem parar na arena... Mas nada aconteceu! (Clássico meme)",
  },

  // Team buffs & Protect
  tailwind: {
    kind: "buff_team",
    manaCost: 90,
    vfxScale: 1.45,
    extraRadius: 0,
    targetMode: "nearby_allies",
    auraRadius: 4,
    teamStats: { spe: 1 },
    description: "Vento favorável: você e aliados em até 4 tiles ganham SPE +1.",
  },
  dark_void: {
    kind: "status_enemy",
    manaCost: 120,
    vfxScale: 1.6,
    extraRadius: 1,
    enemyStatus: "SLEEP",
    description: "Abismo sombrio: coloca os inimigos da área em Sono profundo (SLP)!",
  },
  shift_gear: {
    kind: "buff_self",
    manaCost: 100,
    vfxScale: 1.45,
    extraRadius: 0,
    selfStats: { atk: 1, spe: 2 },
    description: "Engrenagens aceleradas: ganha ATK +1 e SPE +2!",
  },
  tail_glow: {
    kind: "buff_self",
    manaCost: 110,
    vfxScale: 1.5,
    extraRadius: 0,
    selfStats: { spa: 3 },
    description: "Brilho hipnótico: ganha SpA +3!",
  },
  cotton_guard: {
    kind: "buff_self",
    manaCost: 90,
    vfxScale: 1.4,
    extraRadius: 0,
    selfStats: { def: 3 },
    description: "Manto de algodão: ganha DEF +3!",
  },
  heal_order: {
    kind: "heal_self",
    manaCost: 100,
    vfxScale: 1.4,
    extraRadius: 0,
    healPct: 0.5,
    description: "Convoca o enxame e recupera 50% do próprio HP máximo.",
  },
  helping_hand: {
    kind: "buff_team",
    manaCost: 80,
    vfxScale: 1.35,
    extraRadius: 0,
    targetMode: "strongest_ally",
    auraRadius: 3,
    excludeSelf: true,
    teamStats: { atk: 2, spa: 2 },
    description: "Incentiva o aliado mais forte em até 3 tiles (ATK +2, SpA +2; falha sem aliado).",
  },
  reflect: {
    kind: "buff_team",
    manaCost: 90,
    vfxScale: 1.4,
    extraRadius: 0,
    targetMode: "nearby_allies",
    auraRadius: 3,
    teamStats: { def: 1 },
    description: "Escudo físico coletivo: você e aliados em até 3 tiles ganham DEF +1.",
  },
  light_screen: {
    kind: "buff_team",
    manaCost: 90,
    vfxScale: 1.4,
    extraRadius: 0,
    targetMode: "nearby_allies",
    auraRadius: 3,
    teamStats: { spd: 1 },
    description: "Tela de luz coletiva: você e aliados em até 3 tiles ganham SpD +1.",
  },
  safeguard: {
    kind: "buff_team",
    manaCost: 80,
    vfxScale: 1.4,
    extraRadius: 0,
    targetMode: "nearby_allies",
    auraRadius: 3,
    cleanseStatus: true,
    teamStats: { spd: 1 },
    description: "Limpa status e concede SpD +1 em você e aliados em até 3 tiles.",
  },
  protect: {
    kind: "protect",
    manaCost: 80,
    vfxScale: 1.4,
    extraRadius: 0,
    protectSec: 2.2,
    description: "Ergue barreira invulnerável por 2.2s!",
  },
  counter: {
    kind: "counter",
    manaCost: 100,
    vfxScale: 1.4,
    extraRadius: 0,
    counterSec: 3.5,
    counterMult: 2.0,
    description: "Postura de contra-ataque por 3.5s: fica imóvel e devolve 2x o dano direto recebido ao atacante.",
  },
  aqua_ring: {
    kind: "heal_self",
    manaCost: 90,
    vfxScale: 1.35,
    extraRadius: 0,
    healPct: 0.2,
    regenSec: 12,
    regenPct: 0.045,
    description: "Anel de água: cura 20% na hora e regenera 4.5% do HP máx. a cada 1.5s por 12s.",
  },
  hone_claws: {
    kind: "buff_self",
    manaCost: 90,
    vfxScale: 1.35,
    extraRadius: 0,
    selfStats: { atk: 1, acc: 1 },
    description: "Afia as garras: ganha ATK +1 e ACC +1 (+6% Crítico).",
  },
  focus_energy: {
    kind: "buff_self",
    manaCost: 85,
    vfxScale: 1.35,
    extraRadius: 0,
    selfStats: { acc: 3 },
    description: "Concentração letal: ganha ACC +3 (+18% Crítico).",
  },
  yawn: {
    kind: "status_enemy",
    manaCost: 95,
    vfxScale: 1.35,
    extraRadius: 0,
    targetMode: "nearest",
    enemyStatus: "SLEEP",
    description: "Bocejo sonolento: coloca o alvo para dormir (SLEEP).",
  },
  rage_powder: {
    kind: "taunt_aura",
    manaCost: 90,
    vfxScale: 1.45,
    extraRadius: 0,
    auraRadius: 4,
    tauntSec: 3.5,
    selfStats: { def: 1 },
    description: "Pó provocador (4 tiles): ganha DEF +1 e força inimigos próximos a focarem em você por 3.5s.",
  },
  follow_me: {
    kind: "taunt_aura",
    manaCost: 90,
    vfxScale: 1.45,
    extraRadius: 0,
    auraRadius: 4,
    tauntSec: 3.5,
    selfStats: { def: 1, spd: 1 },
    description: "Chama atenção (4 tiles): ganha DEF +1, SpD +1 e força inimigos a focarem em você por 3.5s.",
  },
  taunt: {
    kind: "taunt_aura",
    manaCost: 85,
    vfxScale: 1.35,
    extraRadius: 0,
    auraRadius: 3,
    tauntSec: 3.5,
    enemyStats: { def: -1 },
    description: "Provoca inimigos em até 3 tiles: reduz DEF -1 e força foco em você por 3.5s.",
  },
  haze: {
    kind: "haze",
    manaCost: 85,
    vfxScale: 1.5,
    extraRadius: 0,
    description: "Névoa purificadora: reseta todos os buffs e debuffs de estágio de toda a arena.",
  },
  pain_split: {
    kind: "pain_split",
    manaCost: 100,
    vfxScale: 1.4,
    extraRadius: 0,
    targetMode: "highest_hp",
    description: "Iguala o HP atual com o inimigo de maior HP (máx. 20% do HP máx. em Boss).",
  },
  destiny_bond: {
    kind: "destiny_bond",
    manaCost: 100,
    vfxScale: 1.4,
    extraRadius: 0,
    destinyBondSec: 5.0,
    description: "Vínculo do destino por 5s: se cair, derruba o atacante junto (20% HP máx. em Boss).",
  },
  perish_song: {
    kind: "perish_song",
    manaCost: 110,
    vfxScale: 1.5,
    extraRadius: 0,
    auraRadius: 4,
    perishSec: 4.5,
    description: "Canto fatal (4 tiles): após 4.5s, inimigos marcados perdem 45% do HP máx. (20% em Boss).",
  },
  detect: {
    kind: "protect",
    manaCost: 80,
    vfxScale: 1.4,
    extraRadius: 0,
    protectSec: 2.2,
    description: "Prevê todos os golpes e fica invulnerável por 2.2s!",
  },

  // Enemy status & debuffs
  toxic: {
    kind: "status_enemy",
    manaCost: 80,
    vfxScale: 1.4,
    extraRadius: 1,
    targetMode: "highest_hp",
    enemyStatus: "BAD_POISON",
    description: "Aplica Envenenamento Grave (TOX) ao redor do inimigo de maior HP na range.",
  },
  will_o_wisp: {
    kind: "status_enemy",
    manaCost: 80,
    vfxScale: 1.4,
    extraRadius: 1,
    enemyStatus: "BURN",
    description: "Aplica Queimadura (BRN) nos inimigos próximos.",
  },
  thunder_wave: {
    kind: "status_enemy",
    manaCost: 80,
    vfxScale: 1.4,
    extraRadius: 1,
    enemyStatus: "PARALYSIS",
    description: "Dispara onda elétrica paralisante (PAR) nos inimigos.",
  },
  stun_spore: {
    kind: "status_enemy",
    manaCost: 80,
    vfxScale: 1.4,
    extraRadius: 1,
    enemyStatus: "PARALYSIS",
    description: "Esporos paralisantes (PAR) em área.",
  },
  glare: {
    kind: "status_enemy",
    manaCost: 80,
    vfxScale: 1.35,
    extraRadius: 0,
    enemyStatus: "PARALYSIS",
    description: "Olhar intimidante que paralisa (PAR) o alvo.",
  },
  hypnosis: {
    kind: "status_enemy",
    manaCost: 90,
    vfxScale: 1.35,
    extraRadius: 0,
    enemyStatus: "SLEEP",
    description: "Induz Sono profundo (SLP) por 2.2s no alvo.",
  },
  sleep_powder: {
    kind: "status_enemy",
    manaCost: 90,
    vfxScale: 1.4,
    extraRadius: 1,
    enemyStatus: "SLEEP",
    description: "Pó sonífero que coloca inimigos em Sono (SLP).",
  },
  spore: {
    kind: "status_enemy",
    manaCost: 110,
    vfxScale: 1.5,
    extraRadius: 1,
    enemyStatus: "SLEEP",
    description: "Esporos hipnóticos potentes: Sono (SLP) em área!",
  },
  confuse_ray: {
    kind: "status_enemy",
    manaCost: 80,
    vfxScale: 1.35,
    extraRadius: 1,
    enemyStatus: "CONFUSION",
    description: "Raio fantasma que confunde os inimigos próximos.",
  },
  leech_seed: {
    kind: "status_enemy",
    manaCost: 80,
    vfxScale: 1.4,
    extraRadius: 0,
    targetMode: "highest_hp",
    description:
      "Planta Sementes no inimigo de maior HP: drena 10% HP a cada 2s por 10s curando o usuário (imune em Grass).",
  },
  screech: {
    kind: "status_enemy",
    manaCost: 80,
    vfxScale: 1.4,
    extraRadius: 1,
    targetMode: "highest_hp",
    enemyStats: { def: -2 },
    description: "Grito agudo no maior HP: aplica DEF -2 em área.",
  },
  metal_sound: {
    kind: "status_enemy",
    manaCost: 80,
    vfxScale: 1.4,
    extraRadius: 1,
    targetMode: "highest_hp",
    enemyStats: { spd: -2 },
    description: "Som metálico no maior HP: aplica SpD -2 em área.",
  },
  fake_tears: {
    kind: "status_enemy",
    manaCost: 80,
    vfxScale: 1.35,
    extraRadius: 0,
    targetMode: "highest_hp",
    enemyStats: { spd: -2 },
    description: "Lágrimas falsas no maior HP: reduz SpD em -2.",
  },
  charm: {
    kind: "status_enemy",
    manaCost: 80,
    vfxScale: 1.35,
    extraRadius: 1,
    enemyStats: { atk: -2 },
    description: "Charme cativante: reduz ATK do alvo em -2.",
  },
  feather_dance: {
    kind: "status_enemy",
    manaCost: 80,
    vfxScale: 1.35,
    extraRadius: 1,
    enemyStats: { atk: -2 },
    description: "Plumas suaves: reduz ATK dos inimigos em -2.",
  },
  scary_face: {
    kind: "status_enemy",
    manaCost: 70,
    vfxScale: 1.3,
    extraRadius: 0,
    enemyStats: { spe: -2 },
    description: "Careta assustadora: reduz SPE do alvo em -2.",
  },
  cotton_spore: {
    kind: "status_enemy",
    manaCost: 80,
    vfxScale: 1.4,
    extraRadius: 1,
    enemyStats: { spe: -2 },
    description: "Nuvem de algodão: reduz SPE dos inimigos em -2.",
  },
};

/**
 * Curated species -> innate Ultimate mapping keeping linear evolution lines coherent
 * and anchored in level-up / iconic moves.
 */
const CURATED_SPECIES_ULTIMATES: Record<
  number,
  { slug: string; manaCost?: number; targetMode?: UltimateTargetMode; leechSeedPct?: number }
> = {
  // === Starters (Gen 1–5) — all 15 evolutionary lines coherent with Atk/SpA ===
  1: { slug: "leech_seed", leechSeedPct: 0.06 },
  2: { slug: "leech_seed", leechSeedPct: 0.08 },
  3: { slug: "leech_seed", leechSeedPct: 0.1 },
  4: { slug: "flame_burst", manaCost: 80 },
  5: { slug: "flamethrower", manaCost: 100 },
  6: { slug: "blast_burn", manaCost: 120 },
  7: { slug: "water_pulse", manaCost: 80 },
  8: { slug: "surf", manaCost: 100 },
  9: { slug: "hydro_cannon", manaCost: 120 },

  152: { slug: "razor_leaf", manaCost: 80 },
  153: { slug: "energy_ball", manaCost: 100 },
  154: { slug: "frenzy_plant", manaCost: 120 },
  155: { slug: "flame_burst", manaCost: 80 },
  156: { slug: "flamethrower", manaCost: 100 },
  157: { slug: "eruption", manaCost: 130 },
  158: { slug: "waterfall", manaCost: 80 },
  159: { slug: "aqua_tail", manaCost: 100 },
  160: { slug: "aqua_tail", manaCost: 110 },

  252: { slug: "giga_drain", manaCost: 80 },
  253: { slug: "energy_ball", manaCost: 100 },
  254: { slug: "leaf_storm", manaCost: 120 },
  255: { slug: "flame_burst", manaCost: 80 },
  256: { slug: "sky_uppercut", manaCost: 100 },
  257: { slug: "flare_blitz", manaCost: 120 },
  258: { slug: "waterfall", manaCost: 80 },
  259: { slug: "aqua_tail", manaCost: 100 },
  260: { slug: "earthquake", manaCost: 110 },

  387: { slug: "razor_leaf", manaCost: 80 },
  388: { slug: "seed_bomb", manaCost: 100 },
  389: { slug: "wood_hammer", manaCost: 120 },
  390: { slug: "flame_burst", manaCost: 80 },
  391: { slug: "flare_blitz", manaCost: 100 },
  392: { slug: "close_combat", manaCost: 120 },
  393: { slug: "water_pulse", manaCost: 80 },
  394: { slug: "surf", manaCost: 100 },
  395: { slug: "hydro_cannon", manaCost: 120 },

  495: { slug: "leaf_blade", manaCost: 80 },
  496: { slug: "leaf_blade", manaCost: 100 },
  497: { slug: "leaf_storm", manaCost: 120 },
  498: { slug: "flame_charge", manaCost: 80 },
  499: { slug: "flare_blitz", manaCost: 100 },
  500: { slug: "heat_crash", manaCost: 110 },
  501: { slug: "water_pulse", manaCost: 80 },
  502: { slug: "surf", manaCost: 100 },
  503: { slug: "hydro_pump", manaCost: 110 },

  // === Gen 1 (Kanto + cross-gen pre-evos/evos) ===
  11: { slug: "harden" },
  12: { slug: "sleep_powder" },
  14: { slug: "harden" },
  15: { slug: "twineedle", manaCost: 90 },
  18: { slug: "tailwind" },
  19: { slug: "hyper_fang", manaCost: 80 },
  20: { slug: "super_fang", manaCost: 100 },
  22: { slug: "sky_attack", manaCost: 100 },
  25: { slug: "volt_tackle", manaCost: 100 },
  26: { slug: "thunder", manaCost: 110 },
  27: { slug: "bulldoze", manaCost: 80 },
  28: { slug: "earthquake", manaCost: 110 },
  31: { slug: "earthquake", manaCost: 110 },
  34: { slug: "poison_jab", manaCost: 110 },
  35: { slug: "wish" },
  36: { slug: "wish" },
  37: { slug: "flamethrower", manaCost: 80 }, // Vulpix line can spawn with Drought -> no Weather Ult
  38: { slug: "heat_wave", manaCost: 110 },
  39: { slug: "hyper_voice", manaCost: 100 },
  40: { slug: "hyper_voice", manaCost: 110 },
  43: { slug: "acid", manaCost: 80 },
  44: { slug: "sludge_bomb", manaCost: 100 },
  45: { slug: "sludge_wave", manaCost: 110 },
  50: { slug: "bulldoze", manaCost: 80 },
  51: { slug: "magnitude", manaCost: 110 },
  55: { slug: "hydro_pump", manaCost: 110 },
  57: { slug: "reversal", manaCost: 110 },
  59: { slug: "flare_blitz", manaCost: 120 },
  62: { slug: "belly_drum" },
  63: { slug: "confusion", manaCost: 80 },
  64: { slug: "psybeam", manaCost: 100 },
  65: { slug: "psychic", manaCost: 110 },
  68: { slug: "bulk_up" },
  73: { slug: "toxic" },
  74: { slug: "rock_blast", manaCost: 80 },
  75: { slug: "stone_edge", manaCost: 100 },
  76: { slug: "earthquake", manaCost: 110 },
  80: { slug: "calm_mind" },
  82: { slug: "discharge", manaCost: 100 },
  84: { slug: "drill_peck", manaCost: 80 },
  85: { slug: "drill_peck", manaCost: 100 },
  87: { slug: "sheer_cold", manaCost: 140 },
  89: { slug: "acid_armor" },
  91: { slug: "shell_smash" },
  92: { slug: "hypnosis" },
  93: { slug: "hypnosis" },
  94: { slug: "hypnosis" },
  96: { slug: "hypnosis" },
  97: { slug: "hypnosis" },
  101: { slug: "discharge", manaCost: 100 },
  103: { slug: "solar_beam", manaCost: 120 },
  106: { slug: "close_combat", manaCost: 120 },
  107: { slug: "sky_uppercut", manaCost: 100 },
  108: { slug: "hyper_beam", manaCost: 90 },
  109: { slug: "will_o_wisp" },
  110: { slug: "will_o_wisp" },
  112: { slug: "earthquake", manaCost: 110 },
  113: { slug: "soft_boiled" },
  115: { slug: "body_slam", manaCost: 100 },
  119: { slug: "horn_drill", manaCost: 140 },
  121: { slug: "recover" },
  123: { slug: "swords_dance" },
  127: { slug: "guillotine", manaCost: 140 },
  128: { slug: "body_slam", manaCost: 110 },
  129: { slug: "splash" },
  130: { slug: "dragon_dance" },
  131: { slug: "perish_song", manaCost: 110 },
  132: { slug: "transform" },
  134: { slug: "wish" },
  135: { slug: "discharge", manaCost: 100 },
  136: { slug: "flare_blitz", manaCost: 110 },
  137: { slug: "tri_attack", manaCost: 80 },
  139: { slug: "shell_smash" },
  141: { slug: "swords_dance" },
  142: { slug: "stone_edge", manaCost: 110 },
  143: { slug: "rest" },
  144: { slug: "blizzard", manaCost: 120 },
  145: { slug: "thunder", manaCost: 120 },
  146: { slug: "heat_wave", manaCost: 120 },
  147: { slug: "dragon_tail", manaCost: 80 },
  148: { slug: "dragon_rush", manaCost: 100 },
  149: { slug: "outrage", manaCost: 120 },
  150: { slug: "psystrike", manaCost: 130 },
  151: { slug: "psychic", manaCost: 120 },

  // === Gen 2 (Johto) ===
  162: { slug: "body_slam", manaCost: 100 },
  166: { slug: "tailwind" },
  169: { slug: "cross_poison", manaCost: 100 },
  172: { slug: "thunder_shock", manaCost: 80 },
  173: { slug: "wish" },
  174: { slug: "hyper_voice", manaCost: 80 },
  175: { slug: "fairy_wind", manaCost: 80 },
  176: { slug: "dazzling_gleam", manaCost: 100 },
  177: { slug: "psyshock", manaCost: 80 },
  178: { slug: "future_sight", manaCost: 110 },
  180: { slug: "thunderbolt", manaCost: 100 },
  181: { slug: "discharge", manaCost: 110 },
  182: { slug: "sunny_day" },
  183: { slug: "aqua_tail", manaCost: 90 },
  184: { slug: "play_rough", manaCost: 110 },
  186: { slug: "surf", manaCost: 100 }, // Politoed can have Drizzle
  190: { slug: "double_hit", manaCost: 80 },
  196: { slug: "morning_sun" },
  197: { slug: "moonlight" },
  200: { slug: "shadow_ball", manaCost: 80 },
  212: { slug: "swords_dance" },
  213: { slug: "toxic" },
  214: { slug: "megahorn", manaCost: 120 },
  216: { slug: "slash", manaCost: 80 },
  217: { slug: "bulk_up" },
  223: { slug: "octazooka", manaCost: 80 },
  224: { slug: "hydro_pump", manaCost: 110 },
  225: { slug: "bounce", manaCost: 100 },
  227: { slug: "iron_defense" },
  229: { slug: "nasty_plot" },
  230: { slug: "dragon_dance" },
  231: { slug: "bulldoze", manaCost: 80 },
  232: { slug: "earthquake", manaCost: 110 },
  233: { slug: "recover" },
  235: { slug: "spore" },
  241: { slug: "milk_drink" },
  242: { slug: "soft_boiled" },
  243: { slug: "thunder", manaCost: 120 },
  244: { slug: "sacred_fire", manaCost: 120 },
  245: { slug: "calm_mind" },
  246: { slug: "rock_slide", manaCost: 80 }, // Larvitar line can have Sand Stream
  247: { slug: "crunch", manaCost: 100 },
  248: { slug: "stone_edge", manaCost: 120 },
  249: { slug: "aeroblast", manaCost: 130 },
  250: { slug: "sacred_fire", manaCost: 130 },
  251: { slug: "heal_bell" },

  // === Gen 3 (Hoenn) ===
  266: { slug: "harden" },
  268: { slug: "harden" },
  270: { slug: "rain_dance" },
  271: { slug: "rain_dance" },
  272: { slug: "rain_dance" },
  273: { slug: "seed_bomb", manaCost: 80 },
  274: { slug: "leaf_blade", manaCost: 100 },
  275: { slug: "leaf_blade", manaCost: 110 },
  279: { slug: "hurricane", manaCost: 110 }, // Pelipper can have Drizzle
  280: { slug: "psybeam", manaCost: 80 },
  281: { slug: "psychic", manaCost: 100 },
  282: { slug: "calm_mind" },
  286: { slug: "spore" },
  287: { slug: "slash", manaCost: 80 },
  288: { slug: "slash", manaCost: 100 },
  289: { slug: "giga_impact", manaCost: 120 },
  292: { slug: "protect" },
  293: { slug: "hyper_voice", manaCost: 80 },
  294: { slug: "hyper_voice", manaCost: 95 },
  295: { slug: "boomburst", manaCost: 110 },
  298: { slug: "body_slam", manaCost: 80 },
  306: { slug: "iron_defense" },
  307: { slug: "high_jump_kick", manaCost: 90 },
  308: { slug: "high_jump_kick", manaCost: 110 },
  311: { slug: "helping_hand" },
  313: { slug: "tail_glow" },
  315: { slug: "petal_dance", manaCost: 100 },
  320: { slug: "water_pulse", manaCost: 80 },
  321: { slug: "water_spout", manaCost: 120 },
  324: { slug: "shell_smash" }, // Torkoal can have Drought
  330: { slug: "dragon_rush", manaCost: 110 },
  333: { slug: "cotton_guard" },
  340: { slug: "fissure", manaCost: 140 },
  349: { slug: "splash" },
  350: { slug: "recover" },
  353: { slug: "will_o_wisp" },
  354: { slug: "shadow_claw", manaCost: 100 },
  373: { slug: "outrage", manaCost: 120 },
  376: { slug: "meteor_mash", manaCost: 120 },
  377: { slug: "stone_edge", manaCost: 110 },
  378: { slug: "blizzard", manaCost: 110 },
  379: { slug: "iron_defense" },
  380: { slug: "mist_ball", manaCost: 120 },
  381: { slug: "luster_purge", manaCost: 120 },
  382: { slug: "water_spout", manaCost: 130 }, // Kyogre Drizzle -> Water Spout
  383: { slug: "earthquake", manaCost: 130 }, // Groudon Drought -> Earthquake
  384: { slug: "draco_meteor", manaCost: 130 },
  385: { slug: "doom_desire", manaCost: 130 },
  386: { slug: "psycho_boost", manaCost: 130 },

  // === Gen 4 (Sinnoh) ===
  398: { slug: "brave_bird", manaCost: 120 },
  399: { slug: "hyper_fang", manaCost: 80 },
  400: { slug: "super_fang", manaCost: 100 },
  402: { slug: "infestation", manaCost: 100 },
  406: { slug: "giga_drain", manaCost: 80 },
  407: { slug: "leaf_storm", manaCost: 110 },
  414: { slug: "quiver_dance" },
  415: { slug: "tailwind" },
  416: { slug: "heal_order", manaCost: 100 },
  424: { slug: "double_hit", manaCost: 100 },
  425: { slug: "shadow_ball", manaCost: 80 },
  426: { slug: "shadow_ball", manaCost: 100 },
  427: { slug: "dizzy_punch", manaCost: 80 },
  428: { slug: "dizzy_punch", manaCost: 100 },
  429: { slug: "shadow_ball", manaCost: 100 },
  436: { slug: "reflect" },
  437: { slug: "reflect" },
  445: { slug: "outrage", manaCost: 120 },
  446: { slug: "rest" },
  448: { slug: "aura_sphere", manaCost: 110 },
  449: { slug: "bulldoze", manaCost: 80 }, // Hippopotas line has Sand Stream
  450: { slug: "earthquake", manaCost: 110 },
  451: { slug: "cross_poison", manaCost: 80 },
  452: { slug: "cross_poison", manaCost: 100 },
  453: { slug: "poison_jab", manaCost: 80 },
  454: { slug: "gunk_shot", manaCost: 110 },
  459: { slug: "ice_punch", manaCost: 80 }, // Snover line has Snow Warning
  460: { slug: "blizzard", manaCost: 110 },
  462: { slug: "thunder", manaCost: 110 },
  463: { slug: "body_slam", manaCost: 110 },
  465: { slug: "energy_ball", manaCost: 110 },
  466: { slug: "wild_charge", manaCost: 110 },
  467: { slug: "overheat", manaCost: 120 },
  468: { slug: "air_slash", manaCost: 110 },
  474: { slug: "tri_attack", manaCost: 110 },
  475: { slug: "swords_dance" },
  480: { slug: "reflect" },
  481: { slug: "psychic", manaCost: 110 },
  482: { slug: "nasty_plot" },
  483: { slug: "roar_of_time", manaCost: 130 },
  484: { slug: "spacial_rend", manaCost: 130 },
  485: { slug: "magma_storm", manaCost: 120 },
  486: { slug: "crush_grip", manaCost: 130 },
  487: { slug: "shadow_force", manaCost: 130 },
  488: { slug: "moonlight" },
  489: { slug: "rain_dance" },
  490: { slug: "tail_glow" },
  491: { slug: "dark_void" },
  492: { slug: "seed_flare", manaCost: 130 },
  493: { slug: "judgment", manaCost: 130 },

  // === Gen 5 (Unova) ===
  494: { slug: "v_create", manaCost: 130 },
  505: { slug: "super_fang", manaCost: 100 },
  506: { slug: "retaliate", manaCost: 80 },
  507: { slug: "retaliate", manaCost: 100 },
  508: { slug: "retaliate", manaCost: 110 },
  519: { slug: "tailwind" },
  520: { slug: "tailwind" },
  521: { slug: "tailwind" },
  524: { slug: "rock_slide", manaCost: 80 }, // Gigalith can have Sand Stream
  525: { slug: "stone_edge", manaCost: 100 },
  526: { slug: "stone_edge", manaCost: 110 },
  527: { slug: "air_slash", manaCost: 80 },
  528: { slug: "psychic", manaCost: 100 },
  530: { slug: "swords_dance" },
  534: { slug: "bulk_up" },
  559: { slug: "bulk_up" },
  560: { slug: "bulk_up" },
  562: { slug: "will_o_wisp" },
  563: { slug: "will_o_wisp" },
  568: { slug: "gunk_shot", manaCost: 90 },
  569: { slug: "gunk_shot", manaCost: 110 },
  570: { slug: "night_daze", manaCost: 80 },
  571: { slug: "night_daze", manaCost: 110 },
  574: { slug: "psyshock", manaCost: 80 },
  575: { slug: "psyshock", manaCost: 100 },
  576: { slug: "psychic", manaCost: 110 },
  577: { slug: "psyshock", manaCost: 80 },
  578: { slug: "psychic", manaCost: 100 },
  579: { slug: "psychic", manaCost: 110 },
  582: { slug: "ice_beam", manaCost: 80 }, // Vanilluxe can have Snow Warning
  583: { slug: "ice_beam", manaCost: 100 },
  584: { slug: "blizzard", manaCost: 110 },
  585: { slug: "horn_leech", manaCost: 80 },
  586: { slug: "horn_leech", manaCost: 110 },
  587: { slug: "discharge", manaCost: 100 },
  594: { slug: "wish" },
  599: { slug: "shift_gear" },
  600: { slug: "shift_gear" },
  601: { slug: "shift_gear" },
  604: { slug: "wild_charge", manaCost: 110 },
  609: { slug: "overheat", manaCost: 120 },
  612: { slug: "dragon_dance" },
  622: { slug: "bulldoze", manaCost: 80 },
  623: { slug: "earthquake", manaCost: 110 },
  627: { slug: "brave_bird", manaCost: 100 },
  628: { slug: "brave_bird", manaCost: 110 },
  631: { slug: "fire_blast", manaCost: 110 },
  635: { slug: "draco_meteor", manaCost: 120 },
  636: { slug: "flare_blitz", manaCost: 100 },
  637: { slug: "quiver_dance" },
  638: { slug: "sacred_sword", manaCost: 110 },
  639: { slug: "close_combat", manaCost: 120 },
  640: { slug: "sacred_sword", manaCost: 110 },
  641: { slug: "hurricane", manaCost: 120 },
  642: { slug: "thunder", manaCost: 120 },
  643: { slug: "blue_flare", manaCost: 130 },
  644: { slug: "bolt_strike", manaCost: 130 },
  645: { slug: "earthquake", manaCost: 120 },
  646: { slug: "glaciate", manaCost: 130 },
  647: { slug: "secret_sword", manaCost: 120 },
  648: { slug: "hyper_voice", manaCost: 120 },
  649: { slug: "techno_blast", manaCost: 130 },

  // === Status & Counter Ultimates (curated for previously-unassigned templates) ===
  23: { slug: "coil" },
  24: { slug: "coil" },
  48: { slug: "stun_spore" },
  49: { slug: "stun_spore" },
  52: { slug: "screech" },
  53: { slug: "screech" },
  77: { slug: "agility" },
  78: { slug: "agility" },
  95: { slug: "sandstorm" },
  122: { slug: "light_screen" },
  124: { slug: "fake_tears" },
  170: { slug: "thunder_wave" },
  171: { slug: "thunder_wave" },
  191: { slug: "growth" },
  192: { slug: "growth" },
  194: { slug: "amnesia" },
  195: { slug: "amnesia" },
  202: { slug: "counter" },
  208: { slug: "sandstorm" },
  226: { slug: "confuse_ray" },
  238: { slug: "fake_tears" },
  261: { slug: "scary_face" },
  262: { slug: "scary_face" },
  300: { slug: "charm" },
  301: { slug: "charm" },
  302: { slug: "detect" },
  336: { slug: "glare" },
  337: { slug: "cosmic_power" },
  338: { slug: "cosmic_power" },
  355: { slug: "curse" },
  356: { slug: "curse" },
  357: { slug: "synthesis" },
  358: { slug: "heal_pulse" },
  359: { slug: "detect" },
  360: { slug: "counter" },
  370: { slug: "safeguard" },
  410: { slug: "metal_sound" },
  411: { slug: "metal_sound" },
  433: { slug: "heal_pulse" },
  439: { slug: "light_screen" },
  441: { slug: "feather_dance" },
  442: { slug: "curse" },
  471: { slug: "barrier" },
  477: { slug: "curse" },
  546: { slug: "cotton_spore" },
  547: { slug: "cotton_spore" },
  548: { slug: "aromatherapy" },
  549: { slug: "aromatherapy" },
  554: { slug: "work_up" },
  555: { slug: "work_up" },
  557: { slug: "withdraw" },
  558: { slug: "withdraw" },
  629: { slug: "roost" },
  630: { slug: "roost" },

  66: { slug: "bulk_up" },
  67: { slug: "bulk_up" },
  104: { slug: "focus_energy" },
  105: { slug: "focus_energy" },
  161: { slug: "follow_me" },
  198: { slug: "haze" },
  215: { slug: "hone_claws" },
  222: { slug: "aqua_ring" },
  316: { slug: "yawn" },
  317: { slug: "yawn" },
  318: { slug: "taunt" },
  319: { slug: "taunt" },
  363: { slug: "hail" },
  364: { slug: "hail" },
  365: { slug: "hail" },
  430: { slug: "haze" },
  461: { slug: "hone_claws" },
  478: { slug: "destiny_bond" },
  590: { slug: "rage_powder" },
  591: { slug: "rage_powder" },
  607: { slug: "pain_split" },
  608: { slug: "pain_split" },
};

const ultimateCache = new Map<number, UltimateSpec>();

interface FamilyInfo {
  isBranched: boolean;
  finalDexId: number;
  stageIndex: number;
  totalStages: number;
}

const familyInfoCache = new Map<number, FamilyInfo>();
const ancestorDexMap = new Map<number, number[]>();

const WEATHER_SETTING_ABILITIES = new Set([
  "Drought",
  "Drizzle",
  "Sand Stream",
  "Snow Warning",
]);

function hasWeatherAbility(dexId: number, db: GameDatabase): boolean {
  const abilities = db.getPokemon(dexId)?.abilities ?? [];
  return abilities.some((ab) => WEATHER_SETTING_ABILITIES.has(ab));
}

function hasInDexPromotion(dexId: number, db: GameDatabase): boolean {
  return (db.getPokemon(dexId)?.promotions ?? []).some((p) => db.pokemonBySlug.has(p.result));
}

function ensureFamilyCache(db: GameDatabase): void {
  if (familyInfoCache.size > 0) return;

  const entries = Array.from(db.pokemonByDex.values());
  const children = new Map<number, number[]>();
  const parents = new Map<number, number[]>();
  const undirected = new Map<number, Set<number>>();

  for (const mon of entries) {
    children.set(mon.dex_id, []);
    parents.set(mon.dex_id, []);
    undirected.set(mon.dex_id, new Set());
    ancestorDexMap.set(mon.dex_id, []);
  }

  for (const mon of entries) {
    for (const promo of mon.promotions ?? []) {
      const target = db.pokemonBySlug.get(promo.result);
      if (!target || target.dex_id === mon.dex_id) continue;
      if (!children.get(mon.dex_id)!.includes(target.dex_id)) {
        children.get(mon.dex_id)!.push(target.dex_id);
      }
      if (!parents.get(target.dex_id)!.includes(mon.dex_id)) {
        parents.get(target.dex_id)!.push(mon.dex_id);
      }
      undirected.get(mon.dex_id)!.add(target.dex_id);
      undirected.get(target.dex_id)!.add(mon.dex_id);
    }
  }

  const visited = new Set<number>();
  for (const mon of entries) {
    const ancs: number[] = [];
    const queue = [...(parents.get(mon.dex_id) ?? [])];
    const seenAnc = new Set<number>();
    while (queue.length > 0) {
      const pid = queue.shift()!;
      if (seenAnc.has(pid)) continue;
      seenAnc.add(pid);
      ancs.push(pid);
      for (const gp of parents.get(pid) ?? []) {
        if (!seenAnc.has(gp)) queue.push(gp);
      }
    }
    ancestorDexMap.set(mon.dex_id, ancs);
  }
  for (const mon of entries) {
    if (visited.has(mon.dex_id)) continue;
    const comp: number[] = [];
    const queue: number[] = [mon.dex_id];
    visited.add(mon.dex_id);
    while (queue.length > 0) {
      const cur = queue.shift()!;
      comp.push(cur);
      for (const nb of undirected.get(cur) ?? []) {
        if (!visited.has(nb)) {
          visited.add(nb);
          queue.push(nb);
        }
      }
    }

    const isBranched = comp.some(
      (id) => (children.get(id)?.length ?? 0) > 1 || (parents.get(id)?.length ?? 0) > 1
    );

    if (isBranched) {
      for (const id of comp) {
        familyInfoCache.set(id, {
          isBranched: true,
          finalDexId: id,
          stageIndex: 0,
          totalStages: comp.length,
        });
      }
      continue;
    }

    const roots = comp.filter((id) => (parents.get(id)?.length ?? 0) === 0);
    const rootId = roots[0] ?? Math.min(...comp);
    const chain: number[] = [];
    let cur: number | undefined = rootId;
    const guard = new Set<number>();
    while (cur !== undefined && !guard.has(cur)) {
      guard.add(cur);
      chain.push(cur);
      cur = children.get(cur)?.[0];
    }

    const finalDexId = chain[chain.length - 1] ?? rootId;
    for (let i = 0; i < chain.length; i++) {
      familyInfoCache.set(chain[i], {
        isBranched: false,
        finalDexId,
        stageIndex: i,
        totalStages: chain.length,
      });
    }
  }
}

const SUICIDE_MOVE_SLUGS = new Set(["explosion", "self_destruct", "final_gambit"]);
const AVOID_AUTO_DAMAGE_SLUGS = new Set([
  "dream_eater",
  "scratch",
  "tackle",
  "frustration",
  "return",
  "last_resort",
  "chip_away",
]);
const WEAK_OFFENSIVE_STATUS_SLUGS = new Set([
  "scary_face",
  "amnesia",
  "metal_sound",
  "charm",
  "work_up",
  "safeguard",
  "helping_hand",
  "screech",
  "cotton_spore",
  "fake_tears",
  "feather_dance",
  "withdraw",
  "harden",
]);

function pickBestDamagingSlug(
  dexId: number,
  db: GameDatabase,
  maxPowCap: number,
  preferLowerPowerWhenNoCapMatch: boolean
): string | null {
  const mon = db.getPokemon(dexId);
  if (!mon) return null;

  const stats = mon.base_stats;
  const preferPrefAtk: "Physical" | "Special" | undefined =
    stats.atk > stats.spa ? "Physical" : stats.spa > stats.atk ? "Special" : undefined;
  const ancestorLevelSlugs = (ancestorDexMap.get(dexId) ?? []).flatMap((ancId) =>
    (db.getPokemon(ancId)?.learnset.level_up ?? []).map((e) => e.move_slug)
  );
  const levelSlugs = Array.from(
    new Set([...mon.learnset.level_up.map((e) => e.move_slug), ...ancestorLevelSlugs])
  );
  const secretSlugs = Array.from(new Set(mon.learnset.secret_skills));
  const teachSlugs = Array.from(new Set(mon.learnset.teach_skills ?? []));

  const searchPool = (
    slugs: string[],
    requireStab: boolean,
    requiredCategory?: "Physical" | "Special",
    allowAvoid = false
  ): string | null => {
    const withinCap: Array<{ slug: string; score: number }> = [];
    const overflow: Array<{ slug: string; power: number; score: number }> = [];

    for (const slug of slugs) {
      const mv = db.movesBySlug.get(slug);
      if (!mv || mv.category === "Status" || mv.base_power <= 0) continue;
      if (SUICIDE_MOVE_SLUGS.has(mv.slug)) continue;
      if (!allowAvoid && AVOID_AUTO_DAMAGE_SLUGS.has(mv.slug)) continue;
      if (requiredCategory && mv.category !== requiredCategory) continue;
      const isStab = mon.types.includes(mv.type);
      if (requireStab && !isStab) continue;

      let score = mv.base_power;
      if (isStab) score += 35;
      if (preferPrefAtk && mv.category === preferPrefAtk) score += 20;
      if (mv.range === "ROOM" || mv.range === "AROUND" || mv.range === "FLOOR") score += 10;

      if (mv.base_power <= maxPowCap) {
        withinCap.push({ slug, score });
      } else {
        overflow.push({ slug, power: mv.base_power, score });
      }
    }

    if (withinCap.length > 0) {
      withinCap.sort((a, b) => b.score - a.score);
      return withinCap[0].slug;
    }
    if (overflow.length > 0) {
      overflow.sort((a, b) =>
        preferLowerPowerWhenNoCapMatch ? a.power - b.power : b.score - a.score
      );
      return overflow[0].slug;
    }
    return null;
  };

  if (preferPrefAtk) {
    return (
      searchPool(levelSlugs, true, preferPrefAtk, false) ??
      searchPool(secretSlugs, true, preferPrefAtk, false) ??
      searchPool(teachSlugs, true, preferPrefAtk, false) ??
      searchPool(levelSlugs, true, preferPrefAtk, true) ??
      searchPool(secretSlugs, true, preferPrefAtk, true) ??
      searchPool(levelSlugs, true, undefined, false) ??
      searchPool(secretSlugs, true, undefined, false) ??
      searchPool(levelSlugs, true, undefined, true) ??
      searchPool(secretSlugs, true, undefined, true) ??
      searchPool(levelSlugs, false, preferPrefAtk, false) ??
      searchPool(secretSlugs, false, preferPrefAtk, false) ??
      searchPool(levelSlugs, false, undefined, true) ??
      searchPool(secretSlugs, false, undefined, true)
    );
  }

  return (
    searchPool(levelSlugs, true, undefined, false) ??
    searchPool(secretSlugs, true, undefined, false) ??
    searchPool(teachSlugs, true, undefined, false) ??
    searchPool(levelSlugs, true, undefined, true) ??
    searchPool(secretSlugs, true, undefined, true) ??
    searchPool(levelSlugs, false, undefined, false) ??
    searchPool(secretSlugs, false, undefined, false) ??
    searchPool(levelSlugs, false, undefined, true) ??
    searchPool(secretSlugs, false, undefined, true)
  );
}

function pickStatusSlugByKind(
  dexId: number,
  db: GameDatabase,
  targetKind?: Exclude<UltimateKind, "damage">,
  preferSlug?: string
): string | null {
  const mon = db.getPokemon(dexId);
  if (!mon) return null;

  const fam = familyInfoCache.get(dexId);
  const blockWeather =
    hasWeatherAbility(dexId, db) || (fam ? hasWeatherAbility(fam.finalDexId, db) : false);
  const blockWeakOffensive =
    !preferSlug &&
    !targetKind &&
    Math.max(mon.base_stats.atk, mon.base_stats.spa) >= 85;
  const blockShellSmash = Math.max(mon.base_stats.atk, mon.base_stats.spa) < 40;

  const levelSlugsRev = [...mon.learnset.level_up].reverse().map((e) => e.move_slug);
  const secretSlugs = mon.learnset.secret_skills;

  const findIn = (pool: string[]): string | null => {
    if (preferSlug && pool.includes(preferSlug) && STATUS_ULTIMATE_TEMPLATES[preferSlug]) {
      const ptpl = STATUS_ULTIMATE_TEMPLATES[preferSlug];
      if (!(blockWeather && ptpl.kind === "weather")) {
        return preferSlug;
      }
    }
    for (const slug of pool) {
      const tpl = STATUS_ULTIMATE_TEMPLATES[slug];
      if (!tpl) continue;
      if (blockWeather && tpl.kind === "weather") continue;
      if (blockWeakOffensive && WEAK_OFFENSIVE_STATUS_SLUGS.has(slug)) continue;
      if (blockShellSmash && slug === "shell_smash") continue;
      if (targetKind && tpl.kind !== targetKind) continue;
      return slug;
    }
    return null;
  };

  return findIn(levelSlugsRev) ?? findIn(secretSlugs);
}

function buildDamagingUltimateSpec(
  slug: string,
  manaCostOverride: number | undefined,
  db: GameDatabase,
  targetModeOverride?: UltimateTargetMode,
  isFinalStage = true,
  maxAutoMana?: number
): UltimateSpec {
  const mv = db.getMove(slug);
  if (OHKO_MOVE_SLUGS.has(mv.slug)) {
    return {
      moveSlug: mv.slug,
      moveName: mv.name,
      moveType: mv.type,
      kind: "damage",
      targetMode: targetModeOverride ?? "nearest",
      manaCost: manaCostOverride ?? 140,
      damageMult: 1,
      extraRadius: 0,
      vfxScale: 2.0,
      description: `Golpe OHKO (${mv.type}): 30% de acerto (custo alto) para nocaute instantâneo; bloqueado por Sturdy e causa 20% do HP máx contra Bosses.`,
    };
  }
  const rawPow = Math.max(40, mv.base_power || 60);
  const isAreaMove = mv.range === "ROOM" || mv.range === "AROUND" || mv.range === "FLOOR";
  const isMultiMove =
    isAreaMove ||
    mv.range === "TRHEE_IN_FRONT" ||
    (mv.pmdo_hitbox.explosion_range ?? 0) > 0 ||
    mv.pmdo_hitbox.stop_at_hit === false;
  const autoManaRaw = isFinalStage
    ? rawPow >= 95
      ? 120
      : rawPow >= 55 || (isAreaMove && rawPow >= 50)
        ? 100
        : 80
    : rawPow >= 90
      ? 100
      : 80;
  const autoMana = maxAutoMana !== undefined ? Math.min(autoManaRaw, maxAutoMana) : autoManaRaw;
  const manaCost = manaCostOverride ?? autoMana;

  let damageMult = isMultiMove ? 1.25 : 1.6;
  let extraRadius = isMultiMove ? 1 : 0;
  let vfxScale = 1.35;
  if (manaCost > 120) {
    damageMult = isMultiMove ? 1.7 : 2.5;
    extraRadius = isMultiMove ? 2 : 0;
    vfxScale = 2.0;
  } else if (manaCost >= 110) {
    damageMult = isMultiMove ? 1.55 : 2.25;
    extraRadius = isMultiMove ? 2 : 0;
    vfxScale = 1.85;
  } else if (manaCost >= 95) {
    damageMult = isMultiMove ? 1.4 : 1.95;
    extraRadius = isMultiMove ? 1 : 0;
    vfxScale = 1.6;
  }

  let targetMode: UltimateTargetMode = targetModeOverride ?? "nearest";
  if (!targetModeOverride) {
    if (mv.pmdo_hitbox.action_type === "DashAction" && mv.category === "Physical") {
      targetMode = "farthest";
    }
  }

  const pctBonus = Math.round((damageMult - 1) * 100);
  const areaLabel = extraRadius > 0 ? ` + Área Ampliada (+${extraRadius})` : "";
  const effText = formatMoveEffectSummary(db.getMoveEffect(mv.slug), 2, mv.slug);
  const effSuffix = effText ? ` (${effText})` : "";
  let description = `Supremo (${mv.type}): +${pctBonus}% de poder (${mv.category})${areaLabel}, acerto garantido e efeito dobrado${effSuffix}.`;
  if (mv.slug === "super_fang") {
    description = `Supremo (${mv.type}): corta 50% do HP atual dos alvos${areaLabel} (25% em Boss), acerto garantido.`;
  } else if (mv.slug === "crush_grip") {
    description = `Supremo (${mv.type}): escala até 150 de poder pelo HP atual do alvo (+${pctBonus}%${areaLabel}), acerto garantido.`;
  } else if (mv.slug === "heat_crash") {
    description = `Supremo (${mv.type}): escala até 120 pelo peso usuário÷alvo (+${pctBonus}%${areaLabel}), acerto garantido.`;
  } else if (mv.slug === "reversal") {
    description = `Supremo (${mv.type}): escala até 150 inverso ao HP restante (+${pctBonus}%${areaLabel}), acerto garantido.`;
  } else if (mv.slug === "magnitude") {
    description = `Supremo (${mv.type}): sorteia Magnitude 4–10 em área (+${pctBonus}%${areaLabel}), acerto garantido e acerta quem cavou (Dig) 2×.`;
  } else if (mv.slug === "infestation") {
    description = `Supremo (${mv.type}): prende o alvo com DoT contínuo por 4.5s (+${pctBonus}%${areaLabel}), acerto garantido.`;
  } else if (mv.slug === "bounce") {
    description = `Supremo (${mv.type}): salto semi-invulnerável aéreo (+${pctBonus}%${areaLabel}) com 70% de chance de Paralisia.`;
  } else if (mv.slug === "future_sight" || mv.slug === "doom_desire") {
    description = `Supremo (${mv.type}): prevê impacto após 2.4s (+${pctBonus}%${areaLabel}), acerto garantido.`;
  }
  return {
    moveSlug: mv.slug,
    moveName: mv.name,
    moveType: mv.type,
    kind: "damage",
    targetMode,
    manaCost,
    damageMult,
    extraRadius,
    vfxScale,
    description,
  };
}

function buildStatusUltimateSpec(
  slug: string,
  tpl: StatusTemplate,
  db: GameDatabase,
  leechSeedPct?: number
): UltimateSpec {
  const mv = db.movesBySlug.get(slug);
  const defaultTargetMode: UltimateTargetMode =
    tpl.targetMode ??
    (tpl.kind === "heal_ally"
      ? tpl.teamHeal
        ? "nearby_allies"
        : "best_heal_ally"
      : tpl.kind === "buff_team"
        ? "nearby_allies"
        : tpl.kind === "status_enemy"
          ? "nearest"
          : "self");
  const description =
    slug === "leech_seed" && leechSeedPct !== undefined
      ? `Planta Sementes no inimigo de maior HP: drena ${Math.round(leechSeedPct * 100)}% HP a cada 2s por 10s curando o usuário (imune em Grass).`
      : tpl.description;
  return {
    moveSlug: slug,
    moveName: mv?.name ?? slug.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    moveType: mv?.type ?? "Normal",
    kind: tpl.kind,
    targetMode: defaultTargetMode,
    manaCost: tpl.manaCost,
    damageMult: 1,
    extraRadius: tpl.extraRadius,
    vfxScale: tpl.vfxScale,
    auraRadius: tpl.auraRadius,
    excludeSelf: tpl.excludeSelf,
    ...(leechSeedPct !== undefined ? { leechSeedPct } : {}),
    weather: tpl.weather,
    healPct: tpl.healPct,
    teamHeal: tpl.teamHeal,
    cleanseStatus: tpl.cleanseStatus,
    selfSleepSec: tpl.selfSleepSec,
    hpCostPct: tpl.hpCostPct,
    selfStats: tpl.selfStats,
    teamStats: tpl.teamStats,
    enemyStatus: tpl.enemyStatus,
    enemyStats: tpl.enemyStats,
    protectSec: tpl.protectSec,
    counterSec: tpl.counterSec,
    counterMult: tpl.counterMult,
    tauntSec: tpl.tauntSec,
    destinyBondSec: tpl.destinyBondSec,
    perishSec: tpl.perishSec,
    regenSec: tpl.regenSec,
    regenPct: tpl.regenPct,
    description,
  };
}

/**
 * Returns the fixed innate Ultimate ability for any Pokémon species (1..649).
 */
export function getSpeciesUltimate(dexId: number, db: GameDatabase): UltimateSpec {
  const cached = ultimateCache.get(dexId);
  if (cached) return cached;

  const curated = CURATED_SPECIES_ULTIMATES[dexId];
  if (curated) {
    const statusTpl = STATUS_ULTIMATE_TEMPLATES[curated.slug];
    if (statusTpl) {
      const spec = buildStatusUltimateSpec(curated.slug, statusTpl, db, curated.leechSeedPct);
      ultimateCache.set(dexId, spec);
      return spec;
    }
    if (db.movesBySlug.has(curated.slug)) {
      const spec = buildDamagingUltimateSpec(
        curated.slug,
        curated.manaCost,
        db,
        curated.targetMode
      );
      ultimateCache.set(dexId, spec);
      return spec;
    }
  }

  const mon = db.getPokemon(dexId);
  if (!mon) {
    const fallback = buildDamagingUltimateSpec("tackle", 80, db);
    ultimateCache.set(dexId, fallback);
    return fallback;
  }

  ensureFamilyCache(db);
  const fam = familyInfoCache.get(dexId);

  // Non-branched linear evolution line: follow the final stage's role/identity!
  if (fam && !fam.isBranched && dexId !== fam.finalDexId) {
    const finalSpec = getSpeciesUltimate(fam.finalDexId, db);
    const isFirstStage = fam.stageIndex === 0;
    const stageMaxPow = isFirstStage ? 80 : 100;
    const stageMaxMana = isFirstStage ? 80 : 100;

    if (finalSpec.kind !== "damage") {
      const matchedStatus = pickStatusSlugByKind(dexId, db, finalSpec.kind, finalSpec.moveSlug);
      if (matchedStatus) {
        const spec = buildStatusUltimateSpec(
          matchedStatus,
          STATUS_ULTIMATE_TEMPLATES[matchedStatus],
          db
        );
        ultimateCache.set(dexId, spec);
        return spec;
      }
      // If early stage doesn't learn the exact final status category yet, try STAB level-up damage before random status
      const earlyDamaging = pickBestDamagingSlug(dexId, db, stageMaxPow, true);
      if (earlyDamaging) {
        const spec = buildDamagingUltimateSpec(
          earlyDamaging,
          undefined,
          db,
          undefined,
          false,
          stageMaxMana
        );
        ultimateCache.set(dexId, spec);
        return spec;
      }
    } else {
      const stageDamaging = pickBestDamagingSlug(dexId, db, stageMaxPow, true);
      if (stageDamaging) {
        const spec = buildDamagingUltimateSpec(
          stageDamaging,
          undefined,
          db,
          undefined,
          false,
          stageMaxMana
        );
        ultimateCache.set(dexId, spec);
        return spec;
      }
    }
  }

  // Final stage, standalone, or branched evolution: bulky/support can use Status; otherwise STAB Damage
  const stats = mon.base_stats;
  const isBulkyOrSupport =
    stats.hp + stats.def + stats.spd > Math.max(stats.atk, stats.spa) * 2.5;
  if (isBulkyOrSupport) {
    const bulkyStatus = pickStatusSlugByKind(dexId, db);
    if (bulkyStatus) {
      const spec = buildStatusUltimateSpec(
        bulkyStatus,
        STATUS_ULTIMATE_TEMPLATES[bulkyStatus],
        db
      );
      ultimateCache.set(dexId, spec);
      return spec;
    }
  }

  const bestSlug = pickBestDamagingSlug(dexId, db, 200, false);
  if (bestSlug) {
    const spec = buildDamagingUltimateSpec(
      bestSlug,
      undefined,
      db,
      undefined,
      !hasInDexPromotion(dexId, db)
    );
    ultimateCache.set(dexId, spec);
    return spec;
  }

  const anyStatus = pickStatusSlugByKind(dexId, db);
  if (anyStatus) {
    const spec = buildStatusUltimateSpec(anyStatus, STATUS_ULTIMATE_TEMPLATES[anyStatus], db);
    ultimateCache.set(dexId, spec);
    return spec;
  }

  const lvMoves = db.getFullLevelUpDamagingMoves(dexId);
  const basicDamaging = lvMoves[0]?.move ?? db.getMove("tackle");
  const fallback = buildDamagingUltimateSpec(
    basicDamaging.slug,
    hasInDexPromotion(dexId, db) ? 80 : 100,
    db
  );
  ultimateCache.set(dexId, fallback);
  return fallback;
}

export interface HealTargetCandidate {
  currentHp: number;
  maxHp: number;
  estaDerrotado: boolean;
}

/**
 * User-confirmed smart ally heal selection:
 * 1. Exclude full-HP or KO allies.
 * 2. Among allies missing at least `healAmount`, if >=2 exist, pick the lowest HP%.
 * 3. Otherwise pick the ally missing the most raw HP (tie-break by lowest HP%).
 */
export function pickBestHealAlly<T extends HealTargetCandidate>(
  allies: T[],
  healAmount: number
): T | null {
  const injured = allies.filter((a) => !a.estaDerrotado && a.currentHp > 0 && a.currentHp < a.maxHp);
  if (injured.length === 0) return null;

  const fullEff = injured.filter((a) => a.maxHp - a.currentHp >= healAmount);
  if (fullEff.length >= 2) {
    return fullEff.sort(
      (a, b) => a.currentHp / Math.max(1, a.maxHp) - b.currentHp / Math.max(1, b.maxHp)
    )[0];
  }
  if (fullEff.length === 1) {
    return fullEff[0];
  }

  return injured.sort((a, b) => {
    const missA = a.maxHp - a.currentHp;
    const missB = b.maxHp - b.currentHp;
    if (missB !== missA) return missB - missA;
    return a.currentHp / Math.max(1, a.maxHp) - b.currentHp / Math.max(1, b.maxHp);
  })[0];
}
