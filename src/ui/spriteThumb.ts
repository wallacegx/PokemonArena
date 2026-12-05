import type { AnimDataFile } from "../types/assets";

interface SpriteBounds {
  minX: number;
  minY: number;
  w: number;
  h: number;
}

const animCache = new Map<string, Promise<AnimDataFile | null>>();
const frameBoundsCache = new Map<string, Promise<SpriteBounds | null>>();

function getFirstFrameBounds(
  sheetUrl: string,
  frameW: number,
  frameH: number
): Promise<SpriteBounds | null> {
  const key = `${sheetUrl}:${frameW}x${frameH}`;
  const cached = frameBoundsCache.get(key);
  if (cached) return cached;

  const p = new Promise<SpriteBounds | null>((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = frameW;
        canvas.height = frameH;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, frameW, frameH, 0, 0, frameW, frameH);
        const { data } = ctx.getImageData(0, 0, frameW, frameH);
        let minX = frameW;
        let minY = frameH;
        let maxX = -1;
        let maxY = -1;
        for (let y = 0; y < frameH; y++) {
          for (let x = 0; x < frameW; x++) {
            const alpha = data[(y * frameW + x) * 4 + 3];
            if (alpha > 16) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }
        if (maxX < minX || maxY < minY) {
          resolve(null);
          return;
        }
        resolve({
          minX,
          minY,
          w: maxX - minX + 1,
          h: maxY - minY + 1,
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = sheetUrl;
  });

  frameBoundsCache.set(key, p);
  return p;
}

export function padDex(dexId: number): string {
  return String(dexId).padStart(4, "0");
}

export async function fetchAnimMeta(
  spriteId: string,
  variant: "normal" | "shiny" = "normal"
): Promise<AnimDataFile | null> {
  const key = `${spriteId}:${variant}`;
  const cached = animCache.get(key);
  if (cached) return cached;

  const p = (async () => {
    try {
      const res = await fetch(`./assets/sprites/pokemon/${spriteId}/${variant}/anim_data.json`);
      if (res.ok) return (await res.json()) as AnimDataFile;
    } catch {
      // ignore
    }
    if (variant === "shiny") {
      return fetchAnimMeta(spriteId, "normal");
    }
    return null;
  })();

  animCache.set(key, p);
  return p;
}

/**
 * Renders a crisp first-frame Mystery Dungeon South-facing portrait element
 * using the extracted SpriteCollab anim_data.json + PNG spritesheet.
 */
export function createPmdPortrait(
  dexId: number,
  isShiny = false,
  displaySize = 40,
  options?: { trimPadding?: boolean; maxUpscale?: number }
): HTMLElement {
  const box = document.createElement("div");
  box.className = "pmd-portrait";
  box.style.width = `${displaySize}px`;
  box.style.height = `${displaySize}px`;
  box.style.display = "inline-flex";
  box.style.alignItems = "center";
  box.style.justifyContent = "center";
  box.style.overflow = "hidden";
  box.style.imageRendering = "pixelated";

  const spriteId = padDex(dexId);
  const variant = isShiny ? "shiny" : "normal";

  void fetchAnimMeta(spriteId, variant).then(async (meta) => {
    if (!meta) return;
    const entry = meta.animations.Idle ?? meta.animations.Walk;
    if (!entry) return;
    const actualFolder = `./assets/sprites/pokemon/${meta.sprite_id}/${meta.variant}`;
    const sheetUrl = `${actualFolder}/${entry.Sheet}`;

    if (options?.trimPadding) {
      const bounds = await getFirstFrameBounds(sheetUrl, entry.FrameWidth, entry.FrameHeight);
      if (bounds) {
        const maxScale = options.maxUpscale ?? 2.25;
        const scale = Math.min(displaySize / bounds.w, displaySize / bounds.h, maxScale);
        const drawW = Math.round(bounds.w * scale);
        const drawH = Math.round(bounds.h * scale);
        const bgW = Math.round(entry.SheetWidth * scale);
        const bgH = Math.round(entry.SheetHeight * scale);
        box.style.width = `${drawW}px`;
        box.style.height = `${drawH}px`;
        box.style.backgroundImage = `url("${sheetUrl}")`;
        box.style.backgroundSize = `${bgW}px ${bgH}px`;
        box.style.backgroundPosition = `${-Math.round(bounds.minX * scale)}px ${-Math.round(bounds.minY * scale)}px`;
        return;
      }
    }

    const scale = Math.min(displaySize / entry.FrameWidth, displaySize / entry.FrameHeight);
    const drawW = Math.round(entry.FrameWidth * scale);
    const drawH = Math.round(entry.FrameHeight * scale);
    const bgW = Math.round(entry.SheetWidth * scale);
    const bgH = Math.round(entry.SheetHeight * scale);

    box.style.width = `${drawW}px`;
    box.style.height = `${drawH}px`;
    box.style.backgroundImage = `url("${sheetUrl}")`;
    box.style.backgroundSize = `${bgW}px ${bgH}px`;
    box.style.backgroundPosition = "0px 0px";
  });

  return box;
}

/**
 * Renders the exact static Idle frame scaled proportionally to the arena tile grid (32px/tile)
 * so the map selector preview matches in-arena Pokémon visuals and proportions.
 */
export function createArenaScaledSprite(
  dexId: number,
  isShiny: boolean,
  gridW: number,
  gridH: number,
  isBoss = false,
  onHudOffsetReady?: (hudOffsetY: number) => void
): HTMLElement {
  const wrap = document.createElement("div");
  wrap.className = "map-preview-sprite-wrap";
  wrap.style.position = "relative";
  wrap.style.width = "100%";
  wrap.style.height = "100%";
  wrap.style.pointerEvents = "none";

  const bossMult = isBoss ? 1.26 : 1;

  const shadow = document.createElement("div");
  shadow.style.position = "absolute";
  shadow.style.left = "50%";
  shadow.style.top = `${((16 + 9) / 32) * 100}%`;
  shadow.style.width = `${((20 * bossMult) / 32) * 100}%`;
  shadow.style.height = `${(Math.round(20 * bossMult * 0.45) / 32) * 100}%`;
  shadow.style.transform = "translate(-50%, -50%)";
  shadow.style.borderRadius = "50%";
  shadow.style.background = "rgba(0, 0, 0, 0.45)";
  wrap.append(shadow);

  let bossAura: HTMLDivElement | null = null;
  if (isBoss) {
    bossAura = document.createElement("div");
    bossAura.className = "map-preview-boss-aura";
    bossAura.style.left = "50%";
    bossAura.style.top = `${((16 + 9) / 32) * 100}%`;
    bossAura.style.width = `${(30 / 32) * 100}%`;
    bossAura.style.height = `${(14 / 32) * 100}%`;
    wrap.append(bossAura);
  }

  const spriteEl = document.createElement("div");
  spriteEl.style.position = "absolute";
  spriteEl.style.left = "50%";
  spriteEl.style.top = "50%";
  spriteEl.style.transform = "translate(-50%, -50%)";
  spriteEl.style.imageRendering = "pixelated";
  wrap.append(spriteEl);

  const spriteId = padDex(dexId);
  const variant = isShiny ? "shiny" : "normal";
  void gridW;
  void gridH;

  void fetchAnimMeta(spriteId, variant).then(async (meta) => {
    if (!meta) return;
    const entry = meta.animations.Idle ?? meta.animations.Walk;
    if (!entry) return;
    const actualFolder = `./assets/sprites/pokemon/${meta.sprite_id}/${meta.variant}`;
    const sheetUrl = `${actualFolder}/${entry.Sheet}`;
    const cols = Math.max(1, Math.round(entry.SheetWidth / entry.FrameWidth));
    const rows = Math.max(1, Math.round(entry.SheetHeight / entry.FrameHeight));

    const bounds = await getFirstFrameBounds(sheetUrl, entry.FrameWidth, entry.FrameHeight);
    const topY = bounds ? bounds.minY : 0;
    const bottomY = bounds ? bounds.minY + bounds.h - 1 : Math.max(0, entry.FrameHeight - 1);

    const shadowW =
      (meta.shadow_size === 2 ? 26 : meta.shadow_size === 0 ? 14 : 20) * bossMult;
    const shadowH = Math.round(shadowW * 0.45);

    const idleShadowPair = entry.ShadowOffsets?.[0]?.[0];
    const feetFromCenter = (bottomY + 1 - entry.FrameHeight * 0.5) * bossMult;
    const spriteOffsetY = idleShadowPair
      ? Math.round(9 - idleShadowPair[1] * bossMult)
      : Math.min(Math.round(10 - feetFromCenter), Math.round(6 * bossMult));

    const sx = idleShadowPair ? idleShadowPair[0] * bossMult : 0;
    const sy = idleShadowPair ? spriteOffsetY + idleShadowPair[1] * bossMult : 9;

    const shadowLeftPct = `${((16 + sx) / 32) * 100}%`;
    const shadowTopPct = `${((16 + sy) / 32) * 100}%`;

    shadow.style.left = shadowLeftPct;
    shadow.style.top = shadowTopPct;
    shadow.style.width = `${(shadowW / 32) * 100}%`;
    shadow.style.height = `${(shadowH / 32) * 100}%`;

    if (bossAura) {
      bossAura.style.left = shadowLeftPct;
      bossAura.style.top = shadowTopPct;
    }

    const pctOfTileW = ((entry.FrameWidth * bossMult) / 32) * 100;
    const pctOfTileH = ((entry.FrameHeight * bossMult) / 32) * 100;
    spriteEl.style.left = "50%";
    spriteEl.style.top = `${((16 + spriteOffsetY) / 32) * 100}%`;
    spriteEl.style.width = `${pctOfTileW}%`;
    spriteEl.style.height = `${pctOfTileH}%`;
    spriteEl.style.backgroundImage = `url("${sheetUrl}")`;
    spriteEl.style.backgroundRepeat = "no-repeat";
    spriteEl.style.backgroundSize = `${cols * 100}% ${rows * 100}%`;
    spriteEl.style.backgroundPosition = "0% 0%";

    const headTopY = spriteOffsetY + (topY - entry.FrameHeight * 0.5) * bossMult;
    const clearance = isBoss ? 7 : 5;
    const hudOffsetY = Math.max(14, Math.round(-headTopY) + clearance);
    onHudOffsetReady?.(hudOffsetY);
  });

  return wrap;
}

export interface PmdSpriteFrame {
  img: HTMLImageElement;
  sw: number;
  sh: number;
}

const frameCache = new Map<number, PmdSpriteFrame | null>();
const frameLoading = new Map<number, Promise<PmdSpriteFrame | null>>();

export function getCachedPmdSpriteFrame(dexId: number): PmdSpriteFrame | null | undefined {
  return frameCache.get(dexId);
}

export function loadPmdSpriteFrame(dexId: number): Promise<PmdSpriteFrame | null> {
  if (frameCache.has(dexId)) {
    return Promise.resolve(frameCache.get(dexId) ?? null);
  }
  const existing = frameLoading.get(dexId);
  if (existing) return existing;

  const p = (async (): Promise<PmdSpriteFrame | null> => {
    const meta = await fetchAnimMeta(padDex(dexId), "normal");
    const entry = meta ? meta.animations.Idle ?? meta.animations.Walk : undefined;
    if (!meta || !entry) {
      frameCache.set(dexId, null);
      frameLoading.delete(dexId);
      return null;
    }

    const src = `./assets/sprites/pokemon/${meta.sprite_id}/${meta.variant}/${entry.Sheet}`;
    const frame = await new Promise<PmdSpriteFrame | null>((resolve) => {
      const img = new Image();
      img.onload = () => resolve({ img, sw: entry.FrameWidth, sh: entry.FrameHeight });
      img.onerror = () => resolve(null);
      img.src = src;
    });

    frameCache.set(dexId, frame);
    frameLoading.delete(dexId);
    return frame;
  })();

  frameLoading.set(dexId, p);
  return p;
}

const itemBoundsCache = new Map<
  string,
  Promise<{ minX: number; minY: number; w: number; h: number; imgW: number; imgH: number } | null>
>();

function getItemImageBounds(
  src: string
): Promise<{ minX: number; minY: number; w: number; h: number; imgW: number; imgH: number } | null> {
  const existing = itemBoundsCache.get(src);
  if (existing) return existing;

  const p = new Promise<{
    minX: number;
    minY: number;
    w: number;
    h: number;
    imgW: number;
    imgH: number;
  } | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const imgW = img.naturalWidth;
        const imgH = img.naturalHeight;
        if (imgW <= 0 || imgH <= 0) {
          resolve(null);
          return;
        }
        const canvas = document.createElement("canvas");
        canvas.width = imgW;
        canvas.height = imgH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, imgW, imgH).data;
        let minX = imgW;
        let minY = imgH;
        let maxX = -1;
        let maxY = -1;
        for (let y = 0; y < imgH; y++) {
          for (let x = 0; x < imgW; x++) {
            const a = data[(y * imgW + x) * 4 + 3];
            if (a > 12) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }
        if (maxX < minX || maxY < minY) {
          resolve(null);
          return;
        }
        resolve({
          minX,
          minY,
          w: maxX - minX + 1,
          h: maxY - minY + 1,
          imgW,
          imgH,
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });

  itemBoundsCache.set(src, p);
  return p;
}

export function createTrimmedItemIcon(
  src: string,
  alt: string,
  displaySize = 36,
  maxUpscale = 2.4
): HTMLElement {
  const box = document.createElement("div");
  box.setAttribute("aria-label", alt);
  box.style.width = `${displaySize}px`;
  box.style.height = `${displaySize}px`;
  box.style.display = "inline-flex";
  box.style.alignItems = "center";
  box.style.justifyContent = "center";
  box.style.flexShrink = "0";
  box.style.overflow = "hidden";
  box.style.imageRendering = "pixelated";
  box.style.backgroundRepeat = "no-repeat";
  box.style.backgroundImage = `url("${src}")`;
  box.style.backgroundSize = "contain";
  box.style.backgroundPosition = "center";

  void getItemImageBounds(src).then((bounds) => {
    if (!bounds) return;
    const scale = Math.min(displaySize / bounds.w, displaySize / bounds.h, maxUpscale);
    const drawW = Math.round(bounds.w * scale);
    const drawH = Math.round(bounds.h * scale);
    const bgW = Math.round(bounds.imgW * scale);
    const bgH = Math.round(bounds.imgH * scale);
    box.style.width = `${drawW}px`;
    box.style.height = `${drawH}px`;
    box.style.backgroundSize = `${bgW}px ${bgH}px`;
    box.style.backgroundPosition = `${-Math.round(bounds.minX * scale)}px ${-Math.round(bounds.minY * scale)}px`;
  });

  return box;
}
