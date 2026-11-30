// ============================================================================
// MODULE: COMBAT_ARENAS — Streets-of-Rage-4 2.5D Comic Renderer for Combat Maps
// Renders 3 distinct themed arenas:
//   1) police  — Изоставена полиция (Abandoned Police Station)
//   2) pyramid — Пирамидата (The Pyramid)
//   3) school  — Старото училище (The Old School)
// Plus clean support for clan_war 12v12.
// Preserves all arena coordinates, dimensions, collisions, and spawn points.
// ============================================================================

import { ArenaObstacle, CombatMapId } from './combat';
import type { ArenaState } from './city';

export interface ArenaCameraView {
  x: number;
  y: number;
  viewLeft: number;
  viewRight: number;
  viewTop: number;
  viewBottom: number;
  highGfx?: boolean;
}

export interface CombatArenaThemeSpec {
  mapId: CombatMapId;
  floorMaterial: 'mosaic_tiles' | 'sandstone_slabs' | 'gym_parquet' | 'tactical_steel';
  primaryPalette: readonly [string, string, string];
  outlineColor: string;
  celShadowColor: string;
  frontBarrierStyle: 'translucent_police_guard' | 'low_sandstone_curb' | 'low_gym_rail' | 'tactical_rail';
  backWallLandmarks: readonly string[];
  usesCitySquareAssets: false;
}

const INK = '#111118';
const CEL_SHADOW = '#1e1b38';

export function getCombatArenaThemeSpec(mapId: CombatMapId): CombatArenaThemeSpec {
  if (mapId === 'police') {
    return {
      mapId,
      floorMaterial: 'mosaic_tiles',
      primaryPalette: ['#8b9bb0', '#697b93', '#2e4a6e'],
      outlineColor: INK,
      celShadowColor: CEL_SHADOW,
      frontBarrierStyle: 'translucent_police_guard',
      backWallLandmarks: [
        'broken_cell_bars',
        'cracked_blue_wall',
        'smashed_reception_counter',
        'flashing_police_lamp',
        'broken_evidence_lockers',
      ],
      usesCitySquareAssets: false,
    };
  }
  if (mapId === 'pyramid') {
    return {
      mapId,
      floorMaterial: 'sandstone_slabs',
      primaryPalette: ['#d4a862', '#b9853e', '#22d3ee'],
      outlineColor: INK,
      celShadowColor: CEL_SHADOW,
      frontBarrierStyle: 'low_sandstone_curb',
      backWallLandmarks: [
        'stepped_stone_blocks',
        'wall_torches',
        'ancient_columns',
        'guardian_statues',
        'central_golden_portal',
      ],
      usesCitySquareAssets: false,
    };
  }
  if (mapId === 'school') {
    return {
      mapId,
      floorMaterial: 'gym_parquet',
      primaryPalette: ['#be8246', '#9f632e', '#1f4734'],
      outlineColor: INK,
      celShadowColor: CEL_SHADOW,
      frontBarrierStyle: 'low_gym_rail',
      backWallLandmarks: [
        'broken_barred_windows',
        'bent_student_lockers',
        'green_chalkboard',
        'broken_basketball_hoop',
      ],
      usesCitySquareAssets: false,
    };
  }
  return {
    mapId: 'clan_war',
    floorMaterial: 'tactical_steel',
    primaryPalette: ['#252d3a', '#334155', '#a3ff12'],
    outlineColor: INK,
    celShadowColor: CEL_SHADOW,
    frontBarrierStyle: 'tactical_rail',
    backWallLandmarks: ['blue_base', 'red_base', 'triple_bridges'],
    usesCitySquareAssets: false,
  };
}

// Fast deterministic 2D integer hash (0..1) for zero-flicker comic floor wear/details
function hash2(ix: number, iy: number, salt = 0): number {
  let n = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(salt, 1442695041);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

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

function drawPoliceTapeRibbon(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 12) return;
  const ang = Math.atan2(dy, dx);

  ctx.save();
  ctx.translate(x1, y1);
  ctx.rotate(ang);

  // Subtle floor shadow under fallen tape
  ctx.fillStyle = 'rgba(17, 17, 24, 0.34)';
  ctx.fillRect(0, -4, len, 13);

  // Yellow tape strip
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, -6, len, 12);

  // Diagonal black caution chevrons + bold POLICE LINE text
  ctx.fillStyle = INK;
  for (let sx = 6; sx < len - 10; sx += 34) {
    ctx.beginPath();
    ctx.moveTo(sx, -6);
    ctx.lineTo(sx + 8, -6);
    ctx.lineTo(sx + 3, 6);
    ctx.lineTo(sx - 5, 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.strokeRect(0, -6, len, 12);

  ctx.fillStyle = INK;
  ctx.font = '900 8px "Russo One", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (let tx = 18; tx < len - 64; tx += 102) {
    ctx.fillText('POLICE LINE', tx, 0.5);
  }
  ctx.restore();
}

