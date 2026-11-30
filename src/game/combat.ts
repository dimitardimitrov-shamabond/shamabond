// ============================================================================
// MODULE: COMBAT — Version 2 Combat Lobby, 4 Modes, 4 Maps (3 Themed + 12v12),
//                  Destructible/Indestructible Props, Sparks & Random Modifiers
// ============================================================================

import { CONFIG, HeroDef } from './config';

export type CombatModeId = 'solo' | 'duo' | 'team3v3' | 'clan12v12';
export type CombatMapId = 'police' | 'school' | 'pyramid' | 'clan_war';
export type CombatMapChoice = 'random' | 'police' | 'school' | 'pyramid';
export type CombatModifierId = 'low_gravity' | 'mini_bosses' | 'shield_storm' | 'double_sparks';

export type ArenaPropKind =
  // Police Station
  | 'wall'
  | 'police_car'
  | 'metal_desk'
  | 'cell_bars'
  | 'file_box'
  | 'wood_divider'
  | 'glass_case'
  // Old School
  | 'school_desk'
  | 'pillar'
  | 'wood_chair'
  | 'school_locker'
  // Pyramid
  | 'stone_wall'
  | 'hieroglyph_pillar'
  | 'ancient_altar'
  | 'sarcophagus'
  | 'clay_jar'
  // Clan War 12v12
  | 'bunker'
  | 'barricade'
  | 'chasm';

export interface ArenaObstacle {
  id: string;
  netId: string;
  kind: ArenaPropKind;
  x: number;
  y: number;
  w: number;
  h: number;
  destructible: boolean;
  allowsProjectiles: boolean; // true for cell_bars & chasms (bullets pass, actors blocked)
  hp: number;
  maxHp: number;
  hitFlash: number;
  alive: boolean;
}

export interface ArenaBush {
  id: string;
  x: number;
  y: number;
  radius: number;
  theme: 'hedge' | 'planter' | 'oasis' | 'camo';
}

export interface GroundTelegraph {
  id: string;
  kind: 'super_aoe' | 'miniboss_slam' | 'shield_drop';
  x: number;
  y: number;
  radius: number;
  timer: number;
  maxTimer: number; // 0.7s standard warning telegraph
  sourceId: string;
  teamId: number;
  damage: number;
  color: string;
  shieldHorizontal?: boolean;
}

export interface KillFeedEntry {
  id: string;
  killerName: string;
  victimName: string;
  isPlayerKiller: boolean;
  isPlayerVictim: boolean;
  timer: number; // 4.0s visibility
}

export interface MatchStatRow {
  id: string;
  name: string;
  teamId: number;
  isPlayer: boolean;
  kills: number;
  damage: number;
  sparks: number;
  isMvp: boolean;
}

export interface StormPhaseInfo {
  phase: 1 | 2 | 3 | 4 | 5;
  pctPerSec: 3 | 6 | 11 | 18 | 28;
  ratio: number;
}

export const STEALTH_REVEAL_DISTANCE = 140;

export interface ArenaTrampoline {
  id: string;
  x: number;
  y: number;
  radius: number;
  launchDirX: number;
  launchDirY: number;
  cooldown: number;
  bounceAnim: number;
}

export interface MultiverseSpark {
  id: string;
  netId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  bobPhase: number;
  collected: boolean;
}

export interface ShieldBarrier {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  timer: number;
  maxTimer: number;
}

export interface CombatModeDef {
  id: CombatModeId;
  titleBg: string;
  shortTitleBg: string;
  subtitleBg: string;
  totalCombatants: number;
  teamSize: number;
  teamCount: number;
  hasStorm: boolean;
  hasModifiers: boolean;
  hasSparks: boolean;
  killTarget: number; // 0 for Battle Royale, 10 for 3v3, 30 for 12v12
  respawnSeconds: number; // 4s for 3v3 / 12v12, 0 for BR
  reviveSeconds: number; // 12s for Duo teammate revive
  forcedMapId?: CombatMapId;
}

export interface CombatMapDef {
  id: CombatMapId;
  nameBg: string;
  subtitleBg: string;
  width: number;
  height: number;
  groundColor: string;
  gridColor: string;
  accentColor: string;
  selectableForStandard: boolean;
}

export interface CombatModifierDef {
  id: CombatModifierId;
  nameBg: string;
  descBg: string;
  accentColor: string;
}

export interface CombatBotSpawn {
  id: string;
  nameBg: string;
  heroIdx: number;
  teamId: number; // 0 = Player's team (Blue in Duo/3v3/12v12; solo = 0 for player, 1..15 for bots)
  isAlly: boolean;
  x: number;
  y: number;
  aiPolicy: 'chaser' | 'kiter' | 'flanker' | 'charger';
}

export interface CombatMapLayout {
  mapId: CombatMapId;
  width: number;
  height: number;
  obstacles: ArenaObstacle[];
  bushes: ArenaBush[];
  trampolines: ArenaTrampoline[];
  crateSpawns: Array<{ x: number; y: number }>;
  playerSpawn: { x: number; y: number };
}

