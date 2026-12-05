import { ITEMS_CATALOG } from "../data/items";
import {
  gameDb,
  type EggGroupMeta,
  type SpeciesEggMeta,
  type SpeciesEggsFile,
} from "./GameDatabase";
import { playerData } from "./PlayerData";
import { PokemonInstance, SHINY_CHANCE } from "./PokemonInstance";

export interface EggDef {
  id: string;
  name: string;
  groupId: string;
  tier: 1 | 2;
  gen: number;
  rarity: number;
  upgradeChance: number;
  icon: string;
  description: string;
  hatchPoolDexIds: number[];
}

export interface EggDropEntry {
  itemId: string;
  baseChance: number;
}

export interface DroppedLootItem {
  id: string;
  name: string;
  icon?: string;
  shortLabel: string;
  color: string;
  kind: "egg" | "item";
  rarity?: number;
  gen?: number;
  tier?: 1 | 2;
}

export interface EggRarityMeta {
  rarity: number;
  key: string;
  label: string;
  suffix: string;
  color: string;
  minIv: number;
  shinyChance: number;
  mysteryLegendPct: number;
}

export const EGG_RARITY_META: EggRarityMeta[] = [
  {
    rarity: 0,
    key: "normal",
    label: "Normal",
    suffix: "Normal",
    color: "#596b94",
    minIv: 0,
    shinyChance: 1 / 2048,
    mysteryLegendPct: 0.4,
  },
  {
    rarity: 1,
    key: "good",
    label: "Good",
    suffix: "Good",
    color: "#32cd32",
    minIv: 17,
    shinyChance: 1 / 1024,
    mysteryLegendPct: 1.5,
  },
  {
    rarity: 2,
    key: "rare",
    label: "Rare",
    suffix: "Rare",
    color: "#4169e1",
    minIv: 20,
    shinyChance: 1 / 512,
    mysteryLegendPct: 5,
  },
  {
    rarity: 3,
    key: "epic",
    label: "Epic",
    suffix: "Epic",
    color: "#8a2be2",
    minIv: 24,
    shinyChance: 1 / 256,
    mysteryLegendPct: 16,
  },
  {
    rarity: 4,
    key: "legendary",
    label: "Legendary",
    suffix: "Legendary",
    color: "#f5c221",
    minIv: 27,
    shinyChance: 1 / 128,
    mysteryLegendPct: 50,
  },
];

const RARITY_SUFFIX_WORDS = ["Normal", "Good", "Rare", "Epic", "Legendary"] as const;
const BREEDABLE_GROUP_IDS = [
  "Monster",
  "Water1",
  "Water2",
  "Water3",
  "Bug",
  "Flying",
  "Field",
  "Fairy",
  "Grass",
  "Humanlike",
  "Mineral",
  "Amorphous",
  "Dragon",
] as const;

const MAX_LEVEL_FOR_BONUS = 100.0;
const MAX_BONUS_MULTIPLIER = 3.0;
const EVO_ITEM_BASE_DROP_CHANCE = 0.05;
const LEGENDARY_MYSTERY_DROP_CHANCE = 0.02;

const LEGACY_EGG_RE = /^([A-Za-z0-9]+_Egg)_(Normal|Good|Rare|Epic|Legendary)$/;

export function migrateLegacyItemId(itemId: string): string {
  const m = LEGACY_EGG_RE.exec(itemId);
  return m ? `${m[1]}_G1_${m[2]}` : itemId;
}

class EggSystemManager {
  private eggsById = new Map<string, EggDef>();
  private speciesByDex = new Map<number, SpeciesEggMeta>();
  private groupMetaById = new Map<string, EggGroupMeta>();

