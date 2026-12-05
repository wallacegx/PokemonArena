import { ALL_TYPES, TYPE_COLORS } from "../core/TypeChart";

export const MAX_HELD_ITEM_LEVEL = 26;
export const MAX_HELD_ITEM_SLOTS = 1;
export const SCALING_MAX_DURATION_SEC = 90;
export const ALLIN_DURATION_SEC = 30;

export type HeldItemCategory =
  | "stat"
  | "tradeoff"
  | "type_boost"
  | "type_reduction"
  | "sustain"
  | "scaling"
  | "allin"
  | "reactive";

export type HeldItemStatKey = "hp" | "atk" | "def" | "spa" | "spd" | "spe";

export type HeldItemSustainKind = "regen" | "lifesteal" | "reflect";
export type HeldItemSustainScope = "physical" | "special" | "both";
export type HeldItemReactiveKind =
  | "focus_sash"
  | "life_orb"
  | "air_balloon"
  | "sitrus_berry"
  | "lum_berry"
  | "expert_belt"
  | "razor_claw"
  | "scope_lens"
  | "kings_rock"
  | "quick_claw"
  | "white_herb"
  | "bright_powder"
  | "big_root"
  | "flame_orb"
  | "toxic_orb"
  | "break_ghost"
  | "iron_ball"
  | "break_steel"
  | "break_ground"
  | "break_dark"
  | "break_normal"
  | "break_fairy"
  | "heat_rock"
  | "damp_rock"
  | "smooth_rock"
  | "icy_rock"
  | "cell_battery"
  | "energy_root"
  | "boss_slayer"
  | "boss_ward";

export interface HeldItemRarity {
  id: "common" | "uncommon" | "rare" | "epic" | "legendary";
  label: string;
  color: string;
  minLevel: number;
  maxLevel: number;
}

export const HELD_ITEM_RARITIES: HeldItemRarity[] = [
  { id: "common", label: "Comum", color: "#94a3b8", minLevel: 0, maxLevel: 4 },
  { id: "uncommon", label: "Incomum", color: "#22c55e", minLevel: 5, maxLevel: 9 },
  { id: "rare", label: "Raro", color: "#38bdf8", minLevel: 10, maxLevel: 14 },
  { id: "epic", label: "Épico", color: "#a855f7", minLevel: 15, maxLevel: 19 },
  { id: "legendary", label: "Lendário", color: "#f59e0b", minLevel: 20, maxLevel: 26 },
];

export function getHeldItemRarity(level: number): HeldItemRarity {
  const clamped = Math.max(0, Math.min(MAX_HELD_ITEM_LEVEL, Math.floor(level)));
  for (const r of HELD_ITEM_RARITIES) {
    if (clamped >= r.minLevel && clamped <= r.maxLevel) return r;
  }
  return HELD_ITEM_RARITIES[0];
}

export interface HeldItemTemplate {
  id: string;
  name: string;
  icon: string;
  category: HeldItemCategory;
  shortTag: string;
  accentColor: string;
  statKey?: HeldItemStatKey;
  penaltyStatKey?: HeldItemStatKey;
  basePct: number;
  perLevelPct: number;
  elementType?: string;
  sustainKind?: HeldItemSustainKind;
  sustainScope?: HeldItemSustainScope;
  reactiveKind?: HeldItemReactiveKind;
}

export interface HeldItemInstance {
  uid: string;
  templateId: string;
  level: number;
}

export const ALL_HELD_STAT_KEYS: HeldItemStatKey[] = [
  "hp",
  "atk",
  "def",
  "spa",
  "spd",
  "spe",
];

export const STAT_LABELS: Record<HeldItemStatKey, string> = {
  hp: "HP",
  atk: "Attack",
  def: "Defense",
  spa: "Sp. Attack",
  spd: "Sp. Defense",
  spe: "Speed",
};

const STAT_SHORT: Record<HeldItemStatKey, string> = {
  hp: "HP",
  atk: "ATK",
  def: "DEF",
  spa: "SpA",
  spd: "SpD",
  spe: "SPE",
};

