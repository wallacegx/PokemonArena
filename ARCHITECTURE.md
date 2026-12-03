# PokemonArena — Asset & Data Architecture

Pipeline de extração 100% baseado no ecossistema **Pokémon Mystery Dungeon**:
- **SkyTemple (`skytemple-files`)**: dados nativos da ROM `.nds` de *Pokémon Mystery Dungeon: Explorers of Sky* (moves, Pokédex, VFX e tilesets).
- **PMDCollab / SpriteCollab**: spritesheets em 8 direções (`Normal`, `Shiny` e formas canônicas) com metadados de frame (`AnimData.xml` -> `anim_data.json`).
- **PMDO (`audinowho/DumpAsset`)**: expansão opcional pós-Gen 4 (Gen 5–9) mantendo os mesmos nomes de `range` e `target` do SkyTemple.

---

## 1. Uso do Pipeline (`tools/extract_skytemple_data.py`)

Pré-requisito mínimo (módulos online):
```bash
python -m pip install requests
# opcional: pip install tqdm
```

Pré-requisito adicional para extração nativa de ROM (Módulo 1):
```bash
python -m pip install skytemple-files ndspy pillow
```

Exemplos de execução:
```bash
# Teste rápido (SpriteCollab + PMDO Gen 5-9, sem ROM)
python tools/extract_skytemple_data.py --dex 1,4,6,7,19,25 --pmdo --pmdo-dex 658,887 --pmdo-max-skills 30

# Extrair tudo sem ROM (Gen 1-151 sprites + todos dados PMDO Gen 1-9 + VFX, tilesets e SFX do PMDO)
python tools/extract_skytemple_data.py --dex 1-151 --pmdo --pmdo-all-gens --pmdo-assets

# Extrair apenas VFX, tilesets e SFX do PMDO
python tools/extract_skytemple_data.py --only pmdo_assets

# Extração completa com ROM de Explorers of Sky + Gen 1-151 + PMDO
python tools/extract_skytemple_data.py --rom "caminho\da\rom.nds" --dex 1-151 --pmdo

# Ignorar cache local e baixar/gerar tudo novamente
python tools/extract_skytemple_data.py --dex 1-151 --force
```

---

## 2. Estrutura de Diretórios

```text
PokemonArena/
├── tools/
│   └── extract_skytemple_data.py
├── .cache/
│   └── skytemple_extractor/              # Cache HTTP local (JSON, XML, PNG)
│       ├── spritecollab/
│       └── pmdo/
└── public/
    └── assets/
        ├── data/
        │   ├── moves_skytemple.json      # MovesSkytempleFile (requer ROM)
        │   ├── pokedex_skytemple.json    # PokedexSkytempleFile (requer ROM)
        │   ├── moves_pmdo.json           # MovesPmdoFile (--pmdo)
        │   └── pokedex_pmdo.json         # PokedexPmdoFile (--pmdo)
        ├── sprites/
        │   └── pokemon/
        │       └── {sprite_id}/          # Ex: 0001, 0006_mega_x, 0019_alola, 0025_female
        │           ├── normal/
        │           │   ├── anim_data.json
        │           │   ├── Idle-Anim.png
        │           │   ├── Walk-Anim.png
        │           │   ├── Attack-Anim.png
        │           │   ├── Hurt-Anim.png
        │           │   └── Special-Anim.png (ou Shoot-Anim.png / SpAttack-Anim.png)
        │           └── shiny/
        │               ├── anim_data.json
        │               └── *-Anim.png
        ├── vfx/
        │   ├── vfx_index.json            # VfxIndexFile (ROM SkyTemple)
        │   ├── move_fx_{gfx_id:04d}.png
        │   ├── vfx_pmdo_index.json       # VfxPmdoIndexFile (--pmdo-vfx / --pmdo-assets)
        │   └── pmdo/
        │       └── {AnimIndex}.png       # Ex: Absorb.png, Razor_Leaf.png
        ├── tilesets/
        │   ├── tilesets_index.json       # TilesetsIndexFile (ROM SkyTemple)
        │   ├── dungeon_{i:03d}.png
        │   ├── tilesets_pmdo_index.json  # TilesetsPmdoIndexFile (--pmdo-tilesets / --pmdo-assets)
        │   └── pmdo/
        │       └── {TilesetName}.png     # Ex: BeachCave.png, AppleWoods.png
        └── sfx/
            ├── sfx_pmdo_index.json       # SfxPmdoIndexFile (--pmdo-sfx / --pmdo-assets)
            └── battle/
                └── {SoundName}.ogg       # Ex: DUN_Absorb.ogg
```

