// ============================================================================
// MODULE: ASSETS — 2D Comic Art Pipeline Manager (22 Heroes, 20 House Stages,
//                  Buildings, Props, Logo + Edge-Connected White BG Removal,
//                  Auto-Crop, Automatic 2D Puppet Rigging & Pre-Baked Hit-Flash)
// ============================================================================

import { CONFIG } from './config';

export type SpriteSource = HTMLCanvasElement | HTMLImageElement;

export interface SpriteBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface HeroPuppetLayout {
  width: number;
  height: number;
  crotchY: number;
  hipY: number;
  legSplitX: number;
  leftHipX: number;
  rightHipX: number;
  /** Per-pixel assignment: 0 = upperBody, 1 = leftLeg, 2 = rightLeg */
  partMask: Uint8Array;
  hasSplitLegs: boolean;
}

export interface HeroPuppetRig {
  width: number;
  height: number;
  hipY: number;
  leftHipX: number;
  rightHipX: number;
  defaultFacing: 'right' | 'left';
  hasSplitLegs: boolean;
  upperBody: HTMLCanvasElement;
  leftLeg: HTMLCanvasElement;
  rightLeg: HTMLCanvasElement;
  flashUpperBody: HTMLCanvasElement;
  flashLeftLeg: HTMLCanvasElement;
  flashRightLeg: HTMLCanvasElement;
}

export interface HeroFrameRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface HeroAnimFrame {
  image: HTMLCanvasElement;
  flashImage: HTMLCanvasElement;
  width: number;
  height: number;
}

export interface HeroSpriteAnimation {
  heroId: string;
  defaultFacing: 'right' | 'left';
  /** Shared reference pixel height across walk frames so the hero never shrinks/grows between steps */
  refHeight: number;
  /** Shared reference pixel height across optional sprint frames */
  sprintRefHeight: number;
  /** 4-frame hand-drawn walk cycle (F1..F4) */
  walkFrames: HeroAnimFrame[];
  /** Optional dedicated 4-frame sprint/run cycle (e.g. Volti dynamic leaning sprint!) */
  sprintFrames: HeroAnimFrame[];
  /** Idle rest stance (F1 / Col 1) */
  idleFrame: HeroAnimFrame;
  /** Optional dedicated Attack pose frame (Col 6 — rocket/disc/grenade/mud blast) */
  attackFrame?: HeroAnimFrame | null;
  /** Optional dedicated Hit / Damage reaction pose frame (Col 7) */
  hitFrame?: HeroAnimFrame | null;
  /** Frame stepping sequence for natural stride cadence */
  walkOrder: number[];
}

export interface SpriteSlot {
  key: string;
  url: string | null;
  image: SpriteSource | null;
  flashImage: SpriteSource | null;
  puppetRig: HeroPuppetRig | null;
  dataUrl: string | null;
  loaded: boolean;
  removeWhiteBg: boolean;
  isTileTexture: boolean;
  maxOutputDim: number;
  defaultFacing: 'right' | 'left';
}

export interface PreloadProgress {
  loaded: number;
  total: number;
  percent: number;
  done: boolean;
  stageLabelBg: string;
}

export interface WhiteBgRemovalOptions {
  /** Minimum RGB channel value to consider a pixel part of the white background (default: 230) */
  whiteThreshold?: number;
  /** Maximum RGB channel spread (max - min) to qualify as neutral white/off-white (default: 28) */
  maxChroma?: number;
  /** Minimum luminance for 1px anti-fringe feathering adjacent to removed outer background (default: 196) */
  fringeThreshold?: number;
}

/**
 * Pure, deterministic edge-connected flood-fill white background remover (unit-tested).
 *
 * - Seeds BFS exclusively from the 4 outer image borders so enclosed white interior details
 *   (eyes, highlights, shirt collars, logos, water foam) are NEVER deleted.
 * - Uses typed arrays (Int32Array queue + Uint8Array visited mask) for zero GC overhead.
 * - Applies a gentle 1px anti-fringe feather pass along the outer silhouette to eliminate
 *   JPEG compression halos while keeping crisp dark comic outlines intact.
 * - Returns the exact tight opaque bounding box for feet-bottom / center anchoring.
 */
