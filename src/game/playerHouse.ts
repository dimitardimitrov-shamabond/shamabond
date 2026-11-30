// ============================================================================
// MODULE: PLAYER_HOUSE — Procedural 2.5D Streets-of-Rage-4 Canvas Renderer
// Renders all 20 cumulative upgrade stages (+ Stage 0 starter state) anchored
// strictly at (x, y) = bottom-center of the house foundation (ZERO SHIFT).
// ============================================================================

import type { HouseState } from './house';

export interface PlayerHouseRenderOptions {
  isNight?: boolean;
  highGfx?: boolean;
  styles?: Partial<HouseState['styles']>;
}

export interface PlayerHouseStageSpec {
  stage: number;
  anchorOffsetX: number;
  anchorOffsetY: number;
  baseWidth: number;
  exteriorRoofTopOffset: number;
  isRuinedStarter: boolean;
  hasClearedBase: boolean;
  hasBrickWalls: boolean;
  hasDoorAndWindows: boolean;
  hasRepairedRoof: boolean;
  hasPorchAndFloor: boolean;
  hasAtticDormer: boolean;
  hasKitchenInteriorGlow: boolean;
  hasDesignerFacade: boolean;
  hasSecondFloor: boolean;
  hasYard: boolean;
  hasBiometricSafe: boolean;
  hasCctv: boolean;
  hasShowcase: boolean;
  hasNeonGrid: boolean;
  hasMegaVault: boolean;
  hasPool: boolean;
  hasPenthouse: boolean;
  hasTeleportStop: boolean;
  hasNeonGraffiti: boolean;
  hasMegaMansion: boolean;
}

// Shared Streets of Rage 4 Comic Palette & Fixed Architectural Metrics
const INK = '#111118';
const SHADOW = '#1e1b38';
const NEON = '#39ff14';
const CYAN = '#22d3ee';

// Fixed footprint metrics anchored strictly at (x, y) — NEVER shifts across stages
export const PLAYER_HOUSE_METRICS = {
  // Main ground-floor front wall
  FRONT_LEFT: -92,
  FRONT_RIGHT: 72,
  FRONT_WIDTH: 164,
  BASE_Y_OFFSET: -18, // Front wall base sits slightly above (x,y) so front porch/steps meet y cleanly
  FLOOR1_HEIGHT: 68,
  FLOOR2_HEIGHT: 56,
  // 3/4 Top-Down 45-degree axonometric side depth
  SIDE_DX: 42,
  SIDE_DY: -26,
  // Roof ridge geometry
  ROOF_HEIGHT: 44,
  PENTHOUSE_HEIGHT: 42,
} as const;

export function getPlayerHouseStageSpec(rawStage: number): PlayerHouseStageSpec {
  const stage = Math.max(0, Math.min(20, Math.floor(rawStage)));
  const hasSecondFloor = stage >= 9;
  const hasPenthouse = stage >= 17;
  const hasMegaMansion = stage >= 20;

  let exteriorRoofTopOffset =
    Math.abs(PLAYER_HOUSE_METRICS.BASE_Y_OFFSET) +
    PLAYER_HOUSE_METRICS.FLOOR1_HEIGHT +
    PLAYER_HOUSE_METRICS.ROOF_HEIGHT; // Stage 0..8 identical roof peak height

  if (hasSecondFloor && !hasPenthouse) {
    exteriorRoofTopOffset =
      Math.abs(PLAYER_HOUSE_METRICS.BASE_Y_OFFSET) +
      PLAYER_HOUSE_METRICS.FLOOR1_HEIGHT +
      PLAYER_HOUSE_METRICS.FLOOR2_HEIGHT +
      PLAYER_HOUSE_METRICS.ROOF_HEIGHT;
  } else if (hasPenthouse) {
    exteriorRoofTopOffset =
      Math.abs(PLAYER_HOUSE_METRICS.BASE_Y_OFFSET) +
      PLAYER_HOUSE_METRICS.FLOOR1_HEIGHT +
      PLAYER_HOUSE_METRICS.FLOOR2_HEIGHT +
      PLAYER_HOUSE_METRICS.PENTHOUSE_HEIGHT +
      (hasMegaMansion ? 40 : 18);
  }

  return {
    stage,
    anchorOffsetX: 0,
    anchorOffsetY: 0,
    baseWidth: PLAYER_HOUSE_METRICS.FRONT_WIDTH,
    exteriorRoofTopOffset,
    isRuinedStarter: stage === 0,
    hasClearedBase: stage >= 1,
    hasBrickWalls: stage >= 2,
    hasDoorAndWindows: stage >= 3,
    hasRepairedRoof: stage >= 4,
    hasPorchAndFloor: stage >= 5,
    hasAtticDormer: stage >= 6,
    hasKitchenInteriorGlow: stage >= 7,
    hasDesignerFacade: stage >= 8,
    hasSecondFloor,
    hasYard: stage >= 10,
    hasBiometricSafe: stage >= 11,
    hasCctv: stage >= 12,
    hasShowcase: stage >= 13,
    hasNeonGrid: stage >= 14,
    hasMegaVault: stage >= 15,
    hasPool: stage >= 16,
    hasPenthouse,
    hasTeleportStop: stage >= 18,
    hasNeonGraffiti: stage >= 19,
    hasMegaMansion,
  };
}

export interface HouseCollisionRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Exact solid collision box & grounded plot field for a 2.5D house anchored at (anchorX, anchorY).
 * Covers the ENTIRE visible silhouette (including Stage 10+ left yard, Stage 11+/15+ safe/vault,
 * Stage 18+ right metro stop, and the full roof/penthouse peak) so heroes can NEVER walk behind a house.
 */
export function getHouseCollisionRect(
  anchorX: number,
  anchorY: number,
  rawStage: number
): HouseCollisionRect {
  const st = Math.max(0, Math.min(20, Math.floor(rawStage)));
  const spec = getPlayerHouseStageSpec(st);

  // Left bound: Stage 10+ adds fenced courtyard/pool (yardLeft = L - 88 = anchorX - 180)
  const leftExtent = st >= 10 ? 184 : 114;
  // Right bound: Base right wall + plinth = +132; Safe (+138); Mega-vault (+150); Metro stop (+190)
  const rightExtent = st >= 18 ? 190 : st >= 15 ? 150 : st >= 11 ? 138 : 132;
  // Vertical bound: full roof/penthouse peak up to base front steps at anchorY
  const topExtent = spec.exteriorRoofTopOffset + 4;
  const bottomExtent = 4;

  return {
    x: Math.round(anchorX - leftExtent),
    y: Math.round(anchorY - topExtent),
    w: Math.round(leftExtent + rightExtent),
    h: Math.round(topExtent + bottomExtent),
  };
}

