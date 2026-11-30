// ============================================================================
// MODULE: CITY — 7000x7000 Expandable Metropolis, 34 Plots, AI Citizens,
//                5 Operations, 4 Missions, 2 Events, Night Mode & Arena
// ============================================================================

import { AUDIO } from './audio';
import {
  ArenaBush,
  ArenaObstacle,
  ArenaTrampoline,
  buildCombatMapLayout,
  buildCombatRoster,
  COMBAT_MAPS,
  COMBAT_MODES,
  COMBAT_MODIFIERS,
  CombatMapChoice,
  CombatMapId,
  CombatModeId,
  CombatModifierId,
  computeMatchMvp,
  findProjectileObstacleHit,
  getArenaPlayableMinY,
  getSparkBonuses,
  getStormPhaseInfo,
  GroundTelegraph,
  isBlockedByShieldBarrier,
  isEntityVisibleToEnemy,
  isPointInBush,
  KillFeedEntry,
  MatchStatRow,
  MultiverseSpark,
  pickRandomModifier,
  resolveCircleVsObstacles,
  resolveMapSelection,
  ShieldBarrier,
} from './combat';
import { BuildingDef, CONFIG, HeroDef, OperationDef, ResourceBag } from './config';
import { NETWORK } from './network';
import {
  applyInertia,
  applyKnockbackImpulse,
  clampDt,
  computeCameraLookAhead,
  computeFeelerSteering,
  decayKnockback,
  isOnHoverboardTurboLane,
} from './physics';
import {
  advanceSuperCharge,
  applyHeroShotRecoil,
  BattleRoyaleReward,
  calculateBattleRoyaleReward,
  calculateStarvationDrain,
  calculateTeamMatchReward,
  clampToUnlockedWorld,
  createHeroGaitState,
  ExpansionTier,
  HeroGaitState,
  stepHeroGait,
  generateCityHousePlots,
  getBuildingCollisionRect,
  getDayNightPhase,
  getExpansionTier,
  getUnlockedWorldBounds,
  HousePlotDef,
} from './rules';
import { getHouseCollisionRect } from './playerHouse';
import { InputSnapshot } from './input';
import { QUICK_EMOTES, SOCIAL } from './social';

export type GameMode = 'city' | 'arena';

export type MissionType = 'fire' | 'police' | 'neon' | 'courier';

export interface MissionTarget {
  id: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  kind: 'fire' | 'beam' | 'thief' | 'billboard' | 'dropoff' | 'barricade';
  vx?: number;
  vy?: number;
  hitFlash?: number;
  alive: boolean;
}

export interface ActiveMission {
  type: MissionType;
  titleBg: string;
  objectiveBg: string;
  targets: MissionTarget[];
  timer: number;
  maxTimer: number;
  thiefDropTimer: number;
  circuitSolved: boolean;
  circuitRequested: boolean;
  reward: Partial<ResourceBag>;
}

export interface AiCitizen {
  id: string;
  nameBg: string;
  heroId: string;
  plotNumber: number;
  trophies: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  homeX: number;
  homeY: number;
  targetX: number;
  targetY: number;
  netTargetX?: number;
  netTargetY?: number;
  walkPhase: number;
  facingLeft: boolean;
  gait: HeroGaitState;
  waitTimer: number;
  fireCd: number;
  isCoopAlly: boolean;
  isPartyFriend?: boolean;
}

export interface ActiveOperation {
  def: OperationDef;
  phaseIndex: number; // 0, 1, 2
  phaseTextBg: string;
  timer: number;
  maxTimer: number;
  targetX: number;
  targetY: number;
  // Op 4 Armored Truck Escort
  truck?: {
    x: number;
    y: number;
    hp: number;
    maxHp: number;
    waveSpawned: number; // 0, 1, 2
    unloadProgress: number; // 0..1
  };
  // Op 5 Synchronous Bunker Locks & Mega-Drone Boss
  locks?: Array<{
    id: string;
    x: number;
    y: number;
    progress: number; // 0..1
    activated: boolean;
  }>;
  megaDrone?: {
    x: number;
    y: number;
    hp: number;
    maxHp: number;
    hitFlash: number;
    attackCd: number;
    angle: number;
  };
  // Base Ops 1-3 simple hold objective in phase 3
  extractProgress: number;
}

export type CityEventType = 'bank_heist' | 'neon_blackout';

export interface ActiveCityEvent {
  type: CityEventType;
  titleBg: string;
  descBg: string;
  timer: number;
  maxTimer: number;
  boss?: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    hp: number;
    maxHp: number;
    hitFlash: number;
    damageDealtByPlayer: number;
    payoutStep: number;
    waypointIdx: number;
  };
  generators?: Array<{
    id: string;
    x: number;
    y: number;
    progress: number; // 0..1
    restarted: boolean;
  }>;
}

export interface TrafficCar {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  lane: number; // 0=top right, 1=right down, 2=bottom left, 3=left up
  hitCooldown: number;
}

export interface StreetCrate {
  id: string;
  netId: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  respawnTimer: number;
  isArena?: boolean;
}

export interface EnemyUnit {
  id: string;
  kind: 'bandit' | 'drone' | 'robot_charger' | 'robot_turret' | 'arena_bot' | 'arena_miniboss' | 'op_enemy';
  aiPolicy: 'chaser' | 'kiter' | 'flanker' | 'charger' | 'turret';
  nameBg: string;
  heroStyleIdx: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  z?: number;
  vz?: number;
  leapVx?: number;
  leapVy?: number;
  hp: number;
  maxHp: number;
  speed: number;
  range: number;
  damage: number;
  attackCd: number;
  telegraphTimer: number;
  telegraphAngle: number;
  hitFlash: number;
  attackAnimTimer?: number;
  hitAnimTimer?: number;
  slowTimer: number;
  koTimer: number;
  alive: boolean;
  homeX: number;
  homeY: number;
  chestId?: string;
  teamId?: number;
  isAlly?: boolean;
  respawnTimer?: number;
  spawnShieldTimer?: number;
  inBush?: boolean;
  stealthBrokenTimer?: number;
  sparks?: number;
  kills?: number;
  damageDealt?: number;
  gait?: HeroGaitState;
  decisionCooldown?: number;
  cachedSteerAngle?: number;
}

export interface NightChest {
  id: string;
  x: number;
  y: number;
  opened: boolean;
  openProgress: number;
}

export interface GraffitiTagState {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  labelBg: string;
  tagged: boolean;
  progress: number;
}

export interface Projectile {
  active: boolean;
  fromPlayer: boolean;
  fromAlly?: boolean;
  isSuper?: boolean;
  teamId: number; // 0 = Player/Blue team, 1..15 = Enemy teams, -1 = neutral/city enemies
  ownerId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  color: string;
  life: number;
  maxLife: number;
  style: 'bubble' | 'ki' | 'silk' | 'blade' | 'heavy' | 'super_beam' | 'enemy';
  slows?: boolean;
  piercing?: boolean;
}

export interface PooledParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  text: string;
  color: string;
  bold?: boolean;
  life: number;
  maxLife: number;
}

export interface PlayerEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  z: number;
  vz: number;
  leapVx: number;
  leapVy: number;
  facingAngle: number;
  hp: number;
  maxHp: number;
  hunger: number; // 0..100
  superCharge: number; // 0..5
  reloadTimer: number;
  hoverboard: boolean;
  combatCooldown: number;
  speedBoostTimer: number;
  hitFlash: number;
  attackAnimTimer: number;
  hitAnimTimer: number;
  spawnShieldTimer: number; // 2.5s respawn invulnerability shield
  inBush: boolean;
  stealthBrokenTimer: number;
  passiveHealAccum: number;
  emoteIcon: string;
  emoteText: string;
  emoteColor: string;
  emoteTimer: number;
  walkPhase: number;
  gait: HeroGaitState;
  shotFaceTimer: number;
  knockbackVx: number;
  knockbackVy: number;
  onTurboLane: boolean;
  lastStepSign: number;
  squashX: number;
  squashY: number;
  dead: boolean;
  respawnTimer: number;
}

export interface GroundCrater {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
}

export interface ComicPopup {
  x: number;
  y: number;
  text: 'BAM!' | 'ZAP!' | 'CRACK!' | 'KO!';
  color: string;
  tilt: number;
  life: number;
  maxLife: number;
}

export interface ArenaState {
  active: boolean;
  combatMode: CombatModeId;
  mapId: CombatMapId;
  mapWidth: number;
  mapHeight: number;
  hasStorm: boolean;
  initialStormRadius: number;
  stormRadius: number;
  stormCenterX: number;
  stormCenterY: number;
  stormPhase: 1 | 2 | 3 | 4 | 5;
  stormPctPerSec: number;
  stormTickAccum: number;
  playerInStorm: boolean;
  startCountdown: number; // 3-2-1-СТАРТ!
  lastCountdownInt: number;
  startBannerTimer: number;
  totalCombatants: number;
  aliveCount: number;
  teamsAlive: number;
  totalTeams: number;
  blueScore: number;
  redScore: number;
  killTarget: number;
  kills: number;
  playerDamageDealt: number;
  playerSparks: number;
  allyAlive: boolean;
  modifierId: CombatModifierId | null;
  rouletteTimer: number;
  shieldStormTimer: number;
  obstacles: ArenaObstacle[];
  bushes: ArenaBush[];
  telegraphs: GroundTelegraph[];
  killFeed: KillFeedEntry[];
  spectating: boolean;
  spectateTargetId: string | null;
  spectateTargetName: string;
  pendingSoloRank: number;
  scoreboard: MatchStatRow[];
  playerIsMvp: boolean;
  trampolines: ArenaTrampoline[];
  sparks: MultiverseSpark[];
  shieldBarriers: ShieldBarrier[];
  elapsed: number;
  finished: boolean;
  result: BattleRoyaleReward | null;
}

export interface CityCallbacks {
  onOpenBuilding: (building: BuildingDef) => void;
  onVisitHousePlot: (plot: HousePlotDef) => void;
  onOpenCircuitMiniGame: () => void;
  onGrantReward: (reward: Partial<ResourceBag>, applyNightMultiplier: boolean, toastText?: string) => void;
  onPlayerCityDeath: () => void;
  onMissionCompleted: (missionType: MissionType) => void;
  onOperationCompleted: (op: OperationDef) => void;
  onArenaFinished: (reward: BattleRoyaleReward, kills: number, elapsed: number) => void;
  onToast: (message: string, tone?: 'info' | 'warn' | 'success' | 'event') => void;
}

const PARTICLE_POOL_SIZE = 384;
const PROJECTILE_POOL_SIZE = 360;
const FLOAT_TEXT_POOL_SIZE = 64;

const OX = CONFIG.PLAZA_OFFSET_X; // 2300
const OY = CONFIG.PLAZA_OFFSET_Y; // 2560

export class CitySimulation {
  public mode: GameMode = 'city';
  public cycleSeconds = 60;
  public eventCountdown = CONFIG.CITY_EVENT_INTERVAL;
  public nextEventIndex = 0;

  // Dynamic Expansion & 34 Numbered House Plots
  public population: 8 | 15 | 25 = 8;
  public expansionTier: ExpansionTier = 1;
  public playerHouseStage = 0;
  public housePlots: HousePlotDef[] = [];
  public aiCitizens: AiCitizen[] = [];

  public player: PlayerEntity;
  public hero: HeroDef;

  public cameraX = CONFIG.FOUNTAIN_X;
  public cameraY = CONFIG.FOUNTAIN_Y;
  public shakeTrauma = 0;
  public superFlashTimer = 0;
  public hitstopTimer = 0;
  public time = 0;

  public traffic: TrafficCar[] = [];
  public crates: StreetCrate[] = [];
  public enemies: EnemyUnit[] = [];
  public nightChests: NightChest[] = [];
  public graffitiWalls: GraffitiTagState[] = [];
  public projectiles: Projectile[] = [];
  public particles: PooledParticle[] = [];
  public floatingTexts: FloatingText[] = [];
  public craters: GroundCrater[] = [];
  public comicPopups: ComicPopup[] = [];

  public activeMission: ActiveMission | null = null;
  public activeOperation: ActiveOperation | null = null;
  public activeEvent: ActiveCityEvent | null = null;

  public arena: ArenaState = {
    active: false,
    combatMode: 'solo',
    mapId: 'police',
    mapWidth: CONFIG.ARENA_SIZE,
    mapHeight: CONFIG.ARENA_SIZE,
    hasStorm: true,
    initialStormRadius: 1064,
    stormRadius: 1064,
    stormCenterX: CONFIG.ARENA_SIZE / 2,
    stormCenterY: CONFIG.ARENA_SIZE / 2,
    stormPhase: 1,
    stormPctPerSec: 3,
    stormTickAccum: 0,
    playerInStorm: false,
    startCountdown: 0,
    lastCountdownInt: 0,
    startBannerTimer: 0,
    totalCombatants: 16,
    aliveCount: 16,
    teamsAlive: 16,
    totalTeams: 16,
    blueScore: 0,
    redScore: 0,
    killTarget: 0,
    kills: 0,
    playerDamageDealt: 0,
    playerSparks: 0,
    allyAlive: false,
    modifierId: null,
    rouletteTimer: 0,
    shieldStormTimer: 20,
    obstacles: [],
    bushes: [],
    telegraphs: [],
    killFeed: [],
    spectating: false,
    spectateTargetId: null,
    spectateTargetName: '',
    pendingSoloRank: 16,
    scoreboard: [],
    playerIsMvp: false,
    trampolines: [],
    sparks: [],
    shieldBarriers: [],
    elapsed: 0,
    finished: false,
    result: null,
  };

  public nearbyBuilding: BuildingDef | null = null;
  public nearbyPlot: HousePlotDef | null = null;
  public nearbyInteractHintBg: string | null = null;
  public holdProgress = 0;

  // CCTV free camera state
  public cctvActive = false;
  public cctvX = CONFIG.FOUNTAIN_X;
  public cctvY = CONFIG.FOUNTAIN_Y;

  private particleCursor = 0;
  private projectileCursor = 0;
  private floatCursor = 0;
  private wasNight = false;
  private attackTokensMax = 4;
  private frameCounter = 0;
  private arenaStartTrophies = 0;
  private sparkSeq = 1;
  private telegraphSeq = 1;
  private killFeedSeq = 1;
  private cycleOffsetSec = 60 - ((NETWORK.getServerTime() / 1000) % CONFIG.FULL_DAY_CYCLE);

