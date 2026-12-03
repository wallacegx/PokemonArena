# Especificação de Implementação — Battle Tower & Sistema de Held Items

> **Stack alvo:** TypeScript + Phaser 3 + Vite + Python (`tools/`)  
> **Princípio central:** reutilizar ao máximo os módulos existentes ([ArenaScene.ts](file:///c:/PokemonArena/src/phaser/ArenaScene.ts), [ArenaUnit.ts](file:///c:/PokemonArena/src/phaser/ArenaUnit.ts), [StatusCalculator.ts](file:///c:/PokemonArena/src/core/StatusCalculator.ts), [PokemonInstance.ts](file:///c:/PokemonArena/src/core/PokemonInstance.ts), [GameDatabase.ts](file:///c:/PokemonArena/src/core/GameDatabase.ts), [PlayerData.ts](file:///c:/PokemonArena/src/core/PlayerData.ts), [MapEditorModal.ts](file:///c:/PokemonArena/src/ui/modals/MapEditorModal.ts)).  
> **Proibido:** criar sistemas paralelos de batalha/Boss, tabelas manuais de dificuldade ou lógica hardcoded fora de constantes/configs.

---

## 1. Visão Geral & Decisões Fechadas

| Tópico | Decisão |
| :--- | :--- |
| **Desbloqueio da Torre** | Aparece como **modo de jogo separado** na barra principal após vencer o **Champion de Kanto** (`CHAMPION_STAGE_ID` em `kantoMaps.ts` + `DEV_UNLOCK_BATTLE_TOWER` para testes). |
| **Mapa da Torre** | Mapa dedicado `battle_tower` marcado com `hiddenInMapSelector: true` (não aparece na seleção normal de rotas/ginásios, mas usa o motor padrão da `ArenaScene` e pode ser editado no `MapEditorModal`). |
| **Fluxo da Run** | Jogador escolhe qualquer andar já desbloqueado (`1..100`) → subida contínua (`N → N+1 → ...`) mantendo o **HP atual** entre ondas (limpando status negativos e estágios) → termina somente quando todos os Pokémon aliados morrerem (ou concluir o andar `100`). |
| **Economia na Torre** | **Sem captura**, **sem XP/Gold** (recompensa exclusiva em Held Items) e **sem penalidade de 10% Gold na derrota**. |
| **Raridade de Held Items** | Derivada automaticamente da faixa de upgrade (`+0~+4` Comum, `+5~+9` Incomum, `+10~+14` Raro, `+15~+19` Épico, `+20~+26` Lendário) — simplifica drops e evita travar fusões. |
| **Slots por Pokémon** | `MAX_HELD_ITEM_SLOTS = 1` inicialmente, porém estruturado com **array** `heldItemIds: string[]` desde o dia 1 para habilitar 2+ slots alterando uma única constante. |
| **Evolução de Held Items** | Gratuita: dois itens idênticos (`templateId` + `level`) se fundem em `level + 1`, até `+26`, com botão **"Auto-Fundir pares"**. |

---

## 2. Sistema de Held Items

### 2.1 Configuração & Fórmulas (`src/data/heldItems.ts`)

Todas as constantes numéricas ficam centralizadas neste módulo:

```ts
export const MAX_HELD_ITEM_LEVEL = 26;
export const MAX_HELD_ITEM_SLOTS = 1; // Fácil expandir para 2+ slots depois
export const SCALING_MAX_DURATION_SEC = 90;
```

#### Raridade Automática por Faixa de Nível

| Faixa de Upgrade | Raridade | Cor sugerida |
| :--- | :--- | :--- |
| `+0` até `+4` | **Comum** | `#94a3b8` |
| `+5` até `+9` | **Incomum** | `#22c55e` |
| `+10` até `+14` | **Raro** | `#38bdf8` |
| `+15` até `+19` | **Épico** | `#a855f7` |
| `+20` até `+26` | **Lendário** | `#f59e0b` |

Função pura `getHeldItemRarity(level: number)` retorna `{ id, label, color }` diretamente da tabela de faixas acima.

#### Categorias, Atributos Base (`+0`) e Escala até `+26`

Toda magnitude é calculada por fórmula determinística `calcHeldItemValue(template, level)` (nunca tabela manual de 27 entradas):

1. **Stat Puro (`atk`, `def`, `spa`, `spd`, `spe`)**
   - Valor base (`+0`): `+10%` (`0.10`)
   - Escala por nível: `+1.0%` por upgrade → `0.10 + level * 0.01` (`+36%` no `+26`).
2. **Stat Trade-off (bônus + penalidade)**
   - Ex.: `+15% Attack / -10% Speed` (e variantes combinando `atk/spa/def/spd/spe`).
   - Bônus positivo no `+0`: `+15%` (`0.15`), escala `0.15 + level * 0.0125` (`+47.5%` no `+26`).
   - Penalidade: fixa em `-10%` (`-0.10`) para o item sempre parecer evolução pura ao subir de nível.
3. **Tipo — Type Boost** (1 template por tipo em `ALL_TYPES`)
   - Multiplicador de dano para golpes daquele tipo.
   - Base (`+0`): `+15%` (`0.15`), escala `0.15 + level * 0.0125` (`+47.5%` no `+26`).
4. **Tipo — Type Damage Reduction** (1 template por tipo em `ALL_TYPES`)
   - Redução de dano recebido daquele tipo.
   - Base (`+0`): `33%` (`0.33`).
   - Escala assintótica com teto seguro (nunca chega a `100%`):
     $$\text{reduction}(L) = 1 - 0.67 \times 0.975^{L}$$
     *Exemplos:* `+0 ≈ 33.0%`, `+10 ≈ 48.0%`, `+26 ≈ 65.3%`.
5. **Sustentação**
   - **Regen:** `+0 = 0.5%` do HP máximo por tick de combate (escala `0.005 + level * 0.0005`, teto `+26 = 1.8%/tick`).
   - **Lifesteal:** `+0 = 5%` do dano causado convertido em cura (escala `0.05 + level * 0.005`, teto `+26 = 18%`).
   - **Reflect:** `+0 = 6%` do dano sofrido devolvido ao atacante (escala `0.06 + level * 0.005`, teto `+26 = 19%`).
6. **Scaling Temporal (bônus progressivo até 90s de batalha)**
   - Ex.: `+10% → +15%` em até `90s` (`+0`), com versão para cada atributo ofensivo/defensivo.
   - No nível `L`:
     - `minPct = 0.10 + L * 0.01` (`10% → 36%`)
     - `maxPct = 0.15 + L * 0.0125` (`15% → 47.5%`)
     - `bonusAtual = minPct + (maxPct - minPct) * Math.min(1, battleTimeSec / 90)`.

---

### 2.2 Modelo de Dados, Persistência & Fusão (`src/core/HeldItemSystem.ts` + `PlayerData.ts`)

```ts
export interface HeldItemInstance {
  uid: string;
  templateId: string;
  level: number; // 0..26
}
```

- **Em `PlayerDataStore` / `SavePayload` (`src/core/PlayerData.ts`):**
  - Adicionar `public heldItems: HeldItemInstance[] = [];`.
  - Migração transparente ao carregar saves antigos (`p.heldItems ?? []`).
  - Helpers: `addHeldItem(templateId, level)`, `removeHeldItemsByUid(uids)`, `getHeldItemByUid(uid)`, `isHeldItemEquipped(uid)`.
- **Em `PokemonInstance` / `SerializedPokemonInstance` (`src/core/PokemonInstance.ts`):**
  - Trocar/adicionar `public heldItemIds: string[] = [];` (salvo no JSON, máx. `MAX_HELD_ITEM_SLOTS` itens).
  - Helpers: `equipHeldItem(slotIndex, uid)`, `unequipHeldItem(slotIndex)` e `getEquippedHeldItemIds()`.
  - Caso um item seja fundido ou consumido, garantir limpeza automática de referência (`unequip`).
- **Motor de Evolução (`src/core/HeldItemSystem.ts`):**
  - `canFuseItems(a, b)`: `a.uid !== b.uid && a.templateId === b.templateId && a.level === b.level && a.level < MAX_HELD_ITEM_LEVEL && !isEquipped(a) && !isEquipped(b)`.
  - `fuseHeldItems(store, uidA, uidB)`: remove ambos, cria 1 nova instância com `level + 1`, salva e retorna o item evoluído.
  - `autoFuseAllPairs(store)`: percorre do nível `0` ao `25` agrupando itens livres por `(templateId, level)`, fundindo aos pares em cascata até não restarem pares elegíveis, e retorna um resumo `{ fusionsCount, resultItems }`.

---

### 2.3 Integração no Combate (`StatusCalculator.ts`, `ArenaUnit.ts`, `ArenaScene.ts`)

1. **`computeHeldItemModifiers(items: HeldItemInstance[], battleTimeSec: number)`**
   - Itera **todos** os itens em `instanceData.heldItemIds` (funciona idêntico com `1`, `2` ou `N` slots).
   - Agrega:
     - `statMults: Record<"atk"|"def"|"spa"|"spd"|"spe", number>` (ex.: `1 + sumPct`)
     - `typeBoosts: Record<string, number>`
     - `typeReductions: Record<string, number>` (combinados multiplicativamente: `mult *= (1 - red)`)
     - `regenPct`, `lifestealPct`, `reflectPct`
2. **Estatísticas e Tempo (`ArenaUnit.ts` & `ArenaScene.ts`)**
   - Expor `getBattleTime?: () => number` em `ArenaContext` (usando `this.battleTime` da `ArenaScene`).
   - `ArenaUnit.getStat(key)` aplica `mods.statMults[key]` após natureza/estágios (recalculando escala de velocidade se o scaling temporal cruzar faixas, ou atualizando `ticksBetweenMoves` ao agir).
3. **Dano Elemental (`StatusCalculator.ts`)**
   - Estender `CalculateDamageOptions` com:
     - `attackerTypeBoostMult?: number`
     - `defenderTypeReductionMult?: number`
   - Aplicar ambos no cálculo final antes de arredondar.
4. **Sustentação (`ArenaUnit.ts`)**
   - **Lifesteal:** em `executeAction` após causar dano (`totalDealt > 0`), cura `Math.floor(totalDealt * mods.lifestealPct)` com texto flutuante verde `+X`.
   - **Reflect:** em `applyDamageResult` (apenas para dano direto de ataque, usando `options?: { isReflect?: boolean }` para impedir loop infinito de reflect-sobre-reflect), devolve `Math.max(1, Math.floor(effective * mods.reflectPct))` ao atacante.
   - **Regen:** em `processStatusTick` (ou método dedicado por ação/tick de batalha), cura `Math.max(1, Math.floor(this.maxHp * mods.regenPct))` se `currentHp < maxHp`.

---

### 2.4 Interface de Held Items (`StatusModal.ts` & `HeldItemsModal.ts`)

- **No `StatusModal.ts`:**
  - Seção **"Held Items"** renderizando `MAX_HELD_ITEM_SLOTS` slots.
  - Clique no slot abre seletor de itens livres da mochila para equipar/desequipar ou trocar na hora, exibindo nome, `+N`, badge de raridade e resumo dos bônus já calculados para o nível atual.
- **No `HeldItemsModal.ts` (botão na barra superior ou dentro da Mochila):**
  - Grade de inventário com filtro por categoria (`Todos`, `Stat`, `Tipo`, `Sustentação`, `Scaling`) e indicador `Equipado` quando em uso.
  - Seleção de 2 itens iguais para fusão manual (`+N + +N → +(N+1)`) com prévia dos atributos antes/depois.
  - Botão **"Auto-Fundir pares"** em destaque no topo.

---

## 3. Pipeline Python — Dados da Battle Tower (`tools/build_battle_tower_pool.py`)

Cumprindo a restrição de **nunca calcular BST em runtime** e reutilizar o catálogo existente:

- **Entrada:** [pokedex_pmdo.json](file:///c:/PokemonArena/public/assets/data/pokedex_pmdo.json) (respeitando `released === true` e `dex_id <= MAX_DEX_ID`, ou filtro configurável).
- **Processamento offline (`python tools/build_battle_tower_pool.py`):**
  1. Calcula `bst = hp + atk + def + spa + spd + spe` de cada espécie válida.
  2. Ordena a lista por `(bst, dex_id)` crescente.
  3. Constrói:
     - `pool`: lista ordenada de `{ dex_id, slug, bst }`
     - `unique_bsts`: array ordenado de valores únicos de BST
     - `bst_start_index`: mapa `{ [bst]: firstIndexInPool }`
- **Saída:** `public/assets/data/battle_tower_pool.json`
- **Carregamento no jogo (`GameDatabase.ts`):** carregado **uma única vez** dentro de `gameDb.load()` em paralelo aos demais JSONs.

### Algoritmo de Seleção em Runtime (`BattleTowerManager.ts`)

Sem nenhuma tabela manual por andar:

```ts
const percentile = (floor - 1) / (MAX_TOWER_FLOORS - 1); // 0.0 (andar 1) .. 1.0 (andar 100)
const bstIdx = Math.min(
  pool.unique_bsts.length - 1,
  Math.floor(percentile * (pool.unique_bsts.length - 1))
);
const minBst = pool.unique_bsts[bstIdx];
const startIdx = pool.bst_start_index[String(minBst)] ?? 0;
const chosenIdx = rng.rangeInt(startIdx, pool.pool.length - 1);
const species = pool.pool[chosenIdx];
```

---

## 4. Battle Tower — Regras, Ondas, Bosses & Recompensas

### 4.1 Acesso, Mapa Oculto & Estado Persistente

- **Desbloqueio (`PlayerData.ts`):**
  - Método `isBattleTowerUnlocked()`: verifica `Boolean(this.mapCleared[CHAMPION_STAGE_CLEAR_KEY]) || DEV_UNLOCK_BATTLE_TOWER`.
  - Novo campo salvo em `SavePayload`: `public battleTowerMaxFloor = 1;` (`1..100`).
  - Ao vencer o andar `F`, atualiza `battleTowerMaxFloor = Math.max(battleTowerMaxFloor, Math.min(100, F + 1))`.
- **Mapa dedicado oculto:**
  - Registrar mapa `battle_tower` (inicialmente `17x11` aberto/estilizado com tileset de torre) com `hiddenInMapSelector: true`.
  - `MapSelectorModal.ts` filtra `!stage.hiddenInMapSelector`, mantendo a Torre fora da lista de rotas/ginásios.
- **Entrada na UI (`AppShell.ts`):**
  - Quando desbloqueada, exibe botão **`🏰 Battle Tower`** na barra superior abrindo o modal seletor de andar (`1` até `battleTowerMaxFloor`, destacando andares de Boss a cada 5 andares).

### 4.2 Loop de Run e Ondas (`src/core/BattleTowerManager.ts` + `ArenaScene.ts`)

```ts
export const TOWER_CONFIG = {
  maxFloors: 100,
  bossEveryFloors: 5,
  resetScalingEachWave: true,
  noXpNoGold: true,
  allowCapture: false,
} as const;
```

Fluxo passo a passo:
1. Jogador escolhe `startFloor` (`1..battleTowerMaxFloor`) e posiciona seu time na arena normalmente.
2. **Início da Onda (`currentFloor`):**
   - Calcula **nível dos inimigos**: `level = currentFloor * 10 + rng.rangeInt(0, 9)` (ex.: andar `1 → 10..19`, andar `50 → 500..509`, andar `100 → 1000..1009`) passado como `virtualLevel`.
   - Conta aliados vivos atuais (`aliveCount`).
   - Checa se é **andar de Boss**: `isBossFloor = currentFloor % 5 === 0`.
   - **Composição da Onda:**
     - **Andar comum:** `aliveCount` Pokémon comuns sorteados pelo algoritmo de percentil de BST.
     - **Andar de Boss (`isBossFloor`):**
       - `aliveCount === 6` → `2 Bosses`
       - `aliveCount === 4 || aliveCount === 5` → `1 Boss` + `(aliveCount - 3)` Pokémon comuns
       - `aliveCount <= 3` → `1 Boss`
   - Todos os inimigos são spawnados com `isBoss` usando **o sistema existente** (`PokemonInstance.create(..., { isBoss })` + `BOSS_MULTIPLIERS` de `StatusCalculator.ts`), posicionados em **células livres e caminháveis** da arena (`isWalkable(x, y) && getUnitAt(x, y) === null`, priorizando metade inimiga/direita com fallback para qualquer célula livre).
3. **Batalha da Onda:**
   - Executa no mesmo motor da `ArenaScene` (velocidade `1x/2x/4x`, VFX/SFX PMDO, Held Items ativos).
   - **Se o jogador vencer a onda:**
     - Registra `floorsCleared += 1` e `highestFloorCleared = currentFloor`.
     - Desbloqueia `currentFloor + 1` (se `<= 100`).
     - Salva `HP atual` de cada aliado vivo (`carryOverHpByUid.set(unit.instanceData.uniqueId, unit.currentHp)`).
     - Se `currentFloor === 100`: finaliza a run com vitória máxima e entrega recompensas.
     - Caso contrário: avança `currentFloor += 1`, exibe banner rápido `"Andar N"` na arena e inicia a próxima onda mantendo apenas os aliados sobreviventes com seus HPs preservados (limpando status negativos, estágios e cooldowns; mantendo posições atuais).
   - **Se todos os aliados morrerem:**
     - Encerra a run, **não** desconta 10% de Gold, e abre a tela de recompensas da Battle Tower.

### 4.3 Fórmula de Recompensas ao Fim da Run

#### Quantidade de Itens (baseada apenas em `floorsCleared` na run)

```ts
export const TOWER_DROP_QTY_DIVISOR = 10;
```

- Fórmula padrão seguindo a tabela especificada:
  - Se perdeu logo no primeiro andar sem limpar nenhum (`floorsCleared === 0`), **regra configurável:**
    - `MIN_ITEMS_ON_ZERO_CLEARS = 1` (segue literalmente `0~9 → 1 item`, `10~19 → 2 itens`, ..., `90~99 → 10 itens`, `100 → 11 itens`):
      $$\text{qty} = \left\lfloor \frac{\text{floorsCleared}}{10} \right\rfloor + 1$$
    - *(Caso prefira não premiar suicídio instantâneo no andar 1 só pra farmar `+0`, basta trocar `MIN_ITEMS_ON_ZERO_CLEARS` para exigir `floorsCleared >= 1` antes de aplicar a fórmula).*

#### Qualidade / Nível dos Itens (baseada apenas em `highestFloorCleared` na run)

- Se `highestFloorCleared === 0`, centro `= 0` (ou não gera qualidade avançada).
- Para `highestFloorCleared >= 1`:
  ```ts
  let dropCenter = Math.floor(highestFloorCleared / 5) + 1;
  if (highestFloorCleared % 5 === 0) {
    dropCenter += 1;
  }
  ```
- **Distribuição dos pesos** (configurável em constante `DROP_OFFSET_WEIGHTS`):
  - `dropCenter - 2`: `5%`
  - `dropCenter - 1`: `25%`
  - `dropCenter`: `40%`
  - `dropCenter + 1`: `25%`
  - `dropCenter + 2`: `5%`
- Resultado sempre clampado em `[0, 26]`, sorteando o `templateId` uniformemente entre todos os templates configurados em `heldItems.ts` (ou por pesos configuráveis por categoria).

---

## 5. Ordem de Execução Recomendada

### Fase 1 — Dados Python & Banco
- [ ] Criar `tools/build_battle_tower_pool.py` e gerar `public/assets/data/battle_tower_pool.json`.
- [ ] Carregar `battle_tower_pool.json` uma vez em `GameDatabase.ts` e expor `getBattleTowerPool()`.
- [ ] Adicionar mapa oculto `battle_tower` (`hiddenInMapSelector: true`) e filtrar mapas ocultos em `MapSelectorModal.ts`.

### Fase 2 — Catálogo, Persistência & Fusão de Held Items
- [ ] Criar `src/data/heldItems.ts` (constantes, templates Stat / Trade-off / Type Boost / Type Reduction / Regen / Lifesteal / Reflect / Scaling, raridade por faixa e fórmulas `+0..+26`).
- [ ] Criar `src/core/HeldItemSystem.ts` (`computeHeldItemModifiers`, `canFuseItems`, `fuseHeldItems`, `autoFuseAllPairs`).
- [ ] Atualizar `PokemonInstance.ts` (`heldItemIds: string[]`) e `PlayerData.ts` (`heldItems`, `battleTowerMaxFloor`, `isBattleTowerUnlocked()`).

### Fase 3 — Combate & UI de Held Items
- [ ] Estender `CalculateDamageOptions` em `StatusCalculator.ts` com boost/redução elemental.
- [ ] Integrar `heldItemIds`, `Regen`, `Lifesteal`, `Reflect` (sem loop infinito) e `Scaling 90s` em `ArenaUnit.ts` e `ArenaScene.ts` (`getBattleTime`).
- [ ] Adicionar slots equipáveis no `StatusModal.ts` e criar `HeldItemsModal.ts` (inventário + fusão + Auto-Fundir pares).

### Fase 4 — Motor & UI da Battle Tower
- [ ] Criar `src/core/BattleTowerManager.ts` (geração de andar, algoritmo BST percentil, regras de Boss `6 → 2 Bosses`, `4–5 → 1 Boss + (alive-3)`, `≤3 → 1 Boss`, cálculo de drops).
- [ ] Adicionar suporte a ondas contínuas + `carryOverHp` em `ArenaScene.ts` (reutilizando render, combate, Boss e VFX).
- [ ] Adicionar botão `🏰 Battle Tower` (desbloqueado pós-Champion), seletor de andar e modal pós-run de Held Items em `AppShell.ts`.

### Fase 5 — Verificação Final
- [ ] Validar `npm.cmd run typecheck` e `npm.cmd run build` sem erros.
- [ ] Validar fórmulas de Held Items nos limites `+0`, `+10` e `+26` (conferindo que Redução de Tipo nunca passa de ~65% e Regen/Lifesteal não quebram).
- [ ] Testar fluxo completo: selecionar andar → sobreviver ondas mantendo HP → Boss de andar `% 5 === 0` → derrota entrega apenas Held Items → Auto-Fundir no modal → equipar e conferir bônus em batalha → recarregar página e validar persistência do save.
