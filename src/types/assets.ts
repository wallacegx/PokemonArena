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
  catch_rate?: number;
  weight_kg?: number;
  learnset: PmdoLearnset;
  forms?: PmdoPokemonForm[];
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
  ShadowOffsets?: [number, number][][];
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

export type StatStageKey = "atk" | "def" | "spa" | "spd" | "spe" | "acc";

export interface PmdoMoveEffectEntry {
  hits?: number;
  drainPct?: number;
  recoilPct?: number;
  status?: string;
  statusChance?: number;
  selfConfusion?: boolean;
  selfStats?: Partial<Record<StatStageKey, number>>;
  targetStats?: Partial<Record<StatStageKey, number>>;
  statChance?: number;
  highCrit?: boolean;
  doubleIfStatus?: string[];
  doubleIfUserStatus?: boolean;
}

export interface MoveEffectsPmdoFile {
  count: number;
  effects: Record<string, PmdoMoveEffectEntry>;
}

export interface BattleTowerPoolEntry {
  dex_id: number;
  slug: string;
  bst: number;
}

export interface BattleTowerPoolFile {
  source: string;
  generated_at: string;
  count: number;
  unique_bst_count: number;
  unique_bsts: number[];
  bst_start_index: Record<string, number>;
  pool: BattleTowerPoolEntry[];
}