  constructor(initialHero: HeroDef, initialPopulation: 8 | 15 | 25 = 8) {
    this.hero = initialHero;
    this.housePlots = generateCityHousePlots();
    this.player = this.createPlayer(initialHero, 1200 + OX, 1110 + OY);

    // Pre-allocate zero-GC ring buffers (sized for 24 combatants in 12v12 at 60fps)
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        size: 4,
        color: '#4ade80',
        life: 0,
        maxLife: 0.4,
      });
    }
    for (let i = 0; i < PROJECTILE_POOL_SIZE; i++) {
      this.projectiles.push({
        active: false,
        fromPlayer: true,
        fromAlly: false,
        teamId: 0,
        ownerId: 'player',
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        radius: 8,
        damage: 30,
        color: '#38bdf8',
        life: 0,
        maxLife: 0.8,
        style: 'ki',
      });
    }
    for (let i = 0; i < FLOAT_TEXT_POOL_SIZE; i++) {
      this.floatingTexts.push({
        active: false,
        x: 0,
        y: 0,
        text: '',
        color: '#ffffff',
        life: 0,
        maxLife: 1,
      });
    }

    this.initCityEntities();
    this.setPopulation(initialPopulation);
  }

  private createPlayer(hero: HeroDef, x: number, y: number): PlayerEntity {
    return {
      x,
      y,
      vx: 0,
      vy: 0,
      z: 0,
      vz: 0,
      leapVx: 0,
      leapVy: 0,
      facingAngle: -Math.PI / 2,
      hp: hero.maxHp,
      maxHp: hero.maxHp,
      hunger: 100,
      superCharge: 0,
      reloadTimer: 0,
      hoverboard: false,
      combatCooldown: 0,
      speedBoostTimer: 0,
      hitFlash: 0,
      attackAnimTimer: 0,
      hitAnimTimer: 0,
      spawnShieldTimer: 0,
      inBush: false,
      stealthBrokenTimer: 0,
      passiveHealAccum: 0,
      emoteIcon: '',
      emoteText: '',
      emoteColor: '#a3ff12',
      emoteTimer: 0,
      walkPhase: 0,
      gait: createHeroGaitState(0, false),
      shotFaceTimer: 0,
      knockbackVx: 0,
      knockbackVy: 0,
      onTurboLane: false,
      lastStepSign: 0,
      squashX: 1,
      squashY: 1,
      dead: false,
      respawnTimer: 0,
    };
  }

  public triggerPlayerEmote(emoteId: string): void {
    const def = QUICK_EMOTES.find((e) => e.id === emoteId);
    if (!def) return;
    this.player.emoteIcon = def.icon;
    this.player.emoteText = def.textBg;
    this.player.emoteColor = def.color;
    this.player.emoteTimer = 3.2;
    AUDIO.playClick();
  }

  /** Sync Plot #1 with player's Nick#ID and assign Party friends to adjacent plots (#2, #3...) */
  public syncSocialPlots(): void {
    const basePlots = generateCityHousePlots();
    const partyFriends = SOCIAL.getPartyFriends();

    for (let i = 0; i < this.housePlots.length; i++) {
      const plot = this.housePlots[i];
      if (plot.isPlayerPlot) {
        plot.ownerNameBg = SOCIAL.getDisplayTag();
        plot.isPartyFriend = false;
      } else {
        const friendSlotIdx = plot.plotNumber - 2; // Plot #2 -> 0, Plot #3 -> 1, Plot #4 -> 2
        if (friendSlotIdx >= 0 && friendSlotIdx < partyFriends.length) {
          const fr = partyFriends[friendSlotIdx];
          plot.ownerNameBg = `${fr.nickname}${fr.tagId}`;
          plot.ownerTrophies = fr.trophies;
          plot.stage = Math.max(3, fr.houseStage);
          plot.ownerHeroId = CONFIG.HEROES[fr.heroIdx % CONFIG.HEROES.length].id;
          plot.isPartyFriend = true;
        } else {
          const orig = basePlots[i];
          if (orig) {
            plot.ownerNameBg = orig.ownerNameBg;
            plot.ownerTrophies = orig.ownerTrophies;
            plot.stage = orig.stage;
            plot.ownerHeroId = orig.ownerHeroId;
          }
          plot.isPartyFriend = false;
        }
      }
    }

    // Update roaming AI citizens on party plots so they help in operations and show party badge
    for (const ai of this.aiCitizens) {
      const plot = this.housePlots.find((p) => p.plotNumber === ai.plotNumber);
      if (plot) {
        ai.nameBg = plot.ownerNameBg;
        ai.trophies = plot.ownerTrophies;
        ai.heroId = plot.ownerHeroId;
        ai.isPartyFriend = Boolean(plot.isPartyFriend);
        if (plot.isPartyFriend && this.activeOperation) {
          ai.isCoopAlly = true;
        }
      }
    }
  }

  public setHero(hero: HeroDef): void {
    const ratio = this.player.maxHp > 0 ? this.player.hp / this.player.maxHp : 1;
    this.hero = hero;
    this.player.maxHp = hero.maxHp;
    this.player.hp = Math.max(1, Math.round(hero.maxHp * ratio));
  }

  // --------------------------------------------------------------------------
  // DYNAMIC MAP EXPANSION & ROAMING AI CITIZENS (8 / 15 / 25 PLAYERS)
  // --------------------------------------------------------------------------
  public setPopulation(pop: 8 | 15 | 25, callbacks?: CityCallbacks): void {
    const prevTier = this.expansionTier;
    const nextTier = getExpansionTier(pop);
    this.population = pop;
    this.expansionTier = nextTier;

    // Sync active AI citizens = (population - 1), assigned to plots #2..#N
    const desiredAiCount = Math.max(0, pop - 1);
    const availablePlots = this.housePlots.filter(
      (p) => !p.isPlayerPlot && p.sectorTier <= nextTier
    );

    if (this.aiCitizens.length > desiredAiCount) {
      this.aiCitizens = this.aiCitizens.slice(0, desiredAiCount);
    } else {
      for (let i = this.aiCitizens.length; i < desiredAiCount; i++) {
        const plot = availablePlots[i % availablePlots.length];
        // Spread half near their plot and half roaming Central Square & districts
        const spawnNearPlaza = i < 6;
        const sx = spawnNearPlaza
          ? CONFIG.FOUNTAIN_X + Math.cos(i * 1.1) * 340
          : plot.interactX;
        const sy = spawnNearPlaza
          ? CONFIG.FOUNTAIN_Y + Math.sin(i * 1.1) * 240
          : plot.interactY;

        this.aiCitizens.push({
          id: `ai_citizen_${plot.plotNumber}_${i}`,
          nameBg: plot.ownerNameBg,
          heroId: plot.ownerHeroId,
          plotNumber: plot.plotNumber,
          trophies: plot.ownerTrophies,
          x: sx,
          y: sy,
          vx: 0,
          vy: 0,
          homeX: plot.interactX,
          homeY: plot.interactY,
          targetX: sx + (Math.random() - 0.5) * 320,
          targetY: sy + (Math.random() - 0.5) * 260,
          walkPhase: i * 0.7,
          facingLeft: false,
          gait: createHeroGaitState(i * 0.7, false),
          waitTimer: 0.4 + (i % 4) * 0.35,
          fireCd: 0.8,
          isCoopAlly: false,
        });
      }
    }

    // Clamp player inside new bounds if shrinking population back down
    if (this.mode === 'city') {
      const clamped = clampToUnlockedWorld(this.player.x, this.player.y, nextTier);
      this.player.x = clamped.x;
      this.player.y = clamped.y;
    }

    // Fire expansion celebration fanfare & official toasts when unlocking new sectors
    if (callbacks && nextTier > prevTier) {
      AUDIO.playExpand();
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.55);
      if (prevTier < 2 && nextTier >= 2) {
        callbacks.onToast(
          'ГРАДЪТ СЕ РАЗШИРИ: ОТКЛЮЧЕН СЕКТОР НЕОНОВИ ХЪЛМОВЕ!',
          'event'
        );
      }
      if (prevTier < 3 && nextTier >= 3) {
        callbacks.onToast(
          'ГРАДЪТ СЕ РАЗШИРИ: ОТКЛЮЧЕНО СТАРОТО ЛЕТИЩЕ И БУНКЕРЪТ!',
          'event'
        );
      }
    }
  }

  private initCityEntities(): void {
    // 8 moving city cars looping around the Times Square perimeter avenue (shifted by OX, OY)
    const carColors = ['#b91c1c', '#d97706', '#2563eb', '#475569', '#0f766e', '#eab308', '#64748b', '#7c2d12'];
    this.traffic = [
      { id: 'c1', x: 520 + OX, y: 342 + OY, vx: 210, vy: 0, w: 66, h: 34, color: carColors[0], lane: 0, hitCooldown: 0 },
      { id: 'c2', x: 1480 + OX, y: 342 + OY, vx: 210, vy: 0, w: 66, h: 34, color: carColors[1], lane: 0, hitCooldown: 0 },
      { id: 'c3', x: 2075 + OX, y: 650 + OY, vx: 0, vy: 200, w: 36, h: 64, color: carColors[2], lane: 1, hitCooldown: 0 },
      { id: 'c4', x: 2075 + OX, y: 1220 + OY, vx: 0, vy: 200, w: 36, h: 64, color: carColors[3], lane: 1, hitCooldown: 0 },
      { id: 'c5', x: 1750 + OX, y: 1500 + OY, vx: -210, vy: 0, w: 66, h: 34, color: carColors[4], lane: 2, hitCooldown: 0 },
      { id: 'c6', x: 760 + OX, y: 1500 + OY, vx: -210, vy: 0, w: 66, h: 34, color: carColors[5], lane: 2, hitCooldown: 0 },
      { id: 'c7', x: 320 + OX, y: 1180 + OY, vx: 0, vy: -200, w: 36, h: 64, color: carColors[6], lane: 3, hitCooldown: 0 },
      { id: 'c8', x: 320 + OX, y: 620 + OY, vx: 0, vy: -200, w: 36, h: 64, color: carColors[7], lane: 3, hitCooldown: 0 },
    ];

    // Breakable street crates scattered along Central Square & surrounding districts
    const crateCoords = [
      [740 + OX, 740 + OY],
      [785 + OX, 760 + OY],
      [1620 + OX, 750 + OY],
      [1665 + OX, 770 + OY],
      [760 + OX, 1110 + OY],
      [1520 + OX, 1080 + OY],
      [1040 + OX, 680 + OY],
      [1350 + OX, 680 + OY],
      [560 + OX, 960 + OY],
      [1840 + OX, 950 + OY],
      [4460, 3220],
      [4460, 3660],
      [2100, 3450],
      [3500, 1950],
    ];
    this.crates = crateCoords.map(([x, y], idx) => ({
      id: `crate_${idx}`,
      netId: `net_city_crate_${idx}`,
      x,
      y,
      hp: 80,
      maxHp: 80,
      hitFlash: 0,
      respawnTimer: 0,
    }));

    // Graffiti walls for Night Tagging
    this.graffitiWalls = CONFIG.GRAFFITI_WALLS.map((w) => ({
      ...w,
      tagged: false,
      progress: 0,
    }));
  }

  public spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    color: string,
    size = 5,
    maxLife = 0.4,
    z = 12,
    vz = 40
  ): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.size = size;
    p.color = color;
    p.life = maxLife;
    p.maxLife = maxLife;
  }

  public spawnBurst(x: number, y: number, color: string, count = 12, speed = 170): void {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = speed * (0.45 + Math.random() * 0.75);
      this.spawnParticle(
        x,
        y,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        color,
        3 + Math.random() * 4,
        0.28 + Math.random() * 0.25,
        14,
        65 + Math.random() * 60
      );
    }
  }

  public spawnFloatText(x: number, y: number, text: string, color = '#facc15', bold = false): void {
    const ft = this.floatingTexts[this.floatCursor];
    this.floatCursor = (this.floatCursor + 1) % FLOAT_TEXT_POOL_SIZE;
    ft.active = true;
    ft.x = x;
    ft.y = y;
    ft.text = text;
    ft.color = color;
    ft.bold = bold;
    ft.life = bold ? 1.25 : 1.05;
    ft.maxLife = ft.life;
  }

  public spawnCrater(x: number, y: number, radius = 34): void {
    this.craters.push({ x, y, radius, life: 16, maxLife: 16 });
    if (this.craters.length > 28) {
      this.craters.shift();
    }
  }

  public spawnComicPopup(x: number, y: number, text: ComicPopup['text'], color = '#facc15'): void {
    const tilt = (Math.random() * 2 - 1) * 0.22;
    this.comicPopups.push({ x, y, text, color, tilt, life: 0.65, maxLife: 0.65 });
    if (this.comicPopups.length > 16) {
      this.comicPopups.shift();
    }
  }

  private spawnProjectile(
    fromPlayer: boolean,
    ownerId: string,
    x: number,
    y: number,
    angle: number,
    speed: number,
    damage: number,
    range: number,
    color: string,
    style: Projectile['style'],
    radius = 8,
    slows = false,
    piercing = false,
    fromAlly = false,
    teamId = fromPlayer || fromAlly ? 0 : -1,
    isSuper = false
  ): void {
    const p = this.projectiles[this.projectileCursor];
    this.projectileCursor = (this.projectileCursor + 1) % PROJECTILE_POOL_SIZE;
    p.active = true;
    p.fromPlayer = fromPlayer;
    p.fromAlly = fromAlly;
    p.isSuper = isSuper;
    p.teamId = teamId;
    p.ownerId = ownerId;
    p.x = x;
    p.y = y;
    p.vx = Math.cos(angle) * speed;
    p.vy = Math.sin(angle) * speed;
    p.radius = radius;
    p.damage = damage;
    p.color = color;
    p.maxLife = range / Math.max(100, speed);
    p.life = p.maxLife;
    p.style = style;
    p.slows = slows;
    p.piercing = piercing;
  }

  public toggleDayNight(): boolean {
    const info = getDayNightPhase(this.cycleSeconds);
    const serverSec = (NETWORK.getServerTime() / 1000) % CONFIG.FULL_DAY_CYCLE;
    const targetSec = info.isNight ? 60 : CONFIG.DAY_DURATION + 45;
    this.cycleOffsetSec = (targetSec - serverSec + CONFIG.FULL_DAY_CYCLE) % CONFIG.FULL_DAY_CYCLE;
    this.cycleSeconds = targetSec;
    return !info.isNight;
  }

  public teleportToBuilding(buildingId: string): boolean {
    const b = CONFIG.BUILDINGS.find((item) => item.id === buildingId);
    if (!b) return false;
    if (b.minTier && b.minTier > this.expansionTier) return false;
    this.player.x = b.interactX;
    this.player.y = b.interactY;
    this.cameraX = b.interactX;
    this.cameraY = b.interactY;
    this.spawnBurst(b.interactX, b.interactY, '#4ade80', 18, 220);
    AUDIO.playSuper();
    return true;
  }

  public teleportToPlot(plotNumber: number): HousePlotDef | null {
    const plot = this.housePlots.find((p) => p.plotNumber === plotNumber);
    if (!plot || plot.sectorTier > this.expansionTier) return null;
    this.player.x = plot.interactX;
    this.player.y = plot.interactY;
    this.cameraX = plot.interactX;
    this.cameraY = plot.interactY;
    this.spawnBurst(plot.interactX, plot.interactY, '#38bdf8', 16, 200);
    AUDIO.playClick();
    return plot;
  }

  // --------------------------------------------------------------------------
  // 5 BIG OPERATIONS (3 Base + Op 4 Highway Blockade + Op 5 Co-op Bunker Assault)
  // --------------------------------------------------------------------------
  public startOperation(opId: OperationDef['id'], callbacks: CityCallbacks): boolean {
    const def = CONFIG.OPERATIONS.find((o) => o.id === opId);
    if (!def) return false;
    if (def.minTier > this.expansionTier) {
      AUDIO.playError();
      const reqPlayers = def.minTier === 2 ? '11+' : '21+';
      callbacks.onToast(`Операцията е заключена! Изисква ${reqPlayers} играчи в града.`, 'warn');
      return false;
    }

    // Clear previous operation enemies
    this.enemies = this.enemies.filter((e) => e.kind !== 'op_enemy');
    this.aiCitizens.forEach((a) => (a.isCoopAlly = false));

    const op: ActiveOperation = {
      def,
      phaseIndex: 0,
      phaseTextBg: def.phasesBg[0],
      timer: 180,
      maxTimer: 180,
      targetX: def.startX,
      targetY: def.startY,
      extractProgress: 0,
    };

    if (def.id === 'op_4_highway') {
      op.truck = {
        x: 3500,
        y: 520,
        hp: 700,
        maxHp: 700,
        waveSpawned: 0,
        unloadProgress: 0,
      };
      // Teleport player near Neon Hills highway approach if far away? Let them travel via Metro or drive,
      // and give clear nav arrow + Metro hint!
      callbacks.onToast(
        'ОПЕРАЦИЯ 4: Блокада на Магистралата! Ползвай Метро Хълмове или следвай стрелката до камиона!',
        'event'
      );
    } else if (def.id === 'op_5_bunker') {
      op.locks = [
        { id: 'lock_a', x: 420, y: 5920, progress: 0, activated: false },
        { id: 'lock_b', x: 660, y: 5920, progress: 0, activated: false },
      ];
      // Spawn Phase 1 outer runway guards
      for (let i = 0; i < 4; i++) {
        this.spawnOpEnemy(
          `op5_guard_${i}`,
          'Охрана на Пистата',
          440 + i * 75,
          5420 + (i % 2) * 55,
          175,
          i % 2 === 0 ? 'kiter' : 'chaser'
        );
      }
      // Rally up to 6 AI citizens to fight as Co-op Allies beside the player!
      this.aiCitizens.slice(0, 6).forEach((ai, idx) => {
        ai.isCoopAlly = true;
        ai.x = 540 + (idx - 2.5) * 55;
        ai.y = 5180 + (idx % 2) * 40;
      });
      callbacks.onToast(
        'ОПЕРАЦИЯ 5: Щурм на Бункера! 6 съюзни AI герои се присъединиха към атаката на Старото Летище!',
        'event'
      );
    } else {
      // Base Operations 1, 2, 3: spawn 3 guards at operation district start
      for (let i = 0; i < 3; i++) {
        this.spawnOpEnemy(
          `${def.id}_g_${i}`,
          'Оперативен Пазач',
          def.startX + (i - 1) * 90,
          def.startY + (i % 2) * 50,
          145,
          i === 0 ? 'kiter' : 'chaser'
        );
      }
      callbacks.onToast(`${def.titleBg} стартира! Следвай стрелката.`, 'event');
    }

    this.activeOperation = op;
    AUDIO.playSiren();
    return true;
  }

  private spawnOpEnemy(
    id: string,
    nameBg: string,
    x: number,
    y: number,
    hp: number,
    aiPolicy: EnemyUnit['aiPolicy']
  ): void {
    this.enemies.push({
      id: `${id}_${Date.now()}`,
      kind: 'op_enemy',
      aiPolicy,
      nameBg,
      heroStyleIdx: 0,
      x,
      y,
      vx: 0,
      vy: 0,
      hp,
      maxHp: hp,
      speed: aiPolicy === 'charger' ? 170 : 145,
      range: aiPolicy === 'kiter' ? 300 : 220,
      damage: 24,
      attackCd: 1.0,
      telegraphTimer: 0,
      telegraphAngle: 0,
      hitFlash: 0,
      slowTimer: 0,
      koTimer: 0,
      alive: true,
      homeX: x,
      homeY: y,
    });
  }

  private updateOperation(dt: number, input: InputSnapshot, callbacks: CityCallbacks): void {
    const op = this.activeOperation;
    if (!op) return;

    op.timer -= dt;
    if (op.timer <= 0) {
      this.activeOperation = null;
      this.enemies = this.enemies.filter((e) => e.kind !== 'op_enemy');
      this.aiCitizens.forEach((a) => (a.isCoopAlly = false));
      callbacks.onToast(`Времето за ${op.def.titleBg} изтече!`, 'warn');
      return;
    }

    const opEnemiesAlive = this.enemies.filter(
      (e) => e.kind === 'op_enemy' && e.alive && e.koTimer <= 0
    );

    // --- OPERATION 4: HIGHWAY BLOCKADE (Armored Truck Escort) ---
    if (op.def.id === 'op_4_highway' && op.truck) {
      const truck = op.truck;

      if (op.phaseIndex === 0) {
        // Phase 1: Meet armored truck at (3500, 520)
        op.targetX = truck.x;
        op.targetY = truck.y;
        if (Math.hypot(this.player.x - truck.x, this.player.y - truck.y) < 120) {
          op.phaseIndex = 1;
          op.phaseTextBg = op.def.phasesBg[1];
          truck.waveSpawned = 1;
          for (let i = 0; i < 3; i++) {
            this.spawnOpEnemy(
              `op4_w1_${i}`,
              'Магистрален Бандит',
              truck.x + 220 + i * 55,
              truck.y + (i - 1) * 70,
              145,
              i === 1 ? 'kiter' : 'chaser'
            );
          }
          AUDIO.playSiren();
          callbacks.onToast('Фаза 2: Защитавай бронирания камион! Вълна 1 бандити атакува!', 'warn');
        }
      } else if (op.phaseIndex === 1) {
        // Phase 2: Escort truck east along North Highway (3500 -> 4450)
        op.targetX = truck.x;
        op.targetY = truck.y;
        const playerNear = Math.hypot(this.player.x - truck.x, this.player.y - truck.y) < 320;
        if (playerNear && opEnemiesAlive.length === 0) {
          truck.x = Math.min(4450, truck.x + 135 * dt);
        } else if (playerNear) {
          truck.x = Math.min(4450, truck.x + 32 * dt);
        }

        // Spawn Wave 2 halfway down the highway
        if (truck.waveSpawned === 1 && truck.x >= 3960) {
          truck.waveSpawned = 2;
          for (let i = 0; i < 4; i++) {
            this.spawnOpEnemy(
              `op4_w2_${i}`,
              'Брониран Нападател',
              truck.x + 210 + i * 48,
              truck.y + (i - 1.5) * 65,
              165,
              i % 2 === 0 ? 'charger' : 'kiter'
            );
          }
          AUDIO.playSiren();
          callbacks.onToast('Вълна 2/2 бандити блокира магистралата! Отблъсни ги!', 'warn');
        }

        if (truck.x >= 4445 && opEnemiesAlive.length === 0) {
          op.phaseIndex = 2;
          op.phaseTextBg = op.def.phasesBg[2];
          callbacks.onToast('Фаза 3: Задръж Действие (E) до камиона, за да разтовариш ресурсите!', 'success');
        }
      } else if (op.phaseIndex === 2) {
        // Phase 3: Unload resources at base
        op.targetX = truck.x;
        op.targetY = truck.y;
        if (Math.hypot(this.player.x - truck.x, this.player.y - truck.y) < 115) {
          this.nearbyInteractHintBg = 'Разтовари камиона (задръж Действие)';
          if (input.actionHeld) {
            truck.unloadProgress = Math.min(1, truck.unloadProgress + dt / 2.2);
            this.holdProgress = truck.unloadProgress;
            if (truck.unloadProgress >= 1) {
              this.completeOperation(callbacks);
            }
          }
        }
      }
      return;
    }

    // --- OPERATION 5: CO-OP BUNKER ASSAULT (AI Allies + 2 Locks + Mega-Drone Guardian) ---
    if (op.def.id === 'op_5_bunker') {
      if (op.phaseIndex === 0) {
        op.targetX = 540;
        op.targetY = 5440;
        if (opEnemiesAlive.length === 0) {
          op.phaseIndex = 1;
          op.phaseTextBg = op.def.phasesBg[1];
          // Spawn defenders around the 2 synchronous locks
          this.spawnOpEnemy('op5_lock_g1', 'Бункер Охрана', 360, 5940, 165, 'kiter');
          this.spawnOpEnemy('op5_lock_g2', 'Бункер Охрана', 720, 5940, 165, 'charger');
          AUDIO.playPickup();
          callbacks.onToast('Фаза 2: Активирай 2-те синхронни ключалки пред Бункера (задръж Действие)!', 'event');
        }
      } else if (op.phaseIndex === 1 && op.locks) {
        const nextLock = op.locks.find((l) => !l.activated);
        if (nextLock) {
          op.targetX = nextLock.x;
          op.targetY = nextLock.y;
        }
        let activeCount = 0;
        for (const lock of op.locks) {
          if (lock.activated) {
            activeCount++;
            continue;
          }
          if (Math.hypot(this.player.x - lock.x, this.player.y - lock.y) < 82) {
            this.nearbyInteractHintBg = 'Активирай Бункер Ключалка (задръж Действие)';
            if (input.actionHeld) {
              lock.progress = Math.min(1, lock.progress + dt / 1.6);
              this.holdProgress = lock.progress;
              if (lock.progress >= 1) {
                lock.activated = true;
                activeCount++;
                AUDIO.playPickup();
                this.spawnBurst(lock.x, lock.y, '#a3ff12', 20, 210);
                callbacks.onToast(`Синхронна ключалка активирана (${activeCount}/2)!`, 'success');
              }
            }
          }
        }
        if (activeCount >= 2) {
          op.phaseIndex = 2;
          op.phaseTextBg = op.def.phasesBg[2];
          op.megaDrone = {
            x: 540,
            y: 6380,
            hp: 1150,
            maxHp: 1150,
            hitFlash: 0,
            attackCd: 1.4,
            angle: 0,
          };
          AUDIO.playSiren();
          this.shakeTrauma = 0.7;
          callbacks.onToast('Фаза 3: МЕГА-ДРОН ПАЗИТЕЛ се активира! Унищожи го заедно със съюзните AI герои!', 'event');
        }
      } else if (op.phaseIndex === 2 && op.megaDrone) {
        const boss = op.megaDrone;
        op.targetX = boss.x;
        op.targetY = boss.y;
        if (boss.hitFlash > 0) boss.hitFlash = Math.max(0, boss.hitFlash - dt);

        // Mega-Drone orbits bunker courtyard and fires radial bursts
        boss.angle += dt * 0.9;
        boss.x = 540 + Math.cos(boss.angle) * 140;
        boss.y = 6380 + Math.sin(boss.angle * 1.4) * 75;

        boss.attackCd -= dt;
        const distP = Math.hypot(this.player.x - boss.x, this.player.y - boss.y);
        if (boss.attackCd <= 0 && distP < 560) {
          boss.attackCd = 2.0;
          const aim = Math.atan2(this.player.y - boss.y, this.player.x - boss.x);
          for (const spread of [-0.22, 0, 0.22]) {
            this.spawnProjectile(
              false,
              'mega_drone',
              boss.x,
              boss.y - 18,
              aim + spread,
              430,
              28,
              520,
              '#ef4444',
              'enemy',
              11
            );
          }
        }

        if (boss.hp <= 0) {
          this.spawnBurst(boss.x, boss.y, '#a3ff12', 36, 300);
          this.shakeTrauma = 0.9;
          this.completeOperation(callbacks);
        }
      }
      return;
    }

    // --- BASE OPERATIONS 1, 2, 3 ---
    if (op.phaseIndex === 0) {
      op.targetX = op.def.startX;
      op.targetY = op.def.startY;
      if (opEnemiesAlive.length === 0) {
        op.phaseIndex = 1;
        op.phaseTextBg = op.def.phasesBg[1];
        for (let i = 0; i < 3; i++) {
          this.spawnOpEnemy(
            `${op.def.id}_w2_${i}`,
            'Командир на Бандата',
            op.def.startX + (i - 1) * 110,
            op.def.startY - 90,
            165,
            i === 1 ? 'charger' : 'kiter'
          );
        }
        callbacks.onToast(`Фаза 2/3: ${op.def.phasesBg[1]}`, 'info');
      }
    } else if (op.phaseIndex === 1) {
      op.targetX = op.def.startX;
      op.targetY = op.def.startY - 60;
      if (opEnemiesAlive.length === 0) {
        op.phaseIndex = 2;
        op.phaseTextBg = op.def.phasesBg[2];
        callbacks.onToast(`Фаза 3/3: Задръж Действие (E) на маркера!`, 'success');
      }
    } else {
      op.targetX = op.def.startX;
      op.targetY = op.def.startY;
      if (Math.hypot(this.player.x - op.targetX, this.player.y - op.targetY) < 95) {
        this.nearbyInteractHintBg = `${op.def.phasesBg[2]} (задръж Действие)`;
        if (input.actionHeld) {
          op.extractProgress = Math.min(1, op.extractProgress + dt / 1.8);
          this.holdProgress = op.extractProgress;
          if (op.extractProgress >= 1) {
            this.completeOperation(callbacks);
          }
        }
      }
    }
  }

  private completeOperation(callbacks: CityCallbacks): void {
    const op = this.activeOperation;
    if (!op) return;
    const def = op.def;
    this.activeOperation = null;
    this.enemies = this.enemies.filter((e) => e.kind !== 'op_enemy');
    this.aiCitizens.forEach((a) => (a.isCoopAlly = false));
    AUDIO.playExpand();
    callbacks.onGrantReward(def.reward, true, `${def.titleBg} ЗАВЪРШЕНА! Огромна награда!`);
    callbacks.onOperationCompleted(def);
  }

  // --------------------------------------------------------------------------
  // 4 CITY MISSIONS (Coordinates shifted by OX, OY)
  // --------------------------------------------------------------------------
  public startMission(type: MissionType, callbacks: CityCallbacks): void {
    if (this.mode !== 'city') return;

    if (type === 'fire') {
      AUDIO.playFire();
      this.activeMission = {
        type: 'fire',
        titleBg: 'Пожарна тревога',
        objectiveBg: 'Изгаси 3 огнища и разбий 2 горящи греди (с Атака).',
        timer: 90,
        maxTimer: 90,
        thiefDropTimer: 0,
        circuitSolved: false,
        circuitRequested: false,
        reward: { wood: 7, bricks: 6, coins: 65 },
        targets: [
          { id: 'f1', x: 640 + OX, y: 840 + OY, hp: 75, maxHp: 75, kind: 'fire', alive: true },
          { id: 'f2', x: 695 + OX, y: 880 + OY, hp: 75, maxHp: 75, kind: 'fire', alive: true },
          { id: 'f3', x: 615 + OX, y: 920 + OY, hp: 75, maxHp: 75, kind: 'fire', alive: true },
          { id: 'b1', x: 660 + OX, y: 950 + OY, hp: 90, maxHp: 90, kind: 'beam', alive: true },
          { id: 'b2', x: 725 + OX, y: 830 + OY, hp: 90, maxHp: 90, kind: 'beam', alive: true },
        ],
      };
      callbacks.onToast('ПОЖАР! Следвай стрелката, гаси огнищата и разбивай гредите.', 'warn');
    } else if (type === 'police') {
      AUDIO.playSiren();
      this.activeMission = {
        type: 'police',
        titleBg: 'Полицейско преследване',
        objectiveBg: 'Настигни и обезвреди бягащия крадец! Избягвай препятствията му.',
        timer: 80,
        maxTimer: 80,
        thiefDropTimer: 2.2,
        circuitSolved: false,
        circuitRequested: false,
        reward: { metal: 6, coins: 115 },
        targets: [
          {
            id: 'thief_1',
            x: 1180 + OX,
            y: 660 + OY,
            vx: 135,
            vy: 40,
            hp: 210,
            maxHp: 210,
            kind: 'thief',
            alive: true,
          },
        ],
      };
      callbacks.onToast('ПОЛИЦИЯ: Крадец бяга през площада! Залови го за Метал и Монети.', 'warn');
    } else if (type === 'neon') {
      AUDIO.playClick();
      const bbx = 1740 + OX;
      const bby = 780 + OY;
      this.activeMission = {
        type: 'neon',
        titleBg: 'Неонова поддръжка',
        objectiveBg: 'Стигни до повредения билборд, отблъсни дроновете и реши 3-секундната верига (Действие).',
        timer: 95,
        maxTimer: 95,
        thiefDropTimer: 0,
        circuitSolved: false,
        circuitRequested: false,
        reward: { chips: 5, coins: 85 },
        targets: [
          {
            id: 'billboard_1',
            x: bbx,
            y: bby,
            hp: 100,
            maxHp: 100,
            kind: 'billboard',
            alive: true,
          },
        ],
      };
      for (let i = 0; i < 3; i++) {
        const angle = (i * Math.PI * 2) / 3;
        this.enemies.push({
          id: `drone_${Date.now()}_${i}`,
          kind: 'drone',
          aiPolicy: i === 0 ? 'kiter' : 'flanker',
          nameBg: 'Дрон-пазач',
          heroStyleIdx: 0,
          x: bbx + Math.cos(angle) * 95,
          y: bby + Math.sin(angle) * 75,
          vx: 0,
          vy: 0,
          hp: 95,
          maxHp: 95,
          speed: 145,
          range: 250,
          damage: 22,
          attackCd: 1.2 + i * 0.4,
          telegraphTimer: 0,
          telegraphAngle: 0,
          hitFlash: 0,
          slowTimer: 0,
          koTimer: 0,
          alive: true,
          homeX: bbx,
          homeY: bby,
        });
      }
      callbacks.onToast('НЕОНОВА КУЛА: Стигни до билборда и оправи веригата под атака на дронове!', 'info');
    } else if (type === 'courier') {
      AUDIO.playPickup();
      this.activeMission = {
        type: 'courier',
        titleBg: 'Куриерска доставка',
        objectiveBg: 'Занеси крехката пратка до целта (ОРЪЖИЕТО Е ЗАКЛЮЧЕНО!). Пази се от трафика.',
        timer: 42,
        maxTimer: 42,
        thiefDropTimer: 0,
        circuitSolved: false,
        circuitRequested: false,
        reward: { coins: 110, food: 2, barter: 2 },
        targets: [
          {
            id: 'drop_1',
            x: 540 + OX,
            y: 1130 + OY,
            hp: 1,
            maxHp: 1,
            kind: 'dropoff',
            alive: true,
          },
        ],
      };
      callbacks.onToast('КУРИЕР: Носиш крехка пратка — не можеш да стреляш! Побързай!', 'info');
    }
  }

  public completeNeonCircuit(success: boolean, callbacks: CityCallbacks): void {
    if (!this.activeMission || this.activeMission.type !== 'neon') return;
    this.activeMission.circuitRequested = false;
    if (success) {
      this.activeMission.circuitSolved = true;
      const reward = this.activeMission.reward;
      this.activeMission = null;
      this.enemies = this.enemies.filter((e) => e.kind !== 'drone');
      callbacks.onGrantReward(reward, true, 'Билбордът е поправен! +Неонови чипове');
      callbacks.onMissionCompleted('neon');
    } else {
      callbacks.onToast('Веригата прекъсна! Опитай отново до билборда.', 'warn');
    }
  }

  // --------------------------------------------------------------------------
  // 2 DYNAMIC CITY EVENTS (Every 4 min, coordinates shifted by OX, OY)
  // --------------------------------------------------------------------------
  public triggerCityEvent(forcedType: CityEventType | undefined, callbacks: CityCallbacks): void {
    if (this.mode !== 'city') return;
    const type: CityEventType = forcedType ?? (this.nextEventIndex % 2 === 0 ? 'bank_heist' : 'neon_blackout');
    this.nextEventIndex++;
    AUDIO.playSiren();

    if (type === 'bank_heist') {
      this.activeEvent = {
        type: 'bank_heist',
        titleBg: 'СЪБИТИЕ: Обир на Банката!',
        descBg: 'Брониран бос-крадец бяга с плячката! Нанасяй щети за голям дял Монети и Метал.',
        timer: CONFIG.BANK_HEIST_DURATION,
        maxTimer: CONFIG.BANK_HEIST_DURATION,
        boss: {
          x: 700 + OX,
          y: 700 + OY,
          vx: 115,
          vy: 0,
          hp: 950,
          maxHp: 950,
          hitFlash: 0,
          damageDealtByPlayer: 0,
          payoutStep: 0,
          waypointIdx: 0,
        },
      };
      callbacks.onToast('СИРЕНА! Обир на Банката — атакувай бронирания бос-крадец на площада!', 'event');
    } else {
      this.activeEvent = {
        type: 'neon_blackout',
        titleBg: 'СЪБИТИЕ: Неонов Срив!',
        descBg: 'Площадът потъна в мрак! Рестартирай 3 генератора (задръж Действие) и избягвай роботите.',
        timer: CONFIG.NEON_BLACKOUT_DURATION,
        maxTimer: CONFIG.NEON_BLACKOUT_DURATION,
        generators: [
          { id: 'gen_1', x: 840 + OX, y: 760 + OY, progress: 0, restarted: false },
          { id: 'gen_2', x: 1560 + OX, y: 760 + OY, progress: 0, restarted: false },
          { id: 'gen_3', x: 1200 + OX, y: 1125 + OY, progress: 0, restarted: false },
        ],
      };
      const robotSpots: Array<[number, number, 'robot_charger' | 'robot_turret']> = [
        [920 + OX, 810 + OY, 'robot_charger'],
        [1490 + OX, 810 + OY, 'robot_turret'],
        [1200 + OX, 1050 + OY, 'robot_charger'],
      ];
      robotSpots.forEach(([x, y, kind], idx) => {
        this.enemies.push({
          id: `event_robot_${Date.now()}_${idx}`,
          kind,
          aiPolicy: kind === 'robot_charger' ? 'charger' : 'turret',
          nameBg: kind === 'robot_charger' ? 'Робот-Щурмовак' : 'Охранителна Кула',
          heroStyleIdx: 0,
          x,
          y,
          vx: 0,
          vy: 0,
          hp: 170,
          maxHp: 170,
          speed: kind === 'robot_charger' ? 165 : 0,
          range: kind === 'robot_turret' ? 320 : 190,
          damage: 34,
          attackCd: 1.4,
          telegraphTimer: 0,
          telegraphAngle: 0,
          hitFlash: 0,
          slowTimer: 0,
          koTimer: 0,
          alive: true,
          homeX: x,
          homeY: y,
        });
      });
      callbacks.onToast('НЕОНОВ СРИВ! Рестартирай 3-те генератора за 60 секунди!', 'event');
    }
  }

  // --------------------------------------------------------------------------
  // NIGHT BANDITS & CHESTS
  // --------------------------------------------------------------------------
  private spawnNightEntities(): void {
    this.nightChests = [
      { id: 'nchest_1', x: 540 + OX, y: 760 + OY, opened: false, openProgress: 0 },
      { id: 'nchest_2', x: 1840 + OX, y: 860 + OY, opened: false, openProgress: 0 },
      { id: 'nchest_3', x: 1200 + OX, y: 230 + OY, opened: false, openProgress: 0 },
    ];
    this.graffitiWalls.forEach((w) => {
      w.tagged = false;
      w.progress = 0;
    });

    this.enemies = this.enemies.filter((e) => e.kind !== 'bandit');
    this.nightChests.forEach((chest, idx) => {
      for (let j = 0; j < 2; j++) {
        this.enemies.push({
          id: `bandit_${idx}_${j}`,
          kind: 'bandit',
          aiPolicy: j === 0 ? 'chaser' : 'kiter',
          nameBg: j === 0 ? 'Нощен Бандит' : 'Неонов Снайпер',
          heroStyleIdx: j,
          x: chest.x + (j === 0 ? -48 : 48),
          y: chest.y + 28,
          vx: 0,
          vy: 0,
          hp: 130,
          maxHp: 130,
          speed: j === 0 ? 155 : 135,
          range: j === 0 ? 180 : 290,
          damage: 26,
          attackCd: 1.1 + j * 0.4,
          telegraphTimer: 0,
          telegraphAngle: 0,
          hitFlash: 0,
          slowTimer: 0,
          koTimer: 0,
          alive: true,
          homeX: chest.x,
          homeY: chest.y,
          chestId: chest.id,
        });
      }
    });
  }

  private despawnNightEntities(): void {
    this.nightChests = [];
    this.enemies = this.enemies.filter((e) => e.kind !== 'bandit');
  }

  // --------------------------------------------------------------------------
  // MODULE: COMBAT v2 — 4 Modes (Solo 16, Duo 8x2, 3v3 6, Clan 12v12 24)
  // Strictly decoupled from City Population (8/15/25)
  // --------------------------------------------------------------------------
  public enterCombatMatch(
    combatMode: CombatModeId,
    mapChoice: CombatMapChoice,
    currentHeroTrophies: number
  ): void {
    this.mode = 'arena';
    this.cctvActive = false;
    this.activeMission = null;
    this.activeOperation = null;
    this.activeEvent = null;
    this.projectiles.forEach((p) => (p.active = false));
    NETWORK.resetSessionClaims();

    const modeDef = COMBAT_MODES[combatMode];
    const mapId = resolveMapSelection(combatMode, mapChoice);
    const layout = buildCombatMapLayout(mapId);
    const partyFriends = SOCIAL.getPartyFriends().map((f) => ({
      id: f.id,
      nameBg: `${f.nickname}${f.tagId}`,
      heroIdx: f.heroIdx,
    }));
    const roster = buildCombatRoster(combatMode, layout, this.hero, partyFriends);
    const modifierId = modeDef.hasModifiers ? pickRandomModifier() : null;

    this.player = this.createPlayer(this.hero, roster.playerSpawn.x, roster.playerSpawn.y);
    this.player.hunger = 100;
    this.cameraX = this.player.x;
    this.cameraY = this.player.y;

    const initialStormRadius = Math.max(layout.width, layout.height) * 0.56;

    this.arena = {
      active: true,
      combatMode,
      mapId,
      mapWidth: layout.width,
      mapHeight: layout.height,
      hasStorm: modeDef.hasStorm,
      initialStormRadius,
      stormRadius: initialStormRadius,
      stormCenterX: layout.width / 2,
      stormCenterY: layout.height / 2,
      stormPhase: 1,
      stormPctPerSec: 3,
      stormTickAccum: 0,
      playerInStorm: false,
      startCountdown: 3.0,
      lastCountdownInt: 4,
      startBannerTimer: 0,
      totalCombatants: modeDef.totalCombatants,
      aliveCount: modeDef.totalCombatants,
      teamsAlive: modeDef.teamCount,
      totalTeams: modeDef.teamCount,
      blueScore: 0,
      redScore: 0,
      killTarget: modeDef.killTarget,
      kills: 0,
      playerDamageDealt: 0,
      playerSparks: 0,
      allyAlive: combatMode === 'duo',
      modifierId,
      rouletteTimer: modeDef.hasModifiers ? 2.0 : 0,
      shieldStormTimer: 16,
      obstacles: layout.obstacles,
      bushes: layout.bushes,
      telegraphs: [],
      killFeed: [],
      spectating: false,
      spectateTargetId: null,
      spectateTargetName: '',
      pendingSoloRank: modeDef.totalCombatants,
      scoreboard: [],
      playerIsMvp: false,
      trampolines: layout.trampolines,
      sparks: [],
      shieldBarriers: [],
      elapsed: 0,
      finished: false,
      result: null,
    };

    // Spawn exact combatant count for selected mode (zero dependency on city population!)
    this.enemies = roster.bots.map((spawn) => {
      const botHero = CONFIG.HEROES[spawn.heroIdx % CONFIG.HEROES.length];
      return {
        id: spawn.id,
        kind: 'arena_bot',
        aiPolicy: spawn.aiPolicy,
        nameBg: spawn.nameBg,
        heroStyleIdx: spawn.heroIdx % CONFIG.HEROES.length,
        x: spawn.x,
        y: spawn.y,
        vx: 0,
        vy: 0,
        z: 0,
        vz: 0,
        leapVx: 0,
        leapVy: 0,
        hp: Math.round(botHero.maxHp * 0.85),
        maxHp: Math.round(botHero.maxHp * 0.85),
        speed: botHero.speed * 0.84,
        range: botHero.range * 0.9,
        damage: Math.round(botHero.damage * 0.65),
        attackCd: 0.7 + Math.random() * 0.5,
        telegraphTimer: 0,
        telegraphAngle: 0,
        hitFlash: 0,
        slowTimer: 0,
        koTimer: 0,
        alive: true,
        homeX: spawn.x,
        homeY: spawn.y,
        teamId: spawn.teamId,
        isAlly: spawn.isAlly,
        respawnTimer: 0,
        spawnShieldTimer: 0,
        inBush: false,
        stealthBrokenTimer: 0,
        sparks: 0,
        kills: 0,
        damageDealt: 0,
        gait: createHeroGaitState(spawn.heroIdx * 0.6, false),
      };
    });

    // Random Modifier: "Нашествие на Мини-Босове" -> 2 big Guardian Robots in center (4 Sparks each!)
    if (modifierId === 'mini_bosses') {
      const cx = layout.width / 2;
      const cy = layout.height / 2;
      [
        { id: 'mini_boss_1', x: cx - 125, y: cy },
        { id: 'mini_boss_2', x: cx + 125, y: cy },
      ].forEach((mb, idx) => {
        this.enemies.push({
          id: mb.id,
          kind: 'arena_miniboss',
          aiPolicy: 'charger',
          nameBg: `Робот-Пазител #${idx + 1}`,
          heroStyleIdx: 0,
          x: mb.x,
          y: mb.y,
          vx: 0,
          vy: 0,
          hp: 920,
          maxHp: 920,
          speed: 135,
          range: 280,
          damage: 42,
          attackCd: 1.1,
          telegraphTimer: 0,
          telegraphAngle: 0,
          hitFlash: 0,
          slowTimer: 0,
          koTimer: 0,
          alive: true,
          homeX: mb.x,
          homeY: mb.y,
          teamId: 99,
          isAlly: false,
        });
      });
    }

    // Spawn Map Crates with unique netId (Solo/Duo drop Multiverse Sparks; Pyramid has extra crates around Altar)
    this.crates = layout.crateSpawns.map((pos, i) => ({
      id: `arena_crate_${i}`,
      netId: `net_arena_crate_${mapId}_${i}_${Date.now()}`,
      x: pos.x,
      y: pos.y,
      hp: 115,
      maxHp: 115,
      hitFlash: 0,
      respawnTimer: 0,
      isArena: true,
    }));

    this.arenaStartTrophies = currentHeroTrophies;
    this.attackTokensMax = combatMode === 'clan12v12' ? 10 : 5;
    AUDIO.playSuper();
  }

  private spawnMultiverseSpark(x: number, y: number, count = 1): void {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / Math.max(1, count) + Math.random() * 0.7;
      const spd = count > 1 ? 85 + Math.random() * 45 : 35;
      const id = `spark_${this.sparkSeq++}`;
      this.arena.sparks.push({
        id,
        netId: `net_${id}_${Math.round(x)}_${Math.round(y)}`,
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        bobPhase: Math.random() * Math.PI * 2,
        collected: false,
      });
    }
  }

  private pushKillFeed(
    killerName: string,
    victimName: string,
    isPlayerKiller: boolean,
    isPlayerVictim: boolean
  ): void {
    const entry: KillFeedEntry = {
      id: `kf_${this.killFeedSeq++}`,
      killerName,
      victimName,
      isPlayerKiller,
      isPlayerVictim,
      timer: 4.0,
    };
    this.arena.killFeed = [entry, ...this.arena.killFeed].slice(0, 3);
  }

  /** Exit Solo/Duo Spectator Mode immediately to show final Match Results */
  public finishSpectatingNow(callbacks: CityCallbacks): void {
    if (this.mode !== 'arena' || this.arena.finished || !this.arena.spectating) return;
    this.arena.spectating = false;
    this.finishBattleRoyale(this.arena.pendingSoloRank, callbacks);
  }

  public returnToCity(): void {
    this.mode = 'city';
    this.arena.active = false;
    this.arena.finished = false;
    this.projectiles.forEach((p) => (p.active = false));
    this.enemies = [];
    this.initCityEntities();
    this.player = this.createPlayer(this.hero, 1200 + OX, 1110 + OY);
    this.cameraX = this.player.x;
    this.cameraY = this.player.y;
    const info = getDayNightPhase(this.cycleSeconds);
    this.wasNight = info.isNight;
    if (info.isNight) {
      this.spawnNightEntities();
    }
  }

  // --------------------------------------------------------------------------
  // MAIN SIMULATION STEP (clamped dt <= 0.05s)
  // --------------------------------------------------------------------------
  public update(
    rawDt: number,
    input: InputSnapshot,
    callbacks: CityCallbacks,
    isTitleTour: boolean,
    tourTarget: { x: number; y: number } | null
  ): void {
    const dt = clampDt(rawDt);
    this.time += dt;
    this.frameCounter++;

    this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 1.9);
    this.superFlashTimer = Math.max(0, this.superFlashTimer - dt);
    if (this.craters.length > 0) {
      for (const c of this.craters) c.life -= dt;
      this.craters = this.craters.filter((c) => c.life > 0);
    }
    if (this.comicPopups.length > 0) {
      for (const cp of this.comicPopups) {
        cp.life -= dt;
        cp.y -= 26 * dt;
      }
      this.comicPopups = this.comicPopups.filter((cp) => cp.life > 0);
    }
    this.updateParticlesAndTexts(dt);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    if (isTitleTour) {
      this.cycleSeconds = (this.cycleSeconds + dt) % CONFIG.FULL_DAY_CYCLE;
      this.updateTraffic(dt, false);
      this.updateAiCitizens(dt);
      const angle = this.time * 0.16;
      this.cameraX = CONFIG.FOUNTAIN_X + Math.cos(angle) * 260;
      this.cameraY = CONFIG.FOUNTAIN_Y + Math.sin(angle) * 165;
      return;
    }

    if (tourTarget) {
      this.updateTraffic(dt, false);
      const lerp = 1 - Math.exp(-3.4 * dt);
      this.cameraX += (tourTarget.x - this.cameraX) * lerp;
      this.cameraY += (tourTarget.y - this.cameraY) * lerp;
      return;
    }

    // House Stage 12 CCTV Free Camera mode
    if (this.cctvActive && this.mode === 'city') {
      this.updateTraffic(dt, false);
      this.updateAiCitizens(dt);
      const camSpeed = 620;
      const bounds = getUnlockedWorldBounds(this.expansionTier);
      this.cctvX = Math.max(bounds.minX, Math.min(bounds.maxX, this.cctvX + input.moveX * camSpeed * dt));
      this.cctvY = Math.max(bounds.minY, Math.min(bounds.maxY, this.cctvY + input.moveY * camSpeed * dt));
      const lerp = 1 - Math.exp(-8 * dt);
      this.cameraX += (this.cctvX - this.cameraX) * lerp;
      this.cameraY += (this.cctvY - this.cameraY) * lerp;
      return;
    }

    if (this.mode === 'city') {
      this.updateCity(dt, input, callbacks);
    } else {
      this.updateArena(dt, input, callbacks);
    }
  }

  private updateCity(dt: number, input: InputSnapshot, callbacks: CityCallbacks): void {
    // 1. Unified Server-Clock Day/Night cycle progression (7-minute synchronized loop)
    this.cycleSeconds = ((NETWORK.getServerTime() / 1000) + this.cycleOffsetSec) % CONFIG.FULL_DAY_CYCLE;
    if (this.player.emoteTimer > 0) {
      this.player.emoteTimer = Math.max(0, this.player.emoteTimer - dt);
    }
    const dayNight = getDayNightPhase(this.cycleSeconds);
    if (dayNight.isNight && !this.wasNight) {
      this.wasNight = true;
      this.spawnNightEntities();
      callbacks.onToast('НЕОНОВА НОЩ! Награди x1.5, нощни бандити, графити стени и Таен Търговец!', 'event');
    } else if (!dayNight.isNight && this.wasNight) {
      this.wasNight = false;
      this.despawnNightEntities();
      callbacks.onToast('Изгря нов градски ден в SHAMABOND.', 'info');
    }

    // 2. Dynamic City Events every 4 minutes
    if (!this.activeEvent) {
      this.eventCountdown -= dt;
      if (this.eventCountdown <= 0) {
        this.eventCountdown = CONFIG.CITY_EVENT_INTERVAL;
        this.triggerCityEvent(undefined, callbacks);
      }
    } else {
      this.updateCityEvent(dt, input, callbacks);
    }

    // 3. Handle city death respawn countdown (5s outside Your House Plot #1)
    if (this.player.dead) {
      this.player.respawnTimer -= dt;
      if (this.player.respawnTimer <= 0) {
        const house = CONFIG.BUILDINGS.find((b) => b.id === 'house')!;
        this.player.dead = false;
        this.player.hp = this.player.maxHp;
        this.player.hunger = Math.max(45, this.player.hunger);
        this.player.x = house.interactX;
        this.player.y = house.interactY;
        this.spawnBurst(this.player.x, this.player.y, '#4ade80', 16, 180);
        callbacks.onToast('Съживен пред Твоята Къща (Парцел #1)!', 'info');
      }
      this.updateTraffic(dt, false);
      return;
    }

    // 4. Hunger drain & starvation damage
    this.player.hunger = Math.max(0, this.player.hunger - CONFIG.HUNGER_DRAIN_PER_SEC * dt);
    if (this.player.hunger <= 0) {
      this.player.hoverboard = false;
      const drain = calculateStarvationDrain(0, this.player.maxHp, dt);
      this.player.hp -= drain;
      if (this.player.hp <= 0) {
        this.killPlayerInCity('Глад', callbacks);
        return;
      }
    }

    // 5. Player Movement, Sprint, Hoverboard, Attack, Super
    this.updatePlayerControls(dt, input, callbacks, false);

    // 6. Traffic & Roaming AI Citizens (distance-throttled for 60fps!)
    this.updateTraffic(dt, true, callbacks);
    this.updateAiCitizens(dt);

    // 7. Street Crates respawn
    for (const crate of this.crates) {
      if (crate.hitFlash > 0) crate.hitFlash = Math.max(0, crate.hitFlash - dt);
      if (crate.hp <= 0) {
        crate.respawnTimer -= dt;
        if (crate.respawnTimer <= 0) {
          crate.hp = crate.maxHp;
        }
      }
    }

    // 8. Active Mission & Active Big Operation updates
    if (this.activeMission) {
      this.updateMission(dt, input, callbacks);
    }

    // 9. Enemies & Projectiles
    this.updateEnemies(dt, callbacks, false);
    this.updateProjectiles(dt, callbacks, false);

    // 10. Nearby Buildings, AI House Plots (Visiting), Night Chests & Graffiti
    this.updateCityInteractions(dt, input, dayNight.isNight, callbacks);

    // 11. Active Operation progress (runs after interactions so hold hints can override cleanly)
    if (this.activeOperation) {
      this.updateOperation(dt, input, callbacks);
    }

    // 12. Smooth camera follow with directional look-ahead (up to 45px) clamped to world bounds
    const bounds = getUnlockedWorldBounds(this.expansionTier);
    const cam = computeCameraLookAhead(
      this.cameraX,
      this.cameraY,
      this.player.x,
      this.player.y,
      this.player.vx,
      this.player.vy,
      input.attackAimActive,
      input.attackAimAngle,
      dt,
      45
    );
    this.cameraX = Math.max(bounds.minX, Math.min(bounds.maxX, cam.x));
    this.cameraY = Math.max(bounds.minY, Math.min(bounds.maxY, cam.y));
  }

  /**
   * 60fps-Optimized Distance-Throttled AI Citizen Loop:
   * - Citizens within 1100px of camera update every frame.
   * - Distant citizens update 1/6th as often (6x step) so 25+ AI players cost ~0.1ms/frame!
   * - During Operation 5 (Co-op Bunker Assault), up to 6 allied AI heroes actively fight beside player!
   */
  private updateAiCitizens(dt: number): void {
    const bounds = getUnlockedWorldBounds(this.expansionTier);
    const op5Active = this.activeOperation?.def.id === 'op_5_bunker';

    for (let i = 0; i < this.aiCitizens.length; i++) {
      const ai = this.aiCitizens[i];
      const distCam = Math.hypot(ai.x - this.cameraX, ai.y - this.cameraY);
      const isFar = distCam > 1100 && !ai.isCoopAlly;
      if (isFar && i % 6 !== this.frameCounter % 6) {
        continue;
      }
      const stepDt = isFar ? dt * 6 : dt;

      // Co-op Operation 5 AI combat support
      if (op5Active && ai.isCoopAlly && this.activeOperation) {
        ai.fireCd = Math.max(0, ai.fireCd - stepDt);
        // Find nearest operation enemy or Mega-Drone boss
        let targetX = this.activeOperation.targetX;
        let targetY = this.activeOperation.targetY;
        let hasCombatTarget = false;
        let bestDist = 650;

        for (const e of this.enemies) {
          if (e.kind !== 'op_enemy' || !e.alive || e.koTimer > 0) continue;
          const d = Math.hypot(e.x - ai.x, e.y - ai.y);
          if (d < bestDist) {
            bestDist = d;
            targetX = e.x;
            targetY = e.y;
            hasCombatTarget = true;
          }
        }
        if (this.activeOperation.megaDrone && this.activeOperation.megaDrone.hp > 0) {
          const boss = this.activeOperation.megaDrone;
          const d = Math.hypot(boss.x - ai.x, boss.y - ai.y);
          if (d < 780) {
            bestDist = d;
            targetX = boss.x;
            targetY = boss.y;
            hasCombatTarget = true;
          }
        }

        const dx = targetX - ai.x;
        const dy = targetY - ai.y;
        const dist = Math.hypot(dx, dy) || 1;
        const aiHero = CONFIG.HEROES.find((h) => h.id === ai.heroId);
        if (dist > (hasCombatTarget ? 210 : 120)) {
          ai.vx = (dx / dist) * 185;
          ai.vy = (dy / dist) * 185;
          ai.x += ai.vx * stepDt;
          ai.y += ai.vy * stepDt;
        } else {
          ai.vx = 0;
          ai.vy = 0;
        }

        const aimAng = hasCombatTarget ? Math.atan2(targetY - ai.y, targetX - ai.x) : null;
        stepHeroGait(ai.gait, {
          dt: stepDt,
          vx: ai.vx,
          vy: ai.vy,
          isSpeedster: aiHero?.classId === 'speedster',
          aimOverrideAngle: aimAng,
        });
        ai.walkPhase = ai.gait.walkPhase;
        ai.facingLeft = ai.gait.facingLeft;

        if (hasCombatTarget && ai.fireCd <= 0 && dist < 440) {
          ai.fireCd = 0.95 + (i % 3) * 0.25;
          const ang = Math.atan2(targetY - ai.y, targetX - ai.x);
          applyHeroShotRecoil(ai.gait, ang, 0.85);
          this.spawnProjectile(
            true,
            ai.id,
            ai.x,
            ai.y - 12,
            ang,
            560,
            24,
            420,
            '#4ade80',
            'ki',
            8,
            false,
            false,
            true
          );
        }
        continue;
      }

      const aiHero = CONFIG.HEROES.find((h) => h.id === ai.heroId);

      // Casual city strolling between home plot & Central Square
      if (ai.waitTimer > 0) {
        ai.waitTimer -= stepDt;
        ai.vx = 0;
        ai.vy = 0;
        stepHeroGait(ai.gait, {
          dt: stepDt,
          vx: 0,
          vy: 0,
          isSpeedster: aiHero?.classId === 'speedster',
        });
        ai.walkPhase = ai.gait.walkPhase;
        ai.facingLeft = ai.gait.facingLeft;
        continue;
      }

      const dx = ai.targetX - ai.x;
      const dy = ai.targetY - ai.y;
      const d = Math.hypot(dx, dy);
      if (d < 28) {
        ai.waitTimer = 1.2 + ((i * 17) % 10) * 0.25;
        ai.vx = 0;
        ai.vy = 0;
        const goPlaza = (this.frameCounter + i) % 3 === 0;
        if (goPlaza) {
          ai.targetX = CONFIG.FOUNTAIN_X + (((i * 197) % 900) - 450);
          ai.targetY = CONFIG.FOUNTAIN_Y + (((i * 131) % 680) - 340);
        } else {
          ai.targetX = Math.max(
            bounds.minX + 80,
            Math.min(bounds.maxX - 80, ai.homeX + (((i * 97 + this.frameCounter) % 440) - 220))
          );
          ai.targetY = Math.max(
            bounds.minY + 80,
            Math.min(bounds.maxY - 80, ai.homeY + (((i * 73 + this.frameCounter) % 360) - 180))
          );
        }
      } else {
        const spd = 115;
        ai.vx = (dx / d) * spd;
        ai.vy = (dy / d) * spd;
        ai.netTargetX = Math.max(bounds.minX + 30, Math.min(bounds.maxX - 30, ai.x + ai.vx * stepDt));
        ai.netTargetY = Math.max(bounds.minY + 30, Math.min(bounds.maxY - 30, ai.y + ai.vy * stepDt));
        NETWORK.interpolatePosition(
          {
            get x() { return ai.x; },
            set x(v: number) { ai.x = v; },
            get y() { return ai.y; },
            set y(v: number) { ai.y = v; },
            targetX: ai.netTargetX,
            targetY: ai.netTargetY,
          },
          stepDt,
          16
        );
        // Prevent roaming AI citizens from walking behind buildings or house roofs
        const resolvedAi = this.resolveCityCollisions(ai.x, ai.y, 16);
        ai.x = resolvedAi.x;
        ai.y = resolvedAi.y;
      }
      stepHeroGait(ai.gait, {
        dt: stepDt,
        vx: ai.vx,
        vy: ai.vy,
        isSpeedster: aiHero?.classId === 'speedster',
      });
      ai.walkPhase = ai.gait.walkPhase;
      ai.facingLeft = ai.gait.facingLeft;
    }
  }

  private updateArena(dt: number, input: InputSnapshot, callbacks: CityCallbacks): void {
    if (this.arena.finished) return;

    const modeDef = COMBAT_MODES[this.arena.combatMode];
    if (this.player.emoteTimer > 0) {
      this.player.emoteTimer = Math.max(0, this.player.emoteTimer - dt);
    }

    // Decay Kill Feed entries (4s TTL)
    if (this.arena.killFeed.length > 0) {
      for (const kf of this.arena.killFeed) kf.timer -= dt;
      this.arena.killFeed = this.arena.killFeed.filter((kf) => kf.timer > 0);
    }

    // 2-Second Pre-Match Modifier Roulette (Solo / Duo)
    if (this.arena.rouletteTimer > 0) {
      this.arena.rouletteTimer = Math.max(0, this.arena.rouletteTimer - dt);
      if (this.arena.rouletteTimer === 0 && this.arena.modifierId) {
        const mod = COMBAT_MODIFIERS[this.arena.modifierId];
        callbacks.onToast(`МОДИФИКАТОР: ${mod.nameBg} — ${mod.descBg}`, 'event');
        AUDIO.playExpand();
      }
      const camLerp = 1 - Math.exp(-8 * dt);
      this.cameraX += (this.player.x - this.cameraX) * camLerp;
      this.cameraY += (this.player.y - this.cameraY) * camLerp;
      return;
    }

    // 3-2-1-СТАРТ! Match Start Countdown (locks movement & firing until СТАРТ!)
    if (this.arena.startCountdown > 0) {
      this.arena.startCountdown = Math.max(0, this.arena.startCountdown - dt);
      const ceilVal = Math.ceil(this.arena.startCountdown);
      if (ceilVal < this.arena.lastCountdownInt && ceilVal >= 1) {
        this.arena.lastCountdownInt = ceilVal;
        AUDIO.playCountdown(false);
      }
      if (this.arena.startCountdown <= 0) {
        this.arena.startBannerTimer = 0.9;
        AUDIO.playCountdown(true);
      }
      const camLerp = 1 - Math.exp(-8 * dt);
      this.cameraX += (this.player.x - this.cameraX) * camLerp;
      this.cameraY += (this.player.y - this.cameraY) * camLerp;
      return;
    }
    if (this.arena.startBannerTimer > 0) {
      this.arena.startBannerTimer = Math.max(0, this.arena.startBannerTimer - dt);
    }

    this.arena.elapsed += dt;
    this.player.hunger = 100;
    this.player.hoverboard = false;

    // Obstacle hit flash decay
    for (const obs of this.arena.obstacles) {
      if (obs.hitFlash > 0) obs.hitFlash = Math.max(0, obs.hitFlash - dt);
    }

    // Trampolines cooldown & bounce animation
    for (const tr of this.arena.trampolines) {
      if (tr.cooldown > 0) tr.cooldown = Math.max(0, tr.cooldown - dt);
      if (tr.bounceAnim > 0) tr.bounceAnim = Math.max(0, tr.bounceAnim - dt * 3);
    }

    // Ground Warning Telegraphs (0.7s red filling circles before AoE SUPER, Mini-Boss slam, or Shield Storm drop!)
    if (this.arena.telegraphs.length > 0) {
      for (const tg of this.arena.telegraphs) {
        tg.timer -= dt;
        if (tg.timer <= 0) {
          this.resolveGroundTelegraph(tg, callbacks);
        }
      }
      this.arena.telegraphs = this.arena.telegraphs.filter((tg) => tg.timer > 0);
    }

    // Modifier: Shield Storm — every 20s telegraph for 0.7s, then drop blue barriers for 5s
    if (this.arena.modifierId === 'shield_storm') {
      this.arena.shieldStormTimer -= dt;
      if (this.arena.shieldStormTimer <= 0) {
        this.arena.shieldStormTimer = 20;
        const cx = this.arena.mapWidth / 2;
        const cy = this.arena.mapHeight / 2;
        const r = Math.min(this.arena.stormRadius * 0.55, 420);
        for (let i = 0; i < 4; i++) {
          const a = (Math.PI * 2 * i) / 4 + Math.random() * 0.5;
          const bx = cx + Math.cos(a) * r;
          const by = cy + Math.sin(a) * r;
          this.arena.telegraphs.push({
            id: `tg_shield_${this.telegraphSeq++}`,
            kind: 'shield_drop',
            x: bx,
            y: by,
            radius: 74,
            timer: 0.7,
            maxTimer: 0.7,
            sourceId: 'storm',
            teamId: -1,
            damage: 0,
            color: '#60a5fa',
            shieldHorizontal: i % 2 === 0,
          });
        }
        callbacks.onToast('БУРЯ ОТ ЩИТОВЕ! Сини бариери падат след 0.7с!', 'info');
      }
      for (const b of this.arena.shieldBarriers) {
        b.timer = Math.max(0, b.timer - dt);
      }
      this.arena.shieldBarriers = this.arena.shieldBarriers.filter((b) => b.timer > 0);
    }

    // Player Respawn / Duo Teammate Revive / Spectator Mode
    const duoAlly =
      this.arena.combatMode === 'duo'
        ? this.enemies.find((e) => e.kind === 'arena_bot' && e.isAlly && e.alive && e.koTimer <= 0)
        : undefined;
    this.arena.allyAlive = Boolean(duoAlly);

    if (this.player.dead) {
      if (this.arena.combatMode === 'duo') {
        if (!duoAlly) {
          const remainingTeams = this.countAliveTeams();
          const rank = Math.max(2, Math.min(8, remainingTeams + 1));
          this.arena.spectating = false;
          this.finishBattleRoyale(rank * 2 - 1, callbacks);
          return;
        }
        this.arena.spectating = true;
        this.arena.spectateTargetId = duoAlly.id;
        this.arena.spectateTargetName = duoAlly.nameBg;
        this.player.respawnTimer -= dt;
        const camLerp = 1 - Math.exp(-7 * dt);
        this.cameraX += (duoAlly.x - this.cameraX) * camLerp;
        this.cameraY += (duoAlly.y - this.cameraY) * camLerp;
        if (this.player.respawnTimer <= 0) {
          this.player.dead = false;
          this.arena.spectating = false;
          this.player.hp = Math.round(this.player.maxHp * 0.75);
          this.player.spawnShieldTimer = 2.5;
          this.player.x = duoAlly.x + 28;
          this.player.y = duoAlly.y;
          this.spawnBurst(this.player.x, this.player.y, '#38bdf8', 20, 200);
          AUDIO.playSpark();
          callbacks.onToast('Съотборникът те съживи! (2.5с защитен щит)', 'success');
        }
      } else if (this.arena.combatMode === 'solo' && this.arena.spectating) {
        // Solo Spectator Mode: follow killer or nearest remaining bot until player clicks "Към Лобито" or match finishes
        let target = this.enemies.find(
          (e) => e.id === this.arena.spectateTargetId && e.alive && e.koTimer <= 0
        );
        if (!target) {
          target = this.enemies.find((e) => e.kind === 'arena_bot' && e.alive && e.koTimer <= 0);
        }
        if (target) {
          this.arena.spectateTargetId = target.id;
          this.arena.spectateTargetName = target.nameBg;
          const camLerp = 1 - Math.exp(-7 * dt);
          this.cameraX += (target.x - this.cameraX) * camLerp;
          this.cameraY += (target.y - this.cameraY) * camLerp;
        }
      } else if (modeDef.respawnSeconds > 0) {
        // 3v3 & 12v12 4-second respawn with 2.5s invulnerability shield
        this.player.respawnTimer -= dt;
        if (this.player.respawnTimer <= 0) {
          this.player.dead = false;
          this.player.hp = this.player.maxHp;
          this.player.spawnShieldTimer = 2.5;
          this.player.x = this.arena.combatMode === 'clan12v12' ? 280 : 240;
          this.player.y = this.arena.mapHeight / 2;
          this.player.z = 0;
          this.player.vz = 0;
          this.spawnBurst(this.player.x, this.player.y, '#38bdf8', 16, 180);
          callbacks.onToast('Респаун готов! (2.5с защитен щит)', 'info');
        }
      }
    } else {
      // Bot Takeover if disconnected in Duo or 3v3!
      const effectiveInput =
        NETWORK.botTakeoverActive &&
        (this.arena.combatMode === 'duo' || this.arena.combatMode === 'team3v3')
          ? this.computeBotTakeoverInput()
          : input;
      this.updatePlayerControls(dt, effectiveInput, callbacks, true);
    }

    // Update Multiverse Sparks (anti-dupe validated via NETWORK.requestAction!)
    const arenaMinY = getArenaPlayableMinY(this.arena.mapId);
    for (const sp of this.arena.sparks) {
      if (sp.collected) continue;
      sp.bobPhase += dt * 5;
      sp.x = Math.max(50, Math.min(this.arena.mapWidth - 50, sp.x + sp.vx * dt));
      sp.y = Math.max(arenaMinY + 18, Math.min(this.arena.mapHeight - 50, sp.y + sp.vy * dt));
      sp.vx *= 0.9;
      sp.vy *= 0.9;

      if (!this.player.dead && Math.hypot(sp.x - this.player.x, sp.y - this.player.y) < 34) {
        const claim = NETWORK.requestAction('pickup_spark', sp.netId);
        if (!claim.accepted) {
          sp.collected = true;
          continue;
        }
        sp.collected = true;
        this.arena.playerSparks++;
        const bonus = getSparkBonuses(this.arena.playerSparks);
        this.player.maxHp = this.hero.maxHp + bonus.bonusMaxHp;
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 400);
        this.spawnBurst(sp.x, sp.y, '#a3ff12', 14, 160);
        this.spawnFloatText(this.player.x, this.player.y - 46, `⚡ ИСКРА #${this.arena.playerSparks}! +400 HP +10% Щета`, '#a3ff12');
        AUDIO.playSpark();
        continue;
      }

      // Arena bots can also pick up nearby sparks
      for (const bot of this.enemies) {
        if (bot.kind !== 'arena_bot' || !bot.alive || bot.koTimer > 0) continue;
        if (Math.hypot(sp.x - bot.x, sp.y - bot.y) < 28) {
          const claim = NETWORK.requestAction('pickup_spark', sp.netId);
          if (!claim.accepted) {
            sp.collected = true;
            break;
          }
          sp.collected = true;
          bot.sparks = (bot.sparks ?? 0) + 1;
          bot.maxHp += 400;
          bot.hp = Math.min(bot.maxHp, bot.hp + 400);
          bot.damage = Math.round(bot.damage * 1.1);
          this.spawnBurst(sp.x, sp.y, '#a3ff12', 8, 120);
          break;
        }
      }
    }
    if (this.arena.sparks.length > 0) {
      this.arena.sparks = this.arena.sparks.filter((s) => !s.collected);
    }

    this.updateEnemies(dt, callbacks, true);
    this.updateProjectiles(dt, callbacks, true);

    // 5-Phase Shrinking Storm (Solo & Duo BR ONLY — ticks every 0.5s as % of max HP/sec!)
    this.arena.playerInStorm = false;
    if (this.arena.hasStorm) {
      this.arena.stormRadius = Math.max(80, this.arena.stormRadius - dt * 11.5);
      const stormInfo = getStormPhaseInfo(this.arena.stormRadius, this.arena.initialStormRadius);
      this.arena.stormPhase = stormInfo.phase;
      this.arena.stormPctPerSec = stormInfo.pctPerSec;

      if (!this.player.dead) {
        const pDist = Math.hypot(
          this.player.x - this.arena.stormCenterX,
          this.player.y - this.arena.stormCenterY
        );
        this.arena.playerInStorm = pDist > this.arena.stormRadius;
      }

      this.arena.stormTickAccum += dt;
      if (this.arena.stormTickAccum >= 0.5) {
        this.arena.stormTickAccum -= 0.5;
        const tickFraction = (stormInfo.pctPerSec / 100) * 0.5;

        if (!this.player.dead && this.arena.playerInStorm && this.player.spawnShieldTimer <= 0) {
          const stormDmg = Math.max(1, Math.round(this.player.maxHp * tickFraction));
          this.player.hp -= stormDmg;
          this.player.combatCooldown = 4.0;
          this.player.hitFlash = 0.08;
          this.player.hitAnimTimer = 0.18;
          this.spawnParticle(this.player.x, this.player.y, 0, -45, '#f43f5e', 5, 0.35);
          this.spawnFloatText(this.player.x, this.player.y - 38, `-${stormDmg} БУРЯ`, '#f43f5e');
          AUDIO.playStormWarn(stormInfo.phase);
          if (this.player.hp <= 0) {
            this.handlePlayerArenaKO(callbacks, 'Бурята', null);
          }
        }

        for (const bot of this.enemies) {
          if (bot.kind !== 'arena_bot' || !bot.alive || bot.koTimer > 0) continue;
          const bDist = Math.hypot(bot.x - this.arena.stormCenterX, bot.y - this.arena.stormCenterY);
          if (bDist > this.arena.stormRadius && (bot.spawnShieldTimer ?? 0) <= 0) {
            bot.hp -= Math.max(1, Math.round(bot.maxHp * tickFraction));
            if (bot.hp <= 0) {
              this.koEnemy(bot, false, callbacks, -1, 'Бурята');
            }
          }
        }
      }
    }

    // Arena Passive Healing: after 4s without firing, without damage, and outside storm -> +12% max HP/sec
    if (
      !this.player.dead &&
      this.player.combatCooldown <= 0 &&
      !this.arena.playerInStorm &&
      this.player.hp < this.player.maxHp
    ) {
      const healAmount = this.player.maxHp * 0.12 * dt;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmount);
      this.player.passiveHealAccum += dt;
      if (this.player.passiveHealAccum >= 0.65) {
        this.player.passiveHealAccum = 0;
        const shown = Math.max(1, Math.round(this.player.maxHp * 0.12 * 0.65));
        this.spawnFloatText(this.player.x, this.player.y - 40, `+${shown} +`, '#4ade80');
        this.spawnParticle(this.player.x, this.player.y - 10, 0, -35, '#4ade80', 4, 0.4);
        AUDIO.playHeal();
      }
    } else {
      this.player.passiveHealAccum = 0;
    }

    // Win / Loss Conditions per Mode
    if (this.arena.combatMode === 'team3v3' || this.arena.combatMode === 'clan12v12') {
      const aliveArenaBots = this.enemies.filter((e) => e.kind === 'arena_bot' && e.alive && e.koTimer <= 0).length;
      this.arena.aliveCount = aliveArenaBots + (this.player.dead ? 0 : 1);
      if (this.arena.blueScore >= this.arena.killTarget) {
        this.finishTeamMatch(true, callbacks);
        return;
      }
      if (this.arena.redScore >= this.arena.killTarget) {
        this.finishTeamMatch(false, callbacks);
        return;
      }
    } else {
      // Battle Royale Solo / Duo
      const aliveArenaBots = this.enemies.filter((e) => e.kind === 'arena_bot' && e.alive && e.koTimer <= 0);
      const aliveHostileBots = aliveArenaBots.filter((e) => e.teamId !== 0);
      this.arena.aliveCount = aliveArenaBots.length + (this.player.dead ? 0 : 1);
      this.arena.teamsAlive = this.countAliveTeams();

      if (this.arena.spectating && this.arena.combatMode === 'solo' && aliveArenaBots.length <= 1) {
        this.arena.spectating = false;
        this.finishBattleRoyale(this.arena.pendingSoloRank, callbacks);
        return;
      }

      if (aliveHostileBots.length === 0 && (!this.player.dead || Boolean(duoAlly))) {
        this.arena.spectating = false;
        this.finishBattleRoyale(1, callbacks);
        return;
      }
    }

    if (!this.player.dead) {
      const cam = computeCameraLookAhead(
        this.cameraX,
        this.cameraY,
        this.player.x,
        this.player.y,
        this.player.vx,
        this.player.vy,
        input.attackAimActive,
        input.attackAimAngle,
        dt,
        45
      );
      this.cameraX = Math.max(120, Math.min(this.arena.mapWidth - 120, cam.x));
      this.cameraY = Math.max(120, Math.min(this.arena.mapHeight - 120, cam.y));
    }
  }

  private resolveGroundTelegraph(tg: GroundTelegraph, callbacks: CityCallbacks): void {
    if (tg.kind === 'shield_drop') {
      const horizontal = Boolean(tg.shieldHorizontal);
      this.arena.shieldBarriers.push({
        id: `shield_${Math.round(this.arena.elapsed)}_${this.telegraphSeq++}`,
        x: tg.x - (horizontal ? 70 : 14),
        y: tg.y - (horizontal ? 14 : 70),
        w: horizontal ? 140 : 28,
        h: horizontal ? 28 : 140,
        timer: 5.0,
        maxTimer: 5.0,
      });
      this.spawnBurst(tg.x, tg.y, '#60a5fa', 12, 160);
      AUDIO.playExpand();
      return;
    }

    // AoE Impact (SUPER AoE or Mini-Boss Slam)
    this.spawnBurst(tg.x, tg.y, tg.color, 22, 230);
    this.spawnCrater(tg.x, tg.y, Math.min(64, tg.radius * 0.52));
    this.spawnComicPopup(tg.x, tg.y - 26, 'BAM!', tg.color);
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.45);
    AUDIO.playHit(true);

    if (tg.teamId === 0) {
      for (const e of this.enemies) {
        if (!e.alive || e.koTimer > 0 || e.isAlly || e.teamId === 0) continue;
        if ((e.spawnShieldTimer ?? 0) > 0) continue;
        if (Math.hypot(e.x - tg.x, e.y - tg.y) <= tg.radius + 18) {
          e.hp -= tg.damage;
          e.hitFlash = 0.08;
          e.stealthBrokenTimer = 1.6;
          this.arena.playerDamageDealt += Math.round(tg.damage);
          this.spawnFloatText(e.x, e.y - 42, `-${Math.round(tg.damage)}!`, '#ef4444', true);
          if (e.hp <= 0) {
            this.koEnemy(e, true, callbacks, 0, SOCIAL.getDisplayTag());
          }
        }
      }
    } else {
      // Mini-Boss slam hits player & nearby bots
      if (!this.player.dead && Math.hypot(this.player.x - tg.x, this.player.y - tg.y) <= tg.radius + 16) {
        this.damagePlayer(tg.damage, 'Робот-Пазител', callbacks, tg.sourceId);
      }
      for (const e of this.enemies) {
        if (!e.alive || e.koTimer > 0 || e.id === tg.sourceId || e.teamId === tg.teamId) continue;
        if (Math.hypot(e.x - tg.x, e.y - tg.y) <= tg.radius + 16) {
          e.hp -= tg.damage;
          e.hitFlash = 0.08;
          if (e.hp <= 0) {
            this.koEnemy(e, false, callbacks, tg.teamId, 'Робот-Пазител');
          }
        }
      }
    }
  }

  private computeBotTakeoverInput(): InputSnapshot {
    const empty: InputSnapshot = {
      moveX: 0,
      moveY: 0,
      sprintHeld: false,
      actionHeld: false,
      actionJustPressed: false,
      attackJustPressed: false,
      attackAimActive: false,
      attackAimAngle: this.player.facingAngle,
      attackAimReleased: false,
      attackAimReleaseAngle: this.player.facingAngle,
      superJustPressed: false,
      hoverboardJustPressed: false,
      pauseJustPressed: false,
      mapJustPressed: false,
      backpackJustPressed: false,
      emoteIndex: -1,
    };
    const nearest = this.enemies.find((e) => e.alive && e.koTimer <= 0 && !e.isAlly && e.teamId !== 0);
    if (nearest) {
      const dx = nearest.x - this.player.x;
      const dy = nearest.y - this.player.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > 220) {
        empty.moveX = dx / d;
        empty.moveY = dy / d;
      }
      if (d <= this.hero.range && this.player.reloadTimer <= 0) {
        empty.attackJustPressed = true;
      }
    }
    return empty;
  }

  private countAliveTeams(): number {
    const teams = new Set<number>();
    if (!this.player.dead) teams.add(0);
    for (const e of this.enemies) {
      if (e.kind === 'arena_bot' && e.alive && e.koTimer <= 0 && e.teamId !== undefined) {
        teams.add(e.teamId);
      }
    }
    return teams.size;
  }

  private buildMatchScoreboard(): MatchStatRow[] {
    const rows: MatchStatRow[] = [
      {
        id: 'player',
        name: SOCIAL.getDisplayTag(),
        teamId: 0,
        isPlayer: true,
        kills: this.arena.kills,
        damage: Math.round(this.arena.playerDamageDealt),
        sparks: this.arena.playerSparks,
        isMvp: false,
      },
    ];
    for (const e of this.enemies) {
      if (e.kind !== 'arena_bot') continue;
      rows.push({
        id: e.id,
        name: e.nameBg,
        teamId: e.teamId ?? 1,
        isPlayer: false,
        kills: e.kills ?? 0,
        damage: Math.round(e.damageDealt ?? 0),
        sparks: e.sparks ?? 0,
        isMvp: false,
      });
    }
    return computeMatchMvp(rows).slice(0, 8);
  }

  private handlePlayerArenaKO(callbacks: CityCallbacks, killerName = 'Арена враг', killerId: string | null = null): void {
    const p = this.player;
    if (p.dead || this.arena.finished) return;
    p.hp = 0;
    p.dead = true;
    this.shakeTrauma = 0.85;
    this.spawnBurst(p.x, p.y, '#ef4444', 22, 220);
    this.pushKillFeed(killerName, SOCIAL.getDisplayTag(), false, true);

    if (this.arena.combatMode === 'team3v3' || this.arena.combatMode === 'clan12v12') {
      this.arena.redScore++;
      p.respawnTimer = COMBAT_MODES[this.arena.combatMode].respawnSeconds;
      callbacks.onToast('Повален! Респаун в Синята база след 4с...', 'warn');
      return;
    }

    if (this.arena.combatMode === 'duo') {
      const ally = this.enemies.find((e) => e.kind === 'arena_bot' && e.isAlly && e.alive && e.koTimer <= 0);
      if (ally) {
        p.respawnTimer = COMBAT_MODES.duo.reviveSeconds;
        this.arena.spectating = true;
        this.arena.spectateTargetId = ally.id;
        this.arena.spectateTargetName = ally.nameBg;
        this.arena.pendingSoloRank = Math.max(2, Math.min(16, this.countAliveTeams() * 2 + 1));
        callbacks.onToast('Повален! Наблюдаваш съотборника — съживяване след 12с!', 'warn');
        return;
      }
      const teamsLeft = this.countAliveTeams();
      this.finishBattleRoyale(Math.max(2, Math.min(16, teamsLeft * 2 + 1)), callbacks);
      return;
    }

    // Solo BR elimination -> Enter Spectator Mode following killer (with "Към Лобито" button)
    const remainingBots = this.enemies.filter((e) => e.kind === 'arena_bot' && e.alive && e.koTimer <= 0);
    const finalRank = Math.max(2, Math.min(16, remainingBots.length + 1));
    this.arena.pendingSoloRank = finalRank;
    if (remainingBots.length > 0) {
      const killerBot = (killerId ? remainingBots.find((b) => b.id === killerId) : null) ?? remainingBots[0];
      this.arena.spectating = true;
      this.arena.spectateTargetId = killerBot.id;
      this.arena.spectateTargetName = killerBot.nameBg;
      callbacks.onToast(`Елиминиран (#${finalRank})! Режим Наблюдател — гледаш ${killerBot.nameBg}.`, 'warn');
    } else {
      this.finishBattleRoyale(finalRank, callbacks);
    }
  }

  private finishBattleRoyale(rank: number, callbacks: CityCallbacks): void {
    this.arena.finished = true;
    this.arena.spectating = false;
    this.arena.scoreboard = this.buildMatchScoreboard();
    const mvpRow = this.arena.scoreboard.find((r) => r.isMvp);
    const playerIsMvp = Boolean(mvpRow?.isPlayer);
    this.arena.playerIsMvp = playerIsMvp;
    const mvpBonus = playerIsMvp ? 2 : 0;

    const base = calculateBattleRoyaleReward(rank, this.arenaStartTrophies);
    const reward: BattleRoyaleReward = {
      ...base,
      trophyDelta: base.trophyDelta + mvpBonus,
      isMvp: playerIsMvp,
      mvpBonus,
      mode: this.arena.combatMode,
      won: rank <= 5,
    };
    this.arena.result = reward;
    callbacks.onArenaFinished(reward, this.arena.kills, this.arena.elapsed);
  }

  private finishTeamMatch(won: boolean, callbacks: CityCallbacks): void {
    this.arena.finished = true;
    this.arena.spectating = false;
    this.arena.scoreboard = this.buildMatchScoreboard();
    const mvpRow = this.arena.scoreboard.find((r) => r.isMvp);
    const playerIsMvp = Boolean(mvpRow?.isPlayer);
    this.arena.playerIsMvp = playerIsMvp;
    const mvpBonus = playerIsMvp ? 2 : 0;

    const mode = this.arena.combatMode === 'clan12v12' ? 'clan12v12' : 'team3v3';
    const base = calculateTeamMatchReward(
      mode,
      won,
      this.arenaStartTrophies,
      this.arena.blueScore,
      this.arena.redScore
    );
    const reward: BattleRoyaleReward = {
      ...base,
      trophyDelta: base.trophyDelta + mvpBonus,
      isMvp: playerIsMvp,
      mvpBonus,
    };
    this.arena.result = reward;
    callbacks.onArenaFinished(reward, this.arena.kills, this.arena.elapsed);
  }

  private updatePlayerControls(
    dt: number,
    input: InputSnapshot,
    callbacks: CityCallbacks,
    isArena: boolean
  ): void {
    const p = this.player;
    p.reloadTimer = Math.max(0, p.reloadTimer - dt);
    p.combatCooldown = Math.max(0, p.combatCooldown - dt);
    p.speedBoostTimer = Math.max(0, p.speedBoostTimer - dt);
    p.hitFlash = Math.max(0, p.hitFlash - dt);
    p.attackAnimTimer = Math.max(0, p.attackAnimTimer - dt);
    p.hitAnimTimer = Math.max(0, p.hitAnimTimer - dt);
    p.spawnShieldTimer = Math.max(0, p.spawnShieldTimer - dt);
    p.stealthBrokenTimer = Math.max(0, p.stealthBrokenTimer - dt);
    p.inBush = isArena ? isPointInBush(p.x, p.y, this.arena.bushes) : false;

    const damp = 1 - Math.exp(-14 * dt);
    p.squashX += (1 - p.squashX) * damp;
    p.squashY += (1 - p.squashY) * damp;

    if (input.hoverboardJustPressed) {
      if (isArena) {
        callbacks.onToast('Ховърбордът е достъпен само в града!', 'warn');
      } else if (p.hunger <= 0) {
        callbacks.onToast('Глад 0%! Хапни храна, за да ползваш Ховърборд.', 'warn');
      } else if (p.combatCooldown > 0) {
        callbacks.onToast('Не можеш да ползваш Ховърборд по време на бой!', 'warn');
      } else {
        p.hoverboard = !p.hoverboard;
        AUDIO.playClick();
      }
    }
    if (p.combatCooldown > 0 && p.hoverboard) {
      p.hoverboard = false;
    }

    let speed = this.hero.speed;
    p.onTurboLane = false;
    if (p.hoverboard && p.hunger > 0 && !isArena) {
      speed *= CONFIG.HOVERBOARD_MULTIPLIER;
      if (isOnHoverboardTurboLane(p.x, p.y, this.expansionTier)) {
        speed *= 1.5; // +50% Hoverboard Turbo Lane boost on validated road strips only!
        p.onTurboLane = true;
      }
    } else if (input.sprintHeld && p.hunger > 0) {
      speed *= CONFIG.SPRINT_MULTIPLIER;
    }
    if (p.speedBoostTimer > 0) {
      speed *= 1.28;
    }
    if (isArena && this.arena.modifierId === 'low_gravity') {
      speed *= 1.25; // Low Gravity: +25% movement speed for all heroes
    }

    // Airborne trampoline leap arc (Old School gymnasium)
    if (p.z > 0 || p.vz > 0) {
      p.z += p.vz * dt;
      p.vz -= 640 * dt;
      if (p.z <= 0) {
        p.z = 0;
        p.vz = 0;
        p.leapVx = 0;
        p.leapVy = 0;
        p.squashX = 1.22;
        p.squashY = 0.78;
        this.spawnBurst(p.x, p.y, '#fbbf24', 8, 120);
      }
    }

    p.shotFaceTimer = Math.max(0, p.shotFaceTimer - dt);
    const sprinting = Boolean(!p.hoverboard && input.sprintHeld && p.hunger > 0);
    // Snappy inertia (fast accel + crisp stopping) + exponentially decaying knockback
    decayKnockback(p, dt, 10.5);
    const desiredVx = input.moveX * speed + (p.z > 0 ? p.leapVx : 0);
    const desiredVy = input.moveY * speed + (p.z > 0 ? p.leapVy : 0);
    const smoothVel = applyInertia(p.vx - p.knockbackVx, p.vy - p.knockbackVy, desiredVx, desiredVy, dt, 24, 20);
    p.vx = smoothVel.vx + p.knockbackVx;
    p.vy = smoothVel.vy + p.knockbackVy;

    const moveMag = Math.hypot(p.vx, p.vy);
    if (moveMag > 5) {
      if (!input.attackAimActive && p.shotFaceTimer <= 0) {
        p.facingAngle = Math.atan2(p.vy, p.vx);
      }
      if (p.hoverboard && Math.random() < (p.onTurboLane ? 0.85 : 0.5)) {
        const trailCol = p.onTurboLane ? '#ccff33' : '#4ade80';
        this.spawnParticle(p.x, p.y + 4, -p.vx * 0.18, -p.vy * 0.18, trailCol, p.onTurboLane ? 5.5 : 4.2, 0.28, 2, 5);
      }
    }
    stepHeroGait(p.gait, {
      dt,
      vx: p.vx,
      vy: p.vy,
      hoverboard: p.hoverboard,
      sprinting,
      isSpeedster: this.hero.classId === 'speedster',
      airborne: p.z > 0,
      aimOverrideAngle: input.attackAimActive
        ? input.attackAimAngle
        : p.shotFaceTimer > 0
        ? p.facingAngle
        : null,
    });
    p.walkPhase = p.gait.walkPhase;

    // Sprint footstep dust puffs on every step peak
    if (sprinting && moveMag > 75 && p.z === 0) {
      const stepSign = Math.sin(p.gait.walkPhase) >= 0 ? 1 : -1;
      if (stepSign !== p.lastStepSign) {
        p.lastStepSign = stepSign;
        for (let k = 0; k < 2; k++) {
          this.spawnParticle(
            p.x + (Math.random() - 0.5) * 12,
            p.y + 2,
            -p.vx * 0.14 + (Math.random() - 0.5) * 35,
            -p.vy * 0.14 - 12,
            '#cbd5e1',
            4.5,
            0.28,
            1,
            24
          );
        }
      }
    }

    const nextX = p.x + p.vx * dt;
    const nextY = p.y + p.vy * dt;

    if (isArena) {
      const arenaMinY = getArenaPlayableMinY(this.arena.mapId);
      if (p.z > 18) {
        // Jumping high from a trampoline glides over obstacles cleanly!
        p.x = Math.max(40, Math.min(this.arena.mapWidth - 40, nextX));
        p.y = Math.max(arenaMinY + 18, Math.min(this.arena.mapHeight - 40, nextY));
      } else {
        const resolved = resolveCircleVsObstacles(
          nextX,
          nextY,
          18,
          this.arena.obstacles,
          this.arena.mapWidth,
          this.arena.mapHeight,
          arenaMinY
        );
        p.x = resolved.x;
        p.y = resolved.y;
      }

      // Check Old School Gymnasium Trampoline launch
      if (p.z === 0) {
        for (const tr of this.arena.trampolines) {
          if (tr.cooldown <= 0 && Math.hypot(p.x - tr.x, p.y - tr.y) < tr.radius) {
            const dirX = Math.abs(input.moveX) + Math.abs(input.moveY) > 0.2 ? input.moveX : tr.launchDirX;
            const dirY = Math.abs(input.moveX) + Math.abs(input.moveY) > 0.2 ? input.moveY : tr.launchDirY;
            const dLen = Math.hypot(dirX, dirY) || 1;
            p.z = 4;
            p.vz = 320;
            p.leapVx = (dirX / dLen) * 340;
            p.leapVy = (dirY / dLen) * 340;
            p.squashX = 0.84;
            p.squashY = 1.24;
            tr.cooldown = 0.7;
            tr.bounceAnim = 1;
            this.spawnBurst(tr.x, tr.y, '#f59e0b', 12, 160);
            this.spawnFloatText(tr.x, tr.y - 30, 'СКОК!', '#facc15');
            AUDIO.playJump();
            break;
          }
        }
      }
    } else {
      const resolved = this.resolveCityCollisions(nextX, nextY, 18);
      p.x = resolved.x;
      p.y = resolved.y;
    }

    const carryingPackage = this.activeMission?.type === 'courier';

    if (input.attackAimActive) {
      p.facingAngle = input.attackAimAngle;
    }

    if ((input.attackJustPressed || input.attackAimReleased) && p.reloadTimer <= 0) {
      if (carryingPackage) {
        callbacks.onToast('Носиш крехка пратка — оръжието е заключено!', 'warn');
      } else {
        const angle = input.attackAimReleased
          ? input.attackAimReleaseAngle
          : this.findAutoAimAngle();
        this.fireHeroWeapon(angle);
      }
    }

    if (input.superJustPressed) {
      if (carryingPackage) {
        callbacks.onToast('Не можеш да ползваш СУПЕР с крехка пратка!', 'warn');
      } else if (p.superCharge >= CONFIG.SUPER_HITS_REQUIRED) {
        const angle = input.attackAimActive ? input.attackAimAngle : this.findAutoAimAngle();
        this.fireHeroSuper(angle, callbacks);
      } else {
        callbacks.onToast(`СУПЕР се зарежда: ${p.superCharge}/${CONFIG.SUPER_HITS_REQUIRED} точни удара.`, 'info');
      }
    }
  }

  private resolveCityCollisions(x: number, y: number, radius: number): { x: number; y: number } {
    // Respect locked hologram borders based on current expansionTier
    const clamped = clampToUnlockedWorld(x, y, this.expansionTier);
    let rx = clamped.x;
    let ry = clamped.y;

    // Central Stone Fountain collision
    const fdx = rx - CONFIG.FOUNTAIN_X;
    const fdy = ry - CONFIG.FOUNTAIN_Y;
    const fDist = Math.hypot(fdx, fdy);
    const minFDist = CONFIG.FOUNTAIN_RADIUS * 0.72 + radius;
    if (fDist < minFDist && fDist > 0.001) {
      rx = CONFIG.FOUNTAIN_X + (fdx / fDist) * minFDist;
      ry = CONFIG.FOUNTAIN_Y + (fdy / fDist) * minFDist;
    }

    const collideRect = (bx: number, by: number, bw: number, bh: number) => {
      const closestX = Math.max(bx, Math.min(rx, bx + bw));
      const closestY = Math.max(by, Math.min(ry, by + bh));
      const dx = rx - closestX;
      const dy = ry - closestY;
      const d = Math.hypot(dx, dy);
      if (d < radius) {
        if (d > 0.001) {
          rx = closestX + (dx / d) * radius;
          ry = closestY + (dy / d) * radius;
        } else {
          // Point is strictly inside the solid building/house box -> push out to nearest perimeter edge
          const distLeft = rx - bx;
          const distRight = bx + bw - rx;
          const distTop = ry - by;
          const distBottom = by + bh - ry;
          const minEdge = Math.min(distLeft, distRight, distTop, distBottom);
          if (minEdge === distTop) {
            ry = by - radius;
          } else if (minEdge === distLeft) {
            rx = bx - radius;
          } else if (minEdge === distRight) {
            rx = bx + bw + radius;
          } else {
            ry = by + bh + radius;
          }
        }
      }
    };

    // City Buildings full-silhouette collisions (prevents walking/hiding behind Bank, Houses, etc.)
    const isNight = getDayNightPhase(this.cycleSeconds).isNight;
    for (const b of CONFIG.BUILDINGS) {
      if (b.nightOnly && !isNight) continue;
      if (b.minTier && b.minTier > this.expansionTier) continue;
      const rect = getBuildingCollisionRect(b, this.playerHouseStage);
      collideRect(rect.x, rect.y, rect.w, rect.h);
    }

    // AI House Plots (#2..#N) exact plot-field collisions (covers full roof + yard + side structures)
    for (const plot of this.housePlots) {
      if (plot.isPlayerPlot || plot.sectorTier > this.expansionTier) continue;
      if (Math.abs(plot.x - rx) > 520 || Math.abs(plot.y - ry) > 460) continue;
      const rect = getHouseCollisionRect(
        plot.x + plot.w * 0.5,
        plot.y + plot.h,
        Math.max(3, plot.stage)
      );
      collideRect(rect.x, rect.y, rect.w, rect.h);
    }

    return { x: rx, y: ry };
  }

  private findAutoAimAngle(): number {
    const p = this.player;
    let bestDist = this.hero.range * 1.25;
    let bestAngle = p.facingAngle;

    const consider = (tx: number, ty: number) => {
      const d = Math.hypot(tx - p.x, ty - p.y);
      if (d < bestDist) {
        bestDist = d;
        bestAngle = Math.atan2(ty - p.y, tx - p.x);
      }
    };

    for (const e of this.enemies) {
      if (e.alive && e.koTimer <= 0 && !e.isAlly) consider(e.x, e.y);
    }
    if (this.activeOperation?.megaDrone && this.activeOperation.megaDrone.hp > 0) {
      consider(this.activeOperation.megaDrone.x, this.activeOperation.megaDrone.y);
    }
    if (this.activeEvent?.boss && this.activeEvent.boss.hp > 0) {
      consider(this.activeEvent.boss.x, this.activeEvent.boss.y);
    }
    if (this.activeMission) {
      for (const t of this.activeMission.targets) {
        if (t.alive && (t.kind === 'fire' || t.kind === 'beam' || t.kind === 'thief' || t.kind === 'barricade')) {
          consider(t.x, t.y);
        }
      }
    }
    for (const c of this.crates) {
      if (c.hp > 0) consider(c.x, c.y);
    }

    return bestAngle;
  }

  private fireHeroWeapon(angle: number): void {
    const p = this.player;
    const h = this.hero;
    p.facingAngle = angle;
    p.shotFaceTimer = 0.28;
    p.attackAnimTimer = 0.21;
    p.reloadTimer = h.reloadTime;
    p.combatCooldown = 4.0;
    p.stealthBrokenTimer = 1.6;
    p.hoverboard = false;
    p.squashX = 1.15;
    p.squashY = 0.88;
    applyHeroShotRecoil(p.gait, angle, 1.0);

    const ox = p.x + Math.cos(angle) * 20;
    const oy = p.y - 12 + Math.sin(angle) * 14;
    const isArena = this.mode === 'arena';
    const sparkMult = isArena ? getSparkBonuses(this.arena.playerSparks).damageMultiplier : 1;
    const projSpeedMult = isArena && this.arena.modifierId === 'low_gravity' ? 1.12 : 1;
    const dmg = h.damage * sparkMult;
    const spd = h.projectileSpeed * projSpeedMult;

    // Distinct weapon templates for all 22 streetwear heroes (zero generic stubs)
    switch (h.id) {
      case 'bubble_cube': // Twin bouncing soap-bubble spheres with slow
        AUDIO.playShot('bubble');
        this.spawnProjectile(true, 'player', ox, oy, angle - 0.1, spd, dmg * 0.6, h.range, '#38bdf8', 'bubble', 10, true, false, false, 0);
        this.spawnProjectile(true, 'player', ox, oy, angle + 0.1, spd, dmg * 0.6, h.range, '#7dd3fc', 'bubble', 10, true, false, false, 0);
        break;
      case 'mixer_mouse': // Precise sonic toon blaster beam-bolt
        AUDIO.playShot('ki');
        this.spawnProjectile(true, 'player', ox, oy, angle, spd * 1.06, dmg, h.range, h.projectileColor, 'ki', 9, false, false, false, 0);
        break;
      case 'volty': // High-speed chain lightning triple spark
        AUDIO.playShot('silk');
        [-0.08, 0, 0.08].forEach((off) =>
          this.spawnProjectile(true, 'player', ox, oy, angle + off, spd * 1.15, dmg * 0.42, h.range, '#fde047', 'ki', 7, false, true, false, 0)
        );
        break;
      case 'marco_flame': // Twin scorching fireballs
        AUDIO.playShot('heavy');
        this.spawnProjectile(true, 'player', ox, oy, angle - 0.11, spd * 0.94, dmg * 0.58, h.range, '#f97316', 'bubble', 10, false, false, false, 0);
        this.spawnProjectile(true, 'player', ox, oy, angle + 0.11, spd * 0.94, dmg * 0.58, h.range, '#fb923c', 'bubble', 10, false, false, false, 0);
        break;
      case 'kaio_sai': // Focused Ki blaster bolt
        AUDIO.playShot('ki');
        this.spawnProjectile(true, 'player', ox, oy, angle, spd * 1.08, dmg, h.range, '#fb923c', 'ki', 9, false, false, false, 0);
        break;
      case 'kitty_punk': // Piercing neon pink pulse laser
        AUDIO.playShot('ki');
        this.spawnProjectile(true, 'player', ox, oy, angle, spd * 1.18, dmg * 0.95, h.range * 1.06, '#f472b6', 'super_beam', 8, false, true, false, 0);
        break;
      case 'web_street': // Rapid twin silk web shots with slow
        AUDIO.playShot('silk');
        this.spawnProjectile(true, 'player', ox, oy, angle - 0.06, spd, dmg * 0.65, h.range, '#f8fafc', 'silk', 7, true, false, false, 0);
        this.spawnProjectile(true, 'player', ox, oy, angle + 0.06, spd, dmg * 0.65, h.range, '#e2e8f0', 'silk', 7, true, false, false, 0);
        break;
      case 'naro_shinobi': // Swirling vortex shuriken + micro-dash impulse
        AUDIO.playShot('blade');
        this.spawnProjectile(true, 'player', ox, oy, angle, spd * 1.05, dmg, h.range, '#38bdf8', 'blade', 10, false, true, false, 0);
        applyKnockbackImpulse(p, Math.cos(angle) * 145, Math.sin(angle) * 145, 320);
        break;
      case 'bunny_bucks': // Explosive rocket slug (pierces slightly with blast radius)
        AUDIO.playShot('heavy');
        this.spawnProjectile(true, 'player', ox, oy, angle, spd * 0.96, dmg * 1.05, h.range, '#fbbf24', 'heavy', 12, false, false, false, 0);
        break;
      case 'blue_dash': // Dual turbo speed discs
        AUDIO.playShot('silk');
        this.spawnProjectile(true, 'player', ox, oy, angle - 0.05, spd * 1.2, dmg * 0.56, h.range, '#3b82f6', 'blade', 8, false, false, false, 0);
        this.spawnProjectile(true, 'player', ox, oy, angle + 0.05, spd * 1.2, dmg * 0.56, h.range, '#60a5fa', 'blade', 8, false, false, false, 0);
        break;
      case 'jax_and_mini': // Arcing explosive canister over cover
        AUDIO.playShot('heavy');
        this.spawnProjectile(true, 'player', ox, oy, angle, spd * 0.88, dmg * 1.05, h.range, '#a855f7', 'bubble', 12, true, true, false, 0);
        break;
      case 'grog_ogre': // Wide 4-pellet swamp shotgun cone
        AUDIO.playShot('heavy');
        [-0.26, -0.09, 0.09, 0.26].forEach((off) =>
          this.spawnProjectile(true, 'player', ox, oy, angle + off, spd, dmg * 0.44, h.range, '#84cc16', 'heavy', 11, false, false, false, 0)
        );
        break;
      case 'mecho_honey': // Sticky amber blast with strong slow
        AUDIO.playShot('bubble');
        [-0.14, 0, 0.14].forEach((off) =>
          this.spawnProjectile(true, 'player', ox, oy, angle + off, spd * 0.92, dmg * 0.48, h.range, '#f59e0b', 'bubble', 11, true, false, false, 0)
        );
        break;
      case 'frostia': // Triple slowing ice shards
        AUDIO.playShot('bubble');
        [-0.14, 0, 0.14].forEach((off) =>
          this.spawnProjectile(true, 'player', ox, oy, angle + off, spd * 1.02, dmg * 0.5, h.range, '#67e8f9', 'blade', 9, true, false, false, 0)
        );
        break;
      case 'dark_knight_x': // 3-wing boomerang shadow blades
        AUDIO.playShot('blade');
        [-0.18, 0, 0.18].forEach((off) =>
          this.spawnProjectile(true, 'player', ox, oy, angle + off, spd, dmg * 0.55, h.range, '#cbd5e1', 'blade', 8, false, true, false, 0)
        );
        break;
      case 'donut_dave': // 5-pellet glazed donut spread
        AUDIO.playShot('heavy');
        [-0.28, -0.14, 0, 0.14, 0.28].forEach((off) =>
          this.spawnProjectile(true, 'player', ox, oy, angle + off, spd * 0.95, dmg * 0.36, h.range, '#f472b6', 'bubble', 10, false, false, false, 0)
        );
        break;
      case 'prof_rift': // Piercing portal rift orb
        AUDIO.playShot('ki');
        this.spawnProjectile(true, 'player', ox, oy, angle, spd * 1.05, dmg * 1.02, h.range * 1.12, '#a3ff12', 'super_beam', 10, false, true, false, 0);
        break;
      case 'sky_pup': // Twin prism ricochet bolts
        AUDIO.playShot('ki');
        this.spawnProjectile(true, 'player', ox, oy, angle - 0.05, spd * 1.12, dmg * 0.56, h.range, '#c084fc', 'ki', 8, false, true, false, 0);
        this.spawnProjectile(true, 'player', ox, oy, angle + 0.05, spd * 1.12, dmg * 0.56, h.range, '#38bdf8', 'ki', 8, false, true, false, 0);
        break;
      case 'assassin_enzo': // Hidden blade dash-strike
        AUDIO.playShot('blade');
        this.spawnProjectile(true, 'player', ox, oy, angle - 0.06, spd * 1.2, dmg * 0.62, h.range, '#e2e8f0', 'blade', 8, false, true, false, 0);
        this.spawnProjectile(true, 'player', ox, oy, angle + 0.06, spd * 1.2, dmg * 0.62, h.range, '#cbd5e1', 'blade', 8, false, true, false, 0);
        applyKnockbackImpulse(p, Math.cos(angle) * 130, Math.sin(angle) * 130, 310);
        break;
      case 'lara_raid': // Twin rapid-fire dual pistols
        AUDIO.playShot('silk');
        this.spawnProjectile(true, 'player', ox, oy, angle - 0.04, spd * 1.16, dmg * 0.56, h.range, '#facc15', 'ki', 7, false, false, false, 0);
        this.spawnProjectile(true, 'player', ox, oy, angle + 0.04, spd * 1.16, dmg * 0.56, h.range, '#fbbf24', 'ki', 7, false, false, false, 0);
        break;
      case 'vector_pride': // 3-bolt galactic burst
        AUDIO.playShot('ki');
        [-0.09, 0, 0.09].forEach((off) =>
          this.spawnProjectile(true, 'player', ox, oy, angle + off, spd * 1.12, dmg * 0.44, h.range, '#38bdf8', 'ki', 8, false, false, false, 0)
        );
        break;
      case 'kailana_wave': // Wide ocean control wave with slow & push
        AUDIO.playShot('bubble');
        [-0.22, -0.07, 0.07, 0.22].forEach((off) =>
          this.spawnProjectile(true, 'player', ox, oy, angle + off, spd * 0.94, dmg * 0.44, h.range, '#06b6d4', 'bubble', 11, true, true, false, 0)
        );
        break;
      default:
        AUDIO.playShot('ki');
        this.spawnProjectile(true, 'player', ox, oy, angle, spd, dmg, h.range, h.projectileColor, 'ki', 9, false, false, false, 0);
        break;
    }

    this.spawnBurst(ox, oy, h.projectileColor, 4, 110);
  }

  private fireHeroSuper(angle: number, callbacks: CityCallbacks): void {
    const p = this.player;
    const h = this.hero;
    p.superCharge = 0;
    p.facingAngle = angle;
    p.shotFaceTimer = 0.36;
    p.attackAnimTimer = 0.25;
    p.combatCooldown = 4.5;
    p.stealthBrokenTimer = 1.8;
    p.squashX = 1.24;
    p.squashY = 0.82;
    applyHeroShotRecoil(p.gait, angle, 1.45);
    this.shakeTrauma = 0.85;
    this.superFlashTimer = 0.22;
    this.hitstopTimer = 0.055;
    AUDIO.playSuper();
    this.spawnFloatText(p.x, p.y - 46, `СУПЕР: ${h.superNameBg}!`, '#a3ff12', true);
    this.spawnComicPopup(p.x, p.y - 68, h.classId === 'shooter' || h.classId === 'speedster' ? 'ZAP!' : 'BAM!', '#a3ff12');
    if (h.classId === 'tank' || h.classId === 'control') {
      this.spawnCrater(p.x + Math.cos(angle) * 52, p.y + Math.sin(angle) * 52, 42);
    }

    const isArena = this.mode === 'arena';
    const sparkMult = isArena ? getSparkBonuses(this.arena.playerSparks).damageMultiplier : 1;
    const dmg = h.damage * sparkMult;

    if (h.classId === 'shooter') {
      for (let i = 0; i < 6; i++) {
        this.spawnProjectile(
          true,
          'player',
          p.x + Math.cos(angle) * (18 + i * 26),
          p.y - 10 + Math.sin(angle) * (18 + i * 26),
          angle,
          820,
          dmg * 1.4,
          520,
          h.projectileColor,
          'super_beam',
          18,
          false,
          true,
          false,
          0,
          true
        );
      }
    } else if (h.classId === 'tank') {
      for (let i = 0; i < 12; i++) {
        const a = (Math.PI * 2 * i) / 12;
        this.spawnProjectile(true, 'player', p.x, p.y, a, 460, dmg * 1.65, 240, h.projectileColor, 'heavy', 16, true, true, false, 0, true);
      }
      if (isArena) {
        this.arena.telegraphs.push({
          id: `tg_super_${this.telegraphSeq++}`,
          kind: 'super_aoe',
          x: p.x + Math.cos(angle) * 120,
          y: p.y + Math.sin(angle) * 120,
          radius: 115,
          timer: 0.7,
          maxTimer: 0.7,
          sourceId: 'player',
          teamId: 0,
          damage: dmg * 2.0,
          color: h.projectileColor,
        });
      }
      this.spawnBurst(p.x, p.y, h.projectileColor, 26, 280);
    } else if (h.classId === 'speedster') {
      const tx = p.x + Math.cos(angle) * 165;
      const ty = p.y + Math.sin(angle) * 165;
      for (let i = 0; i < 10; i++) {
        const a = (Math.PI * 2 * i) / 10;
        this.spawnProjectile(true, 'player', tx, ty, a, 420, dmg * 1.6, 190, h.projectileColor, 'silk', 13, true, true, false, 0, true);
      }
      if (isArena) {
        this.arena.telegraphs.push({
          id: `tg_super_${this.telegraphSeq++}`,
          kind: 'super_aoe',
          x: tx,
          y: ty,
          radius: 105,
          timer: 0.7,
          maxTimer: 0.7,
          sourceId: 'player',
          teamId: 0,
          damage: dmg * 1.85,
          color: h.projectileColor,
        });
      }
      this.spawnBurst(tx, ty, h.projectileColor, 22, 220);
    } else {
      for (let i = 0; i < 14; i++) {
        const a = (Math.PI * 2 * i) / 14;
        this.spawnProjectile(true, 'player', p.x, p.y, a, 520, dmg * 1.5, 300, h.projectileColor, 'bubble', 15, true, true, false, 0, true);
      }
      if (isArena) {
        this.arena.telegraphs.push({
          id: `tg_super_${this.telegraphSeq++}`,
          kind: 'super_aoe',
          x: p.x + Math.cos(angle) * 135,
          y: p.y + Math.sin(angle) * 135,
          radius: 120,
          timer: 0.7,
          maxTimer: 0.7,
          sourceId: 'player',
          teamId: 0,
          damage: dmg * 1.9,
          color: h.projectileColor,
        });
      }
      this.spawnBurst(p.x, p.y, h.projectileColor, 24, 240);
    }

    callbacks.onToast(`Активиран СУПЕР: ${h.superNameBg}!`, 'success');
  }

  private updateTraffic(dt: number, checkCollision: boolean, callbacks?: CityCallbacks): void {
    const leftX = 320 + OX;
    const rightX = 2075 + OX;
    const topY = 342 + OY;
    const botY = 1500 + OY;

    for (let i = 0; i < this.traffic.length; i++) {
      const car = this.traffic[i];
      car.hitCooldown = Math.max(0, car.hitCooldown - dt);

      // Smart traffic slowing: brake smoothly ahead of another car in same lane or at corners
      let speedScale = 1.0;
      const distCorner =
        car.lane === 0 ? rightX - car.x
        : car.lane === 1 ? botY - car.y
        : car.lane === 2 ? car.x - leftX
        : car.y - topY;
      if (distCorner < 130) {
        speedScale = Math.min(speedScale, 0.58 + (Math.max(0, distCorner) / 130) * 0.42);
      }

      for (let j = 0; j < this.traffic.length; j++) {
        if (i === j) continue;
        const other = this.traffic[j];
        if (other.lane !== car.lane) continue;
        const ahead =
          car.lane === 0 ? other.x - car.x
          : car.lane === 1 ? other.y - car.y
          : car.lane === 2 ? car.x - other.x
          : car.y - other.y;
        if (ahead > 0 && ahead < 160) {
          speedScale = Math.min(speedScale, Math.max(0.22, (ahead - 78) / 82));
        }
      }

      car.x += car.vx * speedScale * dt;
      car.y += car.vy * speedScale * dt;

      if (car.lane === 0 && car.x > rightX) {
        car.x = rightX;
        car.lane = 1;
        car.vx = 0;
        car.vy = 200;
        car.w = 36;
        car.h = 64;
      } else if (car.lane === 1 && car.y > botY) {
        car.y = botY;
        car.lane = 2;
        car.vx = -210;
        car.vy = 0;
        car.w = 66;
        car.h = 34;
      } else if (car.lane === 2 && car.x < leftX) {
        car.x = leftX;
        car.lane = 3;
        car.vx = 0;
        car.vy = -200;
        car.w = 36;
        car.h = 64;
      } else if (car.lane === 3 && car.y < topY) {
        car.y = topY;
        car.lane = 0;
        car.vx = 210;
        car.vy = 0;
        car.w = 66;
        car.h = 34;
      }

      if (checkCollision && !this.player.dead && this.player.z < 12 && car.hitCooldown <= 0 && callbacks) {
        const dx = Math.abs(this.player.x - car.x);
        const dy = Math.abs(this.player.y - car.y);
        if (dx < car.w * 0.52 + 16 && dy < car.h * 0.52 + 16) {
          car.hitCooldown = 1.1;
          AUDIO.playHorn();
          this.damagePlayer(85, 'Градски трафик', callbacks);
          // Smooth exponential knockback pushing player safely to the sidewalk side
          const pushX = car.vx !== 0 ? Math.sign(car.vx) * 140 : Math.sign(this.player.x - car.x || 1) * 380;
          const pushY = car.vy !== 0 ? Math.sign(car.vy) * 140 : Math.sign(this.player.y - car.y || 1) * 380;
          applyKnockbackImpulse(this.player, pushX, pushY, 440);
          this.spawnComicPopup(this.player.x, this.player.y - 42, 'BAM!', '#f97316');
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.55);
          this.hitstopTimer = 0.04;
        }
      }
    }
  }

  private updateMission(dt: number, input: InputSnapshot, callbacks: CityCallbacks): void {
    const m = this.activeMission;
    if (!m) return;

    m.timer -= dt;
    if (m.timer <= 0) {
      this.activeMission = null;
      this.enemies = this.enemies.filter((e) => e.kind !== 'drone');
      callbacks.onToast('Времето за градската мисия изтече!', 'warn');
      return;
    }

    if (m.type === 'fire') {
      const remaining = m.targets.filter((t) => t.alive).length;
      if (remaining === 0) {
        const reward = m.reward;
        this.activeMission = null;
        callbacks.onGrantReward(reward, true, 'Пожарът е овладян! +Дъски и Тухли');
        callbacks.onMissionCompleted('fire');
      }
    } else if (m.type === 'police') {
      const thief = m.targets.find((t) => t.kind === 'thief');
      if (!thief || !thief.alive) {
        const reward = m.reward;
        this.activeMission = null;
        callbacks.onGrantReward(reward, true, 'Крадецът е заловен! +Метал и Монети');
        callbacks.onMissionCompleted('police');
        return;
      }

      const dx = thief.x - this.player.x;
      const dy = thief.y - this.player.y;
      const d = Math.hypot(dx, dy) || 1;
      let moveAngle = Math.atan2(dy, dx);
      if (
        thief.x < 460 + OX ||
        thief.x > 1920 + OX ||
        thief.y < 640 + OY ||
        thief.y > 1160 + OY
      ) {
        moveAngle = Math.atan2(CONFIG.FOUNTAIN_Y - thief.y, CONFIG.FOUNTAIN_X - thief.x);
      }
      thief.x += Math.cos(moveAngle) * 145 * dt;
      thief.y += Math.sin(moveAngle) * 145 * dt;
      if (thief.hitFlash) thief.hitFlash = Math.max(0, thief.hitFlash - dt);

      m.thiefDropTimer -= dt;
      if (m.thiefDropTimer <= 0 && m.targets.length < 7) {
        m.thiefDropTimer = 2.6;
        m.targets.push({
          id: `bar_${Date.now()}`,
          x: thief.x - Math.cos(moveAngle) * 32,
          y: thief.y - Math.sin(moveAngle) * 32,
          hp: 45,
          maxHp: 45,
          kind: 'barricade',
          alive: true,
        });
      }

      for (const bar of m.targets) {
        if (bar.kind === 'barricade' && bar.alive) {
          if (Math.hypot(this.player.x - bar.x, this.player.y - bar.y) < 30) {
            bar.alive = false;
            this.damagePlayer(25, 'Препятствие', callbacks);
            this.spawnBurst(bar.x, bar.y, '#f59e0b', 10, 140);
          }
        }
      }
      if (d < 36) {
        thief.hp -= 20 * dt;
        if (thief.hp <= 0) thief.alive = false;
      }
    } else if (m.type === 'neon') {
      const bb = m.targets[0];
      if (bb && !m.circuitRequested) {
        const dist = Math.hypot(this.player.x - bb.x, this.player.y - bb.y);
        if (dist < 78 && input.actionJustPressed) {
          m.circuitRequested = true;
          callbacks.onOpenCircuitMiniGame();
        }
      }
    } else if (m.type === 'courier') {
      const drop = m.targets[0];
      if (drop && Math.hypot(this.player.x - drop.x, this.player.y - drop.y) < 58) {
        const reward = m.reward;
        this.activeMission = null;
        callbacks.onGrantReward(reward, true, 'Пратката е доставена навреме! +Монети и Бартер');
        callbacks.onMissionCompleted('courier');
      }
    }
  }

  private updateCityEvent(dt: number, input: InputSnapshot, callbacks: CityCallbacks): void {
    const ev = this.activeEvent;
    if (!ev) return;

    ev.timer -= dt;
    if (ev.timer <= 0) {
      if (ev.type === 'bank_heist') {
        callbacks.onToast('Бос-крадецът избяга! Спечелените дотук награди остават за теб.', 'info');
      } else {
        callbacks.onToast('Неоновият Срив приключи — аварийното захранване се върна.', 'info');
      }
      this.activeEvent = null;
      this.enemies = this.enemies.filter((e) => e.kind !== 'robot_charger' && e.kind !== 'robot_turret');
      return;
    }

    if (ev.type === 'bank_heist' && ev.boss) {
      const boss = ev.boss;
      if (boss.hitFlash > 0) boss.hitFlash = Math.max(0, boss.hitFlash - dt);

      const waypoints = [
        { x: 1700 + OX, y: 690 + OY },
        { x: 1700 + OX, y: 1120 + OY },
        { x: 680 + OX, y: 1120 + OY },
        { x: 680 + OX, y: 690 + OY },
      ];
      const wp = waypoints[boss.waypointIdx % waypoints.length];
      const dx = wp.x - boss.x;
      const dy = wp.y - boss.y;
      const d = Math.hypot(dx, dy);
      if (d < 28) {
        boss.waypointIdx = (boss.waypointIdx + 1) % waypoints.length;
      } else {
        boss.vx = (dx / d) * 120;
        boss.vy = (dy / d) * 120;
        boss.x += boss.vx * dt;
        boss.y += boss.vy * dt;
      }

      if (boss.hp <= 0) {
        this.spawnBurst(boss.x, boss.y, '#facc15', 30, 260);
        this.shakeTrauma = 0.7;
        this.activeEvent = null;
        callbacks.onGrantReward(
          { coins: 220, metal: 10 },
          true,
          'ОБИРЪТ Е СПРЯН! Джакпот: +220 Монети и +10 Метал!'
        );
      }
    } else if (ev.type === 'neon_blackout' && ev.generators) {
      let restartedCount = 0;
      for (const gen of ev.generators) {
        if (gen.restarted) {
          restartedCount++;
          continue;
        }
        const dist = Math.hypot(this.player.x - gen.x, this.player.y - gen.y);
        if (dist < 64 && input.actionHeld) {
          gen.progress = Math.min(1, gen.progress + dt / 1.8);
          this.holdProgress = gen.progress;
          if (gen.progress >= 1) {
            gen.restarted = true;
            restartedCount++;
            AUDIO.playPickup();
            this.spawnBurst(gen.x, gen.y, '#4ade80', 18, 190);
            callbacks.onToast(`Генератор рестартиран (${restartedCount}/3)!`, 'success');
          }
        }
      }

      if (restartedCount >= 3) {
        this.activeEvent = null;
        this.enemies = this.enemies.filter((e) => e.kind !== 'robot_charger' && e.kind !== 'robot_turret');
        callbacks.onGrantReward(
          { coins: 180, chips: 7, metal: 5 },
          true,
          'НЕОНЪТ Е ВЪЗСТАНОВЕН! +180 Монети, +7 Чипа и +5 Метал!'
        );
      }
    }
  }

  private updateCityInteractions(
    dt: number,
    input: InputSnapshot,
    isNight: boolean,
    callbacks: CityCallbacks
  ): void {
    this.nearbyBuilding = null;
    this.nearbyPlot = null;
    this.nearbyInteractHintBg = null;
    this.holdProgress = 0;

    const distToRect = (
      px: number,
      py: number,
      r: { x: number; y: number; w: number; h: number }
    ): number => {
      const cx = Math.max(r.x, Math.min(px, r.x + r.w));
      const cy = Math.max(r.y, Math.min(py, r.y + r.h));
      return Math.hypot(px - cx, py - cy);
    };

    // 1. Interactive Buildings
    let closestDist = 96;
    for (const b of CONFIG.BUILDINGS) {
      if (b.nightOnly && !isNight) continue;
      if (b.minTier && b.minTier > this.expansionTier) continue;
      const dRing = Math.hypot(this.player.x - b.interactX, this.player.y - b.interactY);
      const dEdge = distToRect(
        this.player.x,
        this.player.y,
        getBuildingCollisionRect(b, this.playerHouseStage)
      );
      const d = Math.min(dRing, dEdge + 36);
      if (d < closestDist) {
        closestDist = d;
        this.nearbyBuilding = b;
        this.nearbyInteractHintBg = `${b.shortNameBg} — Действие (E)`;
      }
    }

    if (this.nearbyBuilding && input.actionJustPressed) {
      AUDIO.playClick();
      callbacks.onOpenBuilding(this.nearbyBuilding);
      return;
    }

    // 2. Neighbor AI House Plots (Visiting Mechanic — Гостуване)
    if (!this.nearbyBuilding) {
      let plotDist = 112;
      for (const plot of this.housePlots) {
        if (plot.isPlayerPlot || plot.sectorTier > this.expansionTier) continue;
        const dRing = Math.hypot(this.player.x - plot.interactX, this.player.y - plot.interactY);
        const dEdge = distToRect(
          this.player.x,
          this.player.y,
          getHouseCollisionRect(
            plot.x + plot.w * 0.5,
            plot.y + plot.h,
            Math.max(3, plot.stage)
          )
        );
        const d = Math.min(dRing, dEdge + 48);
        if (d < plotDist) {
          plotDist = d;
          this.nearbyPlot = plot;
          this.nearbyInteractHintBg = `Парцел #${plot.plotNumber} (${plot.ownerNameBg}) — Действие — Гостувай`;
        }
      }

      if (this.nearbyPlot && input.actionJustPressed) {
        AUDIO.playClick();
        callbacks.onVisitHousePlot(this.nearbyPlot);
        return;
      }
    }

    // 3. Neon Maintenance Billboard prompt
    if (this.activeMission?.type === 'neon') {
      const bb = this.activeMission.targets[0];
      if (bb && Math.hypot(this.player.x - bb.x, this.player.y - bb.y) < 82) {
        this.nearbyInteractHintBg = 'Поправи веригата — Действие (E)';
      }
    }

    // 4. Night Chests & Graffiti Walls
    if (isNight) {
      for (const chest of this.nightChests) {
        if (chest.opened) continue;
        const d = Math.hypot(this.player.x - chest.x, this.player.y - chest.y);
        if (d < 64) {
          this.nearbyInteractHintBg = 'Отвори Нощен сандък (задръж Действие)';
          if (input.actionHeld) {
            chest.openProgress = Math.min(1, chest.openProgress + dt / 1.5);
            this.holdProgress = chest.openProgress;
            if (chest.openProgress >= 1) {
              chest.opened = true;
              AUDIO.playPickup();
              this.spawnBurst(chest.x, chest.y, '#4ade80', 20, 210);
              callbacks.onGrantReward({ metal: 5, chips: 3, coins: 65 }, true, 'Нощен сандък! +Метал и Неонови чипове');
            }
          }
        }
      }

      for (const wall of this.graffitiWalls) {
        if (wall.tagged) continue;
        const cx = wall.x + wall.w / 2;
        const cy = wall.y + wall.h / 2 + 24;
        const d = Math.hypot(this.player.x - cx, this.player.y - cy);
        if (d < 85) {
          this.nearbyInteractHintBg = 'Графити таг (задръж Действие)';
          if (input.actionHeld) {
            wall.progress = Math.min(1, wall.progress + dt / 2.0);
            this.holdProgress = wall.progress;
            if (Math.random() < 0.25) {
              AUDIO.playSpray();
              this.spawnParticle(cx + (Math.random() - 0.5) * 40, cy - 26, 0, -20, '#a3ff12', 5, 0.35);
            }
            if (wall.progress >= 1) {
              wall.tagged = true;
              this.player.speedBoostTimer = 12;
              this.spawnBurst(cx, cy - 20, '#a3ff12', 22, 190);
              callbacks.onGrantReward({ coins: 75 }, true, 'ГРАФИТИ ТАГ! +Монети (x1.5) и Бууст скорост!');
            }
          }
        }
      }
    }

    // 5. Blackout Generators hint
    if (this.activeEvent?.type === 'neon_blackout' && this.activeEvent.generators) {
      for (const gen of this.activeEvent.generators) {
        if (!gen.restarted && Math.hypot(this.player.x - gen.x, this.player.y - gen.y) < 68) {
          this.nearbyInteractHintBg = 'Рестартирай генератор (задръж Действие)';
        }
      }
    }
  }

  private updateEnemies(dt: number, callbacks: CityCallbacks, isArena: boolean): void {
    let activeAttackers = 0;
    const modeDef = isArena ? COMBAT_MODES[this.arena.combatMode] : null;
    const lowGravSpeedMult = isArena && this.arena.modifierId === 'low_gravity' ? 1.25 : 1;
    const lowGravProjMult = isArena && this.arena.modifierId === 'low_gravity' ? 1.12 : 1;

    for (const e of this.enemies) {
      if (!e.alive) {
        // 3v3 & 12v12 4-second bot respawn!
        if (isArena && e.kind === 'arena_bot' && modeDef && modeDef.respawnSeconds > 0 && (e.respawnTimer ?? 0) > 0) {
          e.respawnTimer = (e.respawnTimer ?? 0) - dt;
          if (e.respawnTimer <= 0) {
            e.alive = true;
            e.koTimer = 0;
            e.hp = e.maxHp;
            e.x = e.homeX;
            e.y = e.homeY;
            e.vx = 0;
            e.vy = 0;
            e.spawnShieldTimer = 2.5;
            this.spawnBurst(e.x, e.y, e.isAlly ? '#38bdf8' : '#ef4444', 10, 140);
          }
        }
        continue;
      }
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if ((e.attackAnimTimer ?? 0) > 0) e.attackAnimTimer = Math.max(0, (e.attackAnimTimer ?? 0) - dt);
      if ((e.hitAnimTimer ?? 0) > 0) e.hitAnimTimer = Math.max(0, (e.hitAnimTimer ?? 0) - dt);
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
      if ((e.spawnShieldTimer ?? 0) > 0) e.spawnShieldTimer = Math.max(0, (e.spawnShieldTimer ?? 0) - dt);
      if ((e.stealthBrokenTimer ?? 0) > 0) e.stealthBrokenTimer = Math.max(0, (e.stealthBrokenTimer ?? 0) - dt);
      if (isArena) {
        e.inBush = isPointInBush(e.x, e.y, this.arena.bushes);
      }

      if (e.koTimer > 0) {
        e.koTimer -= dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.vx *= 0.88;
        e.vy *= 0.88;
        if (e.koTimer <= 0) {
          e.alive = false;
          if (isArena && e.kind === 'arena_bot' && modeDef && modeDef.respawnSeconds > 0) {
            e.respawnTimer = modeDef.respawnSeconds;
          }
        }
        continue;
      }

      const stepArenaBotGait = (unit: EnemyUnit, aimAngle: number | null = null) => {
        if (unit.kind !== 'arena_bot') return;
        if (!unit.gait) {
          unit.gait = createHeroGaitState(unit.heroStyleIdx * 0.6, unit.vx < 0);
        }
        const botHero = CONFIG.HEROES[unit.heroStyleIdx % CONFIG.HEROES.length];
        stepHeroGait(unit.gait, {
          dt,
          vx: unit.vx,
          vy: unit.vy,
          isSpeedster: botHero?.classId === 'speedster',
          airborne: (unit.z ?? 0) > 0,
          aimOverrideAngle: aimAngle,
        });
      };

      // Highest Priority in Battle Royale: Flee inward if outside or near shrinking storm ring!
      if (isArena && this.arena.hasStorm && e.kind === 'arena_bot') {
        const sDist = Math.hypot(e.x - this.arena.stormCenterX, e.y - this.arena.stormCenterY);
        if (sDist > this.arena.stormRadius - 65) {
          const toCenter = Math.atan2(this.arena.stormCenterY - e.y, this.arena.stormCenterX - e.x);
          const fleeSpeed = e.speed * (e.slowTimer > 0 ? 0.55 : 1) * lowGravSpeedMult * 1.2;
          e.vx = Math.cos(toCenter) * fleeSpeed;
          e.vy = Math.sin(toCenter) * fleeSpeed;
          const res = resolveCircleVsObstacles(
            e.x + e.vx * dt,
            e.y + e.vy * dt,
            18,
            this.arena.obstacles,
            this.arena.mapWidth,
            this.arena.mapHeight,
            getArenaPlayableMinY(this.arena.mapId)
          );
          e.x = res.x;
          e.y = res.y;
          stepArenaBotGait(e, null);
          continue;
        }
      }

      // Find nearest VISIBLE hostile target (respecting teams AND Stealth Bushes > 140px!)
      let targetX = this.arena.mapWidth / 2;
      let targetY = this.arena.mapHeight / 2;
      let targetDist = Infinity;
      let hasHostileTarget = false;

      if (!isArena) {
        targetX = this.player.x;
        targetY = this.player.y;
        targetDist = Math.hypot(targetX - e.x, targetY - e.y);
        hasHostileTarget = true;
        if (e.kind === 'op_enemy' && this.activeOperation?.truck) {
          const dTruck = Math.hypot(this.activeOperation.truck.x - e.x, this.activeOperation.truck.y - e.y);
          if (dTruck < targetDist * 0.85) {
            targetDist = dTruck;
            targetX = this.activeOperation.truck.x;
            targetY = this.activeOperation.truck.y;
          }
        }
      } else {
        const myTeam = e.teamId ?? -1;
        // Consider player if not on same team AND visible (not hidden in bush > 140px)
        if (
          !this.player.dead &&
          myTeam !== 0 &&
          isEntityVisibleToEnemy(
            this.player.x,
            this.player.y,
            this.player.inBush,
            this.player.stealthBrokenTimer > 0,
            e.x,
            e.y
          )
        ) {
          const dp = Math.hypot(this.player.x - e.x, this.player.y - e.y);
          targetDist = dp;
          targetX = this.player.x;
          targetY = this.player.y;
          hasHostileTarget = true;
        }
        // Consider all other arena bots / minibosses on a DIFFERENT team (respecting bush stealth!)
        for (const other of this.enemies) {
          if (other === e || !other.alive || other.koTimer > 0) continue;
          if (other.teamId === myTeam) continue;
          if (
            !isEntityVisibleToEnemy(
              other.x,
              other.y,
              Boolean(other.inBush),
              (other.stealthBrokenTimer ?? 0) > 0,
              e.x,
              e.y
            )
          ) {
            continue;
          }
          const d = Math.hypot(other.x - e.x, other.y - e.y);
          if (d < targetDist) {
            targetDist = d;
            targetX = other.x;
            targetY = other.y;
            hasHostileTarget = true;
          }
        }
      }

      const aggroRadius = isArena ? (this.arena.combatMode === 'clan12v12' ? 950 : 680) : 450;
      const moveSpeed = e.speed * (e.slowTimer > 0 ? 0.55 : 1) * lowGravSpeedMult;

      // Duo AI Teammate: stays 120-240px from player when alive, or plays cautiously to survive 12s revive timer!
      if (isArena && this.arena.combatMode === 'duo' && e.isAlly) {
        if (this.player.dead && hasHostileTarget && targetDist < 320) {
          // Cautious defensive evasion while waiting to revive downed player!
          const evadeAng = computeFeelerSteering(
            e.x,
            e.y,
            Math.atan2(e.y - targetY, e.x - targetX),
            this.arena.obstacles,
            54
          );
          e.vx = Math.cos(evadeAng) * moveSpeed * 1.1;
          e.vy = Math.sin(evadeAng) * moveSpeed * 1.1;
          const res = resolveCircleVsObstacles(e.x + e.vx * dt, e.y + e.vy * dt, 18, this.arena.obstacles, this.arena.mapWidth, this.arena.mapHeight, getArenaPlayableMinY(this.arena.mapId));
          e.x = res.x;
          e.y = res.y;
          stepArenaBotGait(e, null);
          continue;
        }
        if (!this.player.dead) {
          const distToPlayer = Math.hypot(this.player.x - e.x, this.player.y - e.y);
          if (distToPlayer > 220 && (!hasHostileTarget || targetDist > 260)) {
            const pa = computeFeelerSteering(
              e.x,
              e.y,
              Math.atan2(this.player.y - e.y, this.player.x - e.x),
              this.arena.obstacles,
              52
            );
            e.vx = Math.cos(pa) * moveSpeed * 1.15;
            e.vy = Math.sin(pa) * moveSpeed * 1.15;
            const res = resolveCircleVsObstacles(e.x + e.vx * dt, e.y + e.vy * dt, 18, this.arena.obstacles, this.arena.mapWidth, this.arena.mapHeight, getArenaPlayableMinY(this.arena.mapId));
            e.x = res.x;
            e.y = res.y;
            stepArenaBotGait(e, null);
            continue;
          }
        }
      }

      if (hasHostileTarget && targetDist < aggroRadius) {
        const angleToTarget = Math.atan2(targetY - e.y, targetX - e.x);
        // Cognitive decisionCooldown (0.25-0.45s) + 3-ray feeler steering so AI bots never jitter
        e.decisionCooldown = Math.max(0, (e.decisionCooldown ?? 0) - dt);
        let desiredDir: number | null = null;
        let desiredSpeed = moveSpeed;

        if (e.aiPolicy === 'chaser') {
          if (targetDist > 52) desiredDir = angleToTarget;
        } else if (e.aiPolicy === 'kiter') {
          if (targetDist < 170) desiredDir = angleToTarget + Math.PI;
          else if (targetDist > 270) desiredDir = angleToTarget;
          else {
            desiredDir = angleToTarget + Math.PI / 2;
            desiredSpeed = moveSpeed * 0.72;
          }
        } else if (e.aiPolicy === 'flanker') {
          desiredDir = angleToTarget + (targetDist > 150 ? 0.65 : 1.35);
        } else if (e.aiPolicy === 'charger') {
          if (e.telegraphTimer <= 0) {
            desiredDir = angleToTarget;
            desiredSpeed = moveSpeed * 1.1;
          }
        }

        if (desiredDir !== null) {
          if (isArena && e.decisionCooldown <= 0) {
            e.cachedSteerAngle = computeFeelerSteering(e.x, e.y, desiredDir, this.arena.obstacles, 54);
            e.decisionCooldown = 0.25 + (e.heroStyleIdx % 4) * 0.05;
          }
          const steerAngle = isArena && e.cachedSteerAngle !== undefined ? e.cachedSteerAngle : desiredDir;
          e.vx = Math.cos(steerAngle) * desiredSpeed;
          e.vy = Math.sin(steerAngle) * desiredSpeed;
        } else {
          e.vx = 0;
          e.vy = 0;
        }

        const nx = e.x + e.vx * dt;
        const ny = e.y + e.vy * dt;
        if (isArena) {
          const res = resolveCircleVsObstacles(nx, ny, e.kind === 'arena_miniboss' ? 28 : 18, this.arena.obstacles, this.arena.mapWidth, this.arena.mapHeight, getArenaPlayableMinY(this.arena.mapId));
          e.x = res.x;
          e.y = res.y;
        } else {
          e.x = nx;
          e.y = ny;
        }

        e.attackCd -= dt;
        if (e.telegraphTimer > 0) {
          e.telegraphTimer -= dt;
          if (e.telegraphTimer <= 0) {
            e.stealthBrokenTimer = 1.6;
            const projColor = e.isAlly ? '#38bdf8' : e.kind === 'arena_miniboss' ? '#f97316' : '#ef4444';
            this.spawnProjectile(
              Boolean(e.isAlly),
              e.id,
              e.x,
              e.y - 10,
              e.telegraphAngle,
              440 * lowGravProjMult,
              e.damage,
              e.range + 65,
              projColor,
              e.kind === 'arena_miniboss' ? 'heavy' : 'enemy',
              e.kind === 'arena_miniboss' ? 12 : 8,
              false,
              false,
              Boolean(e.isAlly),
              e.teamId ?? -1
            );
            if (e.gait) {
              applyHeroShotRecoil(e.gait, e.telegraphAngle, 0.9);
            }
            e.attackAnimTimer = 0.22;
            e.attackCd = e.aiPolicy === 'turret' ? 1.45 : e.kind === 'arena_miniboss' ? 1.5 : 1.55;
          }
        } else if (e.attackCd <= 0 && targetDist <= e.range && activeAttackers < this.attackTokensMax) {
          activeAttackers++;
          // Arena Mini-Boss uses 0.7s red filling ground telegraph slam when target is within 240px!
          if (isArena && e.kind === 'arena_miniboss' && targetDist <= 240) {
            this.arena.telegraphs.push({
              id: `tg_mb_${this.telegraphSeq++}`,
              kind: 'miniboss_slam',
              x: targetX,
              y: targetY,
              radius: 86,
              timer: 0.7,
              maxTimer: 0.7,
              sourceId: e.id,
              teamId: e.teamId ?? 99,
              damage: e.damage * 1.6,
              color: '#f97316',
            });
            e.attackCd = 2.4;
          } else {
            e.telegraphTimer = 0.32;
            e.telegraphAngle = angleToTarget;
          }
        }
        stepArenaBotGait(e, e.telegraphTimer > 0 ? e.telegraphAngle : null);
      } else if (isArena) {
        // March toward center / bridge in Clan War 12v12 & 3v3 when out of aggro range
        const goalX = this.arena.mapWidth / 2;
        const goalY = this.arena.combatMode === 'clan12v12'
          ? (e.y < 600 ? 290 : e.y > 1200 ? 1510 : 900)
          : this.arena.mapHeight / 2;
        const gx = goalX - e.x;
        const gy = goalY - e.y;
        const gd = Math.hypot(gx, gy);
        if (gd > 55) {
          e.vx = (gx / gd) * moveSpeed * 0.82;
          e.vy = (gy / gd) * moveSpeed * 0.82;
          const res = resolveCircleVsObstacles(
            e.x + e.vx * dt,
            e.y + e.vy * dt,
            18,
            this.arena.obstacles,
            this.arena.mapWidth,
            this.arena.mapHeight,
            getArenaPlayableMinY(this.arena.mapId)
          );
          e.x = res.x;
          e.y = res.y;
        } else {
          e.vx = 0;
          e.vy = 0;
        }
        stepArenaBotGait(e, null);
      } else {
        const hdx = e.homeX - e.x;
        const hdy = e.homeY - e.y;
        const hd = Math.hypot(hdx, hdy);
        if (hd > 35) {
          e.vx = (hdx / hd) * e.speed * 0.5;
          e.vy = (hdy / hd) * e.speed * 0.5;
          e.x += e.vx * dt;
          e.y += e.vy * dt;
        } else {
          e.vx = 0;
          e.vy = 0;
        }
      }
    }

    // Keep respawning team bots in array during 3v3 & 12v12
    if (!isArena || !modeDef || modeDef.respawnSeconds === 0) {
      this.enemies = this.enemies.filter((e) => e.alive);
    }
  }

  private updateProjectiles(dt: number, callbacks: CityCallbacks, isArena: boolean): void {
    for (const proj of this.projectiles) {
      if (!proj.active) continue;
      proj.life -= dt;
      if (proj.life <= 0) {
        proj.active = false;
        continue;
      }

      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;

      // Arena Obstacles, North Back Wall & Shield Storm Barriers
      if (isArena) {
        const arenaMinY = getArenaPlayableMinY(this.arena.mapId);
        if (
          proj.y - proj.radius < arenaMinY ||
          proj.x - proj.radius < 20 ||
          proj.x + proj.radius > this.arena.mapWidth - 20 ||
          proj.y + proj.radius > this.arena.mapHeight - 20
        ) {
          proj.active = false;
          this.spawnBurst(proj.x, Math.max(arenaMinY, proj.y), '#94a3b8', 4, 85);
          continue;
        }
        if (this.arena.shieldBarriers.length > 0 && isBlockedByShieldBarrier(proj.x, proj.y, proj.radius, this.arena.shieldBarriers)) {
          proj.active = false;
          this.spawnBurst(proj.x, proj.y, '#60a5fa', 5, 110);
          continue;
        }

        const hitObs = findProjectileObstacleHit(proj.x, proj.y, proj.radius, this.arena.obstacles);
        if (hitObs) {
          proj.active = false;
          if (hitObs.destructible) {
            hitObs.hp -= proj.damage;
            hitObs.hitFlash = 0.08;
            const debrisColor =
              hitObs.kind === 'glass_case' ? '#bae6fd' :
              hitObs.kind === 'sarcophagus' || hitObs.kind === 'clay_jar' ? '#d97706' :
              hitObs.kind === 'school_locker' ? '#64748b' : '#b45309';
            this.spawnBurst(proj.x, proj.y, debrisColor, 7, 135);
            if (proj.fromPlayer && !proj.fromAlly) AUDIO.playHit(hitObs.hp <= 0);
            if (hitObs.hp <= 0) {
              const claim = NETWORK.requestAction('destroy_prop', hitObs.netId);
              hitObs.alive = false;
              this.spawnBurst(hitObs.x + hitObs.w / 2, hitObs.y + hitObs.h / 2, debrisColor, 16, 195);
              // Destructible props in Solo/Duo sometimes drop a Multiverse Spark!
              if (claim.accepted && COMBAT_MODES[this.arena.combatMode].hasSparks && Math.random() < 0.35) {
                this.spawnMultiverseSpark(hitObs.x + hitObs.w / 2, hitObs.y + hitObs.h / 2, 1);
              }
            }
          } else {
            this.spawnBurst(proj.x, proj.y, '#94a3b8', 4, 85);
          }
          continue;
        }
      }

      if (proj.fromPlayer) {
        let hitSomething = false;

        // 1. Hit Hostile Enemies (never hit Blue allies!)
        for (const e of this.enemies) {
          if (!e.alive || e.koTimer > 0) continue;
          if (isArena && (e.isAlly || e.teamId === proj.teamId)) continue;
          const hitRad = e.kind === 'arena_miniboss' ? 32 : 22;
          if (Math.hypot(proj.x - e.x, proj.y - (e.y - 12)) < proj.radius + hitRad) {
            if ((e.spawnShieldTimer ?? 0) > 0) {
              this.spawnBurst(proj.x, proj.y, '#38bdf8', 5, 110);
              hitSomething = true;
              if (!proj.piercing) break;
              continue;
            }
            e.hp -= proj.damage;
            e.hitFlash = 0.08;
            e.hitAnimTimer = 0.18;
            e.stealthBrokenTimer = 1.6;
            if (proj.slows) e.slowTimer = 2.0;
            if (!proj.fromAlly) {
              this.player.superCharge = advanceSuperCharge(this.player.superCharge, 1);
              if (isArena) this.arena.playerDamageDealt += Math.round(proj.damage);
            } else {
              const shooter = this.enemies.find((b) => b.id === proj.ownerId);
              if (shooter) shooter.damageDealt = (shooter.damageDealt ?? 0) + Math.round(proj.damage);
            }
            this.spawnBurst(proj.x, proj.y, proj.color, 6, 130);
            const dmgColor = proj.isSuper ? '#ef4444' : proj.fromAlly ? '#38bdf8' : '#facc15';
            this.spawnFloatText(
              e.x,
              e.y - 34,
              proj.isSuper ? `-${Math.round(proj.damage)}!` : `-${Math.round(proj.damage)}`,
              dmgColor,
              Boolean(proj.isSuper)
            );
            if (!proj.fromAlly) AUDIO.playHit(e.hp <= 0);
            if (e.hp <= 0) {
              const killerName = !proj.fromAlly
                ? SOCIAL.getDisplayTag()
                : (this.enemies.find((b) => b.id === proj.ownerId)?.nameBg ?? 'Съотборник');
              if (proj.fromAlly) {
                const shooter = this.enemies.find((b) => b.id === proj.ownerId);
                if (shooter) shooter.kills = (shooter.kills ?? 0) + 1;
              }
              this.koEnemy(e, !proj.fromAlly, callbacks, proj.teamId, killerName);
            }
            hitSomething = true;
            if (!proj.piercing) break;
          }
        }

        // 2. Hit Operation 5 Mega-Drone Guardian Boss
        if (!hitSomething && this.activeOperation?.megaDrone && this.activeOperation.megaDrone.hp > 0) {
          const boss = this.activeOperation.megaDrone;
          if (Math.hypot(proj.x - boss.x, proj.y - (boss.y - 20)) < proj.radius + 36) {
            boss.hp -= proj.damage;
            boss.hitFlash = 0.08;
            if (!proj.fromAlly) {
              this.player.superCharge = advanceSuperCharge(this.player.superCharge, 1);
              AUDIO.playHit(false);
            }
            this.spawnBurst(proj.x, proj.y, '#a3ff12', 7, 150);
            this.spawnFloatText(boss.x, boss.y - 54, `-${Math.round(proj.damage)}`, proj.fromAlly ? '#4ade80' : '#facc15', Boolean(proj.isSuper));
            hitSomething = true;
          }
        }

        // 3. Hit Bank Heist Boss
        if (!hitSomething && this.activeEvent?.boss && this.activeEvent.boss.hp > 0) {
          const boss = this.activeEvent.boss;
          if (Math.hypot(proj.x - boss.x, proj.y - (boss.y - 14)) < proj.radius + 30) {
            boss.hp -= proj.damage;
            boss.hitFlash = 0.08;
            boss.damageDealtByPlayer += proj.damage;
            this.player.superCharge = advanceSuperCharge(this.player.superCharge, 1);
            this.spawnBurst(proj.x, proj.y, '#facc15', 8, 150);
            this.spawnFloatText(boss.x, boss.y - 42, `-${Math.round(proj.damage)}`, '#facc15', Boolean(proj.isSuper));
            AUDIO.playHit(false);

            const step = Math.floor(boss.damageDealtByPlayer / 150);
            if (step > boss.payoutStep) {
              boss.payoutStep = step;
              callbacks.onGrantReward({ coins: 35, metal: 2 }, true);
              this.spawnFloatText(boss.x, boss.y - 60, '+35 Монети · +2 Метал', '#4ade80');
            }
            hitSomething = true;
          }
        }

        // 4. Hit Active Mission Targets
        if (!hitSomething && this.activeMission && !proj.fromAlly) {
          for (const t of this.activeMission.targets) {
            if (!t.alive) continue;
            if (t.kind === 'fire' || t.kind === 'beam' || t.kind === 'thief' || t.kind === 'barricade') {
              if (Math.hypot(proj.x - t.x, proj.y - t.y) < proj.radius + 26) {
                t.hp -= proj.damage;
                t.hitFlash = 0.08;
                this.player.superCharge = advanceSuperCharge(this.player.superCharge, 1);
                this.spawnBurst(t.x, t.y, t.kind === 'fire' ? '#38bdf8' : '#f97316', 8, 150);
                if (t.kind === 'fire') AUDIO.playFire();
                else AUDIO.playHit(t.hp <= 0);
                if (t.hp <= 0) {
                  t.alive = false;
                  this.spawnFloatText(
                    t.x,
                    t.y - 24,
                    t.kind === 'fire' ? 'ИЗГАСЕНО!' : t.kind === 'beam' ? 'РАЗБИТО!' : 'ХВАНАТ!',
                    '#4ade80'
                  );
                }
                hitSomething = true;
                if (!proj.piercing) break;
              }
            }
          }
        }

        // 5. Hit Street / Arena Crates (anti-dupe validated via NETWORK.requestAction)
        if (!hitSomething && !proj.fromAlly) {
          for (const crate of this.crates) {
            if (crate.hp <= 0) continue;
            if (Math.hypot(proj.x - crate.x, proj.y - crate.y) < proj.radius + 22) {
              crate.hp -= proj.damage;
              crate.hitFlash = 0.08;
              this.spawnBurst(crate.x, crate.y, '#d97706', 6, 120);
              AUDIO.playHit(crate.hp <= 0);
              if (crate.hp <= 0) {
                crate.respawnTimer = 28;
                this.spawnComicPopup(crate.x, crate.y - 18, 'CRACK!', '#fbbf24');
                if (crate.isArena) {
                  const claim = NETWORK.requestAction('pickup_crate', crate.netId);
                  if (claim.accepted) {
                    if (COMBAT_MODES[this.arena.combatMode].hasSparks) {
                      const count = this.arena.modifierId === 'double_sparks' ? 2 : 1;
                      this.spawnMultiverseSpark(crate.x, crate.y, count);
                      this.spawnFloatText(crate.x, crate.y - 26, count === 2 ? '⚡ ×2 ИСКРИ!' : '⚡ МУЛТИВЪРС ИСКРА!', '#a3ff12');
                    } else {
                      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 110);
                      this.spawnFloatText(crate.x, crate.y - 24, '+110 Живот!', '#4ade80');
                    }
                  }
                  AUDIO.playPickup();
                } else {
                  callbacks.onGrantReward({ coins: 12, wood: 1 }, true);
                  this.spawnFloatText(crate.x, crate.y - 24, '+12 Монети', '#facc15');
                }
              }
              hitSomething = true;
              break;
            }
          }
        }

        if (hitSomething && !proj.piercing) {
          proj.active = false;
        }
      } else {
        // Enemy projectile hits player (ground projectiles miss airborne trampoline jumpers z > 14!)
        if (
          !this.player.dead &&
          this.player.z <= 14 &&
          proj.teamId !== 0 &&
          Math.hypot(proj.x - this.player.x, proj.y - (this.player.y - 12)) < proj.radius + 18
        ) {
          proj.active = false;
          const attacker = this.enemies.find((b) => b.id === proj.ownerId);
          if (attacker && isArena) {
            attacker.damageDealt = (attacker.damageDealt ?? 0) + Math.round(proj.damage);
          }
          const srcName = attacker?.nameBg ?? (isArena ? 'Арена враг' : 'Бандит / Робот');
          this.damagePlayer(proj.damage, srcName, callbacks, proj.ownerId);
          continue;
        }

        if (isArena) {
          for (const e of this.enemies) {
            if (!e.alive || e.koTimer > 0 || e.id === proj.ownerId) continue;
            if ((e.z ?? 0) > 14) continue;
            if (e.teamId !== undefined && e.teamId === proj.teamId) continue;
            const hitRad = e.kind === 'arena_miniboss' ? 30 : 20;
            if (Math.hypot(proj.x - e.x, proj.y - (e.y - 12)) < proj.radius + hitRad) {
              proj.active = false;
              if ((e.spawnShieldTimer ?? 0) > 0) {
                this.spawnBurst(proj.x, proj.y, '#38bdf8', 5, 110);
                break;
              }
              e.hp -= proj.damage;
              e.hitFlash = 0.08;
              e.hitAnimTimer = 0.18;
              e.stealthBrokenTimer = 1.6;
              const attacker = this.enemies.find((b) => b.id === proj.ownerId);
              if (attacker) attacker.damageDealt = (attacker.damageDealt ?? 0) + Math.round(proj.damage);
              if (e.hp <= 0) {
                if (attacker) attacker.kills = (attacker.kills ?? 0) + 1;
                this.koEnemy(e, false, callbacks, proj.teamId, attacker?.nameBg ?? 'Арена враг');
              }
              break;
            }
          }
        }
      }
    }
  }

  private koEnemy(
    e: EnemyUnit,
    killedByPlayer: boolean,
    callbacks: CityCallbacks,
    killerTeamId = 0,
    killerName = 'Боец'
  ): void {
    e.koTimer = 0.34;
    e.vx = (e.x - this.player.x) * 2.1;
    e.vy = (e.y - this.player.y) * 2.1;
    this.spawnBurst(e.x, e.y, e.isAlly ? '#38bdf8' : '#ef4444', 16, 210);
    if (killedByPlayer || e.kind === 'arena_miniboss') {
      this.spawnComicPopup(e.x, e.y - 36, 'KO!', e.kind === 'arena_miniboss' ? '#facc15' : '#ef4444');
    }

    if (this.mode === 'arena') {
      this.pushKillFeed(
        killedByPlayer ? SOCIAL.getDisplayTag() : killerName,
        e.nameBg,
        killedByPlayer,
        false
      );
    }

    // Arena Mini-Boss drops 4 Multiverse Sparks!
    if (this.mode === 'arena' && e.kind === 'arena_miniboss') {
      this.spawnMultiverseSpark(e.x, e.y, 4);
      this.spawnFloatText(e.x, e.y - 44, 'БОС ПОБЕДЕН! +4 ИСКРИ!', '#facc15', true);
      AUDIO.playExpand();
    }

    // Team Arena 3v3 & Clan War 12v12 score increment
    if (this.mode === 'arena' && e.kind === 'arena_bot' && (this.arena.combatMode === 'team3v3' || this.arena.combatMode === 'clan12v12')) {
      if (e.teamId === 1) {
        this.arena.blueScore++;
      } else if (e.teamId === 0) {
        this.arena.redScore++;
      }
    } else if (this.mode === 'arena' && e.kind === 'arena_bot' && COMBAT_MODES[this.arena.combatMode].hasSparks) {
      // Eliminated BR combatant drops 1 Multiverse Spark
      this.spawnMultiverseSpark(e.x, e.y, 1);
    }

    if (killedByPlayer) {
      this.hitstopTimer = 0.04;
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.35);
      if (this.mode === 'arena') {
        this.arena.kills++;
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 75);
        this.spawnFloatText(e.x, e.y - 34, 'ЕЛИМИНИРАН! +75 HP', '#4ade80', true);
      } else if (e.kind === 'bandit' || e.kind === 'op_enemy') {
        callbacks.onGrantReward({ coins: 24, metal: 1 }, true);
        this.spawnFloatText(e.x, e.y - 34, '+24 Монети', '#facc15');
      }
    } else if (this.mode === 'arena' && killerTeamId === 0 && e.teamId !== 0) {
      this.spawnFloatText(e.x, e.y - 30, 'СЪОТБОРНИК ЕЛИМИНИРА!', '#38bdf8');
    }
  }

  private damagePlayer(amount: number, source: string, callbacks: CityCallbacks, killerId: string | null = null): void {
    const p = this.player;
    if (p.dead) return;
    if (p.spawnShieldTimer > 0) {
      this.spawnBurst(p.x, p.y - 12, '#38bdf8', 5, 110);
      return;
    }
    p.hp -= amount;
    p.hitFlash = 0.08;
    p.hitAnimTimer = 0.18;
    p.combatCooldown = 4.0;
    p.stealthBrokenTimer = 1.6;
    p.hoverboard = false;
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.35);
    this.spawnBurst(p.x, p.y - 12, '#ef4444', 8, 150);
    this.spawnFloatText(p.x, p.y - 38, `-${Math.round(amount)}`, '#ef4444');
    AUDIO.playHit(true);

    if (p.hp <= 0) {
      if (this.mode === 'city') {
        this.killPlayerInCity(source, callbacks);
      } else {
        this.handlePlayerArenaKO(callbacks, source, killerId);
      }
    }
  }

  private killPlayerInCity(reason: string, callbacks: CityCallbacks): void {
    this.player.hp = 0;
    this.player.dead = true;
    this.player.respawnTimer = CONFIG.CITY_RESPAWN_SECONDS;
    this.player.hoverboard = false;
    this.activeMission = null;
    this.shakeTrauma = 0.85;
    this.spawnBurst(this.player.x, this.player.y, '#ef4444', 24, 220);
    callbacks.onPlayerCityDeath();
    callbacks.onToast(`Повален от ${reason}! Съживяване пред къщата след 5с (-30% раница).`, 'warn');
  }

  private updateParticlesAndTexts(dt: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z = Math.max(0, p.z + p.vz * dt);
      p.vz -= 210 * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
    }

    for (const ft of this.floatingTexts) {
      if (!ft.active) continue;
      ft.life -= dt;
      if (ft.life <= 0) {
        ft.active = false;
        continue;
      }
      ft.y -= 34 * dt;
    }
  }
}