export const COMBAT_MODES: Record<CombatModeId, CombatModeDef> = {
  solo: {
    id: 'solo',
    titleBg: 'BATTLE ROYALE: СОЛО',
    shortTitleBg: 'BR СОЛО',
    subtitleBg: '16 бойци (ти + 15 вражески бота) · Буря и Мултивърс Искри',
    totalCombatants: 16,
    teamSize: 1,
    teamCount: 16,
    hasStorm: true,
    hasModifiers: true,
    hasSparks: true,
    killTarget: 0,
    respawnSeconds: 0,
    reviveSeconds: 0,
  },
  duo: {
    id: 'duo',
    titleBg: 'BATTLE ROYALE: ДУО',
    shortTitleBg: 'BR ДУО',
    subtitleBg: '16 бойци в 8 отбора по 2-ма · AI партньор със съживяване след 12с',
    totalCombatants: 16,
    teamSize: 2,
    teamCount: 8,
    hasStorm: true,
    hasModifiers: true,
    hasSparks: true,
    killTarget: 0,
    respawnSeconds: 0,
    reviveSeconds: 12,
  },
  team3v3: {
    id: 'team3v3',
    titleBg: 'ОТБОРНА АРЕНА 3v3',
    shortTitleBg: '3v3 АРЕНА',
    subtitleBg: '6 бойци (3 Сини vs 3 Червени) · Без буря · 4с респаун · До 10 елиминации',
    totalCombatants: 6,
    teamSize: 3,
    teamCount: 2,
    hasStorm: false,
    hasModifiers: false,
    hasSparks: false,
    killTarget: 10,
    respawnSeconds: 4,
    reviveSeconds: 0,
  },
  clan12v12: {
    id: 'clan12v12',
    titleBg: 'КЛАНОВА ВОЙНА 12v12',
    shortTitleBg: 'КЛАН 12v12',
    subtitleBg: '24 бойци (12 Сини vs 12 Червени) · Карта 3200×1800 · До 30 елиминации',
    totalCombatants: 24,
    teamSize: 12,
    teamCount: 2,
    hasStorm: false,
    hasModifiers: false,
    hasSparks: false,
    killTarget: 30,
    respawnSeconds: 4,
    reviveSeconds: 0,
    forcedMapId: 'clan_war',
  },
};

export const COMBAT_MODE_LIST: CombatModeDef[] = [
  COMBAT_MODES.solo,
  COMBAT_MODES.duo,
  COMBAT_MODES.team3v3,
  COMBAT_MODES.clan12v12,
];

export const COMBAT_MAPS: Record<CombatMapId, CombatMapDef> = {
  police: {
    id: 'police',
    nameBg: 'Изоставена Полиция',
    subtitleBg: 'Патрулки, килии с решетки (пропускат изстрели), досиета и витрини',
    width: CONFIG.ARENA_SIZE,
    height: CONFIG.ARENA_SIZE,
    groundColor: '#252d3a',
    gridColor: 'rgba(148, 163, 184, 0.08)',
    accentColor: '#38bdf8',
    selectableForStandard: true,
  },
  school: {
    id: 'school',
    nameBg: 'Старото Училище',
    subtitleBg: 'Физкултурен салон с трамплини за скок, чинове, столове и шкафчета',
    width: CONFIG.ARENA_SIZE,
    height: CONFIG.ARENA_SIZE,
    groundColor: '#362e26',
    gridColor: 'rgba(251, 191, 36, 0.08)',
    accentColor: '#f59e0b',
    selectableForStandard: true,
  },
  pyramid: {
    id: 'pyramid',
    nameBg: 'Изоставена Пирамида',
    subtitleBg: 'Древен олтар с много сандъци, йероглифи, саркофази и глинени делви',
    width: CONFIG.ARENA_SIZE,
    height: CONFIG.ARENA_SIZE,
    groundColor: '#3a3021',
    gridColor: 'rgba(250, 204, 21, 0.08)',
    accentColor: '#facc15',
    selectableForStandard: true,
  },
  clan_war: {
    id: 'clan_war',
    nameBg: 'Кланова Война 12v12',
    subtitleBg: 'Голяма разделена карта (3200×1800): Синя и Червена база, 3 моста и централна арена',
    width: CONFIG.CLAN_ARENA_W,
    height: CONFIG.CLAN_ARENA_H,
    groundColor: '#212732',
    gridColor: 'rgba(163, 255, 18, 0.06)',
    accentColor: '#a3ff12',
    selectableForStandard: false,
  },
};