export function removeOuterWhiteBackground(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  options: WhiteBgRemovalOptions = {}
): { removedCount: number; bounds: SpriteBounds | null } {
  const whiteThreshold = options.whiteThreshold ?? 230;
  const maxChroma = options.maxChroma ?? 28;
  const fringeThreshold = options.fringeThreshold ?? 196;

  const totalPixels = width * height;
  if (totalPixels <= 0 || data.length < totalPixels * 4) {
    return { removedCount: 0, bounds: null };
  }

  const visited = new Uint8Array(totalPixels);
  const removed = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  let head = 0;
  let tail = 0;

  const isOuterWhite = (idx: number): boolean => {
    const o = idx * 4;
    const a = data[o + 3];
    if (a < 16) return true;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
    const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
    return minC >= whiteThreshold && maxC - minC <= maxChroma;
  };

  const trySeed = (x: number, y: number): void => {
    const idx = y * width + x;
    if (visited[idx]) return;
    if (isOuterWhite(idx)) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  // Seed BFS from all 4 edges only
  for (let x = 0; x < width; x++) {
    trySeed(x, 0);
    trySeed(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    trySeed(0, y);
    trySeed(width - 1, y);
  }

  let removedCount = 0;

  while (head < tail) {
    const idx = queue[head++];
    removed[idx] = 1;
    data[idx * 4 + 3] = 0;
    removedCount++;

    const x = idx % width;
    const y = (idx - x) / width;

    if (x > 0) {
      const n = idx - 1;
      if (!visited[n] && isOuterWhite(n)) {
        visited[n] = 1;
        queue[tail++] = n;
      }
    }
    if (x + 1 < width) {
      const n = idx + 1;
      if (!visited[n] && isOuterWhite(n)) {
        visited[n] = 1;
        queue[tail++] = n;
      }
    }
    if (y > 0) {
      const n = idx - width;
      if (!visited[n] && isOuterWhite(n)) {
        visited[n] = 1;
        queue[tail++] = n;
      }
    }
    if (y + 1 < height) {
      const n = idx + width;
      if (!visited[n] && isOuterWhite(n)) {
        visited[n] = 1;
        queue[tail++] = n;
      }
    }
  }

  // 1-pixel anti-fringe pass on pixels directly bordering the removed outer background
  if (removedCount > 0) {
    for (let y = 0; y < height; y++) {
      const row = y * width;
      for (let x = 0; x < width; x++) {
        const idx = row + x;
        if (removed[idx]) continue;

        const touchesRemoved =
          (x > 0 && removed[idx - 1] === 1) ||
          (x + 1 < width && removed[idx + 1] === 1) ||
          (y > 0 && removed[idx - width] === 1) ||
          (y + 1 < height && removed[idx + width] === 1);

        if (!touchesRemoved) continue;

        const o = idx * 4;
        const r = data[o];
        const g = data[o + 1];
        const b = data[o + 2];
        const a = data[o + 3];
        if (a === 0) continue;

        const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
        const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
        const lum = (r + g + b) / 3;

        if (lum >= fringeThreshold && maxC - minC <= maxChroma + 8) {
          const factor = Math.max(0, Math.min(1, (242 - lum) / Math.max(1, 242 - fringeThreshold)));
          data[o + 3] = Math.round(a * factor * 0.55);
        }
      }
    }
  }

  // Compute tight bounding box of remaining opaque pixels
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      if (data[(row + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  const bounds: SpriteBounds | null =
    maxX >= minX && maxY >= minY ? { minX, minY, maxX, maxY } : null;

  return { removedCount, bounds };
}

/**
 * Pure, deterministic 2D Puppet Rig analyzer for ANY uploaded hero sprite (unit-tested).
 *
 * Automatically analyzes the cropped character silhouette to detect:
 * - `crotchY` / `hipY`: where the legs separate from the torso.
 * - `legSplitX`: vertical midline between left & right legs.
 * - Foot-rooted BFS assignment (`partMask`: 0 = upperBody, 1 = leftLeg, 2 = rightLeg)
 *   so hanging arms, fists, coats, or weapons extending below `hipY` are NEVER mistakenly
 *   cut into the leg canvases — they stay cleanly attached to the upper body!
 */
export function analyzeHeroPuppetLayout(
  data: Uint8ClampedArray,
  width: number,
  height: number
): HeroPuppetLayout {
  const total = width * height;
  const partMask = new Uint8Array(total); // 0 = upperBody by default

  if (total <= 0 || data.length < total * 4) {
    return {
      width,
      height,
      crotchY: Math.floor(height * 0.65),
      hipY: Math.floor(height * 0.6),
      legSplitX: Math.floor(width * 0.5),
      leftHipX: Math.floor(width * 0.35),
      rightHipX: Math.floor(width * 0.65),
      partMask,
      hasSplitLegs: false,
    };
  }

  const minRunW = Math.max(2, Math.floor(width * 0.05));
  const scanTop = Math.floor(height * 0.5);
  const scanBottom = Math.floor(height * 0.9);
  const footBandY = Math.floor(height * 0.84);

  // First, locate the horizontal center of the feet in the bottom 16% so we ignore side-hanging arms
  let footMinX = width;
  let footMaxX = -1;
  for (let y = footBandY; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      if (data[(row + x) * 4 + 3] > 32) {
        if (x < footMinX) footMinX = x;
        if (x > footMaxX) footMaxX = x;
      }
    }
  }
  const footCenterX = footMaxX >= footMinX ? Math.round((footMinX + footMaxX) / 2) : Math.floor(width * 0.5);

  // Find the highest row in [scanTop..scanBottom] where two solid leg spans straddle near footCenterX
  let crotchY = -1;
  let splitXSum = 0;
  let splitCount = 0;
  let leftSum = 0;
  let rightSum = 0;
  let hipSamples = 0;

  for (let y = scanTop; y <= scanBottom; y++) {
    const row = y * width;
    const runs: Array<{ x0: number; x1: number }> = [];
    let x = 0;
    while (x < width) {
      while (x < width && data[(row + x) * 4 + 3] <= 32) x++;
      if (x >= width) break;
      const x0 = x;
      while (x < width && data[(row + x) * 4 + 3] > 32) x++;
      const x1 = x - 1;
      if (x1 - x0 + 1 >= minRunW) {
        runs.push({ x0, x1 });
      }
    }

    // Look for a pair of runs separated by a transparent gap inside the foot horizontal band
    let bestPair: { left: { x0: number; x1: number }; right: { x0: number; x1: number }; gapMid: number } | null = null;
    for (let i = 0; i < runs.length - 1; i++) {
      const a = runs[i];
      const b = runs[i + 1];
      const gap = b.x0 - a.x1 - 1;
      const gapMid = Math.round((a.x1 + b.x0) / 2);
      const nearFeet =
        gap >= 2 &&
        gapMid >= Math.max(footMinX, Math.floor(width * 0.22)) &&
        gapMid <= Math.min(footMaxX, Math.floor(width * 0.78));
      if (nearFeet) {
        if (!bestPair || Math.abs(gapMid - footCenterX) < Math.abs(bestPair.gapMid - footCenterX)) {
          bestPair = { left: a, right: b, gapMid };
        }
      }
    }

    if (bestPair) {
      if (crotchY < 0) crotchY = y;
      splitXSum += bestPair.gapMid;
      splitCount++;
      if (hipSamples < 14) {
        leftSum += (bestPair.left.x0 + bestPair.left.x1) / 2;
        rightSum += (bestPair.right.x0 + bestPair.right.x1) / 2;
        hipSamples++;
      }
    }
  }

  const hasSplitLegs = crotchY >= 0 && splitCount >= 2;
  if (!hasSplitLegs) {
    crotchY = Math.floor(height * 0.66);
  }

  const hipY = Math.max(Math.floor(height * 0.48), crotchY - Math.max(2, Math.round(height * 0.045)));
  const legSplitX = splitCount > 0 ? Math.round(splitXSum / splitCount) : footCenterX;
  const leftHipX = hipSamples > 0 ? Math.round(leftSum / hipSamples) : Math.max(1, Math.round(legSplitX - width * 0.14));
  const rightHipX = hipSamples > 0 ? Math.round(rightSum / hipSamples) : Math.min(width - 2, Math.round(legSplitX + width * 0.14));

  // Foot-rooted BFS below hipY so ONLY pixels connected upward from the two shoes become leftLeg (1) / rightLeg (2).
  // Any detached hanging fist, coat, or weapon below hipY remains 0 (upperBody)!
  const queue = new Int32Array(total);
  const floodLeg = (legId: 1 | 2, minXBound: number, maxXBound: number) => {
    let head = 0;
    let tail = 0;
    for (let y = footBandY; y < height; y++) {
      const row = y * width;
      for (let x = minXBound; x <= maxXBound; x++) {
        const idx = row + x;
        if (partMask[idx] === 0 && data[idx * 4 + 3] > 20) {
          partMask[idx] = legId;
          queue[tail++] = idx;
        }
      }
    }

    while (head < tail) {
      const idx = queue[head++];
      const x = idx % width;
      const y = (idx - x) / width;

      // Neighbor bounds: stay below hipY and respect legSplitX separator
      if (x > minXBound) {
        const n = idx - 1;
        if (partMask[n] === 0 && data[n * 4 + 3] > 20) {
          partMask[n] = legId;
          queue[tail++] = n;
        }
      }
      if (x < maxXBound) {
        const n = idx + 1;
        if (partMask[n] === 0 && data[n * 4 + 3] > 20) {
          partMask[n] = legId;
          queue[tail++] = n;
        }
      }
      if (y > hipY) {
        const n = idx - width;
        if (partMask[n] === 0 && data[n * 4 + 3] > 20) {
          partMask[n] = legId;
          queue[tail++] = n;
        }
      }
      if (y + 1 < height) {
        const n = idx + width;
        if (partMask[n] === 0 && data[n * 4 + 3] > 20) {
          partMask[n] = legId;
          queue[tail++] = n;
        }
      }
    }
  };

  floodLeg(1, 0, Math.max(0, legSplitX - 1));
  floodLeg(2, Math.min(width - 1, legSplitX), width - 1);

  return {
    width,
    height,
    crotchY,
    hipY,
    legSplitX,
    leftHipX,
    rightHipX,
    partMask,
    hasSplitLegs,
  };
}

/**
 * Semantic filename -> internal ASSETS key mapping (for direct lookup & drag/drop replacement).
 */
export const ASSET_FILENAME_MAP: Record<string, string> = {
  'bubble_cube.png': 'hero_bubble_cube',
  'kayo_sai.png': 'hero_kaio_sai',
  'kaio_sai.png': 'hero_kaio_sai',
  'mixer_mouse.png': 'hero_mixer_mouse',
  'volty.png': 'hero_volty',
  'volti.png': 'hero_volty',
  'marco_flame.png': 'hero_marco_flame',
  'kitty_punk.png': 'hero_kitty_punk',
  'web_street.png': 'hero_web_street',
  'naro_shinobi.png': 'hero_naro_shinobi',
  'mecho_honey.png': 'hero_mecho_honey',
  'frostia.png': 'hero_frostia',
  'dark_knight_x.png': 'hero_dark_knight_x',
  'donut_dave.png': 'hero_donut_dave',
  'prof_rift.png': 'hero_prof_rift',
  'sky_pup.png': 'hero_sky_pup',
  'assassin_enzo.png': 'hero_assassin_enzo',
  'lara_raid.png': 'hero_lara_raid',
  'vector_pride.png': 'hero_vector_pride',
  'kailana_wave.png': 'hero_kailana_wave',
  'bunny_bucks.png': 'hero_bunny_bucks',
  'blue_dash.png': 'hero_blue_dash',
  'jax_mini.png': 'hero_jax_and_mini',
  'jax_and_mini.png': 'hero_jax_and_mini',
  'grog_ogre.png': 'hero_grog_ogre',
  'asphalt.png': 'tex_asphalt',
  'pavers.png': 'tex_pavers',
  'grass.png': 'tex_grass',
  'fountain.png': 'bld_fountain',
  'fire_station.png': 'bld_fire',
  'police_station.png': 'bld_police',
  'bank.png': 'bld_bank',
  'neon_tower.png': 'bld_neon_tower',
  'market.png': 'bld_market',
  'portal.png': 'bld_portal',
  'building_ops.png': 'bld_ops',
  'building_orders.png': 'bld_orders',
  'building_metro.png': 'bld_metro_center',
  'building_courier.png': 'bld_courier',
  'crates_sheet.png': 'crate_intact',
  'house_stage0.png': 'house_stage_0',
};

export const CRATES_SHEET_URL = '/assets/aistudio/crates_sheet.png_e49a7935.jpg';

export type CrateSpriteKey = 'crate_intact' | 'crate_damaged' | 'crate_reinforced';

/**
 * Pure 3-way horizontal slicer for crates_sheet.png:
 * Left third -> crate_intact, middle third -> crate_damaged, right third -> crate_reinforced.
 */
export function computeCrateSheetRects(
  sheetWidth: number,
  sheetHeight: number
): Record<CrateSpriteKey, HeroFrameRect> {
  const w = Math.max(3, Math.floor(sheetWidth));
  const h = Math.max(1, Math.floor(sheetHeight));
  const sliceW = Math.floor(w / 3);
  return {
    crate_intact: { x: 0, y: 0, w: sliceW, h },
    crate_damaged: { x: sliceW, y: 0, w: sliceW, h },
    crate_reinforced: { x: sliceW * 2, y: 0, w: w - sliceW * 2, h },
  };
}

/**
 * Pure crate sprite state selector:
 * - Damaged (< 50% HP) -> crate_damaged
 * - Stronger / bonus crates (Arena / reinforced) -> crate_reinforced
 * - Standard healthy crates (>= 50% HP) -> crate_intact
 */
export function selectCrateSpriteKey(hpRatio: number, isReinforced: boolean): CrateSpriteKey {
  if (hpRatio < 0.5) return 'crate_damaged';
  return isReinforced ? 'crate_reinforced' : 'crate_intact';
}

/**
 * Bundled 2048x2048 4-frame hand-drawn comic walk-cycle sprite sheet for 8 named SHAMABOND heroes.
 * Coordinates are tightly measured on the 2048x2048 sheet (zero text label bleed; crossed-out
 * duplicate Bubble Cube row is intentionally omitted; Volti uses Row 2 Right for walk & Row 3 Left for sprint!).
 */
export const HERO_WALK_SHEET_URL =
  '/assets/aistudio/Gemini_Generated_Image_1slw351slw351slw_3765fcb7.jpg';

export interface HeroSheetDef {
  heroId: string;
  slotKey: string;
  defaultFacing: 'right' | 'left';
  walkOrder: number[];
  walkRects: HeroFrameRect[];
  sprintRects?: HeroFrameRect[];
  stripGroundShadow?: boolean;
}

export interface HeroPackSheetDef {
  packId: 'pack3' | 'pack6' | 'pack7';
  url: string;
  rows: number;
  leftTrimRatio: number;
  bottomTrimRatio: number;
  refWidth: number;
  refHeight: number;
  heroes: HeroSheetDef[];
}

/**
 * Pure, deterministic grid frame-rect calculator for horizontal F1–F4 pack sprite sheets (unit-tested).
 * Discards left description text (`leftTrimRatio`, default 18%) and bottom F1–F4 captions (`bottomTrimRatio`, default 12%),
 * then splits the remaining right region into 4 equal frame columns.
 */
export function computePackSheetGridRects(
  imgW: number,
  imgH: number,
  rows: number,
  rowIndex: number,
  leftTrimRatio = 0.18,
  bottomTrimRatio = 0.12
): HeroFrameRect[] {
  const safeRows = Math.max(1, rows);
  const rowH = imgH / safeRows;
  const xStart = Math.round(imgW * leftTrimRatio);
  const colW = (imgW - xStart) / 4;
  const y0 = Math.round(rowIndex * rowH);
  const h = Math.max(1, Math.round(rowH * (1 - bottomTrimRatio)));
  const rects: HeroFrameRect[] = [];
  for (let c = 0; c < 4; c++) {
    const cx0 = Math.round(xStart + c * colW);
    const cx1 = Math.round(xStart + (c + 1) * colW);
    rects.push({ x: cx0, y: y0, w: Math.max(1, cx1 - cx0), h });
  }
  return rects;
}

/**
 * Bundled Streets of Rage 4 2.5D walk-cycle pack sheets (pack3, pack6, pack7) for 10 additional heroes:
 * - pack3 (4 rows × 25%): 13. Мечо Хани, 14. Фростия, 15. Тъмния Рицар-X, 16. Донът Дейв
 * - pack6 (4 rows × 25%): 25. Професор Рифт, 26. Скай Пъп, 27. Асасин Енцо, 28. Лара Рейд
 * - pack7 (2 rows × 50%): 29. Вектор Прайд, 30. Кайлана Вейв
 * Uses exact measured 2048x2048 bounds (scaled proportionally if resolution changes) so zero blades,
 * coats, or shoes are ever clipped and zero left descriptions or bottom F1–F4 captions leak in.
 */
export const HERO_PACK_SHEETS: HeroPackSheetDef[] = [
  {
    packId: 'pack3',
    url: '/assets/aistudio/pack_3_f080890e.jpg',
    rows: 4,
    leftTrimRatio: 0.18,
    bottomTrimRatio: 0.12,
    refWidth: 2048,
    refHeight: 2048,
    heroes: [
      {
        // Row 1 -> 13. Мечо Хани (Танк)
        heroId: 'mecho_honey',
        slotKey: 'hero_mecho_honey',
        defaultFacing: 'right',
        walkOrder: [0, 1, 2, 3],
        stripGroundShadow: true,
        walkRects: [
          { x: 306, y: 60, w: 281, h: 414 },
          { x: 774, y: 60, w: 275, h: 414 },
          { x: 1218, y: 58, w: 281, h: 416 },
          { x: 1689, y: 56, w: 276, h: 418 },
        ],
      },
      {
        // Row 2 -> 14. Фростия (Контрол)
        heroId: 'frostia',
        slotKey: 'hero_frostia',
        defaultFacing: 'right',
        walkOrder: [0, 1, 2, 3],
        stripGroundShadow: true,
        walkRects: [
          { x: 317, y: 564, w: 263, h: 418 },
          { x: 777, y: 564, w: 264, h: 418 },
          { x: 1237, y: 565, w: 264, h: 417 },
          { x: 1696, y: 564, w: 264, h: 418 },
        ],
      },
      {
        // Row 3 -> 15. Тъмния Рицар-X (Контрол)
        heroId: 'dark_knight_x',
        slotKey: 'hero_dark_knight_x',
        defaultFacing: 'right',
        walkOrder: [0, 1, 2, 3],
        stripGroundShadow: true,
        walkRects: [
          { x: 252, y: 1040, w: 365, h: 452 },
          { x: 714, y: 1039, w: 366, h: 453 },
          { x: 1175, y: 1040, w: 365, h: 452 },
          { x: 1634, y: 1037, w: 365, h: 455 },
        ],
      },
      {
        // Row 4 -> 16. Донът Дейв (Танк)
        heroId: 'donut_dave',
        slotKey: 'hero_donut_dave',
        defaultFacing: 'right',
        walkOrder: [0, 1, 2, 3],
        stripGroundShadow: true,
        walkRects: [
          { x: 266, y: 1555, w: 294, h: 445 },
          { x: 753, y: 1557, w: 296, h: 443 },
          { x: 1222, y: 1562, w: 294, h: 438 },
          { x: 1688, y: 1556, w: 296, h: 444 },
        ],
      },
    ],
  },
  {
    packId: 'pack6',
    url: '/assets/aistudio/pack_6_a377e60c.jpg',
    rows: 4,
    leftTrimRatio: 0.18,
    bottomTrimRatio: 0.12,
    refWidth: 2048,
    refHeight: 2048,
    heroes: [
      {
        // Row 1 -> 25. Професор Рифт (Стрелец)
        heroId: 'prof_rift',
        slotKey: 'hero_prof_rift',
        defaultFacing: 'right',
        walkOrder: [0, 1, 2, 3],
        stripGroundShadow: true,
        walkRects: [
          { x: 336, y: 19, w: 285, h: 458 },
          { x: 773, y: 19, w: 301, h: 458 },
          { x: 1205, y: 28, w: 325, h: 449 },
          { x: 1661, y: 25, w: 311, h: 452 },
        ],
      },
      {
        // Row 2 -> 26. Скай Пъп (Стрелец)
        heroId: 'sky_pup',
        slotKey: 'hero_sky_pup',
        defaultFacing: 'right',
        walkOrder: [0, 1, 2, 3],
        stripGroundShadow: true,
        walkRects: [
          { x: 349, y: 554, w: 281, h: 425 },
          { x: 774, y: 552, w: 295, h: 427 },
          { x: 1220, y: 550, w: 305, h: 429 },
          { x: 1675, y: 550, w: 286, h: 429 },
        ],
      },
      {
        // Row 3 -> 27. Асасин Енцо (Бързак)
        heroId: 'assassin_enzo',
        slotKey: 'hero_assassin_enzo',
        defaultFacing: 'right',
        walkOrder: [0, 1, 2, 3],
        stripGroundShadow: true,
        walkRects: [
          { x: 344, y: 1038, w: 235, h: 453 },
          { x: 769, y: 1042, w: 294, h: 449 },
          { x: 1197, y: 1046, w: 329, h: 445 },
          { x: 1642, y: 1044, w: 313, h: 447 },
        ],
      },
      {
        // Row 4 -> 28. Лара Рейд (Стрелец)
        heroId: 'lara_raid',
        slotKey: 'hero_lara_raid',
        defaultFacing: 'right',
        walkOrder: [0, 1, 2, 3],
        stripGroundShadow: true,
        walkRects: [
          { x: 353, y: 1541, w: 245, h: 460 },
          { x: 772, y: 1542, w: 275, h: 459 },
          { x: 1204, y: 1543, w: 286, h: 458 },
          { x: 1643, y: 1543, w: 299, h: 458 },
        ],
      },
    ],
  },
  {
    packId: 'pack7',
    url: '/assets/aistudio/pack_7_976f1a2b.jpg',
    rows: 2,
    leftTrimRatio: 0.18,
    bottomTrimRatio: 0.12,
    refWidth: 2048,
    refHeight: 2048,
    heroes: [
      {
        // Row 1 -> 29. Вектор Прайд (Стрелец)
        heroId: 'vector_pride',
        slotKey: 'hero_vector_pride',
        defaultFacing: 'right',
        walkOrder: [0, 1, 2, 3],
        stripGroundShadow: true,
        walkRects: [
          { x: 292, y: 56, w: 411, h: 862 },
          { x: 746, y: 68, w: 406, h: 850 },
          { x: 1156, y: 74, w: 381, h: 844 },
          { x: 1570, y: 62, w: 438, h: 856 },
        ],
      },
      {
        // Row 2 -> 30. Кайлана Вейв (Контрол)
        heroId: 'kailana_wave',
        slotKey: 'hero_kailana_wave',
        defaultFacing: 'right',
        walkOrder: [0, 1, 2, 3],
        stripGroundShadow: true,
        walkRects: [
          { x: 319, y: 1143, w: 372, h: 792 },
          { x: 752, y: 1152, w: 376, h: 783 },
          { x: 1144, y: 1152, w: 424, h: 783 },
          { x: 1599, y: 1152, w: 403, h: 783 },
        ],
      },
    ],
  },
];

/**
 * Bundled 2048x2048 4x7 Full Combat & Walk Sprite Sheet (Idle, Walk F1-F4, Attack, Hit):
 * - Row 1 -> 9. Бъни Бъкс (`bunny_bucks`)
 * - Row 2 -> 10. Блу Даш (`blue_dash`)
 * - Row 3 -> 11. Джакс и Мини (`jax_and_mini` / alias `jax_mini`)
 * - Row 4 -> 12. Грог Огър (`grog_ogre`)
 * Completes 100% of all 22 active SHAMABOND heroes with hand-drawn Streets of Rage 4 2.5D sprites!
 */
export const HERO_COMBAT_SHEET_URL =
  '/assets/aistudio/Gemini_Generated_Image_t13mnrt13mnrt13m_aa72995c.jpg';

export interface HeroCombatSheetDef {
  heroId: string;
  slotKey: string;
  defaultFacing: 'right' | 'left';
  walkOrder: number[];
  idleRect: HeroFrameRect;
  walkRects: HeroFrameRect[];
  attackRect: HeroFrameRect;
  hitRect: HeroFrameRect;
  stripGroundShadow?: boolean;
}

/**
 * Pure, deterministic 4x7 combat sheet grid calculator (unit-tested).
 * Trims top header (`topTrimRatio`, default 6%) and optional left margin (`leftTrimRatio`, default 12%),
 * divides height into `rows` equal rows (4) and width into 7 equal columns:
 * Col 0 = Idle, Cols 1..4 = Walk F1..F4, Col 5 = Attack, Col 6 = Hit.
 */
export function computeCombatSheetGridRects(
  imgW: number,
  imgH: number,
  rows: number,
  rowIndex: number,
  topTrimRatio = 0.06,
  leftTrimRatio = 0.12
): {
  idle: HeroFrameRect;
  walk: HeroFrameRect[];
  attack: HeroFrameRect;
  hit: HeroFrameRect;
} {
  const safeRows = Math.max(1, rows);
  const yTop = Math.round(imgH * topTrimRatio);
  const xStart = Math.round(imgW * leftTrimRatio);
  const rowH = (imgH - yTop) / safeRows;
  const colW = (imgW - xStart) / 7;
  const y0 = Math.round(yTop + rowIndex * rowH);
  const h = Math.max(1, Math.round(rowH));
  const cols: HeroFrameRect[] = [];
  for (let c = 0; c < 7; c++) {
    const cx0 = Math.round(xStart + c * colW);
    const cx1 = Math.round(xStart + (c + 1) * colW);
    cols.push({ x: cx0, y: y0, w: Math.max(1, cx1 - cx0), h });
  }
  return {
    idle: cols[0],
    walk: [cols[1], cols[2], cols[3], cols[4]],
    attack: cols[5],
    hit: cols[6],
  };
}

export const HERO_COMBAT_SHEET_REF_SIZE = 2048;

export const HERO_COMBAT_SHEET_MANIFEST: HeroCombatSheetDef[] = [
  {
    // Row 1 -> 9. Бъни Бъкс (Стрелец)
    heroId: 'bunny_bucks',
    slotKey: 'hero_bunny_bucks',
    defaultFacing: 'right',
    walkOrder: [0, 1, 2, 3],
    stripGroundShadow: true,
    idleRect: { x: 100, y: 78, w: 237, h: 439 },
    walkRects: [
      { x: 358, y: 84, w: 259, h: 425 },
      { x: 633, y: 91, w: 252, h: 424 },
      { x: 888, y: 90, w: 238, h: 424 },
      { x: 1126, y: 90, w: 258, h: 424 },
    ],
    attackRect: { x: 1384, y: 90, w: 369, h: 424 },
    hitRect: { x: 1753, y: 90, w: 260, h: 424 },
  },
  {
    // Row 2 -> 10. Блу Даш (Бързак)
    heroId: 'blue_dash',
    slotKey: 'hero_blue_dash',
    defaultFacing: 'right',
    walkOrder: [0, 1, 2, 3],
    stripGroundShadow: true,
    idleRect: { x: 73, y: 656, w: 211, h: 354 },
    walkRects: [
      { x: 352, y: 656, w: 217, h: 354 },
      { x: 620, y: 656, w: 224, h: 355 },
      { x: 878, y: 651, w: 205, h: 358 },
      { x: 1130, y: 648, w: 216, h: 362 },
    ],
    attackRect: { x: 1378, y: 658, w: 387, h: 347 },
    hitRect: { x: 1764, y: 654, w: 256, h: 352 },
  },
  {
    // Row 3 -> 11. Джакс и Мини (Контрол)
    heroId: 'jax_and_mini',
    slotKey: 'hero_jax_and_mini',
    defaultFacing: 'right',
    walkOrder: [0, 1, 2, 3],
    stripGroundShadow: true,
    idleRect: { x: 56, y: 1145, w: 260, h: 366 },
    walkRects: [
      { x: 352, y: 1145, w: 248, h: 364 },
      { x: 615, y: 1144, w: 245, h: 369 },
      { x: 872, y: 1140, w: 241, h: 372 },
      { x: 1123, y: 1139, w: 225, h: 374 },
    ],
    attackRect: { x: 1362, y: 1134, w: 389, h: 377 },
    hitRect: { x: 1751, y: 1136, w: 268, h: 375 },
  },
  {
    // Row 4 -> 12. Грог Огър (Танк)
    heroId: 'grog_ogre',
    slotKey: 'hero_grog_ogre',
    defaultFacing: 'right',
    walkOrder: [0, 1, 2, 3],
    stripGroundShadow: true,
    idleRect: { x: 18, y: 1598, w: 369, h: 431 },
    walkRects: [
      { x: 389, y: 1616, w: 252, h: 408 },
      { x: 641, y: 1610, w: 239, h: 418 },
      { x: 879, y: 1617, w: 239, h: 410 },
      { x: 1128, y: 1617, w: 231, h: 410 },
    ],
    attackRect: { x: 1364, y: 1624, w: 357, h: 406 },
    hitRect: { x: 1726, y: 1633, w: 315, h: 395 },
  },
];

export const HERO_WALK_SHEET_MANIFEST: HeroSheetDef[] = [
  {
    // 1. Бабъл Куб (Bubble Cube) — Top-Left
    heroId: 'bubble_cube',
    slotKey: 'hero_bubble_cube',
    defaultFacing: 'right',
    walkOrder: [0, 1, 3, 2],
    walkRects: [
      { x: 70, y: 76, w: 172, h: 256 },
      { x: 316, y: 76, w: 182, h: 256 },
      { x: 562, y: 76, w: 180, h: 256 },
      { x: 810, y: 76, w: 174, h: 256 },
    ],
  },
  {
    // 2. Миксър Маус (Mixer Mouse) — Row 2 Left
    heroId: 'mixer_mouse',
    slotKey: 'hero_mixer_mouse',
    defaultFacing: 'right',
    walkOrder: [0, 1, 2, 3],
    walkRects: [
      { x: 66, y: 408, w: 204, h: 306 },
      { x: 272, y: 408, w: 246, h: 306 },
      { x: 560, y: 408, w: 204, h: 306 },
      { x: 768, y: 408, w: 244, h: 306 },
    ],
  },
  {
    // 3. Волти (Volti) — Row 2 Right (Walk) + Row 3 Left (Dynamic High-Speed Sprint!)
    heroId: 'volty',
    slotKey: 'hero_volty',
    defaultFacing: 'right',
    walkOrder: [0, 1, 2, 3],
    walkRects: [
      { x: 1058, y: 404, w: 194, h: 262 },
      { x: 1286, y: 404, w: 212, h: 262 },
      { x: 1528, y: 404, w: 214, h: 262 },
      { x: 1776, y: 404, w: 210, h: 262 },
    ],
    sprintRects: [
      { x: 32, y: 778, w: 202, h: 230 },
      { x: 280, y: 778, w: 204, h: 230 },
      { x: 526, y: 778, w: 206, h: 230 },
      { x: 770, y: 778, w: 206, h: 230 },
    ],
  },
  {
    // 4. Марко Флейм (Marco Flame) — Row 3 Right
    heroId: 'marco_flame',
    slotKey: 'hero_marco_flame',
    defaultFacing: 'right',
    walkOrder: [0, 1, 3, 2],
    walkRects: [
      { x: 1094, y: 730, w: 170, h: 278 },
      { x: 1342, y: 730, w: 170, h: 278 },
      { x: 1586, y: 730, w: 168, h: 278 },
      { x: 1836, y: 730, w: 160, h: 278 },
    ],
  },
  {
    // 5. Кайо Сай (Kayo Sai) — Row 4 Left
    heroId: 'kaio_sai',
    slotKey: 'hero_kaio_sai',
    defaultFacing: 'right',
    walkOrder: [0, 1, 2, 3],
    walkRects: [
      { x: 64, y: 1078, w: 178, h: 384 },
      { x: 310, y: 1078, w: 182, h: 384 },
      { x: 556, y: 1078, w: 184, h: 384 },
      { x: 808, y: 1078, w: 180, h: 386 },
    ],
  },
  {
    // 6. Кити Пънк (Kitty Punk) — Row 4 Right
    heroId: 'kitty_punk',
    slotKey: 'hero_kitty_punk',
    defaultFacing: 'right',
    walkOrder: [0, 1, 2, 3],
    walkRects: [
      { x: 1090, y: 1100, w: 168, h: 362 },
      { x: 1342, y: 1100, w: 160, h: 362 },
      { x: 1574, y: 1102, w: 174, h: 360 },
      { x: 1832, y: 1100, w: 160, h: 362 },
    ],
  },
  {
    // 7. Уеб Стрийт (Web Street) — Row 5 Left
    heroId: 'web_street',
    slotKey: 'hero_web_street',
    defaultFacing: 'right',
    walkOrder: [0, 1, 2, 3],
    walkRects: [
      { x: 50, y: 1634, w: 202, h: 360 },
      { x: 304, y: 1634, w: 182, h: 366 },
      { x: 534, y: 1640, w: 210, h: 350 },
      { x: 794, y: 1652, w: 184, h: 350 },
    ],
  },
  {
    // 8. Наро Шиноби (Naro Shinobi) — Row 5 Right
    heroId: 'naro_shinobi',
    slotKey: 'hero_naro_shinobi',
    defaultFacing: 'right',
    walkOrder: [0, 1, 2, 3],
    walkRects: [
      { x: 1076, y: 1610, w: 198, h: 390 },
      { x: 1320, y: 1612, w: 198, h: 388 },
      { x: 1564, y: 1614, w: 206, h: 384 },
      { x: 1808, y: 1616, w: 202, h: 390 },
    ],
  },
];

/**
 * Pure, deterministic floating-speck remover (unit-tested).
 * After edge-connected white background removal, discards tiny disconnected edge artifacts
 * (e.g. stray 2px corners of sheet text) whose connected area is < minAreaRatio of the hero silhouette,
 * and returns the clean tight opaque bounds of the remaining character body.
 */
export function stripTinyFloatingSpecs(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  minAreaRatio = 0.015
): SpriteBounds | null {
  const total = width * height;
  if (total <= 0 || data.length < total * 4) return null;

  const compId = new Int32Array(total);
  const queue = new Int32Array(total);
  const areas: number[] = [0]; // 1-indexed component areas
  let curId = 0;
  let maxArea = 0;

  for (let i = 0; i < total; i++) {
    if (compId[i] !== 0 || data[i * 4 + 3] <= 20) continue;
    curId++;
    let head = 0;
    let tail = 0;
    compId[i] = curId;
    queue[tail++] = i;
    let area = 0;

    while (head < tail) {
      const idx = queue[head++];
      area++;
      const x = idx % width;
      const y = (idx - x) / width;
      if (x > 0 && compId[idx - 1] === 0 && data[(idx - 1) * 4 + 3] > 20) {
        compId[idx - 1] = curId;
        queue[tail++] = idx - 1;
      }
      if (x + 1 < width && compId[idx + 1] === 0 && data[(idx + 1) * 4 + 3] > 20) {
        compId[idx + 1] = curId;
        queue[tail++] = idx + 1;
      }
      if (y > 0 && compId[idx - width] === 0 && data[(idx - width) * 4 + 3] > 20) {
        compId[idx - width] = curId;
        queue[tail++] = idx - width;
      }
      if (y + 1 < height && compId[idx + width] === 0 && data[(idx + width) * 4 + 3] > 20) {
        compId[idx + width] = curId;
        queue[tail++] = idx + width;
      }
    }
    areas.push(area);
    if (area > maxArea) maxArea = area;
  }

  if (maxArea === 0) return null;
  const threshold = Math.max(8, Math.floor(maxArea * minAreaRatio));

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const idx = row + x;
      const cid = compId[idx];
      if (cid === 0) continue;
      if (areas[cid] < threshold) {
        data[idx * 4 + 3] = 0;
      } else {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  return maxX >= minX && maxY >= minY ? { minX, minY, maxX, maxY } : null;
}

/**
 * Pure, deterministic cleaner for pure-white sheet background trapped between a hero's legs
 * when a drawn ground-shadow oval connects both shoes at the bottom (unit-tested).
 *
 * Safety invariant: only clears connected pure-white pockets seeded in the lower-center leg gap
 * whose entire bounding box stays strictly below `y = 0.64 * height` (so white shirts, masks,
 * eyes, and full-length white cargo pants extending up to the waist are NEVER touched!).
 */
export function clearTrappedBetweenLegsWhite(
  data: Uint8ClampedArray,
  width: number,
  height: number
): number {
  const total = width * height;
  if (total <= 0 || data.length < total * 4) return 0;

  const isPureWhite = (idx: number): boolean => {
    const o = idx * 4;
    if (data[o + 3] < 24) return false;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
    const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
    return minC >= 232 && maxC - minC <= 18;
  };

  const seedX0 = Math.floor(width * 0.36);
  const seedX1 = Math.ceil(width * 0.64);
  const seedY0 = Math.floor(height * 0.72);
  const seedY1 = Math.min(height - 1, Math.ceil(height * 0.95));
  const safeMinY = Math.floor(height * 0.64);
  const maxPocketPixels = Math.floor(total * 0.12);

  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  const clearedMask = new Uint8Array(total);
  let totalCleared = 0;

  for (let sy = seedY0; sy <= seedY1; sy++) {
    for (let sx = seedX0; sx <= seedX1; sx++) {
      const startIdx = sy * width + sx;
      if (visited[startIdx] || !isPureWhite(startIdx)) continue;

      let head = 0;
      let tail = 0;
      visited[startIdx] = 1;
      queue[tail++] = startIdx;
      let minY = sy;

      while (head < tail) {
        const idx = queue[head++];
        const x = idx % width;
        const y = (idx - x) / width;
        if (y < minY) minY = y;

        if (x > 0 && !visited[idx - 1] && isPureWhite(idx - 1)) {
          visited[idx - 1] = 1;
          queue[tail++] = idx - 1;
        }
        if (x + 1 < width && !visited[idx + 1] && isPureWhite(idx + 1)) {
          visited[idx + 1] = 1;
          queue[tail++] = idx + 1;
        }
        if (y > 0 && !visited[idx - width] && isPureWhite(idx - width)) {
          visited[idx - width] = 1;
          queue[tail++] = idx - width;
        }
        if (y + 1 < height && !visited[idx + width] && isPureWhite(idx + width)) {
          visited[idx + width] = 1;
          queue[tail++] = idx + width;
        }
      }

      // Only commit removal if pocket stays strictly below crotch/waist (never shirts or white pants)
      if (minY >= safeMinY && tail <= maxPocketPixels) {
        for (let k = 0; k < tail; k++) {
          const pIdx = queue[k];
          data[pIdx * 4 + 3] = 0;
          clearedMask[pIdx] = 1;
          totalCleared++;
        }
      }
    }
  }

  // Soft 1px anti-fringe pass around any newly cleared between-legs pocket
  if (totalCleared > 0) {
    for (let y = safeMinY; y < height; y++) {
      const row = y * width;
      for (let x = 0; x < width; x++) {
        const idx = row + x;
        if (clearedMask[idx]) continue;
        const touches =
          (x > 0 && clearedMask[idx - 1] === 1) ||
          (x + 1 < width && clearedMask[idx + 1] === 1) ||
          (y > 0 && clearedMask[idx - width] === 1) ||
          (y + 1 < height && clearedMask[idx + width] === 1);
        if (!touches) continue;
        const o = idx * 4;
        const a = data[o + 3];
        if (a === 0) continue;
        const r = data[o];
        const g = data[o + 1];
        const b = data[o + 2];
        const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
        const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
        const lum = (r + g + b) / 3;
        if (lum >= 190 && maxC - minC <= 28) {
          const factor = Math.max(0, Math.min(1, (240 - lum) / 50));
          data[o + 3] = Math.round(a * factor * 0.45);
        }
      }
    }
  }

  return totalCleared;
}

/**
 * Pure, deterministic remover for flat unoutlined lavender-gray ground shadow ovals baked beneath
 * pack3/pack6/pack7 hero shoes (unit-tested).
 * Flood-fills strictly from outer transparent pixels in the bottom 16% band through desaturated
 * cool-gray/lavender shadow pixels, stopping cleanly at black comic ink shoe outlines.
 * After stripping the shadow oval, any trapped pure-white gap between the hero's legs becomes
 * connected to the outer transparency and is immediately cleared without ever touching white
 * coats, hoodies, shirts, sneakers, or eyes.
 */
export function removeBakedGroundShadow(
  data: Uint8ClampedArray,
  width: number,
  height: number
): number {
  const total = width * height;
  if (total <= 0 || data.length < total * 4) return 0;

  const minShadowY = Math.floor(height * 0.84);
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const isGroundShadowColor = (idx: number): boolean => {
    const o = idx * 4;
    const a = data[o + 3];
    if (a < 24) return false;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
    const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
    const lum = (r + g + b) / 3;
    // Stops immediately at thick black ink shoe outlines (lum < 62) and bright white shoes (lum > 186)
    if (lum < 62 || lum > 186) return false;
    // Cool desaturated lavender-indigo/slate ground shadow: blue leads green/red, low-moderate chroma
    return b >= r + 6 && b >= g + 8 && maxC - minC <= 52;
  };

  const isTransparent = (idx: number): boolean => data[idx * 4 + 3] < 24;

  // Seed shadow pixels in the bottom 16% that directly border outer transparency
  for (let y = minShadowY; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const idx = row + x;
      if (visited[idx] || !isGroundShadowColor(idx)) continue;
      const bordersOuter =
        x === 0 ||
        x === width - 1 ||
        y === height - 1 ||
        isTransparent(idx - 1) ||
        isTransparent(idx + 1) ||
        isTransparent(idx - width) ||
        isTransparent(idx + width);
      if (bordersOuter) {
        visited[idx] = 1;
        queue[tail++] = idx;
      }
    }
  }

  let cleared = 0;
  while (head < tail) {
    const idx = queue[head++];
    data[idx * 4 + 3] = 0;
    cleared++;
    const x = idx % width;
    const y = (idx - x) / width;
    if (x > 0 && !visited[idx - 1] && isGroundShadowColor(idx - 1)) {
      visited[idx - 1] = 1;
      queue[tail++] = idx - 1;
    }
    if (x + 1 < width && !visited[idx + 1] && isGroundShadowColor(idx + 1)) {
      visited[idx + 1] = 1;
      queue[tail++] = idx + 1;
    }
    if (y > minShadowY && !visited[idx - width] && isGroundShadowColor(idx - width)) {
      visited[idx - width] = 1;
      queue[tail++] = idx - width;
    }
    if (y + 1 < height && !visited[idx + width] && isGroundShadowColor(idx + width)) {
      visited[idx + width] = 1;
      queue[tail++] = idx + width;
    }
  }

  // Also clear any pure-white background trapped between legs that now touches the cleared shadow band!
  if (cleared > 0) {
    const whiteVisited = new Uint8Array(total);
    let wHead = 0;
    let wTail = 0;
    const isOuterPaperWhite = (idx: number): boolean => {
      const o = idx * 4;
      if (data[o + 3] < 24) return false;
      const r = data[o];
      const g = data[o + 1];
      const b = data[o + 2];
      const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
      const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
      return minC >= 224 && maxC - minC <= 26;
    };

    for (let y = minShadowY; y < height; y++) {
      const row = y * width;
      for (let x = 0; x < width; x++) {
        const idx = row + x;
        if (!visited[idx]) continue;
        // Check 4-neighbors of cleared shadow pixels for newly exposed paper-white pockets
        const neighbors = [
          x > 0 ? idx - 1 : -1,
          x + 1 < width ? idx + 1 : -1,
          y > 0 ? idx - width : -1,
          y + 1 < height ? idx + width : -1,
        ];
        for (const n of neighbors) {
          if (n >= 0 && !whiteVisited[n] && isOuterPaperWhite(n)) {
            whiteVisited[n] = 1;
            queue[wTail++] = n;
          }
        }
      }
    }

    while (wHead < wTail) {
      const idx = queue[wHead++];
      data[idx * 4 + 3] = 0;
      cleared++;
      const x = idx % width;
      const y = (idx - x) / width;
      if (x > 0 && !whiteVisited[idx - 1] && isOuterPaperWhite(idx - 1)) {
        whiteVisited[idx - 1] = 1;
        queue[wTail++] = idx - 1;
      }
      if (x + 1 < width && !whiteVisited[idx + 1] && isOuterPaperWhite(idx + 1)) {
        whiteVisited[idx + 1] = 1;
        queue[wTail++] = idx + 1;
      }
      if (y > 0 && !whiteVisited[idx - width] && isOuterPaperWhite(idx - width)) {
        whiteVisited[idx - width] = 1;
        queue[wTail++] = idx - width;
      }
      if (y + 1 < height && !whiteVisited[idx + width] && isOuterPaperWhite(idx + width)) {
        whiteVisited[idx + width] = 1;
        queue[wTail++] = idx + width;
      }
    }

    // Soft 1px anti-fringe around newly cleared shadow/leg-gap pixels
    for (let y = Math.floor(height * 0.45); y < height; y++) {
      const row = y * width;
      for (let x = 0; x < width; x++) {
        const idx = row + x;
        if (visited[idx] || whiteVisited[idx]) continue;
        const o = idx * 4;
        const a = data[o + 3];
        if (a < 24) continue;
        const touches =
          (x > 0 && (visited[idx - 1] || whiteVisited[idx - 1])) ||
          (x + 1 < width && (visited[idx + 1] || whiteVisited[idx + 1])) ||
          (y > 0 && (visited[idx - width] || whiteVisited[idx - width])) ||
          (y + 1 < height && (visited[idx + width] || whiteVisited[idx + width]));
        if (!touches) continue;
        const r = data[o];
        const g = data[o + 1];
        const b = data[o + 2];
        const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
        const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
        const lum = (r + g + b) / 3;
        if (lum >= 165 && maxC - minC <= 36) {
          data[o + 3] = Math.round(a * 0.25);
        }
      }
    }
  }

  return cleared;
}

/**
 * Pure, deterministic frame selector for multi-frame 2D hero sprite sheets (unit-tested).
 * Maps walkPhase, speed/sprint state, Hoverboard stance, and shot recoil to the exact
 * animation bank ('idle' | 'walk' | 'sprint') and frame index without jitter.
 */
export function selectHeroAnimFrame(
  walkPhase: number,
  walkBlend: number,
  isSprinting: boolean,
  hoverboardOn: boolean,
  hasRecoil: boolean,
  walkOrder: readonly number[],
  sprintCount: number,
  attackActive = false,
  hitActive = false,
  hasAttackFrame = false,
  hasHitFrame = false
): { bank: 'idle' | 'walk' | 'sprint' | 'attack' | 'hit'; frameIdx: number } {
  // Priority 1: Dedicated Hit/Damage reaction frame (150–200ms accompanied by hit-flash)
  if (hitActive && hasHitFrame) {
    return { bank: 'hit', frameIdx: 0 };
  }

  // Priority 2: Dedicated Combat Attack frame (150–250ms while firing/casting weapon VFX)
  if (attackActive && hasAttackFrame) {
    return { bank: 'attack', frameIdx: 0 };
  }

  const walkLen = Math.max(1, walkOrder.length);
  if (hoverboardOn) {
    if (sprintCount > 0) {
      return { bank: 'sprint', frameIdx: Math.min(1, sprintCount - 1) };
    }
    return { bank: 'walk', frameIdx: walkOrder[Math.min(1, walkLen - 1)] ?? 0 };
  }

  if (walkBlend > 0.14) {
    const twoPi = Math.PI * 2;
    const norm = ((walkPhase % twoPi) + twoPi) % twoPi;
    if (isSprinting && sprintCount > 0) {
      const idx = Math.floor((norm / twoPi) * sprintCount) % sprintCount;
      return { bank: 'sprint', frameIdx: idx };
    }
    const stepIdx = Math.floor((norm / twoPi) * walkLen) % walkLen;
    return { bank: 'walk', frameIdx: walkOrder[stepIdx] ?? 0 };
  }

  if (hasRecoil && walkLen > 1 && !hasAttackFrame) {
    return { bank: 'walk', frameIdx: walkOrder[Math.min(1, walkLen - 1)] ?? 0 };
  }

  return { bank: 'idle', frameIdx: 0 };
}

/**
 * Built-in 2D Streets of Rage 4 comic sprite & tile manifest:
 * - Heroes, Buildings, Fountain & House Stage 0: edge-connected outer white BG removal + tight-crop + pre-baked hit-flash (cached ONCE at startup).
 * - Repeating Ground Textures (asphalt, pavers, grass): kept opaque (removeWhiteBg: false, isTileTexture: true) and pre-scaled into 256x256 seamless CanvasPattern tiles.
 */
export const DEFAULT_SPRITE_MANIFEST: Record<
  string,
  {
    url: string;
    removeWhiteBg?: boolean;
    isTileTexture?: boolean;
    maxOutputDim?: number;
    defaultFacing?: 'right' | 'left';
  }
> = {
  // === ГЕРОИ ===
  // Бабъл Куб (bubble_cube.png)
  hero_bubble_cube: {
    url: '/assets/aistudio/Gemini_Generated_Image_2wl8as2wl8as2wl8__1__0716792d.jpg',
    removeWhiteBg: true,
    maxOutputDim: 256,
    defaultFacing: 'left',
  },
  // Кайо Сай (kayo_sai.png)
  hero_kaio_sai: {
    url: '/assets/aistudio/Gemini_Generated_Image_dfhn1dfhn1dfhn1d_1680741b.jpg',
    removeWhiteBg: true,
    maxOutputDim: 256,
    defaultFacing: 'right',
  },

  // === НАСТИЛКИ (ПОВТАРЯЩИ СЕ ТЕКСТУРИ ЗА ЗЕМЯТА — БЕЗ ПРЕМАХВАНЕ НА ФОНА) ===
  // Асфалт за пътища и булеварди (asphalt.png)
  tex_asphalt: {
    url: '/assets/aistudio/________________0d56a014.jpg',
    removeWhiteBg: false,
    isTileTexture: true,
    maxOutputDim: 256,
  },
  // Плочки за Централния площад и тротоари (pavers.png)
  tex_pavers: {
    url: '/assets/aistudio/___________________________________cbe891ae.jpg',
    removeWhiteBg: false,
    isTileTexture: true,
    maxOutputDim: 256,
  },
  // Трева за паркове и Жилищния квартал (grass.png)
  tex_grass: {
    url: '/assets/aistudio/_____________________40473944.jpg',
    removeWhiteBg: false,
    isTileTexture: true,
    maxOutputDim: 256,
  },

  // === СГРАДИ И ЦЕНТЪР ===
  // Централен фонтан с графит SHAMABOND (fountain.png)
  bld_fountain: {
    url: '/assets/aistudio/Gemini_Generated_Image_2wl8as2wl8as2wl8_6696ae07.jpg',
    removeWhiteBg: true,
    maxOutputDim: 512,
  },
  // Пожарна станция (fire_station.png)
  bld_fire: {
    url: '/assets/aistudio/________________f498ae4d.jpg',
    removeWhiteBg: true,
    maxOutputDim: 512,
  },
  // Полицейско управление (police_station.png)
  bld_police: {
    url: '/assets/aistudio/______________________fbe8dd4d.jpg',
    removeWhiteBg: true,
    maxOutputDim: 512,
  },
  // Централна банка (bank.png)
  bld_bank: {
    url: '/assets/aistudio/________________3fcdb5dd.jpg',
    removeWhiteBg: true,
    maxOutputDim: 512,
  },
  // Неонова кула (neon_tower.png)
  bld_neon_tower: {
    url: '/assets/aistudio/_____________f51a5d27.jpg',
    removeWhiteBg: true,
    maxOutputDim: 640,
  },
  // Уличен пазар (market.png)
  bld_market: {
    url: '/assets/aistudio/_____________72a3910d.jpg',
    removeWhiteBg: true,
    maxOutputDim: 512,
  },
  // Портал за бойни режими (portal.png)
  bld_portal: {
    url: '/assets/aistudio/_______________________e2d671e6.jpg',
    removeWhiteBg: true,
    maxOutputDim: 512,
  },
  // Щаб за Големи Операции — ОПЕРАЦИИ (building_ops.png)
  bld_ops: {
    url: '/assets/aistudio/building_ops.png_08d68ee1.jpg',
    removeWhiteBg: true,
    maxOutputDim: 512,
  },
  // Табло за Спешни поръчки — ПОРЪЧКИ (building_orders.png)
  bld_orders: {
    url: '/assets/aistudio/building_orders.png_07a87392.jpg',
    removeWhiteBg: true,
    maxOutputDim: 512,
  },
  // Метро Център & метро станции (building_metro.png)
  bld_metro_center: {
    url: '/assets/aistudio/building_metro.png_16a0c785.jpg',
    removeWhiteBg: true,
    maxOutputDim: 512,
  },
  bld_metro_hills: {
    url: '/assets/aistudio/building_metro.png_16a0c785.jpg',
    removeWhiteBg: true,
    maxOutputDim: 512,
  },
  bld_metro_airport: {
    url: '/assets/aistudio/building_metro.png_16a0c785.jpg',
    removeWhiteBg: true,
    maxOutputDim: 512,
  },
  // Куриерски център — КУРИЕР (building_courier.png)
  bld_courier: {
    url: '/assets/aistudio/building_courier.png_e71ccec1.jpg',
    removeWhiteBg: true,
    maxOutputDim: 512,
  },
  // Начална къща етап 0 / съборетина (house_stage0.png)
  house_stage_0: {
    url: '/assets/aistudio/___________d9a76f40.jpg',
    removeWhiteBg: true,
    maxOutputDim: 512,
  },
};

function createWhiteFlashCanvas(source: HTMLCanvasElement): HTMLCanvasElement {
  const flash = document.createElement('canvas');
  flash.width = source.width;
  flash.height = source.height;
  const fCtx = flash.getContext('2d');
  if (fCtx) {
    fCtx.drawImage(source, 0, 0);
    fCtx.globalCompositeOperation = 'source-atop';
    fCtx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    fCtx.fillRect(0, 0, flash.width, flash.height);
    fCtx.globalCompositeOperation = 'source-over';
  }
  return flash;
}

/**
 * Automatically slices a cropped hero sprite canvas into 3 articulated puppet layers
 * (leftLeg, rightLeg, upperBody) + pre-baked white hit-flash versions for zero-overhead 60fps animation.
 */
function buildHeroPuppetRig(
  spriteCanvas: HTMLCanvasElement,
  defaultFacing: 'right' | 'left'
): HeroPuppetRig | null {
  const w = spriteCanvas.width;
  const h = spriteCanvas.height;
  const sCtx = spriteCanvas.getContext('2d', { willReadFrequently: true });
  if (!sCtx || w < 16 || h < 16) return null;

  const srcData = sCtx.getImageData(0, 0, w, h).data;
  const layout = analyzeHeroPuppetLayout(srcData, w, h);

  const upperCanvas = document.createElement('canvas');
  upperCanvas.width = w;
  upperCanvas.height = h;
  const leftCanvas = document.createElement('canvas');
  leftCanvas.width = w;
  leftCanvas.height = h;
  const rightCanvas = document.createElement('canvas');
  rightCanvas.width = w;
  rightCanvas.height = h;

  const uCtx = upperCanvas.getContext('2d');
  const lCtx = leftCanvas.getContext('2d');
  const rCtx = rightCanvas.getContext('2d');
  if (!uCtx || !lCtx || !rCtx) return null;

  const upperImg = uCtx.createImageData(w, h);
  const leftImg = lCtx.createImageData(w, h);
  const rightImg = rCtx.createImageData(w, h);

  const seamOverlap = Math.max(3, Math.round(h * 0.03));

  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const idx = row + x;
      const o = idx * 4;
      const a = srcData[o + 3];
      if (a === 0) continue;

      const part = layout.partMask[idx];
      if (part === 1) {
        // Left Leg pixel
        leftImg.data[o] = srcData[o];
        leftImg.data[o + 1] = srcData[o + 1];
        leftImg.data[o + 2] = srcData[o + 2];
        leftImg.data[o + 3] = a;

        // Soft waist overlap onto upperBody so rotating hips never expose a gap
        if (y < layout.hipY + seamOverlap) {
          const blend = 1 - (y - layout.hipY) / Math.max(1, seamOverlap);
          upperImg.data[o] = srcData[o];
          upperImg.data[o + 1] = srcData[o + 1];
          upperImg.data[o + 2] = srcData[o + 2];
          upperImg.data[o + 3] = Math.round(a * Math.max(0, Math.min(1, blend)));
        }
      } else if (part === 2) {
        // Right Leg pixel
        rightImg.data[o] = srcData[o];
        rightImg.data[o + 1] = srcData[o + 1];
        rightImg.data[o + 2] = srcData[o + 2];
        rightImg.data[o + 3] = a;

        if (y < layout.hipY + seamOverlap) {
          const blend = 1 - (y - layout.hipY) / Math.max(1, seamOverlap);
          upperImg.data[o] = srcData[o];
          upperImg.data[o + 1] = srcData[o + 1];
          upperImg.data[o + 2] = srcData[o + 2];
          upperImg.data[o + 3] = Math.round(a * Math.max(0, Math.min(1, blend)));
        }
      } else {
        // Upper body (head, torso, arms, weapon, hanging fists)
        upperImg.data[o] = srcData[o];
        upperImg.data[o + 1] = srcData[o + 1];
        upperImg.data[o + 2] = srcData[o + 2];
        upperImg.data[o + 3] = a;
      }
    }
  }

  uCtx.putImageData(upperImg, 0, 0);
  lCtx.putImageData(leftImg, 0, 0);
  rCtx.putImageData(rightImg, 0, 0);

  return {
    width: w,
    height: h,
    hipY: layout.hipY,
    leftHipX: layout.leftHipX,
    rightHipX: layout.rightHipX,
    defaultFacing,
    hasSplitLegs: layout.hasSplitLegs,
    upperBody: upperCanvas,
    leftLeg: leftCanvas,
    rightLeg: rightCanvas,
    flashUpperBody: createWhiteFlashCanvas(upperCanvas),
    flashLeftLeg: createWhiteFlashCanvas(leftCanvas),
    flashRightLeg: createWhiteFlashCanvas(rightCanvas),
  };
}

/**
 * Pure, deterministic separable 2-pass toroidal crossfade synthesizer (unit-tested).
 * Given a `(tileW + pad) × (tileH + pad)` RGBA source buffer, blends the outer `pad` strip
 * smoothly across the opposite edge using cubic smoothstep so `x = 0` flows continuously from
 * `x = tileW - 1` and `y = 0` flows continuously from `y = tileH - 1` with zero hard grid seams
 * while keeping the central ~78% of the comic art 100% untouched.
 */
export function makeSeamlessTileData(
  src: Uint8ClampedArray,
  tileW: number,
  tileH: number,
  pad: number
): Uint8ClampedArray {
  const srcW = tileW + pad;
  const srcH = tileH + pad;
  const hPass = new Uint8ClampedArray(tileW * srcH * 4);
  const out = new Uint8ClampedArray(tileW * tileH * 4);

  // Pass 1: Horizontal toroidal wrap (srcW -> tileW)
  for (let y = 0; y < srcH; y++) {
    const srcRow = y * srcW * 4;
    const dstRow = y * tileW * 4;
    for (let x = 0; x < tileW; x++) {
      const dstO = dstRow + x * 4;
      if (x < pad && pad > 0) {
        const t = x / pad;
        const s = t * t * (3 - 2 * t);
        const inv = 1 - s;
        const oA = srcRow + x * 4;
        const oB = srcRow + (x + tileW) * 4;
        hPass[dstO] = Math.round(src[oB] * inv + src[oA] * s);
        hPass[dstO + 1] = Math.round(src[oB + 1] * inv + src[oA + 1] * s);
        hPass[dstO + 2] = Math.round(src[oB + 2] * inv + src[oA + 2] * s);
        hPass[dstO + 3] = Math.round(src[oB + 3] * inv + src[oA + 3] * s);
      } else {
        const oA = srcRow + x * 4;
        hPass[dstO] = src[oA];
        hPass[dstO + 1] = src[oA + 1];
        hPass[dstO + 2] = src[oA + 2];
        hPass[dstO + 3] = src[oA + 3];
      }
    }
  }

  // Pass 2: Vertical toroidal wrap (srcH -> tileH)
  for (let y = 0; y < tileH; y++) {
    const dstRow = y * tileW * 4;
    if (y < pad && pad > 0) {
      const t = y / pad;
      const s = t * t * (3 - 2 * t);
      const inv = 1 - s;
      const rowA = y * tileW * 4;
      const rowB = (y + tileH) * tileW * 4;
      for (let x = 0; x < tileW; x++) {
        const off = x * 4;
        const oA = rowA + off;
        const oB = rowB + off;
        const oD = dstRow + off;
        out[oD] = Math.round(hPass[oB] * inv + hPass[oA] * s);
        out[oD + 1] = Math.round(hPass[oB + 1] * inv + hPass[oA + 1] * s);
        out[oD + 2] = Math.round(hPass[oB + 2] * inv + hPass[oA + 2] * s);
        out[oD + 3] = Math.round(hPass[oB + 3] * inv + hPass[oA + 3] * s);
      }
    } else {
      const rowA = y * tileW * 4;
      out.set(hPass.subarray(rowA, rowA + tileW * 4), dstRow);
    }
  }

  return out;
}

const TILE_SEAMLESS_SPECS: Record<
  string,
  { cropL: number; cropT: number; cropR: number; cropB: number; padRatio: number }
> = {
  // Crop out the raised top sidewalk curb in pavers.png and toroidally wrap edges seamlessly
  tex_pavers: { cropL: 0.08, cropT: 0.2, cropR: 0.92, cropB: 0.94, padRatio: 0.2 },
  // Crop out the tiny top curb corner in asphalt.png and toroidally wrap edges seamlessly
  tex_asphalt: { cropL: 0.04, cropT: 0.14, cropR: 0.96, cropB: 0.96, padRatio: 0.18 },
};

/**
 * Process a loaded HTMLImageElement into an optimized transparent offscreen canvas,
 * pre-baked white Hit-Flash canvas, and (for hero sprites) an articulated 2D Puppet Rig.
 */
function processLoadedSprite(
  key: string,
  img: HTMLImageElement,
  removeWhiteBg: boolean,
  isTileTexture: boolean,
  maxOutputDim: number,
  defaultFacing: 'right' | 'left'
): {
  image: SpriteSource;
  flashImage: SpriteSource;
  puppetRig: HeroPuppetRig | null;
  dataUrl: string | null;
} {
  void defaultFacing;
  if (typeof document === 'undefined') {
    return { image: img, flashImage: img, puppetRig: null, dataUrl: img.src };
  }

  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;
  if (natW <= 0 || natH <= 0) {
    return { image: img, flashImage: img, puppetRig: null, dataUrl: img.src };
  }

  // Fast path for repeating ground textures (asphalt, pavers, grass):
  // Never strip white background, pre-scale ONCE into a seamless square offscreen tile for 60fps CanvasPattern!
  if (isTileTexture) {
    const tileDim = Math.max(64, Math.min(maxOutputDim, Math.max(natW, natH)));
    const tileCanvas = document.createElement('canvas');
    tileCanvas.width = tileDim;
    tileCanvas.height = tileDim;
    const tCtx = tileCanvas.getContext('2d');
    if (!tCtx) {
      return { image: img, flashImage: img, puppetRig: null, dataUrl: null };
    }
    tCtx.imageSmoothingEnabled = true;
    tCtx.imageSmoothingQuality = 'high';

    const spec = TILE_SEAMLESS_SPECS[key];
    if (spec) {
      const pad = Math.max(12, Math.round(tileDim * spec.padRatio));
      const workDim = tileDim + pad;
      const srcCanvas = document.createElement('canvas');
      srcCanvas.width = workDim;
      srcCanvas.height = workDim;
      const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
      if (srcCtx) {
        srcCtx.imageSmoothingEnabled = true;
        srcCtx.imageSmoothingQuality = 'high';
        const sx = Math.round(natW * spec.cropL);
        const sy = Math.round(natH * spec.cropT);
        const sw = Math.max(1, Math.round(natW * (spec.cropR - spec.cropL)));
        const sh = Math.max(1, Math.round(natH * (spec.cropB - spec.cropT)));
        srcCtx.drawImage(img, sx, sy, sw, sh, 0, 0, workDim, workDim);
        try {
          const srcImg = srcCtx.getImageData(0, 0, workDim, workDim);
          const seamlessRgba = makeSeamlessTileData(srcImg.data, tileDim, tileDim, pad);
          const outImg = tCtx.createImageData(tileDim, tileDim);
          outImg.data.set(seamlessRgba);
          tCtx.putImageData(outImg, 0, 0);
        } catch {
          tCtx.drawImage(img, sx, sy, sw, sh, 0, 0, tileDim, tileDim);
        }
      } else {
        tCtx.drawImage(img, 0, 0, tileDim, tileDim);
      }
    } else {
      tCtx.drawImage(img, 0, 0, tileDim, tileDim);
    }

    return {
      image: tileCanvas,
      flashImage: tileCanvas,
      puppetRig: null,
      dataUrl: null,
    };
  }

  // Cap working buffer to <= 1024px so edge-connected flood-fill completes in <12ms even on mobile
  const maxWorkDim = 1024;
  const workScale = Math.min(1, maxWorkDim / Math.max(natW, natH));
  const workW = Math.max(1, Math.round(natW * workScale));
  const workH = Math.max(1, Math.round(natH * workScale));

  const workCanvas = document.createElement('canvas');
  workCanvas.width = workW;
  workCanvas.height = workH;
  const wCtx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!wCtx) {
    return { image: img, flashImage: img, puppetRig: null, dataUrl: img.src };
  }

  wCtx.imageSmoothingEnabled = true;
  wCtx.imageSmoothingQuality = 'high';
  wCtx.drawImage(img, 0, 0, workW, workH);

  let cropX = 0;
  let cropY = 0;
  let cropW = workW;
  let cropH = workH;

  if (removeWhiteBg) {
    try {
      const imgData = wCtx.getImageData(0, 0, workW, workH);
      const { bounds } = removeOuterWhiteBackground(imgData.data, workW, workH);
      wCtx.putImageData(imgData, 0, 0);

      if (bounds) {
        const pad = 2;
        cropX = Math.max(0, bounds.minX - pad);
        cropY = Math.max(0, bounds.minY - pad);
        const maxX = Math.min(workW - 1, bounds.maxX + pad);
        const maxY = Math.min(workH - 1, bounds.maxY + pad);
        cropW = Math.max(1, maxX - cropX + 1);
        cropH = Math.max(1, maxY - cropY + 1);
      }
    } catch {
      // Cross-origin fallback: keep uncropped canvas
    }
  }

  // Scale tightly cropped sprite down to optimal runtime texture size for 60fps drawImage
  const outScale = Math.min(1, maxOutputDim / Math.max(cropW, cropH));
  const outW = Math.max(1, Math.round(cropW * outScale));
  const outH = Math.max(1, Math.round(cropH * outScale));

  const spriteCanvas = document.createElement('canvas');
  spriteCanvas.width = outW;
  spriteCanvas.height = outH;
  const sCtx = spriteCanvas.getContext('2d');
  if (!sCtx) {
    return { image: workCanvas, flashImage: workCanvas, puppetRig: null, dataUrl: null };
  }
  sCtx.imageSmoothingEnabled = true;
  sCtx.imageSmoothingQuality = 'high';
  sCtx.drawImage(workCanvas, cropX, cropY, cropW, cropH, 0, 0, outW, outH);

  // Only pre-bake white hit-flash canvas for entities that take combat damage (heroes/enemies/props)
  const needsHitFlash = key.startsWith('hero_') || key.startsWith('enemy_') || key.startsWith('prop_');
  const flashCanvas = needsHitFlash ? createWhiteFlashCanvas(spriteCanvas) : spriteCanvas;

  // Keep loaded comic sprites 100% intact (no detached leg slicing) for crisp 60fps comic gait animation
  const puppetRig = null;

  let dataUrl: string | null = null;
  if (key.startsWith('hero_') || key === 'logo_shamabond') {
    try {
      dataUrl = spriteCanvas.toDataURL('image/png');
    } catch {
      dataUrl = img.src;
    }
  }

  return {
    image: spriteCanvas,
    flashImage: flashCanvas,
    puppetRig,
    dataUrl,
  };
}

/**
 * Slice a single transparent, tight-cropped, hit-flash-ready frame from a loaded sprite sheet.
 * Runs ONCE at startup per frame for 0 per-frame GC / CPU overhead.
 */
function extractSheetFrame(
  sheet: HTMLImageElement,
  rect: HeroFrameRect,
  maxOutputDim = 256,
  stripGroundShadow = false,
  preserveDisconnectedVfx = false
): HeroAnimFrame | null {
  if (typeof document === 'undefined') return null;
  const natW = sheet.naturalWidth || sheet.width;
  const natH = sheet.naturalHeight || sheet.height;
  if (natW <= 0 || natH <= 0) return null;

  const sx = Math.max(0, Math.min(natW - 1, rect.x));
  const sy = Math.max(0, Math.min(natH - 1, rect.y));
  const sw = Math.max(1, Math.min(natW - sx, rect.w));
  const sh = Math.max(1, Math.min(natH - sy, rect.h));

  const workCanvas = document.createElement('canvas');
  workCanvas.width = sw;
  workCanvas.height = sh;
  const wCtx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!wCtx) return null;

  wCtx.imageSmoothingEnabled = true;
  wCtx.imageSmoothingQuality = 'high';
  wCtx.drawImage(sheet, sx, sy, sw, sh, 0, 0, sw, sh);

  let cropX = 0;
  let cropY = 0;
  let cropW = sw;
  let cropH = sh;

  try {
    const imgData = wCtx.getImageData(0, 0, sw, sh);
    const { bounds } = removeOuterWhiteBackground(imgData.data, sw, sh);
    if (stripGroundShadow) {
      removeBakedGroundShadow(imgData.data, sw, sh);
    }
    clearTrappedBetweenLegsWhite(imgData.data, sw, sh);
    const cleanBounds = preserveDisconnectedVfx
      ? stripTinyFloatingSpecs(imgData.data, sw, sh, 0.0004) ?? bounds
      : stripTinyFloatingSpecs(imgData.data, sw, sh, 0.015);
    wCtx.putImageData(imgData, 0, 0);
    if (cleanBounds) {
      const pad = 2;
      cropX = Math.max(0, cleanBounds.minX - pad);
      cropY = Math.max(0, cleanBounds.minY - pad);
      const maxX = Math.min(sw - 1, cleanBounds.maxX + pad);
      const maxY = Math.min(sh - 1, cleanBounds.maxY + pad);
      cropW = Math.max(1, maxX - cropX + 1);
      cropH = Math.max(1, maxY - cropY + 1);
    }
  } catch {
    // Keep full rect if cross-origin
  }

  const outScale = Math.min(1, maxOutputDim / Math.max(cropW, cropH));
  const outW = Math.max(1, Math.round(cropW * outScale));
  const outH = Math.max(1, Math.round(cropH * outScale));

  const frameCanvas = document.createElement('canvas');
  frameCanvas.width = outW;
  frameCanvas.height = outH;
  const fCtx = frameCanvas.getContext('2d');
  if (!fCtx) return null;
  fCtx.imageSmoothingEnabled = true;
  fCtx.imageSmoothingQuality = 'high';
  fCtx.drawImage(workCanvas, cropX, cropY, cropW, cropH, 0, 0, outW, outH);

  return {
    image: frameCanvas,
    flashImage: createWhiteFlashCanvas(frameCanvas),
    width: outW,
    height: outH,
  };
}

