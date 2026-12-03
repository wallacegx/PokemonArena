# Regras do Projeto — Pokémon Mystery Dungeon: AutoBattler Arena

## Compatibilidade Obrigatória com Browser Mobile (Touch + Landscape)
- Este jogo foi projetado para rodar tanto em **Desktop** quanto em **Browser Mobile (Landscape)**, incluindo uso como PWA. Toda alteração de UI/UX deve funcionar confortavelmente em ambos os formatos.
- **Viewport Mobile de referência:** landscape compacto (`max-height: 520px`, ex.: `844×390`), `pointer: coarse`, respeitando `env(safe-area-inset-*)`.
- **Alvos de toque (Touch):** botões, abas, filtros e menus precisam de área clicável confortável (ideal `>= 34–40px` no mobile) e espaçamento que evite toque acidental.
- **Nunca depender só de hover no mobile:** dicas críticas, descrições de habilidade/golpe ou ações importantes não podem existir apenas em `title`/tooltip de mouse — devem ser visíveis em tela ou acessíveis por toque (clique/menu `⋮`/gaveta).
- **Modais e Gavetas compactos:** no mobile landscape, `StatusModal` abre como gaveta lateral direita (`~300px × altura da tela`) e modais usam até `96dvh`. Evite listas verticais longas sem necessidade, repetições de informação e blocos grandes empilhados que forcem scroll excessivo.
- **Banco de Pokémon & Drag-and-Drop:** no mobile, lembre do `touch-action: pan-y` no grid para não quebrar o scroll vertical e do offset vertical de arraste no dedo (`TOUCH_DRAG_OFFSET_Y`).
- **Verificação:** após mudanças de UI, conferir tanto no layout **Desktop** quanto em viewport **Mobile Landscape (`844×390`)**, e rodar `npm.cmd run test:e2e` (que inclui `tests/e2e/mobile-landscape.spec.ts`).
