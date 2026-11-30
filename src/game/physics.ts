// ============================================================================
// MODULE: PHYSICS — dt-clamp, Smooth Inertia, Knockback Decay, Turbo Lanes,
//                   3-Ray AI Feeler Steering & Camera Look-Ahead
// ============================================================================

import { ArenaObstacle } from './combat';
import { CONFIG } from './config';

export interface KnockbackState {
  knockbackVx: number;
  knockbackVy: number;
}

export interface RoadRect {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TurboLaneRect {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  dirX: number; // +1 right, -1 left, 0 vertical
  dirY: number; // +1 down, -1 up, 0 horizontal
  minTier: 1 | 2 | 3;
}

const OX = CONFIG.PLAZA_OFFSET_X;
const OY = CONFIG.PLAZA_OFFSET_Y;

/**
 * Exact paved asphalt road & boulevard geometry matching Renderer.drawCityGround.
 * Turbo lanes are strictly validated to lie 100% inside these road rects and never
 * touch any building, house plot, yard, crosswalk obstacle, or fountain.
 */
export const CITY_ROAD_RECTS: RoadRect[] = [
  // Perimeter Metropolis Avenue (Times Square 4-sided traffic loop)
  { id: 'ave_north', x: 260 + OX, y: 295 + OY, w: 1880, h: 96 },
  { id: 'ave_south', x: 260 + OX, y: 1450 + OY, w: 1880, h: 96 },
  { id: 'ave_west', x: 260 + OX, y: 295 + OY, w: 118, h: 1250 },
  { id: 'ave_east', x: 2020 + OX, y: 295 + OY, w: 118, h: 1250 },
  // Main Arterial Boulevards (only unobstructed road segments outside Plaza & Residential plots)
  { id: 'blvd_north', x: 3410, y: 1020, w: 180, h: 1835 },
  { id: 'blvd_south', x: 3410, y: 4106, w: 180, h: 1874 },
  { id: 'blvd_west_industrial', x: 1020, y: 3410, w: 1540, h: 180 },
  // Tier 2 North Highway (southern lane strictly clear of Tier 2 north house plots at y: 320..475)
  { id: 'highway_north_t2', x: 1000, y: 460, w: 5200, h: 120 },
  // Tier 3 West Old Airport Runway
  { id: 'runway_west_t3', x: 360, y: 1200, w: 360, h: 5200 },
];

export interface ObstacleBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

function rectsOverlap(a: ObstacleBox, b: ObstacleBox): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** True only if `lane` is 100% contained inside at least one paved asphalt road rect */
export function isTurboLaneOnPavedRoad(lane: TurboLaneRect, roads: RoadRect[] = CITY_ROAD_RECTS): boolean {
  return roads.some(
    (r) =>
      lane.x >= r.x &&
      lane.y >= r.y &&
      lane.x + lane.w <= r.x + r.w &&
      lane.y + lane.h <= r.y + r.h
  );
}

/**
 * Collects every forbidden city footprint (buildings, all 34 house plots + yards,
 * graffiti walls, and the central fountain) with safety margins.
 */
export function collectCityNoTurboZones(
  plots?: Array<{ x: number; y: number; w: number; h: number }>
): ObstacleBox[] {
  const zones: ObstacleBox[] = [];

  // 1. All interactive buildings + roof/facade overhang & sidewalk clearance
  for (const b of CONFIG.BUILDINGS) {
    zones.push({
      x: b.x - 20,
      y: b.y - Math.max(24, b.facadeH * 0.5),
      w: b.w + 40,
      h: b.h + Math.max(24, b.facadeH * 0.5) + 20,
    });
  }

  // 2. All 34 residential house plots + fenced yards (bx-16..bx+bw+16, by-14..by+bh+10) + safety margin
  if (plots) {
    for (const p of plots) {
      zones.push({
        x: p.x - 32,
        y: p.y - 32,
        w: p.w + 64,
        h: p.h + 56,
      });
    }
  }

  // 3. Graffiti walls
  for (const g of CONFIG.GRAFFITI_WALLS) {
    zones.push({ x: g.x - 16, y: g.y - 16, w: g.w + 32, h: g.h + 32 });
  }

  // 4. Central SHAMABOND Fountain plaza apron
  const fr = CONFIG.FOUNTAIN_RADIUS + 80;
  zones.push({
    x: CONFIG.FOUNTAIN_X - fr,
    y: CONFIG.FOUNTAIN_Y - fr,
    w: fr * 2,
    h: fr * 2,
  });

  return zones;
}

/** Strict validation: lane MUST sit 100% on a paved road AND NEVER touch any building, house plot, yard, or obstacle */
export function isTurboLaneValid(
  lane: TurboLaneRect,
  forbiddenZones: ObstacleBox[],
  roads: RoadRect[] = CITY_ROAD_RECTS
): boolean {
  if (!isTurboLaneOnPavedRoad(lane, roads)) return false;
  for (let i = 0; i < forbiddenZones.length; i++) {
    if (rectsOverlap(lane, forbiddenZones[i])) return false;
  }
  return true;
}

// Deterministic candidate Hoverboard Turbo Lanes placed ONLY along paved avenue & boulevard road lanes
const RAW_TURBO_LANE_CANDIDATES: TurboLaneRect[] = [
  // Perimeter North Avenue (west & east of the north zebra crosswalk at x: 1134..1270 + OX)
  { id: 'turbo_ave_north_w', x: 420 + OX, y: 317 + OY, w: 660, h: 50, dirX: 1, dirY: 0, minTier: 1 },
  { id: 'turbo_ave_north_e', x: 1320 + OX, y: 317 + OY, w: 660, h: 50, dirX: 1, dirY: 0, minTier: 1 },
  // Perimeter South Avenue (west & east of the south zebra crosswalk)
  { id: 'turbo_ave_south_w', x: 420 + OX, y: 1473 + OY, w: 660, h: 50, dirX: -1, dirY: 0, minTier: 1 },
  { id: 'turbo_ave_south_e', x: 1320 + OX, y: 1473 + OY, w: 660, h: 50, dirX: -1, dirY: 0, minTier: 1 },
  // Perimeter East Avenue (north & south of the east zebra crosswalk at y: 878..1000 + OY)
  { id: 'turbo_ave_east_n', x: 2054 + OX, y: 420 + OY, w: 50, h: 420, dirX: 0, dirY: 1, minTier: 1 },
  { id: 'turbo_ave_east_s', x: 2054 + OX, y: 1040 + OY, w: 50, h: 380, dirX: 0, dirY: 1, minTier: 1 },
  // Perimeter West Avenue (north & south of the west zebra crosswalk)
  { id: 'turbo_ave_west_n', x: 294 + OX, y: 420 + OY, w: 50, h: 420, dirX: 0, dirY: -1, minTier: 1 },
  { id: 'turbo_ave_west_s', x: 294 + OX, y: 1040 + OY, w: 50, h: 380, dirX: 0, dirY: -1, minTier: 1 },
  // Main Arterial Boulevards (pure open road lanes — ZERO overlap with houses!)
  { id: 'turbo_blvd_west', x: 1180, y: 3474, w: 1260, h: 52, dirX: -1, dirY: 0, minTier: 1 },
  { id: 'turbo_blvd_north', x: 3474, y: 1240, w: 52, h: 1360, dirX: 0, dirY: -1, minTier: 1 },
  { id: 'turbo_blvd_south', x: 3474, y: 4260, w: 52, h: 1360, dirX: 0, dirY: 1, minTier: 1 },
  // Tier 2 North Highway (southern road lane y: 522..570 — strictly south of Tier 2 north plots!)
  { id: 'turbo_highway_t2', x: 1320, y: 522, w: 4200, h: 48, dirX: 1, dirY: 0, minTier: 2 },
  // Tier 3 Old Airport Runway express strip
  { id: 'turbo_runway_t3', x: 514, y: 1460, w: 52, h: 4100, dirX: 0, dirY: 1, minTier: 3 },
];

// Inline deterministic coordinates of all 34 house plots so PHYSICS stays zero-circular-import and strictly self-validating
const ALL_HOUSE_PLOT_FOOTPRINTS: ObstacleBox[] = [
  // Tier 1 (12 plots in Residential District)
  [4580, 3420], [4580, 2940], [4580, 3900], [4580, 4380],
  [5040, 2560], [5040, 3040], [5040, 3520], [5040, 4000],
  [5500, 2560], [5500, 3040], [5500, 3520], [5500, 4000],
  // Tier 2 (10 plots in Neon Hills)
  [1380, 320], [1860, 320], [2340, 320], [4320, 320], [4800, 320],
  [6240, 1400], [6240, 2000], [6240, 2700], [6240, 3500], [6240, 4400],
  // Tier 3 (12 plots in Old Airport & Bunker)
  [1300, 6360], [1760, 6360], [2220, 6360], [2680, 6360],
  [3140, 6360], [3600, 6360], [4060, 6360], [4520, 6360],
  [4980, 6360], [5440, 6360], [5900, 6360], [6360, 6360],
].map(([x, y]) => ({ x, y, w: 300, h: 155 }));

export const CITY_FORBIDDEN_TURBO_ZONES: ObstacleBox[] = collectCityNoTurboZones(ALL_HOUSE_PLOT_FOOTPRINTS);

/** Glowing neon-green Hoverboard Turbo Lanes (+50% speed), strictly filtered to clear road lanes ONLY */
export const HOVERBOARD_TURBO_LANES: TurboLaneRect[] = RAW_TURBO_LANE_CANDIDATES.filter((lane) =>
  isTurboLaneValid(lane, CITY_FORBIDDEN_TURBO_ZONES, CITY_ROAD_RECTS)
);

/** Clamps frame delta time strictly to <= 0.05s to prevent tab-switch tunneling */
export function clampDt(rawDt: number): number {
  if (!Number.isFinite(rawDt) || rawDt <= 0) return 0;
  return Math.min(rawDt, 0.05);
}

/**
 * Snappy exponential acceleration & short stopping inertia (zero icy sliding).
 */
export function applyInertia(
  curVx: number,
  curVy: number,
  targetVx: number,
  targetVy: number,
  dt: number,
  accelRate = 24,
  decelRate = 20
): { vx: number; vy: number } {
  const hasInput = Math.hypot(targetVx, targetVy) > 1;
  const rate = hasInput ? accelRate : decelRate;
  const alpha = 1 - Math.exp(-rate * clampDt(dt));
  let vx = curVx + (targetVx - curVx) * alpha;
  let vy = curVy + (targetVy - curVy) * alpha;
  if (!hasInput && Math.hypot(vx, vy) < 2) {
    vx = 0;
    vy = 0;
  }
  return { vx, vy };
}

/** Applies a directional knockback impulse (capped cleanly for control) */
export function applyKnockbackImpulse(
  entity: KnockbackState,
  impulseX: number,
  impulseY: number,
  maxSpeed = 520
): void {
  const nx = entity.knockbackVx + impulseX;
  const ny = entity.knockbackVy + impulseY;
  const mag = Math.hypot(nx, ny);
  if (mag > maxSpeed && mag > 0.001) {
    entity.knockbackVx = (nx / mag) * maxSpeed;
    entity.knockbackVy = (ny / mag) * maxSpeed;
  } else {
    entity.knockbackVx = nx;
    entity.knockbackVy = ny;
  }
}

/** Exponentially decays knockback velocity every frame */
export function decayKnockback(entity: KnockbackState, dt: number, decayRate = 10.5): void {
  const factor = Math.exp(-decayRate * clampDt(dt));
  entity.knockbackVx *= factor;
  entity.knockbackVy *= factor;
  if (Math.hypot(entity.knockbackVx, entity.knockbackVy) < 3) {
    entity.knockbackVx = 0;
    entity.knockbackVy = 0;
  }
}

/** Checks if a world point is currently riding on a valid, unlocked Hoverboard Turbo Lane (+50% speed) */
export function isOnHoverboardTurboLane(
  x: number,
  y: number,
  expansionTier: 1 | 2 | 3 = 3
): TurboLaneRect | null {
  for (let i = 0; i < HOVERBOARD_TURBO_LANES.length; i++) {
    const lane = HOVERBOARD_TURBO_LANES[i];
    if (lane.minTier > expansionTier) continue;
    if (x >= lane.x && x <= lane.x + lane.w && y >= lane.y && y <= lane.y + lane.h) {
      return lane;
    }
  }
  return null;
}

/**
 * 3-Ray Feeler Wall Avoidance for AI bots (center, +32deg, -32deg).
 * Steers smoothly around blocking obstacles instead of oscillating or getting stuck.
 */
export function computeFeelerSteering(
  x: number,
  y: number,
  desiredAngle: number,
  obstacles: ArenaObstacle[],
  probeDist = 54
): number {
  const hitsObstacle = (ang: number): boolean => {
    const px = x + Math.cos(ang) * probeDist;
    const py = y + Math.sin(ang) * probeDist;
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      if (o.destructible && o.hp <= 0) continue;
      if (px >= o.x - 16 && px <= o.x + o.w + 16 && py >= o.y - 16 && py <= o.y + o.h + 16) {
        return true;
      }
    }
    return false;
  };