export const COMBAT_MODIFIERS: Record<CombatModifierId, CombatModifierDef> = {
  low_gravity: {
    id: 'low_gravity',
    nameBg: 'Ниска Гравитация',
    descBg: '+25% скорост на движение за всички герои, снарядите летят с +12% по-бързо.',
    accentColor: '#38bdf8',
  },
  mini_bosses: {
    id: 'mini_bosses',
    nameBg: 'Нашествие на Мини-Босове',
    descBg: '2 големи робота-пазители в центъра — всеки пуска по 4 Мултивърс Искри!',
    accentColor: '#f97316',
  },
  shield_storm: {
    id: 'shield_storm',
    nameBg: 'Буря от Щитове',
    descBg: 'На всеки 20 сек падат сини енергийни бариери, спиращи изстрелите за 5 сек.',
    accentColor: '#60a5fa',
  },
  double_sparks: {
    id: 'double_sparks',
    nameBg: 'Двойни Искри',
    descBg: 'Всички сандъци пускат двоен брой Мултивърс Искри!',
    accentColor: '#a3ff12',
  },
};

export const COMBAT_MODIFIER_LIST: CombatModifierDef[] = [
  COMBAT_MODIFIERS.low_gravity,
  COMBAT_MODIFIERS.mini_bosses,
  COMBAT_MODIFIERS.shield_storm,
  COMBAT_MODIFIERS.double_sparks,
];

export function resolveMapSelection(mode: CombatModeId, choice: CombatMapChoice, rng = Math.random): CombatMapId {
  const modeDef = COMBAT_MODES[mode];
  if (modeDef.forcedMapId) return modeDef.forcedMapId;
  if (choice !== 'random') return choice;
  const standardMaps: CombatMapId[] = ['police', 'school', 'pyramid'];
  return standardMaps[Math.floor(rng() * standardMaps.length) % standardMaps.length];
}

export function pickRandomModifier(rng = Math.random): CombatModifierId {
  return COMBAT_MODIFIER_LIST[Math.floor(rng() * COMBAT_MODIFIER_LIST.length) % COMBAT_MODIFIER_LIST.length].id;
}

/**
 * Each Multiverse Spark grants +10% damage and +400 max HP for the current match
 */
export function getSparkBonuses(sparks: number): { damageMultiplier: number; bonusMaxHp: number } {
  const count = Math.max(0, Math.floor(sparks));
  return {
    damageMultiplier: 1 + count * 0.1,
    bonusMaxHp: count * 400,
  };
}

/**
 * 5-Phase Storm Damage (% of max HP per second, ticked every 0.5s):
 * Phase 1 (100%–70%): 3%
 * Phase 2 (70%–45%): 6%
 * Phase 3 (45%–25%): 11%
 * Phase 4 (25%–10%): 18%
 * Phase 5 (< 10%): 28%
 */
export function getStormPhaseInfo(stormRadius: number, initialStormRadius: number): StormPhaseInfo {
  const safeInit = Math.max(1, initialStormRadius);
  const ratio = Math.max(0, Math.min(1, stormRadius / safeInit));
  if (ratio > 0.7) return { phase: 1, pctPerSec: 3, ratio };
  if (ratio > 0.45) return { phase: 2, pctPerSec: 6, ratio };
  if (ratio > 0.25) return { phase: 3, pctPerSec: 11, ratio };
  if (ratio > 0.1) return { phase: 4, pctPerSec: 18, ratio };
  return { phase: 5, pctPerSec: 28, ratio };
}

export function isPointInBush(x: number, y: number, bushes: ArenaBush[]): boolean {
  for (const b of bushes) {
    const dx = x - b.x;
    const dy = y - b.y;
    if (dx * dx + dy * dy <= b.radius * b.radius) {
      return true;
    }
  }
  return false;
}

/**
 * Stealth bush visibility: hidden from enemies > 140px away until shooting or taking a hit
 */
export function isEntityVisibleToEnemy(
  targetX: number,
  targetY: number,
  inBush: boolean,
  stealthBroken: boolean,
  viewerX: number,
  viewerY: number
): boolean {
  if (!inBush || stealthBroken) return true;
  return Math.hypot(targetX - viewerX, targetY - viewerY) <= STEALTH_REVEAL_DISTANCE;
}

/**
 * Compute Match MVP (+2 Bonus Trophies) from combatant stats
 */
export function computeMatchMvp(rows: MatchStatRow[]): MatchStatRow[] {
  if (rows.length === 0) return [];
  const scored = rows.map((r) => ({
    row: { ...r, isMvp: false },
    score: r.kills * 450 + r.damage + r.sparks * 150,
  }));
  scored.sort((a, b) => b.score - a.score || b.row.kills - a.row.kills || b.row.damage - a.row.damage);
  scored[0].row.isMvp = true;
  return scored.map((s) => s.row);
}

/**
 * Helper to create a prop obstacle with standardized destructibility & bullet-pass rules
 */
