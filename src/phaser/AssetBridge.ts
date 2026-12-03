import Phaser from "phaser";
import type { GameDatabase } from "../core/GameDatabase";
import type {
  AnimDataFile,
  AnimEntry,
  Direction8,
  EssentialAnimName,
  PmdoMove,
  VfxPmdoEntry,
} from "../types/assets";

export const STATUS_AND_STAT_VFX = [
  "Bubbles_Purple",
  "Burned",
  "Lightning",
  "Ice_Pieces",
  "Sleep_Z",
  "Confuse_Ray",
  "Stat_Red_Ring",
  "Stat_Blue_Ring",
  "Stat_Purple_Ring",
  "Stat_Green_Ring",
  "Stat_Yellow_Ring",
  "Sun",
  "Rain",
  "Sand_Tomb_Sand",
  "Hail",
  "Protect_Blue",
  "Protect_Yellow",
  "Absorb",
  "Heal_Bell",
  "Growl",
  "Ember",
] as const;

export const COMMON_BATTLE_SFX = [
  "DUN_Stat_Up",
  "DUN_Stat_Down",
  "DUN_Protect",
  "DUN_Heal",
  "DUN_Heal_Bell",
  "DUN_Sunny_Day",
  "DUN_Rain_Dance",
  "DUN_Sandstorm",
  "DUN_Hail",
  "DUN_Growl",
  "DUN_Flash",
] as const;

export const TYPE_BOLT_COLORS: Record<string, number> = {
  Normal: 0xe2e8f0,
  Fire: 0xff6b35,
  Water: 0x38bdf8,
  Electric: 0xfacc15,
  Grass: 0x4ade80,
  Ice: 0x93e2ff,
  Fighting: 0xf87171,
  Poison: 0xc084fc,
  Ground: 0xeab308,
  Flying: 0xbae6fd,
  Psychic: 0xf472b6,
  Bug: 0xa3e635,
  Rock: 0xd97706,
  Ghost: 0xa78bfa,
  Dragon: 0x818cf8,
  Dark: 0x94a3b8,
  Steel: 0xcbd5e1,
  Fairy: 0xf9a8d4,
};

const PMDO_DIR8_INDEX: Record<Direction8, number> = {
  S: 0,
  SW: 1,
  W: 2,
  NW: 3,
  N: 4,
  NE: 5,
  E: 6,
  SE: 7,
};

export function resolveDirectionalVfx(
  entry: VfxPmdoEntry | undefined,
  vfxName: string,
  dx: number,
  dy: number
): { animKey: string; flipX: boolean } {
  const dirs = entry?.directions ?? 1;
  if (dirs <= 1 || (dx === 0 && dy === 0)) {
    return { animKey: `vfx_anim:${vfxName}`, flipX: false };
  }
  const dir8 = vectorToDirection8(dx, dy);
  const idx = PMDO_DIR8_INDEX[dir8] ?? 0;
  if (dirs === 5) {
    // 5-row mirrored sheet (PMDO dir_type 3): 0=S, 1=SW, 2=W, 3=NW, 4=N; flipX mirrors W/SW/NW -> E/SE/NE
    if (idx <= 4) {
      return { animKey: `vfx_anim:${vfxName}:row_${idx}`, flipX: false };
    }
    const mirroredRow = 8 - idx; // 5(NE)->3(NW), 6(E)->2(W), 7(SE)->1(SW)
    return { animKey: `vfx_anim:${vfxName}:row_${mirroredRow}`, flipX: true };
  }
  const row = Math.min(dirs - 1, idx);
  return { animKey: `vfx_anim:${vfxName}:row_${row}`, flipX: false };
}