  public loadFromSpeciesMeta(data: SpeciesEggsFile | null): void {
    this.eggsById.clear();
    this.speciesByDex.clear();
    this.groupMetaById.clear();
    if (!data) return;

    for (const eg of data.eggGroups ?? []) {
      this.groupMetaById.set(eg.id, eg);
    }
    for (const meta of Object.values(data.species ?? {})) {
      this.speciesByDex.set(meta.dexId, meta);
    }

    const allSpecies = Array.from(this.speciesByDex.values());

    for (let gen = 1; gen <= 5; gen++) {
      const hatchable = allSpecies.filter((sp) => {
        if (sp.speciesGen > gen) return false;
        if (sp.isLegendary || sp.isMythical || sp.dexId === 132 || sp.dexId === 201) return false;
        if (sp.evolvesFrom !== null) {
          const prev = this.speciesByDex.get(sp.evolvesFrom);
          if (prev && prev.speciesGen <= gen) return false;
        }
        return true;
      });

      for (const groupId of BREEDABLE_GROUP_IDS) {
        const gMeta = this.groupMetaById.get(groupId);
        const label = gMeta?.label ?? groupId;
        const icon = gMeta?.icon ?? `${groupId}_Egg.png`;

        const inGroup = hatchable.filter((sp) => sp.eggGroups.includes(groupId));
        const poolClass1 = inGroup
          .filter((sp) => sp.eggClass === 1)
          .map((sp) => sp.dexId)
          .sort((a, b) => a - b);
        const poolClass2Only = inGroup
          .filter((sp) => sp.eggClass === 2)
          .map((sp) => sp.dexId)
          .sort((a, b) => a - b);
        const poolClass2 = inGroup.map((sp) => sp.dexId).sort((a, b) => a - b);

        for (const rMeta of EGG_RARITY_META) {
          if (poolClass1.length > 0) {
            const id1 = `${groupId}_Egg_G${gen}_${rMeta.suffix}`;
            const name1 = `${label} Egg G${gen} (${rMeta.label})`;
            const desc1 = `Ovo ${label} Classe 1 (Gen ${gen} • ${rMeta.label}).\nChoca em um dos ${poolClass1.length} Pokémon básicos comuns de até a Gen ${gen} (IV mín. ${rMeta.minIv}/33).`;
            this.registerEgg({
              id: id1,
              name: name1,
              groupId,
              tier: 1,
              gen,
              rarity: rMeta.rarity,
              upgradeChance: 0.25,
              icon,
              description: desc1,
              hatchPoolDexIds: poolClass1,
            });
          }

          if (poolClass2Only.length > 0) {
            const id2 = `${groupId}2_Egg_G${gen}_${rMeta.suffix}`;
            const name2 = `${label}+ Egg G${gen} (${rMeta.label})`;
            const desc2 = `Ovo ${label} Classe 2 (Gen ${gen} • ${rMeta.label}).\nInclui ${poolClass2Only.length} espécie(s) rara(s) (CR ≤ 45) além do pool padrão — ${poolClass2.length} espécies no total (IV mín. ${rMeta.minIv}/33).`;
            this.registerEgg({
              id: id2,
              name: name2,
              groupId,
              tier: 2,
              gen,
              rarity: rMeta.rarity,
              upgradeChance: 0.25,
              icon,
              description: desc2,
              hatchPoolDexIds: poolClass2,
            });
          }
        }
      }

      const mysteryPool = [...hatchable.map((sp) => sp.dexId), 132].sort((a, b) => a - b);
      for (const rMeta of EGG_RARITY_META) {
        const mId = `Mystery_Egg_G${gen}_${rMeta.suffix}`;
        const mName = `Mystery Egg G${gen} (${rMeta.label})`;
        const mDesc = `Ovo Misterioso da Gen ${gen} (${rMeta.label}).\nChoca qualquer espécie básica até a Gen ${gen} (${mysteryPool.length} opções) — ${rMeta.mysteryLegendPct}% de chance de Lendário/Mítico! (IV mín. ${rMeta.minIv}/33).`;
        this.registerEgg({
          id: mId,
          name: mName,
          groupId: "Mystery",
          tier: 2,
          gen,
          rarity: rMeta.rarity,
          upgradeChance: 0.2,
          icon: "Mystery_Egg.png",
          description: mDesc,
          hatchPoolDexIds: mysteryPool,
        });
      }
    }
  }