function makeObs(
  id: string,
  kind: ArenaPropKind,
  x: number,
  y: number,
  w: number,
  h: number
): ArenaObstacle {
  const destructibleKinds: Record<ArenaPropKind, number> = {
    wall: 0,
    police_car: 0,
    metal_desk: 0,
    cell_bars: 0,
    file_box: 85,
    wood_divider: 115,
    glass_case: 70,
    school_desk: 0,
    pillar: 0,
    wood_chair: 65,
    school_locker: 120,
    stone_wall: 0,
    hieroglyph_pillar: 0,
    ancient_altar: 0,
    sarcophagus: 140,
    clay_jar: 60,
    bunker: 0,
    barricade: 135,
    chasm: 0,
  };
  const maxHp = destructibleKinds[kind];
  const destructible = maxHp > 0;
  const allowsProjectiles = kind === 'cell_bars' || kind === 'chasm';

  return {
    id,
    netId: `net_${id}`,
    kind,
    x,
    y,
    w,
    h,
    destructible,
    allowsProjectiles,
    hp: destructible ? maxHp : 999999,
    maxHp: destructible ? maxHp : 999999,
    hitFlash: 0,
    alive: true,
  };
}

/**
 * Build deterministic layout for any of the 4 combat maps
 */
export function buildCombatMapLayout(mapId: CombatMapId): CombatMapLayout {
  const obstacles: ArenaObstacle[] = [];
  const bushes: ArenaBush[] = [];
  const trampolines: ArenaTrampoline[] = [];
  const crateSpawns: Array<{ x: number; y: number }> = [];
  let seq = 1;
  const add = (kind: ArenaPropKind, x: number, y: number, w: number, h: number) => {
    obstacles.push(makeObs(`${mapId}_obs_${seq++}`, kind, x, y, w, h));
  };
  const addBush = (x: number, y: number, radius: number, theme: ArenaBush['theme']) => {
    bushes.push({ id: `${mapId}_bush_${bushes.length + 1}`, x, y, radius, theme });
  };

  if (mapId === 'police') {
    const W = CONFIG.ARENA_SIZE;
    const H = CONFIG.ARENA_SIZE;
    // Indestructible Police Station structural walls
    add('wall', 320, 320, 260, 44);
    add('wall', 1320, 320, 260, 44);
    add('wall', 320, 1530, 260, 44);
    add('wall', 1320, 1530, 260, 44);
    // Holding Cells with Iron Bars (projectiles PASS THROUGH bars, actors cannot!)
    add('cell_bars', 620, 620, 180, 24);
    add('cell_bars', 1100, 620, 180, 24);
    add('cell_bars', 620, 1250, 180, 24);
    add('cell_bars', 1100, 1250, 180, 24);
    add('cell_bars', 520, 840, 24, 210);
    add('cell_bars', 1356, 840, 24, 210);
    // Indestructible Police Patrol Cars
    add('police_car', 865, 420, 170, 74);
    add('police_car', 865, 1405, 170, 74);
    add('police_car', 240, 910, 165, 74);
    add('police_car', 1495, 910, 165, 74);
    // Indestructible Heavy Metal Desks
    add('metal_desk', 895, 860, 110, 52);
    add('metal_desk', 895, 988, 110, 52);
    // Destructible File Boxes, Wooden Dividers & Glass Showcases
    const boxes: Array<[number, number]> = [
      [760, 760], [1080, 760], [760, 1080], [1080, 1080],
      [440, 600], [1400, 600], [440, 1260], [1400, 1260],
    ];
    for (const [bx, by] of boxes) add('file_box', bx, by, 54, 54);
    add('wood_divider', 660, 915, 28, 110);
    add('wood_divider', 1212, 915, 28, 110);
    add('wood_divider', 890, 680, 120, 26);
    add('wood_divider', 890, 1190, 120, 26);
    add('glass_case', 460, 440, 95, 34);
    add('glass_case', 1345, 440, 95, 34);
    add('glass_case', 460, 1420, 95, 34);
    add('glass_case', 1345, 1420, 95, 34);

    // Crates (nudged clear of obstacles so crates never clip into cars or filing cabinets)
    const policeMinY = getArenaPlayableMinY(mapId);
    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * 2 * i) / 12 + 0.18;
      const r = i < 4 ? 195 : 460;
      const rawX = W / 2 + Math.cos(a) * r;
      const rawY = H / 2 + Math.sin(a) * r;
      const clear = resolveCircleVsObstacles(rawX, rawY, 28, obstacles, W, H, policeMinY);
      crateSpawns.push(clear);
    }
    // Stealth cover hedges/planters around Police Station
    addBush(560, 480, 62, 'planter');
    addBush(1340, 480, 62, 'planter');
    addBush(560, 1420, 62, 'planter');
    addBush(1340, 1420, 62, 'planter');
    addBush(740, 950, 56, 'hedge');
    addBush(1160, 950, 56, 'hedge');

    return {
      mapId,
      width: W,
      height: H,
      obstacles,
      bushes,
      trampolines,
      crateSpawns,
      playerSpawn: { x: W / 2, y: H - 280 },
    };
  }

  if (mapId === 'school') {
    const W = CONFIG.ARENA_SIZE;
    const H = CONFIG.ARENA_SIZE;
    // Indestructible School Corridor Walls & Columns
    add('wall', 300, 340, 320, 44);
    add('wall', 1280, 340, 320, 44);
    add('wall', 300, 1515, 320, 44);
    add('wall', 1280, 1515, 320, 44);
    // Gym Columns around central court
    add('pillar', 660, 660, 62, 62);
    add('pillar', 1178, 660, 62, 62);
    add('pillar', 660, 1178, 62, 62);
    add('pillar', 1178, 1178, 62, 62);
    // Indestructible Massive Classroom Desks
    add('school_desk', 410, 740, 120, 56);
    add('school_desk', 1370, 740, 120, 56);
    add('school_desk', 410, 1100, 120, 56);
    add('school_desk', 1370, 1100, 120, 56);
    add('school_desk', 890, 450, 120, 56);
    add('school_desk', 890, 1390, 120, 56);
    // Destructible Metal Corridor Lockers
    add('school_locker', 260, 580, 44, 150);
    add('school_locker', 260, 1170, 44, 150);
    add('school_locker', 1596, 580, 44, 150);
    add('school_locker', 1596, 1170, 44, 150);
    add('school_locker', 680, 340, 150, 44);
    add('school_locker', 1070, 340, 150, 44);
    add('school_locker', 680, 1515, 150, 44);
    add('school_locker', 1070, 1515, 150, 44);
    // Destructible Wooden Chairs
    const chairs: Array<[number, number]> = [
      [560, 540], [1300, 540], [560, 1320], [1300, 1320],
      [780, 820], [1080, 820], [780, 1040], [1080, 1040],
    ];
    for (const [cx, cy] of chairs) add('wood_chair', cx, cy, 46, 46);

    // 4 Central Gymnasium Trampolines launching heroes forward into the air!
    trampolines.push(
      { id: 'tramp_n', x: 950, y: 760, radius: 40, launchDirX: 0, launchDirY: 1, cooldown: 0, bounceAnim: 0 },
      { id: 'tramp_s', x: 950, y: 1140, radius: 40, launchDirX: 0, launchDirY: -1, cooldown: 0, bounceAnim: 0 },
      { id: 'tramp_w', x: 760, y: 950, radius: 40, launchDirX: 1, launchDirY: 0, cooldown: 0, bounceAnim: 0 },
      { id: 'tramp_e', x: 1140, y: 950, radius: 40, launchDirX: -1, launchDirY: 0, cooldown: 0, bounceAnim: 0 }
    );

    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * 2 * i) / 12 + 0.25;
      const r = i < 4 ? 130 : 455;
      crateSpawns.push({ x: W / 2 + Math.cos(a) * r, y: H / 2 + Math.sin(a) * r });
    }
    // Stealth bushes around Old School yard & gym flanks
    addBush(520, 660, 60, 'hedge');
    addBush(1380, 660, 60, 'hedge');
    addBush(520, 1240, 60, 'hedge');
    addBush(1380, 1240, 60, 'hedge');
    addBush(950, 575, 54, 'planter');
    addBush(950, 1325, 54, 'planter');

    return {
      mapId,
      width: W,
      height: H,
      obstacles,
      bushes,
      trampolines,
      crateSpawns,
      playerSpawn: { x: W / 2, y: H - 270 },
    };
  }

  if (mapId === 'pyramid') {
    const W = CONFIG.ARENA_SIZE;
    const H = CONFIG.ARENA_SIZE;
    // Central Indestructible Ancient Altar (rich crate ring around it!)
    add('ancient_altar', 880, 880, 140, 140);
    // Indestructible Stone Walls
    add('stone_wall', 360, 360, 240, 50);
    add('stone_wall', 1300, 360, 240, 50);
    add('stone_wall', 360, 1490, 240, 50);
    add('stone_wall', 1300, 1490, 240, 50);
    add('stone_wall', 320, 810, 50, 280);
    add('stone_wall', 1530, 810, 50, 280);
    // Indestructible Hieroglyph Columns
    const pillars: Array<[number, number]> = [
      [640, 640], [1190, 640], [640, 1190], [1190, 1190],
      [915, 470], [915, 1360],
    ];
    for (const [px, py] of pillars) add('hieroglyph_pillar', px, py, 70, 70);
    // Destructible Pharaoh Sarcophagi
    add('sarcophagus', 510, 895, 110, 56);
    add('sarcophagus', 1280, 895, 110, 56);
    add('sarcophagus', 895, 620, 110, 56);
    add('sarcophagus', 895, 1220, 110, 56);
    add('sarcophagus', 470, 520, 100, 52);
    add('sarcophagus', 1330, 1320, 100, 52);
    // Destructible Large Clay Jars
    const jars: Array<[number, number]> = [
      [760, 760], [1090, 760], [760, 1090], [1090, 1090],
      [480, 1280], [1360, 520], [720, 440], [1140, 1420],
    ];
    for (const [jx, jy] of jars) add('clay_jar', jx, jy, 48, 48);

    // Extra loot crates around the Ancient Altar (16 total — more than other maps!)
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * 2 * i) / 8;
      crateSpawns.push({ x: W / 2 + Math.cos(a) * 165, y: H / 2 + Math.sin(a) * 165 });
    }
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * 2 * i) / 8 + 0.35;
      crateSpawns.push({ x: W / 2 + Math.cos(a) * 470, y: H / 2 + Math.sin(a) * 470 });
    }
    // Desert oasis stealth ferns in Pyramid ruins
    addBush(560, 640, 60, 'oasis');
    addBush(1340, 640, 60, 'oasis');
    addBush(560, 1260, 60, 'oasis');
    addBush(1340, 1260, 60, 'oasis');
    addBush(750, 950, 56, 'oasis');
    addBush(1150, 950, 56, 'oasis');

    return {
      mapId,
      width: W,
      height: H,
      obstacles,
      bushes,
      trampolines,
      crateSpawns,
      playerSpawn: { x: W / 2, y: H - 270 },
    };
  }

  // --- Dedicated Clan War 12v12 Map (3200 x 1800 px) ---
  // Blue Base Left (0..780), Red Base Right (2420..3200), 3 Wide Bridges/Corridors, Central Mass Arena
  const W = CONFIG.CLAN_ARENA_W;
  const H = CONFIG.CLAN_ARENA_H;

  // Chasm barriers separating Blue/Red zones from Center EXCEPT along the 3 wide bridges:
  // Bridge 1 (Top): y = 160..420
  // Bridge 2 (Mid): y = 740..1060
  // Bridge 3 (Bot): y = 1380..1640
  add('chasm', 820, 0, 150, 160);
  add('chasm', 820, 420, 150, 320);
  add('chasm', 820, 1060, 150, 320);
  add('chasm', 820, 1640, 150, 160);

  add('chasm', 2230, 0, 150, 160);
  add('chasm', 2230, 420, 150, 320);
  add('chasm', 2230, 1060, 150, 320);
  add('chasm', 2230, 1640, 150, 160);

  // Indestructible Tactical Bunkers (Blue base, Center clash zone, Red base)
  add('bunker', 540, 480, 110, 140);
  add('bunker', 540, 1180, 110, 140);
  add('bunker', 2550, 480, 110, 140);
  add('bunker', 2550, 1180, 110, 140);
  // Central Arena Bunkers
  add('bunker', 1240, 520, 120, 88);
  add('bunker', 1840, 520, 120, 88);
  add('bunker', 1240, 1190, 120, 88);
  add('bunker', 1840, 1190, 120, 88);
  add('bunker', 1540, 845, 120, 110);

  // Destructible Barricades on bridges and flanks
  const barricades: Array<[number, number, number, number]> = [
    [1040, 240, 44, 105], [2116, 240, 44, 105],
    [1040, 845, 44, 110], [2116, 845, 44, 110],
    [1040, 1455, 44, 105], [2116, 1455, 44, 105],
    [1540, 240, 120, 42], [1540, 1515, 120, 42],
    [1400, 860, 42, 85], [1758, 860, 42, 85],
  ];
  for (const [bx, by, bw, bh] of barricades) {
    add('barricade', bx, by, bw, bh);
  }

  // Tactical camo stealth zones on Clan War 12v12 flanks
  addBush(1160, 310, 68, 'camo');
  addBush(2040, 310, 68, 'camo');
  addBush(1160, 1490, 68, 'camo');
  addBush(2040, 1490, 68, 'camo');
  addBush(1440, 690, 62, 'camo');
  addBush(1760, 1110, 62, 'camo');

  return {
    mapId,
    width: W,
    height: H,
    obstacles,
    bushes,
    trampolines,
    crateSpawns,
    playerSpawn: { x: 340, y: H / 2 },
  };
}