export const TYPE_FALLBACK_FX: Record<string, { vfx: string; sfx: string }> = {
  Normal: { vfx: "Assurance_Hit", sfx: "DUN_Tackle" },
  Fire: { vfx: "Ember", sfx: "DUN_Ember" },
  Water: { vfx: "Bubbles_Blue", sfx: "DUN_Water_Gun" },
  Electric: { vfx: "Thunder_Fang_Fang", sfx: "DUN_Thunder_Shock" },
  Grass: { vfx: "Razor_Leaf", sfx: "DUN_Razor_Leaf" },
  Ice: { vfx: "Ice_Ball", sfx: "DUN_Ice_Ball" },
  Fighting: { vfx: "Dizzy_Punch_Hit", sfx: "DUN_Karate_Chop" },
  Poison: { vfx: "Poison_Jab", sfx: "DUN_Poison_Jab" },
  Ground: { vfx: "Mud_Bomb_Hit", sfx: "DUN_Mud_Bomb" },
  Flying: { vfx: "Wing_Attack", sfx: "DUN_Wing_Attack" },
  Psychic: { vfx: "Psycho_Cut", sfx: "DUN_Confusion" },
  Bug: { vfx: "Bug_Bite", sfx: "DUN_Bug_Bite" },
  Rock: { vfx: "Rock_Climb_Hit", sfx: "DUN_Rock_Climb" },
  Ghost: { vfx: "Shadow_Claw_Hit", sfx: "DUN_Shadow_Ball" },
  Dragon: { vfx: "Dragon_Pulse_Ball", sfx: "DUN_Dragon_Pulse" },
  Dark: { vfx: "Night_Slash_Hit", sfx: "DUN_Bite" },
  Steel: { vfx: "Iron_Head", sfx: "DUN_Iron_Head" },
  Fairy: { vfx: "Moonlight_Sparkles", sfx: "DUN_Moonlight" },
};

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

export function vectorToDirection8(dx: number, dy: number): Direction8 {
  if (dx === 0 && dy === 0) return "S";
  const angle = Math.atan2(dy, dx); // 0 = E, PI/2 = S, -PI/2 = N
  const deg = (angle * 180) / Math.PI;
  if (deg >= -22.5 && deg < 22.5) return "E";
  if (deg >= 22.5 && deg < 67.5) return "SE";
  if (deg >= 67.5 && deg < 112.5) return "S";
  if (deg >= 112.5 && deg < 157.5) return "SW";
  if (deg >= 157.5 || deg < -157.5) return "W";
  if (deg >= -157.5 && deg < -112.5) return "NW";
  if (deg >= -112.5 && deg < -67.5) return "N";
  return "NE";
}

export class AssetBridge {
  private loadingSprites = new Map<string, Promise<AnimDataFile | null>>();
  private loadedSprites = new Map<string, AnimDataFile | null>();
  private loadingVfx = new Map<string, Promise<boolean>>();
  private loadingSfx = new Map<string, Promise<boolean>>();
  private loadQueue: Promise<void> = Promise.resolve();

  private enqueueLoad<T>(task: () => Promise<T>): Promise<T> {
    const next = this.loadQueue.then(task, task);
    this.loadQueue = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }

  public async ensurePokemonLoaded(
    scene: Phaser.Scene,
    spriteId: string,
    variant: "normal" | "shiny"
  ): Promise<AnimDataFile | null> {
    const cacheId = `${spriteId}:${variant}`;
    if (this.loadedSprites.has(cacheId)) {
      return this.loadedSprites.get(cacheId) ?? null;
    }
    const existing = this.loadingSprites.get(cacheId);
    if (existing) return existing;

    const promise = (async () => {
      const folder = `./assets/sprites/pokemon/${spriteId}/${variant}`;
      let data: AnimDataFile | null = null;
      try {
        const res = await fetch(`${folder}/anim_data.json`);
        if (res.ok) {
          data = (await res.json()) as AnimDataFile;
        }
      } catch {
        data = null;
      }

      // Fallback to normal if shiny variant isn't available
      if (!data && variant === "shiny") {
        const fallback = await this.ensurePokemonLoaded(scene, spriteId, "normal");
        this.loadedSprites.set(cacheId, fallback);
        return fallback;
      }

      if (!data) {
        this.loadedSprites.set(cacheId, null);
        return null;
      }

      const actualFolder = `./assets/sprites/pokemon/${data.sprite_id}/${data.variant}`;
      const toLoad: Array<{ key: string; url: string; fw: number; fh: number }> = [];
      const seenSheets = new Set<string>();

      for (const entry of Object.values(data.animations)) {
        if (!entry || seenSheets.has(entry.Sheet)) continue;
        seenSheets.add(entry.Sheet);
        const texKey = spriteSheetKey(data.sprite_id, data.variant, entry.Sheet);
        if (!scene.textures.exists(texKey)) {
          toLoad.push({
            key: texKey,
            url: `${actualFolder}/${entry.Sheet}`,
            fw: entry.FrameWidth,
            fh: entry.FrameHeight,
          });
        }
      }

      if (toLoad.length > 0) {
        await this.enqueueLoad(
          () =>
            new Promise<void>((resolve) => {
              for (const item of toLoad) {
                if (!scene.textures.exists(item.key)) {
                  scene.load.spritesheet(item.key, item.url, {
                    frameWidth: item.fw,
                    frameHeight: item.fh,
                  });
                }
              }
              if (scene.load.list.size === 0 && !scene.load.isLoading()) {
                resolve();
                return;
              }
              const done = () => {
                scene.load.off(Phaser.Loader.Events.COMPLETE, done);
                scene.load.off(Phaser.Loader.Events.FILE_LOAD_ERROR, done);
                resolve();
              };
              scene.load.once(Phaser.Loader.Events.COMPLETE, done);
              scene.load.once(Phaser.Loader.Events.FILE_LOAD_ERROR, done);
              scene.load.start();
            })
        );
      }

      this.registerAnimations(scene, data);
      this.loadedSprites.set(cacheId, data);
      return data;
    })();

    this.loadingSprites.set(cacheId, promise);
    const result = await promise;
    this.loadingSprites.delete(cacheId);
    return result;
  }