const STAT_COLORS: Record<HeldItemStatKey, string> = {
  hp: "#2ebf6b",
  atk: "#f87171",
  def: "#60a5fa",
  spa: "#c084fc",
  spd: "#4ade80",
  spe: "#facc15",
};

export function calcBaseStatPct(level: number): number {
  const L = Math.max(0, Math.min(MAX_HELD_ITEM_LEVEL, level));
  return 0.1 + L * 0.01;
}

export const HELD_ITEM_TEMPLATES: Record<string, HeldItemTemplate> = {};

function registerTemplate(t: Omit<HeldItemTemplate, "icon"> & { icon?: string }): void {
  HELD_ITEM_TEMPLATES[t.id] = {
    ...t,
    icon: t.icon ?? `./assets/held_items/${t.id}.png`,
  };
}

// 1. Stats puros (+10% no +0, +1.0%/nível -> +36% no +26), 1 para cada dos 6 atributos
for (const key of ALL_HELD_STAT_KEYS) {
  registerTemplate({
    id: `stat_${key}`,
    name: `Amuleto ${STAT_LABELS[key]}`,
    category: "stat",
    shortTag: `+${STAT_SHORT[key]}`,
    accentColor: STAT_COLORS[key],
    statKey: key,
    basePct: 0.1,
    perLevelPct: 0.01,
  });
}

// 2. Todos os 30 Trade-offs possíveis (6 × 5): +1.5x do Stat puro no bônus e -1.5x na penalidade
for (const bonus of ALL_HELD_STAT_KEYS) {
  for (const penalty of ALL_HELD_STAT_KEYS) {
    if (bonus === penalty) continue;
    registerTemplate({
      id: `trade_${bonus}_${penalty}`,
      name: `Troca +${STAT_SHORT[bonus]} / -${STAT_SHORT[penalty]}`,
      category: "tradeoff",
      shortTag: `+${STAT_SHORT[bonus]}/-${STAT_SHORT[penalty]}`,
      accentColor: STAT_COLORS[bonus],
      statKey: bonus,
      penaltyStatKey: penalty,
      basePct: 0.15,
      perLevelPct: 0.015,
    });
  }
}

// 3. Damage Buff: 1 por tipo (+15%..+47.5%) + 1 universal ("ALL", +10%..+31.7%)
for (const typeName of ALL_TYPES) {
  const color = TYPE_COLORS[typeName] ?? "#94a3b8";
  const slug = typeName.toLowerCase();
  registerTemplate({
    id: `boost_${slug}`,
    name: `Orbe Dano ${typeName}`,
    category: "type_boost",
    shortTag: `+${typeName.slice(0, 3).toUpperCase()}`,
    accentColor: color,
    elementType: typeName,
    basePct: 0.15,
    perLevelPct: 0.0125,
  });
}
registerTemplate({
  id: "boost_all",
  name: "Orbe Dano Geral",
  category: "type_boost",
  shortTag: "+ALL",
  accentColor: "#f5c221",
  elementType: "ALL",
  basePct: 0.1,
  perLevelPct: 0.008333,
});

// 4. Resist Buff: 1 por tipo (33%..65.3%) + 1 universal ("ALL", 20%..46.0%)
for (const typeName of ALL_TYPES) {
  const color = TYPE_COLORS[typeName] ?? "#94a3b8";
  const slug = typeName.toLowerCase();
  registerTemplate({
    id: `resist_${slug}`,
    name: `Escudo Resist. ${typeName}`,
    category: "type_reduction",
    shortTag: `-${typeName.slice(0, 3).toUpperCase()}`,
    accentColor: color,
    elementType: typeName,
    basePct: 0.33,
    perLevelPct: 0.975,
  });
}
registerTemplate({
  id: "resist_all",
  name: "Escudo Resist. Geral",
  category: "type_reduction",
  shortTag: "-ALL",
  accentColor: "#38bdf8",
  elementType: "ALL",
  basePct: 0.2,
  perLevelPct: 0.985,
});

