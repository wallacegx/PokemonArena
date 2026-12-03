# Ultimates Inatas por Linha Evolutiva (National Pokédex #001–#649)

> Documento gerado automaticamente a partir de [`src/core/UltimateSystem.ts`](file:///c:/PokemonArena/src/core/UltimateSystem.ts), [`pokedex_pmdo.json`](file:///c:/PokemonArena/public/assets/data/pokedex_pmdo.json) e [`moves_pmdo.json`](file:///c:/PokemonArena/public/assets/data/moves_pmdo.json).

**Regra de ordenação:** as famílias aparecem na ordem numérica da National Pokédex pelo **menor `#Dex` da família**. Quando uma linha evolutiva começa, ela segue até o fim (incluindo bebês pré-evolução de gerações posteriores, evoluções cross-gen e ramificações como `#133 Eevee` → Vaporeon, Jolteon, Flareon, Espeon, Umbreon, Leafeon, Glaceon), sem repetir nenhum Pokémon depois.

## Resumo Estatístico

- **Total de Pokémon cobertos:** `649` (Gen 1–5 completo)
- **Total de linhas/famílias evolutivas:** `330`
- **Origem das Ultimates:** `336` ⭐ Curadas manualmente • `313` ⚙️ Automáticas
- **Famílias com mais de 1 estágio e papéis mistos (⚠️):** `8` linhas lineares + `8` linhas ramificadas

### Distribuição por Foco (`targetMode`)

| Foco (`targetMode`) | Rótulo na UI | Qtd Pokémon | Regra |
|---|---|---:|---|
| `nearest` | Mais Próximo | 375 | Inimigo mais próximo (IA básica / padrão). |
| `highest_hp` | Maior HP (Range) | 8 | Inimigo com maior HP absoluto dentro da range (debuffs/status em tanques). |
| `farthest` | Mais Distante (Range) | 82 | Inimigo mais distante dentro da range (golpes Dash que mergulham na backline). |
| `best_heal_ally` | Aliado Ferido | 12 | Aliado ferido seguindo a regra inteligente (não desperdiça cura, menor % HP). |
| `strongest_ally` | Aliado Mais Forte | 4 | Aliado (excluindo o usuário) com maior poder ofensivo em até 3 tiles (Helping Hand). |
| `nearby_allies` | Aliados Próximos | 23 | Usuário + todos os aliados num raio de aura (3–4 tiles). |
| `self` | Próprio Pokémon | 145 | Aplicado no próprio Pokémon (self-buff / self-heal / protect / invocação de clima). |

### Distribuição por Papel (`kind`)

| Papel | Qtd Pokémon |
|---|---:|
| **Dano** (`damage`) | 426 |
| **Clima** (`weather`) | 30 |
| **Cura Aliado** (`heal_ally`) | 15 |
| **Cura Própria** (`heal_self`) | 20 |
| **Buff Próprio** (`buff_self`) | 92 |
| **Buff Time** (`buff_team`) | 24 |
| **Proteção** (`protect`) | 3 |
| **Status/Debuff** (`status_enemy`) | 39 |

## Índice Rápido: Linhas Lineares com Papéis Mistos (⚠️)

> Famílias não-ramificadas onde os estágios mudam de categoria (ex.: `Status/Debuff` → `Clima` → `Dano`). Útil para revisar coerência evolutiva!

- **#010** Caterpie (*Bug Bite*: Dano) → Metapod (*Harden*: Buff Próprio) → Butterfree (*Sleep Powder*: Status/Debuff)
- **#013** Weedle (*Bug Bite*: Dano) → Kakuna (*Harden*: Buff Próprio) → Beedrill (*Twineedle*: Dano)
- **#137** Porygon (*Tri Attack*: Dano) → Porygon2 (*Recover*: Cura Própria) → Porygon-Z (*Tri Attack*: Dano)
- **#216** Teddiursa (*Slash*: Dano) → Ursaring (*Bulk Up*: Buff Próprio)
- **#349** Feebas (*Splash*: Buff Próprio) → Milotic (*Recover*: Cura Própria)
- **#353** Shuppet (*Will-O-Wisp*: Status/Debuff) → Banette (*Shadow Claw*: Dano)
- **#415** Combee (*Tailwind*: Buff Time) → Vespiquen (*Attack Order*: Dano)
- **#636** Larvesta (*Flare Blitz*: Dano) → Volcarona (*Quiver Dance*: Buff Próprio)

### Linhas Ramificadas com Papéis Mistos (Eevee, Poliwag, Tyrogue, etc.)

- **#043** Oddish (*Acid*: Dano) / Gloom (*Sludge Bomb*: Dano) / Vileplume (*Sludge Wave*: Dano) / Bellossom (*Sunny Day*: Clima)
- **#060** Poliwag (*Dive*: Dano) / Poliwhirl (*Belly Drum*: Buff Próprio) / Poliwrath (*Belly Drum*: Buff Próprio) / Politoed (*Surf*: Dano)
- **#079** Slowpoke (*Heal Pulse*: Cura Aliado) / Slowbro (*Calm Mind*: Buff Próprio) / Slowking (*Heal Pulse*: Cura Aliado)
- **#106** Tyrogue (*Helping Hand*: Buff Time) / Hitmonlee (*Close Combat*: Dano) / Hitmonchan (*Sky Uppercut*: Dano) / Hitmontop (*Detect*: Proteção)
- **#133** Eevee (*Charm*: Status/Debuff) / Vaporeon (*Wish*: Cura Aliado) / Jolteon (*Discharge*: Dano) / Flareon (*Flare Blitz*: Dano) / Espeon (*Morning Sun*: Cura Própria) / Umbreon (*Moonlight*: Cura Própria) / Leafeon (*Leaf Blade*: Dano) / Glaceon (*Blizzard*: Dano)
- **#265** Wurmple (*Bug Bite*: Dano) / Silcoon (*Harden*: Buff Próprio) / Beautifly (*Bug Buzz*: Dano) / Cascoon (*Harden*: Buff Próprio) / Dustox (*Quiver Dance*: Buff Próprio)
- **#280** Ralts (*Psybeam*: Dano) / Kirlia (*Psychic*: Dano) / Gardevoir (*Calm Mind*: Buff Próprio) / Gallade (*Swords Dance*: Buff Próprio)
- **#412** Burmy (*Protect*: Proteção) / Wormadam (*Growth*: Buff Próprio) / Mothim (*Quiver Dance*: Buff Próprio)

## Geração I — Kanto (Famílias iniciadas entre #001 e #151)

### #001 — Bulbasaur → Ivysaur → Venusaur — ✅ Coerente (Status/Debuff)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #001 | **Bulbasaur** | Est. 1 | Grass / Poison | **Leech Seed** | ⭐ Curada | Status/Debuff | Maior HP (Range) (`highest_hp`) | 80 | `STRAIGHT_LINE` • Throw | Planta Sementes no inimigo de maior HP: drena 6% HP a cada 2s por 10s curando o usuário (imune em Grass). |
| #002 | **Ivysaur** | ↳ Est. 2 | Grass / Poison | **Leech Seed** | ⭐ Curada | Status/Debuff | Maior HP (Range) (`highest_hp`) | 80 | `STRAIGHT_LINE` • Throw | Planta Sementes no inimigo de maior HP: drena 8% HP a cada 2s por 10s curando o usuário (imune em Grass). |
| #003 | **Venusaur** | ↳↳ Est. 3 | Grass / Poison | **Leech Seed** | ⭐ Curada | Status/Debuff | Maior HP (Range) (`highest_hp`) | 80 | `STRAIGHT_LINE` • Throw | Planta Sementes no inimigo de maior HP: drena 10% HP a cada 2s por 10s curando o usuário (imune em Grass). |

### #004 — Charmander → Charmeleon → Charizard — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #004 | **Charmander** | Est. 1 | Fire | **Flame Burst** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Supremo (Fire): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #005 | **Charmeleon** | ↳ Est. 2 | Fire | **Flamethrower** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `STRAIGHT_LINE` • Projectile | Supremo (Fire): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |
| #006 | **Charizard** | ↳↳ Est. 3 | Fire / Flying | **Blast Burn** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 120 | `TWO_TILES` • Projectile | Supremo (Fire): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #007 — Squirtle → Wartortle → Blastoise — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #007 | **Squirtle** | Est. 1 | Water | **Water Pulse** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Supremo (Water): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #008 | **Wartortle** | ↳ Est. 2 | Water | **Surf** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `STRAIGHT_LINE` • Wave | Supremo (Water): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |
| #009 | **Blastoise** | ↳↳ Est. 3 | Water | **Hydro Cannon** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 120 | `STRAIGHT_LINE` • Projectile | Supremo (Water): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #010 — Caterpie → Metapod → Butterfree — ⚠️ Papéis mistos (Dano / Buff Próprio / Status/Debuff)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #010 | **Caterpie** | Est. 1 | Bug | **Bug Bite** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Bug): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #011 | **Metapod** | ↳ Est. 2 | Bug | **Harden** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 70 | `SELF` • Próprio | Endurece a carapaça: ganha DEF +1. |
| #012 | **Butterfree** | ↳↳ Est. 3 | Bug / Flying | **Sleep Powder** | ⭐ Curada | Status/Debuff | Mais Próximo (`nearest`) | 90 | `AROUND` • Area | Pó sonífero que coloca inimigos em Sono (SLP). |

### #013 — Weedle → Kakuna → Beedrill — ⚠️ Papéis mistos (Dano / Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #013 | **Weedle** | Est. 1 | Bug / Poison | **Bug Bite** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Bug): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #014 | **Kakuna** | ↳ Est. 2 | Bug / Poison | **Harden** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 70 | `SELF` • Próprio | Endurece a carapaça: ganha DEF +1. |
| #015 | **Beedrill** | ↳↳ Est. 3 | Bug / Poison | **Twineedle** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 90 | `STRAIGHT_LINE` • Dash | Supremo (Bug): +45% de poder (Physical), acerto garantido e efeito dobrado. |

### #016 — Pidgey → Pidgeotto → Pidgeot — ✅ Coerente (Buff Time)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #016 | **Pidgey** | Est. 1 | Normal / Flying | **Tailwind** | ⚙️ Auto | Buff Time | Aliados Próximos (`nearby_allies`) | 90 | `AURA (4t)` • Buff Time | Vento favorável: você e aliados em até 4 tiles ganham SPE +1. |
| #017 | **Pidgeotto** | ↳ Est. 2 | Normal / Flying | **Tailwind** | ⚙️ Auto | Buff Time | Aliados Próximos (`nearby_allies`) | 90 | `AURA (4t)` • Buff Time | Vento favorável: você e aliados em até 4 tiles ganham SPE +1. |
| #018 | **Pidgeot** | ↳↳ Est. 3 | Normal / Flying | **Tailwind** | ⭐ Curada | Buff Time | Aliados Próximos (`nearby_allies`) | 90 | `AURA (4t)` • Buff Time | Vento favorável: você e aliados em até 4 tiles ganham SPE +1. |

### #019 — Rattata → Raticate — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #019 | **Rattata** | Est. 1 | Normal | **Hyper Fang** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Normal): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #020 | **Raticate** | ↳ Est. 2 | Normal | **Super Fang** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Normal): corta 50% do HP atual dos alvos + Área Ampliada (25% em Boss), acerto garantido. |

### #021 — Spearow → Fearow — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #021 | **Spearow** | Est. 1 | Normal / Flying | **Drill Peck** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 80 | `STRAIGHT_LINE` • Dash | Supremo (Flying): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #022 | **Fearow** | ↳ Est. 2 | Normal / Flying | **Sky Attack** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 100 | `STRAIGHT_LINE` • Dash | Supremo (Flying): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #023 — Ekans → Arbok — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #023 | **Ekans** | Est. 1 | Poison | **Poison Sting** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `TWO_TILES` • Projectile | Supremo (Poison): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #024 | **Arbok** | ↳ Est. 2 | Poison | **Gunk Shot** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `STRAIGHT_LINE` • Projectile | Supremo (Poison): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #025 — Pichu → Pikachu → Raichu — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #172 | **Pichu** | Est. 1 | Electric | **Thunder Shock** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Throw | Supremo (Electric): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #025 | **Pikachu** | ↳ Est. 2 | Electric | **Volt Tackle** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 100 | `STRAIGHT_LINE` • Dash | Supremo (Electric): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |
| #026 | **Raichu** | ↳↳ Est. 3 | Electric | **Thunder** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `STRAIGHT_LINE` • Throw | Supremo (Electric): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #027 — Sandshrew → Sandslash — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #027 | **Sandshrew** | Est. 1 | Ground | **Bulldoze** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `AROUND` • Area | Supremo (Ground): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #028 | **Sandslash** | ↳ Est. 2 | Ground | **Earthquake** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `ROOM` • Area | Supremo (Ground): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #029 — Nidoran♀ → Nidorina → Nidoqueen — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #029 | **Nidoran♀** | Est. 1 | Poison | **Poison Fang** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Poison): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #030 | **Nidorina** | ↳ Est. 2 | Poison | **Poison Fang** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Poison): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #031 | **Nidoqueen** | ↳↳ Est. 3 | Poison / Ground | **Earthquake** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `ROOM` • Area | Supremo (Ground): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #032 — Nidoran♂ → Nidorino → Nidoking — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #032 | **Nidoran♂** | Est. 1 | Poison | **Poison Jab** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 80 | `TWO_TILES` • Dash | Supremo (Poison): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #033 | **Nidorino** | ↳ Est. 2 | Poison | **Poison Jab** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 80 | `TWO_TILES` • Dash | Supremo (Poison): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #034 | **Nidoking** | ↳↳ Est. 3 | Poison / Ground | **Poison Jab** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 110 | `TWO_TILES` • Dash | Supremo (Poison): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #035 — Cleffa → Clefairy → Clefable — ✅ Coerente (Cura Aliado)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #173 | **Cleffa** | Est. 1 | Fairy | **Wish** | ⭐ Curada | Cura Aliado | Aliado Ferido (`best_heal_ally`) | 110 | `ALLIES` • Cura Aliado | Cura o aliado mais necessitado em 40% do HP máx. |
| #035 | **Clefairy** | ↳ Est. 2 | Fairy | **Wish** | ⭐ Curada | Cura Aliado | Aliado Ferido (`best_heal_ally`) | 110 | `ALLIES` • Cura Aliado | Cura o aliado mais necessitado em 40% do HP máx. |
| #036 | **Clefable** | ↳↳ Est. 3 | Fairy | **Wish** | ⭐ Curada | Cura Aliado | Aliado Ferido (`best_heal_ally`) | 110 | `ALLIES` • Cura Aliado | Cura o aliado mais necessitado em 40% do HP máx. |

### #037 — Vulpix → Ninetales — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #037 | **Vulpix** | Est. 1 | Fire | **Flamethrower** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Supremo (Fire): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #038 | **Ninetales** | ↳ Est. 2 | Fire | **Heat Wave** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `ROOM` • Area | Supremo (Fire): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #039 — Igglybuff → Jigglypuff → Wigglytuff — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #174 | **Igglybuff** | Est. 1 | Normal / Fairy | **Hyper Voice** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `ROOM` • Area | Supremo (Normal): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #039 | **Jigglypuff** | ↳ Est. 2 | Normal / Fairy | **Hyper Voice** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `ROOM` • Area | Supremo (Normal): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |
| #040 | **Wigglytuff** | ↳↳ Est. 3 | Normal / Fairy | **Hyper Voice** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `ROOM` • Area | Supremo (Normal): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #041 — Zubat → Golbat → Crobat — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #041 | **Zubat** | Est. 1 | Poison / Flying | **Poison Fang** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Poison): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #042 | **Golbat** | ↳ Est. 2 | Poison / Flying | **Poison Fang** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Poison): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #169 | **Crobat** | ↳↳ Est. 3 | Poison / Flying | **Cross Poison** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Poison): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #043 — Oddish + 3 evoluções (Ramificada) — ⚠️ Papéis mistos (Dano / Clima)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #043 | **Oddish** | Est. 1 | Grass / Poison | **Acid** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Supremo (Poison): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #044 | **Gloom** | ↳ Est. 2 | Grass / Poison | **Sludge Bomb** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `STRAIGHT_LINE` • Throw | Supremo (Poison): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |
| #045 | **Vileplume** | ↳↳ Est. 3 | Grass / Poison | **Sludge Wave** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `ROOM` • Area | Supremo (Poison): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |
| #182 | **Bellossom** | ↳↳ Est. 3 | Grass | **Sunny Day** | ⭐ Curada | Clima | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Invoca Sol Forte na arena por 25s (+50% Fogo, -50% Água). |

### #046 — Paras → Parasect — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #046 | **Paras** | Est. 1 | Bug / Grass | **X-Scissor** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Bug): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #047 | **Parasect** | ↳ Est. 2 | Bug / Grass | **X-Scissor** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Bug): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #048 — Venonat → Venomoth — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #048 | **Venonat** | Est. 1 | Bug / Poison | **Poison Fang** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Poison): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #049 | **Venomoth** | ↳ Est. 2 | Bug / Poison | **Bug Buzz** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `AROUND` • Area | Supremo (Bug): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #050 — Diglett → Dugtrio — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #050 | **Diglett** | Est. 1 | Ground | **Bulldoze** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `AROUND` • Area | Supremo (Ground): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #051 | **Dugtrio** | ↳ Est. 2 | Ground | **Magnitude** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `ROOM` • Area | Supremo (Ground): sorteia Magnitude 4–10 em área (+105% + Área Ampliada), acerto garantido e acerta quem cavou (Dig) 2×. |

### #052 — Meowth → Persian — ✅ Coerente (Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #052 | **Meowth** | Est. 1 | Normal | **Nasty Plot** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Plano sombrio: ganha SpA +2. |
| #053 | **Persian** | ↳ Est. 2 | Normal | **Nasty Plot** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Plano sombrio: ganha SpA +2. |

### #054 — Psyduck → Golduck — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #054 | **Psyduck** | Est. 1 | Water | **Water Pulse** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Supremo (Water): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #055 | **Golduck** | ↳ Est. 2 | Water | **Hydro Pump** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `STRAIGHT_LINE` • Projectile | Supremo (Water): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #056 — Mankey → Primeape — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #056 | **Mankey** | Est. 1 | Fighting | **Karate Chop** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Fighting): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #057 | **Primeape** | ↳ Est. 2 | Fighting | **Reversal** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 110 | `TWO_TILES` • Dash | Supremo (Fighting): escala até 150 inverso ao HP restante (+105% + Área Ampliada), acerto garantido. |

### #058 — Growlithe → Arcanine — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #058 | **Growlithe** | Est. 1 | Fire | **Heat Wave** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `ROOM` • Area | Supremo (Fire): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #059 | **Arcanine** | ↳ Est. 2 | Fire | **Flare Blitz** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 120 | `STRAIGHT_LINE` • Dash | Supremo (Fire): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #060 — Poliwag + 3 evoluções (Ramificada) — ⚠️ Papéis mistos (Dano / Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #060 | **Poliwag** | Est. 1 | Water | **Dive** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Water): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #061 | **Poliwhirl** | ↳ Est. 2 | Water | **Belly Drum** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 110 | `SELF` • Próprio | Sacrifica 25% HP atual e ganha ATK +4! |
| #062 | **Poliwrath** | ↳↳ Est. 3 | Water / Fighting | **Belly Drum** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 110 | `SELF` • Próprio | Sacrifica 25% HP atual e ganha ATK +4! |
| #186 | **Politoed** | ↳↳ Est. 3 | Water | **Surf** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `STRAIGHT_LINE` • Wave | Supremo (Water): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #063 — Abra → Kadabra → Alakazam — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #063 | **Abra** | Est. 1 | Psychic | **Confusion** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Offset | Supremo (Psychic): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #064 | **Kadabra** | ↳ Est. 2 | Psychic | **Psybeam** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `STRAIGHT_LINE` • Projectile | Supremo (Psychic): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |
| #065 | **Alakazam** | ↳↳ Est. 3 | Psychic | **Psychic** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `STRAIGHT_LINE` • Offset | Supremo (Psychic): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #066 — Machop → Machoke → Machamp — ✅ Coerente (Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #066 | **Machop** | Est. 1 | Fighting | **Bulk Up** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Encorpa os músculos: ganha ATK +1 e DEF +1. |
| #067 | **Machoke** | ↳ Est. 2 | Fighting | **Bulk Up** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Encorpa os músculos: ganha ATK +1 e DEF +1. |
| #068 | **Machamp** | ↳↳ Est. 3 | Fighting | **Bulk Up** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Encorpa os músculos: ganha ATK +1 e DEF +1. |

### #069 — Bellsprout → Weepinbell → Victreebel — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #069 | **Bellsprout** | Est. 1 | Grass / Poison | **Razor Leaf** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Supremo (Grass): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #070 | **Weepinbell** | ↳ Est. 2 | Grass / Poison | **Razor Leaf** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Supremo (Grass): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #071 | **Victreebel** | ↳↳ Est. 3 | Grass / Poison | **Leaf Blade** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Grass): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #072 — Tentacool → Tentacruel — ✅ Coerente (Status/Debuff)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #072 | **Tentacool** | Est. 1 | Water / Poison | **Screech** | ⚙️ Auto | Status/Debuff | Maior HP (Range) (`highest_hp`) | 80 | `STRAIGHT_LINE` • Projectile | Grito agudo no maior HP: aplica DEF -2 em área. |
| #073 | **Tentacruel** | ↳ Est. 2 | Water / Poison | **Toxic** | ⭐ Curada | Status/Debuff | Maior HP (Range) (`highest_hp`) | 80 | `TWO_TILES` • Throw | Aplica Envenenamento Grave (TOX) ao redor do inimigo de maior HP na range. |

### #074 — Geodude → Graveler → Golem — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #074 | **Geodude** | Est. 1 | Rock / Ground | **Rock Blast** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Supremo (Rock): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #075 | **Graveler** | ↳ Est. 2 | Rock / Ground | **Stone Edge** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `TWO_TILES` • Offset | Supremo (Rock): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |
| #076 | **Golem** | ↳↳ Est. 3 | Rock / Ground | **Earthquake** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `ROOM` • Area | Supremo (Ground): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #077 — Ponyta → Rapidash — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #077 | **Ponyta** | Est. 1 | Fire | **Flame Wheel** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 80 | `TWO_TILES` • Dash | Supremo (Fire): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #078 | **Rapidash** | ↳ Est. 2 | Fire | **Flare Blitz** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 100 | `STRAIGHT_LINE` • Dash | Supremo (Fire): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #079 — Slowpoke + 2 evoluções (Ramificada) — ⚠️ Papéis mistos (Cura Aliado / Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #079 | **Slowpoke** | Est. 1 | Water / Psychic | **Heal Pulse** | ⚙️ Auto | Cura Aliado | Aliado Ferido (`best_heal_ally`) | 100 | `ALLIES` • Cura Aliado | Cura o aliado mais necessitado em 36% do HP máx. |
| #080 | **Slowbro** | ↳ Est. 2 | Water / Psychic | **Calm Mind** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Foco absoluto: ganha SpA +1 e SpD +1. |
| #199 | **Slowking** | ↳ Est. 2 | Water / Psychic | **Heal Pulse** | ⚙️ Auto | Cura Aliado | Aliado Ferido (`best_heal_ally`) | 100 | `ALLIES` • Cura Aliado | Cura o aliado mais necessitado em 36% do HP máx. |

### #081 — Magnemite → Magneton → Magnezone — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #081 | **Magnemite** | Est. 1 | Electric / Steel | **Flash Cannon** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Supremo (Steel): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #082 | **Magneton** | ↳ Est. 2 | Electric / Steel | **Discharge** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `ROOM` • Area | Supremo (Electric): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |
| #462 | **Magnezone** | ↳↳ Est. 3 | Electric / Steel | **Thunder** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `STRAIGHT_LINE` • Throw | Supremo (Electric): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #083 — Farfetch'd *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #083 | **Farfetch'd** | Único | Normal / Flying | **Brave Bird** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 100 | `STRAIGHT_LINE` • Dash | Supremo (Flying): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #084 — Doduo → Dodrio — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #084 | **Doduo** | Est. 1 | Normal / Flying | **Drill Peck** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 80 | `STRAIGHT_LINE` • Dash | Supremo (Flying): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #085 | **Dodrio** | ↳ Est. 2 | Normal / Flying | **Drill Peck** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 100 | `STRAIGHT_LINE` • Dash | Supremo (Flying): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #086 — Seel → Dewgong — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #086 | **Seel** | Est. 1 | Water | **Aqua Tail** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Water): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #087 | **Dewgong** | ↳ Est. 2 | Water / Ice | **Sheer Cold** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 140 | `AROUND` • Area | Golpe OHKO (Ice): 30% de acerto (custo alto) para nocaute instantâneo; bloqueado por Sturdy e causa 20% do HP máx contra Bosses. |

### #088 — Grimer → Muk — ✅ Coerente (Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #088 | **Grimer** | Est. 1 | Poison | **Acid Armor** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Corpo fluido: ganha DEF +2. |
| #089 | **Muk** | ↳ Est. 2 | Poison | **Acid Armor** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Corpo fluido: ganha DEF +2. |

### #090 — Shellder → Cloyster — ✅ Coerente (Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #090 | **Shellder** | Est. 1 | Water | **Shell Smash** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 110 | `SELF` • Próprio | Quebra a casca: ATK/SpA/SPE +2, DEF/SpD -1. |
| #091 | **Cloyster** | ↳ Est. 2 | Water / Ice | **Shell Smash** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 110 | `SELF` • Próprio | Quebra a casca: ATK/SpA/SPE +2, DEF/SpD -1. |

### #092 — Gastly → Haunter → Gengar — ✅ Coerente (Status/Debuff)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #092 | **Gastly** | Est. 1 | Ghost / Poison | **Hypnosis** | ⭐ Curada | Status/Debuff | Mais Próximo (`nearest`) | 90 | `STRAIGHT_LINE` • Projectile | Induz Sono profundo (SLP) por 2.2s no alvo. |
| #093 | **Haunter** | ↳ Est. 2 | Ghost / Poison | **Hypnosis** | ⭐ Curada | Status/Debuff | Mais Próximo (`nearest`) | 90 | `STRAIGHT_LINE` • Projectile | Induz Sono profundo (SLP) por 2.2s no alvo. |
| #094 | **Gengar** | ↳↳ Est. 3 | Ghost / Poison | **Hypnosis** | ⭐ Curada | Status/Debuff | Mais Próximo (`nearest`) | 90 | `STRAIGHT_LINE` • Projectile | Induz Sono profundo (SLP) por 2.2s no alvo. |

### #095 — Onix → Steelix — ✅ Coerente (Clima)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #095 | **Onix** | Est. 1 | Rock / Ground | **Sandstorm** | ⚙️ Auto | Clima | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Invoca Tempestade de Areia por 25s (+50% SpD Rock e dano por tick). |
| #208 | **Steelix** | ↳ Est. 2 | Steel / Ground | **Sandstorm** | ⚙️ Auto | Clima | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Invoca Tempestade de Areia por 25s (+50% SpD Rock e dano por tick). |

### #096 — Drowzee → Hypno — ✅ Coerente (Status/Debuff)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #096 | **Drowzee** | Est. 1 | Psychic | **Hypnosis** | ⭐ Curada | Status/Debuff | Mais Próximo (`nearest`) | 90 | `STRAIGHT_LINE` • Projectile | Induz Sono profundo (SLP) por 2.2s no alvo. |
| #097 | **Hypno** | ↳ Est. 2 | Psychic | **Hypnosis** | ⭐ Curada | Status/Debuff | Mais Próximo (`nearest`) | 90 | `STRAIGHT_LINE` • Projectile | Induz Sono profundo (SLP) por 2.2s no alvo. |

### #098 — Krabby → Kingler — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #098 | **Krabby** | Est. 1 | Water | **Crabhammer** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Water): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #099 | **Kingler** | ↳ Est. 2 | Water | **Crabhammer** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 120 | `IN_FRONT` • Attack | Supremo (Water): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #100 — Voltorb → Electrode — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #100 | **Voltorb** | Est. 1 | Electric | **Discharge** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `ROOM` • Area | Supremo (Electric): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #101 | **Electrode** | ↳ Est. 2 | Electric | **Discharge** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `ROOM` • Area | Supremo (Electric): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #102 — Exeggcute → Exeggutor — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #102 | **Exeggcute** | Est. 1 | Grass / Psychic | **Extrasensory** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Throw | Supremo (Psychic): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #103 | **Exeggutor** | ↳ Est. 2 | Grass / Psychic | **Solar Beam** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 120 | `SPECIAL` • WaveMotion | Supremo (Grass): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #104 — Cubone → Marowak — ✅ Coerente (Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #104 | **Cubone** | Est. 1 | Ground | **Swords Dance** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Dança feroz: ganha ATK +2. |
| #105 | **Marowak** | ↳ Est. 2 | Ground | **Swords Dance** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Dança feroz: ganha ATK +2. |

### #106 — Tyrogue + 3 evoluções (Ramificada) — ⚠️ Papéis mistos (Buff Time / Dano / Proteção)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #236 | **Tyrogue** | Est. 1 | Fighting | **Helping Hand** | ⚙️ Auto | Buff Time | Aliado Mais Forte (`strongest_ally`) | 80 | `AURA (3t)` • Buff Time | Incentiva o aliado mais forte em até 3 tiles (ATK +2, SpA +2; falha sem aliado). |
| #106 | **Hitmonlee** | ↳ Est. 2 | Fighting | **Close Combat** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 120 | `IN_FRONT` • Attack | Supremo (Fighting): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |
| #107 | **Hitmonchan** | ↳ Est. 2 | Fighting | **Sky Uppercut** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Fighting): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |
| #237 | **Hitmontop** | ↳ Est. 2 | Fighting | **Detect** | ⚙️ Auto | Proteção | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Prevê todos os golpes e fica invulnerável por 2.2s! |

### #108 — Lickitung → Lickilicky — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #108 | **Lickitung** | Est. 1 | Normal | **Hyper Beam** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 90 | `SPECIAL` • WaveMotion | Supremo (Normal): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #463 | **Lickilicky** | ↳ Est. 2 | Normal | **Body Slam** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `IN_FRONT` • Attack | Supremo (Normal): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #109 — Koffing → Weezing — ✅ Coerente (Status/Debuff)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #109 | **Koffing** | Est. 1 | Poison | **Will-O-Wisp** | ⭐ Curada | Status/Debuff | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Aplica Queimadura (BRN) nos inimigos próximos. |
| #110 | **Weezing** | ↳ Est. 2 | Poison | **Will-O-Wisp** | ⭐ Curada | Status/Debuff | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Aplica Queimadura (BRN) nos inimigos próximos. |

### #111 — Rhyhorn → Rhydon → Rhyperior — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #111 | **Rhyhorn** | Est. 1 | Ground / Rock | **Earthquake** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `ROOM` • Area | Supremo (Ground): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #112 | **Rhydon** | ↳ Est. 2 | Ground / Rock | **Earthquake** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `ROOM` • Area | Supremo (Ground): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |
| #464 | **Rhyperior** | ↳↳ Est. 3 | Ground / Rock | **Rock Wrecker** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 120 | `STRAIGHT_LINE` • Projectile | Supremo (Rock): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #113 — Happiny → Chansey → Blissey — ✅ Coerente (Cura Aliado)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #440 | **Happiny** | Est. 1 | Normal | **Heal Bell** | ⚙️ Auto | Cura Aliado | Aliados Próximos (`nearby_allies`) | 90 | `AURA (4t)` • Cura Aliados | Toca o sino: cura aliados em até 4 tiles em 22% do HP máx. e limpa status. |
| #113 | **Chansey** | ↳ Est. 2 | Normal | **Soft-Boiled** | ⭐ Curada | Cura Aliado | Aliado Ferido (`best_heal_ally`) | 110 | `ALLIES` • Cura Aliado | Cura o aliado mais necessitado em 42% do HP máx. |
| #242 | **Blissey** | ↳↳ Est. 3 | Normal | **Soft-Boiled** | ⭐ Curada | Cura Aliado | Aliado Ferido (`best_heal_ally`) | 110 | `ALLIES` • Cura Aliado | Cura o aliado mais necessitado em 42% do HP máx. |

### #114 — Tangela → Tangrowth — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #114 | **Tangela** | Est. 1 | Grass | **Giga Drain** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `TWO_TILES` • Projectile | Supremo (Grass): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #465 | **Tangrowth** | ↳ Est. 2 | Grass | **Energy Ball** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `STRAIGHT_LINE` • Projectile | Supremo (Grass): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #115 — Kangaskhan *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #115 | **Kangaskhan** | Único | Normal | **Body Slam** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Normal): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #116 — Horsea → Seadra → Kingdra — ✅ Coerente (Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #116 | **Horsea** | Est. 1 | Water | **Dragon Dance** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 100 | `SELF` • Próprio | Dança mística: ganha ATK +1 e SPE +1. |
| #117 | **Seadra** | ↳ Est. 2 | Water | **Dragon Dance** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 100 | `SELF` • Próprio | Dança mística: ganha ATK +1 e SPE +1. |
| #230 | **Kingdra** | ↳↳ Est. 3 | Water / Dragon | **Dragon Dance** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 100 | `SELF` • Próprio | Dança mística: ganha ATK +1 e SPE +1. |

### #118 — Goldeen → Seaking — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #118 | **Goldeen** | Est. 1 | Water | **Waterfall** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 80 | `STRAIGHT_LINE` • Dash | Supremo (Water): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #119 | **Seaking** | ↳ Est. 2 | Water | **Horn Drill** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 140 | `TWO_TILES` • Dash | Golpe OHKO (Normal): 30% de acerto (custo alto) para nocaute instantâneo; bloqueado por Sturdy e causa 20% do HP máx contra Bosses. |

### #120 — Staryu → Starmie — ✅ Coerente (Cura Própria)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #120 | **Staryu** | Est. 1 | Water | **Recover** | ⚙️ Auto | Cura Própria | Próprio Pokémon (`self`) | 110 | `SELF` • Próprio | Recupera 48% do próprio HP máximo. |
| #121 | **Starmie** | ↳ Est. 2 | Water / Psychic | **Recover** | ⭐ Curada | Cura Própria | Próprio Pokémon (`self`) | 110 | `SELF` • Próprio | Recupera 48% do próprio HP máximo. |

### #122 — Mime Jr. → Mr. Mime — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #439 | **Mime Jr.** | Est. 1 | Psychic / Fairy | **Psychic** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Offset | Supremo (Psychic): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #122 | **Mr. Mime** | ↳ Est. 2 | Psychic / Fairy | **Psychic** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `STRAIGHT_LINE` • Offset | Supremo (Psychic): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #123 — Scyther → Scizor — ✅ Coerente (Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #123 | **Scyther** | Est. 1 | Bug / Flying | **Swords Dance** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Dança feroz: ganha ATK +2. |
| #212 | **Scizor** | ↳ Est. 2 | Bug / Steel | **Swords Dance** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Dança feroz: ganha ATK +2. |

### #124 — Smoochum → Jynx — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #238 | **Smoochum** | Est. 1 | Ice / Psychic | **Psychic** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Offset | Supremo (Psychic): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #124 | **Jynx** | ↳ Est. 2 | Ice / Psychic | **Blizzard** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `ROOM` • Area | Supremo (Ice): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #125 — Elekid → Electabuzz → Electivire — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #239 | **Elekid** | Est. 1 | Electric | **Thunderbolt** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `TWO_TILES_CORNERS` • Projectile | Supremo (Electric): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #125 | **Electabuzz** | ↳ Est. 2 | Electric | **Thunder** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `STRAIGHT_LINE` • Throw | Supremo (Electric): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |
| #466 | **Electivire** | ↳↳ Est. 3 | Electric | **Wild Charge** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 110 | `STRAIGHT_LINE` • Dash | Supremo (Electric): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #126 — Magby → Magmar → Magmortar — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #240 | **Magby** | Est. 1 | Fire | **Fire Punch** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Fire): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #126 | **Magmar** | ↳ Est. 2 | Fire | **Fire Blast** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `TWO_TILES_CORNERS` • Projectile | Supremo (Fire): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |
| #467 | **Magmortar** | ↳↳ Est. 3 | Fire | **Overheat** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 120 | `AROUND` • Area | Supremo (Fire): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #127 — Pinsir *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #127 | **Pinsir** | Único | Bug | **Guillotine** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 140 | `IN_FRONT` • Attack | Golpe OHKO (Normal): 30% de acerto (custo alto) para nocaute instantâneo; bloqueado por Sturdy e causa 20% do HP máx contra Bosses. |

### #128 — Tauros *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #128 | **Tauros** | Único | Normal | **Body Slam** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `IN_FRONT` • Attack | Supremo (Normal): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #129 — Magikarp → Gyarados — ✅ Coerente (Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #129 | **Magikarp** | Est. 1 | Water | **Splash** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 60 | `SELF` • Próprio | Pula sem parar na arena... Mas nada aconteceu! (Clássico meme) |
| #130 | **Gyarados** | ↳ Est. 2 | Water / Flying | **Dragon Dance** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 100 | `SELF` • Próprio | Dança mística: ganha ATK +1 e SPE +1. |

### #131 — Lapras *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #131 | **Lapras** | Único | Water / Ice | **Hail** | ⭐ Curada | Clima | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Invoca Granizo por 25s (dano por tick em não-Ice e ativa Ice Body). |

### #132 — Ditto *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #132 | **Ditto** | Único | Normal | **Transform** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 70 | `SELF` • Próprio | Ao chegar em alcance melee (1 tile), transforma-se no inimigo, copiando espécie, stats (exceto HP), golpe básico e Ultimate! |

### #133 — Eevee + 7 evoluções (Ramificada) — ⚠️ Papéis mistos (Status/Debuff / Cura Aliado / Dano / Cura Própria)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #133 | **Eevee** | Est. 1 | Normal | **Charm** | ⚙️ Auto | Status/Debuff | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Charme cativante: reduz ATK do alvo em -2. |
| #134 | **Vaporeon** | ↳ Est. 2 | Water | **Wish** | ⭐ Curada | Cura Aliado | Aliado Ferido (`best_heal_ally`) | 110 | `ALLIES` • Cura Aliado | Cura o aliado mais necessitado em 40% do HP máx. |
| #135 | **Jolteon** | ↳ Est. 2 | Electric | **Discharge** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `ROOM` • Area | Supremo (Electric): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |
| #136 | **Flareon** | ↳ Est. 2 | Fire | **Flare Blitz** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 110 | `STRAIGHT_LINE` • Dash | Supremo (Fire): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |
| #196 | **Espeon** | ↳ Est. 2 | Psychic | **Morning Sun** | ⭐ Curada | Cura Própria | Próprio Pokémon (`self`) | 100 | `SELF` • Próprio | Recupera 42% do próprio HP máx. (60% sob Sol Forte). |
| #197 | **Umbreon** | ↳ Est. 2 | Dark | **Moonlight** | ⭐ Curada | Cura Própria | Próprio Pokémon (`self`) | 100 | `SELF` • Próprio | Recupera 42% do próprio HP máx. (60% sob Sol Forte). |
| #470 | **Leafeon** | ↳ Est. 2 | Grass | **Leaf Blade** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Grass): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |
| #471 | **Glaceon** | ↳ Est. 2 | Ice | **Blizzard** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `ROOM` • Area | Supremo (Ice): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #137 — Porygon → Porygon2 → Porygon-Z — ⚠️ Papéis mistos (Dano / Cura Própria)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #137 | **Porygon** | Est. 1 | Normal | **Tri Attack** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Supremo (Normal): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #233 | **Porygon2** | ↳ Est. 2 | Normal | **Recover** | ⭐ Curada | Cura Própria | Próprio Pokémon (`self`) | 110 | `SELF` • Próprio | Recupera 48% do próprio HP máximo. |
| #474 | **Porygon-Z** | ↳↳ Est. 3 | Normal | **Tri Attack** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `STRAIGHT_LINE` • Projectile | Supremo (Normal): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #138 — Omanyte → Omastar — ✅ Coerente (Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #138 | **Omanyte** | Est. 1 | Rock / Water | **Shell Smash** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 110 | `SELF` • Próprio | Quebra a casca: ATK/SpA/SPE +2, DEF/SpD -1. |
| #139 | **Omastar** | ↳ Est. 2 | Rock / Water | **Shell Smash** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 110 | `SELF` • Próprio | Quebra a casca: ATK/SpA/SPE +2, DEF/SpD -1. |

### #140 — Kabuto → Kabutops — ✅ Coerente (Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #140 | **Kabuto** | Est. 1 | Rock / Water | **Harden** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 70 | `SELF` • Próprio | Endurece a carapaça: ganha DEF +1. |
| #141 | **Kabutops** | ↳ Est. 2 | Rock / Water | **Swords Dance** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Dança feroz: ganha ATK +2. |

### #142 — Aerodactyl *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #142 | **Aerodactyl** | Único | Rock / Flying | **Stone Edge** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `TWO_TILES` • Offset | Supremo (Rock): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #143 — Munchlax → Snorlax — ✅ Coerente (Cura Própria)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #446 | **Munchlax** | Est. 1 | Normal | **Rest** | ⭐ Curada | Cura Própria | Próprio Pokémon (`self`) | 110 | `SELF` • Próprio | Cura 75% HP máx. e limpa status, dormindo por 1.4s. |
| #143 | **Snorlax** | ↳ Est. 2 | Normal | **Rest** | ⭐ Curada | Cura Própria | Próprio Pokémon (`self`) | 110 | `SELF` • Próprio | Cura 75% HP máx. e limpa status, dormindo por 1.4s. |

### #144 — Articuno *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #144 | **Articuno** | Único | Ice / Flying | **Blizzard** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 120 | `ROOM` • Area | Supremo (Ice): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #145 — Zapdos *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #145 | **Zapdos** | Único | Electric / Flying | **Thunder** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 120 | `STRAIGHT_LINE` • Throw | Supremo (Electric): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #146 — Moltres *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #146 | **Moltres** | Único | Fire / Flying | **Heat Wave** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 120 | `ROOM` • Area | Supremo (Fire): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #147 — Dratini → Dragonair → Dragonite — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #147 | **Dratini** | Est. 1 | Dragon | **Dragon Tail** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Dragon): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #148 | **Dragonair** | ↳ Est. 2 | Dragon | **Dragon Rush** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 100 | `STRAIGHT_LINE` • Dash | Supremo (Dragon): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |
| #149 | **Dragonite** | ↳↳ Est. 3 | Dragon / Flying | **Outrage** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 120 | `IN_FRONT` • Attack | Supremo (Dragon): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #150 — Mewtwo *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #150 | **Mewtwo** | Único | Psychic | **Psystrike** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 130 | `AROUND` • Area | Supremo (Psychic): +130% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #151 — Mew *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #151 | **Mew** | Único | Psychic | **Psychic** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 120 | `STRAIGHT_LINE` • Offset | Supremo (Psychic): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

## Geração II — Johto (Famílias iniciadas entre #152 e #251)

### #152 — Chikorita → Bayleef → Meganium — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #152 | **Chikorita** | Est. 1 | Grass | **Razor Leaf** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Supremo (Grass): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #153 | **Bayleef** | ↳ Est. 2 | Grass | **Energy Ball** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `STRAIGHT_LINE` • Projectile | Supremo (Grass): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |
| #154 | **Meganium** | ↳↳ Est. 3 | Grass | **Frenzy Plant** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 120 | `ROOM` • Area | Supremo (Grass): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #155 — Cyndaquil → Quilava → Typhlosion — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #155 | **Cyndaquil** | Est. 1 | Fire | **Flame Burst** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Supremo (Fire): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #156 | **Quilava** | ↳ Est. 2 | Fire | **Flamethrower** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `STRAIGHT_LINE` • Projectile | Supremo (Fire): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |
| #157 | **Typhlosion** | ↳↳ Est. 3 | Fire | **Eruption** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 130 | `AROUND` • Area | Supremo (Fire): +130% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #158 — Totodile → Croconaw → Feraligatr — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #158 | **Totodile** | Est. 1 | Water | **Waterfall** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 80 | `STRAIGHT_LINE` • Dash | Supremo (Water): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #159 | **Croconaw** | ↳ Est. 2 | Water | **Aqua Tail** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Water): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |
| #160 | **Feraligatr** | ↳↳ Est. 3 | Water | **Aqua Tail** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `IN_FRONT` • Attack | Supremo (Water): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #161 — Sentret → Furret — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #161 | **Sentret** | Est. 1 | Normal | **Slam** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Normal): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #162 | **Furret** | ↳ Est. 2 | Normal | **Body Slam** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Normal): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #163 — Hoothoot → Noctowl — ✅ Coerente (Cura Própria)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #163 | **Hoothoot** | Est. 1 | Normal / Flying | **Roost** | ⚙️ Auto | Cura Própria | Próprio Pokémon (`self`) | 100 | `SELF` • Próprio | Pousa e recupera 45% do próprio HP máximo. |
| #164 | **Noctowl** | ↳ Est. 2 | Normal / Flying | **Roost** | ⚙️ Auto | Cura Própria | Próprio Pokémon (`self`) | 100 | `SELF` • Próprio | Pousa e recupera 45% do próprio HP máximo. |

### #165 — Ledyba → Ledian — ✅ Coerente (Buff Time)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #165 | **Ledyba** | Est. 1 | Bug / Flying | **Safeguard** | ⚙️ Auto | Buff Time | Aliados Próximos (`nearby_allies`) | 80 | `AURA (3t)` • Buff Time | Limpa status e concede SpD +1 em você e aliados em até 3 tiles. |
| #166 | **Ledian** | ↳ Est. 2 | Bug / Flying | **Tailwind** | ⭐ Curada | Buff Time | Aliados Próximos (`nearby_allies`) | 90 | `AURA (4t)` • Buff Time | Vento favorável: você e aliados em até 4 tiles ganham SPE +1. |

### #167 — Spinarak → Ariados — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #167 | **Spinarak** | Est. 1 | Bug / Poison | **Cross Poison** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Poison): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #168 | **Ariados** | ↳ Est. 2 | Bug / Poison | **Cross Poison** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Poison): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #170 — Chinchou → Lanturn — ✅ Coerente (Status/Debuff)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #170 | **Chinchou** | Est. 1 | Water / Electric | **Confuse Ray** | ⚙️ Auto | Status/Debuff | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Raio fantasma que confunde os inimigos próximos. |
| #171 | **Lanturn** | ↳ Est. 2 | Water / Electric | **Confuse Ray** | ⚙️ Auto | Status/Debuff | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Raio fantasma que confunde os inimigos próximos. |

### #175 — Togepi → Togetic → Togekiss — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #175 | **Togepi** | Est. 1 | Fairy | **Fairy Wind** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `ROOM` • Area | Supremo (Fairy): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #176 | **Togetic** | ↳ Est. 2 | Fairy / Flying | **Dazzling Gleam** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `AROUND` • Area | Supremo (Fairy): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |
| #468 | **Togekiss** | ↳↳ Est. 3 | Fairy / Flying | **Air Slash** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `STRAIGHT_LINE` • Offset | Supremo (Flying): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #177 — Natu → Xatu — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #177 | **Natu** | Est. 1 | Psychic / Flying | **Psyshock** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `TWO_TILES` • Offset | Supremo (Psychic): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #178 | **Xatu** | ↳ Est. 2 | Psychic / Flying | **Future Sight** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `STRAIGHT_LINE` • Throw | Supremo (Psychic): prevê impacto após 2.4s (+105% + Área Ampliada), acerto garantido. |

### #179 — Mareep → Flaaffy → Ampharos — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #179 | **Mareep** | Est. 1 | Electric | **Discharge** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `ROOM` • Area | Supremo (Electric): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #180 | **Flaaffy** | ↳ Est. 2 | Electric | **Thunderbolt** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `TWO_TILES_CORNERS` • Projectile | Supremo (Electric): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |
| #181 | **Ampharos** | ↳↳ Est. 3 | Electric | **Discharge** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `ROOM` • Area | Supremo (Electric): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #183 — Azurill → Marill → Azumarill — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #298 | **Azurill** | Est. 1 | Normal / Fairy | **Body Slam** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Normal): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #183 | **Marill** | ↳ Est. 2 | Water / Fairy | **Aqua Tail** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 90 | `IN_FRONT` • Attack | Supremo (Water): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #184 | **Azumarill** | ↳↳ Est. 3 | Water / Fairy | **Play Rough** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `IN_FRONT` • Attack | Supremo (Fairy): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #185 — Bonsly → Sudowoodo — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #438 | **Bonsly** | Est. 1 | Rock | **Rock Slide** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `TWO_TILES` • Offset | Supremo (Rock): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #185 | **Sudowoodo** | ↳ Est. 2 | Rock | **Stone Edge** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 120 | `TWO_TILES` • Offset | Supremo (Rock): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #187 — Hoppip → Skiploom → Jumpluff — ✅ Coerente (Status/Debuff)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #187 | **Hoppip** | Est. 1 | Grass / Flying | **Cotton Spore** | ⚙️ Auto | Status/Debuff | Mais Próximo (`nearest`) | 80 | `ROOM` • Area | Nuvem de algodão: reduz SPE dos inimigos em -2. |
| #188 | **Skiploom** | ↳ Est. 2 | Grass / Flying | **Cotton Spore** | ⚙️ Auto | Status/Debuff | Mais Próximo (`nearest`) | 80 | `ROOM` • Area | Nuvem de algodão: reduz SPE dos inimigos em -2. |
| #189 | **Jumpluff** | ↳↳ Est. 3 | Grass / Flying | **Cotton Spore** | ⚙️ Auto | Status/Debuff | Mais Próximo (`nearest`) | 80 | `ROOM` • Area | Nuvem de algodão: reduz SPE dos inimigos em -2. |

### #190 — Aipom → Ambipom — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #190 | **Aipom** | Est. 1 | Normal | **Double Hit** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Normal): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #424 | **Ambipom** | ↳ Est. 2 | Normal | **Double Hit** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Normal): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #191 — Sunkern → Sunflora — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #191 | **Sunkern** | Est. 1 | Grass | **Giga Drain** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `TWO_TILES` • Projectile | Supremo (Grass): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #192 | **Sunflora** | ↳ Est. 2 | Grass | **Leaf Storm** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 120 | `STRAIGHT_LINE` • Projectile | Supremo (Grass): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #193 — Yanma → Yanmega — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #193 | **Yanma** | Est. 1 | Bug / Flying | **Bug Buzz** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `AROUND` • Area | Supremo (Bug): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #469 | **Yanmega** | ↳ Est. 2 | Bug / Flying | **Bug Buzz** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `AROUND` • Area | Supremo (Bug): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #194 — Wooper → Quagsire — ✅ Coerente (Clima)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #194 | **Wooper** | Est. 1 | Water / Ground | **Rain Dance** | ⚙️ Auto | Clima | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Invoca Chuva na arena por 25s (+50% Água, -50% Fogo). |
| #195 | **Quagsire** | ↳ Est. 2 | Water / Ground | **Rain Dance** | ⚙️ Auto | Clima | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Invoca Chuva na arena por 25s (+50% Água, -50% Fogo). |

### #198 — Murkrow → Honchkrow — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #198 | **Murkrow** | Est. 1 | Dark / Flying | **Foul Play** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Dark): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #430 | **Honchkrow** | ↳ Est. 2 | Dark / Flying | **Night Slash** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 100 | `TWO_TILES` • Dash | Supremo (Dark): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #200 — Misdreavus → Mismagius — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #200 | **Misdreavus** | Est. 1 | Ghost | **Shadow Ball** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Supremo (Ghost): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #429 | **Mismagius** | ↳ Est. 2 | Ghost | **Shadow Ball** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `STRAIGHT_LINE` • Projectile | Supremo (Ghost): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #201 — Unown *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #201 | **Unown** | Único | Psychic | **Hidden Power** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `TWO_TILES` • Projectile | Supremo (Normal): +45% de poder (Special), acerto garantido e efeito dobrado. |

### #202 — Wynaut → Wobbuffet — ✅ Coerente (Buff Time)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #360 | **Wynaut** | Est. 1 | Psychic | **Safeguard** | ⚙️ Auto | Buff Time | Aliados Próximos (`nearby_allies`) | 80 | `AURA (3t)` • Buff Time | Limpa status e concede SpD +1 em você e aliados em até 3 tiles. |
| #202 | **Wobbuffet** | ↳ Est. 2 | Psychic | **Safeguard** | ⚙️ Auto | Buff Time | Aliados Próximos (`nearby_allies`) | 80 | `AURA (3t)` • Buff Time | Limpa status e concede SpD +1 em você e aliados em até 3 tiles. |

### #203 — Girafarig *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #203 | **Girafarig** | Único | Normal / Psychic | **Psychic** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `STRAIGHT_LINE` • Offset | Supremo (Psychic): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #204 — Pineco → Forretress — ✅ Coerente (Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #204 | **Pineco** | Est. 1 | Bug | **Iron Defense** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Blindagem metálica: ganha DEF +2. |
| #205 | **Forretress** | ↳ Est. 2 | Bug / Steel | **Iron Defense** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Blindagem metálica: ganha DEF +2. |

### #206 — Dunsparce *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #206 | **Dunsparce** | Único | Normal | **Coil** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 100 | `SELF` • Próprio | Enrola-se para atacar: ATK +1, DEF +1 e ACC +1. |

### #207 — Gligar → Gliscor — ✅ Coerente (Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #207 | **Gligar** | Est. 1 | Ground / Flying | **Swords Dance** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Dança feroz: ganha ATK +2. |
| #472 | **Gliscor** | ↳ Est. 2 | Ground / Flying | **Swords Dance** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Dança feroz: ganha ATK +2. |

### #209 — Snubbull → Granbull — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #209 | **Snubbull** | Est. 1 | Fairy | **Play Rough** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Fairy): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #210 | **Granbull** | ↳ Est. 2 | Fairy | **Play Rough** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Fairy): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #211 — Qwilfish *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #211 | **Qwilfish** | Único | Water / Poison | **Aqua Tail** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Water): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #213 — Shuckle *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #213 | **Shuckle** | Único | Bug / Rock | **Toxic** | ⭐ Curada | Status/Debuff | Maior HP (Range) (`highest_hp`) | 80 | `TWO_TILES` • Throw | Aplica Envenenamento Grave (TOX) ao redor do inimigo de maior HP na range. |

### #214 — Heracross *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #214 | **Heracross** | Único | Bug / Fighting | **Megahorn** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 120 | `STRAIGHT_LINE` • Dash | Supremo (Bug): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #215 — Sneasel → Weavile — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #215 | **Sneasel** | Est. 1 | Dark / Ice | **Feint Attack** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Dark): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #461 | **Weavile** | ↳ Est. 2 | Dark / Ice | **Night Slash** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 100 | `TWO_TILES` • Dash | Supremo (Dark): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #216 — Teddiursa → Ursaring — ⚠️ Papéis mistos (Dano / Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #216 | **Teddiursa** | Est. 1 | Normal | **Slash** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Normal): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #217 | **Ursaring** | ↳ Est. 2 | Normal | **Bulk Up** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Encorpa os músculos: ganha ATK +1 e DEF +1. |

### #218 — Slugma → Magcargo — ✅ Coerente (Cura Própria)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #218 | **Slugma** | Est. 1 | Fire | **Recover** | ⚙️ Auto | Cura Própria | Próprio Pokémon (`self`) | 110 | `SELF` • Próprio | Recupera 48% do próprio HP máximo. |
| #219 | **Magcargo** | ↳ Est. 2 | Fire / Rock | **Recover** | ⚙️ Auto | Cura Própria | Próprio Pokémon (`self`) | 110 | `SELF` • Próprio | Recupera 48% do próprio HP máximo. |

### #220 — Swinub → Piloswine → Mamoswine — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #220 | **Swinub** | Est. 1 | Ice / Ground | **Earthquake** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `ROOM` • Area | Supremo (Ground): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #221 | **Piloswine** | ↳ Est. 2 | Ice / Ground | **Earthquake** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `ROOM` • Area | Supremo (Ground): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #473 | **Mamoswine** | ↳↳ Est. 3 | Ice / Ground | **Earthquake** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `ROOM` • Area | Supremo (Ground): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #222 — Corsola *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #222 | **Corsola** | Único | Water / Rock | **Iron Defense** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Blindagem metálica: ganha DEF +2. |

### #223 — Remoraid → Octillery — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #223 | **Remoraid** | Est. 1 | Water | **Octazooka** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Supremo (Water): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #224 | **Octillery** | ↳ Est. 2 | Water | **Hydro Pump** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `STRAIGHT_LINE` • Projectile | Supremo (Water): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #225 — Delibird *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #225 | **Delibird** | Único | Ice / Flying | **Bounce** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 100 | `STRAIGHT_LINE` • Dash | Supremo (Flying): salto semi-invulnerável aéreo (+75% + Área Ampliada) com 70% de chance de Paralisia. |

### #226 — Mantyke → Mantine — ✅ Coerente (Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #458 | **Mantyke** | Est. 1 | Water / Flying | **Agility** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Velocidade extrema: ganha SPE +2. |
| #226 | **Mantine** | ↳ Est. 2 | Water / Flying | **Agility** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Velocidade extrema: ganha SPE +2. |

### #227 — Skarmory *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #227 | **Skarmory** | Único | Steel / Flying | **Iron Defense** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Blindagem metálica: ganha DEF +2. |

### #228 — Houndour → Houndoom — ✅ Coerente (Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #228 | **Houndour** | Est. 1 | Dark / Fire | **Nasty Plot** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Plano sombrio: ganha SpA +2. |
| #229 | **Houndoom** | ↳ Est. 2 | Dark / Fire | **Nasty Plot** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Plano sombrio: ganha SpA +2. |

### #231 — Phanpy → Donphan — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #231 | **Phanpy** | Est. 1 | Ground | **Bulldoze** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `AROUND` • Area | Supremo (Ground): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #232 | **Donphan** | ↳ Est. 2 | Ground | **Earthquake** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `ROOM` • Area | Supremo (Ground): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #234 — Stantler *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #234 | **Stantler** | Único | Normal | **Take Down** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 100 | `STRAIGHT_LINE` • Dash | Supremo (Normal): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #235 — Smeargle *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #235 | **Smeargle** | Único | Normal | **Spore** | ⭐ Curada | Status/Debuff | Mais Próximo (`nearest`) | 110 | `ROOM` • Area | Esporos hipnóticos potentes: Sono (SLP) em área! |

### #241 — Miltank *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #241 | **Miltank** | Único | Normal | **Milk Drink** | ⭐ Curada | Cura Aliado | Aliado Ferido (`best_heal_ally`) | 100 | `ALLIES` • Cura Aliado | Cura o aliado mais necessitado em 38% do HP máx. |

### #243 — Raikou *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #243 | **Raikou** | Único | Electric | **Thunder** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 120 | `STRAIGHT_LINE` • Throw | Supremo (Electric): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #244 — Entei *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #244 | **Entei** | Único | Fire | **Sacred Fire** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 120 | `STRAIGHT_LINE` • Dash | Supremo (Fire): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #245 — Suicune *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #245 | **Suicune** | Único | Water | **Calm Mind** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Foco absoluto: ganha SpA +1 e SpD +1. |

### #246 — Larvitar → Pupitar → Tyranitar — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #246 | **Larvitar** | Est. 1 | Rock / Ground | **Rock Slide** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `TWO_TILES` • Offset | Supremo (Rock): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #247 | **Pupitar** | ↳ Est. 2 | Rock / Ground | **Crunch** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Dark): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |
| #248 | **Tyranitar** | ↳↳ Est. 3 | Rock / Dark | **Stone Edge** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 120 | `TWO_TILES` • Offset | Supremo (Rock): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #249 — Lugia *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #249 | **Lugia** | Único | Psychic / Flying | **Aeroblast** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 130 | `STRAIGHT_LINE` • Projectile | Supremo (Flying): +130% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #250 — Ho-Oh *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #250 | **Ho-Oh** | Único | Fire / Flying | **Sacred Fire** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 130 | `STRAIGHT_LINE` • Dash | Supremo (Fire): +130% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #251 — Celebi *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #251 | **Celebi** | Único | Psychic / Grass | **Heal Bell** | ⭐ Curada | Cura Aliado | Aliados Próximos (`nearby_allies`) | 90 | `AURA (4t)` • Cura Aliados | Toca o sino: cura aliados em até 4 tiles em 22% do HP máx. e limpa status. |

## Geração III — Hoenn (Famílias iniciadas entre #252 e #386)

### #252 — Treecko → Grovyle → Sceptile — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #252 | **Treecko** | Est. 1 | Grass | **Giga Drain** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `TWO_TILES` • Projectile | Supremo (Grass): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #253 | **Grovyle** | ↳ Est. 2 | Grass | **Energy Ball** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `STRAIGHT_LINE` • Projectile | Supremo (Grass): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |
| #254 | **Sceptile** | ↳↳ Est. 3 | Grass | **Leaf Storm** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 120 | `STRAIGHT_LINE` • Projectile | Supremo (Grass): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #255 — Torchic → Combusken → Blaziken — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #255 | **Torchic** | Est. 1 | Fire | **Flame Burst** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Supremo (Fire): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #256 | **Combusken** | ↳ Est. 2 | Fire / Fighting | **Sky Uppercut** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Fighting): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |
| #257 | **Blaziken** | ↳↳ Est. 3 | Fire / Fighting | **Flare Blitz** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 120 | `STRAIGHT_LINE` • Dash | Supremo (Fire): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #258 — Mudkip → Marshtomp → Swampert — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #258 | **Mudkip** | Est. 1 | Water | **Waterfall** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 80 | `STRAIGHT_LINE` • Dash | Supremo (Water): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #259 | **Marshtomp** | ↳ Est. 2 | Water / Ground | **Aqua Tail** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Water): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |
| #260 | **Swampert** | ↳↳ Est. 3 | Water / Ground | **Earthquake** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `ROOM` • Area | Supremo (Ground): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #261 — Poochyena → Mightyena — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #261 | **Poochyena** | Est. 1 | Dark | **Crunch** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Dark): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #262 | **Mightyena** | ↳ Est. 2 | Dark | **Crunch** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Dark): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #263 — Zigzagoon → Linoone — ✅ Coerente (Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #263 | **Zigzagoon** | Est. 1 | Normal | **Belly Drum** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 110 | `SELF` • Próprio | Sacrifica 25% HP atual e ganha ATK +4! |
| #264 | **Linoone** | ↳ Est. 2 | Normal | **Belly Drum** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 110 | `SELF` • Próprio | Sacrifica 25% HP atual e ganha ATK +4! |

### #265 — Wurmple + 4 evoluções (Ramificada) — ⚠️ Papéis mistos (Dano / Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #265 | **Wurmple** | Est. 1 | Bug | **Bug Bite** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Bug): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #266 | **Silcoon** | ↳ Est. 2 | Bug | **Harden** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 70 | `SELF` • Próprio | Endurece a carapaça: ganha DEF +1. |
| #267 | **Beautifly** | ↳↳ Est. 3 | Bug / Flying | **Bug Buzz** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `AROUND` • Area | Supremo (Bug): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |
| #268 | **Cascoon** | ↳ Est. 2 | Bug | **Harden** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 70 | `SELF` • Próprio | Endurece a carapaça: ganha DEF +1. |
| #269 | **Dustox** | ↳↳ Est. 3 | Bug / Poison | **Quiver Dance** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 110 | `SELF` • Próprio | Dança graciosa: ganha SpA +1, SpD +1 e SPE +1. |

### #270 — Lotad → Lombre → Ludicolo — ✅ Coerente (Clima)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #270 | **Lotad** | Est. 1 | Water / Grass | **Rain Dance** | ⭐ Curada | Clima | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Invoca Chuva na arena por 25s (+50% Água, -50% Fogo). |
| #271 | **Lombre** | ↳ Est. 2 | Water / Grass | **Rain Dance** | ⭐ Curada | Clima | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Invoca Chuva na arena por 25s (+50% Água, -50% Fogo). |
| #272 | **Ludicolo** | ↳↳ Est. 3 | Water / Grass | **Rain Dance** | ⭐ Curada | Clima | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Invoca Chuva na arena por 25s (+50% Água, -50% Fogo). |

### #273 — Seedot → Nuzleaf → Shiftry — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #273 | **Seedot** | Est. 1 | Grass | **Seed Bomb** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Throw | Supremo (Grass): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #274 | **Nuzleaf** | ↳ Est. 2 | Grass / Dark | **Leaf Blade** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Grass): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |
| #275 | **Shiftry** | ↳↳ Est. 3 | Grass / Dark | **Leaf Blade** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `IN_FRONT` • Attack | Supremo (Grass): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #276 — Taillow → Swellow — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #276 | **Taillow** | Est. 1 | Normal / Flying | **Aerial Ace** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 80 | `TWO_TILES` • Dash | Supremo (Flying): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #277 | **Swellow** | ↳ Est. 2 | Normal / Flying | **Brave Bird** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 100 | `STRAIGHT_LINE` • Dash | Supremo (Flying): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #278 — Wingull → Pelipper — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #278 | **Wingull** | Est. 1 | Water / Flying | **Air Slash** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Offset | Supremo (Flying): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #279 | **Pelipper** | ↳ Est. 2 | Water / Flying | **Hurricane** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `TWO_TILES` • Offset | Supremo (Flying): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #280 — Ralts + 3 evoluções (Ramificada) — ⚠️ Papéis mistos (Dano / Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #280 | **Ralts** | Est. 1 | Psychic / Fairy | **Psybeam** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Supremo (Psychic): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #281 | **Kirlia** | ↳ Est. 2 | Psychic / Fairy | **Psychic** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `STRAIGHT_LINE` • Offset | Supremo (Psychic): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |
| #282 | **Gardevoir** | ↳↳ Est. 3 | Psychic / Fairy | **Calm Mind** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Foco absoluto: ganha SpA +1 e SpD +1. |
| #475 | **Gallade** | ↳↳ Est. 3 | Psychic / Fighting | **Swords Dance** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Dança feroz: ganha ATK +2. |

### #283 — Surskit → Masquerain — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #283 | **Surskit** | Est. 1 | Bug / Water | **Bubble Beam** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Supremo (Water): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #284 | **Masquerain** | ↳ Est. 2 | Bug / Flying | **Bug Buzz** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `AROUND` • Area | Supremo (Bug): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #285 — Shroomish → Breloom — ✅ Coerente (Status/Debuff)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #285 | **Shroomish** | Est. 1 | Grass | **Spore** | ⚙️ Auto | Status/Debuff | Mais Próximo (`nearest`) | 110 | `ROOM` • Area | Esporos hipnóticos potentes: Sono (SLP) em área! |
| #286 | **Breloom** | ↳ Est. 2 | Grass / Fighting | **Spore** | ⭐ Curada | Status/Debuff | Mais Próximo (`nearest`) | 110 | `ROOM` • Area | Esporos hipnóticos potentes: Sono (SLP) em área! |

### #287 — Slakoth → Vigoroth → Slaking — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #287 | **Slakoth** | Est. 1 | Normal | **Slash** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Normal): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #288 | **Vigoroth** | ↳ Est. 2 | Normal | **Slash** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Normal): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |
| #289 | **Slaking** | ↳↳ Est. 3 | Normal | **Giga Impact** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 120 | `TWO_TILES` • Dash | Supremo (Normal): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #290 — Nincada → Ninjask — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #290 | **Nincada** | Est. 1 | Bug / Ground | **Dig** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Ground): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #291 | **Ninjask** | ↳ Est. 2 | Bug / Flying | **X-Scissor** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Bug): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #292 — Shedinja *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #292 | **Shedinja** | Único | Bug / Ghost | **Protect** | ⭐ Curada | Proteção | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Ergue barreira invulnerável por 2.2s! |

### #293 — Whismur → Loudred → Exploud — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #293 | **Whismur** | Est. 1 | Normal | **Hyper Voice** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `ROOM` • Area | Supremo (Normal): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #294 | **Loudred** | ↳ Est. 2 | Normal | **Hyper Voice** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 95 | `ROOM` • Area | Supremo (Normal): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |
| #295 | **Exploud** | ↳↳ Est. 3 | Normal | **Boomburst** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `AROUND` • Area | Supremo (Normal): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #296 — Makuhita → Hariyama — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #296 | **Makuhita** | Est. 1 | Fighting | **Vital Throw** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Fighting): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #297 | **Hariyama** | ↳ Est. 2 | Fighting | **Close Combat** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 120 | `IN_FRONT` • Attack | Supremo (Fighting): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #299 — Nosepass → Probopass — ✅ Coerente (Clima)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #299 | **Nosepass** | Est. 1 | Rock | **Sandstorm** | ⚙️ Auto | Clima | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Invoca Tempestade de Areia por 25s (+50% SpD Rock e dano por tick). |
| #476 | **Probopass** | ↳ Est. 2 | Rock / Steel | **Sandstorm** | ⚙️ Auto | Clima | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Invoca Tempestade de Areia por 25s (+50% SpD Rock e dano por tick). |

### #300 — Skitty → Delcatty — ✅ Coerente (Status/Debuff)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #300 | **Skitty** | Est. 1 | Normal | **Charm** | ⚙️ Auto | Status/Debuff | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Charme cativante: reduz ATK do alvo em -2. |
| #301 | **Delcatty** | ↳ Est. 2 | Normal | **Thunder Wave** | ⚙️ Auto | Status/Debuff | Mais Próximo (`nearest`) | 80 | `TWO_TILES` • Projectile | Dispara onda elétrica paralisante (PAR) nos inimigos. |

### #302 — Sableye *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #302 | **Sableye** | Único | Dark / Ghost | **Confuse Ray** | ⚙️ Auto | Status/Debuff | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Raio fantasma que confunde os inimigos próximos. |

### #303 — Mawile *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #303 | **Mawile** | Único | Steel / Fairy | **Play Rough** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Fairy): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #304 — Aron → Lairon → Aggron — ✅ Coerente (Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #304 | **Aron** | Est. 1 | Steel / Rock | **Iron Defense** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Blindagem metálica: ganha DEF +2. |
| #305 | **Lairon** | ↳ Est. 2 | Steel / Rock | **Iron Defense** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Blindagem metálica: ganha DEF +2. |
| #306 | **Aggron** | ↳↳ Est. 3 | Steel / Rock | **Iron Defense** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Blindagem metálica: ganha DEF +2. |

### #307 — Meditite → Medicham — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #307 | **Meditite** | Est. 1 | Fighting / Psychic | **High Jump Kick** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 90 | `STRAIGHT_LINE` • Dash | Supremo (Fighting): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #308 | **Medicham** | ↳ Est. 2 | Fighting / Psychic | **High Jump Kick** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 110 | `STRAIGHT_LINE` • Dash | Supremo (Fighting): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #309 — Electrike → Manectric — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #309 | **Electrike** | Est. 1 | Electric | **Discharge** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `ROOM` • Area | Supremo (Electric): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #310 | **Manectric** | ↳ Est. 2 | Electric | **Thunder** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 120 | `STRAIGHT_LINE` • Throw | Supremo (Electric): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #311 — Plusle *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #311 | **Plusle** | Único | Electric | **Helping Hand** | ⭐ Curada | Buff Time | Aliado Mais Forte (`strongest_ally`) | 80 | `AURA (3t)` • Buff Time | Incentiva o aliado mais forte em até 3 tiles (ATK +2, SpA +2; falha sem aliado). |

### #312 — Minun *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #312 | **Minun** | Único | Electric | **Nasty Plot** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Plano sombrio: ganha SpA +2. |

### #313 — Volbeat *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #313 | **Volbeat** | Único | Bug | **Tail Glow** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 110 | `SELF` • Próprio | Brilho hipnótico: ganha SpA +3! |

### #314 — Illumise *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #314 | **Illumise** | Único | Bug | **Helping Hand** | ⚙️ Auto | Buff Time | Aliado Mais Forte (`strongest_ally`) | 80 | `AURA (3t)` • Buff Time | Incentiva o aliado mais forte em até 3 tiles (ATK +2, SpA +2; falha sem aliado). |

### #315 — Budew → Roselia → Roserade — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #406 | **Budew** | Est. 1 | Grass / Poison | **Giga Drain** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `TWO_TILES` • Projectile | Supremo (Grass): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #315 | **Roselia** | ↳ Est. 2 | Grass / Poison | **Petal Dance** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `TWO_TILES` • Wave | Supremo (Grass): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |
| #407 | **Roserade** | ↳↳ Est. 3 | Grass / Poison | **Leaf Storm** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `STRAIGHT_LINE` • Projectile | Supremo (Grass): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #316 — Gulpin → Swalot — ✅ Coerente (Status/Debuff)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #316 | **Gulpin** | Est. 1 | Poison | **Toxic** | ⚙️ Auto | Status/Debuff | Maior HP (Range) (`highest_hp`) | 80 | `TWO_TILES` • Throw | Aplica Envenenamento Grave (TOX) ao redor do inimigo de maior HP na range. |
| #317 | **Swalot** | ↳ Est. 2 | Poison | **Toxic** | ⚙️ Auto | Status/Debuff | Maior HP (Range) (`highest_hp`) | 80 | `TWO_TILES` • Throw | Aplica Envenenamento Grave (TOX) ao redor do inimigo de maior HP na range. |

### #318 — Carvanha → Sharpedo — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #318 | **Carvanha** | Est. 1 | Water / Dark | **Crunch** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Dark): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #319 | **Sharpedo** | ↳ Est. 2 | Water / Dark | **Crunch** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Dark): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #320 — Wailmer → Wailord — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #320 | **Wailmer** | Est. 1 | Water | **Water Pulse** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Supremo (Water): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #321 | **Wailord** | ↳ Est. 2 | Water | **Water Spout** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 120 | `AROUND` • Area | Supremo (Water): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #322 — Numel → Camerupt — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #322 | **Numel** | Est. 1 | Fire / Ground | **Lava Plume** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `AROUND` • Area | Supremo (Fire): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #323 | **Camerupt** | ↳ Est. 2 | Fire / Ground | **Lava Plume** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `AROUND` • Area | Supremo (Fire): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #324 — Torkoal *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #324 | **Torkoal** | Único | Fire | **Shell Smash** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 110 | `SELF` • Próprio | Quebra a casca: ATK/SpA/SPE +2, DEF/SpD -1. |

### #325 — Spoink → Grumpig — ✅ Coerente (Cura Própria)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #325 | **Spoink** | Est. 1 | Psychic | **Rest** | ⚙️ Auto | Cura Própria | Próprio Pokémon (`self`) | 110 | `SELF` • Próprio | Cura 75% HP máx. e limpa status, dormindo por 1.4s. |
| #326 | **Grumpig** | ↳ Est. 2 | Psychic | **Rest** | ⚙️ Auto | Cura Própria | Próprio Pokémon (`self`) | 110 | `SELF` • Próprio | Cura 75% HP máx. e limpa status, dormindo por 1.4s. |

### #327 — Spinda *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #327 | **Spinda** | Único | Normal | **Hypnosis** | ⚙️ Auto | Status/Debuff | Mais Próximo (`nearest`) | 90 | `STRAIGHT_LINE` • Projectile | Induz Sono profundo (SLP) por 2.2s no alvo. |

### #328 — Trapinch → Vibrava → Flygon — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #328 | **Trapinch** | Est. 1 | Ground | **Earthquake** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `ROOM` • Area | Supremo (Ground): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #329 | **Vibrava** | ↳ Est. 2 | Ground / Dragon | **Earthquake** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `ROOM` • Area | Supremo (Ground): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #330 | **Flygon** | ↳↳ Est. 3 | Ground / Dragon | **Dragon Rush** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 110 | `STRAIGHT_LINE` • Dash | Supremo (Dragon): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #331 — Cacnea → Cacturne — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #331 | **Cacnea** | Est. 1 | Grass | **Energy Ball** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Supremo (Grass): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #332 | **Cacturne** | ↳ Est. 2 | Grass / Dark | **Sucker Punch** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 100 | `STRAIGHT_LINE` • Dash | Supremo (Dark): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #333 — Swablu → Altaria — ✅ Coerente (Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #333 | **Swablu** | Est. 1 | Normal / Flying | **Cotton Guard** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Manto de algodão: ganha DEF +3! |
| #334 | **Altaria** | ↳ Est. 2 | Dragon / Flying | **Cotton Guard** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Manto de algodão: ganha DEF +3! |

### #335 — Zangoose *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #335 | **Zangoose** | Único | Normal | **Slash** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Normal): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #336 — Seviper *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #336 | **Seviper** | Único | Poison | **Poison Jab** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 100 | `TWO_TILES` • Dash | Supremo (Poison): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #337 — Lunatone *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #337 | **Lunatone** | Único | Rock / Psychic | **Cosmic Power** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Poder cósmico: ganha DEF +1 e SpD +1. |

### #338 — Solrock *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #338 | **Solrock** | Único | Rock / Psychic | **Cosmic Power** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Poder cósmico: ganha DEF +1 e SpD +1. |

### #339 — Barboach → Whiscash — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #339 | **Barboach** | Est. 1 | Water / Ground | **Magnitude** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `ROOM` • Area | Supremo (Ground): sorteia Magnitude 4–10 em área (+45%), acerto garantido e acerta quem cavou (Dig) 2×. |
| #340 | **Whiscash** | ↳ Est. 2 | Water / Ground | **Fissure** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 140 | `STRAIGHT_LINE` • Projectile | Golpe OHKO (Ground): 30% de acerto (custo alto) para nocaute instantâneo; bloqueado por Sturdy e causa 20% do HP máx contra Bosses. |

### #341 — Corphish → Crawdaunt — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #341 | **Corphish** | Est. 1 | Water | **Razor Shell** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Water): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #342 | **Crawdaunt** | ↳ Est. 2 | Water / Dark | **Crabhammer** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 120 | `IN_FRONT` • Attack | Supremo (Water): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #343 — Baltoy → Claydol — ✅ Coerente (Clima)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #343 | **Baltoy** | Est. 1 | Ground / Psychic | **Sandstorm** | ⚙️ Auto | Clima | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Invoca Tempestade de Areia por 25s (+50% SpD Rock e dano por tick). |
| #344 | **Claydol** | ↳ Est. 2 | Ground / Psychic | **Sandstorm** | ⚙️ Auto | Clima | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Invoca Tempestade de Areia por 25s (+50% SpD Rock e dano por tick). |

### #345 — Lileep → Cradily — ✅ Coerente (Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #345 | **Lileep** | Est. 1 | Rock / Grass | **Amnesia** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Mente vazia: ganha SpD +2. |
| #346 | **Cradily** | ↳ Est. 2 | Rock / Grass | **Amnesia** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Mente vazia: ganha SpD +2. |

### #347 — Anorith → Armaldo — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #347 | **Anorith** | Est. 1 | Rock / Bug | **X-Scissor** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Bug): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #348 | **Armaldo** | ↳ Est. 2 | Rock / Bug | **X-Scissor** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Bug): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #349 — Feebas → Milotic — ⚠️ Papéis mistos (Buff Próprio / Cura Própria)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #349 | **Feebas** | Est. 1 | Water | **Splash** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 60 | `SELF` • Próprio | Pula sem parar na arena... Mas nada aconteceu! (Clássico meme) |
| #350 | **Milotic** | ↳ Est. 2 | Water | **Recover** | ⭐ Curada | Cura Própria | Próprio Pokémon (`self`) | 110 | `SELF` • Próprio | Recupera 48% do próprio HP máximo. |

### #351 — Castform *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #351 | **Castform** | Único | Normal | **Hail** | ⚙️ Auto | Clima | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Invoca Granizo por 25s (dano por tick em não-Ice e ativa Ice Body). |

### #352 — Kecleon *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #352 | **Kecleon** | Único | Normal | **Thunder Wave** | ⚙️ Auto | Status/Debuff | Mais Próximo (`nearest`) | 80 | `TWO_TILES` • Projectile | Dispara onda elétrica paralisante (PAR) nos inimigos. |

### #353 — Shuppet → Banette — ⚠️ Papéis mistos (Status/Debuff / Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #353 | **Shuppet** | Est. 1 | Ghost | **Will-O-Wisp** | ⭐ Curada | Status/Debuff | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Aplica Queimadura (BRN) nos inimigos próximos. |
| #354 | **Banette** | ↳ Est. 2 | Ghost | **Shadow Claw** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Ghost): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #355 — Duskull → Dusclops → Dusknoir — ✅ Coerente (Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #355 | **Duskull** | Est. 1 | Ghost | **Curse** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Maldição tática: ganha ATK +1, DEF +1 e SPE -1. |
| #356 | **Dusclops** | ↳ Est. 2 | Ghost | **Curse** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Maldição tática: ganha ATK +1, DEF +1 e SPE -1. |
| #477 | **Dusknoir** | ↳↳ Est. 3 | Ghost | **Curse** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Maldição tática: ganha ATK +1, DEF +1 e SPE -1. |

### #357 — Tropius *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #357 | **Tropius** | Único | Grass / Flying | **Synthesis** | ⚙️ Auto | Cura Própria | Próprio Pokémon (`self`) | 100 | `SELF` • Próprio | Recupera 42% do próprio HP máx. (60% sob Sol Forte). |

### #358 — Chingling → Chimecho — ✅ Coerente (Cura Aliado)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #433 | **Chingling** | Est. 1 | Psychic | **Heal Bell** | ⚙️ Auto | Cura Aliado | Aliados Próximos (`nearby_allies`) | 90 | `AURA (4t)` • Cura Aliados | Toca o sino: cura aliados em até 4 tiles em 22% do HP máx. e limpa status. |
| #358 | **Chimecho** | ↳ Est. 2 | Psychic | **Heal Pulse** | ⚙️ Auto | Cura Aliado | Aliado Ferido (`best_heal_ally`) | 100 | `ALLIES` • Cura Aliado | Cura o aliado mais necessitado em 36% do HP máx. |

### #359 — Absol *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #359 | **Absol** | Único | Dark | **Night Slash** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 100 | `TWO_TILES` • Dash | Supremo (Dark): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #361 — Snorunt + 2 evoluções (Ramificada) — ✅ Coerente (Clima)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #361 | **Snorunt** | Est. 1 | Ice | **Hail** | ⚙️ Auto | Clima | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Invoca Granizo por 25s (dano por tick em não-Ice e ativa Ice Body). |
| #362 | **Glalie** | ↳ Est. 2 | Ice | **Hail** | ⚙️ Auto | Clima | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Invoca Granizo por 25s (dano por tick em não-Ice e ativa Ice Body). |
| #478 | **Froslass** | ↳ Est. 2 | Ice / Ghost | **Hail** | ⚙️ Auto | Clima | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Invoca Granizo por 25s (dano por tick em não-Ice e ativa Ice Body). |

### #363 — Spheal → Sealeo → Walrein — ✅ Coerente (Clima)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #363 | **Spheal** | Est. 1 | Ice / Water | **Hail** | ⚙️ Auto | Clima | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Invoca Granizo por 25s (dano por tick em não-Ice e ativa Ice Body). |
| #364 | **Sealeo** | ↳ Est. 2 | Ice / Water | **Hail** | ⚙️ Auto | Clima | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Invoca Granizo por 25s (dano por tick em não-Ice e ativa Ice Body). |
| #365 | **Walrein** | ↳↳ Est. 3 | Ice / Water | **Hail** | ⚙️ Auto | Clima | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Invoca Granizo por 25s (dano por tick em não-Ice e ativa Ice Body). |

### #366 — Clamperl + 2 evoluções (Ramificada) — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #366 | **Clamperl** | Est. 1 | Water | **Whirlpool** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `TWO_TILES` • Offset | Supremo (Water): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #367 | **Huntail** | ↳ Est. 2 | Water | **Aqua Tail** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Water): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |
| #368 | **Gorebyss** | ↳ Est. 2 | Water | **Hydro Pump** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 120 | `STRAIGHT_LINE` • Projectile | Supremo (Water): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #369 — Relicanth *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #369 | **Relicanth** | Único | Water / Rock | **Rest** | ⚙️ Auto | Cura Própria | Próprio Pokémon (`self`) | 110 | `SELF` • Próprio | Cura 75% HP máx. e limpa status, dormindo por 1.4s. |

### #370 — Luvdisc *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #370 | **Luvdisc** | Único | Water | **Safeguard** | ⚙️ Auto | Buff Time | Aliados Próximos (`nearby_allies`) | 80 | `AURA (3t)` • Buff Time | Limpa status e concede SpD +1 em você e aliados em até 3 tiles. |

### #371 — Bagon → Shelgon → Salamence — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #371 | **Bagon** | Est. 1 | Dragon | **Dragon Claw** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Dragon): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #372 | **Shelgon** | ↳ Est. 2 | Dragon | **Dragon Claw** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Dragon): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #373 | **Salamence** | ↳↳ Est. 3 | Dragon / Flying | **Outrage** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 120 | `IN_FRONT` • Attack | Supremo (Dragon): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #374 — Beldum → Metang → Metagross — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #374 | **Beldum** | Est. 1 | Steel / Psychic | **Zen Headbutt** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 80 | `TWO_TILES` • Dash | Supremo (Psychic): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #375 | **Metang** | ↳ Est. 2 | Steel / Psychic | **Meteor Mash** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 80 | `STRAIGHT_LINE` • Dash | Supremo (Steel): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #376 | **Metagross** | ↳↳ Est. 3 | Steel / Psychic | **Meteor Mash** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 120 | `STRAIGHT_LINE` • Dash | Supremo (Steel): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #377 — Regirock *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #377 | **Regirock** | Único | Rock | **Stone Edge** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `TWO_TILES` • Offset | Supremo (Rock): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #378 — Regice *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #378 | **Regice** | Único | Ice | **Blizzard** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `ROOM` • Area | Supremo (Ice): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #379 — Registeel *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #379 | **Registeel** | Único | Steel | **Iron Defense** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Blindagem metálica: ganha DEF +2. |

### #380 — Latias *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #380 | **Latias** | Único | Dragon / Psychic | **Mist Ball** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 120 | `STRAIGHT_LINE` • Projectile | Supremo (Psychic): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #381 — Latios *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #381 | **Latios** | Único | Dragon / Psychic | **Luster Purge** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 120 | `AROUND` • Area | Supremo (Psychic): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #382 — Kyogre *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #382 | **Kyogre** | Único | Water | **Water Spout** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 130 | `AROUND` • Area | Supremo (Water): +130% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #383 — Groudon *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #383 | **Groudon** | Único | Ground | **Earthquake** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 130 | `ROOM` • Area | Supremo (Ground): +130% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #384 — Rayquaza *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #384 | **Rayquaza** | Único | Dragon / Flying | **Draco Meteor** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 130 | `ROOM` • Area | Supremo (Dragon): +130% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #385 — Jirachi *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #385 | **Jirachi** | Único | Steel / Psychic | **Doom Desire** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 130 | `STRAIGHT_LINE` • Throw | Supremo (Steel): prevê impacto após 2.4s (+130% + Área Ampliada), acerto garantido. |

### #386 — Deoxys *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #386 | **Deoxys** | Único | Psychic | **Psycho Boost** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 130 | `STRAIGHT_LINE` • Projectile | Supremo (Psychic): +130% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

## Geração IV — Sinnoh (Famílias iniciadas entre #387 e #493)

### #387 — Turtwig → Grotle → Torterra — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #387 | **Turtwig** | Est. 1 | Grass | **Razor Leaf** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Supremo (Grass): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #388 | **Grotle** | ↳ Est. 2 | Grass | **Seed Bomb** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `STRAIGHT_LINE` • Throw | Supremo (Grass): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |
| #389 | **Torterra** | ↳↳ Est. 3 | Grass / Ground | **Wood Hammer** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 120 | `TWO_TILES` • Dash | Supremo (Grass): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #390 — Chimchar → Monferno → Infernape — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #390 | **Chimchar** | Est. 1 | Fire | **Flame Burst** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Supremo (Fire): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #391 | **Monferno** | ↳ Est. 2 | Fire / Fighting | **Flare Blitz** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 100 | `STRAIGHT_LINE` • Dash | Supremo (Fire): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |
| #392 | **Infernape** | ↳↳ Est. 3 | Fire / Fighting | **Close Combat** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 120 | `IN_FRONT` • Attack | Supremo (Fighting): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #393 — Piplup → Prinplup → Empoleon — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #393 | **Piplup** | Est. 1 | Water | **Water Pulse** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Supremo (Water): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #394 | **Prinplup** | ↳ Est. 2 | Water | **Surf** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `STRAIGHT_LINE` • Wave | Supremo (Water): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |
| #395 | **Empoleon** | ↳↳ Est. 3 | Water / Steel | **Hydro Cannon** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 120 | `STRAIGHT_LINE` • Projectile | Supremo (Water): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #396 — Starly → Staravia → Staraptor — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #396 | **Starly** | Est. 1 | Normal / Flying | **Take Down** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 80 | `STRAIGHT_LINE` • Dash | Supremo (Normal): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #397 | **Staravia** | ↳ Est. 2 | Normal / Flying | **Brave Bird** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 100 | `STRAIGHT_LINE` • Dash | Supremo (Flying): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |
| #398 | **Staraptor** | ↳↳ Est. 3 | Normal / Flying | **Brave Bird** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 120 | `STRAIGHT_LINE` • Dash | Supremo (Flying): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #399 — Bidoof → Bibarel — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #399 | **Bidoof** | Est. 1 | Normal | **Hyper Fang** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Normal): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #400 | **Bibarel** | ↳ Est. 2 | Normal / Water | **Super Fang** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Normal): corta 50% do HP atual dos alvos + Área Ampliada (25% em Boss), acerto garantido. |

### #401 — Kricketot → Kricketune — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #401 | **Kricketot** | Est. 1 | Bug | **Bug Bite** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Bug): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #402 | **Kricketune** | ↳ Est. 2 | Bug | **Infestation** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Bug): prende o alvo com DoT contínuo por 4.5s (+75% + Área Ampliada), acerto garantido. |

### #403 — Shinx → Luxio → Luxray — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #403 | **Shinx** | Est. 1 | Electric | **Wild Charge** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 80 | `STRAIGHT_LINE` • Dash | Supremo (Electric): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #404 | **Luxio** | ↳ Est. 2 | Electric | **Wild Charge** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 80 | `STRAIGHT_LINE` • Dash | Supremo (Electric): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #405 | **Luxray** | ↳↳ Est. 3 | Electric | **Wild Charge** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 100 | `STRAIGHT_LINE` • Dash | Supremo (Electric): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #408 — Cranidos → Rampardos — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #408 | **Cranidos** | Est. 1 | Rock | **Head Smash** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 80 | `STRAIGHT_LINE` • Dash | Supremo (Rock): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #409 | **Rampardos** | ↳ Est. 2 | Rock | **Head Smash** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 120 | `STRAIGHT_LINE` • Dash | Supremo (Rock): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #410 — Shieldon → Bastiodon — ✅ Coerente (Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #410 | **Shieldon** | Est. 1 | Rock / Steel | **Iron Defense** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Blindagem metálica: ganha DEF +2. |
| #411 | **Bastiodon** | ↳ Est. 2 | Rock / Steel | **Iron Defense** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Blindagem metálica: ganha DEF +2. |

### #412 — Burmy + 2 evoluções (Ramificada) — ⚠️ Papéis mistos (Proteção / Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #412 | **Burmy** | Est. 1 | Bug | **Protect** | ⚙️ Auto | Proteção | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Ergue barreira invulnerável por 2.2s! |
| #413 | **Wormadam** | ↳ Est. 2 | Bug / Grass | **Growth** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Cresce em combate: ganha ATK +1 e SpA +1. |
| #414 | **Mothim** | ↳ Est. 2 | Bug / Flying | **Quiver Dance** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 110 | `SELF` • Próprio | Dança graciosa: ganha SpA +1, SpD +1 e SPE +1. |

### #415 — Combee → Vespiquen — ⚠️ Papéis mistos (Buff Time / Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #415 | **Combee** | Est. 1 | Bug / Flying | **Tailwind** | ⭐ Curada | Buff Time | Aliados Próximos (`nearby_allies`) | 90 | `AURA (4t)` • Buff Time | Vento favorável: você e aliados em até 4 tiles ganham SPE +1. |
| #416 | **Vespiquen** | ↳ Est. 2 | Bug / Flying | **Attack Order** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `ROOM` • Area | Supremo (Bug): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #417 — Pachirisu *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #417 | **Pachirisu** | Único | Electric | **Thunder Wave** | ⚙️ Auto | Status/Debuff | Mais Próximo (`nearest`) | 80 | `TWO_TILES` • Projectile | Dispara onda elétrica paralisante (PAR) nos inimigos. |

### #418 — Buizel → Floatzel — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #418 | **Buizel** | Est. 1 | Water | **Aqua Tail** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Water): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #419 | **Floatzel** | ↳ Est. 2 | Water | **Aqua Tail** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Water): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #420 — Cherubi → Cherrim — ✅ Coerente (Clima)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #420 | **Cherubi** | Est. 1 | Grass | **Sunny Day** | ⚙️ Auto | Clima | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Invoca Sol Forte na arena por 25s (+50% Fogo, -50% Água). |
| #421 | **Cherrim** | ↳ Est. 2 | Grass | **Sunny Day** | ⚙️ Auto | Clima | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Invoca Sol Forte na arena por 25s (+50% Fogo, -50% Água). |

### #422 — Shellos → Gastrodon — ✅ Coerente (Cura Própria)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #422 | **Shellos** | Est. 1 | Water | **Recover** | ⚙️ Auto | Cura Própria | Próprio Pokémon (`self`) | 110 | `SELF` • Próprio | Recupera 48% do próprio HP máximo. |
| #423 | **Gastrodon** | ↳ Est. 2 | Water / Ground | **Recover** | ⚙️ Auto | Cura Própria | Próprio Pokémon (`self`) | 110 | `SELF` • Próprio | Recupera 48% do próprio HP máximo. |

### #425 — Drifloon → Drifblim — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #425 | **Drifloon** | Est. 1 | Ghost / Flying | **Shadow Ball** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Supremo (Ghost): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #426 | **Drifblim** | ↳ Est. 2 | Ghost / Flying | **Shadow Ball** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `STRAIGHT_LINE` • Projectile | Supremo (Ghost): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #427 — Buneary → Lopunny — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #427 | **Buneary** | Est. 1 | Normal | **Dizzy Punch** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Normal): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #428 | **Lopunny** | ↳ Est. 2 | Normal | **Dizzy Punch** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Normal): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #431 — Glameow → Purugly — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #431 | **Glameow** | Est. 1 | Normal | **Slash** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Normal): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #432 | **Purugly** | ↳ Est. 2 | Normal | **Body Slam** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Normal): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #434 — Stunky → Skuntank — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #434 | **Stunky** | Est. 1 | Poison / Dark | **Night Slash** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 80 | `TWO_TILES` • Dash | Supremo (Dark): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #435 | **Skuntank** | ↳ Est. 2 | Poison / Dark | **Night Slash** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 100 | `TWO_TILES` • Dash | Supremo (Dark): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #436 — Bronzor → Bronzong — ✅ Coerente (Buff Time)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #436 | **Bronzor** | Est. 1 | Steel / Psychic | **Reflect** | ⭐ Curada | Buff Time | Aliados Próximos (`nearby_allies`) | 90 | `AURA (3t)` • Buff Time | Escudo físico coletivo: você e aliados em até 3 tiles ganham DEF +1. |
| #437 | **Bronzong** | ↳ Est. 2 | Steel / Psychic | **Reflect** | ⭐ Curada | Buff Time | Aliados Próximos (`nearby_allies`) | 90 | `AURA (3t)` • Buff Time | Escudo físico coletivo: você e aliados em até 3 tiles ganham DEF +1. |

### #441 — Chatot *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #441 | **Chatot** | Único | Normal / Flying | **Hyper Voice** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `ROOM` • Area | Supremo (Normal): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #442 — Spiritomb *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #442 | **Spiritomb** | Único | Ghost / Dark | **Nasty Plot** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Plano sombrio: ganha SpA +2. |

### #443 — Gible → Gabite → Garchomp — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #443 | **Gible** | Est. 1 | Dragon / Ground | **Dragon Claw** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Dragon): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #444 | **Gabite** | ↳ Est. 2 | Dragon / Ground | **Dragon Rush** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 100 | `STRAIGHT_LINE` • Dash | Supremo (Dragon): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |
| #445 | **Garchomp** | ↳↳ Est. 3 | Dragon / Ground | **Outrage** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 120 | `IN_FRONT` • Attack | Supremo (Dragon): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #447 — Riolu → Lucario — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #447 | **Riolu** | Est. 1 | Fighting | **Force Palm** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 80 | `TWO_TILES` • Dash | Supremo (Fighting): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #448 | **Lucario** | ↳ Est. 2 | Fighting / Steel | **Aura Sphere** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `STRAIGHT_LINE` • Projectile | Supremo (Fighting): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #449 — Hippopotas → Hippowdon — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #449 | **Hippopotas** | Est. 1 | Ground | **Bulldoze** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `AROUND` • Area | Supremo (Ground): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #450 | **Hippowdon** | ↳ Est. 2 | Ground | **Earthquake** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `ROOM` • Area | Supremo (Ground): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #451 — Skorupi → Drapion — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #451 | **Skorupi** | Est. 1 | Poison / Bug | **Cross Poison** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Poison): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #452 | **Drapion** | ↳ Est. 2 | Poison / Dark | **Cross Poison** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Poison): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #453 — Croagunk → Toxicroak — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #453 | **Croagunk** | Est. 1 | Poison / Fighting | **Poison Jab** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 80 | `TWO_TILES` • Dash | Supremo (Poison): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #454 | **Toxicroak** | ↳ Est. 2 | Poison / Fighting | **Gunk Shot** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `STRAIGHT_LINE` • Projectile | Supremo (Poison): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #455 — Carnivine *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #455 | **Carnivine** | Único | Grass | **Power Whip** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 120 | `TWO_TILES` • Projectile | Supremo (Grass): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #456 — Finneon → Lumineon — ✅ Coerente (Buff Time)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #456 | **Finneon** | Est. 1 | Water | **Safeguard** | ⚙️ Auto | Buff Time | Aliados Próximos (`nearby_allies`) | 80 | `AURA (3t)` • Buff Time | Limpa status e concede SpD +1 em você e aliados em até 3 tiles. |
| #457 | **Lumineon** | ↳ Est. 2 | Water | **Safeguard** | ⚙️ Auto | Buff Time | Aliados Próximos (`nearby_allies`) | 80 | `AURA (3t)` • Buff Time | Limpa status e concede SpD +1 em você e aliados em até 3 tiles. |

### #459 — Snover → Abomasnow — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #459 | **Snover** | Est. 1 | Grass / Ice | **Ice Punch** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Ice): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #460 | **Abomasnow** | ↳ Est. 2 | Grass / Ice | **Blizzard** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `ROOM` • Area | Supremo (Ice): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #479 — Rotom *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #479 | **Rotom** | Único | Electric / Ghost | **Discharge** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `ROOM` • Area | Supremo (Electric): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #480 — Uxie *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #480 | **Uxie** | Único | Psychic | **Reflect** | ⭐ Curada | Buff Time | Aliados Próximos (`nearby_allies`) | 90 | `AURA (3t)` • Buff Time | Escudo físico coletivo: você e aliados em até 3 tiles ganham DEF +1. |

### #481 — Mesprit *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #481 | **Mesprit** | Único | Psychic | **Psychic** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `STRAIGHT_LINE` • Offset | Supremo (Psychic): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #482 — Azelf *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #482 | **Azelf** | Único | Psychic | **Nasty Plot** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Plano sombrio: ganha SpA +2. |

### #483 — Dialga *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #483 | **Dialga** | Único | Steel / Dragon | **Roar of Time** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 130 | `SPECIAL` • WaveMotion | Supremo (Dragon): +130% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #484 — Palkia *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #484 | **Palkia** | Único | Water / Dragon | **Spacial Rend** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 130 | `ROOM` • Area | Supremo (Dragon): +130% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #485 — Heatran *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #485 | **Heatran** | Único | Fire / Steel | **Magma Storm** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 120 | `STRAIGHT_LINE` • Throw | Supremo (Fire): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #486 — Regigigas *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #486 | **Regigigas** | Único | Normal | **Crush Grip** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 130 | `IN_FRONT` • Attack | Supremo (Normal): escala até 150 de poder pelo HP atual do alvo (+130% + Área Ampliada), acerto garantido. |

### #487 — Giratina *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #487 | **Giratina** | Único | Ghost / Dragon | **Shadow Force** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 130 | `STRAIGHT_LINE` • Dash | Supremo (Ghost): +130% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #488 — Cresselia *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #488 | **Cresselia** | Único | Psychic | **Moonlight** | ⭐ Curada | Cura Própria | Próprio Pokémon (`self`) | 100 | `SELF` • Próprio | Recupera 42% do próprio HP máx. (60% sob Sol Forte). |

### #489 — Phione *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #489 | **Phione** | Único | Water | **Rain Dance** | ⭐ Curada | Clima | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Invoca Chuva na arena por 25s (+50% Água, -50% Fogo). |

### #490 — Manaphy *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #490 | **Manaphy** | Único | Water | **Tail Glow** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 110 | `SELF` • Próprio | Brilho hipnótico: ganha SpA +3! |

### #491 — Darkrai *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #491 | **Darkrai** | Único | Dark | **Dark Void** | ⭐ Curada | Status/Debuff | Mais Próximo (`nearest`) | 120 | `ROOM` • Area | Abismo sombrio: coloca os inimigos da área em Sono profundo (SLP)! |

### #492 — Shaymin *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #492 | **Shaymin** | Único | Grass | **Seed Flare** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 130 | `AROUND` • Area | Supremo (Grass): +130% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #493 — Arceus *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #493 | **Arceus** | Único | Normal | **Judgment** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 130 | `ROOM` • Area | Supremo (Normal): +130% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

## Geração V — Unova (Famílias iniciadas entre #494 e #649)

### #494 — Victini *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #494 | **Victini** | Único | Psychic / Fire | **V-create** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 130 | `STRAIGHT_LINE` • Dash | Supremo (Fire): +130% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #495 — Snivy → Servine → Serperior — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #495 | **Snivy** | Est. 1 | Grass | **Leaf Blade** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Grass): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #496 | **Servine** | ↳ Est. 2 | Grass | **Leaf Blade** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Grass): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |
| #497 | **Serperior** | ↳↳ Est. 3 | Grass | **Leaf Storm** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 120 | `STRAIGHT_LINE` • Projectile | Supremo (Grass): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #498 — Tepig → Pignite → Emboar — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #498 | **Tepig** | Est. 1 | Fire | **Flame Charge** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 80 | `TWO_TILES` • Dash | Supremo (Fire): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #499 | **Pignite** | ↳ Est. 2 | Fire / Fighting | **Flare Blitz** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 100 | `STRAIGHT_LINE` • Dash | Supremo (Fire): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |
| #500 | **Emboar** | ↳↳ Est. 3 | Fire / Fighting | **Heat Crash** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `IN_FRONT` • Attack | Supremo (Fire): escala até 120 pelo peso usuário÷alvo (+105% + Área Ampliada), acerto garantido. |

### #501 — Oshawott → Dewott → Samurott — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #501 | **Oshawott** | Est. 1 | Water | **Water Pulse** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Supremo (Water): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #502 | **Dewott** | ↳ Est. 2 | Water | **Surf** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `STRAIGHT_LINE` • Wave | Supremo (Water): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |
| #503 | **Samurott** | ↳↳ Est. 3 | Water | **Hydro Pump** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `STRAIGHT_LINE` • Projectile | Supremo (Water): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #504 — Patrat → Watchog — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #504 | **Patrat** | Est. 1 | Normal | **Slam** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Normal): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #505 | **Watchog** | ↳ Est. 2 | Normal | **Super Fang** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Normal): corta 50% do HP atual dos alvos + Área Ampliada (25% em Boss), acerto garantido. |

### #506 — Lillipup → Herdier → Stoutland — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #506 | **Lillipup** | Est. 1 | Normal | **Retaliate** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Normal): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #507 | **Herdier** | ↳ Est. 2 | Normal | **Retaliate** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Normal): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |
| #508 | **Stoutland** | ↳↳ Est. 3 | Normal | **Retaliate** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `IN_FRONT` • Attack | Supremo (Normal): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #509 — Purrloin → Liepard — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #509 | **Purrloin** | Est. 1 | Dark | **Night Slash** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 80 | `TWO_TILES` • Dash | Supremo (Dark): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #510 | **Liepard** | ↳ Est. 2 | Dark | **Night Slash** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 100 | `TWO_TILES` • Dash | Supremo (Dark): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #511 — Pansage → Simisage — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #511 | **Pansage** | Est. 1 | Grass | **Seed Bomb** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Throw | Supremo (Grass): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #512 | **Simisage** | ↳ Est. 2 | Grass | **Seed Bomb** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `STRAIGHT_LINE` • Throw | Supremo (Grass): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #513 — Pansear → Simisear — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #513 | **Pansear** | Est. 1 | Fire | **Flame Burst** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Supremo (Fire): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #514 | **Simisear** | ↳ Est. 2 | Fire | **Fire Blast** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 120 | `TWO_TILES_CORNERS` • Projectile | Supremo (Fire): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #515 — Panpour → Simipour — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #515 | **Panpour** | Est. 1 | Water | **Brine** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `SPECIAL` • WaveMotion | Supremo (Water): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #516 | **Simipour** | ↳ Est. 2 | Water | **Brine** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `SPECIAL` • WaveMotion | Supremo (Water): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #517 — Munna → Musharna — ✅ Coerente (Status/Debuff)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #517 | **Munna** | Est. 1 | Psychic | **Hypnosis** | ⚙️ Auto | Status/Debuff | Mais Próximo (`nearest`) | 90 | `STRAIGHT_LINE` • Projectile | Induz Sono profundo (SLP) por 2.2s no alvo. |
| #518 | **Musharna** | ↳ Est. 2 | Psychic | **Hypnosis** | ⚙️ Auto | Status/Debuff | Mais Próximo (`nearest`) | 90 | `STRAIGHT_LINE` • Projectile | Induz Sono profundo (SLP) por 2.2s no alvo. |

### #519 — Pidove → Tranquill → Unfezant — ✅ Coerente (Buff Time)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #519 | **Pidove** | Est. 1 | Normal / Flying | **Tailwind** | ⭐ Curada | Buff Time | Aliados Próximos (`nearby_allies`) | 90 | `AURA (4t)` • Buff Time | Vento favorável: você e aliados em até 4 tiles ganham SPE +1. |
| #520 | **Tranquill** | ↳ Est. 2 | Normal / Flying | **Tailwind** | ⭐ Curada | Buff Time | Aliados Próximos (`nearby_allies`) | 90 | `AURA (4t)` • Buff Time | Vento favorável: você e aliados em até 4 tiles ganham SPE +1. |
| #521 | **Unfezant** | ↳↳ Est. 3 | Normal / Flying | **Tailwind** | ⭐ Curada | Buff Time | Aliados Próximos (`nearby_allies`) | 90 | `AURA (4t)` • Buff Time | Vento favorável: você e aliados em até 4 tiles ganham SPE +1. |

### #522 — Blitzle → Zebstrika — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #522 | **Blitzle** | Est. 1 | Electric | **Wild Charge** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 80 | `STRAIGHT_LINE` • Dash | Supremo (Electric): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #523 | **Zebstrika** | ↳ Est. 2 | Electric | **Wild Charge** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 100 | `STRAIGHT_LINE` • Dash | Supremo (Electric): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #524 — Roggenrola → Boldore → Gigalith — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #524 | **Roggenrola** | Est. 1 | Rock | **Rock Slide** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `TWO_TILES` • Offset | Supremo (Rock): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #525 | **Boldore** | ↳ Est. 2 | Rock | **Stone Edge** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `TWO_TILES` • Offset | Supremo (Rock): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |
| #526 | **Gigalith** | ↳↳ Est. 3 | Rock | **Stone Edge** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `TWO_TILES` • Offset | Supremo (Rock): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #527 — Woobat → Swoobat — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #527 | **Woobat** | Est. 1 | Psychic / Flying | **Air Slash** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Offset | Supremo (Flying): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #528 | **Swoobat** | ↳ Est. 2 | Psychic / Flying | **Psychic** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `STRAIGHT_LINE` • Offset | Supremo (Psychic): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #529 — Drilbur → Excadrill — ✅ Coerente (Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #529 | **Drilbur** | Est. 1 | Ground | **Swords Dance** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Dança feroz: ganha ATK +2. |
| #530 | **Excadrill** | ↳ Est. 2 | Ground / Steel | **Swords Dance** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Dança feroz: ganha ATK +2. |

### #531 — Audino *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #531 | **Audino** | Único | Normal | **Heal Pulse** | ⚙️ Auto | Cura Aliado | Aliado Ferido (`best_heal_ally`) | 100 | `ALLIES` • Cura Aliado | Cura o aliado mais necessitado em 36% do HP máx. |

### #532 — Timburr → Gurdurr → Conkeldurr — ✅ Coerente (Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #532 | **Timburr** | Est. 1 | Fighting | **Bulk Up** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Encorpa os músculos: ganha ATK +1 e DEF +1. |
| #533 | **Gurdurr** | ↳ Est. 2 | Fighting | **Bulk Up** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Encorpa os músculos: ganha ATK +1 e DEF +1. |
| #534 | **Conkeldurr** | ↳↳ Est. 3 | Fighting | **Bulk Up** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Encorpa os músculos: ganha ATK +1 e DEF +1. |

### #535 — Tympole → Palpitoad → Seismitoad — ✅ Coerente (Clima)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #535 | **Tympole** | Est. 1 | Water | **Rain Dance** | ⚙️ Auto | Clima | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Invoca Chuva na arena por 25s (+50% Água, -50% Fogo). |
| #536 | **Palpitoad** | ↳ Est. 2 | Water / Ground | **Rain Dance** | ⚙️ Auto | Clima | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Invoca Chuva na arena por 25s (+50% Água, -50% Fogo). |
| #537 | **Seismitoad** | ↳↳ Est. 3 | Water / Ground | **Rain Dance** | ⚙️ Auto | Clima | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Invoca Chuva na arena por 25s (+50% Água, -50% Fogo). |

### #538 — Throh *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #538 | **Throh** | Único | Fighting | **Bulk Up** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Encorpa os músculos: ganha ATK +1 e DEF +1. |

### #539 — Sawk *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #539 | **Sawk** | Único | Fighting | **Close Combat** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 120 | `IN_FRONT` • Attack | Supremo (Fighting): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #540 — Sewaddle → Swadloon → Leavanny — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #540 | **Sewaddle** | Est. 1 | Bug / Grass | **Bug Bite** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Bug): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #541 | **Swadloon** | ↳ Est. 2 | Bug / Grass | **Bug Bite** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Bug): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #542 | **Leavanny** | ↳↳ Est. 3 | Bug / Grass | **Leaf Blade** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Grass): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #543 — Venipede → Whirlipede → Scolipede — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #543 | **Venipede** | Est. 1 | Bug / Poison | **Bug Bite** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Bug): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #544 | **Whirlipede** | ↳ Est. 2 | Bug / Poison | **Bug Bite** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Bug): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #545 | **Scolipede** | ↳↳ Est. 3 | Bug / Poison | **Megahorn** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 120 | `STRAIGHT_LINE` • Dash | Supremo (Bug): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #546 — Cottonee → Whimsicott — ✅ Coerente (Buff Time)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #546 | **Cottonee** | Est. 1 | Grass / Fairy | **Helping Hand** | ⚙️ Auto | Buff Time | Aliado Mais Forte (`strongest_ally`) | 80 | `AURA (3t)` • Buff Time | Incentiva o aliado mais forte em até 3 tiles (ATK +2, SpA +2; falha sem aliado). |
| #547 | **Whimsicott** | ↳ Est. 2 | Grass / Fairy | **Tailwind** | ⚙️ Auto | Buff Time | Aliados Próximos (`nearby_allies`) | 90 | `AURA (4t)` • Buff Time | Vento favorável: você e aliados em até 4 tiles ganham SPE +1. |

### #548 — Petilil → Lilligant — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #548 | **Petilil** | Est. 1 | Grass | **Giga Drain** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `TWO_TILES` • Projectile | Supremo (Grass): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #549 | **Lilligant** | ↳ Est. 2 | Grass | **Leaf Storm** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 120 | `STRAIGHT_LINE` • Projectile | Supremo (Grass): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #550 — Basculin *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #550 | **Basculin** | Único | Water | **Aqua Tail** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Water): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #551 — Sandile → Krokorok → Krookodile — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #551 | **Sandile** | Est. 1 | Ground / Dark | **Earthquake** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `ROOM` • Area | Supremo (Ground): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #552 | **Krokorok** | ↳ Est. 2 | Ground / Dark | **Earthquake** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `ROOM` • Area | Supremo (Ground): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #553 | **Krookodile** | ↳↳ Est. 3 | Ground / Dark | **Earthquake** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `ROOM` • Area | Supremo (Ground): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #554 — Darumaka → Darmanitan — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #554 | **Darumaka** | Est. 1 | Fire | **Fire Punch** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Fire): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #555 | **Darmanitan** | ↳ Est. 2 | Fire | **Flare Blitz** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 100 | `STRAIGHT_LINE` • Dash | Supremo (Fire): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #556 — Maractus *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #556 | **Maractus** | Único | Grass | **Petal Dance** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `TWO_TILES` • Wave | Supremo (Grass): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #557 — Dwebble → Crustle — ✅ Coerente (Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #557 | **Dwebble** | Est. 1 | Bug / Rock | **Shell Smash** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 110 | `SELF` • Próprio | Quebra a casca: ATK/SpA/SPE +2, DEF/SpD -1. |
| #558 | **Crustle** | ↳ Est. 2 | Bug / Rock | **Shell Smash** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 110 | `SELF` • Próprio | Quebra a casca: ATK/SpA/SPE +2, DEF/SpD -1. |

### #559 — Scraggy → Scrafty — ✅ Coerente (Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #559 | **Scraggy** | Est. 1 | Dark / Fighting | **Bulk Up** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Encorpa os músculos: ganha ATK +1 e DEF +1. |
| #560 | **Scrafty** | ↳ Est. 2 | Dark / Fighting | **Bulk Up** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Encorpa os músculos: ganha ATK +1 e DEF +1. |

### #561 — Sigilyph *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #561 | **Sigilyph** | Único | Psychic / Flying | **Psychic** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `STRAIGHT_LINE` • Offset | Supremo (Psychic): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #562 — Yamask → Cofagrigus — ✅ Coerente (Status/Debuff)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #562 | **Yamask** | Est. 1 | Ghost | **Will-O-Wisp** | ⭐ Curada | Status/Debuff | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Aplica Queimadura (BRN) nos inimigos próximos. |
| #563 | **Cofagrigus** | ↳ Est. 2 | Ghost | **Will-O-Wisp** | ⭐ Curada | Status/Debuff | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Aplica Queimadura (BRN) nos inimigos próximos. |

### #564 — Tirtouga → Carracosta — ✅ Coerente (Clima)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #564 | **Tirtouga** | Est. 1 | Water / Rock | **Rain Dance** | ⚙️ Auto | Clima | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Invoca Chuva na arena por 25s (+50% Água, -50% Fogo). |
| #565 | **Carracosta** | ↳ Est. 2 | Water / Rock | **Rain Dance** | ⚙️ Auto | Clima | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Invoca Chuva na arena por 25s (+50% Água, -50% Fogo). |

### #566 — Archen → Archeops — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #566 | **Archen** | Est. 1 | Rock / Flying | **Rock Slide** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `TWO_TILES` • Offset | Supremo (Rock): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #567 | **Archeops** | ↳ Est. 2 | Rock / Flying | **Rock Slide** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `TWO_TILES` • Offset | Supremo (Rock): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #568 — Trubbish → Garbodor — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #568 | **Trubbish** | Est. 1 | Poison | **Gunk Shot** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 90 | `STRAIGHT_LINE` • Projectile | Supremo (Poison): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #569 | **Garbodor** | ↳ Est. 2 | Poison | **Gunk Shot** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `STRAIGHT_LINE` • Projectile | Supremo (Poison): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #570 — Zorua → Zoroark — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #570 | **Zorua** | Est. 1 | Dark | **Night Daze** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `ROOM` • Area | Supremo (Dark): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #571 | **Zoroark** | ↳ Est. 2 | Dark | **Night Daze** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `ROOM` • Area | Supremo (Dark): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #572 — Minccino → Cinccino — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #572 | **Minccino** | Est. 1 | Normal | **Slam** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Normal): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #573 | **Cinccino** | ↳ Est. 2 | Normal | **Slam** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Normal): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #574 — Gothita → Gothorita → Gothitelle — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #574 | **Gothita** | Est. 1 | Psychic | **Psyshock** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `TWO_TILES` • Offset | Supremo (Psychic): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #575 | **Gothorita** | ↳ Est. 2 | Psychic | **Psyshock** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `TWO_TILES` • Offset | Supremo (Psychic): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |
| #576 | **Gothitelle** | ↳↳ Est. 3 | Psychic | **Psychic** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `STRAIGHT_LINE` • Offset | Supremo (Psychic): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #577 — Solosis → Duosion → Reuniclus — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #577 | **Solosis** | Est. 1 | Psychic | **Psyshock** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `TWO_TILES` • Offset | Supremo (Psychic): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #578 | **Duosion** | ↳ Est. 2 | Psychic | **Psychic** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `STRAIGHT_LINE` • Offset | Supremo (Psychic): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |
| #579 | **Reuniclus** | ↳↳ Est. 3 | Psychic | **Psychic** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `STRAIGHT_LINE` • Offset | Supremo (Psychic): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #580 — Ducklett → Swanna — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #580 | **Ducklett** | Est. 1 | Water / Flying | **Aerial Ace** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 80 | `TWO_TILES` • Dash | Supremo (Flying): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #581 | **Swanna** | ↳ Est. 2 | Water / Flying | **Hurricane** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 120 | `TWO_TILES` • Offset | Supremo (Flying): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #582 — Vanillite → Vanillish → Vanilluxe — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #582 | **Vanillite** | Est. 1 | Ice | **Ice Beam** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Supremo (Ice): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #583 | **Vanillish** | ↳ Est. 2 | Ice | **Ice Beam** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `STRAIGHT_LINE` • Projectile | Supremo (Ice): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |
| #584 | **Vanilluxe** | ↳↳ Est. 3 | Ice | **Blizzard** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `ROOM` • Area | Supremo (Ice): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #585 — Deerling → Sawsbuck — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #585 | **Deerling** | Est. 1 | Normal / Grass | **Horn Leech** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 80 | `TWO_TILES` • Dash | Supremo (Grass): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #586 | **Sawsbuck** | ↳ Est. 2 | Normal / Grass | **Horn Leech** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 110 | `TWO_TILES` • Dash | Supremo (Grass): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #587 — Emolga *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #587 | **Emolga** | Único | Electric / Flying | **Discharge** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 100 | `ROOM` • Area | Supremo (Electric): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #588 — Karrablast → Escavalier — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #588 | **Karrablast** | Est. 1 | Bug | **X-Scissor** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Bug): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #589 | **Escavalier** | ↳ Est. 2 | Bug / Steel | **X-Scissor** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Bug): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #590 — Foongus → Amoonguss — ✅ Coerente (Status/Debuff)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #590 | **Foongus** | Est. 1 | Grass / Poison | **Spore** | ⚙️ Auto | Status/Debuff | Mais Próximo (`nearest`) | 110 | `ROOM` • Area | Esporos hipnóticos potentes: Sono (SLP) em área! |
| #591 | **Amoonguss** | ↳ Est. 2 | Grass / Poison | **Spore** | ⚙️ Auto | Status/Debuff | Mais Próximo (`nearest`) | 110 | `ROOM` • Area | Esporos hipnóticos potentes: Sono (SLP) em área! |

### #592 — Frillish → Jellicent — ✅ Coerente (Clima)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #592 | **Frillish** | Est. 1 | Water / Ghost | **Rain Dance** | ⚙️ Auto | Clima | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Invoca Chuva na arena por 25s (+50% Água, -50% Fogo). |
| #593 | **Jellicent** | ↳ Est. 2 | Water / Ghost | **Rain Dance** | ⚙️ Auto | Clima | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Invoca Chuva na arena por 25s (+50% Água, -50% Fogo). |

### #594 — Alomomola *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #594 | **Alomomola** | Único | Water | **Wish** | ⭐ Curada | Cura Aliado | Aliado Ferido (`best_heal_ally`) | 110 | `ALLIES` • Cura Aliado | Cura o aliado mais necessitado em 40% do HP máx. |

### #595 — Joltik → Galvantula — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #595 | **Joltik** | Est. 1 | Bug / Electric | **Bug Buzz** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `AROUND` • Area | Supremo (Bug): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #596 | **Galvantula** | ↳ Est. 2 | Bug / Electric | **Bug Buzz** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `AROUND` • Area | Supremo (Bug): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #597 — Ferroseed → Ferrothorn — ✅ Coerente (Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #597 | **Ferroseed** | Est. 1 | Grass / Steel | **Iron Defense** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Blindagem metálica: ganha DEF +2. |
| #598 | **Ferrothorn** | ↳ Est. 2 | Grass / Steel | **Iron Defense** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 80 | `SELF` • Próprio | Blindagem metálica: ganha DEF +2. |

### #599 — Klink → Klang → Klinklang — ✅ Coerente (Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #599 | **Klink** | Est. 1 | Steel | **Shift Gear** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 100 | `SELF` • Próprio | Engrenagens aceleradas: ganha ATK +1 e SPE +2! |
| #600 | **Klang** | ↳ Est. 2 | Steel | **Shift Gear** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 100 | `SELF` • Próprio | Engrenagens aceleradas: ganha ATK +1 e SPE +2! |
| #601 | **Klinklang** | ↳↳ Est. 3 | Steel | **Shift Gear** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 100 | `SELF` • Próprio | Engrenagens aceleradas: ganha ATK +1 e SPE +2! |

### #602 — Tynamo → Eelektrik → Eelektross — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #602 | **Tynamo** | Est. 1 | Electric | **Spark** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 80 | `TWO_TILES` • Dash | Supremo (Electric): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #603 | **Eelektrik** | ↳ Est. 2 | Electric | **Wild Charge** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 80 | `STRAIGHT_LINE` • Dash | Supremo (Electric): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #604 | **Eelektross** | ↳↳ Est. 3 | Electric | **Wild Charge** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 110 | `STRAIGHT_LINE` • Dash | Supremo (Electric): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #605 — Elgyem → Beheeyem — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #605 | **Elgyem** | Est. 1 | Psychic | **Psychic** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Offset | Supremo (Psychic): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #606 | **Beheeyem** | ↳ Est. 2 | Psychic | **Psychic** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `STRAIGHT_LINE` • Offset | Supremo (Psychic): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #607 — Litwick → Lampent → Chandelure — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #607 | **Litwick** | Est. 1 | Ghost / Fire | **Shadow Ball** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `STRAIGHT_LINE` • Projectile | Supremo (Ghost): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #608 | **Lampent** | ↳ Est. 2 | Ghost / Fire | **Overheat** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `AROUND` • Area | Supremo (Fire): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |
| #609 | **Chandelure** | ↳↳ Est. 3 | Ghost / Fire | **Overheat** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 120 | `AROUND` • Area | Supremo (Fire): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #610 — Axew → Fraxure → Haxorus — ✅ Coerente (Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #610 | **Axew** | Est. 1 | Dragon | **Dragon Dance** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 100 | `SELF` • Próprio | Dança mística: ganha ATK +1 e SPE +1. |
| #611 | **Fraxure** | ↳ Est. 2 | Dragon | **Dragon Dance** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 100 | `SELF` • Próprio | Dança mística: ganha ATK +1 e SPE +1. |
| #612 | **Haxorus** | ↳↳ Est. 3 | Dragon | **Dragon Dance** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 100 | `SELF` • Próprio | Dança mística: ganha ATK +1 e SPE +1. |

### #613 — Cubchoo → Beartic — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #613 | **Cubchoo** | Est. 1 | Ice | **Ice Punch** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Ice): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #614 | **Beartic** | ↳ Est. 2 | Ice | **Icicle Crash** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `STRAIGHT_LINE` • Throw | Supremo (Ice): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #615 — Cryogonal *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #615 | **Cryogonal** | Único | Ice | **Recover** | ⚙️ Auto | Cura Própria | Próprio Pokémon (`self`) | 110 | `SELF` • Próprio | Recupera 48% do próprio HP máximo. |

### #616 — Shelmet → Accelgor — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #616 | **Shelmet** | Est. 1 | Bug | **Bug Buzz** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `AROUND` • Area | Supremo (Bug): +45% de poder (Special), acerto garantido e efeito dobrado. |
| #617 | **Accelgor** | ↳ Est. 2 | Bug | **Bug Buzz** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `AROUND` • Area | Supremo (Bug): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #618 — Stunfisk *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #618 | **Stunfisk** | Único | Ground / Electric | **Thunderbolt** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `TWO_TILES_CORNERS` • Projectile | Supremo (Electric): +75% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #619 — Mienfoo → Mienshao — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #619 | **Mienfoo** | Est. 1 | Fighting | **Force Palm** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 80 | `TWO_TILES` • Dash | Supremo (Fighting): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #620 | **Mienshao** | ↳ Est. 2 | Fighting | **High Jump Kick** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 120 | `STRAIGHT_LINE` • Dash | Supremo (Fighting): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #621 — Druddigon *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #621 | **Druddigon** | Único | Dragon | **Outrage** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Dragon): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #622 — Golett → Golurk — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #622 | **Golett** | Est. 1 | Ground / Ghost | **Bulldoze** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 80 | `AROUND` • Area | Supremo (Ground): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #623 | **Golurk** | ↳ Est. 2 | Ground / Ghost | **Earthquake** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `ROOM` • Area | Supremo (Ground): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #624 — Pawniard → Bisharp — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #624 | **Pawniard** | Est. 1 | Dark / Steel | **Night Slash** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 80 | `TWO_TILES` • Dash | Supremo (Dark): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #625 | **Bisharp** | ↳ Est. 2 | Dark / Steel | **Iron Head** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 100 | `TWO_TILES` • Dash | Supremo (Steel): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #626 — Bouffalant *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #626 | **Bouffalant** | Único | Normal | **Swords Dance** | ⚙️ Auto | Buff Próprio | Próprio Pokémon (`self`) | 90 | `SELF` • Próprio | Dança feroz: ganha ATK +2. |

### #627 — Rufflet → Braviary — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #627 | **Rufflet** | Est. 1 | Normal / Flying | **Brave Bird** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 100 | `STRAIGHT_LINE` • Dash | Supremo (Flying): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |
| #628 | **Braviary** | ↳ Est. 2 | Normal / Flying | **Brave Bird** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 110 | `STRAIGHT_LINE` • Dash | Supremo (Flying): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #629 — Vullaby → Mandibuzz — ✅ Coerente (Buff Time)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #629 | **Vullaby** | Est. 1 | Dark / Flying | **Tailwind** | ⚙️ Auto | Buff Time | Aliados Próximos (`nearby_allies`) | 90 | `AURA (4t)` • Buff Time | Vento favorável: você e aliados em até 4 tiles ganham SPE +1. |
| #630 | **Mandibuzz** | ↳ Est. 2 | Dark / Flying | **Tailwind** | ⚙️ Auto | Buff Time | Aliados Próximos (`nearby_allies`) | 90 | `AURA (4t)` • Buff Time | Vento favorável: você e aliados em até 4 tiles ganham SPE +1. |

### #631 — Heatmor *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #631 | **Heatmor** | Único | Fire | **Fire Blast** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 110 | `TWO_TILES_CORNERS` • Projectile | Supremo (Fire): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #632 — Durant *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #632 | **Durant** | Único | Bug / Steel | **X-Scissor** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 100 | `IN_FRONT` • Attack | Supremo (Bug): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #633 — Deino → Zweilous → Hydreigon — ✅ Coerente (Dano)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #633 | **Deino** | Est. 1 | Dark / Dragon | **Crunch** | ⚙️ Auto | Dano | Mais Próximo (`nearest`) | 80 | `IN_FRONT` • Attack | Supremo (Dark): +45% de poder (Physical), acerto garantido e efeito dobrado. |
| #634 | **Zweilous** | ↳ Est. 2 | Dark / Dragon | **Dragon Rush** | ⚙️ Auto | Dano | Mais Distante (Range) (`farthest`) | 100 | `STRAIGHT_LINE` • Dash | Supremo (Dragon): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |
| #635 | **Hydreigon** | ↳↳ Est. 3 | Dark / Dragon | **Draco Meteor** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 120 | `ROOM` • Area | Supremo (Dragon): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #636 — Larvesta → Volcarona — ⚠️ Papéis mistos (Dano / Buff Próprio)

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #636 | **Larvesta** | Est. 1 | Bug / Fire | **Flare Blitz** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 100 | `STRAIGHT_LINE` • Dash | Supremo (Fire): +75% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |
| #637 | **Volcarona** | ↳ Est. 2 | Bug / Fire | **Quiver Dance** | ⭐ Curada | Buff Próprio | Próprio Pokémon (`self`) | 110 | `SELF` • Próprio | Dança graciosa: ganha SpA +1, SpD +1 e SPE +1. |

### #638 — Cobalion *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #638 | **Cobalion** | Único | Steel / Fighting | **Sacred Sword** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 110 | `TWO_TILES` • Dash | Supremo (Fighting): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #639 — Terrakion *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #639 | **Terrakion** | Único | Rock / Fighting | **Close Combat** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 120 | `IN_FRONT` • Attack | Supremo (Fighting): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #640 — Virizion *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #640 | **Virizion** | Único | Grass / Fighting | **Sacred Sword** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 110 | `TWO_TILES` • Dash | Supremo (Fighting): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #641 — Tornadus *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #641 | **Tornadus** | Único | Flying | **Hurricane** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 120 | `TWO_TILES` • Offset | Supremo (Flying): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #642 — Thundurus *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #642 | **Thundurus** | Único | Electric / Flying | **Thunder** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 120 | `STRAIGHT_LINE` • Throw | Supremo (Electric): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #643 — Reshiram *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #643 | **Reshiram** | Único | Dragon / Fire | **Blue Flare** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 130 | `TWO_TILES_CORNERS` • Projectile | Supremo (Fire): +130% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #644 — Zekrom *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #644 | **Zekrom** | Único | Dragon / Electric | **Bolt Strike** | ⭐ Curada | Dano | Mais Distante (Range) (`farthest`) | 130 | `STRAIGHT_LINE` • Dash | Supremo (Electric): +130% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #645 — Landorus *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #645 | **Landorus** | Único | Ground / Flying | **Earthquake** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 120 | `ROOM` • Area | Supremo (Ground): +105% de poder (Physical) + Área Ampliada, acerto garantido e efeito dobrado. |

### #646 — Kyurem *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #646 | **Kyurem** | Único | Dragon / Ice | **Glaciate** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 130 | `ROOM` • Area | Supremo (Ice): +130% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #647 — Keldeo *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #647 | **Keldeo** | Único | Water / Fighting | **Secret Sword** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 120 | `IN_FRONT` • Attack | Supremo (Fighting): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #648 — Meloetta *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #648 | **Meloetta** | Único | Normal / Psychic | **Hyper Voice** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 120 | `ROOM` • Area | Supremo (Normal): +105% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |

### #649 — Genesect *(Estágio Único)*

| #Dex | Pokémon | Estágio | Tipos | Ultimate | Origem | Papel | Foco | ⚡ | Range / Ação | Efeito |
|---|---|---|---|---|---|---|---|---:|---|---|
| #649 | **Genesect** | Único | Bug / Steel | **Techno Blast** | ⭐ Curada | Dano | Mais Próximo (`nearest`) | 130 | `SPECIAL` • WaveMotion | Supremo (Normal): +130% de poder (Special) + Área Ampliada, acerto garantido e efeito dobrado. |