---

## 3. Interfaces TypeScript Exatas

> Todas as interfaces abaixo correspondem diretamente ao JSON emitido por `tools/extract_skytemple_data.py`.

```ts
export type Direction8 = "S" | "SE" | "E" | "NE" | "N" | "NW" | "W" | "SW";

export type MoveCategory = "Physical" | "Special" | "Status";

export type WazaMoveRangeName =
  | "IN_FRONT"
  | "TRHEE_IN_FRONT"
  | "AROUND"
  | "ROOM"
  | "TWO_TILES"
  | "STRAIGHT_LINE"
  | "FLOOR"
  | "USER"
  | "IN_FRONT_CORNERS"
  | "TWO_TILES_CORNERS"
  | "SPECIAL";

export type WazaMoveTargetName =
  | "ENEMIES"
  | "ALLIES"
  | "EVERYONE"
  | "USER"
  | "TWO_TURN"
  | "EVERYONE_EXCEPT_USER"
  | "ALLIES_EXCEPT_USER"
  | "SPECIAL";

// ---------------------------------------------------------------------------
// 3.1 public/assets/data/moves_skytemple.json
// ---------------------------------------------------------------------------

export interface SkyTempleMoveFlags {
  affected_by_magic_coat: boolean;
  is_snatchable: boolean;
  uses_mouth: boolean;
  ai_frozen_check: boolean;
  ignores_taunted: boolean;
  max_upgrade_level: number;
  range_check_text: number;
  message_id: number;
}

export interface SkyTempleMove {
  move_id: number;
  native_move_id: number;
  name: string;
  base_power: number;
  accuracy: number;
  miss_accuracy: number;
  pp: number;
  type: string;
  type_id: number;
  category: MoveCategory;
  category_id: number;
  range: WazaMoveRangeName;
  range_id: number;
  target: WazaMoveTargetName;
  target_id: number;
  ai_condition: string;
  ai_condition_id: number;
  ai_condition1_chance: number;
  crit_chance: number;
  number_of_hits: number;
  ai_weight: number;
  gfx_id: number;
  anim_ids: [number, number, number, number];
  sfx_id: number;
  flags: SkyTempleMoveFlags;
}

export interface MovesSkytempleFile {
  source: "skytemple-files";
  rom: string;
  generated_at: string;
  count: number;
  moves: Record<string, SkyTempleMove>;
}

// ---------------------------------------------------------------------------
// 3.2 public/assets/data/pokedex_skytemple.json
// ---------------------------------------------------------------------------

export interface SkyTempleBaseStats {
  hp: number;
  atk: number;
  def: number;
  spa: number;
  spd: number;
}

export interface SkyTempleEvolutionInfo {
  pre_evo_index: number;
  evo_method: string;
  evo_param1: number;
  evo_param2: string;
  can_evolve: boolean;
  evos: number[];
}

export interface SkyTempleLevelUpMove {
  level: number;
  move_id: number;
}

export interface SkyTempleLearnset {
  level_up: SkyTempleLevelUpMove[];
  tm_hm: number[];
  egg: number[];
}

export interface SkyTemplePokemon {
  md_index: number;
  entid: number;
  dex_id: number;
  sprite_id: string;
  name: string;
  gender: string;
  types: string[];
  abilities: string[];
  base_stats: SkyTempleBaseStats;
  body_size: number;
  shadow_size: string;
  movement_type: string;
  base_movement_speed: number;
  exp_yield: number;
  evolutions: SkyTempleEvolutionInfo;
  learnset: SkyTempleLearnset;
}

export interface PokedexSkytempleFile {
  source: "skytemple-files";
  rom: string;
  generated_at: string;
  count: number;
  entries: Record<string, SkyTemplePokemon>;
}

// ---------------------------------------------------------------------------
// 3.3 public/assets/data/moves_pmdo.json
// ---------------------------------------------------------------------------

export interface PmdoVfxAnim {
  anim_indices: string[];
  action_sound: string;
  explode_sound: string;
}

export interface PmdoHitboxBlock {
  action_type: string;
  range: number | null;
  hit_area: number | null;
  stop_at_hit: boolean | null;
  stop_at_wall: boolean | null;
  target_alignments: number | null;
  explosion_range: number | null;
  explosion_target_alignments: number | null;
  vfx_anim: PmdoVfxAnim;
}

export interface PmdoMove {
  move_id: number;
  slug: string;
  name: string;
  description: string;
  released: boolean;
  base_power: number;
  accuracy: number;
  pp: number;
  type: string;
  category: MoveCategory;
  number_of_hits: number;
  effect_chance: number;
  range: WazaMoveRangeName;
  range_id: number;
  target: WazaMoveTargetName;
  target_id: number;
  pmdo_hitbox: PmdoHitboxBlock;
}

export interface MovesPmdoFile {
  source: "pmdo";
  repository: "audinowho/DumpAsset";
  generated_at: string;
  filter: {
    all_gens: boolean;
    min_move_id_exclusive: number | null;
    max_skills_scanned: number | null;
  };
  count: number;
  moves: Record<string, PmdoMove>;
}

// ---------------------------------------------------------------------------
// 3.4 public/assets/data/pokedex_pmdo.json
// ---------------------------------------------------------------------------

export interface PmdoBaseStats {
  hp: number;
  atk: number;
  def: number;
  spa: number;
  spd: number;
  spe: number;
}

export interface PmdoLevelUpMove {
  level: number;
  move_slug: string;
}

export interface PmdoLearnset {
  level_up: PmdoLevelUpMove[];
  teach_skills: string[];
  shared_skills: string[];
  secret_skills: string[];
}

export interface PmdoPokemonForm {
  form_index: number;
  form_name: string;
  generation: number;
  released: boolean;
  temporary: boolean;
  types: string[];
  abilities: string[];
  base_stats: PmdoBaseStats;
  exp_yield: number;
  learnset: PmdoLearnset;
}

export interface PmdoPromotion {
  result: string;
  details: Array<Record<string, unknown>>;
}

export interface PmdoPokemon {
  dex_id: number;
  slug: string;
  sprite_id: string;
  name: string;
  title: string;
  released: boolean;
  promote_from: string | null;
  promotions: PmdoPromotion[];
  types: string[];
  abilities: string[];
  base_stats: PmdoBaseStats;
  exp_yield: number;
  learnset: PmdoLearnset;
  forms: PmdoPokemonForm[];
}

export interface PokedexPmdoFile {
  source: "pmdo";
  repository: "audinowho/DumpAsset";
  generated_at: string;
  filter: {
    all_gens: boolean;
    min_dex_id_exclusive: number | null;
    dex_ids: number[] | null;
  };
  count: number;
  entries: Record<string, PmdoPokemon>;
}

// ---------------------------------------------------------------------------
// 3.5 public/assets/vfx/vfx_index.json
// ---------------------------------------------------------------------------

export interface VfxEntry {
  gfx_id: number;
  sheet: string;
  frame_width: number;
  frame_height: number;
  frame_count: number;
  sheet_width: number;
  sheet_height: number;
}

export interface VfxIndexFile {
  source: "skytemple-files";
  generated_at: string;
  count: number;
  effects: Record<string, VfxEntry>;
}

// ---------------------------------------------------------------------------
// 3.6 public/assets/tilesets/tilesets_index.json
// ---------------------------------------------------------------------------

export interface TilesetEntry {
  tileset_id: number;
  image: string;
  width: number;
  height: number;
  tile_size: number;
  width_in_mtiles: number;
}

export interface TilesetsIndexFile {
  source: "skytemple-files";
  generated_at: string;
  count: number;
  tilesets: Record<string, TilesetEntry>;
}

// ---------------------------------------------------------------------------
// 3.7 public/assets/sprites/pokemon/{sprite_id}/{normal|shiny}/anim_data.json
// ---------------------------------------------------------------------------

export type EssentialAnimName = "Idle" | "Walk" | "Attack" | "Hurt" | "Special";

export interface AnimEntry {
  Sheet: string;
  SourceAnim: string;
  CopyOf: string | null;
  FrameWidth: number;
  FrameHeight: number;
  SheetWidth: number;
  SheetHeight: number;
  Directions: number;
  FrameCount: number;
  Durations: number[];
  RushFrame: number | null;
  HitFrame: number | null;
  ReturnFrame: number | null;
}

export interface AnimDataFile {
  sprite_id: string;
  variant: "normal" | "shiny";
  dex_id: number;
  name: string;
  form: string | null;
  shadow_size: number;
  frame_rate_base: 60;
  direction_order: Direction8[];
  animations: Partial<Record<EssentialAnimName, AnimEntry>>;
}

// ---------------------------------------------------------------------------
// 3.8 public/assets/vfx/vfx_pmdo_index.json
// ---------------------------------------------------------------------------

export interface VfxPmdoEntry {
  name: string;
  sheet: string;
  frame_width: number;
  frame_height: number;
  frame_count: number;
  directions: number;
  dir_type: number;
  sheet_width: number;
  sheet_height: number;
}

export interface VfxPmdoIndexFile {
  source: "pmdo";
  repository: "audinowho/DumpAsset";
  generated_at: string;
  count: number;
  effects: Record<string, VfxPmdoEntry>;
}

// ---------------------------------------------------------------------------
// 3.9 public/assets/tilesets/tilesets_pmdo_index.json
// ---------------------------------------------------------------------------

export interface TilesetPmdoEntry {
  name: string;
  image: string;
  tile_size: number;
  tile_count: number;
  columns: number;
  rows: number;
  width: number;
  height: number;
}

export interface TilesetsPmdoIndexFile {
  source: "pmdo";
  repository: "audinowho/DumpAsset";
  generated_at: string;
  count: number;
  tilesets: Record<string, TilesetPmdoEntry>;
}

// ---------------------------------------------------------------------------
// 3.10 public/assets/sfx/sfx_pmdo_index.json
// ---------------------------------------------------------------------------

export interface SfxPmdoEntry {
  name: string;
  file: string;
  size_bytes: number;
}

export interface SfxPmdoIndexFile {
  source: "pmdo";
  repository: "audinowho/DumpAsset";
  generated_at: string;
  count: number;
  sounds: Record<string, SfxPmdoEntry>;
}
```