// 5. Sustentação (Regen + Lifesteal Físico/Especial/Ambos + Reflect Físico/Especial/Ambos)
registerTemplate({
  id: "sustain_regen",
  name: "Sobras Vitais",
  category: "sustain",
  shortTag: "REGEN",
  accentColor: "#2ebf6b",
  sustainKind: "regen",
  basePct: 0.005,
  perLevelPct: 0.0005,
});

registerTemplate({
  id: "sustain_lifesteal_phys",
  name: "Sino Vampiro (Físico)",
  category: "sustain",
  shortTag: "VAMP FÍS",
  accentColor: "#ef4444",
  sustainKind: "lifesteal",
  sustainScope: "physical",
  basePct: 0.06,
  perLevelPct: 0.006,
});

registerTemplate({
  id: "sustain_lifesteal_spec",
  name: "Sino Vampiro (Especial)",
  category: "sustain",
  shortTag: "VAMP ESP",
  accentColor: "#a855f7",
  sustainKind: "lifesteal",
  sustainScope: "special",
  basePct: 0.06,
  perLevelPct: 0.006,
});

registerTemplate({
  id: "sustain_lifesteal",
  name: "Sino Vampiro (Híbrido)",
  category: "sustain",
  shortTag: "VAMP",
  accentColor: "#f87171",
  sustainKind: "lifesteal",
  sustainScope: "both",
  basePct: 0.045,
  perLevelPct: 0.004,
});

registerTemplate({
  id: "sustain_reflect_phys",
  name: "Elmo de Espinhos (Físico)",
  category: "sustain",
  shortTag: "REFL FÍS",
  accentColor: "#ef4444",
  sustainKind: "reflect",
  sustainScope: "physical",
  basePct: 0.08,
  perLevelPct: 0.0065,
});

registerTemplate({
  id: "sustain_reflect_spec",
  name: "Elmo de Espinhos (Especial)",
  category: "sustain",
  shortTag: "REFL ESP",
  accentColor: "#a855f7",
  sustainKind: "reflect",
  sustainScope: "special",
  basePct: 0.08,
  perLevelPct: 0.0065,
});

registerTemplate({
  id: "sustain_reflect",
  name: "Elmo de Espinhos (Híbrido)",
  category: "sustain",
  shortTag: "REFL",
  accentColor: "#38bdf8",
  sustainKind: "reflect",
  sustainScope: "both",
  basePct: 0.05,
  perLevelPct: 0.0045,
});

// 6. Scaling Temporal (0.5x -> 2.0x do Stat do mesmo nível em até 90s)
for (const key of ["atk", "def", "spa", "spd", "spe"] as HeldItemStatKey[]) {
  registerTemplate({
    id: `scale_${key}`,
    name: `Núcleo Crescente (${STAT_SHORT[key]})`,
    category: "scaling",
    shortTag: `⏱${STAT_SHORT[key]}`,
    accentColor: STAT_COLORS[key],
    statKey: key,
    basePct: 0.05,
    perLevelPct: 0.005,
  });
}

// 7. Held Items Reativos (efeitos únicos estilo TFT/PMDO com escala +0..+26)
registerTemplate({
  id: "reactive_focus_sash",
  name: "Faixa Foco",
  category: "reactive",
  shortTag: "F. SASH",
  accentColor: "#f59e0b",
  reactiveKind: "focus_sash",
  basePct: 0.8,
  perLevelPct: 0.07,
});

registerTemplate({
  id: "reactive_life_orb",
  name: "Orbe Vital",
  category: "reactive",
  shortTag: "LIFE ORB",
  accentColor: "#ef4444",
  reactiveKind: "life_orb",
  basePct: 0.1,
  perLevelPct: 0.008,
});

registerTemplate({
  id: "reactive_air_balloon",
  name: "Balão de Ar",
  category: "reactive",
  shortTag: "BALLOON",
  accentColor: "#38bdf8",
  reactiveKind: "air_balloon",
  basePct: 6,
  perLevelPct: 1,
});

registerTemplate({
  id: "reactive_sitrus_berry",
  name: "Fruta Sitrus",
  category: "reactive",
  shortTag: "SITRUS",
  accentColor: "#4ade80",
  reactiveKind: "sitrus_berry",
  basePct: 0.15,
  perLevelPct: 0.01,
});