function drawTorchFlame(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  time: number,
  phase: number,
  highGfx: boolean
): void {
  const flicker = Math.sin(time * 13 + phase) * 2.5 + Math.cos(time * 21 + phase * 1.7) * 1.4;
  // Wall sconce iron bracket
  ctx.fillStyle = '#2c2627';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.fillRect(tx - 5, ty, 10, 16);
  ctx.strokeRect(tx - 5, ty, 10, 16);
  // Brazier cup
  fillStrokePoly(
    ctx,
    [
      [tx - 11, ty - 2],
      [tx + 11, ty - 2],
      [tx + 7, ty + 6],
      [tx - 7, ty + 6],
    ],
    '#78350f',
    2.2
  );

  // Warm torch halo
  if (highGfx) {
    const grad = ctx.createRadialGradient(tx, ty - 8, 2, tx, ty - 8, 52 + flicker * 2);
    grad.addColorStop(0, 'rgba(251, 191, 36, 0.42)');
    grad.addColorStop(0.55, 'rgba(249, 115, 22, 0.16)');
    grad.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(tx, ty - 8, 52 + flicker * 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Outer orange comic flame
  fillStrokePoly(
    ctx,
    [
      [tx - 8, ty - 1],
      [tx - 6, ty - 13],
      [tx + flicker * 0.5, ty - 24 - Math.abs(flicker)],
      [tx + 6, ty - 12],
      [tx + 8, ty - 1],
    ],
    '#f97316',
    2
  );
  // Inner yellow core
  fillStrokePoly(
    ctx,
    [
      [tx - 4, ty - 2],
      [tx + flicker * 0.35, ty - 15 - Math.abs(flicker) * 0.5],
      [tx + 4, ty - 2],
    ],
    '#fef08a',
    0
  );
}

function drawAnubisGuardianStatue(
  ctx: CanvasRenderingContext2D,
  sx: number,
  baseY: number,
  facingRight: boolean,
  time: number
): void {
  const dir = facingRight ? 1 : -1;
  ctx.save();
  ctx.translate(sx, baseY);

  // Pedestal base
  fillStrokePoly(
    ctx,
    [
      [-28, 0],
      [28, 0],
      [24, -18],
      [-24, -18],
    ],
    '#a37539',
    2.6
  );
  ctx.fillStyle = 'rgba(30, 27, 56, 0.34)';
  ctx.fillRect(6, -16, 18, 15);
  // Gold hieroglyph band on pedestal
  ctx.fillStyle = '#facc15';
  ctx.fillRect(-18, -12, 36, 5);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(-18, -12, 36, 5);

  // Seated obsidian jackal body (Anubis)
  fillStrokePoly(
    ctx,
    [
      [-18, -18],
      [18, -18],
      [14, -66],
      [-14, -66],
    ],
    '#232436',
    2.6
  );
  // Deep purple cel shadow half
  ctx.fillStyle = CEL_SHADOW;
  ctx.fillRect(2, -64, 12, 44);

  // Golden ceremonial pectoral collar
  fillStrokePoly(
    ctx,
    [
      [-15, -62],
      [15, -62],
      [11, -48],
      [-11, -48],
    ],
    '#eab308',
    2.2
  );
  ctx.fillStyle = '#22d3ee';
  ctx.fillRect(-6, -57, 12, 4);

  // Jackal head + snout + tall pointed ears
  fillStrokePoly(
    ctx,
    [
      [-12, -66],
      [12, -66],
      [12 + dir * 9, -76],
      [6, -84],
      [-10, -84],
    ],
    '#1b1d2e',
    2.6
  );
  // Tall Anubis ears
  fillStrokePoly(
    ctx,
    [
      [-10, -82],
      [-5, -104],
      [-1, -83],
    ],
    '#232436',
    2.4
  );
  fillStrokePoly(
    ctx,
    [
      [1, -83],
      [7, -104],
      [10, -82],
    ],
    '#232436',
    2.4
  );
  // Gold ear inner accent
  ctx.fillStyle = '#facc15';
  ctx.fillRect(-7, -96, 2.5, 10);
  ctx.fillRect(5, -96, 2.5, 10);

  // Glowing turquoise guardian eyes
  const eyePulse = 0.72 + Math.sin(time * 4.2 + sx * 0.01) * 0.28;
  ctx.fillStyle = `rgba(34, 211, 238, ${eyePulse})`;
  ctx.beginPath();
  ctx.arc(dir * 5, -75, 2.8, 0, Math.PI * 2);
  ctx.fill();

  // Golden ankh staff beside statue
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(dir * 20, -18);
  ctx.lineTo(dir * 20, -82);
  ctx.stroke();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(dir * 20, -18);
  ctx.lineTo(dir * 20, -82);
  ctx.stroke();
  ctx.restore();
}

function drawFloorHieroglyph(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  variant: number
): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(71, 43, 18, 0.56)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (variant === 0) {
    // Ankh glyph
    ctx.beginPath();
    ctx.ellipse(cx, cy - 8, 5, 7, 0, 0, Math.PI * 2);
    ctx.moveTo(cx, cy - 1);
    ctx.lineTo(cx, cy + 13);
    ctx.moveTo(cx - 8, cy + 3);
    ctx.lineTo(cx + 8, cy + 3);
    ctx.stroke();
  } else if (variant === 1) {
    // Eye of Horus glyph
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy);
    ctx.quadraticCurveTo(cx, cy - 9, cx + 12, cy);
    ctx.quadraticCurveTo(cx, cy + 7, cx - 12, cy);
    ctx.moveTo(cx + 4, cy + 4);
    ctx.lineTo(cx + 9, cy + 11);
    ctx.stroke();
    ctx.fillStyle = 'rgba(71, 43, 18, 0.55)';
    ctx.beginPath();
    ctx.arc(cx, cy - 1, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (variant === 2) {
    // Wavy Nile water & sun disc glyphs
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy - 4);
    ctx.lineTo(cx - 6, cy - 8);
    ctx.lineTo(cx, cy - 4);
    ctx.lineTo(cx + 6, cy - 8);
    ctx.lineTo(cx + 12, cy - 4);
    ctx.moveTo(cx - 12, cy + 4);
    ctx.lineTo(cx - 6, cy);
    ctx.lineTo(cx, cy + 4);
    ctx.lineTo(cx + 6, cy);
    ctx.lineTo(cx + 12, cy + 4);
    ctx.stroke();
  } else {
    // Scarab / stepped temple cartouche
    ctx.strokeRect(cx - 10, cy - 7, 20, 14);
    ctx.beginPath();
    ctx.moveTo(cx - 5, cy - 3);
    ctx.lineTo(cx + 5, cy - 3);
    ctx.moveTo(cx, cy - 3);
    ctx.lineTo(cx, cy + 4);
    ctx.stroke();
  }
  ctx.restore();
}

// ============================================================================
// MAIN FUNCTION: drawCombatArena(ctx, arena, camera, time)
// Three completely distinct 2.5D Streets-of-Rage-4 comic arenas:
//   - 'police'  (Abandoned Police Station)
//   - 'pyramid' (The Pyramid)
//   - 'school'  (The Old School)
// Plus clean Clan War 12v12 fallback.
// ============================================================================
export function drawCombatArena(
  ctx: CanvasRenderingContext2D,
  arena: ArenaState,
  camera: ArenaCameraView,
  time: number
): void {
  const mapId = arena.mapId;
  const w = arena.mapWidth;
  const h = arena.mapHeight;
  const highGfx = camera.highGfx !== false;

  const gx = Math.max(0, camera.viewLeft - 64);
  const gy = Math.max(0, camera.viewTop - 64);
  const gw = Math.min(w, camera.viewRight + 64) - gx;
  const gh = Math.min(h, camera.viewBottom + 64) - gy;

  ctx.save();

  // ==========================================================================
  // BRANCH 1: АРЕНА „ИЗОСТАВЕНА ПОЛИЦИЯ“ (ABANDONED POLICE STATION)
  // ==========================================================================
  if (mapId === 'police') {
    // Outer dark precinct void
    ctx.fillStyle = '#121826';
    ctx.fillRect(camera.viewLeft - 60, camera.viewTop - 60, camera.viewRight - camera.viewLeft + 120, camera.viewBottom - camera.viewTop + 120);

    // 1. Cracked light-grey & blue-grey mosaic lobby tiles
    const tile = 76;
    const startCol = Math.max(0, Math.floor(gx / tile));
    const endCol = Math.min(Math.ceil(w / tile) - 1, Math.ceil((gx + gw) / tile));
    const startRow = Math.max(0, Math.floor(gy / tile));
    const endRow = Math.min(Math.ceil(h / tile) - 1, Math.ceil((gy + gh) / tile));

    for (let r = startRow; r <= endRow; r++) {
      const ty = r * tile;
      const th = Math.min(tile, h - ty);
      for (let c = startCol; c <= endCol; c++) {
        const tx = c * tile;
        const tw = Math.min(tile, w - tx);
        const checker = (r + c) % 2 === 0;
        const n = hash2(c, r, 11);

        // Mosaic tile fill: cracked light grey & cool police blue-grey
        ctx.fillStyle = checker
          ? n > 0.65
            ? '#8c9cb0'
            : '#7f90a6'
          : n > 0.65
          ? '#65778f'
          : '#5a6c85';
        ctx.fillRect(tx, ty, tw, th);

        // Subtle top-left bevel glint + bottom-right grout shadow
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.fillRect(tx + 2, ty + 2, tw - 4, 3);
        ctx.fillStyle = 'rgba(30, 27, 56, 0.16)';
        ctx.fillRect(tx, ty + th - 3, tw, 3);

        // Tile grout seam
        ctx.strokeStyle = 'rgba(17, 17, 24, 0.42)';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(tx, ty, tw, th);

        // Dark stains / oil & water scuffs on select tiles
        if (n < 0.11) {
          ctx.fillStyle = 'rgba(22, 20, 42, 0.34)';
          ctx.beginPath();
          ctx.ellipse(tx + tw * 0.5, ty + th * 0.55, 18 + n * 120, 10 + n * 50, n * 6, 0, Math.PI * 2);
          ctx.fill();
        }

        // Jagged tile cracks
        const crackSeed = hash2(c, r, 23);
        if (crackSeed < 0.24) {
          ctx.strokeStyle = 'rgba(17, 17, 24, 0.72)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(tx + 10 + crackSeed * 40, ty + 8);
          ctx.lineTo(tx + 26 + crackSeed * 35, ty + 34);
          ctx.lineTo(tx + 18 + crackSeed * 50, ty + 62);
          if (crackSeed < 0.12) {
            ctx.moveTo(tx + 26 + crackSeed * 35, ty + 34);
            ctx.lineTo(tx + 56, ty + 46);
          }
          ctx.stroke();
        }

        // Scattered white case papers with printed ink lines
        const paperSeed = hash2(c, r, 37);
        if (paperSeed < 0.15 && r > 1) {
          ctx.save();
          ctx.translate(tx + 18 + paperSeed * 210, ty + 20 + (paperSeed * 190) % 36);
          ctx.rotate((paperSeed - 0.075) * 9);
          ctx.fillStyle = 'rgba(17, 17, 24, 0.28)';
          ctx.fillRect(-7, -9, 17, 21);
          ctx.fillStyle = '#f1f5f9';
          ctx.fillRect(-9, -11, 17, 21);
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.4;
          ctx.strokeRect(-9, -11, 17, 21);
          ctx.fillStyle = '#64748b';
          ctx.fillRect(-6, -6, 11, 2);
          ctx.fillRect(-6, -1, 9, 2);
          ctx.fillRect(-6, 4, 10, 2);
          ctx.restore();
        }

        // Shattered cyan/white glass shards
        const glassSeed = hash2(c, r, 53);
        if (glassSeed < 0.13 && r > 1) {
          const sx = tx + 24 + (glassSeed * 220) % 34;
          const sy = ty + 22 + (glassSeed * 170) % 34;
          fillStrokePoly(
            ctx,
            [
              [sx, sy],
              [sx + 10, sy - 4],
              [sx + 6, sy + 7],
            ],
            'rgba(186, 230, 253, 0.78)',
            1.3
          );
          fillStrokePoly(
            ctx,
            [
              [sx + 12, sy + 5],
              [sx + 18, sy + 2],
              [sx + 16, sy + 10],
            ],
            'rgba(224, 242, 254, 0.72)',
            1.2
          );
        }
      }
    }

    // Police Lobby center precinct floor seal & blue corridor runner stripe
    ctx.strokeStyle = 'rgba(30, 58, 138, 0.42)';
    ctx.lineWidth = 6;
    ctx.strokeRect(180, 180, w - 360, h - 360);

    // Central Precinct Emblem (star shield painted into mosaic lobby floor)
    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.fillStyle = 'rgba(30, 58, 138, 0.24)';
    ctx.beginPath();
    ctx.arc(0, 0, 146, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.46)';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(17, 17, 24, 0.52)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 134, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(226, 232, 240, 0.46)';
    ctx.font = '900 22px "Russo One", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ПОЛИЦЕЙСКО УПРАВЛЕНИЕ', 0, -96);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.48)';
    ctx.font = '900 15px "Russo One", sans-serif';
    ctx.fillText('УЧАСТЪК #04 · ЗАТВОРЕН', 0, 98);
    ctx.restore();

    // Fallen yellow-black "POLICE LINE" crime scene tapes across corridors
    drawPoliceTapeRibbon(ctx, 210, 255, 595, 290);
    drawPoliceTapeRibbon(ctx, 1300, 285, 1690, 245);
    drawPoliceTapeRibbon(ctx, 735, 815, 1145, 795);
    drawPoliceTapeRibbon(ctx, 240, 1595, 620, 1630);
    drawPoliceTapeRibbon(ctx, 1280, 1630, 1660, 1590);

    // 2. NORTH BACK WALL (y: -18..120): Holding Cells, Cracked Blue Walls, Smashed Counters, Flashing Lamp & Evidence Lockers
    if (camera.viewTop < 260) {
      ctx.save();
      ctx.translate(0, 96);
      const wallTop = -114;
      const wallBottom = 24;
      const wallH = wallBottom - wallTop;

      // Base cracked blue precinct masonry wall
      ctx.fillStyle = '#334e73';
      ctx.fillRect(0, wallTop, w, wallH);
      // Darker lower concrete wainscot + cel-shaded shadow band
      ctx.fillStyle = '#243854';
      ctx.fillRect(0, -34, w, 58);
      ctx.fillStyle = 'rgba(30, 27, 56, 0.36)';
      ctx.fillRect(0, wallBottom - 12, w, 12);
      // Blue precinct accent stripe
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(0, -38, w, 6);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.strokeRect(0, wallTop, w, wallH);

      // Wall cracks across panels
      for (let wx = 80; wx < w - 60; wx += 170) {
        if (wx < camera.viewLeft - 220 || wx > camera.viewRight + 220) continue;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(wx, wallTop + 8);
        ctx.lineTo(wx + 14, wallTop + 42);
        ctx.lineTo(wx + 6, wallTop + 76);
        ctx.stroke();
      }

      // Holding cells with BROKEN iron bars on left & right sections of north wall
      for (const cellX of [130, 390, 1340, 1590]) {
        if (cellX + 180 < camera.viewLeft - 80 || cellX > camera.viewRight + 80) continue;
        // Dark cell interior recess
        ctx.fillStyle = '#0d1322';
        ctx.fillRect(cellX, -94, 170, 108);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.strokeRect(cellX, -94, 170, 108);
        // Cell number stencil
        ctx.fillStyle = '#facc15';
        ctx.font = '900 10px "Russo One", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('КИЛИЯ', cellX + 85, -101);
        // Steel bars — with 2 bent/snapped broken bars in the middle!
        for (let b = 0; b <= 8; b++) {
          const bx = cellX + 12 + b * 18.2;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 6;
          ctx.beginPath();
          if (b === 4) {
            // Snapped upper + bent lower bar
            ctx.moveTo(bx, -94);
            ctx.lineTo(bx + 4, -56);
            ctx.moveTo(bx - 10, -24);
            ctx.lineTo(bx, 14);
          } else if (b === 5) {
            // Bent bar outward
            ctx.moveTo(bx, -94);
            ctx.lineTo(bx + 12, -46);
            ctx.lineTo(bx + 4, 14);
          } else {
            ctx.moveTo(bx, -94);
            ctx.lineTo(bx, 14);
          }
          ctx.stroke();
          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = 2.6;
          ctx.stroke();
        }
      }

      // Smashed Evidence Lockers along north wall
      for (const lockX of [640, 1130]) {
        if (lockX + 150 < camera.viewLeft - 80 || lockX > camera.viewRight + 80) continue;
        ctx.fillStyle = '#475569';
        ctx.fillRect(lockX, -96, 136, 110);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.8;
        ctx.strokeRect(lockX, -96, 136, 110);
        for (let k = 0; k < 4; k++) {
          const lx = lockX + 4 + k * 33;
          const brokenDoor = k === 1 || k === 2;
          ctx.fillStyle = brokenDoor ? '#1e293b' : '#64748b';
          ctx.fillRect(lx, -90, 29, 98);
          ctx.strokeRect(lx, -90, 29, 98);
          if (brokenDoor) {
            // Crooked smashed metal door hanging ajar + yellow evidence bag inside
            ctx.fillStyle = '#facc15';
            ctx.fillRect(lx + 6, -34, 14, 16);
            ctx.strokeRect(lx + 6, -34, 14, 16);
            fillStrokePoly(
              ctx,
              [
                [lx, -90],
                [lx + 24, -84],
                [lx + 18, 6],
                [lx - 4, 2],
              ],
              '#7c8ea6',
              2.2
            );
          } else {
            // Louver vents
            ctx.fillStyle = INK;
            ctx.fillRect(lx + 6, -80, 17, 3);
            ctx.fillRect(lx + 6, -73, 17, 3);
            ctx.fillRect(lx + 21, -44, 4, 8);
          }
        }
        ctx.fillStyle = '#f8fafc';
        ctx.font = '900 9px "Russo One", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('ДОКАЗАТЕЛСТВА', lockX + 68, -103);
      }

      // Central Smashed Reception Counter + Broken Flashing Red/Blue Police Lamp
      const cx = w * 0.5;
      if (cx + 180 > camera.viewLeft && cx - 180 < camera.viewRight) {
        // Reception back sign
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(cx - 110, -104, 220, 28);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.6;
        ctx.strokeRect(cx - 110, -104, 220, 28);
        ctx.fillStyle = '#f8fafc';
        ctx.font = '900 13px "Russo One", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('ДЕЖУРНА ЧАСТ · 911', cx, -90);

        // Smashed reception counter with cracked glass window
        ctx.fillStyle = 'rgba(125, 211, 252, 0.25)';
        ctx.fillRect(cx - 120, -70, 240, 44);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.6;
        ctx.strokeRect(cx - 120, -70, 240, 44);
        // Jagged hole in reception glass
        fillStrokePoly(
          ctx,
          [
            [cx - 32, -68],
            [cx + 12, -56],
            [cx + 38, -68],
            [cx + 22, -32],
            [cx - 18, -36],
          ],
          '#0d1322',
          2
        );
        // Counter wooden/steel desk base
        ctx.fillStyle = '#475569';
        ctx.fillRect(cx - 130, -26, 260, 44);
        ctx.fillStyle = '#64748b';
        ctx.fillRect(cx - 134, -30, 268, 12);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.8;
        ctx.strokeRect(cx - 130, -26, 260, 44);
        ctx.strokeRect(cx - 134, -30, 268, 12);

        // Flashing broken BLUE/RED police siren lamp mounted above counter!
        const flashPhase = Math.floor(time * 6.5) % 2 === 0;
        const glitchFlicker = Math.sin(time * 29) > -0.75;
        const lampColor = flashPhase ? '#38bdf8' : '#ef4444';
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(cx - 34, -120, 68, 14);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.strokeRect(cx - 34, -120, 68, 14);
        ctx.fillStyle = flashPhase && glitchFlicker ? '#38bdf8' : '#1e3a8a';
        ctx.fillRect(cx - 30, -118, 28, 10);
        ctx.fillStyle = !flashPhase && glitchFlicker ? '#ef4444' : '#7f1d1d';
        ctx.fillRect(cx + 2, -118, 28, 10);

        // Dynamic light spill onto the police lobby floor!
        if (highGfx && glitchFlicker) {
          const glow = ctx.createRadialGradient(cx, -90, 8, cx, 35, 240);
          glow.addColorStop(0, flashPhase ? 'rgba(56, 189, 248, 0.36)' : 'rgba(239, 68, 68, 0.36)');
          glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(cx, 15, 240, 0, Math.PI * 2);
          ctx.fill();
        }
        // Subtle sparking accent on lamp
        ctx.fillStyle = lampColor;
        ctx.beginPath();
        ctx.arc(cx + (flashPhase ? -16 : 16), -113, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. Left & Right cracked concrete precinct side walls
    ctx.fillStyle = '#293e5c';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    if (camera.viewLeft < 60) {
      ctx.fillRect(-38, -18, 42, h + 34);
      ctx.strokeRect(-38, -18, 42, h + 34);
    }
    if (camera.viewRight > w - 60) {
      ctx.fillRect(w - 4, -18, 42, h + 34);
      ctx.strokeRect(w - 4, -18, 42, h + 34);
    }

    ctx.restore();
    return;
  }

  // ==========================================================================
  // BRANCH 2: АРЕНА „ПИРАМИДАТА“ (THE PYRAMID)
  // ==========================================================================
  if (mapId === 'pyramid') {
    // Deep desert tomb sandstone outer void
    ctx.fillStyle = '#251a10';
    ctx.fillRect(camera.viewLeft - 60, camera.viewTop - 60, camera.viewRight - camera.viewLeft + 120, camera.viewBottom - camera.viewTop + 120);

    // 1. Large sandy & golden-ochre cut limestone floor slabs with carved hieroglyphs & cracks
    const slabW = 112;
    const slabH = 92;
    const startCol = Math.max(0, Math.floor(gx / slabW));
    const endCol = Math.min(Math.ceil(w / slabW) - 1, Math.ceil((gx + gw) / slabW));
    const startRow = Math.max(0, Math.floor(gy / slabH));
    const endRow = Math.min(Math.ceil(h / slabH) - 1, Math.ceil((gy + gh) / slabH));

    for (let r = startRow; r <= endRow; r++) {
      const sy = r * slabH;
      const sh = Math.min(slabH, h - sy);
      const stagger = (r % 2) * (slabW * 0.5);
      for (let c = Math.max(-1, startCol - 1); c <= endCol + 1; c++) {
        const sx = c * slabW + stagger;
        if (sx + slabW <= 0 || sx >= w) continue;
        const drawX = Math.max(0, sx);
        const drawW = Math.min(w, sx + slabW) - drawX;
        if (drawW <= 0) continue;

        const n = hash2(c, r, 71);
        ctx.fillStyle =
          n > 0.72
            ? '#d9b168'
            : n > 0.42
            ? '#cc9d52'
            : n > 0.18
            ? '#be8c42'
            : '#b17e38';
        ctx.fillRect(drawX, sy, drawW, sh);

        // Chiseled sunlit stone lip + cel shadow seam
        ctx.fillStyle = 'rgba(255, 241, 194, 0.16)';
        ctx.fillRect(drawX + 2, sy + 2, drawW - 4, 4);
        ctx.fillStyle = 'rgba(30, 27, 56, 0.2)';
        ctx.fillRect(drawX, sy + sh - 4, drawW, 4);

        ctx.strokeStyle = 'rgba(36, 22, 10, 0.62)';
        ctx.lineWidth = 2;
        ctx.strokeRect(drawX, sy, drawW, sh);

        // Carved ancient hieroglyphs on select sandstone slabs
        const glyphSeed = hash2(c, r, 89);
        if (glyphSeed < 0.22 && drawW > 64) {
          drawFloorHieroglyph(ctx, drawX + drawW * 0.5, sy + sh * 0.5, Math.floor(glyphSeed * 20) % 4);
        }

        // Weathered sandstone cracks
        const crackSeed = hash2(c, r, 103);
        if (crackSeed < 0.25) {
          ctx.strokeStyle = 'rgba(28, 17, 9, 0.7)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(drawX + 14, sy + 12 + crackSeed * 40);
          ctx.lineTo(drawX + drawW * 0.48, sy + sh * 0.52);
          ctx.lineTo(drawX + drawW - 14, sy + sh - 16);
          ctx.stroke();
        }
      }
    }

    // 2. Wind-drifted desert sand piled naturally along the 4 corners & edges
    const sandCorners: ReadonlyArray<readonly [number, number, number, number]> = [
      [0, 0, 320, 240],
      [w, 0, -320, 240],
      [0, h, 340, -250],
      [w, h, -340, -250],
    ];
    for (const [cx, cy, rx, ry] of sandCorners) {
      ctx.fillStyle = 'rgba(235, 198, 122, 0.72)';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + rx, cy);
      ctx.quadraticCurveTo(cx + rx * 0.55, cy + ry * 0.55, cx, cy + ry);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(130, 84, 30, 0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // 3. Glowing Turquoise & Gold Magical Floor Channels radiating from the Central Altar!
    const midX = w * 0.5;
    const midY = h * 0.5;
    const runePulse = 0.72 + Math.sin(time * 3.6) * 0.28;

    const drawMagicChannel = (x1: number, y1: number, x2: number, y2: number) => {
      // Recessed dark stone trough + gold rims
      ctx.strokeStyle = INK;
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = '#ca8a04';
      ctx.lineWidth = 13;
      ctx.stroke();

      ctx.strokeStyle = '#0e4c5c';
      ctx.lineWidth = 9;
      ctx.stroke();

      // Pulsing turquoise energy vein inside channel
      ctx.strokeStyle = `rgba(34, 211, 238, ${runePulse})`;
      ctx.lineWidth = 4.5;
      ctx.stroke();

      if (highGfx) {
        ctx.strokeStyle = `rgba(250, 204, 21, ${runePulse * 0.42})`;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([14, 18]);
        ctx.lineDashOffset = -time * 36;
        ctx.stroke();
        ctx.setLineDash([]);
      }
    };

    // Cardinal magic channels connecting north golden portal & all 4 chambers to central altar
    drawMagicChannel(midX, 120, midX, h - 24);
    drawMagicChannel(24, midY, w - 24, midY);

    // Concentric gilded & turquoise magic rings around Central Ancient Altar
    for (const ringR of [255, 425]) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(midX, midY, ringR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 10;
      ctx.stroke();
      ctx.strokeStyle = `rgba(34, 211, 238, ${0.65 * runePulse})`;
      ctx.lineWidth = 4;
      ctx.stroke();
    }

    // 4. NORTH BACK WALL (y: -30..120): Stepped Stone Blocks, Torches, Ancient Columns, Guardian Statues & Central Golden Portal
    if (camera.viewTop < 260) {
      ctx.save();
      ctx.translate(0, 96);
      const wallTop = -126;
      const wallBottom = 24;
      const wallH = wallBottom - wallTop;

      // Stepped sandstone pyramid masonry backdrop
      ctx.fillStyle = '#9c6e34';
      ctx.fillRect(0, wallTop, w, wallH);
      // Stepped upper frieze courses
      ctx.fillStyle = '#b98744';
      ctx.fillRect(0, wallTop, w, 30);
      ctx.fillStyle = '#875c28';
      ctx.fillRect(0, -44, w, 68);
      // Cel shadow along base of wall
      ctx.fillStyle = 'rgba(30, 27, 56, 0.35)';
      ctx.fillRect(0, wallBottom - 14, w, 14);

      // Gold decorative Egyptian cornice band
      ctx.fillStyle = '#eab308';
      ctx.fillRect(0, -96, w, 9);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.strokeRect(0, wallTop, w, wallH);
      ctx.strokeRect(0, -96, w, 9);

      // Individual massive stepped stone block seams
      for (let bx = 0; bx < w; bx += 120) {
        if (bx + 120 < camera.viewLeft - 100 || bx > camera.viewRight + 100) continue;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(bx, wallTop);
        ctx.lineTo(bx, wallBottom);
        ctx.moveTo(bx, -44);
        ctx.lineTo(bx + 120, -44);
        ctx.stroke();
      }

      // Ancient fluted Egyptian columns along back wall
      for (const colX of [160, 420, 660, 1240, 1480, 1740]) {
        if (colX + 60 < camera.viewLeft - 80 || colX - 60 > camera.viewRight + 80) continue;
        // Column shaft
        ctx.fillStyle = '#cfa056';
        ctx.fillRect(colX - 22, -108, 44, 126);
        ctx.fillStyle = 'rgba(30, 27, 56, 0.32)';
        ctx.fillRect(colX + 6, -108, 16, 126);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.8;
        ctx.strokeRect(colX - 22, -108, 44, 126);
        // Lotus capital
        fillStrokePoly(
          ctx,
          [
            [colX - 30, -122],
            [colX + 30, -122],
            [colX + 22, -102],
            [colX - 22, -102],
          ],
          '#eab308',
          2.6
        );
        // Turquoise ceremonial ring
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(colX - 22, -98, 44, 6);
        ctx.strokeRect(colX - 22, -98, 44, 6);
        // Stone plinth
        ctx.fillStyle = '#8b5e27';
        ctx.fillRect(colX - 28, 10, 56, 14);
        ctx.strokeRect(colX - 28, 10, 56, 14);
      }

      // Flickering Wall Torches mounted between columns
      for (const tx of [290, 540, 745, 1155, 1360, 1610]) {
        if (tx < camera.viewLeft - 80 || tx > camera.viewRight + 80) continue;
        drawTorchFlame(ctx, tx, -52, time, tx * 0.03, highGfx);
      }

      // Central Golden Portal + Flanking Anubis Guardian Statues!
      if (midX + 240 > camera.viewLeft && midX - 240 < camera.viewRight) {
        // Golden Portal stepped gateway surround
        fillStrokePoly(
          ctx,
          [
            [midX - 102, 24],
            [midX + 102, 24],
            [midX + 86, -124],
            [midX - 86, -124],
          ],
          '#ca8a04',
          3
        );
        // Portal winged sun-disc lintel
        ctx.fillStyle = '#facc15';
        ctx.fillRect(midX - 96, -128, 192, 20);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.8;
        ctx.strokeRect(midX - 96, -128, 192, 20);
        // Sun disc emblem
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.arc(midX, -118, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Glowing Turquoise-Gold Inner Portal Gateway
        const pGrad = ctx.createLinearGradient(midX, -104, midX, 20);
        pGrad.addColorStop(0, `rgba(250, 204, 21, ${0.86 * runePulse})`);
        pGrad.addColorStop(0.5, `rgba(34, 211, 238, ${0.82 * runePulse})`);
        pGrad.addColorStop(1, '#083344');
        ctx.fillStyle = pGrad;
        ctx.fillRect(midX - 54, -102, 108, 122);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.strokeRect(midX - 54, -102, 108, 122);

        // Swirling mystic rune arcs inside portal
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(midX, -42, 22 + Math.sin(time * 4) * 3, time, time + Math.PI * 1.4);
        ctx.stroke();

        // Twin Anubis Guardian Statues flanking the Golden Portal
        drawAnubisGuardianStatue(ctx, midX - 138, 22, true, time);
        drawAnubisGuardianStatue(ctx, midX + 138, 22, false, time);
      }
      ctx.restore();
    }

    // 5. Low cracked sandstone side curbs (left & right)
    ctx.fillStyle = '#a37538';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    if (camera.viewLeft < 60) {
      ctx.fillRect(-24, -30, 28, h + 40);
      ctx.strokeRect(-24, -30, 28, h + 40);
    }
    if (camera.viewRight > w - 60) {
      ctx.fillRect(w - 4, -30, 28, h + 40);
      ctx.strokeRect(w - 4, -30, 28, h + 40);
    }

    ctx.restore();
    return;
  }

  // ==========================================================================
  // BRANCH 3: АРЕНА „СТАРОТО УЧИЛИЩЕ“ (THE OLD SCHOOL)
  // ==========================================================================
  if (mapId === 'school') {
    // Outer dark school corridor shadow
    ctx.fillStyle = '#1b1615';
    ctx.fillRect(camera.viewLeft - 60, camera.viewTop - 60, camera.viewRight - camera.viewLeft + 120, camera.viewBottom - camera.viewTop + 120);

    // 1. Worn varnished gymnasium wooden parquet floor planks
    const plankW = 96;
    const plankH = 26;
    const startCol = Math.max(-1, Math.floor(gx / plankW) - 1);
    const endCol = Math.min(Math.ceil(w / plankW) + 1, Math.ceil((gx + gw) / plankW) + 1);
    const startRow = Math.max(0, Math.floor(gy / plankH));
    const endRow = Math.min(Math.ceil(h / plankH) - 1, Math.ceil((gy + gh) / plankH));

    const plankColors = ['#be8346', '#b1743a', '#c99053', '#a36831', '#ba7e42'];
    for (let r = startRow; r <= endRow; r++) {
      const py = r * plankH;
      const ph = Math.min(plankH, h - py);
      const offset = ((r * 37) % 3) * 32;
      for (let c = startCol; c <= endCol; c++) {
        const px = c * plankW - offset;
        if (px + plankW <= 0 || px >= w) continue;
        const drawX = Math.max(0, px);
        const drawW = Math.min(w, px + plankW) - drawX;
        if (drawW <= 0) continue;

        const n = hash2(c, r, 131);
        ctx.fillStyle = plankColors[Math.floor(n * plankColors.length) % plankColors.length];
        ctx.fillRect(drawX, py, drawW, ph);

        // Subtle varnished sheen along upper edge of plank
        ctx.fillStyle = 'rgba(255, 245, 214, 0.11)';
        ctx.fillRect(drawX + 1, py + 1, drawW - 2, 3);

        // Dark plank border seam
        ctx.strokeStyle = 'rgba(42, 24, 12, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(drawX, py, drawW, ph);

        // Worn scuff marks & dust patches
        const wearSeed = hash2(c, r, 149);
        if (wearSeed < 0.08) {
          ctx.fillStyle = 'rgba(226, 216, 198, 0.24)';
          ctx.beginPath();
          ctx.ellipse(drawX + drawW * 0.5, py + ph * 0.5, 20, 7, 0.15, 0, Math.PI * 2);
          ctx.fill();
        }
        // Fallen grey plaster debris chunks near walls/edges
        if (wearSeed > 0.945 && (r < 12 || r > 58 || c < 3 || c > 16)) {
          fillStrokePoly(
            ctx,
            [
              [drawX + 14, py + 8],
              [drawX + 26, py + 6],
              [drawX + 29, py + 16],
              [drawX + 16, py + 18],
            ],
            '#cbd5e1',
            1.4
          );
        }
      }
    }

    // 2. Faded White & Red Basketball + Volleyball Gymnasium Court Lines!
    const midX = w * 0.5;
    const midY = h * 0.5;
    ctx.save();
    // Outer basketball court boundary (faded painted white)
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.56)';
    ctx.lineWidth = 6;
    ctx.strokeRect(210, 210, w - 420, h - 420);

    // Center court red painted jump circle + mid-court divider line
    ctx.fillStyle = 'rgba(185, 28, 28, 0.26)';
    ctx.beginPath();
    ctx.arc(midX, midY, 138, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(220, 38, 38, 0.62)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(210, midY);
    ctx.lineTo(w - 210, midY);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(midX, midY, 138, 0, Math.PI * 2);
    ctx.stroke();

    // Inner white jump-ball circle
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.6)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(midX, midY, 48, 0, Math.PI * 2);
    ctx.stroke();

    // Basketball Free-Throw Keys & 3-Point Arcs (Top & Bottom)
    ctx.fillStyle = 'rgba(185, 28, 28, 0.2)';
    ctx.fillRect(midX - 135, 210, 270, 260);
    ctx.fillRect(midX - 135, h - 470, 270, 260);
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.54)';
    ctx.lineWidth = 5;
    ctx.strokeRect(midX - 135, 210, 270, 260);
    ctx.strokeRect(midX - 135, h - 470, 270, 260);
    // 3-point arcs
    ctx.beginPath();
    ctx.arc(midX, 260, 330, 0.14 * Math.PI, 0.86 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(midX, h - 260, 330, 1.14 * Math.PI, 1.86 * Math.PI);
    ctx.stroke();

    // Secondary faded red Volleyball court inner rectangle & attack lines
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.44)';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(430, 410, w - 860, h - 820);
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.moveTo(430, midY - 190);
    ctx.lineTo(w - 430, midY - 190);
    ctx.moveTo(430, midY + 190);
    ctx.lineTo(w - 430, midY + 190);
    ctx.stroke();
    ctx.setLineDash([]);

    // Faded painted school gym crest text in center
    ctx.fillStyle = 'rgba(254, 243, 199, 0.44)';
    ctx.font = '900 21px "Russo One", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ФИЗКУЛТУРЕН САЛОН', midX, midY - 94);
    ctx.fillStyle = 'rgba(252, 165, 165, 0.46)';
    ctx.font = '900 15px "Russo One", sans-serif';
    ctx.fillText('СТАРОТО УЧИЛИЩЕ', midX, midY + 94);
    ctx.restore();

    // 3. NORTH BACK WALL (y: -28..120): Tall Broken Barred Windows, Bent Lockers, Green Chalkboard & Broken Basketball Backboard!
    if (camera.viewTop < 260) {
      ctx.save();
      ctx.translate(0, 96);
      const wallTop = -124;
      const wallBottom = 24;
      const wallH = wallBottom - wallTop;

      // Peeling pale-cream institutional gym upper plaster + muted teal/grey wainscot lower half
      ctx.fillStyle = '#aeb6bf';
      ctx.fillRect(0, wallTop, w, wallH);
      ctx.fillStyle = '#526575';
      ctx.fillRect(0, -34, w, 58);
      // Exposed cracked brick patches where plaster fell off
      for (const patchX of [100, 740, 1280, 1740]) {
        if (patchX + 80 < camera.viewLeft || patchX > camera.viewRight) continue;
        ctx.fillStyle = '#8b3e33';
        ctx.fillRect(patchX, -76, 54, 30);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(patchX, -76, 54, 30);
        ctx.beginPath();
        ctx.moveTo(patchX, -66);
        ctx.lineTo(patchX + 54, -66);
        ctx.moveTo(patchX, -56);
        ctx.lineTo(patchX + 54, -56);
        ctx.stroke();
      }
      // Red gym wall stripe + cel shadow
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(0, -38, w, 6);
      ctx.fillStyle = 'rgba(30, 27, 56, 0.34)';
      ctx.fillRect(0, wallBottom - 12, w, 12);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.strokeRect(0, wallTop, w, wallH);

      // Tall Broken Barred Windows along upper gym wall + slanted dusty sunbeams
      for (const winX of [165, 425, 1345, 1605]) {
        if (winX + 140 < camera.viewLeft - 100 || winX > camera.viewRight + 100) continue;
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(winX, -112, 132, 70);
        // Pale dusty sky through broken panes
        ctx.fillStyle = '#93c5fd';
        ctx.fillRect(winX + 4, -108, 124, 62);
        // Broken jagged dark gap in upper-right glass
        fillStrokePoly(
          ctx,
          [
            [winX + 68, -108],
            [winX + 128, -108],
            [winX + 128, -68],
            [winX + 90, -78],
          ],
          '#0f172a',
          2
        );
        // Window security iron bars
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        for (let b = 1; b <= 5; b++) {
          const bx = winX + b * 22;
          ctx.beginPath();
          ctx.moveTo(bx, -112);
          ctx.lineTo(bx, -42);
          ctx.stroke();
        }
        ctx.strokeRect(winX, -112, 132, 70);

        // Diagonal dusty sunbeam falling onto gym parquet!
        if (highGfx) {
          fillStrokePoly(
            ctx,
            [
              [winX + 8, -42],
              [winX + 120, -42],
              [winX + 178, 118],
              [winX + 52, 118],
            ],
            'rgba(254, 243, 199, 0.14)',
            0
          );
        }
      }

      // Bent Metal Student Lockers mounted against the back wall
      for (const lockX of [210, 1490]) {
        if (lockX + 180 < camera.viewLeft - 80 || lockX > camera.viewRight + 80) continue;
        for (let k = 0; k < 5; k++) {
          const lx = lockX + k * 34;
          const bent = k === 2 || k === 4;
          ctx.fillStyle = bent ? '#1e3a8a' : '#2563eb';
          ctx.fillRect(lx, -34, 32, 54);
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.4;
          ctx.strokeRect(lx, -34, 32, 54);
          if (bent) {
            // Crooked pried-open locker door
            fillStrokePoly(
              ctx,
              [
                [lx, -34],
                [lx + 26, -28],
                [lx + 20, 22],
                [lx - 4, 18],
              ],
              '#3b82f6',
              2.2
            );
          } else {
            ctx.fillStyle = INK;
            ctx.fillRect(lx + 7, -26, 18, 2.5);
            ctx.fillRect(lx + 7, -20, 18, 2.5);
            ctx.fillRect(lx + 24, -6, 4, 9);
          }
        }
      }

      // Old Green Chalkboard with Chalk Scribbles (left of center hoop)
      const cbX = 630;
      if (cbX + 200 > camera.viewLeft && cbX < camera.viewRight) {
        // Wooden frame
        ctx.fillStyle = '#78350f';
        ctx.fillRect(cbX - 6, -104, 196, 86);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.8;
        ctx.strokeRect(cbX - 6, -104, 196, 86);
        // Dusty dark-green slate surface
        ctx.fillStyle = '#1f4734';
        ctx.fillRect(cbX, -98, 184, 72);
        ctx.strokeRect(cbX, -98, 184, 72);
        // Chalk scribbles (X-O play + equations + SHAMABOND)
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cbX + 18, -76);
        ctx.lineTo(cbX + 28, -66);
        ctx.moveTo(cbX + 28, -76);
        ctx.lineTo(cbX + 18, -66);
        ctx.moveTo(cbX + 26, -70);
        ctx.quadraticCurveTo(cbX + 54, -84, cbX + 76, -64);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cbX + 82, -62, 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(248, 250, 252, 0.8)';
        ctx.font = '700 10px "Russo One", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('2+2=5  SHAMABOND!', cbX + 14, -40);
        // Chalk tray + white chalk stick
        ctx.fillStyle = '#92400e';
        ctx.fillRect(cbX - 8, -22, 200, 8);
        ctx.strokeRect(cbX - 8, -22, 200, 8);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(cbX + 26, -24, 14, 3);
      }

      // Old School Scoreboard / Trophy Bulletin (right of center hoop)
      const sbX = 1090;
      if (sbX + 180 > camera.viewLeft && sbX < camera.viewRight) {
        ctx.fillStyle = '#111827';
        ctx.fillRect(sbX, -104, 168, 76);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.8;
        ctx.strokeRect(sbX, -104, 168, 76);
        ctx.fillStyle = '#ef4444';
        ctx.font = '900 18px "Russo One", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('08 : 00', sbX + 84, -74);
        ctx.fillStyle = '#facc15';
        ctx.font = '900 10px "Russo One", sans-serif';
        ctx.fillText('ДОМАКИНИ   ГОСТИ', sbX + 84, -44);
      }

      // CENTER BROKEN BASKETBALL BACKBOARD & CROOKED RIM!
      if (midX + 110 > camera.viewLeft && midX - 110 < camera.viewRight) {
        // Steel wall support strut
        ctx.fillStyle = '#334155';
        ctx.fillRect(midX - 10, -118, 20, 82);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.6;
        ctx.strokeRect(midX - 10, -118, 20, 82);

        // Cracked Plexiglass Backboard (tilted slightly from impact)
        ctx.save();
        ctx.translate(midX, -66);
        ctx.rotate(-0.07);
        ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
        ctx.fillRect(-58, -36, 116, 72);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.strokeRect(-58, -36, 116, 72);
        // Red shooter's square
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 3.2;
        ctx.strokeRect(-22, -6, 44, 34);
        // Spiderweb shatter cracks on backboard glass
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, 12);
        ctx.lineTo(-42, -24);
        ctx.moveTo(0, 12);
        ctx.lineTo(48, -18);
        ctx.moveTo(0, 12);
        ctx.lineTo(36, 28);
        ctx.moveTo(0, 12);
        ctx.lineTo(-34, 24);
        ctx.stroke();

        // Crooked Bent Orange Rim + Torn Hanging Net!
        ctx.strokeStyle = INK;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.ellipse(3, 28, 22, 8, 0.16, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 3.2;
        ctx.stroke();

        // Torn net strings swaying slightly
        const sway = Math.sin(time * 3.2) * 2;
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-16, 28);
        ctx.lineTo(-10 + sway, 52);
        ctx.moveTo(-6, 33);
        ctx.lineTo(-2 + sway, 48);
        ctx.moveTo(8, 34);
        ctx.lineTo(14 + sway, 56);
        ctx.moveTo(19, 31);
        ctx.lineTo(15 + sway, 46);
        ctx.moveTo(-12 + sway * 0.5, 40);
        ctx.lineTo(12 + sway * 0.5, 42);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    // 4. Left & right gym side baseboards
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    if (camera.viewLeft < 60) {
      ctx.fillRect(-30, -28, 34, h + 38);
      ctx.strokeRect(-30, -28, 34, h + 38);
    }
    if (camera.viewRight > w - 60) {
      ctx.fillRect(w - 4, -28, 34, h + 38);
      ctx.strokeRect(w - 4, -28, 34, h + 38);
    }

    ctx.restore();
    return;
  }

  // ==========================================================================
  // CLAN WAR 12v12 ARENA (Preserved clean tactical styling)
  // ==========================================================================
  ctx.fillStyle = '#212732';
  ctx.fillRect(gx, gy, Math.max(0, gw), Math.max(0, gh));

  const step = 95;
  const startX = Math.max(0, Math.floor(gx / step) * step);
  const endX = Math.min(w, Math.ceil((gx + gw) / step) * step);
  const startY = Math.max(0, Math.floor(gy / step) * step);
  const endY = Math.min(h, Math.ceil((gy + gh) / step) * step);
  ctx.strokeStyle = 'rgba(163, 255, 18, 0.06)';
  ctx.lineWidth = 1;
  for (let x = startX; x <= endX; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, startY);
    ctx.lineTo(x, endY);
    ctx.stroke();
  }
  for (let y = startY; y <= endY; y += step) {
    ctx.beginPath();
    ctx.moveTo(startX, y);
    ctx.lineTo(endX, y);
    ctx.stroke();
  }

  // Blue & Red Clan Bases
  ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.fillRect(40, 120, 560, h - 240);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.strokeRect(40, 120, 560, h - 240);

  ctx.fillStyle = 'rgba(239, 68, 68, 0.14)';
  ctx.fillRect(w - 600, 120, 560, h - 240);
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 4;
  ctx.strokeRect(w - 600, 120, 560, h - 240);

  const bridges: ReadonlyArray<readonly [number, number, number, number]> = [
    [920, 190, 1360, 200],
    [920, 770, 1360, 260],
    [920, 1410, 1360, 200],
  ];
  for (const [bx, by, bw, bh] of bridges) {
    ctx.fillStyle = '#334155';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.34)';
    ctx.setLineDash([18, 14]);
    ctx.beginPath();
    ctx.moveTo(bx + 20, by + bh / 2);
    ctx.lineTo(bx + bw - 20, by + bh / 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.font = '900 32px "Russo One", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(56, 189, 248, 0.42)';
  ctx.fillText('СИНЯ БАЗА', 320, h / 2);
  ctx.fillStyle = 'rgba(239, 68, 68, 0.42)';
  ctx.fillText('ЧЕРВЕНА БАЗА', w - 320, h / 2);

  ctx.strokeStyle = '#a3ff12';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, w - 6, h - 6);
  ctx.restore();
}

