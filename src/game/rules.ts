// ============================================================================
// MODULE: RULES — Pure Deterministic Game Logic (Unit-Tested via node:test)
// ============================================================================

import { BuildingDef, CONFIG, ResourceBag } from './config';
import { HOUSE_STYLE_CHOICES, StyleSlotId } from './house';
import { getHouseCollisionRect, HouseCollisionRect } from './playerHouse';

/**
 * Exact full-silhouette solid collision box for every city building (and the player's house).
 * Covers the ENTIRE visible 2.5D structure up to the roofline so heroes can NEVER walk behind
 * the Bank, Fire Station, Police Station, Market, Portal, Houses, or any other building and hide.
 */
export function getBuildingCollisionRect(
  b: BuildingDef,
  houseStage = 0
): HouseCollisionRect {
  if (b.id === 'house') {
    return getHouseCollisionRect(b.x + b.w * 0.5, b.y + b.h, houseStage);
  }

  // Night merchant uses procedural 2.5D vector geometry (no square PNG sprite)
  if (b.id === 'night_merchant') {
    const roofTop = Math.round(b.y - b.facadeH * 0.45);
    return {
      x: b.x,
      y: roofTop,
      w: b.w,
      h: Math.max(40, b.y + b.h - roofTop),
    };
  }

  // Match exact GameRenderer.drawBuilding sprite scale & bottom-center anchor
  const widthScale =
    b.id === 'neon_tower'
      ? 1.06
      : b.id === 'portal'
      ? 1.12
      : b.id === 'metro_center' || b.id === 'metro_neon_hills' || b.id === 'metro_airport'
      ? 1.18
      : b.id === 'op_hq' || b.id === 'orders_board' || b.id === 'courier_center'
      ? 1.14
      : 1.16;
  const bottomPad = b.id === 'portal' ? 10 : 16;
  const drawW = b.w * widthScale;
  const drawH = drawW; // 2.5D comic building PNGs are 2048x2048 (1:1 aspect ratio)
  const baseCx = b.x + b.w * 0.5;
  const baseBottomY = b.y + b.h + bottomPad;

  const colW = Math.round(drawW * 0.9);
  const topY = Math.round(baseBottomY - drawH * 0.94);
  const bottomY = Math.round(baseBottomY - 10);

  return {
    x: Math.round(baseCx - colW * 0.5),
    y: topY,
    w: colW,
    h: Math.max(40, bottomY - topY),
  };
}

export interface BattleRoyaleReward {
  rank: number;
  trophyDelta: number;
  coins: number;
  wood: number;
  bricks: number;
  metal: number;
  chips: number;
  mode?: 'solo' | 'duo' | 'team3v3' | 'clan12v12';
  won?: boolean;
  blueScore?: number;
  redScore?: number;
  isMvp?: boolean;
  mvpBonus?: number;
}

export type ExpansionTier = 1 | 2 | 3;

export interface WorldBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface HousePlotDef {
  plotNumber: number; // 1..34 (1..12 Base, 13..22 Tier 2 Neon Hills, 23..34 Tier 3 Old Airport)
  sectorTier: ExpansionTier;
  isPlayerPlot: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  interactX: number;
  interactY: number;
  ownerNameBg: string;
  ownerHeroId: string;
  ownerTrophies: number;
  stage: number; // 1..18 for AI plots (Plot #1 dynamically uses player's live HouseState)
  styles: Record<StyleSlotId, string>;
  isPartyFriend?: boolean;
}

/**
 * Dynamic Map Expansion Tier by active player count:
 * - Tier 1 (<= 10 players): 5000x5000 base zone, 12 plots, 3 base operations
 * - Tier 2 (11–20 players): +Neon Hills (North/East), +10 plots (22 total), Metro, Op 4
 * - Tier 3 (21+ players): +Old Airport & Bunker (South/West), +12 plots (34 total), Metro, Op 5
 */
export function getExpansionTier(population: number): ExpansionTier {
  if (population >= 21) return 3;
  if (population >= 11) return 2;
  return 1;
}

export function getUnlockedPlotCount(tier: ExpansionTier): number {
  if (tier === 3) return 34; // 12 + 10 + 12
  if (tier === 2) return 22; // 12 + 10
  return 12;
}