registerTemplate({
  id: "reactive_lum_berry",
  name: "Fruta Lum",
  category: "reactive",
  shortTag: "LUM",
  accentColor: "#a855f7",
  reactiveKind: "lum_berry",
  basePct: 2,
  perLevelPct: 0.4,
});

registerTemplate({
  id: "reactive_expert_belt",
  name: "Faixa do Mestre",
  category: "reactive",
  shortTag: "EXPERT",
  accentColor: "#f59e0b",
  reactiveKind: "expert_belt",
  basePct: 0.15,
  perLevelPct: 0.01,
});

registerTemplate({
  id: "reactive_razor_claw",
  name: "Garra Afiada",
  category: "reactive",
  shortTag: "CRIT %",
  accentColor: "#fb7185",
  reactiveKind: "razor_claw",
  basePct: 0.1,
  perLevelPct: 0.01,
});

registerTemplate({
  id: "reactive_scope_lens",
  name: "Lente de Foco",
  category: "reactive",
  shortTag: "CRIT DMG",
  accentColor: "#facc15",
  reactiveKind: "scope_lens",
  basePct: 0.25,
  perLevelPct: 0.02,
});

registerTemplate({
  id: "reactive_kings_rock",
  name: "Pedra do Rei",
  category: "reactive",
  shortTag: "FLINCH",
  accentColor: "#eab308",
  reactiveKind: "kings_rock",
  basePct: 0.1,
  perLevelPct: 0.005,
});

registerTemplate({
  id: "reactive_quick_claw",
  name: "Garra Rápida",
  category: "reactive",
  shortTag: "2x CAST",
  accentColor: "#38bdf8",
  reactiveKind: "quick_claw",
  basePct: 0.12,
  perLevelPct: 0.01,
});

registerTemplate({
  id: "reactive_white_herb",
  name: "Erva Branca",
  category: "reactive",
  shortTag: "CLEANSE",
  accentColor: "#e2e8f0",
  reactiveKind: "white_herb",
  basePct: 12,
  perLevelPct: -0.3,
});

registerTemplate({
  id: "reactive_bright_powder",
  name: "Pó Brilhante",
  category: "reactive",
  shortTag: "EVASÃO",
  accentColor: "#67e8f9",
  reactiveKind: "bright_powder",
  basePct: 0.05,
  perLevelPct: 0.005,
});

registerTemplate({
  id: "reactive_big_root",
  name: "Raiz Grande",
  category: "reactive",
  shortTag: "+CURA",
  accentColor: "#4ade80",
  reactiveKind: "big_root",
  basePct: 0.2,
  perLevelPct: 0.015,
});

registerTemplate({
  id: "reactive_flame_orb",
  name: "Orbe de Chamas",
  category: "reactive",
  shortTag: "AURA BRN",
  accentColor: "#f97316",
  reactiveKind: "flame_orb",
  basePct: 10,
  perLevelPct: -0.2,
});

registerTemplate({
  id: "reactive_toxic_orb",
  name: "Orbe Tóxico",
  category: "reactive",
  shortTag: "AURA TOX",
  accentColor: "#a855f7",
  reactiveKind: "toxic_orb",
  basePct: 10,
  perLevelPct: -0.2,
});

// 8. 7 Quebra-Imunidades de Tipo (+10%..+36% dano bônus ao quebrar imunidade)
registerTemplate({
  id: "reactive_break_ghost",
  name: "Tag Purificadora",
  category: "reactive",
  shortTag: "vs GHO",
  accentColor: "#735797",
  reactiveKind: "break_ghost",
  basePct: 0.1,
  perLevelPct: 0.01,
});

registerTemplate({
  id: "reactive_iron_ball",
  name: "Bola de Ferro",
  category: "reactive",
  shortTag: "vs FLY",
  accentColor: "#94a3b8",
  reactiveKind: "iron_ball",
  basePct: 0.12,
  perLevelPct: 0.01,
});

