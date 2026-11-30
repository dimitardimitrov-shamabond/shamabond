// ============================================================================
// MODULE: MAIN — Account Persistence, Game Loop Orchestrator & HUD Snapshot Bus
// ============================================================================

import { ASSETS, PreloadProgress } from './assets';
import { AUDIO } from './audio';
import { CityCallbacks, CitySimulation, GameMode, MissionType } from './city';
import { AuthProvider, CLOUD_SAVE, sanitizeHeroId, sanitizeHeroTrophies } from './cloudSave';
import {
  COMBAT_MAPS,
  CombatMapChoice,
  CombatMapId,
  CombatModeId,
  CombatModifierId,
  KillFeedEntry,
  MatchStatRow,
} from './combat';
import { BuildingDef, CONFIG, HeroDef, OperationDef, ResourceBag } from './config';
import { HOUSE, HouseState, StyleSlotId } from './house';
import { INPUT } from './input';
import { MatchQueueState, NETWORK } from './network';
import { GameRenderer, GraphicsQuality } from './renderer';
import {
  addResources,
  applyCityDeathPenalty,
  BattleRoyaleReward,
  canAfford,
  ExpansionTier,
  getDayNightPhase,
  getTotalTrophies,
  getUnlockedPlotCount,
  HousePlotDef,
  isHeroUnlocked,
  spendResources,
} from './rules';
import { HousePrivacy, QUICK_EMOTES, SOCIAL, SocialProfileData } from './social';
import { TUTORIAL, TutorialState } from './tutorial';

export type ShellScreen = 'title' | 'playing' | 'paused' | 'gameover';

export interface SaveProfile {
  selectedHeroId: string;
  freeStarterHeroId: string | null;
  heroTrophies: Record<string, number>;
  bag: ResourceBag;
  house: HouseState;
  tutorialDone: boolean;
  population: 8 | 15 | 25;
  settings: {
    volume: number;
    graphics: GraphicsQuality;
  };
}

export interface ToastItem {
  id: number;
  text: string;
  tone: 'info' | 'warn' | 'success' | 'event';
}

export interface HudSnapshot {
  screen: ShellScreen;
  mode: GameMode;
  profile: SaveProfile;
  totalTrophies: number;
  activeHero: HeroDef;
  hp: number;
  maxHp: number;
  hunger: number;
  superCharge: number;
  hoverboard: boolean;
  dead: boolean;
  respawnTimer: number;
  isNight: boolean;
  dayNightLabelBg: string;
  dayNightRemaining: number;
  nearbyBuilding: BuildingDef | null;
  nearbyPlot: HousePlotDef | null;
  nearbyInteractHintBg: string | null;
  population: 8 | 15 | 25;
  expansionTier: ExpansionTier;
  unlockedPlotsCount: number;
  aiCitizensCount: number;
  playerX: number;
  playerY: number;
  aiPositions: Array<{ x: number; y: number; isCoopAlly: boolean }>;
  housePlots: HousePlotDef[];
  activeMission: {
    type: MissionType;
    titleBg: string;
    objectiveBg: string;
    timer: number;
    remainingTargets: number;
  } | null;
  activeOperation: {
    id: OperationDef['id'];
    titleBg: string;
    phaseIndex: number;
    phaseTextBg: string;
    timer: number;
    coopAiAllies: boolean;
    targetX: number;
    targetY: number;
  } | null;
  activeEvent: {
    type: string;
    titleBg: string;
    descBg: string;
    timer: number;
  } | null;
  arena: {
    combatMode: CombatModeId;
    mapId: CombatMapId;
    mapNameBg: string;
    totalCombatants: number;
    aliveCount: number;
    teamsAlive: number;
    totalTeams: number;
    blueScore: number;
    redScore: number;
    killTarget: number;
    playerSparks: number;
    allyAlive: boolean;
    modifierId: CombatModifierId | null;
    rouletteTimer: number;
    kills: number;
    playerDamageDealt: number;
    elapsed: number;
    stormPhase: 1 | 2 | 3 | 4 | 5;
    stormPctPerSec: number;
    playerInStorm: boolean;
    startCountdown: number;
    startBannerTimer: number;
    killFeed: KillFeedEntry[];
    spectating: boolean;
    spectateTargetName: string;
    scoreboard: MatchStatRow[];
    playerIsMvp: boolean;
    result: BattleRoyaleReward | null;
  };
  preload: PreloadProgress;
  social: SocialProfileData;
  unreadInboxCount: number;
  canClaimDaily: boolean;
  authProvider: AuthProvider;
  authLabelBg: string;
  ping: { ms: number; bars: 1 | 2 | 3 | 4; color: string };
  network: {
    disconnected: boolean;
    reconnectTimer: number;
    botTakeoverActive: boolean;
  };
  matchQueue: MatchQueueState | null;
  tutorial: TutorialState;
  cctvActive: boolean;
  activeModal:
    | null
    | { kind: 'building'; building: BuildingDef }
    | { kind: 'guest_house'; plot: HousePlotDef }
    | { kind: 'combat_lobby' }
    | { kind: 'match_queue' }
    | { kind: 'full_map' }
    | { kind: 'metro' }
    | { kind: 'operations' }
    | { kind: 'heroes' }
    | { kind: 'settings' }
    | { kind: 'circuit' }
    | { kind: 'house_interior' }
    | { kind: 'profile' }
    | { kind: 'friends' }
    | { kind: 'clan' }
    | { kind: 'inbox' }
    | { kind: 'leaderboard' }
    | { kind: 'backpack' };
  toasts: ToastItem[];
}

export type SnapshotListener = (snap: HudSnapshot) => void;

export class ShamabondGame {
  public profile: SaveProfile;
  public sim: CitySimulation;
  public renderer = new GameRenderer();
  public screen: ShellScreen = 'title';
  public tutorial: TutorialState;
  public activeModal: HudSnapshot['activeModal'] = null;
  public lastCombatMode: CombatModeId = 'solo';
  public lastMapChoice: CombatMapChoice = 'random';
  public matchQueue: MatchQueueState | null = null;
  public preload: PreloadProgress = {
    loaded: 0,
    total: 100,
    percent: 0,
    done: false,
    stageLabelBg: 'Зареждане на SHAMABOND...',
  };

  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private rafId = 0;
  private lastTs = 0;
  private uiSyncAccum = 0;
  private listeners = new Set<SnapshotListener>();
  private toasts: ToastItem[] = [];
  private toastSeq = 1;
  private resizeObserver: ResizeObserver | null = null;
  private viewportW = 1280;
  private viewportH = 720;