---

## 4. Snippet Phaser 3 (TypeScript): Carregamento & Animações 8 Direções

Cada PNG de SpriteCollab organiza as direções em linhas na ordem `["S", "SE", "E", "NE", "N", "NW", "W", "SW"]` (`row = 0..7`) e os frames de animação ao longo das colunas (`col = 0..FrameCount - 1`), com durações medidas em ticks de `1/60s` (`frame_rate_base = 60`).

```ts
import Phaser from "phaser";
import type {
  AnimDataFile,
  AnimEntry,
  Direction8,
  EssentialAnimName,
  SfxPmdoIndexFile,
  VfxPmdoEntry,
  VfxPmdoIndexFile,
} from "./types";

const BASE_PATH = "assets/sprites/pokemon";

export function spriteSheetKey(
  spriteId: string,
  variant: "normal" | "shiny",
  sheetFile: string
): string {
  return `pkmn:${spriteId}:${variant}:${sheetFile}`;
}

export function animKey(
  spriteId: string,
  variant: "normal" | "shiny",
  animName: EssentialAnimName,
  dir: Direction8
): string {
  return `pkmn:${spriteId}:${variant}:${animName}:${dir}`;
}

/**
 * Fase 1 (Preload): Carrega anim_data.json e enfileira dinamicamente cada spritesheet PNG
 * usando as dimensões exatas gravadas no JSON.
 */
export function preloadPokemonSprite(
  scene: Phaser.Scene,
  spriteId: string,
  variant: "normal" | "shiny" = "normal"
): void {
  const jsonKey = `animdata:${spriteId}:${variant}`;
  const folder = `${BASE_PATH}/${spriteId}/${variant}`;

  scene.load.json(jsonKey, `${folder}/anim_data.json`);
  scene.load.once(`filecomplete-json-${jsonKey}`, (_k: string, _t: string, data: AnimDataFile) => {
    const queued = new Set<string>();
    for (const anim of Object.values(data.animations)) {
      if (!anim || queued.has(anim.Sheet)) continue;
      queued.add(anim.Sheet);

      scene.load.spritesheet(
        spriteSheetKey(spriteId, variant, anim.Sheet),
        `${folder}/${anim.Sheet}`,
        {
          frameWidth: anim.FrameWidth,
          frameHeight: anim.FrameHeight,
        }
      );
    }
  });
}

/**
 * Fase 2 (Create): Registra todas as animações em 8 direções preservando durações em 60Hz.
 */
export function registerPokemonAnimations(
  scene: Phaser.Scene,
  spriteId: string,
  variant: "normal" | "shiny" = "normal"
): AnimDataFile {
  const data = scene.cache.json.get(`animdata:${spriteId}:${variant}`) as AnimDataFile;
  const tickMs = 1000 / data.frame_rate_base; // 16.6667ms

  for (const [name, entry] of Object.entries(data.animations) as Array<
    [EssentialAnimName, AnimEntry]
  >) {
    const textureKey = spriteSheetKey(spriteId, variant, entry.Sheet);
    const repeat = name === "Idle" || name === "Walk" ? -1 : 0;

    data.direction_order.forEach((dir, rowIdx) => {
      if (rowIdx >= entry.Directions) return;
      const key = animKey(spriteId, variant, name, dir);
      if (scene.anims.exists(key)) return;

      const rowOffset = rowIdx * entry.FrameCount;
      const frames: Phaser.Types.Animations.AnimationFrame[] = [];
      for (let f = 0; f < entry.FrameCount; f++) {
        const ticks = entry.Durations[f] ?? 4;
        frames.push({
          key: textureKey,
          frame: rowOffset + f,
          duration: Math.round(ticks * tickMs),
        });
      }

      scene.anims.create({
        key,
        frames,
        repeat,
      });
    });
  }

  return data;
}

/**
 * Helper de Combate: Toca Attack/Special na direção do alvo e dispara callback no HitFrame exato.
 */
export function playActionWithHitFrame(
  sprite: Phaser.GameObjects.Sprite,
  data: AnimDataFile,
  animName: "Attack" | "Special",
  dir: Direction8,
  onHit: () => void
): void {
  const entry = data.animations[animName] ?? data.animations.Attack ?? data.animations.Idle;
  if (!entry) {
    onHit();
    return;
  }

  const key = animKey(data.sprite_id, data.variant, animName, dir);
  const hitFrameIdx = entry.HitFrame ?? Math.floor(entry.FrameCount / 2);
  let hitFired = false;

  const onUpdate = (
    _anim: Phaser.Animations.Animation,
    frame: Phaser.Animations.AnimationFrame
  ) => {
    // frame.index é 1-based no Phaser
    if (!hitFired && frame.index - 1 >= hitFrameIdx) {
      hitFired = true;
      onHit();
    }
  };

  sprite.on(Phaser.Animations.Events.ANIMATION_UPDATE, onUpdate);
  sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
    sprite.off(Phaser.Animations.Events.ANIMATION_UPDATE, onUpdate);
    if (!hitFired) onHit();
    const idleKey = animKey(data.sprite_id, data.variant, "Idle", dir);
    if (sprite.scene?.anims.exists(idleKey)) sprite.play(idleKey);
  });

  sprite.play(key);
}

/**
 * Helper de VFX & SFX PMDO: Pré-carrega e reproduz efeito visual + som de um golpe PMDO.
 */
export function preloadPmdoMoveAssets(
  scene: Phaser.Scene,
  move: {
    pmdo_hitbox: {
      vfx_anim: { anim_indices: string[]; action_sound: string; explode_sound: string };
    };
  },
  vfxIndex: VfxPmdoIndexFile,
  sfxIndex: SfxPmdoIndexFile
): void {
  for (const animName of move.pmdo_hitbox.vfx_anim.anim_indices) {
    const vfx = vfxIndex.effects[animName];
    if (vfx && !scene.textures.exists(`vfx:${animName}`)) {
      scene.load.spritesheet(`vfx:${animName}`, `assets/${vfx.sheet}`, {
        frameWidth: vfx.frame_width,
        frameHeight: vfx.frame_height,
      });
    }
  }
  for (const sndName of [
    move.pmdo_hitbox.vfx_anim.action_sound,
    move.pmdo_hitbox.vfx_anim.explode_sound,
  ]) {
    const sfx = sndName ? sfxIndex.sounds[sndName] : undefined;
    if (sfx && !scene.cache.audio.exists(`sfx:${sndName}`)) {
      scene.load.audio(`sfx:${sndName}`, `assets/${sfx.file}`);
    }
  }
}

export function playPmdoVfx(
  scene: Phaser.Scene,
  animName: string,
  vfx: VfxPmdoEntry,
  x: number,
  y: number,
  soundName?: string
): void {
  const texKey = `vfx:${animName}`;
  const animKeyId = `vfx_anim:${animName}`;
  if (!scene.anims.exists(animKeyId)) {
    scene.anims.create({
      key: animKeyId,
      frames: scene.anims.generateFrameNumbers(texKey, {
        start: 0,
        end: Math.max(0, vfx.frame_count - 1),
      }),
      frameRate: 20,
      repeat: 0,
    });
  }
  if (soundName && scene.cache.audio.exists(`sfx:${soundName}`)) {
    scene.sound.play(`sfx:${soundName}`);
  }
  const fx = scene.add.sprite(x, y, texKey).setDepth(20);
  fx.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => fx.destroy());
  fx.play(animKeyId);
}
```