registerTemplate({
  id: "reactive_break_steel",
  name: "Espinho Ácido",
  category: "reactive",
  shortTag: "vs STL",
  accentColor: "#a33ea1",
  reactiveKind: "break_steel",
  basePct: 0.1,
  perLevelPct: 0.01,
});

registerTemplate({
  id: "reactive_break_ground",
  name: "Eletrizador",
  category: "reactive",
  shortTag: "vs GRD",
  accentColor: "#f7d02c",
  reactiveKind: "break_ground",
  basePct: 0.1,
  perLevelPct: 0.01,
});

registerTemplate({
  id: "reactive_break_dark",
  name: "Colher Torta",
  category: "reactive",
  shortTag: "vs DRK",
  accentColor: "#f95587",
  reactiveKind: "break_dark",
  basePct: 0.1,
  perLevelPct: 0.01,
});

registerTemplate({
  id: "reactive_break_normal",
  name: "Manto Espectral",
  category: "reactive",
  shortTag: "vs NOR",
  accentColor: "#a8a77a",
  reactiveKind: "break_normal",
  basePct: 0.1,
  perLevelPct: 0.01,
});

registerTemplate({
  id: "reactive_break_fairy",
  name: "Presa Dracônica",
  category: "reactive",
  shortTag: "vs FAY",
  accentColor: "#6f35fc",
  reactiveKind: "break_fairy",
  basePct: 0.1,
  perLevelPct: 0.01,
});

// 9. 4 Pedras de Clima (buffam Dano, Resistência e Cura enquanto o clima estiver ativo)
registerTemplate({
  id: "reactive_heat_rock",
  name: "Pedra Solar",
  category: "reactive",
  shortTag: "☀ CLIMA",
  accentColor: "#f59e0b",
  reactiveKind: "heat_rock",
  basePct: 0.1,
  perLevelPct: 0.008,
});

registerTemplate({
  id: "reactive_damp_rock",
  name: "Pedra Úmida",
  category: "reactive",
  shortTag: "🌧 CLIMA",
  accentColor: "#38bdf8",
  reactiveKind: "damp_rock",
  basePct: 0.1,
  perLevelPct: 0.008,
});

registerTemplate({
  id: "reactive_smooth_rock",
  name: "Pedra Lisa",
  category: "reactive",
  shortTag: "🏜 CLIMA",
  accentColor: "#d97706",
  reactiveKind: "smooth_rock",
  basePct: 0.1,
  perLevelPct: 0.008,
});

registerTemplate({
  id: "reactive_icy_rock",
  name: "Pedra Gélida",
  category: "reactive",
  shortTag: "❄ CLIMA",
  accentColor: "#7dd3fc",
  reactiveKind: "icy_rock",
  basePct: 0.1,
  perLevelPct: 0.008,
});

// 9b. 5 Itens All-In / Explosão Inicial (2.5x do Stat no início -> decai até 0% em 30s)
for (const key of ["atk", "def", "spa", "spd", "spe"] as HeldItemStatKey[]) {
  registerTemplate({
    id: `allin_${key}`,
    name: `Ímpeto Inicial (${STAT_SHORT[key]})`,
    category: "allin",
    shortTag: `⚡${STAT_SHORT[key]}`,
    accentColor: STAT_COLORS[key],
    statKey: key,
    basePct: 0.25,
    perLevelPct: 0.025,
  });
}

// 9c. 2 Itens Anti-Boss dedicados (maior buff situacional do jogo)
registerTemplate({
  id: "reactive_boss_slayer",
  name: "Caçador de Chefes",
  category: "reactive",
  shortTag: "vs BOSS",
  accentColor: "#f59e0b",
  reactiveKind: "boss_slayer",
  basePct: 0.25,
  perLevelPct: 0.02,
});

registerTemplate({
  id: "reactive_boss_ward",
  name: "Égide Titânica",
  category: "reactive",
  shortTag: "DEF BOSS",
  accentColor: "#60a5fa",
  reactiveKind: "boss_ward",
  basePct: 0.25,
  perLevelPct: 0.972,
});