  constructor() {
    this.profile = this.loadProfile();
    const cloud = CLOUD_SAVE.load();
    SOCIAL.loadFromSaved(cloud?.social ?? null);
    AUDIO.setVolume(this.profile.settings.volume);
    AUDIO.bindAutoUnlock();
    NETWORK.bindConnectivityListeners();
    const hero = this.getActiveHero();
    this.sim = new CitySimulation(hero, this.profile.population);
    this.sim.syncSocialPlots();
    this.tutorial = TUTORIAL.createInitialState(this.profile.tutorialDone);

    // Start PNG / Asset Preloader smoothly
    void ASSETS.preloadAll((p) => {
      this.preload = p;
      this.emit();
    });
  }

  private createDefaultProfile(): SaveProfile {
    return {
      selectedHeroId: 'bubble_cube',
      freeStarterHeroId: null,
      heroTrophies: {
        bubble_cube: 0,
        kaio_sai: 0,
        web_street: 0,
        dark_knight_x: 0,
        grog_ogre: 0,
      },
      bag: { ...CONFIG.INITIAL_BAG },
      house: HOUSE.createInitialState(),
      tutorialDone: false,
      population: 8,
      settings: {
        volume: 70,
        graphics: 'high',
      },
    };
  }

  private loadProfile(): SaveProfile {
    const fallback = this.createDefaultProfile();
    if (typeof window === 'undefined') return fallback;
    try {
      const raw = window.localStorage.getItem(CONFIG.STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw) as Partial<SaveProfile>;
      const pop = parsed.population === 15 || parsed.population === 25 ? parsed.population : 8;
      const cleanSelectedHeroId = sanitizeHeroId(parsed.selectedHeroId ?? fallback.selectedHeroId);
      const cleanFreeStarterHeroId =
        parsed.freeStarterHeroId && CONFIG.HEROES.some((h) => h.id === parsed.freeStarterHeroId)
          ? parsed.freeStarterHeroId
          : null;
      return {
        selectedHeroId: cleanSelectedHeroId,
        freeStarterHeroId: cleanFreeStarterHeroId,
        heroTrophies: {
          ...fallback.heroTrophies,
          ...sanitizeHeroTrophies(parsed.heroTrophies),
        },
        bag: { ...fallback.bag, ...(parsed.bag ?? {}) },
        house: {
          ...HOUSE.createInitialState(),
          ...(parsed.house ?? {}),
          styles: { ...HOUSE.createInitialState().styles, ...(parsed.house?.styles ?? {}) },
          safe: { ...CONFIG.EMPTY_BAG, ...(parsed.house?.safe ?? {}) },
        },
        tutorialDone: Boolean(parsed.tutorialDone),
        population: pop,
        settings: {
          volume: typeof parsed.settings?.volume === 'number' ? parsed.settings.volume : 70,
          graphics: parsed.settings?.graphics === 'low' ? 'low' : 'high',
        },
      };
    } catch {
      return fallback;
    }
  }

  private buildCloudPayload() {
    const cleanTrophies = sanitizeHeroTrophies(this.profile.heroTrophies);
    return {
      selectedHeroId: sanitizeHeroId(this.profile.selectedHeroId),
      heroTrophies: cleanTrophies,
      coins: this.profile.bag.coins,
      trophies: getTotalTrophies(cleanTrophies),
      houseStage: this.profile.house.stage,
      wood: this.profile.bag.wood,
      metal: this.profile.bag.metal,
      glass: this.profile.bag.chips,
      food: this.profile.bag.food,
      safeWood: this.profile.house.safe.wood,
      safeMetal: this.profile.house.safe.metal,
      safeGlass: this.profile.house.safe.chips,
      safeFood: this.profile.house.safe.food,
      safeCoins: this.profile.house.safe.coins,
      social: SOCIAL.data,
    };
  }