class AssetsManager {
  private slots: Map<string, SpriteSlot> = new Map();
  private heroAnimations: Map<string, HeroSpriteAnimation> = new Map();
  private patternCache: WeakMap<CanvasRenderingContext2D, Map<string, CanvasPattern>> = new WeakMap();
  private preloadDone = false;

  constructor() {
    // 1. All 22 active streetwear heroes
    for (const hero of CONFIG.HEROES) {
      this.registerEmptySlot(`hero_${hero.id}`, true, false, 256, 'right');
    }
    // 2. All 20 house stages (0..20)
    for (let stage = 0; stage <= 20; stage++) {
      this.registerEmptySlot(`house_stage_${stage}`, true, false, 512, 'right');
    }
    // 3. Repeating ground tile textures (asphalt, pavers, grass — opaque, never white-stripped)
    for (const texKey of ['tex_asphalt', 'tex_pavers', 'tex_grass']) {
      this.registerEmptySlot(texKey, false, true, 256, 'right');
    }
    // 4. City buildings, props, enemies & logo
    const extraKeys: Array<[string, number]> = [
      ['logo_shamabond', 512],
      ['bld_fire', 512],
      ['bld_police', 512],
      ['bld_bank', 512],
      ['bld_neon_tower', 640],
      ['bld_courier', 512],
      ['bld_market', 512],
      ['bld_ops', 512],
      ['bld_orders', 512],
      ['bld_portal', 512],
      ['bld_house', 512],
      ['bld_night_merchant', 512],
      ['bld_fountain', 512],
      ['bld_metro_center', 512],
      ['bld_metro_hills', 512],
      ['bld_metro_airport', 512],
      ['bld_port', 512],
      ['bld_mall', 512],
      ['prop_crate', 160],
      ['crate_intact', 192],
      ['crate_damaged', 192],
      ['crate_reinforced', 192],
      ['prop_car', 256],
      ['prop_bush', 192],
      ['prop_trampoline', 192],
      ['prop_spark', 128],
      ['enemy_bandit', 256],
      ['enemy_drone', 256],
      ['enemy_boss', 320],
      ['enemy_robot', 256],
    ];
    for (const [key, maxDim] of extraKeys) {
      this.registerEmptySlot(key, true, false, maxDim, 'right');
    }

    // 5. Attach all bundled 2D comic graphics from DEFAULT_SPRITE_MANIFEST
    for (const [key, cfg] of Object.entries(DEFAULT_SPRITE_MANIFEST)) {
      const existing = this.slots.get(key);
      this.slots.set(key, {
        key,
        url: cfg.url,
        image: null,
        flashImage: null,
        puppetRig: null,
        dataUrl: null,
        loaded: false,
        removeWhiteBg: cfg.removeWhiteBg ?? existing?.removeWhiteBg ?? true,
        isTileTexture: cfg.isTileTexture ?? existing?.isTileTexture ?? false,
        maxOutputDim: cfg.maxOutputDim ?? existing?.maxOutputDim ?? 256,
        defaultFacing: cfg.defaultFacing ?? existing?.defaultFacing ?? 'right',
      });
    }
  }