// ----------------------------------------------------------------------------
// LOW-LEVEL COMIC GEOMETRY HELPERS
// ----------------------------------------------------------------------------
function fillStrokePoly(
  ctx: CanvasRenderingContext2D,
  pts: ReadonlyArray<readonly [number, number]>,
  fill: string,
  lineWidth = 2.6,
  stroke = INK
): void {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (lineWidth > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

function drawNeonLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  width: number,
  glowAlpha: number
): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  ctx.globalAlpha = glowAlpha * 0.42;
  ctx.lineWidth = width + 5;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.globalAlpha = Math.min(1, glowAlpha);
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

function drawFramedWindow(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  ww: number,
  wh: number,
  glowFill: string,
  frameColor: string,
  isNight: boolean,
  interiorMode: 'warm' | 'floor' | 'kitchen' | 'monitor' = 'warm'
): void {
  // Outer dark recess
  ctx.fillStyle = '#0f1320';
  ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);

  // Glass base fill
  ctx.fillStyle = glowFill;
  ctx.fillRect(wx, wy, ww, wh);

  // Stage 5 warm sunlit interior floor strip visible at bottom of window
  if (interiorMode === 'floor') {
    ctx.fillStyle = '#d97706';
    ctx.fillRect(wx + 1, wy + wh - 7, ww - 2, 6);
    ctx.strokeStyle = 'rgba(120, 53, 15, 0.7)';
    ctx.lineWidth = 1;
    for (let px = wx + 5; px < wx + ww - 2; px += 6) {
      ctx.beginPath();
      ctx.moveTo(px, wy + wh - 7);
      ctx.lineTo(px - 2, wy + wh - 1);
      ctx.stroke();
    }
  }

  // Stage 7 Kitchen interior glow + range hood & counter silhouette (NO exterior shape change)
  if (interiorMode === 'kitchen') {
    const grad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
    grad.addColorStop(0, isNight ? '#fb923c' : '#fed7aa');
    grad.addColorStop(0.6, isNight ? '#fde047' : '#fef08a');
    grad.addColorStop(1, '#c2410c');
    ctx.fillStyle = grad;
    ctx.fillRect(wx, wy, ww, wh);

    // Kitchen counter silhouette at bottom
    ctx.fillStyle = '#291c2e';
    ctx.fillRect(wx + 1, wy + wh - 8, ww - 2, 7);
    // Hanging range hood (аспиратор) silhouette at top center
    ctx.beginPath();
    ctx.moveTo(wx + ww * 0.36, wy + 1);
    ctx.lineTo(wx + ww * 0.64, wy + 1);
    ctx.lineTo(wx + ww * 0.78, wy + 9);
    ctx.lineTo(wx + ww * 0.22, wy + 9);
    ctx.closePath();
    ctx.fill();
    // Subtle warm steam curl above counter
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(wx + ww * 0.45, wy + wh - 9);
    ctx.quadraticCurveTo(wx + ww * 0.38, wy + wh - 13, wx + ww * 0.48, wy + wh - 16);
    ctx.moveTo(wx + ww * 0.6, wy + wh - 9);
    ctx.quadraticCurveTo(wx + ww * 0.67, wy + wh - 13, wx + ww * 0.58, wy + wh - 16);
    ctx.stroke();
  }

  // Stage 12 CCTV security computer monitor visible inside window
  if (interiorMode === 'monitor') {
    ctx.fillStyle = '#12182b';
    ctx.fillRect(wx + 2, wy + wh - 10, ww - 4, 9);
    // Glowing cyan CRT/LCD monitor
    ctx.fillStyle = '#06b6d4';
    ctx.fillRect(wx + ww * 0.28, wy + wh - 16, ww * 0.46, 10);
    ctx.fillStyle = '#a5f3fc';
    ctx.fillRect(wx + ww * 0.32, wy + wh - 14, ww * 0.2, 3);
    ctx.fillStyle = NEON;
    ctx.fillRect(wx + ww * 0.56, wy + wh - 14, 4, 3);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(wx + ww * 0.28, wy + wh - 16, ww * 0.46, 10);
  }

  // Hard comic glass specular slash
  ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.beginPath();
  ctx.moveTo(wx + 3, wy + wh - 2);
  ctx.lineTo(wx + 9, wy + 2);
  ctx.lineTo(wx + 14, wy + 2);
  ctx.lineTo(wx + 8, wy + wh - 2);
  ctx.closePath();
  ctx.fill();

  // Window frame + mullions
  ctx.strokeStyle = frameColor;
  ctx.lineWidth = 2.6;
  ctx.strokeRect(wx, wy, ww, wh);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.strokeRect(wx - 1.5, wy - 1.5, ww + 3, wh + 3);
  ctx.beginPath();
  ctx.moveTo(wx + ww * 0.5, wy);
  ctx.lineTo(wx + ww * 0.5, wy + wh);
  ctx.moveTo(wx, wy + wh * 0.52);
  ctx.lineTo(wx + ww, wy + wh * 0.52);
  ctx.stroke();

  // Window sill with cel-shadow lip
  ctx.fillStyle = '#475569';
  ctx.fillRect(wx - 3, wy + wh + 1, ww + 6, 4);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.strokeRect(wx - 3, wy + wh + 1, ww + 6, 4);
}

