export const ALL_TYPES = [
  "Normal",
  "Fire",
  "Water",
  "Electric",
  "Grass",
  "Ice",
  "Fighting",
  "Poison",
  "Ground",
  "Flying",
  "Psychic",
  "Bug",
  "Rock",
  "Ghost",
  "Dragon",
  "Dark",
  "Steel",
  "Fairy",
] as const;

export type PokemonType = (typeof ALL_TYPES)[number];

export const TYPE_COLORS: Record<string, string> = {
  Normal: "#a8a77a",
  Fire: "#ee8130",
  Water: "#6390f0",
  Electric: "#f7d02c",
  Grass: "#7ac74c",
  Ice: "#96d9d6",
  Fighting: "#c22e28",
  Poison: "#a33ea1",
  Ground: "#e2bf65",
  Flying: "#a98ff3",
  Psychic: "#f95587",
  Bug: "#a6b91a",
  Rock: "#b6a136",
  Ghost: "#735797",
  Dragon: "#6f35fc",
  Dark: "#705746",
  Steel: "#b7b7ce",
  Fairy: "#d685ad",
};

const CHART: Record<string, Record<string, number>> = {
  Normal: { Rock: 0.5, Ghost: 0.0, Steel: 0.5 },
  Fire: {
    Grass: 2.0,
    Ice: 2.0,
    Bug: 2.0,
    Steel: 2.0,
    Fire: 0.5,
    Water: 0.5,
    Rock: 0.5,
    Dragon: 0.5,
  },
  Water: {
    Fire: 2.0,
    Ground: 2.0,
    Rock: 2.0,
    Water: 0.5,
    Grass: 0.5,
    Dragon: 0.5,
  },
  Electric: {
    Water: 2.0,
    Flying: 2.0,
    Electric: 0.5,
    Grass: 0.5,
    Dragon: 0.5,
    Ground: 0.0,
  },
  Grass: {
    Water: 2.0,
    Ground: 2.0,
    Rock: 2.0,
    Fire: 0.5,
    Grass: 0.5,
    Poison: 0.5,
    Flying: 0.5,
    Bug: 0.5,
    Dragon: 0.5,
    Steel: 0.5,
  },
  Ice: {
    Grass: 2.0,
    Ground: 2.0,
    Flying: 2.0,
    Dragon: 2.0,
    Fire: 0.5,
    Water: 0.5,
    Ice: 0.5,
    Steel: 0.5,
  },
  Fighting: {
    Normal: 2.0,
    Ice: 2.0,
    Rock: 2.0,
    Dark: 2.0,
    Steel: 2.0,
    Poison: 0.5,
    Flying: 0.5,
    Psychic: 0.5,
    Bug: 0.5,
    Fairy: 0.5,
    Ghost: 0.0,
  },
  Poison: {
    Grass: 2.0,
    Fairy: 2.0,
    Poison: 0.5,
    Ground: 0.5,
    Rock: 0.5,
    Ghost: 0.5,
    Steel: 0.0,
  },
  Ground: {
    Fire: 2.0,
    Electric: 2.0,
    Poison: 2.0,
    Rock: 2.0,
    Steel: 2.0,
    Grass: 0.5,
    Bug: 0.5,
    Flying: 0.0,
  },
  Flying: {
    Grass: 2.0,
    Fighting: 2.0,
    Bug: 2.0,
    Electric: 0.5,
    Rock: 0.5,
    Steel: 0.5,
  },
  Psychic: {
    Fighting: 2.0,
    Poison: 2.0,
    Psychic: 0.5,
    Steel: 0.5,
    Dark: 0.0,
  },
  Bug: {
    Grass: 2.0,
    Psychic: 2.0,
    Dark: 2.0,
    Fire: 0.5,
    Fighting: 0.5,
    Poison: 0.5,
    Flying: 0.5,
    Ghost: 0.5,
    Steel: 0.5,
    Fairy: 0.5,
  },
  Rock: {
    Fire: 2.0,
    Ice: 2.0,
    Flying: 2.0,
    Bug: 2.0,
    Fighting: 0.5,
    Ground: 0.5,
    Steel: 0.5,
  },
  Ghost: {
    Psychic: 2.0,
    Ghost: 2.0,
    Dark: 0.5,
    Normal: 0.0,
  },
  Dragon: {
    Dragon: 2.0,
    Steel: 0.5,
    Fairy: 0.0,
  },
  Dark: {
    Psychic: 2.0,
    Ghost: 2.0,
    Fighting: 0.5,
    Dark: 0.5,
    Fairy: 0.5,
  },
  Steel: {
    Ice: 2.0,
    Rock: 2.0,
    Fairy: 2.0,
    Fire: 0.5,
    Water: 0.5,
    Electric: 0.5,
    Steel: 0.5,
  },
  Fairy: {
    Fighting: 2.0,
    Dragon: 2.0,
    Dark: 2.0,
    Fire: 0.5,
    Poison: 0.5,
    Steel: 0.5,
  },
};

export function getSingleTypeMultiplier(atkType: string, defType: string): number {
  const row = CHART[atkType];
  if (!row) return 1.0;
  return row[defType] ?? 1.0;
}

export function getTypeEffectiveness(atkType: string, defenderTypes: string[]): number {
  let mult = 1.0;
  const seen = new Set<string>();
  for (const t of defenderTypes) {
    if (!t || seen.has(t)) continue;
    seen.add(t);
    mult *= getSingleTypeMultiplier(atkType, t);
  }
  return mult;
}