export function getUnlockedWorldBounds(tier: ExpansionTier): WorldBounds {
  return {
    minX: tier >= 3 ? 80 : CONFIG.BASE_MIN + 20,
    maxX: tier >= 2 ? CONFIG.WORLD_W - 80 : CONFIG.BASE_MAX - 20,
    minY: tier >= 2 ? 80 : CONFIG.BASE_MIN + 20,
    maxY: tier >= 3 ? CONFIG.WORLD_H - 80 : CONFIG.BASE_MAX - 20,
  };
}

export function clampToUnlockedWorld(x: number, y: number, tier: ExpansionTier): { x: number; y: number } {
  const b = getUnlockedWorldBounds(tier);
  return {
    x: Math.max(b.minX, Math.min(b.maxX, x)),
    y: Math.max(b.minY, Math.min(b.maxY, y)),
  };
}

/**
 * Frustum Culling check for 60fps across 7000x7000 world, 34 house plots, and 25+ AI players
 */
export function isRectInFrustum(
  x: number,
  y: number,
  w: number,
  h: number,
  viewLeft: number,
  viewRight: number,
  viewTop: number,
  viewBottom: number,
  margin = 240
): boolean {
  return (
    x + w >= viewLeft - margin &&
    x <= viewRight + margin &&
    y + h >= viewTop - margin &&
    y <= viewBottom + margin
  );
}

/**
 * Ownership access control for private appliances (Biometric Safe & CCTV Console)
 */
export function canAccessPrivateHouseDevice(
  isOwner: boolean
): { allowed: boolean; errorBg?: string } {
  if (isOwner) return { allowed: true };
  return {
    allowed: false,
    errorBg: 'ДОСТЪПЪТ ОТКАЗАН — ЛИЧНА СОБСТВЕНОСТ!',
  };
}

const AI_OWNER_NAMES = [
  'Кибер-Мишо', 'Неон-Алекс', 'Скейт-Дани', 'Уличен-Крис', 'Сянка-Нико',
  'Глич-Ема', 'Блейз-Владо', 'Турбо-Гери', 'Пиксел-Иво', 'Хром-Стеф',
  'Волт-Дени', 'Фрост-Тони', 'Слайм-Мони', 'Ронин-Петър', 'Крал-Макс',
  'Велвет-Рая', 'Спарк-Боян', 'Призма-Лина', 'Куейк-Жоро', 'Дрифт-Катя',
  'Ехо-Сашо', 'Лазер-Мира', 'Айрън-Коко', 'Тухла-Димо', 'Вайпър-Тео',
  'Фокс-Яна', 'Бокс-Марти', 'Стим-Росен', 'Борд-Вики', 'Снайп-Любо',
  'Атом-Ели', 'Мега-Филип', 'Графит-Ния',
];

/**
 * Deterministic generator for all 34 numbered House Plots:
 * - #1..#12: Base Residential District (Plot #1 = Player, #2..#12 = AI Bots)
 * - #13..#22 (+10): Tier 2 Neon Hills (North & East)
 * - #23..#34 (+12): Tier 3 Old Airport & Bunker (South & West)
 */