// 10. 2 Itens de Energia / Ultimate
registerTemplate({
  id: "reactive_cell_battery",
  name: "Bateria",
  category: "reactive",
  shortTag: "+% MANA",
  accentColor: "#38bdf8",
  reactiveKind: "cell_battery",
  basePct: 0.2,
  perLevelPct: 0.02,
});

registerTemplate({
  id: "reactive_energy_root",
  name: "Raiz Energética",
  category: "reactive",
  shortTag: "+MANA",
  accentColor: "#22d3ee",
  reactiveKind: "energy_root",
  basePct: 4,
  perLevelPct: 0.4,
});

export const HELD_ITEM_TEMPLATE_LIST: HeldItemTemplate[] = Object.values(HELD_ITEM_TEMPLATES);

export function getHeldItemTemplate(templateId: string): HeldItemTemplate | undefined {
  return HELD_ITEM_TEMPLATES[templateId];
}

export function calcHeldItemPrimaryPct(template: HeldItemTemplate, level: number): number {
  const L = Math.max(0, Math.min(MAX_HELD_ITEM_LEVEL, level));
  if (template.category === "tradeoff") {
    return calcBaseStatPct(L) * 1.5;
  }
  if (template.category === "type_reduction" || template.reactiveKind === "boss_ward") {
    const keepBase = 1 - template.basePct;
    return 1 - keepBase * Math.pow(template.perLevelPct, L);
  }
  if (template.category === "allin") {
    return calcBaseStatPct(L) * 2.5;
  }
  return template.basePct + L * template.perLevelPct;
}

export function calcHeldItemScalingRange(
  _template: HeldItemTemplate,
  level: number
): { minPct: number; maxPct: number } {
  const baseStat = calcBaseStatPct(level);
  return {
    minPct: baseStat * 0.5, // +5% no +0 .. +18% no +26
    maxPct: baseStat * 2.0, // +20% no +0 .. +72% no +26 (vence Trade-off 1.5x!)
  };
}

