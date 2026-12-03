# Backlog de Pendências & Melhorias — Pokémon Arena

> Todos os 7 itens abaixo foram resolvidos e validados.

---

## 1. ✅ Resolvido — Separação entre Ginásio (`[GYM]`) e Batalha contra Treinador
- Separadas as flags `isGym` (apenas os 8 Ginásios reais de Kanto) e `isTrainerBattle` (rotas/batalhas contra treinadores sem captura) em `tools/import_godot_kanto_maps.py`, `src/data/kantoMaps.ts` (`isNoCaptureBattle`) e `src/ui/modals/MapEditorModal.ts`.

## 2. ✅ Resolvido — Sombra dos Pokémon parecendo que estão voando
- `ArenaUnit.ts` agora mede os limites opacos reais (`measureOpaqueBoundsY`) de topo e base do sprite e ajusta o `Y` do sprite para os pés pousarem diretamente sobre a sombra no chão do tile (`y = 9–10`), preservando o cálculo do `hudOffsetY`.

## 3. ✅ Resolvido — Cabeça / Sprite dos Treinadores sumiu no mapa
- Restaurada a extração e renderização da 3ª camada `Boneco` em `tools/import_godot_kanto_maps.py` sobre `Chao` e `Paredes` (mantendo o grid/paredes originais e exibindo todas as cabeças/sprites dos treinadores nos mapas).

## 4. ✅ Resolvido — Inconsistência de sprites e dimensões dos Pokémon no preview do mapa
- Adicionado `createArenaScaledSprite()` em `src/ui/spriteThumb.ts` usando o mesmo frame `Idle` (`Walk` fallback) da arena com proporção exata em tiles (`32px`/tile) e sombra, aplicado em `src/ui/modals/MapSelectorModal.ts`.

## 5. ✅ Resolvido — Remover indicador de cenário ("Fire Red" e "Cap") na escolha de mapa
- Removido o subheader `"Cenário FireRed • Cap ..."` do cabeçalho de preview em `src/ui/modals/MapSelectorModal.ts` e simplificados os `subtitle`s no `kanto_maps.json`.

## 6. ✅ Resolvido — Level cap aumentando sem derrotar o Ginásio
- Corrigido `PlayerData.getCurrentLevelCap()` para evoluir o Level Cap **exclusivamente** ao conquistar as insígnias dos 8 Ginásios reais (`KANTO_BADGES`) ou completar mapas customizados com `isGym === true` (ignorando treinadores comuns).

## 7. ✅ Resolvido — Sprites do chão quebradas no mapa "Mt. Moon Rockets 3"
- Corrigida a ordem de transformação dos tiles rotacionados do Godot 4 (`TRANSPOSE` `0x4000` antes de `FLIP_H`/`FLIP_V`) em `tools/import_godot_kanto_maps.py` e re-gerados os 144 PNGs das arenas (validado visualmente em `Mt_Moon_Rockets_3.png` e `Mt_Moon_Rockets_2.png`).