export function generateCityHousePlots(): HousePlotDef[] {
  const plots: HousePlotDef[] = [];
  const playableHeroIds = CONFIG.HEROES.filter((h) => h.playable).map((h) => h.id);

  const pickStyle = (slot: StyleSlotId, seed: number): string => {
    const opts = HOUSE_STYLE_CHOICES[slot].options;
    return opts[seed % opts.length].id;
  };

  const makePlot = (
    plotNumber: number,
    sectorTier: ExpansionTier,
    x: number,
    y: number
  ): HousePlotDef => {
    const isPlayerPlot = plotNumber === 1;
    const seed = plotNumber * 7 + 3;
    const ownerIdx = (plotNumber - 2) % AI_OWNER_NAMES.length;
    const stage = isPlayerPlot ? 0 : 3 + ((seed * 5) % 16); // Repaired Stage 3..18 for all neighbor houses
    const trophies = isPlayerPlot ? 0 : 45 + ((plotNumber * 97) % 1480);

    return {
      plotNumber,
      sectorTier,
      isPlayerPlot,
      x,
      y,
      w: 300,
      h: 155,
      interactX: x + 150,
      interactY: y + 192,
      ownerNameBg: isPlayerPlot ? 'Твоята Къща' : AI_OWNER_NAMES[ownerIdx],
      ownerHeroId: playableHeroIds[plotNumber % playableHeroIds.length],
      ownerTrophies: trophies,
      stage,
      styles: {
        door_windows: pickStyle('door_windows', seed),
        floor: pickStyle('floor', seed + 1),
        facade: pickStyle('facade', seed + 2),
        yard: pickStyle('yard', seed + 3),
        showcase: pickStyle('showcase', seed + 4),
        pool: pickStyle('pool', seed + 5),
        graffiti: pickStyle('graffiti', seed + 6),
        mansion: pickStyle('mansion', seed + 7),
      },
    };
  };

  // --- Tier 1: 12 Numbered Base Residential Plots (#1..#12) ---
  // Arranged in 3 neat columns x 4 rows in Residential District (x: 4580..5500, y: 2560..4480)
  // Plot #1 is placed right at the entrance next to Central Square (4580, 3420)!
  const baseCoords: Array<[number, number]> = [
    [4580, 3420], // #1 Player House (matches CONFIG.BUILDINGS house)
    [4580, 2940], // #2
    [4580, 3900], // #3
    [4580, 4380], // #4
    [5040, 2560], // #5
    [5040, 3040], // #6
    [5040, 3520], // #7
    [5040, 4000], // #8
    [5500, 2560], // #9
    [5500, 3040], // #10
    [5500, 3520], // #11
    [5500, 4000], // #12
  ];
  baseCoords.forEach(([x, y], idx) => {
    plots.push(makePlot(idx + 1, 1, x, y));
  });

  // --- Tier 2 (11–20 players): +10 New Plots in Neon Hills (#13..#22) ---
  const tier2Coords: Array<[number, number]> = [
    [1380, 320], [1860, 320], [2340, 320], [4320, 320], [4800, 320], // North Neon Hills
    [6240, 1400], [6240, 2000], [6240, 2700], [6240, 3500], [6240, 4400], // East Neon Hills
  ];
  tier2Coords.forEach(([x, y], idx) => {
    plots.push(makePlot(13 + idx, 2, x, y));
  });

  // --- Tier 3 (21+ players): +12 New Plots in Old Airport & Bunker (#23..#34) ---
  const tier3Coords: Array<[number, number]> = [
    [1300, 6360], [1760, 6360], [2220, 6360], [2680, 6360],
    [3140, 6360], [3600, 6360], [4060, 6360], [4520, 6360],
    [4980, 6360], [5440, 6360], [5900, 6360], [6360, 6360],
  ];
  tier3Coords.forEach(([x, y], idx) => {
    plots.push(makePlot(23 + idx, 3, x, y));
  });

  return plots;
}

/**
 * Battle Royale Trophy & Loot Formula:
 * - Top 1–5: +4 to +12 trophies + materials
 * - 6–10: 0 trophies + coins
 * - 11–16: -2 to -5 trophies ONLY IF the hero currently has > 300 trophies
 */
export function calculateBattleRoyaleReward(
  rank: number,
  currentHeroTrophies: number
): BattleRoyaleReward {
  const clampedRank = Math.max(1, Math.min(16, Math.round(rank)));

  if (clampedRank <= 5) {
    const trophyTable: Record<number, number> = { 1: 12, 2: 10, 3: 8, 4: 6, 5: 4 };
    const bonusScale = 6 - clampedRank;
    return {
      rank: clampedRank,
      trophyDelta: trophyTable[clampedRank],
      coins: 60 + bonusScale * 24,
      wood: 2 + bonusScale,
      bricks: 2 + Math.ceil(bonusScale * 0.8),
      metal: 1 + Math.ceil(bonusScale * 0.7),
      chips: clampedRank <= 2 ? 3 : clampedRank <= 4 ? 2 : 1,
    };
  }

  if (clampedRank <= 10) {
    return {
      rank: clampedRank,
      trophyDelta: 0,
      coins: 30 + (11 - clampedRank) * 8,
      wood: 0,
      bricks: 0,
      metal: 0,
      chips: 0,
    };
  }

  const penaltyTable: Record<number, number> = {
    11: -2,
    12: -2,
    13: -3,
    14: -3,
    15: -4,
    16: -5,
  };
  const trophyDelta = currentHeroTrophies > 300 ? penaltyTable[clampedRank] : 0;

  return {
    rank: clampedRank,
    trophyDelta,
    coins: 12,
    wood: 0,
    bricks: 0,
    metal: 0,
    chips: 0,
  };
}