  private registerAnimations(scene: Phaser.Scene, data: AnimDataFile): void {
    const tickMs = 1000 / data.frame_rate_base;
    for (const [name, entry] of Object.entries(data.animations) as Array<
      [EssentialAnimName, AnimEntry]
    >) {
      if (!entry) continue;
      const texKey = spriteSheetKey(data.sprite_id, data.variant, entry.Sheet);
      if (!scene.textures.exists(texKey)) continue;
      const repeat = name === "Idle" || name === "Walk" ? -1 : 0;

      data.direction_order.forEach((dir, rowIdx) => {
        if (rowIdx >= entry.Directions) return;
        const key = animKey(data.sprite_id, data.variant, name, dir);
        if (scene.anims.exists(key)) return;

        const rowOffset = rowIdx * entry.FrameCount;
        const frames: Phaser.Types.Animations.AnimationFrame[] = [];
        for (let f = 0; f < entry.FrameCount; f++) {
          const ticks = entry.Durations[f] ?? 4;
          frames.push({
            key: texKey,
            frame: rowOffset + f,
            duration: Math.max(16, Math.round(ticks * tickMs)),
          });
        }
        scene.anims.create({ key, frames, repeat });
      });
    }
  }

  public async preloadCommonBattleVfx(
    scene: Phaser.Scene,
    db: GameDatabase
  ): Promise<void> {
    await Promise.all([
      ...STATUS_AND_STAT_VFX.map((n) => this.ensureVfxLoaded(scene, db, n)),
      ...COMMON_BATTLE_SFX.map((s) => this.ensureSfxLoaded(scene, db, s)),
    ]);
  }

  public async preloadMoveAssets(
    scene: Phaser.Scene,
    db: GameDatabase,
    move: PmdoMove
  ): Promise<void> {
    const fb = TYPE_FALLBACK_FX[move.type] ?? TYPE_FALLBACK_FX.Normal;
    const rawVfx = move.pmdo_hitbox.vfx_anim.anim_indices
      .map((n) => db.resolveVfxName(n))
      .filter((n): n is string => Boolean(n));
    const vfxNames = rawVfx.length > 0 ? rawVfx : [fb.vfx];

    const rawSfx = [
      move.pmdo_hitbox.vfx_anim.action_sound,
      move.pmdo_hitbox.vfx_anim.explode_sound,
    ].filter((n) => Boolean(n) && db.sfxByName.has(n));
    const sfxNames = rawSfx.length > 0 ? rawSfx : [fb.sfx];

    await Promise.all([
      ...vfxNames.map((n) => this.ensureVfxLoaded(scene, db, n)),
      ...sfxNames.map((n) => this.ensureSfxLoaded(scene, db, n)),
    ]);
  }