// ----------------------------------------------------------------------------
// MAIN PUBLIC RENDERER: drawPlayerHouse(ctx, x, y, stage, time, options)
// (x, y) = exact bottom-center of the house base foundation (ZERO SHIFT)
// ----------------------------------------------------------------------------
export function drawPlayerHouse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  stage: number,
  time = 0,
  options: PlayerHouseRenderOptions = {}
): void {
  const st = Math.max(0, Math.min(20, Math.floor(stage)));
  const isNight = Boolean(options.isNight);
  const highGfx = options.highGfx !== false;
  const styles = options.styles ?? {};
  const pulse = 0.78 + Math.sin(time * 3.4) * 0.22;

  // Fixed anchor coordinates (NEVER move across stages 0..20)
  const L = x + PLAYER_HOUSE_METRICS.FRONT_LEFT;   // x - 92
  const R = x + PLAYER_HOUSE_METRICS.FRONT_RIGHT;  // x + 72
  const W = PLAYER_HOUSE_METRICS.FRONT_WIDTH;      // 164
  const baseY = y + PLAYER_HOUSE_METRICS.BASE_Y_OFFSET; // y - 18
  const h1 = PLAYER_HOUSE_METRICS.FLOOR1_HEIGHT;   // 68
  const h2 = PLAYER_HOUSE_METRICS.FLOOR2_HEIGHT;   // 56
  const sdx = PLAYER_HOUSE_METRICS.SIDE_DX;        // +42
  const sdy = PLAYER_HOUSE_METRICS.SIDE_DY;        // -26

  const top1 = baseY - h1;                         // Ground floor top (y - 86)
  const top2 = top1 - h2;                          // Second floor top (y - 142)
  const roofBaseY = st >= 9 ? top2 : top1;         // Active roofline base
  const neonGlow = isNight ? 0.98 : 0.76;

  // Resolve facade & trim palette cumulatively by stage + optional player styles
  let wallFront = '#78716c'; // Stage 0–1 weathered cracked plaster
  let wallSide = '#4b4652';
  let facadeAccent = NEON;

  if (st >= 2) {
    // Stage 2–7 sturdy red/dark comic brickwork
    wallFront = '#8b3532';
    wallSide = '#542131';
  }
  if (st >= 8) {
    // Stage 8+ Designer dark decorative stone cladding
    if (styles.facade === 'red_brick') {
      wallFront = '#7f2326';
      wallSide = '#4a1728';
      facadeAccent = '#f87171';
    } else if (styles.facade === 'emerald_metal') {
      wallFront = '#164e45';
      wallSide = '#0f2d36';
      facadeAccent = NEON;
    } else {
      wallFront = '#2e3346';
      wallSide = '#1e1b38';
      facadeAccent = '#64748b';
    }
  }
  if (st >= 20) {
    if (styles.mansion === 'neon_penthouse') {
      wallFront = '#25264c';
      wallSide = '#161533';
      facadeAccent = CYAN;
    } else if (styles.mansion === 'dark_fortress') {
      wallFront = '#20212b';
      wallSide = '#13131f';
      facadeAccent = '#f59e0b';
    } else {
      wallFront = '#1c3b3a';
      wallSide = '#132132';
      facadeAccent = NEON;
    }
  }

  ctx.save();

  // ==========================================================================
  // EXACT PLOT PERIMETER FIELD ("поле голямо точно колкото самата къща")
  // Matches getHouseCollisionRect(x, y, st) 1:1 so the solid boundary is crystal clear
  // ==========================================================================
  const plotRect = getHouseCollisionRect(x, y, st);
  const prX = plotRect.x;
  const prY = plotRect.y;
  const prW = plotRect.w;
  const prH = plotRect.h;

  // Grounded comic plot pad fill (subtle slate-lawn lot framed right to the house bounds)
  ctx.fillStyle = isNight
    ? st >= 14
      ? 'rgba(19, 25, 44, 0.72)'
      : 'rgba(22, 27, 42, 0.66)'
    : st >= 8
    ? 'rgba(54, 63, 82, 0.52)'
    : 'rgba(64, 72, 68, 0.48)';
  ctx.fillRect(prX, prY, prW, prH);

  // Subtle paved inner plot tile grid lines
  ctx.strokeStyle = isNight ? 'rgba(148, 163, 184, 0.14)' : 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1;
  ctx.strokeRect(prX + 4, prY + 4, prW - 8, prH - 8);

  // Solid Streets-of-Rage-4 comic curb border around the exact plot field
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.strokeRect(prX, prY, prW, prH);

  // Inner curb highlight bevel (neon accent on Stage 14+, crisp stone trim otherwise)
  ctx.strokeStyle =
    st >= 14
      ? isNight
        ? 'rgba(57, 255, 20, 0.62)'
        : 'rgba(57, 255, 20, 0.45)'
      : isNight
      ? 'rgba(148, 163, 184, 0.45)'
      : 'rgba(203, 213, 225, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(prX + 2.5, prY + 2.5, prW - 5, prH - 5);

  // Four comic stone corner bollards anchoring the plot field
  const postSize = 7;
  const corners: ReadonlyArray<readonly [number, number]> = [
    [prX - 1, prY - 1],
    [prX + prW - postSize + 1, prY - 1],
    [prX - 1, prY + prH - postSize + 1],
    [prX + prW - postSize + 1, prY + prH - postSize + 1],
  ];
  for (const [cx, cy] of corners) {
    ctx.fillStyle = st >= 14 ? '#334155' : '#64748b';
    ctx.fillRect(cx, cy, postSize, postSize);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(cx, cy, postSize, postSize);
    if (st >= 14) {
      ctx.fillStyle = NEON;
      ctx.fillRect(cx + 2, cy + 2, 3, 3);
    }
  }

  // ==========================================================================
  // STAGE 0–1: GROUND CLEARING, PLOT BASE & FIXED FOUNDATION PLINTH
  // ==========================================================================
  // Ambient 2.5D ground drop shadow anchored firmly at (x, y)
  if (highGfx) {
    ctx.fillStyle = isNight ? 'rgba(10, 8, 28, 0.56)' : 'rgba(20, 18, 44, 0.34)';
    ctx.beginPath();
    ctx.ellipse(x + 8, baseY + 6, st >= 10 ? 156 : 124, 30, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cleared dirt/gravel yard apron around the house base (Stage 1 cleans debris)
  const padLeft = L - 22;
  const padRight = R + sdx + 18;
  fillStrokePoly(
    ctx,
    [
      [padLeft, baseY + 14],
      [R + 18, baseY + 14],
      [padRight, baseY + sdy + 8],
      [padLeft + sdx - 8, baseY + sdy + 8],
    ],
    st >= 8 ? '#31374a' : st >= 1 ? '#3f4552' : '#3a3536',
    2.4
  );

  // Subtle paved walkway stones at Stage 8+ leading to the porch
  if (st >= 8) {
    const pathX = L + W * 0.5 - 22;
    for (let i = 0; i < 3; i++) {
      const py = baseY + 4 + i * 5;
      ctx.fillStyle = i % 2 === 0 ? '#525b73' : '#434b61';
      ctx.fillRect(pathX + i * 2, py, 44 - i * 4, 4);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(pathX + i * 2, py, 44 - i * 4, 4);
    }
  }

  // Stage 0 rubble & scrap boards (removed at Stage 1 "Разчистване и основи")
  if (st === 0) {
    ctx.fillStyle = '#57534e';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    for (const [rx, ry, rw, rh] of [
      [L - 12, baseY + 4, 14, 7],
      [L + 18, baseY + 6, 11, 6],
      [R - 14, baseY + 5, 16, 7],
      [R + 22, baseY - 6, 13, 6],
    ] as const) {
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeRect(rx, ry, rw, rh);
    }
    // Fallen plank
    fillStrokePoly(
      ctx,
      [
        [L - 8, baseY + 10],
        [L + 22, baseY + 4],
        [L + 24, baseY + 9],
        [L - 6, baseY + 14],
      ],
      '#78350f',
      2
    );
  }

  // ==========================================================================
  // STAGE 10 (PERMANENT THROUGH 20): FENCED COURTYARD WITH BASKETBALL HOOP
  // + STAGE 16: INLAID NEON-TURQUOISE POOL / JACUZZI INSIDE THE YARD
  // ==========================================================================
  if (st >= 10) {
    const yardLeft = L - 88;
    const yardRight = L - 4;
    const yardFrontY = baseY + 12;
    const yardBackY = baseY + sdy - 24;

    // Courtyard surface (3/4 isometric quad flush against the left wall of the house)
    const yardStyle = styles.yard ?? 'basketball';
    const yardBaseFill =
      yardStyle === 'street_gym'
        ? '#334155'
        : yardStyle === 'neon_garden'
        ? '#1b4332'
        : '#6b3426';
    fillStrokePoly(
      ctx,
      [
        [yardLeft, yardFrontY],
        [yardRight, yardFrontY],
        [yardRight + 24, yardBackY],
        [yardLeft + 24, yardBackY],
      ],
      yardBaseFill,
      2.6
    );

    // Back fence (behind yard props for proper 2.5D depth)
    fillStrokePoly(
      ctx,
      [
        [yardLeft + 24, yardBackY],
        [yardRight + 20, yardBackY],
        [yardRight + 20, yardBackY - 22],
        [yardLeft + 24, yardBackY - 22],
      ],
      'rgba(30, 27, 56, 0.58)',
      2.2
    );
    // Fence vertical rails
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.6;
    for (let fx = yardLeft + 34; fx <= yardRight + 10; fx += 12) {
      ctx.beginPath();
      ctx.moveTo(fx, yardBackY);
      ctx.lineTo(fx, yardBackY - 22);
      ctx.stroke();
    }

    // Permanent Basketball Court & Hoop (back half of yard so Stage 16 pool fits cleanly in front)
    if (yardStyle === 'street_gym') {
      // Pull-up bar frame
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(yardLeft + 34, yardBackY + 10);
      ctx.lineTo(yardLeft + 34, yardBackY - 26);
      ctx.lineTo(yardLeft + 68, yardBackY - 26);
      ctx.lineTo(yardLeft + 68, yardBackY + 10);
      ctx.stroke();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(yardLeft + 34, yardBackY - 26);
      ctx.lineTo(yardLeft + 68, yardBackY - 26);
      ctx.stroke();
    } else if (yardStyle === 'neon_garden') {
      // Glowing bonsai planters
      for (const bx of [yardLeft + 38, yardLeft + 66]) {
        ctx.fillStyle = '#334155';
        ctx.fillRect(bx - 8, yardBackY - 2, 16, 10);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.strokeRect(bx - 8, yardBackY - 2, 16, 10);
        ctx.fillStyle = NEON;
        ctx.beginPath();
        ctx.arc(bx, yardBackY - 10, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else {
      // Half-court white key paint
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(yardLeft + 32, yardBackY + 6);
      ctx.lineTo(yardLeft + 74, yardBackY + 6);
      ctx.lineTo(yardLeft + 68, yardBackY + 24);
      ctx.lineTo(yardLeft + 26, yardBackY + 24);
      ctx.closePath();
      ctx.stroke();

      // Basketball hoop stanchion + comic backboard + orange rim + net
      const postX = yardLeft + 52;
      const postY = yardBackY + 6;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(postX, postY);
      ctx.lineTo(postX, postY - 36);
      ctx.stroke();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(postX, postY);
      ctx.lineTo(postX, postY - 36);
      ctx.stroke();

      // Backboard
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(postX - 13, postY - 46, 26, 16);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.strokeRect(postX - 13, postY - 46, 26, 16);
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(postX - 6, postY - 41, 12, 8);
      // Rim + net
      ctx.beginPath();
      ctx.ellipse(postX, postY - 30, 6.5, 3, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(postX - 5, postY - 29);
      ctx.lineTo(postX - 3, postY - 22);
      ctx.moveTo(postX, postY - 27);
      ctx.lineTo(postX, postY - 22);
      ctx.moveTo(postX + 5, postY - 29);
      ctx.lineTo(postX + 3, postY - 22);
      ctx.stroke();
    }

    // STAGE 16: Glowing Neon-Turquoise Pool / Jacuzzi inlaid inside the front yard
    if (st >= 16) {
      const isLava = styles.pool === 'lava_jacuzzi';
      const pL = yardLeft + 8;
      const pR = yardRight - 6;
      const pFY = yardFrontY - 4;
      const pBY = yardFrontY - 24;

      // Stone coping deck around the pool
      fillStrokePoly(
        ctx,
        [
          [pL - 4, pFY + 3],
          [pR + 4, pFY + 3],
          [pR + 16, pBY - 3],
          [pL + 8, pBY - 3],
        ],
        '#cbd5e1',
        2.2
      );
      // Glowing pool basin water
      fillStrokePoly(
        ctx,
        [
          [pL + 1, pFY - 1],
          [pR - 1, pFY - 1],
          [pR + 10, pBY + 1],
          [pL + 11, pBY + 1],
        ],
        isLava ? '#f97316' : '#06b6d4',
        2.2
      );
      // Bright inner water caustic glow
      fillStrokePoly(
        ctx,
        [
          [pL + 6, pFY - 4],
          [pR - 5, pFY - 4],
          [pR + 4, pBY + 4],
          [pL + 14, pBY + 4],
        ],
        isLava ? '#fde047' : '#2dd4bf',
        0
      );
      // Animated comic ripple highlights & bubbles
      const ripShift = Math.sin(time * 3.8) * 3;
      ctx.strokeStyle = isLava ? '#fef9c3' : '#cffafe';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(pL + 14 + ripShift, pFY - 9);
      ctx.lineTo(pL + 30 + ripShift, pFY - 9);
      ctx.moveTo(pL + 28 - ripShift, pBY + 7);
      ctx.lineTo(pL + 46 - ripShift, pBY + 7);
      ctx.stroke();
    }

    // Left angled yard fence + Front low courtyard wall (in front of pool/court)
    fillStrokePoly(
      ctx,
      [
        [yardLeft, yardFrontY],
        [yardLeft + 24, yardBackY],
        [yardLeft + 24, yardBackY - 20],
        [yardLeft, yardFrontY - 20],
      ],
      'rgba(30, 27, 56, 0.5)',
      2.4
    );
    // Front courtyard low border fence
    ctx.fillStyle = '#334155';
    ctx.fillRect(yardLeft, yardFrontY - 12, yardRight - yardLeft, 12);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(yardLeft, yardFrontY - 12, yardRight - yardLeft, 12);
    // Concrete corner pillar
    ctx.fillStyle = '#64748b';
    ctx.fillRect(yardLeft - 3, yardFrontY - 18, 8, 18);
    ctx.strokeRect(yardLeft - 3, yardFrontY - 18, 8, 18);

    // STAGE 14: Neon-green LED edge along courtyard fence top
    if (st >= 14) {
      drawNeonLine(ctx, yardLeft, yardFrontY - 12, yardRight, yardFrontY - 12, NEON, 2.2, neonGlow * pulse);
      drawNeonLine(ctx, yardLeft, yardFrontY - 20, yardLeft + 24, yardBackY - 20, NEON, 2, neonGlow * pulse);
      drawNeonLine(ctx, yardLeft + 24, yardBackY - 22, yardRight + 14, yardBackY - 22, NEON, 2, neonGlow * pulse);
    }
  }

  // ==========================================================================
  // CONCRETE FOUNDATION PLINTH (FIXED AT (x, y) ACROSS ALL 20 STAGES)
  // ==========================================================================
  // Front plinth lip
  fillStrokePoly(
    ctx,
    [
      [L - 4, baseY + 6],
      [R + 4, baseY + 6],
      [R + 4, baseY - 3],
      [L - 4, baseY - 3],
    ],
    st >= 8 ? '#475569' : '#52525b',
    2.6
  );
  // Right 3/4 plinth lip (cel-shaded)
  fillStrokePoly(
    ctx,
    [
      [R + 4, baseY + 6],
      [R + sdx + 4, baseY + sdy + 6],
      [R + sdx + 4, baseY + sdy - 3],
      [R + 4, baseY - 3],
    ],
    SHADOW,
    2.6
  );

  // ==========================================================================
  // GROUND FLOOR WALLS (STAGE 0–1 WEATHERED -> STAGE 2 BRICK -> STAGE 8 STONE)
  // ==========================================================================
  // Front wall
  fillStrokePoly(
    ctx,
    [
      [L, baseY - 2],
      [R, baseY - 2],
      [R, top1],
      [L, top1],
    ],
    wallFront,
    2.8
  );

  // Right 3/4 shaded side wall
  fillStrokePoly(
    ctx,
    [
      [R, baseY - 2],
      [R + sdx, baseY + sdy - 2],
      [R + sdx, top1 + sdy],
      [R, top1],
    ],
    wallSide,
    2.8
  );

  // Hard cel-shading shadow strip right beneath eave + subtle right-edge shadow band
  ctx.fillStyle = 'rgba(30, 27, 56, 0.36)';
  ctx.fillRect(L + 2, top1 + 2, W - 4, 9);
  ctx.fillStyle = 'rgba(30, 27, 56, 0.24)';
  ctx.fillRect(R - 18, top1 + 2, 16, h1 - 4);

  // Wall surface details by stage
  if (st <= 1) {
    // Stage 0–1: Plaster cracks & weathered patches
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(L + 16, top1 + 12);
    ctx.lineTo(L + 25, top1 + 26);
    ctx.lineTo(L + 19, top1 + 38);
    ctx.moveTo(R - 26, top1 + 18);
    ctx.lineTo(R - 18, top1 + 32);
    ctx.lineTo(R - 22, top1 + 48);
    ctx.moveTo(R + 12, top1 + 6);
    ctx.lineTo(R + 22, top1 + 22);
    ctx.stroke();

    // Exposed patch of old mortar
    ctx.fillStyle = '#57534e';
    ctx.fillRect(L + 12, baseY - 22, 18, 10);
    ctx.fillRect(R - 28, top1 + 14, 14, 8);
  } else if (st < 8) {
    // Stage 2–7: Rebuilt sturdy red/dark brickwork + corner structural beams (ZERO cracks)
    ctx.strokeStyle = 'rgba(17, 17, 24, 0.42)';
    ctx.lineWidth = 1.4;
    for (let row = 0; row < 5; row++) {
      const by = top1 + 11 + row * 11;
      ctx.beginPath();
      ctx.moveTo(L + 8, by);
      ctx.lineTo(R - 8, by);
      ctx.stroke();
      const offset = row % 2 === 0 ? 14 : 24;
      for (let bx = L + offset; bx < R - 10; bx += 22) {
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx, by + 11);
        ctx.stroke();
      }
    }
    // Load-bearing corner structural columns/beams (Stage 2)
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.fillRect(L, top1, 10, h1 - 2);
    ctx.strokeRect(L, top1, 10, h1 - 2);
    ctx.fillRect(R - 10, top1, 10, h1 - 2);
    ctx.strokeRect(R - 10, top1, 10, h1 - 2);
    // Horizontal structural lintel beam
    ctx.fillRect(L, top1, W, 7);
    ctx.strokeRect(L, top1, W, 7);
  } else {
    // Stage 8+: Designer dark decorative stone cladding with horizontal architectural grooves
    ctx.strokeStyle = 'rgba(17, 17, 24, 0.5)';
    ctx.lineWidth = 1.5;
    for (let by = top1 + 14; by < baseY - 8; by += 14) {
      ctx.beginPath();
      ctx.moveTo(L + 2, by);
      ctx.lineTo(R - 2, by);
      ctx.stroke();
    }
    // Decorative stone corner quoins
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    for (let qy = top1 + 4; qy < baseY - 12; qy += 14) {
      ctx.fillRect(L, qy, 11, 10);
      ctx.strokeRect(L, qy, 11, 10);
      ctx.fillRect(R - 11, qy, 11, 10);
      ctx.strokeRect(R - 11, qy, 11, 10);
    }
  }

  // ==========================================================================
  // GROUND FLOOR OPENINGS: DOOR, WINDOWS, KITCHEN GLOW (ST 7), SHOWCASE (ST 13)
  // ==========================================================================
  const doorW = 32;
  const doorH = 44;
  const doorX = L + W * 0.5 - doorW * 0.5;
  const doorY = baseY - doorH - 2;

  const leftWinX = L + 16;
  const rightWinX = R - 46;
  const winY = top1 + 18;
  const winW = 30;
  const winH = 26;

  if (st < 3) {
    // Stage 0–2: Boarded-up windows & dark cracked doorway with nailed wooden planks
    ctx.fillStyle = '#181826';
    ctx.fillRect(doorX, doorY, doorW, doorH);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(doorX, doorY, doorW, doorH);
    // Crossed planks on door
    fillStrokePoly(
      ctx,
      [
        [doorX - 3, doorY + 10],
        [doorX + doorW + 3, doorY + 15],
        [doorX + doorW + 2, doorY + 21],
        [doorX - 4, doorY + 16],
      ],
      '#92400e',
      2
    );
    fillStrokePoly(
      ctx,
      [
        [doorX - 3, doorY + 28],
        [doorX + doorW + 3, doorY + 23],
        [doorX + doorW + 2, doorY + 29],
        [doorX - 4, doorY + 34],
      ],
      '#78350f',
      2
    );

    // Boarded windows
    for (const wx of [leftWinX, rightWinX]) {
      ctx.fillStyle = '#141524';
      ctx.fillRect(wx, winY, winW, winH);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.strokeRect(wx, winY, winW, winH);
      // Two nailed planks across each window
      fillStrokePoly(
        ctx,
        [
          [wx - 3, winY + 4],
          [wx + winW + 3, winY + 8],
          [wx + winW + 2, winY + 13],
          [wx - 4, winY + 9],
        ],
        '#92400e',
        1.8
      );
      fillStrokePoly(
        ctx,
        [
          [wx - 3, winY + 16],
          [wx + winW + 3, winY + 14],
          [wx + winW + 2, winY + 19],
          [wx - 4, winY + 21],
        ],
        '#78350f',
        1.8
      );
    }
  } else {
    // Stage 3+: Solid framed entrance door + glowing warm framed windows
    const doorStyle = styles.door_windows ?? 'classic_comic';
    const frameCol =
      doorStyle === 'neon_glass' ? '#0f766e' : doorStyle === 'steel' ? '#475569' : '#78350f';
    const doorFill =
      doorStyle === 'neon_glass' ? '#134e4a' : doorStyle === 'steel' ? '#334155' : '#6c3214';
    const warmWin = isNight ? '#fde047' : '#fcd34d';

    // Entrance door recess
    ctx.fillStyle = '#141422';
    ctx.fillRect(doorX - 2, doorY - 2, doorW + 4, doorH + 2);

    // Stage 5+: Slightly ajar door showing warm glowing interior floor!
    if (st >= 5) {
      // Warm interior light strip & sunlit floorboards visible through ajar crack
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(doorX + 2, doorY + 2, doorW - 4, doorH - 4);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(doorX + 2, doorY + doorH - 12, doorW - 4, 10);
      // Door leaf swung slightly inward/left
      fillStrokePoly(
        ctx,
        [
          [doorX + 1, doorY + 1],
          [doorX + doorW - 8, doorY + 4],
          [doorX + doorW - 8, doorY + doorH - 2],
          [doorX + 1, doorY + doorH - 1],
        ],
        doorFill,
        2.4
      );
      // Handle
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(doorX + doorW - 12, doorY + doorH * 0.54, 2.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = doorFill;
      ctx.fillRect(doorX, doorY, doorW, doorH);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.strokeRect(doorX, doorY, doorW, doorH);
      // Door inset panels + handle
      ctx.strokeStyle = 'rgba(17, 17, 24, 0.5)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(doorX + 5, doorY + 5, doorW - 10, 14);
      ctx.strokeRect(doorX + 5, doorY + 23, doorW - 10, 14);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(doorX + doorW - 6, doorY + doorH * 0.52, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Bold outer doorway frame
    ctx.strokeStyle = frameCol;
    ctx.lineWidth = 3;
    ctx.strokeRect(doorX - 1, doorY - 1, doorW + 2, doorH + 1);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.strokeRect(doorX - 2.5, doorY - 2.5, doorW + 5, doorH + 2.5);

    // Left front window -> upgrades to Illuminated Collector's Showcase at Stage 13!
    if (st >= 13) {
      const scX = L + 12;
      const scY = top1 + 14;
      const scW = 38;
      const scH = 38;
      // Showcase box recess
      ctx.fillStyle = '#11162a';
      ctx.fillRect(scX, scY, scW, scH);
      // Spotlight cone inside showcase
      const spot = ctx.createLinearGradient(scX, scY, scX, scY + scH);
      spot.addColorStop(0, 'rgba(34, 211, 238, 0.55)');
      spot.addColorStop(0.55, 'rgba(57, 255, 20, 0.28)');
      spot.addColorStop(1, 'rgba(17, 22, 42, 0.92)');
      ctx.fillStyle = spot;
      ctx.fillRect(scX + 2, scY + 2, scW - 4, scH - 4);
      // Two display shelves
      ctx.fillStyle = '#475569';
      ctx.fillRect(scX + 3, scY + 18, scW - 6, 2.5);
      ctx.fillRect(scX + 3, scY + 31, scW - 6, 2.5);
      // Miniature golden trophy cup + glowing streetwear gear on shelves
      ctx.fillStyle = '#facc15';
      ctx.fillRect(scX + 8, scY + 9, 7, 8);
      ctx.fillRect(scX + 10, scY + 16, 3, 2);
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(scX + 21, scY + 12, 10, 6);
      ctx.fillStyle = CYAN;
      ctx.fillRect(scX + 7, scY + 24, 11, 7);
      ctx.fillStyle = NEON;
      ctx.fillRect(scX + 22, scY + 23, 9, 8);
      // Glass reflection + frame
      ctx.fillStyle = 'rgba(255,255,255,0.24)';
      ctx.beginPath();
      ctx.moveTo(scX + 4, scY + scH - 3);
      ctx.lineTo(scX + 12, scY + 3);
      ctx.lineTo(scX + 18, scY + 3);
      ctx.lineTo(scX + 10, scY + scH - 3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = st >= 14 ? NEON : '#38bdf8';
      ctx.lineWidth = 2.4;
      ctx.strokeRect(scX, scY, scW, scH);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.strokeRect(scX - 2, scY - 2, scW + 4, scH + 4);
    } else {
      drawFramedWindow(
        ctx,
        leftWinX,
        winY,
        winW,
        winH,
        warmWin,
        frameCol,
        isNight,
        st >= 12 ? 'monitor' : st >= 5 ? 'floor' : 'warm'
      );
    }

    // Right front window -> Stage 12 shows glowing CCTV computer monitor if Showcase took left window
    drawFramedWindow(
      ctx,
      rightWinX,
      winY,
      winW,
      winH,
      warmWin,
      frameCol,
      isNight,
      st >= 13 ? 'monitor' : st >= 7 ? 'kitchen' : st >= 5 ? 'floor' : 'warm'
    );

    // Right 3/4 side wall window (Stage 3+; Stage 7 lights it with warm kitchen counter & hood glow!)
    const swX = R + 11;
    const swY = top1 + 14;
    const swW = 20;
    const swH = 22;
    const skewY = -12;
    fillStrokePoly(
      ctx,
      [
        [swX, swY],
        [swX + swW, swY + skewY],
        [swX + swW, swY + skewY + swH],
        [swX, swY + swH],
      ],
      st >= 7 ? (isNight ? '#fb923c' : '#fde047') : isNight ? '#f59e0b' : '#eab308',
      2.2
    );
    if (st >= 7) {
      // Kitchen counter + range hood silhouette visible strictly inside the side window
      fillStrokePoly(
        ctx,
        [
          [swX + 2, swY + swH - 6],
          [swX + swW - 2, swY + skewY + swH - 6],
          [swX + swW - 2, swY + skewY + swH - 1],
          [swX + 2, swY + swH - 1],
        ],
        '#291c2e',
        0
      );
      fillStrokePoly(
        ctx,
        [
          [swX + 6, swY + 1],
          [swX + swW - 6, swY + skewY + 1],
          [swX + swW - 3, swY + skewY + 8],
          [swX + 3, swY + 8],
        ],
        '#291c2e',
        0
      );
    }
    // Side window frame crossbar
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(swX + swW * 0.5, swY + skewY * 0.5);
    ctx.lineTo(swX + swW * 0.5, swY + skewY * 0.5 + swH);
    ctx.stroke();
  }

  // ==========================================================================
  // STAGE 5+: FINISHED WOODEN FRONT PORCH / VERANDA (REINFORCED AT STAGE 8+)
  // ==========================================================================
  if (st >= 5) {
    const porchL = doorX - 18;
    const porchR = doorX + doorW + 18;
    const porchW = porchR - porchL;
    const deckY = baseY - 2;

    // Wooden porch deck platform meeting anchor y cleanly
    fillStrokePoly(
      ctx,
      [
        [porchL, deckY + 10],
        [porchR, deckY + 10],
        [porchR + 8, deckY - 1],
        [porchL + 8, deckY - 1],
      ],
      st >= 8 ? '#64748b' : '#9a5b2c',
      2.4
    );
    // Front fascia of porch deck + steps to anchor y
    ctx.fillStyle = st >= 8 ? '#334155' : '#6c3a17';
    ctx.fillRect(porchL, deckY + 10, porchW, 7);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.strokeRect(porchL, deckY + 10, porchW, 7);

    // Center entrance steps right at (x, y)
    const stepW = 34;
    const stepX = x - stepW * 0.5 - 10;
    ctx.fillStyle = st >= 8 ? '#94a3b8' : '#b46d34';
    ctx.fillRect(stepX, deckY + 11, stepW, 4);
    ctx.strokeRect(stepX, deckY + 11, stepW, 4);
    ctx.fillStyle = st >= 8 ? '#64748b' : '#854d24';
    ctx.fillRect(stepX - 2, deckY + 15, stepW + 4, 4);
    ctx.strokeRect(stepX - 2, deckY + 15, stepW + 4, 4);

    // Porch columns (reinforced thick decorative stone columns at Stage 8+)
    const colW = st >= 8 ? 8 : 5;
    const colH = 38;
    const colTop = deckY + 4 - colH;
    for (const cx of [porchL + 2, porchR - colW - 2]) {
      ctx.fillStyle = st >= 8 ? '#475569' : '#78350f';
      ctx.fillRect(cx, colTop, colW, colH);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.strokeRect(cx, colTop, colW, colH);
      if (st >= 8) {
        // Stone plinth base + cap
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(cx - 2, deckY - 4, colW + 4, 8);
        ctx.strokeRect(cx - 2, deckY - 4, colW + 4, 8);
      }
    }
    // Small porch awning roof above entrance door
    fillStrokePoly(
      ctx,
      [
        [porchL - 4, colTop + 4],
        [porchR + 4, colTop + 4],
        [porchR + 10, colTop - 6],
        [porchL + 2, colTop - 6],
      ],
      st >= 8 ? '#1e293b' : '#3b2b27',
      2.4
    );

    // Stage 14+ neon green trim under porch awning
    if (st >= 14) {
      drawNeonLine(ctx, porchL - 2, colTop + 4, porchR + 2, colTop + 4, NEON, 2, neonGlow * pulse);
    }
  }

  // ==========================================================================
  // STAGE 9+: FULL SECOND STORY & PANORAMIC TERRACE WITH METAL RAILING
  // ==========================================================================
  if (st >= 9) {
    // Second floor front wall directly stacked on top of Ground Floor (ZERO SHIFT)
    fillStrokePoly(
      ctx,
      [
        [L, top1],
        [R, top1],
        [R, top2],
        [L, top2],
      ],
      wallFront,
      2.8
    );
    // Second floor shaded 3/4 right side wall
    fillStrokePoly(
      ctx,
      [
        [R, top1],
        [R + sdx, top1 + sdy],
        [R + sdx, top2 + sdy],
        [R, top2],
      ],
      wallSide,
      2.8
    );
    // Cel-shading shadow bands on 2nd floor
    ctx.fillStyle = 'rgba(30, 27, 56, 0.34)';
    ctx.fillRect(L + 2, top2 + 2, W - 4, 8);
    ctx.fillStyle = 'rgba(30, 27, 56, 0.24)';
    ctx.fillRect(R - 18, top2 + 2, 16, h2 - 4);

    // Horizontal concrete belt course dividing Floor 1 & Floor 2
    ctx.fillStyle = '#475569';
    ctx.fillRect(L - 3, top1 - 4, W + 6, 7);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(L - 3, top1 - 4, W + 6, 7);

    // Second-floor panoramic sliding glass doors & side window
    const frameCol = '#334155';
    const warmUp = isNight ? '#fde68a' : '#bae6fd';
    drawFramedWindow(ctx, L + 18, top2 + 14, 34, 28, warmUp, frameCol, isNight, 'warm');
    drawFramedWindow(ctx, L + 64, top2 + 12, 42, 34, isNight ? '#38bdf8' : '#7dd3fc', frameCol, isNight, 'warm');
    drawFramedWindow(ctx, R - 46, top2 + 14, 32, 28, warmUp, frameCol, isNight, 'warm');

    // Cantilevered Panoramic Terrace Slab + Metal Railing across 2nd floor front
    const balL = L - 8;
    const balR = R + 6;
    const balY = top1 + 2;
    fillStrokePoly(
      ctx,
      [
        [balL, balY],
        [balR, balY],
        [balR + 8, balY - 8],
        [balL + 8, balY - 8],
      ],
      '#475569',
      2.4
    );
    ctx.fillStyle = SHADOW;
    ctx.fillRect(balL, balY, balR - balL, 5);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(balL, balY, balR - balL, 5);

    // Semi-transparent tinted glass + dark steel balustrade railing
    const railTop = balY - 15;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
    ctx.fillRect(balL + 2, railTop, balR - balL - 4, 15);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(balL, railTop);
    ctx.lineTo(balR, railTop);
    ctx.stroke();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.6;
    for (let rx = balL + 2; rx <= balR - 2; rx += 14) {
      ctx.beginPath();
      ctx.moveTo(rx, balY);
      ctx.lineTo(rx, railTop);
      ctx.stroke();
    }

    // STAGE 14+: Glowing neon-green LED strip along panoramic terrace front edge
    if (st >= 14) {
      drawNeonLine(ctx, balL, balY + 2, balR, balY + 2, NEON, 2.4, neonGlow * pulse);
    }
  }

  // ==========================================================================
  // STAGE 11 & STAGE 15: BIOMETRIC SAFE ANNEX -> MASSIVE REINFORCED MEGA-VAULT
  // ==========================================================================
  if (st >= 11) {
    const isMega = st >= 15;
    const vx = R + 16;
    const vy = baseY - 12;
    const vw = isMega ? 52 : 34;
    const vh = isMega ? 46 : 34;
    const vdx = isMega ? 20 : 14;
    const vdy = isMega ? -12 : -9;

    // Armored Vault front face
    fillStrokePoly(
      ctx,
      [
        [vx, vy],
        [vx + vw, vy],
        [vx + vw, vy - vh],
        [vx, vy - vh],
      ],
      isMega ? '#273043' : '#334155',
      2.6
    );
    // Armored Vault top roof
    fillStrokePoly(
      ctx,
      [
        [vx, vy - vh],
        [vx + vw, vy - vh],
        [vx + vw + vdx, vy - vh + vdy],
        [vx + vdx, vy - vh + vdy],
      ],
      '#475569',
      2.6
    );
    // Armored Vault right cel-shaded side
    fillStrokePoly(
      ctx,
      [
        [vx + vw, vy],
        [vx + vw + vdx, vy + vdy],
        [vx + vw + vdx, vy - vh + vdy],
        [vx + vw, vy - vh],
      ],
      SHADOW,
      2.6
    );

    if (isMega) {
      // Stage 15: Twin heavy armored vault doors with circular lock wheels & neon locks
      const halfW = (vw - 10) / 2;
      for (let d = 0; d < 2; d++) {
        const dx = vx + 4 + d * (halfW + 2);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(dx, vy - vh + 7, halfW, vh - 11);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.strokeRect(dx, vy - vh + 7, halfW, vh - 11);
        // Vault lock wheel
        const wcx = dx + halfW * 0.5;
        const wcy = vy - vh * 0.48;
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(wcx, wcy, 5.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = NEON;
        ctx.beginPath();
        ctx.arc(wcx, wcy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      // Top neon security status strip across Mega-Vault
      drawNeonLine(ctx, vx + 4, vy - vh + 3, vx + vw - 4, vy - vh + 3, NEON, 2.4, neonGlow * pulse);
    } else {
      // Stage 11–14: Biometric Safe door + pulsing neon-green scanner panel
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(vx + 5, vy - vh + 6, vw - 10, vh - 10);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.strokeRect(vx + 5, vy - vh + 6, vw - 10, vh - 10);
      // Glowing green biometric pad
      ctx.fillStyle = NEON;
      ctx.fillRect(vx + vw - 13, vy - vh + 13, 6, 9);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(vx + vw - 13, vy - vh + 13, 6, 9);
    }
  }

  // ==========================================================================
  // ROOF SYSTEM:
  // - STAGE 0–3: Old weathered pitched roof with missing shingles
  // - STAGE 4–16: Clean repaired dark tiled pitched roof (+ Stage 6 dormer)
  // - STAGE 17–20: Modern Rooftop Deck + Glass Penthouse with Neon Frames
  // ==========================================================================
  if (st < 17) {
    const rLeft = L - 10;
    const rRight = R + 10;
    const ridgeY = roofBaseY - PLAYER_HOUSE_METRICS.ROOF_HEIGHT;
    const ridgeLeftX = L + 16;
    const ridgeRightX = R + 16;

    // Front pitched roof slope
    const roofFrontFill = st >= 4 ? '#283046' : '#4a4347';
    const roofSideFill = st >= 4 ? SHADOW : '#2f2936';

    fillStrokePoly(
      ctx,
      [
        [rLeft, roofBaseY + 2],
        [rRight, roofBaseY + 2],
        [ridgeRightX, ridgeY],
        [ridgeLeftX, ridgeY],
      ],
      roofFrontFill,
      2.8
    );

    // Right 3/4 gable end / shaded roof slope
    fillStrokePoly(
      ctx,
      [
        [rRight, roofBaseY + 2],
        [R + sdx + 8, roofBaseY + sdy + 2],
        [ridgeRightX + sdx * 0.45, ridgeY + sdy * 0.42],
        [ridgeRightX, ridgeY],
      ],
      roofSideFill,
      2.8
    );

    // Roof top highlight along ridge cap
    ctx.strokeStyle = st >= 4 ? '#64748b' : '#78716c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ridgeLeftX + 2, ridgeY + 2);
    ctx.lineTo(ridgeRightX - 2, ridgeY + 2);
    ctx.stroke();

    if (st < 4) {
      // Stage 0–3: Missing shingle holes showing dark timber rafters underneath
      ctx.fillStyle = '#181422';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      for (const [hx, hy, hw, hh] of [
        [L + 26, ridgeY + 14, 24, 13],
        [L + 92, ridgeY + 22, 28, 12],
      ] as const) {
        ctx.fillRect(hx, hy, hw, hh);
        ctx.strokeRect(hx, hy, hw, hh);
        // Exposed rafters inside gap
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(hx + 6, hy + 1);
        ctx.lineTo(hx + 6, hy + hh - 1);
        ctx.moveTo(hx + 16, hy + 1);
        ctx.lineTo(hx + 16, hy + hh - 1);
        ctx.stroke();
        ctx.strokeStyle = INK;
      }
      // Crooked loose tiles
      ctx.strokeStyle = 'rgba(17, 17, 24, 0.55)';
      ctx.lineWidth = 1.6;
      for (let ty = ridgeY + 11; ty < roofBaseY - 4; ty += 11) {
        ctx.beginPath();
        ctx.moveTo(L + 8, ty);
        ctx.lineTo(R - 4, ty + 1.5);
        ctx.stroke();
      }
    } else {
      // Stage 4+: Clean, neatly aligned comic dark roof tiles
      ctx.strokeStyle = 'rgba(17, 17, 24, 0.62)';
      ctx.lineWidth = 1.6;
      for (let row = 1; row <= 3; row++) {
        const t = row / 4;
        const ry = ridgeY + (roofBaseY - ridgeY) * t;
        const lx = ridgeLeftX + (rLeft - ridgeLeftX) * t + 4;
        const rx = ridgeRightX + (rRight - ridgeRightX) * t - 4;
        ctx.beginPath();
        ctx.moveTo(lx, ry);
        ctx.lineTo(rx, ry);
        ctx.stroke();
        for (let tx = lx + 14; tx < rx - 8; tx += 18) {
          ctx.beginPath();
          ctx.moveTo(tx, ry);
          ctx.lineTo(tx - 3, ry + 8);
          ctx.stroke();
        }
      }
    }

    // STAGE 6–16: Attic Dormer Window (мансардно прозорче) with soft cozy night glow
    if (st >= 6) {
      const dmW = 34;
      const dmH = 22;
      const dmX = L + W * 0.5 - dmW * 0.5;
      const dmY = ridgeY + 14;

      // Dormer mini side & front body
      fillStrokePoly(
        ctx,
        [
          [dmX + dmW, dmY],
          [dmX + dmW + 10, dmY - 6],
          [dmX + dmW + 10, dmY + dmH - 6],
          [dmX + dmW, dmY + dmH],
        ],
        SHADOW,
        2.2
      );
      ctx.fillStyle = wallFront;
      ctx.fillRect(dmX, dmY, dmW, dmH);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.strokeRect(dmX, dmY, dmW, dmH);

      // Mini gable roof over dormer
      fillStrokePoly(
        ctx,
        [
          [dmX - 5, dmY + 2],
          [dmX + dmW * 0.5, dmY - 12],
          [dmX + dmW + 5, dmY + 2],
        ],
        '#1f293d',
        2.4
      );
      // Soft amber bedroom light glowing from dormer window
      ctx.fillStyle = isNight ? '#fef08a' : '#fde68a';
      ctx.fillRect(dmX + 6, dmY + 5, dmW - 12, dmH - 9);
      ctx.fillStyle = 'rgba(251, 146, 60, 0.35)';
      ctx.fillRect(dmX + 6, dmY + 11, dmW - 12, 7);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.strokeRect(dmX + 6, dmY + 5, dmW - 12, dmH - 9);
      ctx.beginPath();
      ctx.moveTo(dmX + dmW * 0.5, dmY + 5);
      ctx.lineTo(dmX + dmW * 0.5, dmY + dmH - 4);
      ctx.stroke();
    }

    // STAGE 14–16: Neon-green LED edges tracing the roof eaves & ridge
    if (st >= 14) {
      drawNeonLine(ctx, rLeft + 2, roofBaseY + 2, rRight - 2, roofBaseY + 2, NEON, 2.5, neonGlow * pulse);
      drawNeonLine(ctx, ridgeLeftX + 2, ridgeY, ridgeRightX - 2, ridgeY, NEON, 2.2, neonGlow * pulse);
      drawNeonLine(ctx, rRight, roofBaseY + 2, R + sdx + 6, roofBaseY + sdy + 2, NEON, 2, neonGlow * pulse);
    }
  } else {
    // ========================================================================
    // STAGE 17–20: ROOFTOP DECK + SLEEK GLASS PENTHOUSE WITH NEON FRAMES
    // ========================================================================
    const deckY = top2;
    // Flat 3/4 rooftop terrace deck slab
    fillStrokePoly(
      ctx,
      [
        [L - 8, deckY + 2],
        [R + 8, deckY + 2],
        [R + sdx + 8, deckY + sdy + 2],
        [L + sdx - 8, deckY + sdy + 2],
      ],
      '#273043',
      2.8
    );

    // Rooftop low glass parapet around front edge
    ctx.fillStyle = 'rgba(34, 211, 238, 0.16)';
    ctx.fillRect(L - 6, deckY - 10, W + 12, 10);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.strokeRect(L - 6, deckY - 10, W + 12, 10);

    // Glass Penthouse superstructure centered cleanly on the rooftop deck
    const phL = L + 16;
    const phR = R - 8;
    const phW = phR - phL;
    const phH = PLAYER_HOUSE_METRICS.PENTHOUSE_HEIGHT;
    const phBaseY = deckY - 6;
    const phTopY = phBaseY - phH;
    const phDx = 30;
    const phDy = -18;

    // Penthouse glass front facade with glowing lounge interior
    const phGrad = ctx.createLinearGradient(phL, phTopY, phL, phBaseY);
    phGrad.addColorStop(0, '#0f172a');
    phGrad.addColorStop(0.45, isNight ? '#164e63' : '#0284c7');
    phGrad.addColorStop(1, isNight ? '#0e7490' : '#38bdf8');
    fillStrokePoly(
      ctx,
      [
        [phL, phBaseY],
        [phR, phBaseY],
        [phR, phTopY],
        [phL, phTopY],
      ],
      '#0f172a',
      2.8
    );
    ctx.fillStyle = phGrad;
    ctx.fillRect(phL + 4, phTopY + 5, phW - 8, phH - 8);

    // Warm penthouse lounge ceiling lights inside glass
    ctx.fillStyle = 'rgba(254, 240, 138, 0.58)';
    ctx.fillRect(phL + 14, phTopY + 9, 28, 4);
    ctx.fillRect(phR - 42, phTopY + 9, 28, 4);

    // Comic diagonal panoramic glass reflection
    ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.beginPath();
    ctx.moveTo(phL + 12, phBaseY - 3);
    ctx.lineTo(phL + 30, phTopY + 5);
    ctx.lineTo(phL + 44, phTopY + 5);
    ctx.lineTo(phL + 26, phBaseY - 3);
    ctx.closePath();
    ctx.fill();

    // Penthouse vertical glass mullions
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    for (let mx = phL + 34; mx < phR - 16; mx += 34) {
      ctx.beginPath();
      ctx.moveTo(mx, phTopY + 3);
      ctx.lineTo(mx, phBaseY - 2);
      ctx.stroke();
    }

    // Penthouse 3/4 shaded right glass wall
    fillStrokePoly(
      ctx,
      [
        [phR, phBaseY],
        [phR + phDx, phBaseY + phDy],
        [phR + phDx, phTopY + phDy],
        [phR, phTopY],
      ],
      SHADOW,
      2.8
    );
    // Penthouse overhanging crown roof slab
    fillStrokePoly(
      ctx,
      [
        [phL - 10, phTopY + 2],
        [phR + 10, phTopY + 2],
        [phR + phDx + 10, phTopY + phDy + 2],
        [phL + phDx - 10, phTopY + phDy + 2],
      ],
      '#1e2438',
      2.8
    );

    // Neon-green & cyan crown frames around the Glass Penthouse & rooftop edge
    drawNeonLine(ctx, L - 6, deckY + 2, R + 6, deckY + 2, NEON, 2.6, neonGlow * pulse);
    drawNeonLine(ctx, phL - 9, phTopY + 2, phR + 9, phTopY + 2, NEON, 2.6, neonGlow * pulse);
    drawNeonLine(ctx, phR + 9, phTopY + 2, phR + phDx + 9, phTopY + phDy + 2, CYAN, 2.2, neonGlow * pulse);

    // ========================================================================
    // STAGE 20: MEGA-MANSION SHAMABOND — ANTENNAS, COIN/CHIP GENERATOR, BANNERS
    // ========================================================================
    if (st >= 20) {
      // Twin rooftop comm antennas with blinking neon beacons
      const antBlink = Math.sin(time * 6) > 0;
      for (const [ax, ay, ah] of [
        [phL + 16, phTopY - 4, 34],
        [phR - 6, phTopY - 6, 40],
      ] as const) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(ax, ay - ah);
        ctx.stroke();
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(ax, ay - ah);
        ctx.stroke();
        // Crossbar
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(ax - 7, ay - ah * 0.55);
        ctx.lineTo(ax + 7, ay - ah * 0.55);
        ctx.stroke();
        // Blinking beacon tip
        ctx.fillStyle = antBlink ? NEON : CYAN;
        ctx.beginPath();
        ctx.arc(ax, ay - ah, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      // Glowing Coin / Chip Energy Generator on penthouse crown center
      const genX = (phL + phR) * 0.5 + 8;
      const genY = phTopY - 8;
      // Pedestal
      ctx.fillStyle = '#334155';
      ctx.fillRect(genX - 18, genY - 8, 36, 10);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.strokeRect(genX - 18, genY - 8, 36, 10);
      // Glowing energy core & spinning holographic coin/chip halo
      const hoverY = Math.sin(time * 4.2) * 3;
      ctx.save();
      ctx.fillStyle = 'rgba(57, 255, 20, 0.25)';
      ctx.beginPath();
      ctx.arc(genX, genY - 21 + hoverY, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(genX, genY - 21 + hoverY, 9 * (0.65 + Math.abs(Math.cos(time * 2.6)) * 0.35), 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Orbiting neon ring
      ctx.strokeStyle = NEON;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(genX, genY - 21 + hoverY, 14, 5, Math.sin(time * 1.8) * 0.25, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Twin Champion Banners hanging down from 2nd-floor terrace sides
      for (const bx of [L - 3, R - 11]) {
        const by = top1 + 4;
        fillStrokePoly(
          ctx,
          [
            [bx, by],
            [bx + 14, by],
            [bx + 14, by + 34],
            [bx + 7, by + 27],
            [bx, by + 34],
          ],
          facadeAccent === '#f59e0b' ? '#d97706' : '#15803d',
          2.2
        );
        // Gold champion star emblem on banner
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(bx + 7, by + 13, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // ==========================================================================
  // STAGE 12+: EXTERIOR CCTV SECURITY CAMERA ON ROOF CORNER (BLINKING LED)
  // ==========================================================================
  if (st >= 12) {
    const camX = R + 6;
    const camY = st >= 17 ? top2 + 4 : roofBaseY + 4;
    // Metal mount arm
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(camX - 4, camY - 2);
    ctx.lineTo(camX + 8, camY - 2);
    ctx.lineTo(camX + 10, camY + 4);
    ctx.stroke();
    // Angled camera body
    fillStrokePoly(
      ctx,
      [
        [camX + 4, camY + 1],
        [camX + 18, camY + 6],
        [camX + 15, camY + 13],
        [camX + 2, camY + 8],
      ],
      '#e2e8f0',
      2
    );
    // Dark lens + blinking red/green indicator LED
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(camX + 16.5, camY + 9.5, 2.6, 0, Math.PI * 2);
    ctx.fill();
    const blinkGreen = Math.floor(time * 2.5) % 2 === 0;
    ctx.fillStyle = blinkGreen ? NEON : '#ef4444';
    ctx.beginPath();
    ctx.arc(camX + 11, camY + 6, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // ==========================================================================
  // STAGE 19+: PERSONAL NEON STREET GRAFFITI "SHAMABOND" ON FACADE
  // ==========================================================================
  if (st >= 19) {
    const gx = L + W * 0.5;
    const gy = top1 - 2;
    const grafPrimary =
      styles.graffiti === 'phantom' ? CYAN : styles.graffiti === 'legend' ? '#facc15' : NEON;
    const grafSecondary =
      styles.graffiti === 'phantom' ? '#38bdf8' : styles.graffiti === 'legend' ? '#f97316' : CYAN;

    ctx.save();
    // Subtle dark backing spray tag silhouette for comic legibility
    ctx.font = '900 17px "Russo One", Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Offset comic shadow
    ctx.fillStyle = INK;
    ctx.fillText('SHAMABOND', gx + 2.5, gy + 2.5);
    // Thick black comic outline
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.strokeText('SHAMABOND', gx, gy);
    // Neon green-to-cyan gradient fill
    const gGrad = ctx.createLinearGradient(gx - 68, gy - 8, gx + 68, gy + 8);
    gGrad.addColorStop(0, grafPrimary);
    gGrad.addColorStop(0.55, grafSecondary);
    gGrad.addColorStop(1, grafPrimary);
    ctx.fillStyle = gGrad;
    ctx.fillText('SHAMABOND', gx, gy);
    // Spray drip highlights
    ctx.fillStyle = grafPrimary;
    ctx.fillRect(gx - 42, gy + 7, 2.5, 6);
    ctx.fillRect(gx + 34, gy + 7, 2.5, 5);
    ctx.restore();
  }

  // ==========================================================================
  // STAGE 18+: MODERN COVERED CITY METRO / TELEPORT STOP BESIDE ENTRANCE/YARD
  // ==========================================================================
  if (st >= 18) {
    const tx = R + 70;
    const ty = baseY + 6;
    const padW = 58;
    const padH = 26;

    // Elevated steel base pad
    fillStrokePoly(
      ctx,
      [
        [tx - padW * 0.5, ty + 8],
        [tx + padW * 0.5, ty + 8],
        [tx + padW * 0.5 + 14, ty - padH + 8],
        [tx - padW * 0.5 + 14, ty - padH + 8],
      ],
      '#273043',
      2.6
    );

    // Glowing concentric teleport energy rings on platform
    const ringPulse = 0.72 + Math.sin(time * 5.2) * 0.28;
    ctx.save();
    ctx.fillStyle = 'rgba(34, 211, 238, 0.24)';
    ctx.beginPath();
    ctx.ellipse(tx + 6, ty - 4, 21, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = CYAN;
    ctx.globalAlpha = ringPulse;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(tx + 6, ty - 4, 19, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = NEON;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(tx + 6, ty - 4, 11, 4.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Two sleek angled steel support pillars for shelter canopy
    for (const px of [tx - 18, tx + 24]) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(px, ty - 10);
      ctx.lineTo(px + 2, ty - 48);
      ctx.stroke();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(px, ty - 10);
      ctx.lineTo(px + 2, ty - 48);
      ctx.stroke();
    }

    // Back translucent metro glass panel
    fillStrokePoly(
      ctx,
      [
        [tx - 16, ty - 12],
        [tx + 24, ty - 12],
        [tx + 26, ty - 44],
        [tx - 14, ty - 44],
      ],
      'rgba(34, 211, 238, 0.22)',
      2
    );

    // Curved modern shelter roof canopy
    fillStrokePoly(
      ctx,
      [
        [tx - 28, ty - 44],
        [tx + 34, ty - 44],
        [tx + 44, ty - 56],
        [tx - 18, ty - 56],
      ],
      '#1e293b',
      2.6
    );
    drawNeonLine(ctx, tx - 26, ty - 44, tx + 32, ty - 44, CYAN, 2.4, neonGlow * pulse);

    // Compact glowing "M" Metro/Teleport sign box atop canopy
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(tx - 10, ty - 66, 32, 13);
    ctx.strokeStyle = NEON;
    ctx.lineWidth = 2;
    ctx.strokeRect(tx - 10, ty - 66, 32, 13);
    ctx.fillStyle = NEON;
    ctx.font = '900 9px "Russo One", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('МЕТРО', tx + 6, ty - 59.5);

    // Animated rising cyan/green teleport particles
    for (let i = 0; i < 4; i++) {
      const pPhase = (time * 1.4 + i * 0.25) % 1;
      const px = tx - 8 + i * 10 + Math.sin(time * 4 + i) * 2;
      const py = ty - 6 - pPhase * 34;
      ctx.fillStyle = i % 2 === 0 ? NEON : CYAN;
      ctx.globalAlpha = 1 - pPhase;
      ctx.beginPath();
      ctx.arc(px, py, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}