/**
 * Team Arena 3v3 & Clan War 12v12 Rewards:
 * - 3v3 Win: +8 Trophies + Coins + Metal/Chips
 * - 12v12 Win: +12 Trophies + Coins + Metal/Chips
 * - Defeat: consolation Coins + (-3 Trophies ONLY if hero currently has > 300 Trophies)
 */
export function calculateTeamMatchReward(
  mode: 'team3v3' | 'clan12v12',
  won: boolean,
  currentHeroTrophies: number,
  blueScore = 0,
  redScore = 0
): BattleRoyaleReward {
  if (won) {
    return {
      rank: 1,
      mode,
      won: true,
      blueScore,
      redScore,
      trophyDelta: mode === 'clan12v12' ? 12 : 8,
      coins: mode === 'clan12v12' ? 160 : 110,
      wood: 0,
      bricks: 0,
      metal: mode === 'clan12v12' ? 5 : 3,
      chips: mode === 'clan12v12' ? 4 : 2,
    };
  }

  return {
    rank: 2,
    mode,
    won: false,
    blueScore,
    redScore,
    trophyDelta: currentHeroTrophies > 300 ? -3 : 0,
    coins: mode === 'clan12v12' ? 45 : 32,
    wood: 0,
    bricks: 0,
    metal: 0,
    chips: 0,
  };
}

export interface DayNightInfo {
  isNight: boolean;
  phaseLabelBg: string;
  phaseElapsed: number;
  phaseRemaining: number;
  rewardMultiplier: number;
  ambientDarkness: number;
}

export function getDayNightPhase(cycleSeconds: number): DayNightInfo {
  const normalized =
    ((cycleSeconds % CONFIG.FULL_DAY_CYCLE) + CONFIG.FULL_DAY_CYCLE) %
    CONFIG.FULL_DAY_CYCLE;
  const isNight = normalized >= CONFIG.DAY_DURATION;
  const phaseElapsed = isNight ? normalized - CONFIG.DAY_DURATION : normalized;
  const phaseDuration = isNight ? CONFIG.NIGHT_DURATION : CONFIG.DAY_DURATION;
  const phaseRemaining = Math.max(0, phaseDuration - phaseElapsed);

  let ambientDarkness = 0;
  if (isNight) {
    if (phaseElapsed < 18) {
      ambientDarkness = 0.56 * (phaseElapsed / 18);
    } else if (phaseRemaining < 18) {
      ambientDarkness = 0.56 * (phaseRemaining / 18);
    } else {
      ambientDarkness = 0.56;
    }
  }

  return {
    isNight,
    phaseLabelBg: isNight ? 'Неонова Нощ (x1.5)' : 'Градски Ден',
    phaseElapsed,
    phaseRemaining,
    rewardMultiplier: isNight ? CONFIG.NIGHT_REWARD_MULTIPLIER : 1.0,
    ambientDarkness,
  };
}

export function calculateStarvationDrain(
  hunger: number,
  maxHp: number,
  dtSeconds: number
): number {
  if (hunger > 0 || dtSeconds <= 0 || maxHp <= 0) return 0;
  const drainPerSec = (maxHp * CONFIG.STARVATION_HP_RATIO_PER_CYCLE) / CONFIG.FULL_DAY_CYCLE;
  return drainPerSec * dtSeconds;
}

export interface DeathPenaltyResult {
  newBackpack: ResourceBag;
  lost: Pick<ResourceBag, 'coins' | 'wood' | 'bricks' | 'metal' | 'chips'>;
  safeUnchanged: ResourceBag;
}