  if (!hitsObstacle(desiredAngle)) {
    return desiredAngle;
  }
  const leftAng = desiredAngle - 0.62;
  const rightAng = desiredAngle + 0.62;
  const leftBlocked = hitsObstacle(leftAng);
  const rightBlocked = hitsObstacle(rightAng);

  if (!leftBlocked && rightBlocked) return leftAng;
  if (!rightBlocked && leftBlocked) return rightAng;
  if (!leftBlocked && !rightBlocked) return rightAng;

  // Both narrow feelers blocked -> try wider 90-degree sidestep
  const wideLeft = desiredAngle - 1.35;
  const wideRight = desiredAngle + 1.35;
  if (!hitsObstacle(wideRight)) return wideRight;
  if (!hitsObstacle(wideLeft)) return wideLeft;
  return desiredAngle + Math.PI * 0.5;
}

/**
 * Smooth camera lerp with directional look-ahead (up to 45px in movement or aim direction).
 */
export function computeCameraLookAhead(
  curX: number,
  curY: number,
  anchorX: number,
  anchorY: number,
  vx: number,
  vy: number,
  aimActive: boolean,
  aimAngle: number,
  dt: number,
  maxLookAhead = 45
): { x: number; y: number } {
  let lookX = 0;
  let lookY = 0;

  if (aimActive) {
    lookX = Math.cos(aimAngle) * maxLookAhead;
    lookY = Math.sin(aimAngle) * maxLookAhead;
  } else {
    const speed = Math.hypot(vx, vy);
    if (speed > 12) {
      const frac = Math.min(1, speed / 210);
      lookX = (vx / speed) * maxLookAhead * frac;
      lookY = (vy / speed) * maxLookAhead * frac;
    }
  }

  const targetX = anchorX + lookX;
  const targetY = anchorY + lookY;
  const alpha = 1 - Math.exp(-7.5 * clampDt(dt));
  return {
    x: curX + (targetX - curX) * alpha,
    y: curY + (targetY - curY) * alpha,
  };
}