// ============================================================================
// FOREGROUND LOW FRONT BARRIER (drawn cleanly after Y-sorted actors so heroes
// fighting near the south boundary are NEVER hidden!)
// ============================================================================
export function drawCombatArenaFrontBarrier(
  ctx: CanvasRenderingContext2D,
  arena: ArenaState,
  camera: ArenaCameraView,
  _time: number
): void {
  const w = arena.mapWidth;
  const h = arena.mapHeight;
  if (camera.viewBottom < h - 40) return;

  const left = Math.max(0, Math.floor(camera.viewLeft - 60));
  const right = Math.min(w, Math.ceil(camera.viewRight + 60));
  if (right <= left) return;

  ctx.save();
  if (arena.mapId === 'police') {
    // Low semi-transparent police riot barrier so heroes stay 100% visible!
    ctx.fillStyle = 'rgba(125, 211, 252, 0.24)';
    ctx.fillRect(left, h - 18, right - left, 22);
    ctx.strokeStyle = 'rgba(17, 17, 24, 0.72)';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(left, h - 18, right - left, 22);
    // Low yellow-black hazard top rail
    ctx.fillStyle = 'rgba(250, 204, 21, 0.62)';
    ctx.fillRect(left, h - 18, right - left, 5);
    const startPost = Math.floor(left / 140) * 140;
    for (let px = startPost; px <= right; px += 140) {
      ctx.fillStyle = 'rgba(30, 41, 59, 0.78)';
      ctx.fillRect(px - 5, h - 22, 10, 28);
      ctx.strokeRect(px - 5, h - 22, 10, 28);
    }
  } else if (arena.mapId === 'pyramid') {
    // Low cracked sandstone curb along south border
    ctx.fillStyle = '#b4823d';
    ctx.fillRect(left, h - 12, right - left, 20);
    ctx.fillStyle = '#d4a860';
    ctx.fillRect(left, h - 12, right - left, 6);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.strokeRect(left, h - 12, right - left, 20);
    const startBlock = Math.floor(left / 110) * 110;
    for (let bx = startBlock; bx <= right; bx += 110) {
      ctx.beginPath();
      ctx.moveTo(bx, h - 12);
      ctx.lineTo(bx, h + 8);
      ctx.stroke();
    }
  } else if (arena.mapId === 'school') {
    // Low semi-transparent wooden/steel gymnasium floor rail
    ctx.fillStyle = 'rgba(51, 65, 85, 0.56)';
    ctx.fillRect(left, h - 14, right - left, 18);
    ctx.fillStyle = 'rgba(220, 38, 38, 0.65)';
    ctx.fillRect(left, h - 14, right - left, 4);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(left, h - 14, right - left, 18);
  }
  ctx.restore();
}