export function applyCityDeathPenalty(
  backpack: ResourceBag,
  safe: ResourceBag
): DeathPenaltyResult {
  const ratio = CONFIG.CITY_DEATH_LOSS_RATIO;
  const lost = {
    coins: Math.floor(backpack.coins * ratio),
    wood: Math.floor(backpack.wood * ratio),
    bricks: Math.floor(backpack.bricks * ratio),
    metal: Math.floor(backpack.metal * ratio),
    chips: Math.floor(backpack.chips * ratio),
  };

  return {
    newBackpack: {
      ...backpack,
      coins: Math.max(0, backpack.coins - lost.coins),
      wood: Math.max(0, backpack.wood - lost.wood),
      bricks: Math.max(0, backpack.bricks - lost.bricks),
      metal: Math.max(0, backpack.metal - lost.metal),
      chips: Math.max(0, backpack.chips - lost.chips),
    },
    lost,
    safeUnchanged: { ...safe },
  };
}

export function advanceSuperCharge(currentHits: number, addHits = 1): number {
  return Math.max(0, Math.min(CONFIG.SUPER_HITS_REQUIRED, currentHits + addHits));
}

export function canAfford(bag: ResourceBag, cost: Partial<ResourceBag>): boolean {
  return (
    (cost.coins ?? 0) <= bag.coins &&
    (cost.wood ?? 0) <= bag.wood &&
    (cost.bricks ?? 0) <= bag.bricks &&
    (cost.metal ?? 0) <= bag.metal &&
    (cost.chips ?? 0) <= bag.chips &&
    (cost.food ?? 0) <= bag.food &&
    (cost.barter ?? 0) <= bag.barter
  );
}

export function spendResources(bag: ResourceBag, cost: Partial<ResourceBag>): ResourceBag {
  return {
    coins: Math.max(0, bag.coins - (cost.coins ?? 0)),
    wood: Math.max(0, bag.wood - (cost.wood ?? 0)),
    bricks: Math.max(0, bag.bricks - (cost.bricks ?? 0)),
    metal: Math.max(0, bag.metal - (cost.metal ?? 0)),
    chips: Math.max(0, bag.chips - (cost.chips ?? 0)),
    food: Math.max(0, bag.food - (cost.food ?? 0)),
    barter: Math.max(0, bag.barter - (cost.barter ?? 0)),
  };
}

export function addResources(
  bag: ResourceBag,
  reward: Partial<ResourceBag>,
  multiplier = 1
): ResourceBag {
  const scale = (v?: number) => (v ? Math.round(v * multiplier) : 0);
  return {
    coins: bag.coins + scale(reward.coins),
    wood: bag.wood + scale(reward.wood),
    bricks: bag.bricks + scale(reward.bricks),
    metal: bag.metal + scale(reward.metal),
    chips: bag.chips + scale(reward.chips),
    food: bag.food + (reward.food ?? 0),
    barter: bag.barter + (reward.barter ?? 0),
  };
}

export function getTotalTrophies(heroTrophies: Record<string, number>): number {
  const validIds = new Set(CONFIG.HEROES.map((h) => h.id));
  return Object.entries(heroTrophies).reduce(
    (sum, [heroId, val]) => (validIds.has(heroId) ? sum + Math.max(0, val) : sum),
    0
  );
}

export function isHeroUnlocked(
  heroId: string,
  freeStarterHeroId: string | null,
  totalTrophies: number,
  houseStage: number
): boolean {
  const hero = CONFIG.HEROES.find((h) => h.id === heroId);
  if (!hero || !hero.playable) return false;
  if (freeStarterHeroId === heroId) return true;
  if (hero.unlockTrophies === 0 && hero.unlockHouseStage === 0) return true;
  const meetsTrophies = hero.unlockTrophies > 0 && totalTrophies >= hero.unlockTrophies;
  const meetsHouse = hero.unlockHouseStage > 0 && houseStage >= hero.unlockHouseStage;
  return meetsTrophies || meetsHouse;
}