  private saveProfile(): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(this.profile));
      CLOUD_SAVE.save(this.buildCloudPayload());
    } catch {
      // Ignore storage quota issues
    }
  }

  public getActiveHero(): HeroDef {
    return (
      CONFIG.HEROES.find((h) => h.id === this.profile.selectedHeroId && h.playable) ??
      CONFIG.HEROES[0]
    );
  }

  public subscribe(listener: SnapshotListener): () => void {
    this.listeners.add(listener);
    listener(this.buildSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snap = this.buildSnapshot();
    for (const fn of this.listeners) fn(snap);
  }

  public pushToast(text: string, tone: ToastItem['tone'] = 'info'): void {
    const id = this.toastSeq++;
    this.toasts = [...this.toasts.slice(-2), { id, text, tone }];
    this.emit();
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        this.toasts = this.toasts.filter((t) => t.id !== id);
        this.emit();
      }, 4200);
    }
  }

  public mount(canvas: HTMLCanvasElement): () => void {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    INPUT.bind();

    const updateSize = () => {
      if (!this.canvas) return;
      const rect = this.canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, this.profile.settings.graphics === 'low' ? 1 : 1.5);
      this.viewportW = Math.max(320, rect.width || window.innerWidth);
      this.viewportH = Math.max(240, rect.height || window.innerHeight);
      this.canvas.width = Math.round(this.viewportW * dpr);
      this.canvas.height = Math.round(this.viewportH * dpr);
      if (this.ctx) {
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    };

    updateSize();
    this.resizeObserver = new ResizeObserver(updateSize);
    this.resizeObserver.observe(canvas);

    this.lastTs = performance.now();
    const tick = (ts: number) => {
      const rawDt = (ts - this.lastTs) / 1000;
      this.lastTs = ts;
      this.step(rawDt);
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(this.rafId);
      this.resizeObserver?.disconnect();
      INPUT.unbind();
    };
  }

  private setDocumentState(state: ShellScreen): void {
    this.screen = state;
    if (typeof document !== 'undefined') {
      document.body.dataset.state = state;
    }
  }

  // --------------------------------------------------------------------------
  // HIGH-LEVEL GAME ACTIONS
  // --------------------------------------------------------------------------
  public enterCity(silent = false): void {
    if (!silent) AUDIO.playClick();
    INPUT.clearAll();
    if (!this.profile.freeStarterHeroId) {
      this.profile.freeStarterHeroId = this.profile.selectedHeroId;
      this.saveProfile();
    }
    this.activeModal = null;
    this.sim.setHero(this.getActiveHero());
    if (this.sim.mode !== 'city') {
      this.sim.returnToCity();
    }
    this.setDocumentState('playing');
    this.emit();
  }

  public openCombatLobby(): void {
    AUDIO.playClick();
    INPUT.clearAll();
    this.matchQueue = null;
    this.activeModal = { kind: 'combat_lobby' };
    this.emit();
  }

  public startMatchmaking(mode: CombatModeId, mapChoice: CombatMapChoice): void {
    AUDIO.playClick();
    INPUT.clearAll();
    this.lastCombatMode = mode;
    this.lastMapChoice = mapChoice;
    const partySize = 1 + SOCIAL.getPartyFriends().length;
    this.matchQueue = NETWORK.createMatchQueue(mode, mapChoice, partySize);
    this.activeModal = { kind: 'match_queue' };
    this.emit();
  }

  public quickStartWithBots(): void {
    if (!this.matchQueue) return;
    const { mode, mapChoice } = this.matchQueue;
    this.matchQueue = null;
    this.startCombatMatch(mode, mapChoice);
  }

  public cancelMatchmaking(): void {
    AUDIO.playClick();
    this.matchQueue = null;
    this.activeModal = { kind: 'combat_lobby' };
    this.emit();
  }

  public startCombatMatch(mode: CombatModeId, mapChoice: CombatMapChoice): void {
    AUDIO.playClick();
    INPUT.clearAll();
    if (!this.profile.freeStarterHeroId) {
      this.profile.freeStarterHeroId = this.profile.selectedHeroId;
      this.saveProfile();
    }
    this.lastCombatMode = mode;
    this.lastMapChoice = mapChoice;
    this.matchQueue = null;
    this.activeModal = null;
    const hero = this.getActiveHero();
    this.sim.setHero(hero);
    const currentTrophies = this.profile.heroTrophies[hero.id] ?? 0;
    this.sim.enterCombatMatch(mode, mapChoice, currentTrophies);
    this.setDocumentState('playing');
    this.emit();
  }

  public replayCombatMatch(): void {
    this.startMatchmaking(this.lastCombatMode, this.lastMapChoice);
  }

  public enterBattleRoyale(): void {
    this.openCombatLobby();
  }

  public leaveSpectatorToLobby(): void {
    AUDIO.playClick();
    this.sim.finishSpectatingNow(this.cityCallbacks);
    this.emit();
  }

  public triggerEmote(emoteId: string): void {
    this.sim.triggerPlayerEmote(emoteId);
    AUDIO.playClick();
  }

  // --------------------------------------------------------------------------
  // SOCIAL, PROFILE, FRIENDS, PARTY, CLAN, INBOX, DAILY & APP STORE SAFETY
  // --------------------------------------------------------------------------
  public updateNickname(rawName: string): { ok: boolean; reasonBg: string } {
    const res = SOCIAL.setNickname(rawName);
    if (res.ok) {
      AUDIO.playPickup();
      this.saveProfile();
      this.pushToast(res.reasonBg, 'success');
    } else {
      AUDIO.playError();
      this.pushToast(res.reasonBg, 'warn');
    }
    this.emit();
    return res;
  }

  public setHousePrivacy(privacy: HousePrivacy): void {
    AUDIO.playClick();
    SOCIAL.setHousePrivacy(privacy);
    this.saveProfile();
    const label =
      privacy === 'all' ? 'Отворена за всички' : privacy === 'friends' ? 'Само за приятели' : 'Заключена';
    this.pushToast(`Достъп до Къщата: ${label}`, 'info');
    this.emit();
  }

  public addFriend(query: string): { ok: boolean; messageBg: string } {
    const res = SOCIAL.addFriendByQuery(query);
    if (res.ok) {
      AUDIO.playPickup();
      this.saveProfile();
      this.pushToast(res.messageBg, 'success');
    } else {
      AUDIO.playError();
      this.pushToast(res.messageBg, 'warn');
    }
    this.emit();
    return res;
  }

  public createParty(): void {
    AUDIO.playClick();
    const code = SOCIAL.createParty();
    this.sim.syncSocialPlots();
    this.saveProfile();
    this.pushToast(`Създадена група с код: ${code}`, 'success');
    this.emit();
  }

  public joinPartyByCode(code: string): void {
    const res = SOCIAL.joinPartyByCode(code);
    if (res.ok) {
      AUDIO.playPickup();
      this.sim.syncSocialPlots();
      this.saveProfile();
      this.pushToast(res.messageBg, 'success');
    } else {
      AUDIO.playError();
      this.pushToast(res.messageBg, 'warn');
    }
    this.emit();
  }

  public inviteFriendToParty(friendId: string): void {
    const res = SOCIAL.inviteFriendToParty(friendId);
    if (res.ok) {
      AUDIO.playPickup();
      this.sim.syncSocialPlots();
      this.saveProfile();
      this.pushToast(res.messageBg, 'success');
    } else {
      AUDIO.playError();
      this.pushToast(res.messageBg, 'warn');
    }
    this.emit();
  }

  public removeFriendFromParty(friendId: string): void {
    AUDIO.playClick();
    SOCIAL.removeFriendFromParty(friendId);
    this.sim.syncSocialPlots();
    this.saveProfile();
    this.emit();
  }

  public togglePartyReady(): void {
    AUDIO.playClick();
    SOCIAL.togglePlayerReady();
    this.saveProfile();
    this.emit();
  }

  public leaveParty(): void {
    AUDIO.playClick();
    SOCIAL.leaveParty();
    this.sim.syncSocialPlots();
    this.saveProfile();
    this.pushToast('Напусна групата.', 'info');
    this.emit();
  }

  public createClan(name: string, tag: string, iconId: number): { ok: boolean; messageBg: string } {
    const res = SOCIAL.createClan(name, tag, iconId, getTotalTrophies(this.profile.heroTrophies));
    if (res.ok) {
      AUDIO.playPickup();
      this.saveProfile();
      this.pushToast(res.messageBg, 'success');
    } else {
      AUDIO.playError();
      this.pushToast(res.messageBg, 'warn');
    }
    this.emit();
    return res;
  }

  public joinPresetClan(clanId: string): void {
    const res = SOCIAL.joinPresetClan(clanId, getTotalTrophies(this.profile.heroTrophies));
    if (res.ok) {
      AUDIO.playPickup();
      this.saveProfile();
      this.pushToast(res.messageBg, 'success');
    } else {
      AUDIO.playError();
      this.pushToast(res.messageBg, 'warn');
    }
    this.emit();
  }

  public leaveClan(): void {
    AUDIO.playClick();
    SOCIAL.leaveClan();
    this.saveProfile();
    this.pushToast('Напусна клана.', 'info');
    this.emit();
  }

  public handleInboxMessage(id: string, accept: boolean): void {
    const msg = SOCIAL.handleInboxMessage(id, accept, getTotalTrophies(this.profile.heroTrophies));
    if (accept) {
      AUDIO.playPickup();
      this.sim.syncSocialPlots();
    } else {
      AUDIO.playClick();
    }
    this.saveProfile();
    if (msg) this.pushToast(msg, accept ? 'success' : 'info');
    this.emit();
  }

  public claimDailyBonus(): void {
    const reward = SOCIAL.claimDailyReward(NETWORK.getServerTime());
    if (!reward) {
      this.pushToast('Днешният бонус вече е взет! Върни се утре.', 'info');
      return;
    }
    this.profile.bag = addResources(this.profile.bag, {
      coins: reward.coins,
      wood: reward.wood,
      metal: reward.metal,
      chips: reward.glass,
    });
    if (reward.trophies) {
      const heroId = this.profile.selectedHeroId;
      this.profile.heroTrophies[heroId] = (this.profile.heroTrophies[heroId] ?? 0) + reward.trophies;
    }
    AUDIO.playPickup();
    this.saveProfile();
    this.pushToast(
      `Взе ${reward.labelBg}: +${reward.coins} Монети, +${reward.wood} Дъски, +${reward.metal} Метал!`,
      'success'
    );
    this.emit();
  }

  public reportPlayer(playerId: string, playerName: string): void {
    AUDIO.playClick();
    const msg = SOCIAL.reportPlayer(playerId, playerName);
    this.saveProfile();
    this.pushToast(msg, 'info');
    this.emit();
  }

  public blockPlayer(playerId: string, playerName: string): void {
    AUDIO.playClick();
    const msg = SOCIAL.blockPlayer(playerId, playerName);
    this.sim.syncSocialPlots();
    this.saveProfile();
    this.pushToast(msg, 'warn');
    this.emit();
  }

  // --------------------------------------------------------------------------
  // CLOUD SAVE, NETWORK RECONNECT & ACCOUNT DELETION (App Store Safety)
  // --------------------------------------------------------------------------
  public setAuthProvider(provider: AuthProvider): void {
    AUDIO.playClick();
    const res = CLOUD_SAVE.setAuthProvider(provider);
    this.saveProfile();
    this.pushToast(`Акаунт: ${res.labelBg}`, 'success');
    this.emit();
  }

  public exportSaveCode(): string {
    const code = CLOUD_SAVE.exportCode(this.buildCloudPayload());
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(code).catch(() => {});
    }
    AUDIO.playPickup();
    this.pushToast('Кодът за запис е копиран в клипборда!', 'success');
    return code;
  }

  public resetProgress(): void {
    AUDIO.playClick();
    this.profile = this.createDefaultProfile();
    AUDIO.setVolume(this.profile.settings.volume);
    this.sim = new CitySimulation(this.getActiveHero(), this.profile.population);
    this.sim.syncSocialPlots();
    this.tutorial = TUTORIAL.createInitialState(false);
    this.saveProfile();
    this.pushToast('Прогресът е нулиран успешно.', 'warn');
    this.emit();
  }

  public deleteAccountAndData(): void {
    AUDIO.playClick();
    CLOUD_SAVE.clearAllData();
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(CONFIG.STORAGE_KEY);
      } catch {
        // ignore
      }
    }
    SOCIAL.loadFromSaved(null);
    CLOUD_SAVE.setAuthProvider('guest');
    this.profile = this.createDefaultProfile();
    AUDIO.setVolume(this.profile.settings.volume);
    this.sim = new CitySimulation(this.getActiveHero(), this.profile.population);
    this.sim.syncSocialPlots();
    this.tutorial = TUTORIAL.createInitialState(false);
    this.activeModal = null;
    this.setDocumentState('title');
    this.pushToast('Акаунтът и всички локални данни бяха изтрити.', 'warn');
    this.emit();
  }

  public toggleSimulateDisconnect(): void {
    AUDIO.playClick();
    NETWORK.setDisconnected(!NETWORK.disconnected, true);
    this.activeModal = null;
    this.emit();
  }

  public reconnectNow(): void {
    AUDIO.playPickup();
    NETWORK.tryReconnectNow();
    this.pushToast('Връзката е възстановена!', 'success');
    this.emit();
  }

  public returnToTitle(): void {
    AUDIO.playClick();
    INPUT.clearAll();
    this.activeModal = null;
    this.sim.cctvActive = false;
    if (this.sim.mode !== 'city') {
      this.sim.returnToCity();
    }
    this.setDocumentState('title');
    this.emit();
  }

  public togglePause(): void {
    if (this.screen === 'playing') {
      AUDIO.playClick();
      INPUT.clearAll();
      this.setDocumentState('paused');
      this.emit();
    } else if (this.screen === 'paused') {
      AUDIO.playClick();
      INPUT.clearAll();
      this.setDocumentState('playing');
      this.emit();
    }
  }

  public openModal(modal: HudSnapshot['activeModal']): void {
    AUDIO.playClick();
    INPUT.clearAll();
    this.activeModal = modal;
    this.emit();
  }

  public closeModal(): void {
    AUDIO.playClick();
    this.activeModal = null;
    this.emit();
  }

  public setVolume(vol: number): void {
    this.profile.settings.volume = Math.max(0, Math.min(100, Math.round(vol)));
    AUDIO.setVolume(this.profile.settings.volume);
    this.saveProfile();
    this.emit();
  }

  public setGraphics(quality: GraphicsQuality): void {
    AUDIO.playClick();
    this.profile.settings.graphics = quality;
    this.saveProfile();
    this.emit();
  }

  public toggleDayNight(): void {
    AUDIO.playClick();
    const isNowNight = this.sim.toggleDayNight();
    this.pushToast(
      isNowNight ? 'Превключено към Неонова Нощ (x1.5 награди)!' : 'Превключено към Градски Ден.',
      'info'
    );
    this.emit();
  }

  public setPopulation(pop: 8 | 15 | 25): void {
    AUDIO.playClick();
    const prevTier = this.sim.expansionTier;
    this.profile.population = pop;
    this.sim.setPopulation(pop, this.cityCallbacks);
    this.saveProfile();
    if (this.sim.expansionTier <= prevTier) {
      this.pushToast(
        `Популация на града: ${pop} играчи (Ниво ${this.sim.expansionTier} · ${getUnlockedPlotCount(this.sim.expansionTier)} парцела).`,
        'info'
      );
    }
    this.emit();
  }

  public openFullMap(): void {
    if (this.sim.mode !== 'city') return;
    if (this.activeModal?.kind === 'full_map') {
      this.closeModal();
    } else {
      this.openModal({ kind: 'full_map' });
    }
  }

  public visitHousePlot(plot: HousePlotDef): void {
    this.openModal({ kind: 'guest_house', plot });
  }

  public teleportToPlot(plotNumber: number, openImmediately = false): void {
    const plot = this.sim.teleportToPlot(plotNumber);
    if (!plot) {
      AUDIO.playError();
      this.pushToast('Този парцел е в заключен сектор!', 'warn');
      return;
    }
    this.activeModal = null;
    if (openImmediately) {
      if (plot.isPlayerPlot) {
        const houseBld = CONFIG.BUILDINGS.find((b) => b.id === 'house')!;
        this.openModal({ kind: 'building', building: houseBld });
      } else {
        this.openModal({ kind: 'guest_house', plot });
      }
    } else {
      this.pushToast(`Пристигна пред Парцел #${plot.plotNumber} (${plot.ownerNameBg}).`, 'info');
      this.emit();
    }
  }

  public metroTravel(destinationId: string): void {
    const ok = this.sim.teleportToBuilding(destinationId);
    if (!ok) {
      AUDIO.playError();
      this.pushToast('Станцията е в заключен сектор! Увеличи популацията.', 'warn');
      return;
    }
    const b = CONFIG.BUILDINGS.find((item) => item.id === destinationId);
    this.activeModal = null;
    this.pushToast(`Метро: Пристигна на ${b?.shortNameBg ?? destinationId}!`, 'success');
    this.emit();
  }

  public startOperation(opId: OperationDef['id']): void {
    const ok = this.sim.startOperation(opId, this.cityCallbacks);
    if (ok) {
      this.activeModal = null;
    }
    this.emit();
  }

  public selectHero(heroId: string): void {
    const total = getTotalTrophies(this.profile.heroTrophies);
    const canPickStarter = !this.profile.freeStarterHeroId;
    const hero = CONFIG.HEROES.find((h) => h.id === heroId);
    if (!hero || !hero.playable) return;

    const isStarterFive = CONFIG.HEROES.findIndex((h) => h.id === heroId) < 5;
    if (canPickStarter && isStarterFive) {
      this.profile.freeStarterHeroId = heroId;
      this.profile.selectedHeroId = heroId;
      this.sim.setHero(hero);
      AUDIO.playPickup();
      this.saveProfile();
      this.pushToast(`Избран безплатен стартов герой: ${hero.nameBg}!`, 'success');
      this.emit();
      return;
    }

    if (!isHeroUnlocked(heroId, this.profile.freeStarterHeroId, total, this.profile.house.stage)) {
      this.pushToast(`Нужни са ${hero.unlockTrophies} Купи или Къща Етап ${hero.unlockHouseStage}.`, 'warn');
      return;
    }

    this.profile.selectedHeroId = heroId;
    this.sim.setHero(hero);
    AUDIO.playClick();
    this.saveProfile();
    this.pushToast(`Активен герой: ${hero.nameBg}`, 'success');
    this.emit();
  }

  public eatStreetFood(): void {
    if (this.profile.bag.food <= 0) {
      this.pushToast('Нямаш Улична храна! Купи от Готвача на Пазара.', 'warn');
      return;
    }
    this.profile.bag = spendResources(this.profile.bag, { food: 1 });
    this.sim.player.hunger = Math.min(100, this.sim.player.hunger + 45);
    this.sim.player.hp = Math.min(this.sim.player.maxHp, this.sim.player.hp + 60);
    AUDIO.playPickup();
    this.saveProfile();
    this.pushToast('Хапна Улична храна: +45% Глад и +60 Живот!', 'success');
    this.emit();
  }

  // --------------------------------------------------------------------------
  // HOUSE ACTIONS (20-STAGE REPAIR, CUSTOMIZATION, APPLIANCES, SAFE, CCTV)
  // --------------------------------------------------------------------------
  public upgradeHouse(): void {
    const total = getTotalTrophies(this.profile.heroTrophies);
    const res = HOUSE.upgrade(this.profile.house, total, this.profile.bag);
    if (!res.upgraded) {
      const check = HOUSE.canUpgrade(this.profile.house.stage, total, this.profile.bag);
      this.pushToast(check.reasonBg ?? 'Не може да се надгради.', 'warn');
      return;
    }
    this.profile.house = res.house;
    this.profile.bag = res.bag;
    AUDIO.playHammer();
    this.saveProfile();
    this.pushToast(`Къщата достигна Етап ${res.house.stage}: ${res.stageDef?.titleBg}!`, 'success');
    this.emit();
  }

  public setHouseStyle(slot: StyleSlotId, optionId: string): void {
    AUDIO.playClick();
    this.profile.house = {
      ...this.profile.house,
      styles: { ...this.profile.house.styles, [slot]: optionId },
    };
    this.saveProfile();
    this.emit();
  }

  public useHouseBed(): void {
    if (this.profile.house.stage < 6) return;
    this.sim.player.hp = this.sim.player.maxHp;
    AUDIO.playPickup();
    this.pushToast('Отпочина в Леглото — 100% Живот възстановен!', 'success');
    this.emit();
  }

  public useHouseKitchen(): void {
    if (this.profile.house.stage < 7) return;
    if (this.profile.bag.coins < 15) {
      this.pushToast('Нужни са 15 Монети за домашни продукти.', 'warn');
      return;
    }
    this.profile.bag = spendResources(this.profile.bag, { coins: 15 });
    this.sim.player.hunger = 100;
    AUDIO.playPickup();
    this.saveProfile();
    this.pushToast('Сготви в Кухнята — Гладът е на 100%!', 'success');
    this.emit();
  }

  public safeTransfer(
    direction: 'deposit' | 'withdraw',
    key: 'coins' | 'wood' | 'bricks' | 'metal' | 'chips',
    amount: number
  ): void {
    const res =
      direction === 'deposit'
        ? HOUSE.depositToSafe(this.profile.house, this.profile.bag, key, amount)
        : HOUSE.withdrawFromSafe(this.profile.house, this.profile.bag, key, amount);
    this.profile.house = res.house;
    this.profile.bag = res.bag;
    AUDIO.playClick();
    this.saveProfile();
    this.emit();
  }

  public toggleCctv(active: boolean): void {
    if (active && this.profile.house.stage < 12) return;
    AUDIO.playClick();
    this.activeModal = null;
    this.sim.cctvActive = active;
    if (active) {
      this.sim.cctvX = CONFIG.FOUNTAIN_X;
      this.sim.cctvY = CONFIG.FOUNTAIN_Y;
    }
    this.emit();
  }

  public useHouseTeleport(buildingId: string): void {
    if (this.profile.house.stage < 18) return;
    this.activeModal = null;
    this.sim.teleportToBuilding(buildingId);
    this.pushToast('Телепортиран успешно!', 'success');
    this.emit();
  }

  public collectPassiveGenerator(): void {
    const c = Math.floor(this.profile.house.generatorCoins);
    const ch = Math.floor(this.profile.house.generatorChips);
    if (c <= 0 && ch <= 0) {
      this.pushToast('Генераторът все още зарежда ресурси.', 'info');
      return;
    }
    this.profile.bag = addResources(this.profile.bag, { coins: c, chips: ch });
    this.profile.house = {
      ...this.profile.house,
      generatorCoins: this.profile.house.generatorCoins - c,
      generatorChips: this.profile.house.generatorChips - ch,
    };
    AUDIO.playPickup();
    this.saveProfile();
    this.pushToast(`Събрани +${c} Монети и +${ch} Чипа от Генератора!`, 'success');
    this.emit();
  }

  // --------------------------------------------------------------------------
  // MARKET, NIGHT MERCHANT, EMERGENCY ORDERS & MISSIONS
  // --------------------------------------------------------------------------
  public executeTrade(
    cost: Partial<ResourceBag>,
    reward: Partial<ResourceBag>,
    effect?: 'heal' | 'hunger' | 'speed_boost'
  ): void {
    if (!canAfford(this.profile.bag, cost)) {
      this.pushToast('Недостатъчно монети или ресурси за тази сделка.', 'warn');
      return;
    }
    this.profile.bag = spendResources(this.profile.bag, cost);
    this.profile.bag = addResources(this.profile.bag, reward);

    if (effect === 'heal') {
      this.sim.player.hp = this.sim.player.maxHp;
    } else if (effect === 'hunger') {
      this.sim.player.hunger = Math.min(100, this.sim.player.hunger + 45);
    } else if (effect === 'speed_boost') {
      this.sim.player.speedBoostTimer = 25;
    }

    AUDIO.playPickup();
    this.saveProfile();
    this.pushToast('Сделката е завършена!', 'success');
    this.emit();
  }

  public startCityMission(type: MissionType): void {
    this.activeModal = null;
    this.sim.startMission(type, this.cityCallbacks);
    this.emit();
  }

  public finishCircuitMiniGame(success: boolean): void {
    this.activeModal = null;
    this.sim.completeNeonCircuit(success, this.cityCallbacks);
    this.emit();
  }

  public triggerCityEventManual(type: 'bank_heist' | 'neon_blackout'): void {
    this.sim.triggerCityEvent(type, this.cityCallbacks);
    this.emit();
  }

  // --------------------------------------------------------------------------
  // 4-STEP TUTORIAL CONTROLS
  // --------------------------------------------------------------------------
  public nextTourStop(): void {
    AUDIO.playClick();
    this.tutorial = TUTORIAL.advanceTour(this.tutorial);
    if (this.tutorial.step === 'done') {
      this.profile.tutorialDone = true;
      this.saveProfile();
      this.pushToast('Обиколката приключи! Целият SHAMABOND е твой.', 'success');
    }
    this.emit();
  }

  public skipTutorial(): void {
    AUDIO.playClick();
    this.tutorial = TUTORIAL.skip(this.tutorial);
    this.profile.tutorialDone = true;
    this.saveProfile();
    this.emit();
  }

  public startCameraTour(): void {
    AUDIO.playClick();
    this.activeModal = null;
    this.tutorial = { step: 4, tourIndex: 0, tourTimer: 0 };
    this.emit();
  }

  // --------------------------------------------------------------------------
  // SIMULATION CALLBACKS & LOOP
  // --------------------------------------------------------------------------
  private cityCallbacks: CityCallbacks = {
    onOpenBuilding: (building) => {
      if (building.id === 'house' && this.tutorial.step === 1) {
        this.tutorial = { step: 2, tourIndex: 0, tourTimer: 0 };
      }
      if (building.id === 'portal') {
        if (this.tutorial.step === 3) {
          this.pendingTourAfterArena = true;
        }
        this.openCombatLobby();
        return;
      }
      if (
        building.id === 'metro_center' ||
        building.id === 'metro_neon_hills' ||
        building.id === 'metro_airport'
      ) {
        this.openModal({ kind: 'metro' });
        return;
      }
      if (building.id === 'op_hq') {
        this.openModal({ kind: 'operations' });
        return;
      }
      this.openModal({ kind: 'building', building });
    },
    onVisitHousePlot: (plot) => {
      this.openModal({ kind: 'guest_house', plot });
    },
    onOpenCircuitMiniGame: () => {
      this.openModal({ kind: 'circuit' });
    },
    onGrantReward: (reward, applyNightMultiplier, toastText) => {
      const mult =
        applyNightMultiplier && getDayNightPhase(this.sim.cycleSeconds).isNight
          ? CONFIG.NIGHT_REWARD_MULTIPLIER
          : 1;
      this.profile.bag = addResources(this.profile.bag, reward, mult);
      AUDIO.playPickup();
      this.saveProfile();
      if (toastText) {
        this.pushToast(mult > 1 ? `${toastText} (Нощен бонус x1.5!)` : toastText, 'success');
      }
      this.emit();
    },
    onPlayerCityDeath: () => {
      const res = applyCityDeathPenalty(this.profile.bag, this.profile.house.safe);
      this.profile.bag = res.newBackpack;
      this.saveProfile();
      this.emit();
    },
    onMissionCompleted: () => {
      if (this.tutorial.step === 2) {
        this.tutorial = { step: 3, tourIndex: 0, tourTimer: 0 };
        this.pushToast('Водач 2/4 завършен! Сега влез в Портала за първия си Battle Royale.', 'success');
      }
      this.emit();
    },
    onOperationCompleted: () => {
      this.emit();
    },
    onArenaFinished: (reward) => {
      const heroId = this.profile.selectedHeroId;
      const cur = this.profile.heroTrophies[heroId] ?? 0;
      this.profile.heroTrophies[heroId] = Math.max(0, cur + reward.trophyDelta);
      this.profile.bag = addResources(this.profile.bag, {
        coins: reward.coins,
        wood: reward.wood,
        bricks: reward.bricks,
        metal: reward.metal,
        chips: reward.chips,
      });
      this.saveProfile();
      if (this.pendingTourAfterArena || this.tutorial.step === 3) {
        this.pendingTourAfterArena = false;
        this.tutorial = { step: 4, tourIndex: 0, tourTimer: 0 };
      }
      this.setDocumentState('gameover');
      this.emit();
    },
    onToast: (message, tone) => {
      this.pushToast(message, tone);
    },
  };

  private pendingTourAfterArena = false;

  private step(rawDt: number): void {
    const dt = Math.min(Math.max(rawDt, 0), 0.05);
    const input = INPUT.sample();

    // Online telemetry & Reconnect timer update
    NETWORK.update(dt);

    // Matchmaking 10s countdown queue (ticks while 'match_queue' modal is open)
    if (this.matchQueue && this.matchQueue.active) {
      const ready = NETWORK.stepMatchQueue(this.matchQueue, dt);
      if (ready) {
        const { mode, mapChoice } = this.matchQueue;
        this.matchQueue = null;
        this.startCombatMatch(mode, mapChoice);
        return;
      }
      this.uiSyncAccum += dt;
      if (this.uiSyncAccum >= 0.2) {
        this.uiSyncAccum = 0;
        this.emit();
      }
    }

    if (input.pauseJustPressed) {
      if (this.activeModal) {
        if (this.activeModal.kind === 'match_queue') {
          this.cancelMatchmaking();
        } else {
          this.closeModal();
        }
      } else if (this.screen === 'playing' || this.screen === 'paused') {
        if (this.sim.cctvActive) {
          this.toggleCctv(false);
        } else {
          this.togglePause();
        }
      }
    }

    if (input.mapJustPressed && this.screen === 'playing' && this.sim.mode === 'city') {
      if (this.activeModal?.kind === 'full_map') {
        this.closeModal();
      } else if (!this.activeModal) {
        this.openFullMap();
      }
    }

    if (input.backpackJustPressed && this.screen === 'playing' && this.sim.mode === 'city') {
      if (this.activeModal?.kind === 'backpack') {
        this.closeModal();
      } else if (!this.activeModal) {
        this.openModal({ kind: 'backpack' });
      }
    }

    if (input.emoteIndex >= 0 && this.screen === 'playing' && !this.activeModal) {
      const emote = QUICK_EMOTES[input.emoteIndex];
      if (emote) {
        this.triggerEmote(emote.id);
      }
    }

    // Passive House Stage 20 generator tick
    if (this.profile.house.stage >= 20 && this.screen === 'playing') {
      this.profile.house = HOUSE.tickPassiveGenerator(this.profile.house, dt);
    }

    // Handle Onboarding Step 4 automatic Camera Tour glide
    let tourTarget: { x: number; y: number } | null = null;
    if (this.screen === 'playing' && this.sim.mode === 'city' && this.tutorial.step === 4 && !this.activeModal) {
      const stops = TUTORIAL.getTourStops();
      const stop = stops[Math.min(this.tutorial.tourIndex, stops.length - 1)];
      tourTarget = { x: stop.x, y: stop.y };
      this.tutorial.tourTimer += dt;
      if (this.tutorial.tourTimer >= TUTORIAL.TOUR_STOP_DURATION) {
        this.tutorial = TUTORIAL.advanceTour(this.tutorial);
        if (this.tutorial.step === 'done') {
          this.profile.tutorialDone = true;
          this.saveProfile();
          this.pushToast('Камера-обиколката приключи! Приятна игра в SHAMABOND!', 'success');
        }
        this.emit();
      }
    }

    const simulationActive = this.screen === 'playing' && !this.activeModal;
    const titleCanvasActive = this.screen === 'title' && !this.activeModal;
    this.sim.playerHouseStage = this.profile.house.stage;
    if (titleCanvasActive || simulationActive) {
      this.sim.update(
        dt,
        simulationActive ? input : INPUT.sample(),
        this.cityCallbacks,
        this.screen === 'title',
        tourTarget
      );
    }

    // Compute navigation target for Neon Edge Arrow
    const navTarget = this.computeNavTarget();

    // Render 2.5D Canvas frame (pause heavy 60fps redraws while any modal/pause screen covers the canvas)
    const shouldRenderCanvas = titleCanvasActive || simulationActive;
    if (this.ctx && shouldRenderCanvas) {
      this.renderer.render(this.ctx, this.viewportW, this.viewportH, this.sim, {
        graphics: this.profile.settings.graphics,
        house: this.profile.house,
        aimActive: simulationActive && input.attackAimActive,
        aimAngle: input.attackAimAngle,
        navTarget,
        hideHudOverlays: this.screen === 'title',
      });
    }

    // Throttle React HUD reconciliation (~4Hz) while simulation or reconnect overlay is running
    if (simulationActive || NETWORK.disconnected) {
      this.uiSyncAccum += dt;
      if (this.uiSyncAccum >= 0.22) {
        this.uiSyncAccum = 0;
        this.emit();
      }
    }
  }

  private computeNavTarget(): { x: number; y: number; labelBg: string; color: string } | null {
    if (this.sim.mode !== 'city') return null;

    // 1. Dynamic City Event priority
    if (this.sim.activeEvent) {
      if (this.sim.activeEvent.type === 'bank_heist' && this.sim.activeEvent.boss) {
        return {
          x: this.sim.activeEvent.boss.x,
          y: this.sim.activeEvent.boss.y,
          labelBg: 'ОБИР НА БАНКАТА',
          color: '#facc15',
        };
      }
      if (this.sim.activeEvent.type === 'neon_blackout' && this.sim.activeEvent.generators) {
        const g = this.sim.activeEvent.generators.find((item) => !item.restarted);
        if (g) {
          return { x: g.x, y: g.y, labelBg: 'ГЕНЕРАТОР', color: '#4ade80' };
        }
      }
    }

    // 1b. Active Big Operation priority
    if (this.sim.activeOperation) {
      return {
        x: this.sim.activeOperation.targetX,
        y: this.sim.activeOperation.targetY,
        labelBg: `ОПЕРАЦИЯ ${this.sim.activeOperation.def.number}`,
        color: '#f97316',
      };
    }

    // 2. Active Mission priority
    if (this.sim.activeMission) {
      const t = this.sim.activeMission.targets.find((item) => item.alive);
      if (t) {
        const labels: Record<MissionType, string> = {
          fire: 'ПОЖАР',
          police: 'КРАДЕЦ',
          neon: 'БИЛБОРД',
          courier: 'ДОСТАВКА',
        };
        const colors: Record<MissionType, string> = {
          fire: '#f97316',
          police: '#38bdf8',
          neon: '#a3ff12',
          courier: '#fbbf24',
        };
        return {
          x: t.x,
          y: t.y,
          labelBg: labels[this.sim.activeMission.type],
          color: colors[this.sim.activeMission.type],
        };
      }
    }

    // 3. Onboarding Step 1–3 arrow
    const banner = TUTORIAL.getStepBanner(this.tutorial);
    if (banner && !banner.isCameraTour && banner.targetX !== undefined && banner.targetY !== undefined) {
      return {
        x: banner.targetX,
        y: banner.targetY,
        labelBg: banner.targetLabelBg ?? 'ЦЕЛ',
        color: '#a3ff12',
      };
    }

    return null;
  }

  public buildSnapshot(): HudSnapshot {
    const dayNight = getDayNightPhase(this.sim.cycleSeconds);
    const activeMission = this.sim.activeMission
      ? {
          type: this.sim.activeMission.type,
          titleBg: this.sim.activeMission.titleBg,
          objectiveBg: this.sim.activeMission.objectiveBg,
          timer: this.sim.activeMission.timer,
          remainingTargets: this.sim.activeMission.targets.filter((t) => t.alive && t.kind !== 'barricade').length,
        }
      : null;

    const activeOperation = this.sim.activeOperation
      ? {
          id: this.sim.activeOperation.def.id,
          titleBg: this.sim.activeOperation.def.titleBg,
          phaseIndex: this.sim.activeOperation.phaseIndex,
          phaseTextBg: this.sim.activeOperation.phaseTextBg,
          timer: this.sim.activeOperation.timer,
          coopAiAllies: Boolean(this.sim.activeOperation.def.coopAiAllies),
          targetX: this.sim.activeOperation.targetX,
          targetY: this.sim.activeOperation.targetY,
        }
      : null;

    const activeEvent = this.sim.activeEvent
      ? {
          type: this.sim.activeEvent.type,
          titleBg: this.sim.activeEvent.titleBg,
          descBg: this.sim.activeEvent.descBg,
          timer: this.sim.activeEvent.timer,
        }
      : null;

    return {
      screen: this.screen,
      mode: this.sim.mode,
      profile: this.profile,
      totalTrophies: getTotalTrophies(this.profile.heroTrophies),
      activeHero: this.getActiveHero(),
      hp: Math.round(this.sim.player.hp),
      maxHp: Math.round(this.sim.player.maxHp),
      hunger: Math.round(this.sim.player.hunger),
      superCharge: this.sim.player.superCharge,
      hoverboard: this.sim.player.hoverboard,
      dead: this.sim.player.dead,
      respawnTimer: Math.max(0, Math.ceil(this.sim.player.respawnTimer)),
      isNight: dayNight.isNight,
      dayNightLabelBg: dayNight.phaseLabelBg,
      dayNightRemaining: Math.round(dayNight.phaseRemaining),
      nearbyBuilding: this.sim.nearbyBuilding,
      nearbyPlot: this.sim.nearbyPlot,
      nearbyInteractHintBg: this.sim.nearbyInteractHintBg,
      population: this.sim.population,
      expansionTier: this.sim.expansionTier,
      unlockedPlotsCount: getUnlockedPlotCount(this.sim.expansionTier),
      aiCitizensCount: this.sim.aiCitizens.length,
      playerX: Math.round(this.sim.player.x),
      playerY: Math.round(this.sim.player.y),
      aiPositions: this.sim.aiCitizens.map((a) => ({
        x: Math.round(a.x),
        y: Math.round(a.y),
        isCoopAlly: a.isCoopAlly,
      })),
      housePlots: this.sim.housePlots,
      activeMission,
      activeOperation,
      activeEvent,
      arena: {
        combatMode: this.sim.arena.combatMode,
        mapId: this.sim.arena.mapId,
        mapNameBg: COMBAT_MAPS[this.sim.arena.mapId].nameBg,
        totalCombatants: this.sim.arena.totalCombatants,
        aliveCount: this.sim.arena.aliveCount,
        teamsAlive: this.sim.arena.teamsAlive,
        totalTeams: this.sim.arena.totalTeams,
        blueScore: this.sim.arena.blueScore,
        redScore: this.sim.arena.redScore,
        killTarget: this.sim.arena.killTarget,
        playerSparks: this.sim.arena.playerSparks,
        allyAlive: this.sim.arena.allyAlive,
        modifierId: this.sim.arena.modifierId,
        rouletteTimer: this.sim.arena.rouletteTimer,
        kills: this.sim.arena.kills,
        playerDamageDealt: Math.round(this.sim.arena.playerDamageDealt),
        elapsed: this.sim.arena.elapsed,
        stormPhase: this.sim.arena.stormPhase,
        stormPctPerSec: this.sim.arena.stormPctPerSec,
        playerInStorm: this.sim.arena.playerInStorm,
        startCountdown: this.sim.arena.startCountdown,
        startBannerTimer: this.sim.arena.startBannerTimer,
        killFeed: [...this.sim.arena.killFeed],
        spectating: this.sim.arena.spectating,
        spectateTargetName: this.sim.arena.spectateTargetName,
        scoreboard: [...this.sim.arena.scoreboard],
        playerIsMvp: this.sim.arena.playerIsMvp,
        result: this.sim.arena.result,
      },
      preload: { ...this.preload },
      social: {
        ...SOCIAL.data,
        friends: [...SOCIAL.data.friends],
        party: { ...SOCIAL.data.party, memberIds: [...SOCIAL.data.party.memberIds] },
        inbox: [...SOCIAL.data.inbox],
      },
      unreadInboxCount: SOCIAL.getUnreadInboxCount(),
      canClaimDaily: SOCIAL.canClaimDaily(NETWORK.getServerTime()),
      authProvider: CLOUD_SAVE.authProvider,
      authLabelBg: CLOUD_SAVE.accountLabel,
      ping: NETWORK.getPingInfo(),
      network: {
        disconnected: NETWORK.disconnected,
        reconnectTimer: Math.ceil(NETWORK.reconnectTimer),
        botTakeoverActive: NETWORK.botTakeoverActive,
      },
      matchQueue: this.matchQueue ? { ...this.matchQueue } : null,
      tutorial: { ...this.tutorial },
      cctvActive: this.sim.cctvActive,
      activeModal: this.activeModal,
      toasts: this.toasts,
    };
  }
}

export const MAIN = new ShamabondGame();