// ============================================================================
// Y-SORTED 2.5D COMIC ARENA PROPS (Streets of Rage 4: bold #111118 outlines,
// hard #1e1b38 cel-shading, contact shadows, strict collision footprint match!)
// ============================================================================
export function drawCombatArenaProp(
  ctx: CanvasRenderingContext2D,
  ob: ArenaObstacle,
  mapId: CombatMapId,
  time: number,
  highGfx: boolean
): void {
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.lineJoin = 'round';
  const flash = ob.hitFlash > 0;

  // Chasm (Clan War)
  if (ob.kind === 'chasm') {
    ctx.fillStyle = '#070a10';
    ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 8]);
    ctx.strokeRect(ob.x + 2, ob.y + 2, ob.w - 4, ob.h - 4);
    ctx.setLineDash([]);
    ctx.restore();
    return;
  }

  // Ground contact shadow beneath every 2.5D prop
  if (highGfx && ob.kind !== 'cell_bars') {
    ctx.fillStyle = 'rgba(18, 16, 38, 0.36)';
    ctx.beginPath();
    ctx.roundRect(ob.x + 6, ob.y + 7, ob.w + 3, ob.h + 2, 5);
    ctx.fill();
  }

  // --------------------------------------------------------------------------
  // POLICE ARENA PROPS
  // --------------------------------------------------------------------------
  if (ob.kind === 'cell_bars') {
    // 2.5D Holding-cell iron bars (transparent gaps -> bullets pass through!)
    const horiz = ob.w >= ob.h;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.fillRect(ob.x, ob.y - 22, ob.w, ob.h + 22);
    // Steel bottom & top beams
    ctx.fillStyle = '#64748b';
    ctx.fillRect(ob.x, ob.y + ob.h - 6, ob.w, 6);
    ctx.strokeRect(ob.x, ob.y + ob.h - 6, ob.w, 6);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(ob.x, ob.y - 24, ob.w, 7);
    ctx.strokeRect(ob.x, ob.y - 24, ob.w, 7);

    if (horiz) {
      const count = Math.max(5, Math.floor(ob.w / 18));
      const step = ob.w / count;
      for (let i = 0; i <= count; i++) {
        const bx = ob.x + i * step - 2.5;
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(bx, ob.y - 20, 5, ob.h + 16);
        ctx.strokeRect(bx, ob.y - 20, 5, ob.h + 16);
      }
    } else {
      const count = Math.max(5, Math.floor(ob.h / 20));
      const step = ob.h / count;
      for (let i = 0; i <= count; i++) {
        const by = ob.y + i * step - 2;
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(ob.x + 4, by - 20, ob.w - 8, 22);
        ctx.strokeRect(ob.x + 4, by - 20, ob.w - 8, 22);
      }
    }
    ctx.restore();
    return;
  }

  if (ob.kind === 'police_car') {
    // 2.5D Comic Abandoned Police Cruiser with windshield, stripes & flashing red/blue lightbar
    const cx = ob.x;
    const cy = ob.y - 16;
    const cw = ob.w;
    const ch = ob.h + 10;

    // Tires
    ctx.fillStyle = '#0f172a';
    for (const [tx, ty] of [
      [cx + 18, cy + ch - 8],
      [cx + cw - 40, cy + ch - 8],
    ]) {
      ctx.fillRect(tx, ty, 22, 12);
      ctx.strokeRect(tx, ty, 22, 12);
    }

    // Main navy body shell
    ctx.fillStyle = '#1e2d45';
    ctx.beginPath();
    ctx.roundRect(cx, cy, cw, ch - 4, 10);
    ctx.fill();
    ctx.stroke();

    // Cel-shaded lower side body panel
    ctx.fillStyle = CEL_SHADOW;
    ctx.fillRect(cx + 4, cy + ch - 20, cw - 8, 14);

    // Classic white center roof & doors
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(cx + cw * 0.25, cy + 2, cw * 0.48, ch - 8);
    ctx.strokeRect(cx + cw * 0.25, cy + 2, cw * 0.48, ch - 8);

    // Tinted front & rear windshields with diagonal comic glass glare
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(cx + cw * 0.16, cy + 8, cw * 0.12, ch - 26);
    ctx.strokeRect(cx + cw * 0.16, cy + 8, cw * 0.12, ch - 26);
    ctx.fillRect(cx + cw * 0.71, cy + 8, cw * 0.12, ch - 26);
    ctx.strokeRect(cx + cw * 0.71, cy + 8, cw * 0.12, ch - 26);

    // Bold "POLICE" roof stencil
    ctx.fillStyle = '#1e3a8a';
    ctx.font = '900 10px "Russo One", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('POLICE', cx + cw * 0.49, cy + ch * 0.56);

    // Flashing red/blue roof lightbar
    const blink = Math.floor(time * 5.5) % 2 === 0;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(cx + cw * 0.36, cy + 10, cw * 0.26, 13);
    ctx.strokeRect(cx + cw * 0.36, cy + 10, cw * 0.26, 13);
    ctx.fillStyle = blink ? '#38bdf8' : '#1e3a8a';
    ctx.fillRect(cx + cw * 0.37, cy + 12, cw * 0.11, 9);
    ctx.fillStyle = blink ? '#7f1d1d' : '#ef4444';
    ctx.fillRect(cx + cw * 0.5, cy + 12, cw * 0.11, 9);

    ctx.restore();
    return;
  }

  if (ob.kind === 'metal_desk') {
    // Overturned Police Desk (обърнато полицейско бюро) with drawers & spilled papers
    // Front overturned underside
    ctx.fillStyle = flash ? '#ffffff' : '#3d4f66';
    ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
    ctx.fillStyle = 'rgba(30, 27, 56, 0.38)';
    ctx.fillRect(ob.x + ob.w * 0.66, ob.y, ob.w * 0.34, ob.h);
    ctx.strokeRect(ob.x, ob.y, ob.w, ob.h);

    // Tilted top slab of overturned desk
    ctx.fillStyle = flash ? '#ffffff' : '#647994';
    ctx.fillRect(ob.x - 2, ob.y - 16, ob.w + 4, ob.h - 4);
    ctx.strokeRect(ob.x - 2, ob.y - 16, ob.w + 4, ob.h - 4);

    // Steel desk drawers + chrome pulls + sticking-out metal legs
    ctx.fillStyle = '#475569';
    ctx.fillRect(ob.x + 8, ob.y - 10, 30, ob.h - 16);
    ctx.strokeRect(ob.x + 8, ob.y - 10, 30, ob.h - 16);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(ob.x + 17, ob.y + 4, 12, 3);
    ctx.fillRect(ob.x + ob.w - 18, ob.y - 22, 6, 10);
    ctx.strokeRect(ob.x + ob.w - 18, ob.y - 22, 6, 10);

    // Spilled white case paper on desk corner
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(ob.x + 48, ob.y - 11, 18, 12);
    ctx.strokeRect(ob.x + 48, ob.y - 11, 18, 12);
    ctx.restore();
    return;
  }

  if (ob.kind === 'file_box') {
    // Metal Evidence / Filing Cabinet (метален шкаф за досиета)
    ctx.fillStyle = flash ? '#ffffff' : '#4a5c73';
    ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
    ctx.strokeRect(ob.x, ob.y, ob.w, ob.h);

    // Extruded steel cabinet top
    ctx.fillStyle = flash ? '#ffffff' : '#6c8099';
    ctx.fillRect(ob.x, ob.y - 18, ob.w, ob.h);
    ctx.fillStyle = 'rgba(30, 27, 56, 0.34)';
    ctx.fillRect(ob.x + ob.w * 0.68, ob.y - 18, ob.w * 0.32, ob.h);
    ctx.strokeRect(ob.x, ob.y - 18, ob.w, ob.h);

    // Two drawer seams + yellow evidence label tag + handle
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ob.x + 4, ob.y + ob.h * 0.5);
    ctx.lineTo(ob.x + ob.w - 4, ob.y + ob.h * 0.5);
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(ob.x + ob.w * 0.5 - 8, ob.y + 6, 16, 6);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(ob.x + ob.w * 0.5 - 6, ob.y + ob.h * 0.5 + 8, 12, 4);
    ctx.restore();
    return;
  }

  if (ob.kind === 'glass_case') {
    // Shattered Evidence Glass Display Case
    ctx.fillStyle = flash ? '#ffffff' : '#334155';
    ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
    ctx.strokeRect(ob.x, ob.y, ob.w, ob.h);
    ctx.fillStyle = flash ? '#ffffff' : 'rgba(125, 211, 252, 0.54)';
    ctx.fillRect(ob.x, ob.y - 16, ob.w, ob.h + 6);
    ctx.strokeRect(ob.x, ob.y - 16, ob.w, ob.h + 6);
    // Specular comic glass glare + crack
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    fillStrokePoly(
      ctx,
      [
        [ob.x + 8, ob.y - 12],
        [ob.x + 22, ob.y - 12],
        [ob.x + 12, ob.y + ob.h - 14],
        [ob.x + 4, ob.y + ob.h - 14],
      ],
      'rgba(255, 255, 255, 0.45)',
      0
    );
    ctx.restore();
    return;
  }

  if (ob.kind === 'wood_divider') {
    // Cracked Precinct Wooden Partition
    ctx.fillStyle = flash ? '#ffffff' : '#6c3b1e';
    ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
    ctx.strokeRect(ob.x, ob.y, ob.w, ob.h);
    ctx.fillStyle = flash ? '#ffffff' : '#96542c';
    ctx.fillRect(ob.x, ob.y - 14, ob.w, ob.h);
    ctx.strokeRect(ob.x, ob.y - 14, ob.w, ob.h);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(ob.x + 3, ob.y - 11, Math.max(4, ob.w - 6), 4);
    ctx.restore();
    return;
  }

  // --------------------------------------------------------------------------
  // PYRAMID ARENA PROPS
  // --------------------------------------------------------------------------
  if (ob.kind === 'ancient_altar') {
    // Monumental Stepped Golden-Obsidian Pyramid Altar with pulsing turquoise core!
    const pulse = 0.72 + Math.sin(time * 4.2) * 0.28;
    // Lower sandstone step
    ctx.fillStyle = '#9a682a';
    ctx.fillRect(ob.x, ob.y - 14, ob.w, ob.h + 14);
    ctx.fillStyle = 'rgba(30, 27, 56, 0.34)';
    ctx.fillRect(ob.x + ob.w * 0.68, ob.y - 14, ob.w * 0.32, ob.h + 14);
    ctx.strokeRect(ob.x, ob.y - 14, ob.w, ob.h + 14);

    // Middle gilded step
    ctx.fillStyle = '#ca8a04';
    ctx.fillRect(ob.x + 12, ob.y - 26, ob.w - 24, ob.h - 4);
    ctx.strokeRect(ob.x + 12, ob.y - 26, ob.w - 24, ob.h - 4);

    // Upper dark obsidian altar slab
    ctx.fillStyle = '#1e2033';
    ctx.fillRect(ob.x + 24, ob.y - 34, ob.w - 48, ob.h - 28);
    ctx.strokeRect(ob.x + 24, ob.y - 34, ob.w - 48, ob.h - 28);

    // Pulsing turquoise-gold magic rune crystal core
    const acx = ob.x + ob.w * 0.5;
    const acy = ob.y + ob.h * 0.5 - 32;
    if (highGfx) {
      ctx.fillStyle = `rgba(34, 211, 238, ${0.32 * pulse})`;
      ctx.beginPath();
      ctx.arc(acx, acy, 32, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.arc(acx, acy, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(acx - 4, acy - 4, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (ob.kind === 'sarcophagus') {
    // 2.5D Stone & Gold Pharaoh Sarcophagus (каменен саркофаг)
    ctx.fillStyle = flash ? '#ffffff' : '#9c6c2d';
    ctx.beginPath();
    ctx.roundRect(ob.x, ob.y - 2, ob.w, ob.h + 2, 7);
    ctx.fill();
    ctx.stroke();

    // Sculpted gilded lid
    ctx.fillStyle = flash ? '#ffffff' : '#d99b32';
    ctx.beginPath();
    ctx.roundRect(ob.x + 2, ob.y - 16, ob.w - 4, ob.h, 7);
    ctx.fill();
    ctx.stroke();

    // Pharaoh headdress stripes (obsidian & gold) + turquoise inlay
    ctx.fillStyle = '#1e2236';
    ctx.fillRect(ob.x + 10, ob.y - 10, 22, ob.h - 14);
    ctx.strokeRect(ob.x + 10, ob.y - 10, 22, ob.h - 14);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(ob.x + 14, ob.y - 6, 14, 5);
    ctx.fillRect(ob.x + 14, ob.y + 4, 14, 5);

    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(ob.x + 38, ob.y - 6, ob.w - 50, ob.h - 22);
    ctx.strokeRect(ob.x + 38, ob.y - 6, ob.w - 50, ob.h - 22);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(ob.x + 44, ob.y, ob.w - 62, 4);
    ctx.restore();
    return;
  }

  if (ob.kind === 'hieroglyph_pillar') {
    // Broken Ancient Egyptian Column (счупена древна колона)
    ctx.fillStyle = flash ? '#ffffff' : '#9e7236';
    ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
    ctx.fillStyle = 'rgba(30, 27, 56, 0.34)';
    ctx.fillRect(ob.x + ob.w * 0.65, ob.y, ob.w * 0.35, ob.h);
    ctx.strokeRect(ob.x, ob.y, ob.w, ob.h);

    // Tall fractured column shaft with jagged broken top
    fillStrokePoly(
      ctx,
      [
        [ob.x + 4, ob.y + ob.h - 10],
        [ob.x + ob.w - 4, ob.y + ob.h - 10],
        [ob.x + ob.w - 4, ob.y - 24],
        [ob.x + ob.w * 0.68, ob.y - 34],
        [ob.x + ob.w * 0.42, ob.y - 22],
        [ob.x + ob.w * 0.22, ob.y - 32],
        [ob.x + 4, ob.y - 20],
      ],
      flash ? '#ffffff' : '#d2a256',
      2.6
    );
    // Carved gold & turquoise hieroglyph band
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(ob.x + 8, ob.y - 8, ob.w - 16, 7);
    ctx.strokeRect(ob.x + 8, ob.y - 8, ob.w - 16, 7);
    ctx.fillStyle = '#451a03';
    ctx.fillRect(ob.x + 14, ob.y + 6, ob.w - 28, 5);
    ctx.fillRect(ob.x + 18, ob.y + 16, ob.w - 36, 5);
    ctx.restore();
    return;
  }

  if (ob.kind === 'clay_jar') {
    // Terracotta Egyptian Amphora (глинена амфора) with twin handles & painted ochre rim
    const cx = ob.x + ob.w * 0.5;
    const cy = ob.y + ob.h * 0.5 - 6;
    // Twin curved handles
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx - ob.w * 0.34, cy - 8, 8, Math.PI * 0.5, Math.PI * 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + ob.w * 0.34, cy - 8, 8, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();

    // Terracotta vessel belly
    ctx.fillStyle = flash ? '#ffffff' : '#c25e26';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(cx, cy, ob.w * 0.44, ob.h * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cel shadow crescent + decorative gold/black ceramic stripe
    ctx.fillStyle = '#facc15';
    ctx.fillRect(cx - ob.w * 0.38, cy - 3, ob.w * 0.76, 6);
    ctx.strokeRect(cx - ob.w * 0.38, cy - 3, ob.w * 0.76, 6);

    // Narrow amphora neck & mouth
    ctx.fillStyle = '#8c3c16';
    ctx.beginPath();
    ctx.ellipse(cx, cy - ob.h * 0.44, ob.w * 0.24, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (ob.kind === 'stone_wall') {
    // Heavy Ancient Sandstone Ruin Block Wall
    ctx.fillStyle = flash ? '#ffffff' : '#946c37';
    ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
    ctx.strokeRect(ob.x, ob.y, ob.w, ob.h);

    ctx.fillStyle = flash ? '#ffffff' : '#c89b56';
    ctx.fillRect(ob.x, ob.y - 24, ob.w, ob.h);
    ctx.fillStyle = 'rgba(30, 27, 56, 0.3)';
    ctx.fillRect(ob.x + ob.w * 0.7, ob.y - 24, ob.w * 0.3, ob.h);
    ctx.strokeRect(ob.x, ob.y - 24, ob.w, ob.h);

    // Carved block seams & gold border trim
    ctx.fillStyle = '#eab308';
    ctx.fillRect(ob.x + 4, ob.y - 20, ob.w - 8, 5);
    ctx.restore();
    return;
  }

  // --------------------------------------------------------------------------
  // OLD SCHOOL ARENA PROPS
  // --------------------------------------------------------------------------
  if (ob.kind === 'school_desk') {
    // Overturned Classroom Student Desk (обърнат ученически чин)
    // Tubular steel underside frame
    ctx.fillStyle = flash ? '#ffffff' : '#475569';
    ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
    ctx.strokeRect(ob.x, ob.y, ob.w, ob.h);

    // Scratched honey-wood desk tabletop tilted into cover
    ctx.fillStyle = flash ? '#ffffff' : '#b87634';
    ctx.fillRect(ob.x - 2, ob.y - 16, ob.w + 4, ob.h - 2);
    ctx.fillStyle = 'rgba(30, 27, 56, 0.28)';
    ctx.fillRect(ob.x + ob.w * 0.68, ob.y - 16, ob.w * 0.32, ob.h - 2);
    ctx.strokeRect(ob.x - 2, ob.y - 16, ob.w + 4, ob.h - 2);

    // Protruding metal desk legs on top + taped-down notebook
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(ob.x + 8, ob.y - 24, 6, 10);
    ctx.strokeRect(ob.x + 8, ob.y - 24, 6, 10);
    ctx.fillRect(ob.x + ob.w - 14, ob.y - 24, 6, 10);
    ctx.strokeRect(ob.x + ob.w - 14, ob.y - 24, 6, 10);
    // Open notebook & pencil detail
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(ob.x + 26, ob.y - 10, 24, 16);
    ctx.strokeRect(ob.x + 26, ob.y - 10, 24, 16);
    ctx.restore();
    return;
  }

  if (ob.kind === 'pillar') {
    // Gymnasium Vaulting Horse & Blue Crash Mat (гимнастическа коза / дюшек)
    // Stitched blue padded gym landing mat base
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.roundRect(ob.x - 4, ob.y - 2, ob.w + 8, ob.h + 6, 6);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(ob.x, ob.y + 2, ob.w, ob.h - 2);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;

    // Angled wooden legs of gymnastics vaulting horse
    ctx.fillStyle = '#92400e';
    ctx.fillRect(ob.x + 8, ob.y - 10, 9, ob.h * 0.6);
    ctx.strokeRect(ob.x + 8, ob.y - 10, 9, ob.h * 0.6);
    ctx.fillRect(ob.x + ob.w - 17, ob.y - 10, 9, ob.h * 0.6);
    ctx.strokeRect(ob.x + ob.w - 17, ob.y - 10, 9, ob.h * 0.6);

    // Padded leather pommel vault body
    ctx.fillStyle = '#a15a2a';
    ctx.beginPath();
    ctx.roundRect(ob.x + 4, ob.y - 26, ob.w - 8, 28, 8);
    ctx.fill();
    ctx.stroke();
    // Stitched saddle highlight
    ctx.fillStyle = '#d98c4a';
    ctx.fillRect(ob.x + 12, ob.y - 22, ob.w - 24, 7);
    ctx.restore();
    return;
  }

  if (ob.kind === 'school_locker') {
    // Dented Metal Student Lockers (метални ученически шкафчета)
    ctx.fillStyle = flash ? '#ffffff' : '#1e40af';
    ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
    ctx.strokeRect(ob.x, ob.y, ob.w, ob.h);

    ctx.fillStyle = flash ? '#ffffff' : '#3b82f6';
    ctx.fillRect(ob.x, ob.y - 20, ob.w, ob.h);
    ctx.fillStyle = 'rgba(30, 27, 56, 0.34)';
    ctx.fillRect(ob.x + ob.w * 0.68, ob.y - 20, ob.w * 0.32, ob.h);
    ctx.strokeRect(ob.x, ob.y - 20, ob.w, ob.h);

    // Individual locker door dividers + vents + padlocks
    const horiz = ob.w >= ob.h;
    if (horiz) {
      const cols = Math.max(2, Math.floor(ob.w / 34));
      const cw = ob.w / cols;
      for (let i = 0; i < cols; i++) {
        const lx = ob.x + i * cw;
        ctx.strokeRect(lx, ob.y - 20, cw, ob.h);
        ctx.fillStyle = INK;
        ctx.fillRect(lx + 6, ob.y - 13, cw - 12, 3);
        ctx.fillRect(lx + 6, ob.y - 7, cw - 12, 3);
      }
    } else {
      const rows = Math.max(2, Math.floor(ob.h / 38));
      const rh = ob.h / rows;
      for (let i = 0; i < rows; i++) {
        const ly = ob.y - 20 + i * rh;
        ctx.strokeRect(ob.x, ly, ob.w, rh);
        ctx.fillStyle = INK;
        ctx.fillRect(ob.x + 7, ly + 8, ob.w - 14, 3);
      }
    }
    ctx.restore();
    return;
  }

  if (ob.kind === 'wood_chair') {
    // Overturned Classroom Chair / Folded Gym Mat Stack
    ctx.fillStyle = flash ? '#ffffff' : '#9a3412';
    ctx.beginPath();
    ctx.roundRect(ob.x + 2, ob.y - 4, ob.w - 4, ob.h, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = flash ? '#ffffff' : '#d97706';
    ctx.beginPath();
    ctx.roundRect(ob.x + 4, ob.y - 16, ob.w - 8, ob.h - 8, 5);
    ctx.fill();
    ctx.stroke();
    // Tubular steel legs sticking out
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(ob.x + 6, ob.y - 22, 5, 8);
    ctx.strokeRect(ob.x + 6, ob.y - 22, 5, 8);
    ctx.fillRect(ob.x + ob.w - 11, ob.y - 22, 5, 8);
    ctx.strokeRect(ob.x + ob.w - 11, ob.y - 22, 5, 8);
    ctx.restore();
    return;
  }

  // --------------------------------------------------------------------------
  // CONCRETE BARRIERS (`wall` on police/school) & CLAN WAR BUNKERS/BARRICADES
  // --------------------------------------------------------------------------
  if (ob.kind === 'wall' && mapId === 'police') {
    // Concrete Jersey Tactical Barrier (бетонна бариера)
    ctx.fillStyle = flash ? '#ffffff' : '#5b6472';
    ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
    ctx.strokeRect(ob.x, ob.y, ob.w, ob.h);
    ctx.fillStyle = flash ? '#ffffff' : '#828d9e';
    ctx.fillRect(ob.x + 4, ob.y - 24, ob.w - 8, ob.h - 2);
    ctx.fillStyle = 'rgba(30, 27, 56, 0.34)';
    ctx.fillRect(ob.x + ob.w * 0.72, ob.y - 24, ob.w * 0.25, ob.h - 2);
    ctx.strokeRect(ob.x + 4, ob.y - 24, ob.w - 8, ob.h - 2);
    // Yellow-black hazard corner warning stripes on concrete barrier
    ctx.fillStyle = '#facc15';
    ctx.fillRect(ob.x + 8, ob.y - 20, 26, 8);
    ctx.fillRect(ob.x + ob.w - 34, ob.y - 20, 26, 8);
    ctx.strokeRect(ob.x + 8, ob.y - 20, 26, 8);
    ctx.strokeRect(ob.x + ob.w - 34, ob.y - 20, 26, 8);
    ctx.restore();
    return;
  }

  if (ob.kind === 'wall' && mapId === 'school') {
    // Gym Wall Divider with Red Safety Padding Mat
    ctx.fillStyle = flash ? '#ffffff' : '#991b1b';
    ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
    ctx.strokeRect(ob.x, ob.y, ob.w, ob.h);
    ctx.fillStyle = flash ? '#ffffff' : '#cbd5e1';
    ctx.fillRect(ob.x, ob.y - 24, ob.w, ob.h);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(ob.x + 3, ob.y - 10, ob.w - 6, 10);
    ctx.strokeRect(ob.x, ob.y - 24, ob.w, ob.h);
    ctx.restore();
    return;
  }

  // Fallback for Clan War `bunker` & `barricade`
  const isBarricade = ob.kind === 'barricade';
  const extrude = isBarricade ? 14 : 26;
  ctx.fillStyle = flash ? '#ffffff' : isBarricade ? '#92400e' : '#1e293b';
  ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
  ctx.strokeRect(ob.x, ob.y, ob.w, ob.h);
  ctx.fillStyle = flash ? '#ffffff' : isBarricade ? '#d97706' : '#334155';
  ctx.fillRect(ob.x, ob.y - extrude, ob.w, ob.h);
  ctx.strokeRect(ob.x, ob.y - extrude, ob.w, ob.h);
  if (isBarricade) {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(ob.x + 4, ob.y - extrude + 4, ob.w - 8, 5);
  }
  ctx.restore();
}