// ---------------------------------------------------------------------------
// 2D COMIC GAIT & ANIMATION CONTROLLER (PURE, UNIT-TESTABLE)
// ---------------------------------------------------------------------------
export interface HeroGaitState {
  walkPhase: number;     // radians; advances only when speed > 5 and not hoverboard
  walkBlend: number;     // 0..1 smooth lerp amplitude (decays smoothly to 0 when stopped)
  tiltAngle: number;     // radians; minimal during walking (<= 0.015 rad), steady forward lean on hoverboard
  bobY: number;          // px (<= 0); crisp vertical stepping rhythm
  strideShiftX: number;  // px; subtle horizontal step impulse for PNG sprites
  leftLegAngle: number;  // radians; articulated left leg forward/back swing
  rightLegAngle: number; // radians; articulated right leg counter-phase swing
  leftFootLift: number;  // px (>= 0); left sneaker lift during forward stride
  rightFootLift: number; // px (>= 0); right sneaker lift during forward stride
  leftArmAngle: number;  // radians; natural counter-phase arm swing
  rightArmAngle: number; // radians; natural counter-phase arm swing
  facingLeft: boolean;   // anti-jitter horizontal facing (updates only when |vx| > 4 or aiming/firing)
  recoilOffsetX: number; // additive shot recoil X (px)
  recoilOffsetY: number; // additive shot recoil Y (px)
  recoilTilt: number;    // additive shot recoil tilt (rad)
}

export interface StepHeroGaitParams {
  dt: number;
  vx: number;
  vy: number;
  hoverboard?: boolean;
  sprinting?: boolean;
  isSpeedster?: boolean;
  airborne?: boolean;
  aimOverrideAngle?: number | null;
}

export function createHeroGaitState(initialPhase = 0, facingLeft = false): HeroGaitState {
  return {
    walkPhase: initialPhase,
    walkBlend: 0,
    tiltAngle: 0,
    bobY: 0,
    strideShiftX: 0,
    leftLegAngle: 0,
    rightLegAngle: 0,
    leftFootLift: 0,
    rightFootLift: 0,
    leftArmAngle: 0,
    rightArmAngle: 0,
    facingLeft,
    recoilOffsetX: 0,
    recoilOffsetY: 0,
    recoilTilt: 0,
  };
}

/**
 * Advances a hero's articulated 2D comic walk cycle smoothly from real velocity.
 * - walkPhase increases ONLY when speed > 5 (proportional to dt * speed * walkSpeedFactor)
 * - Drives genuine alternating left/right legs, sneaker foot-lifts, and counter-phase arms
 * - Keeps torso upright without bell-like pendulum swaying (|tiltAngle| <= 0.015 rad when walking)
 * - Hoverboard: legs stay planted in riding stance with steady forward lean, zero running bob
 * - Stopping (speed <= 5): legs, arms, bobY, and stride smoothly lerp back to neutral stance
 * - Anti-jitter facing: ignores micro vx oscillations (|vx| <= 4) unless aiming/shooting
 * - Additive shot recoil decays smoothly without resetting walkPhase or movement
 */