  private registerEmptySlot(
    key: string,
    removeWhiteBg = true,
    isTileTexture = false,
    maxOutputDim = 256,
    defaultFacing: 'right' | 'left' = 'right'
  ): void {
    if (!this.slots.has(key)) {
      this.slots.set(key, {
        key,
        url: null,
        image: null,
        flashImage: null,
        puppetRig: null,
        dataUrl: null,
        loaded: false,
        removeWhiteBg,
        isTileTexture,
        maxOutputDim,
        defaultFacing,
      });
    }
  }

  /** Resolve a semantic filename (e.g. "fire_station.png", "kayo_sai.png", "asphalt.png") to its ASSETS slot key */
  public resolveKeyByFilename(filename: string): string | null {
    const clean = filename.trim().toLowerCase().split('/').pop() ?? '';
    return ASSET_FILENAME_MAP[clean] ?? null;
  }

  /**
   * Load & process a PNG/JPG sprite or tile texture ONCE and cache in memory for 60fps rendering.
   * - Heroes, buildings, fountain & house: edge-connected outer white BG removal + tight-crop + hit-flash.
   * - Ground tiles (asphalt, pavers, grass): preserved opaque and scaled into seamless 256x256 tile canvases.
   */
  public loadSprite(
    key: string,
    url: string,
    opts?: {
      removeWhiteBg?: boolean;
      isTileTexture?: boolean;
      maxOutputDim?: number;
      defaultFacing?: 'right' | 'left';
    }
  ): Promise<boolean> {
    const existing = this.slots.get(key);
    const isTileTexture = opts?.isTileTexture ?? existing?.isTileTexture ?? key.startsWith('tex_');
    const removeWhiteBg = isTileTexture
      ? false
      : opts?.removeWhiteBg ?? existing?.removeWhiteBg ?? true;
    const maxOutputDim =
      opts?.maxOutputDim ??
      existing?.maxOutputDim ??
      (key.startsWith('bld_') || key.startsWith('house_') ? 512 : 256);
    const defaultFacing = opts?.defaultFacing ?? existing?.defaultFacing ?? 'right';

    return new Promise((resolve) => {
      if (typeof Image === 'undefined') {
        resolve(false);
        return;
      }
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const processed = processLoadedSprite(
          key,
          img,
          removeWhiteBg,
          isTileTexture,
          maxOutputDim,
          defaultFacing
        );
        this.slots.set(key, {
          key,
          url,
          image: processed.image,
          flashImage: processed.flashImage,
          puppetRig: processed.puppetRig,
          dataUrl: processed.dataUrl,
          loaded: true,
          removeWhiteBg,
          isTileTexture,
          maxOutputDim,
          defaultFacing,
        });
        // Reset cached patterns for this context so updated tiles pick up fresh canvas
        this.patternCache = new WeakMap();
        resolve(true);
      };
      img.onerror = () => {
        this.slots.set(key, {
          key,
          url,
          image: null,
          flashImage: null,
          puppetRig: null,
          dataUrl: null,
          loaded: false,
          removeWhiteBg,
          isTileTexture,
          maxOutputDim,
          defaultFacing,
        });
        resolve(false);
      };
      img.src = url;
    });
  }

  public registerManifest(manifest: Record<string, string>): void {
    for (const [rawKey, url] of Object.entries(manifest)) {
      if (!url) continue;
      const key = this.resolveKeyByFilename(rawKey) ?? rawKey;
      const existing = this.slots.get(key);
      const isTileTexture = existing?.isTileTexture ?? key.startsWith('tex_');
      this.slots.set(key, {
        key,
        url,
        image: null,
        flashImage: null,
        puppetRig: null,
        dataUrl: null,
        loaded: false,
        removeWhiteBg: isTileTexture ? false : existing?.removeWhiteBg ?? true,
        isTileTexture,
        maxOutputDim:
          existing?.maxOutputDim ?? (key.startsWith('bld_') || key.startsWith('house_') ? 512 : 256),
        defaultFacing: existing?.defaultFacing ?? 'right',
      });
    }
  }

  /**
   * Loads & slices the bundled 8-hero 4-frame comic walk sprite sheet ONCE at startup:
   * removes outer white BG per frame, strips stray specks, pre-bakes white Hit-Flash frames,
   * normalizes uniform reference heights, and updates hero roster portraits (`dataUrl`).
   */
  public loadHeroWalkSheet(url = HERO_WALK_SHEET_URL): Promise<number> {
    return new Promise((resolve) => {
      if (typeof Image === 'undefined' || typeof document === 'undefined') {
        resolve(0);
        return;
      }
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        let readyHeroes = 0;
        for (const def of HERO_WALK_SHEET_MANIFEST) {
          const walkFrames: HeroAnimFrame[] = [];
          for (const r of def.walkRects) {
            const f = extractSheetFrame(img, r, 256);
            if (f) walkFrames.push(f);
          }
          if (walkFrames.length === 0) continue;

          const sprintFrames: HeroAnimFrame[] = [];
          if (def.sprintRects) {
            for (const r of def.sprintRects) {
              const f = extractSheetFrame(img, r, 256);
              if (f) sprintFrames.push(f);
            }
          }

          const refHeight = walkFrames.reduce((m, f) => Math.max(m, f.height), 1);
          const sprintRefHeight =
            sprintFrames.length > 0
              ? sprintFrames.reduce((m, f) => Math.max(m, f.height), 1)
              : refHeight;

          const idleFrame = walkFrames[0];
          const anim: HeroSpriteAnimation = {
            heroId: def.heroId,
            defaultFacing: def.defaultFacing,
            refHeight,
            sprintRefHeight,
            walkFrames,
            sprintFrames,
            idleFrame,
            walkOrder: def.walkOrder,
          };

          this.heroAnimations.set(def.slotKey, anim);

          let dataUrl: string | null = null;
          try {
            dataUrl = idleFrame.image.toDataURL('image/png');
          } catch {
            dataUrl = null;
          }

          // Register F1 as the hero's primary crisp sprite & roster portrait
          this.slots.set(def.slotKey, {
            key: def.slotKey,
            url,
            image: idleFrame.image,
            flashImage: idleFrame.flashImage,
            puppetRig: null,
            dataUrl,
            loaded: true,
            removeWhiteBg: true,
            isTileTexture: false,
            maxOutputDim: 256,
            defaultFacing: def.defaultFacing,
          });
          readyHeroes++;
        }
        resolve(readyHeroes);
      };
      img.onerror = () => resolve(0);
      img.src = url;
    });
  }

  /**
   * Loads & slices a single hero pack sprite sheet (pack3, pack6, pack7) ONCE at startup:
   * cuts off left description column and bottom F1–F4 captions, removes outer white background +
   * baked ground shadow ovals (preserving interior white details), caches 4 walkFrames + hit-flash + portrait.
   */
  public loadHeroPackSheet(pack: HeroPackSheetDef): Promise<number> {
    return new Promise((resolve) => {
      if (typeof Image === 'undefined' || typeof document === 'undefined') {
        resolve(0);
        return;
      }
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const natW = img.naturalWidth || img.width;
        const natH = img.naturalHeight || img.height;
        const scaleX = pack.refWidth > 0 ? natW / pack.refWidth : 1;
        const scaleY = pack.refHeight > 0 ? natH / pack.refHeight : 1;
        let readyHeroes = 0;

        for (let rowIdx = 0; rowIdx < pack.heroes.length; rowIdx++) {
          const def = pack.heroes[rowIdx];
          const sourceRects =
            def.walkRects.length === 4
              ? def.walkRects.map((r) => ({
                  x: Math.round(r.x * scaleX),
                  y: Math.round(r.y * scaleY),
                  w: Math.max(1, Math.round(r.w * scaleX)),
                  h: Math.max(1, Math.round(r.h * scaleY)),
                }))
              : computePackSheetGridRects(
                  natW,
                  natH,
                  pack.rows,
                  rowIdx,
                  pack.leftTrimRatio,
                  pack.bottomTrimRatio
                );

          const walkFrames: HeroAnimFrame[] = [];
          for (const r of sourceRects) {
            const f = extractSheetFrame(img, r, 256, def.stripGroundShadow ?? true);
            if (f) walkFrames.push(f);
          }
          if (walkFrames.length === 0) continue;

          const refHeight = walkFrames.reduce((m, f) => Math.max(m, f.height), 1);
          const idleFrame = walkFrames[0];
          const anim: HeroSpriteAnimation = {
            heroId: def.heroId,
            defaultFacing: def.defaultFacing,
            refHeight,
            sprintRefHeight: refHeight,
            walkFrames,
            sprintFrames: [],
            idleFrame,
            walkOrder: def.walkOrder,
          };

          this.heroAnimations.set(def.slotKey, anim);

          let dataUrl: string | null = null;
          try {
            dataUrl = idleFrame.image.toDataURL('image/png');
          } catch {
            dataUrl = null;
          }

          this.slots.set(def.slotKey, {
            key: def.slotKey,
            url: pack.url,
            image: idleFrame.image,
            flashImage: idleFrame.flashImage,
            puppetRig: null,
            dataUrl,
            loaded: true,
            removeWhiteBg: true,
            isTileTexture: false,
            maxOutputDim: 256,
            defaultFacing: def.defaultFacing,
          });
          readyHeroes++;
        }
        resolve(readyHeroes);
      };
      img.onerror = () => resolve(0);
      img.src = pack.url;
    });
  }

  /**
   * Loads & slices the bundled 4x7 Full Combat & Walk sprite sheet (bunny_bucks, blue_dash, jax_and_mini, grog_ogre)
   * ONCE at startup: Idle (Col 1), Walk F1–F4 (Cols 2–5), Attack (Col 6), and Hit (Col 7),
   * with outer white BG removal, baked shadow cleanup, preserved weapon VFX, hit-flash & roster portrait.
   */
  public loadHeroCombatSheet(url = HERO_COMBAT_SHEET_URL): Promise<number> {
    return new Promise((resolve) => {
      if (typeof Image === 'undefined' || typeof document === 'undefined') {
        resolve(0);
        return;
      }
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const natW = img.naturalWidth || img.width;
        const natH = img.naturalHeight || img.height;
        const scaleX = natW / HERO_COMBAT_SHEET_REF_SIZE;
        const scaleY = natH / HERO_COMBAT_SHEET_REF_SIZE;
        const scaleRect = (r: HeroFrameRect): HeroFrameRect => ({
          x: Math.round(r.x * scaleX),
          y: Math.round(r.y * scaleY),
          w: Math.max(1, Math.round(r.w * scaleX)),
          h: Math.max(1, Math.round(r.h * scaleY)),
        });

        let readyHeroes = 0;
        for (const def of HERO_COMBAT_SHEET_MANIFEST) {
          const stripShadow = def.stripGroundShadow ?? true;
          const idleFrame = extractSheetFrame(img, scaleRect(def.idleRect), 256, stripShadow, false);
          const walkFrames: HeroAnimFrame[] = [];
          for (const r of def.walkRects) {
            const f = extractSheetFrame(img, scaleRect(r), 256, stripShadow, false);
            if (f) walkFrames.push(f);
          }
          if (!idleFrame || walkFrames.length === 0) continue;

          // Preserve disconnected weapon VFX (flying rocket/disc/grenade/mud blast) & hit shock lines!
          const attackFrame = extractSheetFrame(img, scaleRect(def.attackRect), 288, stripShadow, true);
          const hitFrame = extractSheetFrame(img, scaleRect(def.hitRect), 256, stripShadow, true);

          const refHeight = [idleFrame, ...walkFrames].reduce((m, f) => Math.max(m, f.height), 1);
          const anim: HeroSpriteAnimation = {
            heroId: def.heroId,
            defaultFacing: def.defaultFacing,
            refHeight,
            sprintRefHeight: refHeight,
            walkFrames,
            sprintFrames: [],
            idleFrame,
            attackFrame,
            hitFrame,
            walkOrder: def.walkOrder,
          };

          this.heroAnimations.set(def.slotKey, anim);

          let dataUrl: string | null = null;
          try {
            dataUrl = idleFrame.image.toDataURL('image/png');
          } catch {
            dataUrl = null;
          }

          this.slots.set(def.slotKey, {
            key: def.slotKey,
            url,
            image: idleFrame.image,
            flashImage: idleFrame.flashImage,
            puppetRig: null,
            dataUrl,
            loaded: true,
            removeWhiteBg: true,
            isTileTexture: false,
            maxOutputDim: 256,
            defaultFacing: def.defaultFacing,
          });
          readyHeroes++;
        }
        resolve(readyHeroes);
      };
      img.onerror = () => resolve(0);
      img.src = url;
    });
  }

  /**
   * Loads crates_sheet.png ONCE at startup, splits it into 3 equal horizontal slices
   * (`crate_intact`, `crate_damaged`, `crate_reinforced`), removes ONLY outer edge-connected
   * white background (preserving interior highlights & glowing neon sparks), tight-crops each
   * crate, and pre-bakes white hit-flash variants for 60fps rendering.
   */
  public loadCratesSheet(url: string = CRATES_SHEET_URL): Promise<number> {
    return new Promise((resolve) => {
      if (typeof Image === 'undefined' || typeof document === 'undefined') {
        resolve(0);
        return;
      }
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const natW = img.naturalWidth || img.width;
        const natH = img.naturalHeight || img.height;
        if (natW < 3 || natH < 1) {
          resolve(0);
          return;
        }
        const rects = computeCrateSheetRects(natW, natH);
        const keys: CrateSpriteKey[] = ['crate_intact', 'crate_damaged', 'crate_reinforced'];
        let ready = 0;

        for (const key of keys) {
          const r = rects[key];
          const workCanvas = document.createElement('canvas');
          workCanvas.width = r.w;
          workCanvas.height = r.h;
          const wCtx = workCanvas.getContext('2d', { willReadFrequently: true });
          if (!wCtx) continue;
          wCtx.imageSmoothingEnabled = true;
          wCtx.imageSmoothingQuality = 'high';
          wCtx.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);

          let cropX = 0;
          let cropY = 0;
          let cropW = r.w;
          let cropH = r.h;
          try {
            const imgData = wCtx.getImageData(0, 0, r.w, r.h);
            const { bounds } = removeOuterWhiteBackground(imgData.data, r.w, r.h);
            wCtx.putImageData(imgData, 0, 0);
            if (bounds) {
              const pad = 2;
              cropX = Math.max(0, bounds.minX - pad);
              cropY = Math.max(0, bounds.minY - pad);
              const maxX = Math.min(r.w - 1, bounds.maxX + pad);
              const maxY = Math.min(r.h - 1, bounds.maxY + pad);
              cropW = Math.max(1, maxX - cropX + 1);
              cropH = Math.max(1, maxY - cropY + 1);
            }
          } catch {
            // Keep uncropped slice on cross-origin fallback
          }

          const maxDim = 192;
          const scale = Math.min(1, maxDim / Math.max(cropW, cropH));
          const outW = Math.max(1, Math.round(cropW * scale));
          const outH = Math.max(1, Math.round(cropH * scale));
          const outCanvas = document.createElement('canvas');
          outCanvas.width = outW;
          outCanvas.height = outH;
          const oCtx = outCanvas.getContext('2d');
          if (!oCtx) continue;
          oCtx.imageSmoothingEnabled = true;
          oCtx.imageSmoothingQuality = 'high';
          oCtx.drawImage(workCanvas, cropX, cropY, cropW, cropH, 0, 0, outW, outH);

          this.slots.set(key, {
            key,
            url,
            image: outCanvas,
            flashImage: createWhiteFlashCanvas(outCanvas),
            puppetRig: null,
            dataUrl: null,
            loaded: true,
            removeWhiteBg: true,
            isTileTexture: false,
            maxOutputDim: maxDim,
            defaultFacing: 'right',
          });
          ready++;
        }

        resolve(ready);
      };
      img.onerror = () => resolve(0);
      img.src = url;
    });
  }

  /**
   * Preloads & processes all registered 2D comic graphics + ALL 22 hero sprite sheets ONCE at startup
   * (0 per-frame overhead) and reports smooth progress (0..100%).
   */
  public async preloadAll(onProgress?: (p: PreloadProgress) => void): Promise<void> {
    if (this.preloadDone) {
      onProgress?.({ loaded: 1, total: 1, percent: 100, done: true, stageLabelBg: 'Готово!' });
      return;
    }

    const sheetKeys = new Set<string>([
      ...HERO_WALK_SHEET_MANIFEST.map((d) => d.slotKey),
      ...HERO_PACK_SHEETS.flatMap((p) => p.heroes.map((h) => h.slotKey)),
      ...HERO_COMBAT_SHEET_MANIFEST.map((d) => d.slotKey),
    ]);
    const withUrls = Array.from(this.slots.values()).filter(
      (s) => Boolean(s.url) && !sheetKeys.has(s.key)
    );
    const total = withUrls.length + 3 + HERO_PACK_SHEETS.length;
    if (withUrls.length > 0 || HERO_PACK_SHEETS.length > 0) {
      let loaded = 0;
      onProgress?.({
        loaded: 0,
        total,
        percent: 10,
        done: false,
        stageLabelBg: 'Зареждане на 2D комиксови герои, графики и настилки...',
      });
      await Promise.all([
        ...withUrls.map(async (slot) => {
          if (slot.url) {
            await this.loadSprite(slot.key, slot.url, {
              removeWhiteBg: slot.removeWhiteBg,
              isTileTexture: slot.isTileTexture,
              maxOutputDim: slot.maxOutputDim,
              defaultFacing: slot.defaultFacing,
            });
          }
          loaded++;
          const pct = Math.min(92, Math.round(12 + (loaded / total) * 80));
          onProgress?.({
            loaded,
            total,
            percent: pct,
            done: false,
            stageLabelBg: `Заредени графики: ${loaded}/${total}`,
          });
        }),
        (async () => {
          await this.loadCratesSheet(CRATES_SHEET_URL);
          loaded++;
          const pct = Math.min(94, Math.round(12 + (loaded / total) * 82));
          onProgress?.({
            loaded,
            total,
            percent: pct,
            done: false,
            stageLabelBg: 'Комиксовите сандъци са готови!',
          });
        })(),
        (async () => {
          await this.loadHeroWalkSheet(HERO_WALK_SHEET_URL);
          loaded++;
          const pct = Math.min(96, Math.round(12 + (loaded / total) * 84));
          onProgress?.({
            loaded,
            total,
            percent: pct,
            done: false,
            stageLabelBg: 'Анимации на стартовите герои са готови!',
          });
        })(),
        (async () => {
          await this.loadHeroCombatSheet(HERO_COMBAT_SHEET_URL);
          loaded++;
          const pct = Math.min(97, Math.round(12 + (loaded / total) * 85));
          onProgress?.({
            loaded,
            total,
            percent: pct,
            done: false,
            stageLabelBg: 'Бойните анимации (Idle/Walk/Attack/Hit) са готови!',
          });
        })(),
        ...HERO_PACK_SHEETS.map(async (pack) => {
          await this.loadHeroPackSheet(pack);
          loaded++;
          const pct = Math.min(98, Math.round(12 + (loaded / total) * 86));
          onProgress?.({
            loaded,
            total,
            percent: pct,
            done: false,
            stageLabelBg: `Анимации на герои (${pack.packId}) са готови!`,
          });
        }),
      ]);
      onProgress?.({
        loaded: total,
        total,
        percent: 100,
        done: true,
        stageLabelBg: 'SHAMABOND е готов!',
      });
      this.preloadDone = true;
      return;
    }

    const stages: Array<[number, string]> = [
      [28, 'Инициализиране на 22 героя...'],
      [62, 'Подготовка на Мегаполиса и 20-етапната къща...'],
      [100, 'SHAMABOND е готов!'],
    ];
    for (const [pct, label] of stages) {
      onProgress?.({ loaded: pct, total: 100, percent: pct, done: pct >= 100, stageLabelBg: label });
      await new Promise((r) => setTimeout(r, 90));
    }
    this.preloadDone = true;
  }

  public getSprite(key: string): SpriteSource | null {
    const slot = this.slots.get(key);
    return slot && slot.loaded ? slot.image : null;
  }

  /**
   * Returns a cached world-locked repeating CanvasPattern for ground tile textures
   * (`tex_asphalt`, `tex_pavers`, `tex_grass`). Created ONCE per Canvas context for stable 60fps.
   */
  public getPattern(ctx: CanvasRenderingContext2D, key: string): CanvasPattern | null {
    const sprite = this.getSprite(key);
    if (!sprite) return null;
    let map = this.patternCache.get(ctx);
    if (!map) {
      map = new Map<string, CanvasPattern>();
      this.patternCache.set(ctx, map);
    }
    const cached = map.get(key);
    if (cached) return cached;
    const pat = ctx.createPattern(sprite, 'repeat');
    if (pat) {
      map.set(key, pat);
    }
    return pat;
  }

  public getFlashSprite(key: string): SpriteSource | null {
    const slot = this.slots.get(key);
    return slot && slot.loaded ? slot.flashImage ?? slot.image : null;
  }

  public getHeroAnimation(key: string): HeroSpriteAnimation | null {
    return this.heroAnimations.get(key) ?? null;
  }

  public getHeroRig(key: string): HeroPuppetRig | null {
    const slot = this.slots.get(key);
    return slot && slot.loaded ? slot.puppetRig : null;
  }

  public getSpriteDefaultFacing(key: string): 'right' | 'left' {
    const slot = this.slots.get(key);
    return slot?.defaultFacing ?? 'right';
  }

  public getSpriteDataUrl(key: string): string | null {
    const slot = this.slots.get(key);
    return slot && slot.loaded ? slot.dataUrl : null;
  }

  public hasSprite(key: string): boolean {
    const slot = this.slots.get(key);
    return Boolean(slot && slot.loaded && slot.image);
  }

  public getLoadedCount(): { loaded: number; totalHooks: number } {
    let loaded = 0;
    for (const s of this.slots.values()) {
      if (s.loaded && s.image) loaded++;
    }
    return { loaded, totalHooks: this.slots.size };
  }

  public listHooks(): string[] {
    return Array.from(this.slots.keys());
  }
}

export const ASSETS = new AssetsManager();