const ARENA_BOT_NAMES = [
  'Кибер-Мишо', 'Неон-Алекс', 'Скейт-Дани', 'Уличен-Крис', 'Сянка-Нико',
  'Глич-Ема', 'Блейз-Владо', 'Турбо-Гери', 'Пиксел-Иво', 'Хром-Стеф',
  'Волт-Дени', 'Фрост-Тони', 'Слайм-Мони', 'Ронин-Петър', 'Крал-Макс',
  'Велвет-Рая', 'Спарк-Боян', 'Призма-Лина', 'Куейк-Жоро', 'Дрифт-Катя',
  'Ехо-Сашо', 'Лазер-Мира', 'Айрън-Коко', 'Тухла-Димо',
];

/**
 * Build the exact combatant spawn roster for the selected mode.
 * Strictly decoupled from city population (8/15/25)!
 */
export function buildCombatRoster(
  mode: CombatModeId,
  layout: CombatMapLayout,
  _playerHero: HeroDef,
  partyFriends: Array<{ id: string; nameBg: string; heroIdx: number }> = []
): { playerSpawn: { x: number; y: number }; bots: CombatBotSpawn[] } {
  const bots: CombatBotSpawn[] = [];
  const policies: Array<CombatBotSpawn['aiPolicy']> = ['chaser', 'kiter', 'flanker', 'charger'];
  const W = layout.width;
  const H = layout.height;
  const cx = W / 2;
  const cy = H / 2;

  const minSpawnY = Math.max(130, getArenaPlayableMinY(layout.mapId) + 26);

  if (mode === 'solo') {
    // Exactly 16 combatants: 1 Player (team 0) + 15 Enemy Bots (teams 1..15)
    const playerSpawn = { x: cx, y: H - 240 };
    for (let i = 0; i < 15; i++) {
      const a = (Math.PI * 2 * (i + 1)) / 16 + Math.PI / 2;
      const rad = 640 + (i % 2) * 110;
      const x = Math.max(130, Math.min(W - 130, cx + Math.cos(a) * rad));
      const y = Math.max(minSpawnY, Math.min(H - 130, cy + Math.sin(a) * rad));
      bots.push({
        id: `br_solo_bot_${i}`,
        nameBg: ARENA_BOT_NAMES[i % ARENA_BOT_NAMES.length],
        heroIdx: (i + 1) % CONFIG.HEROES.length,
        teamId: i + 1,
        isAlly: false,
        x,
        y,
        aiPolicy: policies[i % policies.length],
      });
    }
    return { playerSpawn, bots };
  }

  if (mode === 'duo') {
    // Exactly 16 combatants in 8 teams of 2:
    // Team 0: Player + 1 AI/Party Ally (Blue ring, moves with player, revives after 12s)
    // Teams 1..7: 14 Enemy Bots in 7 pairs
    const playerSpawn = { x: cx - 35, y: H - 240 };
    const partyPartner = partyFriends[0];
    bots.push({
      id: partyPartner ? `party_${partyPartner.id}` : 'duo_ally_0',
      nameBg: partyPartner ? `★ ${partyPartner.nameBg}` : 'Партньор ' + ARENA_BOT_NAMES[0],
      heroIdx: partyPartner ? partyPartner.heroIdx % CONFIG.HEROES.length : 1,
      teamId: 0,
      isAlly: true,
      x: cx + 45,
      y: H - 240,
      aiPolicy: 'flanker',
    });

    for (let team = 1; team <= 7; team++) {
      const a = (Math.PI * 2 * team) / 8 + Math.PI / 2;
      const rad = 670;
      const baseX = Math.max(170, Math.min(W - 170, cx + Math.cos(a) * rad));
      const baseY = Math.max(Math.max(170, minSpawnY + 20), Math.min(H - 170, cy + Math.sin(a) * rad));
      for (let m = 0; m < 2; m++) {
        const idx = (team - 1) * 2 + m + 1;
        bots.push({
          id: `duo_bot_${team}_${m}`,
          nameBg: ARENA_BOT_NAMES[idx % ARENA_BOT_NAMES.length],
          heroIdx: (idx + 2) % CONFIG.HEROES.length,
          teamId: team,
          isAlly: false,
          x: Math.max(110, Math.min(W - 110, baseX + (m === 0 ? -38 : 38))),
          y: Math.max(minSpawnY, Math.min(H - 110, baseY + (m === 0 ? -16 : 16))),
          aiPolicy: policies[idx % policies.length],
        });
      }
    }
    return { playerSpawn, bots };
  }

  if (mode === 'team3v3') {
    // Exactly 6 combatants: 3 Blue (Player + 2 Party/AI allies on team 0) vs 3 Red (team 1)
    const playerSpawn = { x: 240, y: cy };
    const blueSlots = [
      { x: 240, y: cy - 220 },
      { x: 240, y: cy + 220 },
    ];
    blueSlots.forEach((pos, idx) => {
      const pf = partyFriends[idx];
      bots.push({
        id: pf ? `party_${pf.id}` : `t3_blue_${idx}`,
        nameBg: pf ? `★ ${pf.nameBg}` : `Син ${ARENA_BOT_NAMES[idx]}`,
        heroIdx: pf ? pf.heroIdx % CONFIG.HEROES.length : (idx + 3) % CONFIG.HEROES.length,
        teamId: 0,
        isAlly: true,
        x: pos.x,
        y: pos.y,
        aiPolicy: policies[idx % policies.length],
      });
    });

    const redSlots = [
      { x: W - 240, y: cy - 220 },
      { x: W - 240, y: cy },
      { x: W - 240, y: cy + 220 },
    ];
    redSlots.forEach((pos, idx) => {
      bots.push({
        id: `t3_red_${idx}`,
        nameBg: `Червен ${ARENA_BOT_NAMES[idx + 5]}`,
        heroIdx: (idx + 8) % CONFIG.HEROES.length,
        teamId: 1,
        isAlly: false,
        x: pos.x,
        y: pos.y,
        aiPolicy: policies[(idx + 1) % policies.length],
      });
    });
    return { playerSpawn, bots };
  }

  // --- Clan War 12v12: Exactly 24 combatants (12 Blue vs 12 Red) on 3200 x 1800 ---
  const playerSpawn = { x: 280, y: H / 2 };
  // 11 Blue Allies spread across Blue Base (left) facing the 3 bridges
  for (let i = 0; i < 11; i++) {
    const lane = i % 3;
    const row = Math.floor(i / 3);
    const laneY = lane === 0 ? 290 : lane === 1 ? 900 : 1510;
    const pf = partyFriends[i];
    bots.push({
      id: pf ? `party_${pf.id}` : `clan_blue_${i}`,
      nameBg: pf ? `★ ${pf.nameBg}` : `Син-${i + 2}`,
      heroIdx: pf ? pf.heroIdx % CONFIG.HEROES.length : (i + 1) % CONFIG.HEROES.length,
      teamId: 0,
      isAlly: true,
      x: 200 + row * 120,
      y: Math.max(120, Math.min(H - 120, laneY + (row - 1.5) * 48)),
      aiPolicy: policies[i % policies.length],
    });
  }
  // 12 Red Enemies spread across Red Base (right) facing the 3 bridges
  for (let i = 0; i < 12; i++) {
    const lane = i % 3;
    const row = Math.floor(i / 3);
    const laneY = lane === 0 ? 290 : lane === 1 ? 900 : 1510;
    bots.push({
      id: `clan_red_${i}`,
      nameBg: `Червен-${i + 1}`,
      heroIdx: (i + 13) % CONFIG.HEROES.length,
      teamId: 1,
      isAlly: false,
      x: W - 200 - row * 120,
      y: Math.max(120, Math.min(H - 120, laneY + (row - 1.5) * 48)),
      aiPolicy: policies[(i + 2) % policies.length],
    });
  }
  return { playerSpawn, bots };
}