export function stepHeroGait(state: HeroGaitState, params: StepHeroGaitParams): HeroGaitState {
  const dt = Math.max(0, Math.min(0.1, params.dt));
  const vx = params.vx;
  const vy = params.vy;
  const hoverboard = Boolean(params.hoverboard);
  const sprinting = Boolean(params.sprinting);
  const isSpeedster = Boolean(params.isSpeedster);
  const airborne = Boolean(params.airborne);
  const speed = Math.hypot(vx, vy);
  const moving = speed > 5 && !airborne;

  // Anti-jitter horizontal facing: prioritize aim/shot target, else only flip when |vx| > 4
  if (params.aimOverrideAngle != null && Number.isFinite(params.aimOverrideAngle)) {
    const cosA = Math.cos(params.aimOverrideAngle);
    if (Math.abs(cosA) > 0.08) {
      state.facingLeft = cosA < 0;
    }
  } else if (Math.abs(vx) > 4) {
    state.facingLeft = vx < 0;
  }

  const dampLerp = 1 - Math.exp(-13 * dt);
  const activeLerp = 1 - Math.exp(-20 * dt);

  if (hoverboard) {
    // Hoverboard: planted wide stance, NO running bob or leg swing — steady forward lean along travel direction
    state.walkBlend += (0 - state.walkBlend) * dampLerp;
    state.bobY += (0 - state.bobY) * dampLerp;
    state.strideShiftX += (0 - state.strideShiftX) * dampLerp;
    state.leftLegAngle += (-0.12 - state.leftLegAngle) * dampLerp;
    state.rightLegAngle += (0.12 - state.rightLegAngle) * dampLerp;
    state.leftFootLift += (0 - state.leftFootLift) * dampLerp;
    state.rightFootLift += (0 - state.rightFootLift) * dampLerp;
    state.leftArmAngle += (-0.16 - state.leftArmAngle) * dampLerp;
    state.rightArmAngle += (0.18 - state.rightArmAngle) * dampLerp;

    const speedFrac = Math.min(1, speed / 220);
    const leanDir = Math.abs(vx) > 4 ? (vx < 0 ? -1 : 1) : state.facingLeft ? -1 : 1;
    const targetHoverTilt = moving ? leanDir * 0.092 * speedFrac : 0;
    state.tiltAngle += (targetHoverTilt - state.tiltAngle) * dampLerp;
  } else if (moving) {
    // Dynamic walkSpeedFactor: snappier cadence for Sprint or Speedster archetype
    const dynamic = sprinting || isSpeedster;
    const walkSpeedFactor = sprinting && isSpeedster ? 0.078 : dynamic ? 0.068 : 0.056;
    state.walkPhase += dt * speed * walkSpeedFactor;

    const targetBlend = Math.min(1, speed / 115);
    state.walkBlend += (targetBlend - state.walkBlend) * activeLerp;

    const sinP = Math.sin(state.walkPhase);
    const cosP = Math.cos(state.walkPhase);
    const b = state.walkBlend;

    // Articulated leg stride (opposite phase forward/backward swing + positive foot lift)
    const legAmp = dynamic ? 0.56 : 0.42;
    const footLiftAmp = dynamic ? 4.8 : 3.4;
    const armAmp = dynamic ? 0.46 : 0.32;

    const targetLeftLeg = sinP * legAmp * b;
    const targetRightLeg = -sinP * legAmp * b;
    // Foot lifts smoothly during its forward-passing phase (cosP > 0 for left, cosP < 0 for right)
    const targetLeftLift = Math.max(0, cosP) * footLiftAmp * b;
    const targetRightLift = Math.max(0, -cosP) * footLiftAmp * b;
    // Natural counter-phase arm swing
    const targetLeftArm = -sinP * armAmp * b;
    const targetRightArm = sinP * armAmp * b;

    // Crisp stepping rhythm with ZERO bell-like body rocking (|tiltAngle| <= 0.015 rad)
    const bobAmp = dynamic ? 3.8 : 2.8;
    const targetBobY = -Math.abs(sinP) * bobAmp * b;
    const targetStrideX = sinP * (dynamic ? 1.8 : 1.25) * b;
    const leanDir = state.facingLeft ? -1 : 1;
    const targetTilt = leanDir * (dynamic ? 0.014 : 0.008) * b;

    state.leftLegAngle += (targetLeftLeg - state.leftLegAngle) * activeLerp;
    state.rightLegAngle += (targetRightLeg - state.rightLegAngle) * activeLerp;
    state.leftFootLift += (targetLeftLift - state.leftFootLift) * activeLerp;
    state.rightFootLift += (targetRightLift - state.rightFootLift) * activeLerp;
    state.leftArmAngle += (targetLeftArm - state.leftArmAngle) * activeLerp;
    state.rightArmAngle += (targetRightArm - state.rightArmAngle) * activeLerp;
    state.bobY += (targetBobY - state.bobY) * activeLerp;
    state.strideShiftX += (targetStrideX - state.strideShiftX) * activeLerp;
    state.tiltAngle += (targetTilt - state.tiltAngle) * activeLerp;
  } else {
    // Smoothly return legs, feet, arms, bobY, and tilt to calm neutral rest pose
    state.walkBlend += (0 - state.walkBlend) * dampLerp;
    state.bobY += (0 - state.bobY) * dampLerp;
    state.strideShiftX += (0 - state.strideShiftX) * dampLerp;
    state.tiltAngle += (0 - state.tiltAngle) * dampLerp;
    state.leftLegAngle += (0 - state.leftLegAngle) * dampLerp;
    state.rightLegAngle += (0 - state.rightLegAngle) * dampLerp;
    state.leftFootLift += (0 - state.leftFootLift) * dampLerp;
    state.rightFootLift += (0 - state.rightFootLift) * dampLerp;
    state.leftArmAngle += (0 - state.leftArmAngle) * dampLerp;
    state.rightArmAngle += (0 - state.rightArmAngle) * dampLerp;

    const nearestNeutral = Math.round(state.walkPhase / Math.PI) * Math.PI;
    state.walkPhase += (nearestNeutral - state.walkPhase) * (1 - Math.exp(-8 * dt));
    if (Math.abs(state.bobY) < 0.01) state.bobY = 0;
    if (Math.abs(state.strideShiftX) < 0.01) state.strideShiftX = 0;
    if (Math.abs(state.tiltAngle) < 0.0005) state.tiltAngle = 0;
    if (Math.abs(state.leftLegAngle) < 0.002) state.leftLegAngle = 0;
    if (Math.abs(state.rightLegAngle) < 0.002) state.rightLegAngle = 0;
    if (state.leftFootLift < 0.01) state.leftFootLift = 0;
    if (state.rightFootLift < 0.01) state.rightFootLift = 0;
    if (Math.abs(state.leftArmAngle) < 0.002) state.leftArmAngle = 0;
    if (Math.abs(state.rightArmAngle) < 0.002) state.rightArmAngle = 0;
    if (state.walkBlend < 0.002) state.walkBlend = 0;
  }

  // Smoothly decay additive shot recoil (never resets walkPhase or motion)
  const recoilDecay = 1 - Math.exp(-18 * dt);
  state.recoilOffsetX += (0 - state.recoilOffsetX) * recoilDecay;
  state.recoilOffsetY += (0 - state.recoilOffsetY) * recoilDecay;
  state.recoilTilt += (0 - state.recoilTilt) * recoilDecay;
  if (Math.abs(state.recoilOffsetX) < 0.02) state.recoilOffsetX = 0;
  if (Math.abs(state.recoilOffsetY) < 0.02) state.recoilOffsetY = 0;
  if (Math.abs(state.recoilTilt) < 0.0005) state.recoilTilt = 0;

  return state;
}