  private registerEgg(egg: EggDef): void {
    this.eggsById.set(egg.id, egg);
    const meta = this.getRarityMeta(egg.rarity);
    ITEMS_CATALOG[egg.id] = {
      id: egg.id,
      name: egg.name,
      description: egg.description,
      category: "EGG",
      price: 100,
      color: meta.color,
      shortLabel: "OV",
      icon: `./assets/items/${egg.icon}`,
      rarity: egg.rarity,
      gen: egg.gen,
      eggTier: egg.tier,
    };
  }

  public getEgg(id: string): EggDef | undefined {
    return this.eggsById.get(migrateLegacyItemId(id));
  }

  public getRarityMeta(rarity: number): EggRarityMeta {
    return EGG_RARITY_META[Math.max(0, Math.min(4, rarity))] ?? EGG_RARITY_META[0];
  }

  public getDropsForSpecies(dexId: number, dropGen = 1): EggDropEntry[] {
    const g = Math.max(1, Math.min(5, Math.floor(dropGen || 1)));
    const meta = this.speciesByDex.get(dexId) ?? gameDb.getSpeciesEggMeta(dexId);
    const out: EggDropEntry[] = [];

    if (meta && (meta.isLegendary || meta.isMythical)) {
      out.push({
        itemId: `Mystery_Egg_G${g}_Legendary`,
        baseChance: LEGENDARY_MYSTERY_DROP_CHANCE,
      });
    } else if (dexId === 132) {
      out.push({ itemId: `Mystery_Egg_G${g}_Normal`, baseChance: 0.12 });
    } else if (dexId === 201) {
      out.push({ itemId: `Mystery_Egg_G${g}_Normal`, baseChance: 0.06 });
    } else {
      out.push({ itemId: `Mystery_Egg_G${g}_Normal`, baseChance: 0.002 });

      const breedableGroups = (meta?.eggGroups ?? []).filter(
        (eg) => eg !== "Ditto" && eg !== "Undiscovered"
      );
      if (breedableGroups.length > 0) {
        const perGroupChance = breedableGroups.length >= 2 ? 0.03 : 0.06;
        const prefersTier2 = Boolean(meta?.dropsTier2);

        for (const groupId of breedableGroups) {
          const t2Id = `${groupId}2_Egg_G${g}_Normal`;
          const t1Id = `${groupId}_Egg_G${g}_Normal`;
          let chosenId = prefersTier2 && this.eggsById.has(t2Id) ? t2Id : t1Id;
          if (!this.eggsById.has(chosenId)) {
            chosenId = this.eggsById.has(t2Id) ? t2Id : t1Id;
          }
          if (this.eggsById.has(chosenId)) {
            out.push({ itemId: chosenId, baseChance: perGroupChance });
          }
        }
      }
    }

    const evoItems = gameDb.getRequiredEvoItemsForSpecies(dexId);
    if (evoItems.length > 0) {
      const perItemChance = EVO_ITEM_BASE_DROP_CHANCE / evoItems.length;
      for (const itemId of evoItems) {
        out.push({ itemId, baseChance: perItemChance });
      }
    }

    return out;
  }

  public rollLootForDefeatedEnemy(enemy: PokemonInstance): DroppedLootItem[] {
    const dropped: DroppedLootItem[] = [];
    const entries = this.getDropsForSpecies(enemy.dexId, enemy.gen);
    if (entries.length === 0) return dropped;

    const level = Math.max(1, enemy.currentLevel);
    const levelBonusMult =
      (level - 1.0) * (MAX_BONUS_MULTIPLIER / (MAX_LEVEL_FOR_BONUS - 1.0));

    for (const entry of entries) {
      const finalChance = entry.baseChance * (1.0 + levelBonusMult);
      if (Math.random() >= finalChance) continue;

      const baseEgg = this.eggsById.get(entry.itemId);
      if (baseEgg) {
        let finalEgg = baseEgg;
        if (finalEgg.rarity === 0 && finalEgg.id.endsWith("_Normal")) {
          const prefixWithoutRarity = finalEgg.id.slice(0, -"_Normal".length);
          for (let i = 1; i < RARITY_SUFFIX_WORDS.length; i++) {
            if (Math.random() < finalEgg.upgradeChance) {
              const nextEgg = this.eggsById.get(
                `${prefixWithoutRarity}_${RARITY_SUFFIX_WORDS[i]}`
              );
              if (nextEgg) {
                finalEgg = nextEgg;
              } else {
                break;
              }
            } else {
              break;
            }
          }
        }

        const meta = this.getRarityMeta(finalEgg.rarity);
        dropped.push({
          id: finalEgg.id,
          name: finalEgg.name,
          icon: `./assets/items/${finalEgg.icon}`,
          shortLabel: "OV",
          color: meta.color,
          kind: "egg",
          rarity: finalEgg.rarity,
          gen: finalEgg.gen,
          tier: finalEgg.tier,
        });
        continue;
      }

      const itemDef = ITEMS_CATALOG[entry.itemId];
      if (itemDef) {
        dropped.push({
          id: itemDef.id,
          name: itemDef.name,
          icon: itemDef.icon,
          shortLabel: itemDef.shortLabel,
          color: itemDef.color,
          kind: "item",
        });
      }
    }

    return dropped;
  }