/**
 * Minimum playable Y coordinate for combat arenas.
 * Keeps actors, sparks, and bullets cleanly in front of the 2.5D North Back Wall (y = 0..120)
 * on the 3 themed arenas (police, pyramid, school) while keeping clan_war at standard margin.
 */
export function getArenaPlayableMinY(mapId: CombatMapId): number {
  return mapId === 'clan_war' ? 20 : 120;
}

/**
 * Push a circular actor cleanly out of all alive solid obstacles (including cell_bars & chasms)
 */
export function resolveCircleVsObstacles(
  x: number,
  y: number,
  radius: number,
  obstacles: ArenaObstacle[],
  worldW: number,
  worldH: number,
  minPlayableY = 20
): { x: number; y: number } {
  const minY = minPlayableY + radius;
  let nx = Math.max(radius + 20, Math.min(worldW - radius - 20, x));
  let ny = Math.max(minY, Math.min(worldH - radius - 20, y));

  for (const obs of obstacles) {
    if (!obs.alive) continue;
    const closestX = Math.max(obs.x, Math.min(obs.x + obs.w, nx));
    const closestY = Math.max(obs.y, Math.min(obs.y + obs.h, ny));
    const dx = nx - closestX;
    const dy = ny - closestY;
    const distSq = dx * dx + dy * dy;
    if (distSq < radius * radius) {
      if (distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        nx += (dx / dist) * push;
        ny += (dy / dist) * push;
      } else {
        // Center is inside rect — push out along shallowest axis
        const penLeft = Math.abs(nx - obs.x);
        const penRight = Math.abs(obs.x + obs.w - nx);
        const penTop = Math.abs(ny - obs.y);
        const penBottom = Math.abs(obs.y + obs.h - ny);
        const minPen = Math.min(penLeft, penRight, penTop, penBottom);
        if (minPen === penLeft) nx = obs.x - radius;
        else if (minPen === penRight) nx = obs.x + obs.w + radius;
        else if (minPen === penTop) ny = obs.y - radius;
        else ny = obs.y + obs.h + radius;
      }
    }
  }

  return {
    x: Math.max(radius + 20, Math.min(worldW - radius - 20, nx)),
    y: Math.max(minY, Math.min(worldH - radius - 20, ny)),
  };
}

/**
 * Check if a projectile hits a blocking obstacle.
 * Note: cell_bars and chasms have allowsProjectiles = true so bullets fly straight through!
 */
export function findProjectileObstacleHit(
  px: number,
  py: number,
  radius: number,
  obstacles: ArenaObstacle[]
): ArenaObstacle | null {
  for (const obs of obstacles) {
    if (!obs.alive || obs.allowsProjectiles) continue;
    if (
      px + radius >= obs.x &&
      px - radius <= obs.x + obs.w &&
      py + radius >= obs.y &&
      py - radius <= obs.y + obs.h
    ) {
      return obs;
    }
  }
  return null;
}

/**
 * Check if a projectile hits an active temporary Shield Storm barrier
 */
export function isBlockedByShieldBarrier(
  px: number,
  py: number,
  radius: number,
  barriers: ShieldBarrier[]
): boolean {
  for (const b of barriers) {
    if (b.timer <= 0) continue;
    if (
      px + radius >= b.x &&
      px - radius <= b.x + b.w &&
      py + radius >= b.y &&
      py - radius <= b.y + b.h
    ) {
      return true;
    }
  }
  return false;
}