export function formatHeldItemSummary(template: HeldItemTemplate, level: number): string {
  const pct = calcHeldItemPrimaryPct(template, level);
  const fmt = (v: number) => (v * 100).toFixed(1).replace(/\.0$/, "");
  switch (template.category) {
    case "stat":
      return `+${fmt(pct)}% ${STAT_LABELS[template.statKey!]}`;
    case "tradeoff":
      return `+${fmt(pct)}% ${STAT_LABELS[template.statKey!]} / -${fmt(pct)}% ${STAT_LABELS[template.penaltyStatKey!]}`;
    case "type_boost":
      return template.elementType === "ALL"
        ? `+${fmt(pct)}% dano (Todos os Tipos)`
        : `+${fmt(pct)}% dano ${template.elementType}`;
    case "type_reduction":
      return template.elementType === "ALL"
        ? `-${(pct * 100).toFixed(1)}% dano recebido (Todos os Tipos)`
        : `-${(pct * 100).toFixed(1)}% dano recebido ${template.elementType}`;
    case "sustain": {
      const scopeTag =
        template.sustainScope === "physical"
          ? " (golpes Físicos)"
          : template.sustainScope === "special"
            ? " (golpes Especiais)"
            : " (Físico e Especial)";
      if (template.sustainKind === "regen") {
        return `Regenera ${(pct * 100).toFixed(2).replace(/0$/, "").replace(/\.$/, "")}% HP/tick`;
      }
      if (template.sustainKind === "lifesteal") {
        return `Lifesteal de ${fmt(pct)}% do dano${scopeTag}`;
      }
      return `Reflete ${fmt(pct)}% do dano recebido${scopeTag}`;
    }
    case "scaling": {
      const { minPct, maxPct } = calcHeldItemScalingRange(template, level);
      return `+${fmt(minPct)}% → +${fmt(maxPct)}% ${STAT_LABELS[template.statKey!]} (em ${SCALING_MAX_DURATION_SEC}s)`;
    }
    case "allin": {
      return `+${fmt(pct)}% → 0% ${STAT_LABELS[template.statKey!]} (decai em ${ALLIN_DURATION_SEC}s)`;
    }
    case "reactive": {
      const val = calcHeldItemPrimaryPct(template, level);
      switch (template.reactiveKind) {
        case "focus_sash":
          return `1×/luta: sobrevive com 1 HP ao golpe letal e fica invulnerável por ${val.toFixed(1)}s`;
        case "life_orb": {
          const hpCostPct = (val / 3) * 100;
          return `+${fmt(val)}% Dano • -${hpCostPct.toFixed(1).replace(/\.0$/, "")}% HP máx./ataque (pode nocautear)`;
        }
        case "air_balloon":
          return `Imune a ataques Ground nos primeiros ${val.toFixed(0)}s de luta`;
        case "sitrus_berry":
          return `1×/luta: ao cair abaixo de 50% HP, cura ${fmt(val)}% do HP máx.`;
        case "lum_berry":
          return `1×/luta: limpa o 1º status negativo e fica imune por ${val.toFixed(1).replace(/\.0$/, "")}s`;
        case "expert_belt":
          return `+${fmt(val)}% Dano em ataques Super Efetivos`;
        case "razor_claw":
          return `+${fmt(val)}% Chance de Crítico`;
        case "scope_lens":
          return `+${fmt(val)}% Dano nos acertos Críticos`;
        case "kings_rock":
          return `${fmt(val)}% chance de causar Recuo ao atingir (imune por 4s após recuar)`;
        case "quick_claw":
          return `${fmt(val)}% chance de repetir o golpe em cadeia (até 5×)`;
        case "white_herb":
          return `A cada ${val.toFixed(1).replace(/\.0$/, "")}s: limpa todas as reduções de atributos`;
        case "bright_powder":
          return `+${fmt(val)}% Esquiva contra golpes que podem errar`;
        case "big_root":
          return `+${fmt(val)}% em toda cura recebida`;
        case "flame_orb":
          return `No início e a cada ${val.toFixed(1).replace(/\.0$/, "")}s: aplica Queimadura em si e nos inimigos em até 2 tiles`;
        case "toxic_orb":
          return `No início e a cada ${val.toFixed(1).replace(/\.0$/, "")}s: aplica Envenenamento Grave em si e nos inimigos em até 2 tiles`;
        case "break_ghost":
          return `Normal/Lutador acertam Ghost e causam +${fmt(val)}% dano`;
        case "iron_ball":
          return `Ground acerta Flying/Levitate/Balloon (+${fmt(val)}% dano e aplica SPE -1)`;
        case "break_steel":
          return `Poison acerta e envenena Steel (+${fmt(val)}% dano)`;
        case "break_ground":
          return `Electric acerta Ground e causa +${fmt(val)}% dano`;
        case "break_dark":
          return `Psychic acerta Dark e causa +${fmt(val)}% dano`;
        case "break_normal":
          return `Ghost acerta Normal e causa +${fmt(val)}% dano`;
        case "break_fairy":
          return `Dragon acerta Fairy e causa +${fmt(val)}% dano`;
        case "heat_rock":
          return `Sob Sol Forte: +${fmt(val)}% Dano, -${fmt(val)}% Dano recebido e +${fmt(val)}% Cura`;
        case "damp_rock":
          return `Sob Chuva: +${fmt(val)}% Dano, -${fmt(val)}% Dano recebido e +${fmt(val)}% Cura`;
        case "smooth_rock":
          return `Sob Areia: +${fmt(val)}% Dano/Res./Cura e imune ao dano de Areia`;
        case "icy_rock":
          return `Sob Granizo: +${fmt(val)}% Dano/Res./Cura e imune ao dano de Granizo`;
        case "cell_battery":
          return `+${fmt(val)}% geração de Energia (atacando e apanhando)`;
        case "energy_root":
          return `+${val.toFixed(1).replace(/\.0$/, "")} de Energia extra por ataque básico`;
        case "boss_slayer":
          return `+${fmt(val)}% Dano contra Bosses`;
        case "boss_ward":
          return `-${(val * 100).toFixed(1)}% Dano recebido de Bosses`;
        default:
          return "Efeito reativo especial";
      }
    }
  }
}