/**
 * Layers short shot/super recoil additively onto the current gait pose without resetting movement or walkPhase.
 */
export function applyHeroShotRecoil(
  state: HeroGaitState,
  shotAngle: number,
  strength = 1
): HeroGaitState {
  const cosA = Math.cos(shotAngle);
  const sinA = Math.sin(shotAngle);
  if (Math.abs(cosA) > 0.08) {
    state.facingLeft = cosA < 0;
  }
  state.recoilOffsetX = Math.max(-7, Math.min(7, state.recoilOffsetX - cosA * 4.5 * strength));
  state.recoilOffsetY = Math.max(-5, Math.min(5, state.recoilOffsetY - sinA * 2.8 * strength));
  state.recoilTilt = Math.max(-0.11, Math.min(0.11, state.recoilTilt - cosA * 0.065 * strength));
  return state;
}

/**
 * Shrinks ground shadow smoothly at the highest point of the step (bobY) to keep solid ground-contact feel.
 */
export function computeHeroShadowScale(
  bobY: number,
  maxBob = 5
): { rxScale: number; ryScale: number; alphaScale: number } {
  const liftFrac = Math.max(0, Math.min(1, Math.abs(bobY) / Math.max(1, maxBob)));
  return {
    rxScale: 1 - liftFrac * 0.18,
    ryScale: 1 - liftFrac * 0.16,
    alphaScale: 1 - liftFrac * 0.18,
  };
}

/**
 * Computes mouse-click aim angle relative to the player's actual screen position
 * (accounting for camera offset near map/arena edges and camera look-ahead).
 */
export function computeCanvasAimAngle(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
  playerX: number,
  playerY: number,
  cameraX: number,
  cameraY: number
): number {
  const heroPxH = Math.max(46, Math.min(96, rect.height * CONFIG.HERO_VIEWPORT_HEIGHT_RATIO));
  const worldScale = heroPxH / 64;
  const playerScreenX = rect.left + rect.width * 0.5 + (playerX - cameraX) * worldScale;
  const playerScreenY = rect.top + rect.height * 0.5 + (playerY - cameraY) * worldScale;
  return Math.atan2(clientY - playerScreenY, clientX - playerScreenX);
}