  public async ensureVfxLoaded(
    scene: Phaser.Scene,
    db: GameDatabase,
    vfxName: string
  ): Promise<boolean> {
    if (!vfxName) return false;
    const texKey = `vfx:${vfxName}`;
    if (scene.textures.exists(texKey)) return true;
    const existing = this.loadingVfx.get(vfxName);
    if (existing) return existing;

    const entry = db.vfxByName.get(vfxName);
    if (!entry) return false;

    const promise = this.enqueueLoad(
      () =>
        new Promise<boolean>((resolve) => {
          if (scene.textures.exists(texKey)) {
            resolve(true);
            return;
          }
          scene.load.spritesheet(texKey, `./assets/${entry.sheet}`, {
            frameWidth: entry.frame_width,
            frameHeight: entry.frame_height,
          });
          const done = () => {
            scene.load.off(Phaser.Loader.Events.COMPLETE, done);
            scene.load.off(Phaser.Loader.Events.FILE_LOAD_ERROR, done);
            if (scene.textures.exists(texKey)) {
              const framesPerDir = Math.max(1, entry.frame_count);
              const dirs = Math.max(1, entry.directions || 1);
              const fps = framesPerDir >= 20 ? 30 : 22;

              const animId = `vfx_anim:${vfxName}`;
              if (!scene.anims.exists(animId)) {
                scene.anims.create({
                  key: animId,
                  frames: scene.anims.generateFrameNumbers(texKey, {
                    start: 0,
                    end: framesPerDir - 1,
                  }),
                  frameRate: fps,
                  repeat: 0,
                });
              }

              if (dirs > 1) {
                for (let row = 0; row < dirs; row++) {
                  const rowAnimId = `vfx_anim:${vfxName}:row_${row}`;
                  if (!scene.anims.exists(rowAnimId)) {
                    const start = row * framesPerDir;
                    scene.anims.create({
                      key: rowAnimId,
                      frames: scene.anims.generateFrameNumbers(texKey, {
                        start,
                        end: start + framesPerDir - 1,
                      }),
                      frameRate: fps,
                      repeat: 0,
                    });
                  }
                }
              }
            }
            resolve(scene.textures.exists(texKey));
          };
          scene.load.once(Phaser.Loader.Events.COMPLETE, done);
          scene.load.once(Phaser.Loader.Events.FILE_LOAD_ERROR, done);
          scene.load.start();
        })
    );

    this.loadingVfx.set(vfxName, promise);
    const ok = await promise;
    this.loadingVfx.delete(vfxName);
    return ok;
  }

  public async ensureSfxLoaded(
    scene: Phaser.Scene,
    db: GameDatabase,
    sfxName: string
  ): Promise<boolean> {
    if (!sfxName) return false;
    const audioKey = `sfx:${sfxName}`;
    if (scene.cache.audio.exists(audioKey)) return true;
    const existing = this.loadingSfx.get(sfxName);
    if (existing) return existing;

    const entry = db.sfxByName.get(sfxName);
    if (!entry) return false;

    const promise = this.enqueueLoad(
      () =>
        new Promise<boolean>((resolve) => {
          if (scene.cache.audio.exists(audioKey)) {
            resolve(true);
            return;
          }
          scene.load.audio(audioKey, `./assets/${entry.file}`);
          const done = () => {
            scene.load.off(Phaser.Loader.Events.COMPLETE, done);
            scene.load.off(Phaser.Loader.Events.FILE_LOAD_ERROR, done);
            resolve(scene.cache.audio.exists(audioKey));
          };
          scene.load.once(Phaser.Loader.Events.COMPLETE, done);
          scene.load.once(Phaser.Loader.Events.FILE_LOAD_ERROR, done);
          scene.load.start();
        })
    );

    this.loadingSfx.set(sfxName, promise);
    const ok = await promise;
    this.loadingSfx.delete(sfxName);
    return ok;
  }

  public playSfx(scene: Phaser.Scene, sfxName: string, volume = 0.25): void {
    if (!sfxName) return;
    const audioKey = `sfx:${sfxName}`;
    if (!scene.cache.audio.exists(audioKey)) return;
    try {
      scene.sound.play(audioKey, { volume });
    } catch {
      // Ignore browser autoplay lock errors before user interaction
    }
  }
}