  public getNextEggRarityId(eggId: string): string | null {
    const egg = this.getEgg(eggId);
    if (!egg) return null;
    if (egg.rarity >= 4) return null;

    const curWord = RARITY_SUFFIX_WORDS[egg.rarity];
    const nextWord = RARITY_SUFFIX_WORDS[egg.rarity + 1];
    if (!curWord || !nextWord || !egg.id.endsWith(`_${curWord}`)) return null;

    const nextId = `${egg.id.slice(0, -curWord.length)}${nextWord}`;
    return this.eggsById.has(nextId) ? nextId : null;
  }

  public fuseEggs(eggId: string): EggDef | null {
    const canonId = migrateLegacyItemId(eggId);
    const nextId = this.getNextEggRarityId(canonId);
    if (!nextId) return null;
    const nextEgg = this.eggsById.get(nextId);
    if (!nextEgg) return null;

    if (playerData.getItemQty(canonId) < 3) return null;
    playerData.removeItem(canonId, 3);
    playerData.addItem(nextId, 1);
    return nextEgg;
  }

  public fuseFiveEggs(eggId: string): EggDef | null {
    return this.fuseEggs(eggId);
  }

  private rollMysteryLegendaryDex(eggGen: number): number {
    const pool = Array.from(this.speciesByDex.values()).filter(
      (m) => (m.isLegendary || m.isMythical) && m.speciesGen <= eggGen && m.legendWeight > 0
    );
    if (pool.length === 0) return 144;
    const totalWeight = pool.reduce((acc, m) => acc + m.legendWeight, 0);
    let roll = Math.random() * totalWeight;
    for (const m of pool) {
      roll -= m.legendWeight;
      if (roll <= 0) return m.dexId;
    }
    return pool[pool.length - 1].dexId;
  }

  public hatchEgg(eggId: string): { pokemon: PokemonInstance; egg: EggDef } | null {
    const canonId = migrateLegacyItemId(eggId);
    const egg = this.eggsById.get(canonId);
    if (!egg || egg.hatchPoolDexIds.length === 0) return null;
    if (playerData.getItemQty(canonId) < 1) return null;

    const meta = this.getRarityMeta(egg.rarity);
    let chosenDex: number;
    if (egg.groupId === "Mystery" && Math.random() * 100 < meta.mysteryLegendPct) {
      chosenDex = this.rollMysteryLegendaryDex(egg.gen);
    } else {
      chosenDex =
        egg.hatchPoolDexIds[Math.floor(Math.random() * egg.hatchPoolDexIds.length)];
    }

    const isShiny = Math.random() < Math.max(SHINY_CHANCE, meta.shinyChance);
    const mon = PokemonInstance.create(gameDb, chosenDex, 1, {
      isAlly: true,
      minIv: meta.minIv,
      gen: egg.gen,
      isShiny,
    });

    playerData.removeItem(canonId, 1);
    playerData.addPokemonToRoster(mon);
    playerData.registerCaptured(mon.dexId, mon.isShiny, mon.getIvPerfectionPercentage());
    playerData.notify();
    return { pokemon: mon, egg };
  }
}

export const eggSystem = new EggSystemManager();
