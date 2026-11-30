import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from './config';
import {
  applyInertia,
  applyKnockbackImpulse,
  CITY_FORBIDDEN_TURBO_ZONES,
  CITY_ROAD_RECTS,
  clampDt,
  computeCameraLookAhead,
  computeFeelerSteering,
  decayKnockback,
  HOVERBOARD_TURBO_LANES,
  isOnHoverboardTurboLane,
  isTurboLaneOnPavedRoad,
  isTurboLaneValid,
} from './physics';
import {
  advanceSuperCharge,
  applyCityDeathPenalty,
  applyHeroShotRecoil,
  calculateBattleRoyaleReward,
  calculateStarvationDrain,
  calculateTeamMatchReward,
  canAccessPrivateHouseDevice,
  clampToUnlockedWorld,
  computeCanvasAimAngle,
  computeHeroShadowScale,
  createHeroGaitState,
  generateCityHousePlots,
  getBuildingCollisionRect,
  getDayNightPhase,
  getExpansionTier,
  getTotalTrophies,
  getUnlockedPlotCount,
  isHeroUnlocked,
  isRectInFrustum,
  stepHeroGait,
} from './rules';
import {
  buildCombatMapLayout,
  buildCombatRoster,
  COMBAT_MODES,
  computeMatchMvp,
  findProjectileObstacleHit,
  getArenaPlayableMinY,
  getSparkBonuses,
  getStormPhaseInfo,
  isEntityVisibleToEnemy,
  resolveCircleVsObstacles,
  resolveMapSelection,
  STEALTH_REVEAL_DISTANCE,
} from './combat';
import { HOUSE, HOUSE_STAGES } from './house';
import {
  drawPlayerHouse,
  getHouseCollisionRect,
  getPlayerHouseStageSpec,
  PLAYER_HOUSE_METRICS,
} from './playerHouse';
import {
  drawCombatArena,
  drawCombatArenaFrontBarrier,
  drawCombatArenaProp,
  getCombatArenaThemeSpec,
} from './combatArenas';
import { GameRenderer } from './renderer';
import { TUTORIAL } from './tutorial';
import { containsProfanity, sanitizeUserText, SOCIAL } from './social';
import { NETWORK } from './network';
import { CLOUD_SAVE, sanitizeHeroId, sanitizeHeroTrophies, SAVE_VERSION } from './cloudSave';
import {
  analyzeHeroPuppetLayout,
  ASSET_FILENAME_MAP,
  ASSETS,
  clearTrappedBetweenLegsWhite,
  computeCombatSheetGridRects,
  computeCrateSheetRects,
  computePackSheetGridRects,
  CRATES_SHEET_URL,
  DEFAULT_SPRITE_MANIFEST,
  HERO_COMBAT_SHEET_MANIFEST,
  HERO_PACK_SHEETS,
  HERO_WALK_SHEET_MANIFEST,
  makeSeamlessTileData,
  removeBakedGroundShadow,
  removeOuterWhiteBackground,
  selectCrateSpriteKey,
  selectHeroAnimFrame,
  stripTinyFloatingSpecs,
} from './assets';

test('Battle Royale trophy formula awards Top 1-5, 0 for 6-10, and penalizes 11-16 only above 300 trophies', () => {
  const first = calculateBattleRoyaleReward(1, 0);
  assert.equal(first.trophyDelta, 12);
  assert.ok(first.wood > 0 && first.bricks > 0 && first.metal > 0 && first.chips > 0);

  const fifth = calculateBattleRoyaleReward(5, 100);
  assert.equal(fifth.trophyDelta, 4);

  const eighth = calculateBattleRoyaleReward(8, 500);
  assert.equal(eighth.trophyDelta, 0);
  assert.ok(eighth.coins > 0);

  const lowRankNewHero = calculateBattleRoyaleReward(16, 300);
  assert.equal(lowRankNewHero.trophyDelta, 0);

  const lowRankVeteran = calculateBattleRoyaleReward(16, 301);
  assert.equal(lowRankVeteran.trophyDelta, -5);

  const rank11Veteran = calculateBattleRoyaleReward(11, 450);
  assert.equal(rank11Veteran.trophyDelta, -2);
});

test('7-minute Day / 7-minute Neon Night cycle gives 1.0x by day and 1.5x at night', () => {
  const day = getDayNightPhase(120);
  assert.equal(day.isNight, false);
  assert.equal(day.rewardMultiplier, 1.0);

  const night = getDayNightPhase(450);
  assert.equal(night.isNight, true);
  assert.equal(night.rewardMultiplier, 1.5);
  assert.ok(night.ambientDarkness > 0.4);
});

test('Hunger starvation drains exactly 20% of maxHp across a full 14-minute (840s) cycle', () => {
  assert.equal(calculateStarvationDrain(40, 500, 100), 0);
  const fullCycleDrain = calculateStarvationDrain(0, 500, CONFIG.FULL_DAY_CYCLE);
  assert.equal(Math.round(fullCycleDrain), 100);
});

test('City death loses 30% of unbanked backpack coins and materials while Personal Safe stays 100% protected', () => {
  const backpack = { coins: 200, wood: 20, bricks: 10, metal: 10, chips: 10, food: 2, barter: 1 };
  const safe = { coins: 500, wood: 50, bricks: 40, metal: 30, chips: 20, food: 0, barter: 0 };

  const res = applyCityDeathPenalty(backpack, safe);
  assert.equal(res.lost.coins, 60);
  assert.equal(res.newBackpack.coins, 140);
  assert.equal(res.lost.wood, 6);
  assert.equal(res.newBackpack.wood, 14);
  assert.deepEqual(res.safeUnchanged, safe);
});

test('Super charges in 5 accurate hits and caps at 5', () => {
  let charge = 0;
  for (let i = 0; i < 6; i++) {
    charge = advanceSuperCharge(charge, 1);
  }
  assert.equal(charge, 5);
});

test('House has 20 stages (5 to 1600 trophies), hero slots at 4/8/12/16/20, and Safe expands from 12 to 32 at stage 15', () => {
  assert.equal(HOUSE_STAGES.length, 21);
  assert.equal(HOUSE_STAGES[1].reqTrophies, 5);
  assert.equal(HOUSE_STAGES[20].reqTrophies, 1600);

  assert.equal(HOUSE.getUnlockedHeroSlots(3), 1);
  assert.equal(HOUSE.getUnlockedHeroSlots(4), 2);
  assert.equal(HOUSE.getUnlockedHeroSlots(8), 3);
  assert.equal(HOUSE.getUnlockedHeroSlots(12), 4);
  assert.equal(HOUSE.getUnlockedHeroSlots(16), 5);
  assert.equal(HOUSE.getUnlockedHeroSlots(20), 6);

  assert.equal(HOUSE.getSafeSlots(10), 0);
  assert.equal(HOUSE.getSafeSlots(11), 12);
  assert.equal(HOUSE.getSafeSlots(15), 32);

  const initialHouse = HOUSE.createInitialState();
  const bag = { coins: 100, wood: 10, bricks: 10, metal: 10, chips: 5, food: 2, barter: 1 };
  const failCheck = HOUSE.canUpgrade(0, 2, bag);
  assert.equal(failCheck.ok, false);

  const okUpgrade = HOUSE.upgrade(initialHouse, 10, bag);
  assert.equal(okUpgrade.upgraded, true);
  assert.equal(okUpgrade.house.stage, 1);
});

test('All 22 active streetwear heroes are playable (Pack 4 & 5 removed) and unlockable by Trophies OR House Stage', () => {
  const playable = CONFIG.HEROES.filter((h) => h.playable);
  assert.equal(CONFIG.HEROES.length, 22);
  assert.equal(playable.length, 22);

  // Pack 4 & Pack 5 (8 heroes #17-#24) must be completely absent
  const removedIds = [
    'mini_bot',
    'captain_flex',
    'alpha_626',
    'robo_neko',
    'scoot_dog',
    'tony_ark',
    'pink_star',
    'don_gato',
  ];
  for (const id of removedIds) {
    assert.equal(
      CONFIG.HEROES.some((h) => h.id === id),
      false,
      `Removed hero ${id} must not exist in CONFIG.HEROES`
    );
  }

  // Verify starter & Trophy-OR-House-Stage unlock logic
  assert.equal(isHeroUnlocked('grog_ogre', 'grog_ogre', 0, 0), true);
  assert.equal(isHeroUnlocked('grog_ogre', 'bubble_cube', 0, 0), false);
  // Unlocked by Trophies alone
  assert.equal(isHeroUnlocked('grog_ogre', 'bubble_cube', 130, 0), true);
  // Unlocked by House Stage alone
  assert.equal(isHeroUnlocked('grog_ogre', 'bubble_cube', 0, 6), true);
  // Hero #30 (Кайлана Вейв) unlocks at 1350 trophies OR House Stage 20
  assert.equal(isHeroUnlocked('kailana_wave', 'bubble_cube', 1350, 1), true);
  assert.equal(isHeroUnlocked('kailana_wave', 'bubble_cube', 0, 20), true);
  // getTotalTrophies ignores any stale removed hero IDs
  assert.equal(getTotalTrophies({ bubble_cube: 40, kaio_sai: 25, tony_ark: 999, mini_bot: 50 }), 65);
});

test('Onboarding Step 4 Camera Tour covers all 7 key city buildings and finishes cleanly', () => {
  const stops = TUTORIAL.getTourStops();
  assert.equal(stops.length, 7);
  let t = { step: 4 as const, tourIndex: 0, tourTimer: 0 };
  for (let i = 0; i < 6; i++) {
    t = TUTORIAL.advanceTour(t) as typeof t;
    assert.equal(t.step, 4);
  }
  const finished = TUTORIAL.advanceTour(t);
  assert.equal(finished.step, 'done');
});

test('Dynamic map expansion unlocks Tier 1 (8), Tier 2 (15), Tier 3 (25) with 12/22/34 plots and hologram bounds', () => {
  assert.equal(getExpansionTier(8), 1);
  assert.equal(getExpansionTier(10), 1);
  assert.equal(getExpansionTier(11), 2);
  assert.equal(getExpansionTier(15), 2);
  assert.equal(getExpansionTier(20), 2);
  assert.equal(getExpansionTier(21), 3);
  assert.equal(getExpansionTier(25), 3);

  assert.equal(getUnlockedPlotCount(1), 12);
  assert.equal(getUnlockedPlotCount(2), 22);
  assert.equal(getUnlockedPlotCount(3), 34);

  // Hologram boundary clamping at Tier 1 keeps player inside 5000x5000 base [1020..5980]
  const clampedT1 = clampToUnlockedWorld(6500, 400, 1);
  assert.equal(clampedT1.x, 5980);
  assert.equal(clampedT1.y, 1020);

  // Tier 2 opens North/East up to 6920 and down to 80
  const clampedT2 = clampToUnlockedWorld(6500, 400, 2);
  assert.equal(clampedT2.x, 6500);
  assert.equal(clampedT2.y, 400);
  // South/West still locked in Tier 2
  const clampedT2SW = clampToUnlockedWorld(400, 6500, 2);
  assert.equal(clampedT2SW.x, 1020);
  assert.equal(clampedT2SW.y, 5980);

  // Tier 3 opens full 7000x7000
  const clampedT3 = clampToUnlockedWorld(400, 6500, 3);
  assert.equal(clampedT3.x, 400);
  assert.equal(clampedT3.y, 6500);
});

test('34 deterministic House Plots have Plot #1 for player, stages 1-18 for AI plots, and private Safe/CCTV denial for guests', () => {
  const plots = generateCityHousePlots();
  assert.equal(plots.length, 34);
  assert.equal(plots[0].plotNumber, 1);
  assert.equal(plots[0].isPlayerPlot, true);

  const aiPlots = plots.slice(1);
  for (const p of aiPlots) {
    assert.equal(p.isPlayerPlot, false);
    assert.ok(p.stage >= 1 && p.stage <= 18);
    assert.ok(p.ownerTrophies > 0);
  }

  assert.equal(canAccessPrivateHouseDevice(true).allowed, true);
  const guestRes = canAccessPrivateHouseDevice(false);
  assert.equal(guestRes.allowed, false);
  assert.equal(guestRes.errorBg, 'ДОСТЪПЪТ ОТКАЗАН — ЛИЧНА СОБСТВЕНОСТ!');
});

test('Frustum culling accurately filters off-screen world entities for 60fps', () => {
  assert.equal(isRectInFrustum(3500, 3500, 200, 150, 3000, 4000, 3100, 3900, 200), true);
  assert.equal(isRectInFrustum(6400, 400, 300, 155, 3000, 4000, 3100, 3900, 200), false);
});

test('COMBAT v2 spawns exact combatant counts (16 Solo, 16 Duo, 6 3v3, 24 12v12) decoupled from city population', () => {
  const policeLayout = buildCombatMapLayout('police');
  const clanLayout = buildCombatMapLayout('clan_war');
  const hero = CONFIG.HEROES[0];

  // Solo: 1 player + 15 enemy bots = 16, none overlapping playerSpawn
  const soloRoster = buildCombatRoster('solo', policeLayout, hero);
  const soloBots = soloRoster.bots;
  assert.equal(soloBots.length, 15);
  assert.equal(soloBots.filter((b) => b.isAlly).length, 0);
  assert.equal(COMBAT_MODES.solo.totalCombatants, 16);
  for (const b of soloBots) {
    assert.ok(
      Math.hypot(b.x - soloRoster.playerSpawn.x, b.y - soloRoster.playerSpawn.y) >= 200,
      `Enemy ${b.nameBg} spawned too close to player`
    );
  }

  // Duo: 1 player + 1 blue ally + 14 enemies in 7 pairs = 16 in 8 teams
  const duoRoster = buildCombatRoster('duo', policeLayout, hero);
  const duoBots = duoRoster.bots;
  assert.equal(duoBots.length, 15);
  assert.equal(duoBots.filter((b) => b.isAlly).length, 1);
  assert.equal(duoBots.filter((b) => !b.isAlly).length, 14);
  const duoEnemyTeams = new Set(duoBots.filter((b) => !b.isAlly).map((b) => b.teamId));
  assert.equal(duoEnemyTeams.size, 7);
  for (const b of duoBots.filter((x) => !x.isAlly)) {
    assert.ok(Math.hypot(b.x - duoRoster.playerSpawn.x, b.y - duoRoster.playerSpawn.y) >= 200);
  }

  // 3v3: 1 player + 2 blue allies + 3 red enemies = 6
  const t3Bots = buildCombatRoster('team3v3', policeLayout, hero).bots;
  assert.equal(t3Bots.length, 5);
  assert.equal(t3Bots.filter((b) => b.isAlly).length, 2);
  assert.equal(t3Bots.filter((b) => !b.isAlly).length, 3);

  // 12v12: 1 player + 11 blue allies + 12 red enemies = 24
  const clanBots = buildCombatRoster('clan12v12', clanLayout, hero).bots;
  assert.equal(clanBots.length, 23);
  assert.equal(clanBots.filter((b) => b.isAlly).length, 11);
  assert.equal(clanBots.filter((b) => !b.isAlly).length, 12);
});

test('COMBAT v2 themed maps include cell_bars bullet passthrough, school trampolines, pyramid altar, and 3200x1800 clan war', () => {
  // Police: cell bars block heroes but allow projectiles through!
  const police = buildCombatMapLayout('police');
  const cellBar = police.obstacles.find((o) => o.kind === 'cell_bars');
  assert.ok(cellBar);
  assert.equal(cellBar.allowsProjectiles, true);
  assert.equal(cellBar.destructible, false);
  assert.equal(findProjectileObstacleHit(cellBar.x + 10, cellBar.y + 8, 6, police.obstacles), null);
  const pushed = resolveCircleVsObstacles(
    cellBar.x + 10,
    cellBar.y + 8,
    16,
    police.obstacles,
    police.width,
    police.height
  );
  assert.notEqual(pushed.y, cellBar.y + 8);
  assert.ok(police.obstacles.some((o) => o.destructible));

  // Old School: 4 gym trampolines
  const school = buildCombatMapLayout('school');
  assert.equal(school.trampolines.length, 4);
  assert.ok(school.obstacles.some((o) => o.kind === 'school_locker' && o.destructible));

  // Pyramid: central ancient altar + 16 crates
  const pyramid = buildCombatMapLayout('pyramid');
  assert.ok(pyramid.obstacles.some((o) => o.kind === 'ancient_altar' && !o.destructible));
  assert.ok(pyramid.crateSpawns.length >= 16);

  // Clan War 12v12: 3200 x 1800 + forced map resolution
  assert.equal(resolveMapSelection('clan12v12', 'police'), 'clan_war');
  const clan = buildCombatMapLayout('clan_war');
  assert.equal(clan.width, 3200);
  assert.equal(clan.height, 1800);
  assert.ok(clan.obstacles.some((o) => o.kind === 'bunker' && !o.destructible));
  assert.ok(clan.obstacles.some((o) => o.kind === 'barricade' && o.destructible));
  assert.ok(clan.obstacles.some((o) => o.kind === 'chasm' && o.allowsProjectiles));
});

test('Multiverse Sparks grant +10% damage & +400 maxHp each, and 3v3/12v12 rewards respect >300 trophy rule', () => {
  const s3 = getSparkBonuses(3);
  assert.ok(Math.abs(s3.damageMultiplier - 1.3) < 0.0001);
  assert.equal(s3.bonusMaxHp, 1200);

  const win3v3 = calculateTeamMatchReward('team3v3', true, 150, 10, 6);
  assert.equal(win3v3.trophyDelta, 8);
  assert.ok(win3v3.coins > 0 && win3v3.metal > 0);

  const win12v12 = calculateTeamMatchReward('clan12v12', true, 150, 30, 22);
  assert.equal(win12v12.trophyDelta, 12);
  assert.ok(win12v12.chips > 0);

  const lossNewbie = calculateTeamMatchReward('team3v3', false, 250, 5, 10);
  assert.equal(lossNewbie.trophyDelta, 0);
  assert.ok(lossNewbie.coins > 0);

  const lossVeteran = calculateTeamMatchReward('clan12v12', false, 350, 18, 30);
  assert.equal(lossVeteran.trophyDelta, -3);
});

test('5-phase Storm Damage scales accurately across 100%-70% (3%), 70%-45% (6%), 45%-25% (11%), 25%-10% (18%), <10% (28%)', () => {
  const p1 = getStormPhaseInfo(1000, 1000);
  assert.equal(p1.phase, 1);
  assert.equal(p1.pctPerSec, 3);

  const p2 = getStormPhaseInfo(690, 1000);
  assert.equal(p2.phase, 2);
  assert.equal(p2.pctPerSec, 6);

  const p3 = getStormPhaseInfo(440, 1000);
  assert.equal(p3.phase, 3);
  assert.equal(p3.pctPerSec, 11);

  const p4 = getStormPhaseInfo(240, 1000);
  assert.equal(p4.phase, 4);
  assert.equal(p4.pctPerSec, 18);

  const p5 = getStormPhaseInfo(90, 1000);
  assert.equal(p5.phase, 5);
  assert.equal(p5.pctPerSec, 28);
});

test('Stealth bushes hide enemies beyond 140px unless shooting/hit, and MVP picks highest match contributor', () => {
  assert.equal(STEALTH_REVEAL_DISTANCE, 140);
  // In bush & >140px away -> hidden
  assert.equal(isEntityVisibleToEnemy(300, 100, true, false, 100, 100), false);
  // In bush & <=140px away -> visible
  assert.equal(isEntityVisibleToEnemy(240, 100, true, false, 100, 100), true);
  // In bush & >140px away but stealthBroken (shot/hit) -> visible
  assert.equal(isEntityVisibleToEnemy(500, 100, true, true, 100, 100), true);
  // Outside bush -> always visible
  assert.equal(isEntityVisibleToEnemy(900, 900, false, false, 100, 100), true);

  const ranked = computeMatchMvp([
    { id: 'bot1', name: 'Бот1', teamId: 1, isPlayer: false, kills: 2, damage: 600, sparks: 1, isMvp: false },
    { id: 'player', name: 'Играч', teamId: 0, isPlayer: true, kills: 4, damage: 1450, sparks: 3, isMvp: false },
    { id: 'bot2', name: 'Бот2', teamId: 1, isPlayer: false, kills: 1, damage: 300, sparks: 0, isMvp: false },
  ]);
  assert.equal(ranked[0].id, 'player');
  assert.equal(ranked[0].isMvp, true);
  assert.equal(ranked.filter((r) => r.isMvp).length, 1);
});

test('SOCIAL profanity filter blocks BG/EN slurs and 7-day Daily Login Bonus prevents same-day double claims', () => {
  assert.equal(containsProfanity('УличенГерой'), false);
  assert.equal(containsProfanity('NeonKing'), false);
  assert.equal(containsProfanity('fuck123'), true);
  assert.equal(containsProfanity('шибанбот'), true);

  const clean = sanitizeUserText('КиберБоец', 'Fallback');
  assert.equal(clean.rejected, false);
  assert.equal(clean.value, 'КиберБоец');

  const bad = sanitizeUserText('shit_player', 'Fallback');
  assert.equal(bad.rejected, true);
  assert.equal(bad.value, 'Fallback');

  SOCIAL.loadFromSaved(null);
  const dayMs = Date.UTC(2026, 4, 10, 12, 0, 0);
  assert.equal(SOCIAL.canClaimDaily(dayMs), true);
  const reward1 = SOCIAL.claimDailyReward(dayMs);
  assert.ok(reward1 && reward1.day === 1 && reward1.coins === 250);
  assert.equal(SOCIAL.canClaimDaily(dayMs), false);
  assert.equal(SOCIAL.claimDailyReward(dayMs), null);
});

test('NETWORK anti-dupe requestAction allows each netId once and Matchmaking Queue completes at 10s', () => {
  NETWORK.resetSessionClaims();
  const first = NETWORK.requestAction('pickup_spark', 'spark_42');
  assert.equal(first.accepted, true);
  const dup = NETWORK.requestAction('pickup_spark', 'spark_42');
  assert.equal(dup.accepted, false);
  assert.equal(NETWORK.isActionClaimed('pickup_spark', 'spark_42'), true);

  const q = NETWORK.createMatchQueue('solo', 'random', 2);
  assert.equal(q.targetPlayers, 16);
  assert.equal(q.foundPlayers, 2);
  assert.equal(NETWORK.stepMatchQueue(q, 5), false);
  assert.ok(q.foundPlayers > 2 && q.foundPlayers < 16);
  assert.equal(NETWORK.stepMatchQueue(q, 5), true);
  assert.equal(q.foundPlayers, 16);
  assert.equal(q.active, false);
});

test('CLOUD_SAVE v3 round-trips serialize/parse and exportCode/importCode cleanly', () => {
  const sample = {
    selectedHeroId: 'kaio_sai',
    coins: 777,
    trophies: 145,
    houseStage: 9,
    wood: 24,
    metal: 18,
    glass: 11,
    food: 5,
    safeWood: 40,
    safeMetal: 30,
    safeGlass: 20,
    safeFood: 10,
    safeCoins: 999,
  };
  const json = CLOUD_SAVE.serialize(sample);
  const parsed = CLOUD_SAVE.parse(json);
  assert.ok(parsed);
  assert.equal(parsed.saveVersion, SAVE_VERSION);
  assert.equal(parsed.coins, 777);
  assert.equal(parsed.houseStage, 9);
  assert.equal(parsed.safeCoins, 999);

  const code = CLOUD_SAVE.exportCode(sample);
  assert.ok(code.startsWith('SHMB3:'));
  const imported = CLOUD_SAVE.importCode(code);
  assert.ok(imported);
  assert.equal(imported.selectedHeroId, 'kaio_sai');
  assert.equal(imported.trophies, 145);
});

test('ASSETS edge-connected white background removal strips outer white only and preserves enclosed white interior details', () => {
  // Build a 9x9 test sprite:
  // Outer ring (0..1 and 7..8) = pure white background
  // Dark comic outline ring at x/y = 2 or 6 (RGB 18, 22, 28)
  // Enclosed interior (3..5 x 3..5) = pure white eyes/shirt detail (255,255,255,255)
  const w = 9;
  const h = 9;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      const isOutline = (x >= 2 && x <= 6 && y >= 2 && y <= 6) && (x === 2 || x === 6 || y === 2 || y === 6);
      if (isOutline) {
        data[o] = 18;
        data[o + 1] = 22;
        data[o + 2] = 28;
        data[o + 3] = 255;
      } else {
        // Pure white both outside AND enclosed inside the outline
        data[o] = 255;
        data[o + 1] = 255;
        data[o + 2] = 255;
        data[o + 3] = 255;
      }
    }
  }

  const res = removeOuterWhiteBackground(data, w, h);
  // Outer border has 9*9 - 5*5 = 56 white pixels removed
  assert.equal(res.removedCount, 56);
  // Corner outer white pixel must be fully transparent
  assert.equal(data[0 * 4 + 3], 0);
  // Dark comic outline pixel at (2, 2) must stay opaque
  assert.equal(data[(2 * w + 2) * 4 + 3], 255);
  // Enclosed interior pure-white pixel at center (4, 4) MUST stay 100% opaque!
  assert.equal(data[(4 * w + 4) * 4 + 3], 255);
  // Tight bounding box matches the 5x5 sprite [2..6, 2..6]
  assert.deepEqual(res.bounds, { minX: 2, minY: 2, maxX: 6, maxY: 6 });

  // Verify all 13 bundled Streets of Rage 4 comic graphics & tile textures are wired in ASSETS
  const expectedWhiteBgKeys = [
    'hero_bubble_cube',
    'hero_kaio_sai',
    'bld_fountain',
    'bld_fire',
    'bld_police',
    'bld_bank',
    'bld_neon_tower',
    'bld_market',
    'bld_portal',
    'house_stage_0',
  ];
  for (const k of expectedWhiteBgKeys) {
    assert.ok(DEFAULT_SPRITE_MANIFEST[k], `Missing sprite manifest entry for ${k}`);
    assert.equal(DEFAULT_SPRITE_MANIFEST[k].removeWhiteBg, true, `${k} must strip outer white BG`);
    assert.ok(ASSETS.listHooks().includes(k), `ASSETS missing hook for ${k}`);
  }

  // Verify the 3 repeating ground textures keep opaque backgrounds (removeWhiteBg: false, isTileTexture: true)
  for (const texKey of ['tex_asphalt', 'tex_pavers', 'tex_grass']) {
    assert.ok(DEFAULT_SPRITE_MANIFEST[texKey], `Missing tile texture entry for ${texKey}`);
    assert.equal(DEFAULT_SPRITE_MANIFEST[texKey].removeWhiteBg, false, `${texKey} must NOT strip white BG`);
    assert.equal(DEFAULT_SPRITE_MANIFEST[texKey].isTileTexture, true, `${texKey} must be a repeating tile texture`);
  }

  // Verify semantic filename mapping resolves every requested asset cleanly
  assert.equal(ASSETS.resolveKeyByFilename('bubble_cube.png'), 'hero_bubble_cube');
  assert.equal(ASSETS.resolveKeyByFilename('kayo_sai.png'), 'hero_kaio_sai');
  assert.equal(ASSETS.resolveKeyByFilename('asphalt.png'), 'tex_asphalt');
  assert.equal(ASSETS.resolveKeyByFilename('pavers.png'), 'tex_pavers');
  assert.equal(ASSETS.resolveKeyByFilename('grass.png'), 'tex_grass');
  assert.equal(ASSETS.resolveKeyByFilename('fountain.png'), 'bld_fountain');
  assert.equal(ASSETS.resolveKeyByFilename('fire_station.png'), 'bld_fire');
  assert.equal(ASSETS.resolveKeyByFilename('police_station.png'), 'bld_police');
  assert.equal(ASSETS.resolveKeyByFilename('bank.png'), 'bld_bank');
  assert.equal(ASSETS.resolveKeyByFilename('neon_tower.png'), 'bld_neon_tower');
  assert.equal(ASSETS.resolveKeyByFilename('market.png'), 'bld_market');
  assert.equal(ASSETS.resolveKeyByFilename('portal.png'), 'bld_portal');
  assert.equal(ASSETS.resolveKeyByFilename('house_stage0.png'), 'house_stage_0');
  assert.ok(Object.keys(ASSET_FILENAME_MAP).length >= 13);
  assert.equal(DEFAULT_SPRITE_MANIFEST.hero_bubble_cube.defaultFacing, 'left');
  assert.ok(CONFIG.BUILDINGS.some((b) => b.id === 'bank' && b.spriteKey === 'bld_bank'));
});

test('ASSETS automatic 2D puppet rig splits left/right legs cleanly and keeps hanging side fists on upperBody', () => {
  // Synthetic 40x60 hero silhouette:
  // Torso: y=6..36, x=10..30
  // Left leg: y=37..59, x=11..16
  // Right leg: y=37..59, x=24..29
  // Detached hanging side fist: y=34..42, x=34..38 (below hipY, must stay upperBody = 0!)
  const w = 40;
  const h = 60;
  const data = new Uint8ClampedArray(w * h * 4);
  const paint = (x0: number, x1: number, y0: number, y1: number) => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const o = (y * w + x) * 4;
        data[o] = 240;
        data[o + 1] = 180;
        data[o + 2] = 40;
        data[o + 3] = 255;
      }
    }
  };
  paint(10, 30, 6, 36);  // Torso
  paint(11, 16, 37, 59); // Left leg + shoe
  paint(24, 29, 37, 59); // Right leg + shoe
  paint(34, 38, 34, 42); // Hanging fist on right side (disconnected from right leg)

  const layout = analyzeHeroPuppetLayout(data, w, h);
  assert.equal(layout.hasSplitLegs, true);
  assert.equal(layout.crotchY, 37);
  assert.ok(layout.legSplitX >= 18 && layout.legSplitX <= 22);
  // Left shoe pixel belongs to leftLeg (1)
  assert.equal(layout.partMask[55 * w + 13], 1);
  // Right shoe pixel belongs to rightLeg (2)
  assert.equal(layout.partMask[55 * w + 26], 2);
  // Torso chest pixel belongs to upperBody (0)
  assert.equal(layout.partMask[20 * w + 20], 0);
  // Hanging side fist below hipY MUST remain upperBody (0), never stolen by rightLeg!
  assert.equal(layout.partMask[40 * w + 36], 0);
});

test('Articulated hero gait drives alternating legs/sneakers & counter-phase arms without pendulum body swinging, damps on stop, and leans steadily on hoverboard', () => {
  const g = createHeroGaitState(0, false);

  // 1. Sub-threshold micro velocity (speed <= 5) does NOT advance walkPhase or flip facing
  stepHeroGait(g, { dt: 0.05, vx: -3, vy: 2 });
  assert.equal(g.walkPhase, 0);
  assert.equal(g.facingLeft, false);
  assert.equal(g.leftLegAngle, 0);
  assert.equal(g.rightLegAngle, 0);

  // 2. Real walking drives alternating legs + foot lift + counter-phase arms WITHOUT bell-like pendulum body rocking
  let maxBobAbs = 0;
  let maxTiltAbs = 0;
  let maxLegAngle = 0;
  let maxFootLift = 0;
  let maxArmAngle = 0;
  let sawOppositeLegs = false;
  for (let i = 0; i < 36; i++) {
    stepHeroGait(g, { dt: 0.016, vx: 190, vy: 0 });
    maxBobAbs = Math.max(maxBobAbs, Math.abs(g.bobY));
    maxTiltAbs = Math.max(maxTiltAbs, Math.abs(g.tiltAngle));
    maxLegAngle = Math.max(maxLegAngle, Math.abs(g.leftLegAngle), Math.abs(g.rightLegAngle));
    maxFootLift = Math.max(maxFootLift, g.leftFootLift, g.rightFootLift);
    maxArmAngle = Math.max(maxArmAngle, Math.abs(g.leftArmAngle), Math.abs(g.rightArmAngle));
    assert.ok(g.bobY <= 0);
    assert.ok(g.leftFootLift >= 0 && g.rightFootLift >= 0);
    if (g.leftLegAngle * g.rightLegAngle < -0.05) {
      sawOppositeLegs = true;
    }
  }
  assert.ok(g.walkPhase > 4.0);
  assert.equal(g.facingLeft, false);
  assert.ok(maxBobAbs >= 2.2 && maxBobAbs <= 4.0);
  // Strict anti-pendulum check: walking body stays upright (<= 0.02 rad)
  assert.ok(maxTiltAbs <= 0.02, `Expected upright torso (|tiltAngle| <= 0.02), got ${maxTiltAbs}`);
  assert.ok(maxLegAngle >= 0.35, `Expected clear articulated leg swing >= 0.35 rad, got ${maxLegAngle}`);
  assert.ok(maxFootLift >= 2.5, `Expected visible foot lift >= 2.5px, got ${maxFootLift}`);
  assert.ok(maxArmAngle >= 0.25, `Expected counter-phase arm swing >= 0.25 rad, got ${maxArmAngle}`);
  assert.equal(sawOppositeLegs, true);

  // 3. Sprint / Speedster has faster walkPhase rate and wider leg stride while staying upright
  const sprintGait = createHeroGaitState(0, false);
  let sprintMaxBob = 0;
  let sprintMaxTilt = 0;
  let sprintMaxLeg = 0;
  for (let i = 0; i < 36; i++) {
    stepHeroGait(sprintGait, { dt: 0.016, vx: 260, vy: 0, sprinting: true, isSpeedster: true });
    sprintMaxBob = Math.max(sprintMaxBob, Math.abs(sprintGait.bobY));
    sprintMaxTilt = Math.max(sprintMaxTilt, Math.abs(sprintGait.tiltAngle));
    sprintMaxLeg = Math.max(sprintMaxLeg, Math.abs(sprintGait.leftLegAngle));
  }
  assert.ok(sprintGait.walkPhase > g.walkPhase * 1.4);
  assert.ok(sprintMaxBob > maxBobAbs);
  assert.ok(sprintMaxLeg > maxLegAngle);
  assert.ok(sprintMaxTilt <= 0.02);

  // 4. Additive shot recoil preserves walkPhase & walkBlend without resetting movement
  const phaseBeforeShot = g.walkPhase;
  const blendBeforeShot = g.walkBlend;
  applyHeroShotRecoil(g, Math.PI, 1.0); // shooting left
  assert.equal(g.walkPhase, phaseBeforeShot);
  assert.equal(g.walkBlend, blendBeforeShot);
  assert.equal(g.facingLeft, true);
  assert.ok(g.recoilOffsetX > 2); // kicks back right when shooting left

  // 5. Stopping smoothly damps bobY, legs, arms, foot lifts, tiltAngle, walkBlend, and recoil back toward 0
  for (let i = 0; i < 45; i++) {
    stepHeroGait(g, { dt: 0.025, vx: 0, vy: 0 });
  }
  assert.ok(Math.abs(g.bobY) < 0.05);
  assert.ok(Math.abs(g.tiltAngle) < 0.005);
  assert.ok(Math.abs(g.leftLegAngle) < 0.02);
  assert.ok(Math.abs(g.rightLegAngle) < 0.02);
  assert.ok(g.leftFootLift < 0.05 && g.rightFootLift < 0.05);
  assert.ok(Math.abs(g.leftArmAngle) < 0.02 && Math.abs(g.rightArmAngle) < 0.02);
  assert.ok(g.walkBlend < 0.02);
  assert.ok(Math.abs(g.recoilOffsetX) < 0.05);

  // 6. Hoverboard: NO running bob, planted deck stance, steady forward lean in movement direction
  const hoverGait = createHeroGaitState(0, false);
  for (let i = 0; i < 30; i++) {
    stepHeroGait(hoverGait, { dt: 0.02, vx: 280, vy: 0, hoverboard: true });
  }
  assert.equal(hoverGait.bobY, 0);
  assert.equal(hoverGait.leftFootLift, 0);
  assert.equal(hoverGait.rightFootLift, 0);
  assert.ok(hoverGait.tiltAngle > 0.075 && hoverGait.tiltAngle < 0.11); // steady forward lean right
  for (let i = 0; i < 30; i++) {
    stepHeroGait(hoverGait, { dt: 0.02, vx: -280, vy: 0, hoverboard: true });
  }
  assert.equal(hoverGait.bobY, 0);
  assert.equal(hoverGait.facingLeft, true);
  assert.ok(hoverGait.tiltAngle < -0.075); // steady forward lean left

  // 7. Ground shadow smoothly contracts at peak bobY
  const flatShadow = computeHeroShadowScale(0);
  const peakShadow = computeHeroShadowScale(-4.5);
  assert.equal(flatShadow.rxScale, 1);
  assert.ok(peakShadow.rxScale < 0.88 && peakShadow.rxScale > 0.78);
  assert.ok(peakShadow.ryScale < flatShadow.ryScale);
});

test('PHYSICS module enforces dt clamp, inertia, knockback, road-only Hoverboard Turbo Lanes (zero house/building overlap), feelers & camera look-ahead', () => {
  // 1. dt clamp caps lag spikes at 0.05s and clamps negatives to 0
  assert.equal(clampDt(0.45), 0.05);
  assert.equal(clampDt(-0.1), 0);
  assert.equal(clampDt(0.016), 0.016);

  // 2. Snappy inertia approaches target velocity quickly and decays cleanly to 0
  let vel = { vx: 0, vy: 0 };
  for (let i = 0; i < 8; i++) {
    vel = applyInertia(vel.vx, vel.vy, 240, 0, 0.016);
  }
  assert.ok(vel.vx > 200 && vel.vx <= 240);
  for (let i = 0; i < 12; i++) {
    vel = applyInertia(vel.vx, vel.vy, 0, 0, 0.016);
  }
  assert.ok(Math.abs(vel.vx) < 25);

  // 3. Exponential knockback impulse adds velocity and decays rapidly
  const kb = { knockbackVx: 0, knockbackVy: 0 };
  applyKnockbackImpulse(kb, 360, 0);
  assert.ok(kb.knockbackVx > 350);
  for (let i = 0; i < 15; i++) {
    decayKnockback(kb, 0.02);
  }
  assert.ok(kb.knockbackVx < 45);

  // 4. Hoverboard Turbo Lanes are STRICTLY on paved roads and NEVER overlap any building, house plot/yard, graffiti wall, or fountain
  assert.ok(HOVERBOARD_TURBO_LANES.length >= 8);
  assert.ok(CITY_ROAD_RECTS.length >= 6);
  assert.ok(CITY_FORBIDDEN_TURBO_ZONES.length >= CONFIG.BUILDINGS.length + 34);

  for (const lane of HOVERBOARD_TURBO_LANES) {
    assert.equal(
      isTurboLaneOnPavedRoad(lane, CITY_ROAD_RECTS),
      true,
      `Turbo lane ${lane.id} must be 100% inside paved road asphalt`
    );
    assert.equal(
      isTurboLaneValid(lane, CITY_FORBIDDEN_TURBO_ZONES, CITY_ROAD_RECTS),
      true,
      `Turbo lane ${lane.id} must not overlap any building, house plot, graffiti wall, or fountain`
    );
  }

  // Verify explicitly that Player House Plot #1 (4580, 3420) and Plot #7 (5040, 3520) are NEVER on a Turbo Lane
  const plots = generateCityHousePlots();
  assert.equal(isOnHoverboardTurboLane(4730, 3495, 3), null);
  assert.equal(isOnHoverboardTurboLane(5190, 3595, 3), null);
  for (const plot of plots) {
    assert.equal(
      isOnHoverboardTurboLane(plot.x + plot.w * 0.5, plot.y + plot.h * 0.5, 3),
      null,
      `House plot #${plot.plotNumber} center must never sit on a Turbo Lane`
    );
  }

  // Verify valid Tier 1 lane activates and Tier 2/3 lanes respect expansionTier
  const tier1Lane = HOVERBOARD_TURBO_LANES.find((l) => l.minTier === 1)!;
  assert.ok(tier1Lane);
  assert.ok(
    isOnHoverboardTurboLane(tier1Lane.x + tier1Lane.w * 0.5, tier1Lane.y + tier1Lane.h * 0.5, 1) !== null
  );
  const tier2Lane = HOVERBOARD_TURBO_LANES.find((l) => l.minTier === 2)!;
  assert.ok(tier2Lane);
  assert.equal(
    isOnHoverboardTurboLane(tier2Lane.x + tier2Lane.w * 0.5, tier2Lane.y + tier2Lane.h * 0.5, 1),
    null
  );
  assert.ok(
    isOnHoverboardTurboLane(tier2Lane.x + tier2Lane.w * 0.5, tier2Lane.y + tier2Lane.h * 0.5, 2) !== null
  );
  assert.equal(isOnHoverboardTurboLane(25, 25, 3), null);

  // 5. 3-ray AI feeler steering deflects cleanly around a blocking obstacle directly ahead
  const obstacle = {
    id: 'obs_1',
    netId: 'net_obs_1',
    kind: 'bunker' as const,
    x: 140,
    y: 80,
    w: 60,
    h: 60,
    hp: 100,
    maxHp: 100,
    destructible: false,
    allowsProjectiles: false,
    blocksVision: false,
    hitFlash: 0,
    alive: true,
  };
  const steered = computeFeelerSteering(100, 110, 0, [obstacle], 60);
  assert.ok(Math.abs(steered - 0) > 0.25);

  // 6. Camera look-ahead smoothly aims ahead of movement up to 45px max
  let cam = { x: 0, y: 0 };
  for (let i = 0; i < 40; i++) {
    cam = computeCameraLookAhead(cam.x, cam.y, 0, 0, 240, 0, false, 0, 0.025, 45);
  }
  assert.ok(cam.x > 40 && cam.x <= 45.01);
  assert.equal(Math.round(cam.y), 0);
});

test('makeSeamlessTileData wraps tile edges toroidally with continuous boundaries while preserving central art', () => {
  const tileW = 16;
  const tileH = 16;
  const pad = 4;
  const srcW = tileW + pad;
  const srcH = tileH + pad;
  const src = new Uint8ClampedArray(srcW * srcH * 4);

  for (let y = 0; y < srcH; y++) {
    for (let x = 0; x < srcW; x++) {
      const o = (y * srcW + x) * 4;
      src[o] = x * 10;
      src[o + 1] = y * 10;
      src[o + 2] = 128;
      src[o + 3] = 255;
    }
  }

  const out = makeSeamlessTileData(src, tileW, tileH, pad);
  assert.equal(out.length, tileW * tileH * 4);

  const midY = 10;
  const leftR = out[(midY * tileW + 0) * 4];
  const rightR = out[(midY * tileW + (tileW - 1)) * 4];
  assert.ok(Math.abs(leftR - rightR) <= 12, `Horizontal wrap jump too large: ${leftR} vs ${rightR}`);

  const midX = 10;
  const topG = out[(0 * tileW + midX) * 4 + 1];
  const botG = out[((tileH - 1) * tileW + midX) * 4 + 1];
  assert.ok(Math.abs(topG - botG) <= 12, `Vertical wrap jump too large: ${topG} vs ${botG}`);

  const centerOut = (10 * tileW + 10) * 4;
  const centerSrc = (10 * srcW + 10) * 4;
  assert.equal(out[centerOut], src[centerSrc]);
  assert.equal(out[centerOut + 1], src[centerSrc + 1]);
  assert.equal(out[centerOut + 2], src[centerSrc + 2]);
});

test('8-hero 4-frame comic walk sprite sheet manifest, floating spec cleaner, and frame selector work deterministically', () => {
  // 1. All 8 named heroes from the sprite sheet exist in CONFIG.HEROES and have 4 valid walk rects inside 2048x2048
  const expectedHeroIds = [
    'bubble_cube',
    'mixer_mouse',
    'volty',
    'marco_flame',
    'kaio_sai',
    'kitty_punk',
    'web_street',
    'naro_shinobi',
  ];
  assert.equal(HERO_WALK_SHEET_MANIFEST.length, 8);
  const configHeroIds = new Set(CONFIG.HEROES.map((h) => h.id));

  for (const id of expectedHeroIds) {
    assert.ok(configHeroIds.has(id), `Hero ${id} must exist in CONFIG.HEROES`);
    const entry = HERO_WALK_SHEET_MANIFEST.find((e) => e.heroId === id);
    assert.ok(entry, `Missing HERO_WALK_SHEET_MANIFEST entry for ${id}`);
    assert.equal(entry.walkRects.length, 4);
    assert.equal(entry.walkOrder.length, 4);
    for (const r of entry.walkRects) {
      assert.ok(r.x >= 0 && r.y >= 0 && r.w > 80 && r.h > 120);
      assert.ok(r.x + r.w <= 2048 && r.y + r.h <= 2048);
    }
  }

  // Volti has dedicated 4-frame sprint cycle in addition to 4-frame walk cycle
  const volti = HERO_WALK_SHEET_MANIFEST.find((e) => e.heroId === 'volty')!;
  assert.ok(volti.sprintRects && volti.sprintRects.length === 4);

  // 2. stripTinyFloatingSpecs deletes a 2x2 stray corner speck while keeping a 10x10 hero body
  const w = 20;
  const h = 20;
  const buf = new Uint8ClampedArray(w * h * 4);
  // Hero body: 10x10 block at (5..14, 5..14) = 100 pixels
  for (let y = 5; y <= 14; y++) {
    for (let x = 5; x <= 14; x++) {
      const o = (y * w + x) * 4;
      buf[o] = 250;
      buf[o + 1] = 200;
      buf[o + 2] = 40;
      buf[o + 3] = 255;
    }
  }
  // Tiny stray text corner speck: 2 pixels at (0, 0) & (1, 0)
  buf[3] = 255;
  buf[7] = 255;

  const bounds = stripTinyFloatingSpecs(buf, w, h, 0.05);
  assert.ok(bounds);
  assert.equal(buf[3], 0);
  assert.equal(buf[7], 0);
  assert.equal(bounds.minX, 5);
  assert.equal(bounds.minY, 5);
  assert.equal(bounds.maxX, 14);
  assert.equal(bounds.maxY, 14);

  // 3. selectHeroAnimFrame chooses idle at rest, cycles all 4 frames while walking, and switches to sprint bank for Volti
  const order = [0, 1, 3, 2];
  assert.deepEqual(selectHeroAnimFrame(0, 0, false, false, false, order, 0), { bank: 'idle', frameIdx: 0 });
  assert.deepEqual(selectHeroAnimFrame(0.2, 0.9, false, false, false, order, 0), { bank: 'walk', frameIdx: 0 });
  assert.deepEqual(selectHeroAnimFrame(Math.PI * 0.6, 0.9, false, false, false, order, 0), { bank: 'walk', frameIdx: 1 });
  assert.deepEqual(selectHeroAnimFrame(Math.PI * 1.1, 0.9, false, false, false, order, 0), { bank: 'walk', frameIdx: 3 });
  assert.deepEqual(selectHeroAnimFrame(Math.PI * 1.6, 0.9, false, false, false, order, 0), { bank: 'walk', frameIdx: 2 });

  // Volti sprinting uses sprint bank (4 frames) & hoverboard uses sleek sprint stance
  assert.deepEqual(selectHeroAnimFrame(Math.PI * 0.6, 1.0, true, false, false, [0, 1, 2, 3], 4), {
    bank: 'sprint',
    frameIdx: 1,
  });
  assert.deepEqual(selectHeroAnimFrame(0, 0, false, true, false, [0, 1, 2, 3], 4), {
    bank: 'sprint',
    frameIdx: 1,
  });

  // 4. clearTrappedBetweenLegsWhite erases enclosed pure-white leg triangle (y>=76%) while preserving white cargo pants (y=48%..90%)
  const lw = 20;
  const lh = 40;
  const legBuf = new Uint8ClampedArray(lw * lh * 4);
  // White cargo pant column on left extending up to y=18 (45% height) -> must be preserved!
  for (let y = 18; y <= 36; y++) {
    for (let x = 4; x <= 7; x++) {
      const o = (y * lw + x) * 4;
      legBuf[o] = 250;
      legBuf[o + 1] = 250;
      legBuf[o + 2] = 250;
      legBuf[o + 3] = 255;
    }
  }
  // Trapped white background triangle between calves at x=9..11, y=31..35 (77%..88% height) -> must be erased!
  for (let y = 31; y <= 35; y++) {
    for (let x = 9; x <= 11; x++) {
      const o = (y * lw + x) * 4;
      legBuf[o] = 252;
      legBuf[o + 1] = 252;
      legBuf[o + 2] = 252;
      legBuf[o + 3] = 255;
    }
  }
  const cleared = clearTrappedBetweenLegsWhite(legBuf, lw, lh);
  assert.ok(cleared >= 15);
  assert.equal(legBuf[(33 * lw + 10) * 4 + 3], 0); // trapped between-legs gap erased
  assert.equal(legBuf[(25 * lw + 6) * 4 + 3], 255); // full-height white pant preserved
});

test('pack3/pack6/pack7 10-hero walk sheets, grid slicer, baked ground-shadow removal, and CLOUD_SAVE hero sanitization work cleanly', () => {
  // 1. Verify all 3 pack sheets map exactly the 10 expected heroes (4 + 4 + 2)
  assert.equal(HERO_PACK_SHEETS.length, 3);
  const packHeroIds = HERO_PACK_SHEETS.flatMap((p) => p.heroes.map((h) => h.heroId));
  assert.deepEqual(packHeroIds, [
    'mecho_honey',
    'frostia',
    'dark_knight_x',
    'donut_dave',
    'prof_rift',
    'sky_pup',
    'assassin_enzo',
    'lara_raid',
    'vector_pride',
    'kailana_wave',
  ]);
  const activeIds = new Set(CONFIG.HEROES.map((h) => h.id));
  for (const pack of HERO_PACK_SHEETS) {
    for (const h of pack.heroes) {
      assert.ok(activeIds.has(h.heroId), `Pack hero ${h.heroId} must exist in CONFIG.HEROES`);
      assert.equal(h.walkRects.length, 4);
      assert.deepEqual(h.walkOrder, [0, 1, 2, 3]);
      for (const r of h.walkRects) {
        assert.ok(r.x >= 0 && r.y >= 0 && r.w > 180 && r.h > 350);
        assert.ok(r.x + r.w <= pack.refWidth && r.y + r.h <= pack.refHeight);
      }
    }
  }

  // 2. computePackSheetGridRects cuts left 18% and bottom 12% and yields 4 equal columns
  const gridRects = computePackSheetGridRects(2000, 2000, 4, 1, 0.18, 0.12);
  assert.equal(gridRects.length, 4);
  assert.equal(gridRects[0].x, 360);
  assert.equal(gridRects[0].y, 500);
  assert.equal(gridRects[0].h, 440); // 500 * 0.88
  assert.equal(gridRects[3].x + gridRects[3].w, 2000);

  // 3. removeBakedGroundShadow removes unoutlined lavender-gray oval + opens trapped white leg gap without touching black-outlined white shoe
  const sw = 24;
  const sh = 40;
  const sBuf = new Uint8ClampedArray(sw * sh * 4);
  // Trapped white background gap between legs at x=10..13, y=28..35
  for (let y = 28; y <= 35; y++) {
    for (let x = 10; x <= 13; x++) {
      const o = (y * sw + x) * 4;
      sBuf[o] = 252; sBuf[o + 1] = 252; sBuf[o + 2] = 252; sBuf[o + 3] = 255;
    }
  }
  // Black ink outlined white sneaker on left: ink box x=4..9, y=31..36; interior white x=5..8, y=32..35
  for (let y = 31; y <= 36; y++) {
    for (let x = 4; x <= 9; x++) {
      const o = (y * sw + x) * 4;
      const isBorder = x === 4 || x === 9 || y === 31 || y === 36;
      const v = isBorder ? 15 : 248;
      sBuf[o] = v; sBuf[o + 1] = v; sBuf[o + 2] = v; sBuf[o + 3] = 255;
    }
  }
  // Flat unoutlined lavender-gray ground shadow oval at bottom: x=3..20, y=36..39 (below ink sole & leg gap)
  for (let y = 36; y <= 39; y++) {
    for (let x = 3; x <= 20; x++) {
      const o = (y * sw + x) * 4;
      if (sBuf[o + 3] === 0) {
        sBuf[o] = 128; sBuf[o + 1] = 124; sBuf[o + 2] = 152; sBuf[o + 3] = 255;
      }
    }
  }
  const shadowRemoved = removeBakedGroundShadow(sBuf, sw, sh);
  assert.ok(shadowRemoved > 40);
  assert.equal(sBuf[(38 * sw + 12) * 4 + 3], 0); // baked ground shadow erased
  assert.equal(sBuf[(32 * sw + 12) * 4 + 3], 0); // newly exposed white leg gap erased
  assert.equal(sBuf[(33 * sw + 6) * 4 + 3], 255); // white sneaker inside black ink outline preserved!

  // 4. CLOUD_SAVE strips all 8 removed Pack 4/5 hero IDs from selectedHeroId and heroTrophies
  assert.equal(sanitizeHeroId('tony_ark'), 'bubble_cube');
  assert.equal(sanitizeHeroId('vector_pride'), 'vector_pride');
  const cleaned = sanitizeHeroTrophies({
    bubble_cube: 40,
    vector_pride: 120,
    mini_bot: 80,
    don_gato: 95,
    pink_star: 50,
  });
  assert.deepEqual(cleaned, { bubble_cube: 40, vector_pride: 120 });

  const rawOldSave = JSON.stringify({
    saveVersion: SAVE_VERSION,
    selectedHeroId: 'captain_flex',
    heroTrophies: { bubble_cube: 30, robo_neko: 70, scoot_dog: 45, lara_raid: 200 },
    coins: 500,
    trophies: 230,
    houseStage: 5,
  });
  const parsed = CLOUD_SAVE.parse(rawOldSave);
  assert.ok(parsed);
  assert.equal(parsed.selectedHeroId, 'bubble_cube');
  assert.deepEqual(parsed.heroTrophies, { bubble_cube: 30, lara_raid: 200 });
});

test('4x7 combat hero sheet (bunny_bucks, blue_dash, jax_and_mini, grog_ogre) completes all 22 heroes and drives Idle/Walk/Attack/Hit states', () => {
  // 1. Verify 4x7 combat sheet defines exact 4 heroes with Idle + 4 Walk + Attack + Hit rects
  assert.equal(HERO_COMBAT_SHEET_MANIFEST.length, 4);
  assert.deepEqual(
    HERO_COMBAT_SHEET_MANIFEST.map((h) => h.heroId),
    ['bunny_bucks', 'blue_dash', 'jax_and_mini', 'grog_ogre']
  );
  for (const h of HERO_COMBAT_SHEET_MANIFEST) {
    assert.equal(h.walkRects.length, 4);
    assert.ok(h.idleRect.w > 180 && h.idleRect.h > 300);
    assert.ok(h.attackRect.w > 300 && h.attackRect.h > 300);
    assert.ok(h.hitRect.w > 220 && h.hitRect.h > 300);
    assert.ok(h.idleRect.x >= 0 && h.hitRect.x + h.hitRect.w <= 2048);
  }

  // 2. Combined manifests cover 100% of all 22 active heroes in CONFIG.HEROES!
  const covered = new Set<string>([
    ...HERO_WALK_SHEET_MANIFEST.map((h) => h.heroId),
    ...HERO_PACK_SHEETS.flatMap((p) => p.heroes.map((h) => h.heroId)),
    ...HERO_COMBAT_SHEET_MANIFEST.map((h) => h.heroId),
  ]);
  assert.equal(covered.size, 22);
  for (const hero of CONFIG.HEROES) {
    assert.ok(covered.has(hero.id), `Hero ${hero.id} must be covered by a 2D sprite sheet`);
  }

  // 3. computeCombatSheetGridRects trims top 6%, left 12%, and splits into 7 equal columns (Idle, 4 Walk, Attack, Hit)
  const g = computeCombatSheetGridRects(2000, 2000, 4, 2, 0.06, 0.12);
  assert.equal(g.walk.length, 4);
  assert.equal(g.idle.x, 240);
  assert.equal(g.hit.x + g.hit.w, 2000);
  assert.equal(g.idle.h, 470); // (2000 - 120) / 4

  // 4. selectHeroAnimFrame prioritizes Hit > Attack > Walk > Idle when attack/hit frames exist
  const order = [0, 1, 2, 3];
  assert.deepEqual(selectHeroAnimFrame(0, 0, false, false, false, order, 0, false, false, true, true), {
    bank: 'idle',
    frameIdx: 0,
  });
  assert.deepEqual(selectHeroAnimFrame(Math.PI * 0.6, 0.9, false, false, false, order, 0, false, false, true, true), {
    bank: 'walk',
    frameIdx: 1,
  });
  assert.deepEqual(selectHeroAnimFrame(Math.PI * 0.6, 0.9, false, false, true, order, 0, true, false, true, true), {
    bank: 'attack',
    frameIdx: 0,
  });
  assert.deepEqual(selectHeroAnimFrame(Math.PI * 0.6, 0.9, false, false, true, order, 0, true, true, true, true), {
    bank: 'hit',
    frameIdx: 0,
  });
});

test('Procedural 2.5D drawPlayerHouse keeps zero anchor shift across stages 0..20 and satisfies exact cumulative progression', () => {
  // 1. Constant anchor & footprint width across all stages 0..20
  for (let st = 0; st <= 20; st++) {
    const spec = getPlayerHouseStageSpec(st);
    assert.equal(spec.stage, st);
    assert.equal(spec.anchorOffsetX, 0);
    assert.equal(spec.anchorOffsetY, 0);
    assert.equal(spec.baseWidth, PLAYER_HOUSE_METRICS.FRONT_WIDTH);
  }

  // 2. Stage 7 (Kitchen) MUST NOT change exterior shape/height compared to Stage 6
  const s6 = getPlayerHouseStageSpec(6);
  const s7 = getPlayerHouseStageSpec(7);
  assert.equal(s6.hasAtticDormer, true);
  assert.equal(s6.hasKitchenInteriorGlow, false);
  assert.equal(s7.hasKitchenInteriorGlow, true);
  assert.equal(s7.exteriorRoofTopOffset, s6.exteriorRoofTopOffset);
  assert.equal(s7.baseWidth, s6.baseWidth);

  // 3. Stage 9 raises 2nd floor, Stage 10 yard persists permanently through Stage 20, Stage 17 penthouse & Stage 20 mega-mansion
  const s8 = getPlayerHouseStageSpec(8);
  const s9 = getPlayerHouseStageSpec(9);
  const s10 = getPlayerHouseStageSpec(10);
  const s16 = getPlayerHouseStageSpec(16);
  const s17 = getPlayerHouseStageSpec(17);
  const s20 = getPlayerHouseStageSpec(20);
  assert.ok(s9.exteriorRoofTopOffset > s8.exteriorRoofTopOffset);
  assert.equal(s9.hasSecondFloor, true);
  assert.equal(s9.hasYard, false);
  assert.equal(s10.hasYard, true);
  for (let st = 10; st <= 20; st++) {
    assert.equal(getPlayerHouseStageSpec(st).hasYard, true, `Yard must remain active at stage ${st}`);
  }
  assert.equal(s16.hasPool, true);
  assert.equal(s16.hasMegaVault, true);
  assert.equal(s17.hasPenthouse, true);
  assert.ok(s17.exteriorRoofTopOffset > s16.exteriorRoofTopOffset);
  assert.equal(s20.hasTeleportStop, true);
  assert.equal(s20.hasNeonGraffiti, true);
  assert.equal(s20.hasMegaMansion, true);
  assert.ok(s20.exteriorRoofTopOffset > s17.exteriorRoofTopOffset);

  // 4. Smoke-test drawPlayerHouse across all 21 stages (0..20) with a mock Canvas2D context (no throws / NaN)
  const calls: string[] = [];
  const noop = () => {};
  const mockGrad = { addColorStop: noop };
  const mockCtx = {
    save: noop,
    restore: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: (x: number, y: number) => {
      assert.ok(Number.isFinite(x) && Number.isFinite(y));
    },
    lineTo: (x: number, y: number) => {
      assert.ok(Number.isFinite(x) && Number.isFinite(y));
    },
    quadraticCurveTo: noop,
    fill: noop,
    stroke: noop,
    fillRect: (x: number, y: number, w: number, h: number) => {
      assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(w) && Number.isFinite(h));
    },
    strokeRect: noop,
    arc: noop,
    ellipse: noop,
    fillText: (txt: string) => calls.push(txt),
    strokeText: noop,
    createLinearGradient: () => mockGrad,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineJoin: 'round',
    lineCap: 'butt',
    globalAlpha: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
  } as unknown as CanvasRenderingContext2D;

  const renderer = new GameRenderer();
  assert.equal(typeof renderer.drawPlayerHouse, 'function');
  for (let st = 0; st <= 20; st++) {
    renderer.drawPlayerHouse(mockCtx, 4730, 3575, st, 2.5, { isNight: st % 2 === 1, highGfx: true });
  }
  assert.ok(calls.includes('МЕТРО'), 'Stage 18+ Metro/Teleport stop sign should render');
  assert.ok(calls.includes('SHAMABOND'), 'Stage 19+ SHAMABOND neon graffiti should render');
});

test('Final 4 building PNGs (ops, orders, metro, courier) and 3-slice crates_sheet map cleanly in ASSETS & CONFIG', () => {
  // 1. All 4 new building sprites are registered in DEFAULT_SPRITE_MANIFEST with removeWhiteBg: true
  for (const key of ['bld_ops', 'bld_orders', 'bld_metro_center', 'bld_courier'] as const) {
    const entry = DEFAULT_SPRITE_MANIFEST[key];
    assert.ok(entry && entry.url.startsWith('/assets/aistudio/'), `${key} must be in DEFAULT_SPRITE_MANIFEST`);
    assert.equal(entry.removeWhiteBg, true);
  }
  assert.equal(ASSET_FILENAME_MAP['building_ops.png'], 'bld_ops');
  assert.equal(ASSET_FILENAME_MAP['building_orders.png'], 'bld_orders');
  assert.equal(ASSET_FILENAME_MAP['building_metro.png'], 'bld_metro_center');
  assert.equal(ASSET_FILENAME_MAP['building_courier.png'], 'bld_courier');

  // 2. CONFIG.BUILDINGS wires op_hq -> bld_ops, orders_board -> bld_orders, metro_center -> bld_metro_center, courier_center -> bld_courier
  const byId = new Map(CONFIG.BUILDINGS.map((b) => [b.id, b]));
  assert.equal(byId.get('op_hq')?.spriteKey, 'bld_ops');
  assert.equal(byId.get('orders_board')?.spriteKey, 'bld_orders');
  assert.equal(byId.get('metro_center')?.spriteKey, 'bld_metro_center');
  assert.equal(byId.get('courier_center')?.spriteKey, 'bld_courier');

  // 3. crates_sheet.png slices into 3 equal horizontal segments with full width coverage
  assert.ok(CRATES_SHEET_URL.includes('crates_sheet'));
  const slices = computeCrateSheetRects(1536, 512);
  assert.deepEqual(slices.crate_intact, { x: 0, y: 0, w: 512, h: 512 });
  assert.deepEqual(slices.crate_damaged, { x: 512, y: 0, w: 512, h: 512 });
  assert.deepEqual(slices.crate_reinforced, { x: 1024, y: 0, w: 512, h: 512 });

  // 4. selectCrateSpriteKey chooses intact at full/healthy HP, damaged below 50%, and reinforced for stronger/bonus crates
  assert.equal(selectCrateSpriteKey(1.0, false), 'crate_intact');
  assert.equal(selectCrateSpriteKey(0.5, false), 'crate_intact');
  assert.equal(selectCrateSpriteKey(0.49, false), 'crate_damaged');
  assert.equal(selectCrateSpriteKey(0.2, false), 'crate_damaged');
  assert.equal(selectCrateSpriteKey(1.0, true), 'crate_reinforced');
  assert.equal(selectCrateSpriteKey(0.6, true), 'crate_reinforced');
  assert.equal(selectCrateSpriteKey(0.4, true), 'crate_damaged');
});

test('All AI houses are repaired (stage 3..18), Bank & all buildings/houses have full-silhouette solid boxes with zero hiding behind roofs and clear [E] points', () => {
  const plots = generateCityHousePlots();
  const aiPlots = plots.slice(1);
  assert.equal(aiPlots.length, 33);

  // 1. Every AI neighbor house is repaired (Stage 3..18)
  for (const p of aiPlots) {
    assert.ok(p.stage >= 3 && p.stage <= 18, `Plot #${p.plotNumber} stage ${p.stage} must be repaired (3..18)`);
  }

  // 2. Central Bank full-silhouette collision box blocks upper facade/roof area (prevents hiding behind Bank)
  const bank = CONFIG.BUILDINGS.find((b) => b.id === 'bank');
  assert.ok(bank, 'Central Bank must exist in CONFIG.BUILDINGS');
  const bankRect = getBuildingCollisionRect(bank);
  // Point 60px above bank.y (behind the Bank's upper facade/dome) MUST be strictly inside solid collision rect
  const behindBankX = bank.x + bank.w * 0.5;
  const behindBankY = bank.y - 60;
  assert.ok(
    behindBankX > bankRect.x &&
      behindBankX < bankRect.x + bankRect.w &&
      behindBankY > bankRect.y &&
      behindBankY < bankRect.y + bankRect.h,
    `Behind-bank point (${behindBankX}, ${behindBankY}) must be blocked by bankRect ${JSON.stringify(bankRect)}`
  );

  // 3. Stage-aware house collision box expands for Stage 10+ yard, Stage 18+ metro stop, and tall roofs
  const r3 = getHouseCollisionRect(4730, 3575, 3);
  const r10 = getHouseCollisionRect(4730, 3575, 10);
  const r18 = getHouseCollisionRect(4730, 3575, 18);
  assert.ok(r10.x < r3.x, 'Stage 10+ yard must widen left collision bound');
  assert.ok(r10.y < r3.y, 'Stage 9+ second floor must raise top roof collision bound');
  assert.ok(r18.x + r18.w > r10.x + r10.w, 'Stage 18+ metro stop must widen right collision bound');
  assert.ok(r18.y < r10.y, 'Stage 17+ penthouse must raise top roof collision bound');

  // 4. Helper: distance from a point to a rect (must be >= 18px player radius so [E] points are never inside solid boxes)
  const distToRect = (px: number, py: number, r: { x: number; y: number; w: number; h: number }) => {
    const cx = Math.max(r.x, Math.min(px, r.x + r.w));
    const cy = Math.max(r.y, Math.min(py, r.y + r.h));
    return Math.hypot(px - cx, py - cy);
  };

  for (const b of CONFIG.BUILDINGS) {
    const rect = getBuildingCollisionRect(b, b.id === 'house' ? 20 : 0);
    const margin = distToRect(b.interactX, b.interactY, rect);
    assert.ok(
      margin >= 18,
      `Building ${b.id} interact point (${b.interactX},${b.interactY}) must be >=18px outside collision rect ${JSON.stringify(rect)} (got ${margin.toFixed(1)})`
    );
  }

  // 5. All 34 house plots have [E] interact points >= 18px outside their own solid collision box AND zero plot-vs-plot box overlap
  const plotRects = plots.map((p) => ({
    plotNumber: p.plotNumber,
    rect: getHouseCollisionRect(p.x + p.w * 0.5, p.y + p.h, p.isPlayerPlot ? 20 : p.stage),
    p,
  }));
  for (const item of plotRects) {
    const margin = distToRect(item.p.interactX, item.p.interactY, item.rect);
    assert.ok(
      margin >= 18,
      `Plot #${item.plotNumber} interact point must be >=18px outside its solid house field (got ${margin.toFixed(1)})`
    );
  }
  for (let i = 0; i < plotRects.length; i++) {
    for (let j = i + 1; j < plotRects.length; j++) {
      const a = plotRects[i].rect;
      const b = plotRects[j].rect;
      const overlaps = a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
      assert.equal(
        overlaps,
        false,
        `Plot #${plotRects[i].plotNumber} and Plot #${plotRects[j].plotNumber} solid fields must not overlap`
      );
    }
  }
});

test('2.5D Comic Combat Arenas (police, pyramid, school) have distinct non-city themes and drawCombatArena renders cleanly', () => {
  const police = getCombatArenaThemeSpec('police');
  const pyramid = getCombatArenaThemeSpec('pyramid');
  const school = getCombatArenaThemeSpec('school');

  // 1. Distinct floor materials, palettes, and front barriers (never city-square)
  assert.equal(police.floorMaterial, 'mosaic_tiles');
  assert.equal(pyramid.floorMaterial, 'sandstone_slabs');
  assert.equal(school.floorMaterial, 'gym_parquet');
  assert.equal(police.usesCitySquareAssets, false);
  assert.equal(pyramid.usesCitySquareAssets, false);
  assert.equal(school.usesCitySquareAssets, false);
  assert.equal(police.outlineColor, '#111118');
  assert.equal(pyramid.celShadowColor, '#1e1b38');
  assert.equal(police.frontBarrierStyle, 'translucent_police_guard');
  assert.equal(pyramid.frontBarrierStyle, 'low_sandstone_curb');
  assert.equal(school.frontBarrierStyle, 'low_gym_rail');
  assert.ok(police.backWallLandmarks.includes('broken_cell_bars'));
  assert.ok(pyramid.backWallLandmarks.includes('guardian_statues'));
  assert.ok(school.backWallLandmarks.includes('broken_basketball_hoop'));

  // 2. Smoke-test drawCombatArena, drawCombatArenaFrontBarrier, and drawCombatArenaProp across all 3 arenas
  const labels: string[] = [];
  const noop = () => {};
  const mockGrad = { addColorStop: noop };
  const mockCtx = {
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: (x: number, y: number) => {
      assert.ok(Number.isFinite(x) && Number.isFinite(y));
    },
    lineTo: (x: number, y: number) => {
      assert.ok(Number.isFinite(x) && Number.isFinite(y));
    },
    quadraticCurveTo: noop,
    fill: noop,
    stroke: noop,
    fillRect: (x: number, y: number, w: number, h: number) => {
      assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(w) && Number.isFinite(h));
    },
    strokeRect: noop,
    roundRect: noop,
    arc: noop,
    ellipse: noop,
    setLineDash: noop,
    fillText: (txt: string) => labels.push(txt),
    strokeText: noop,
    createLinearGradient: () => mockGrad,
    createRadialGradient: () => mockGrad,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineJoin: 'round',
    lineCap: 'butt',
    lineDashOffset: 0,
    globalAlpha: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
  } as unknown as CanvasRenderingContext2D;

  const renderer = new GameRenderer();
  assert.equal(typeof renderer.drawCombatArena, 'function');

  for (const mapId of ['police', 'pyramid', 'school'] as const) {
    const layout = buildCombatMapLayout(mapId);
    const fakeArena = {
      mapId,
      mapWidth: layout.width,
      mapHeight: layout.height,
    } as Parameters<typeof drawCombatArena>[1];

    // Top camera (sees north back wall) + center camera + bottom camera (sees front barrier)
    for (const camY of [180, layout.height * 0.5, layout.height - 120]) {
      const cam = {
        x: layout.width * 0.5,
        y: camY,
        viewLeft: 0,
        viewRight: layout.width,
        viewTop: camY - 400,
        viewBottom: camY + 400,
        highGfx: true,
      };
      renderer.drawCombatArena(mockCtx, fakeArena, cam, 3.25);
      drawCombatArenaFrontBarrier(mockCtx, fakeArena, cam, 3.25);
    }

    for (const ob of layout.obstacles) {
      drawCombatArenaProp(mockCtx, ob, mapId, 3.25, true);
    }
  }

  assert.ok(labels.includes('POLICE LINE'), 'Police arena must render POLICE LINE tape');
  assert.ok(labels.includes('ДЕЖУРНА ЧАСТ · 911'), 'Police back wall must render reception sign');
  assert.ok(labels.includes('ФИЗКУЛТУРЕН САЛОН'), 'School arena must render gym floor crest');
  assert.ok(labels.some((t) => t.includes('2+2=5')), 'School back wall must render green chalkboard scribbles');
});

test('Audit regression fixes: arena north-wall clamp, obstacle-free Police crates, and offset canvas mouse aiming', () => {
  // 1. North Back Wall playable Y clamp
  assert.equal(getArenaPlayableMinY('police'), 120);
  assert.equal(getArenaPlayableMinY('pyramid'), 120);
  assert.equal(getArenaPlayableMinY('school'), 120);
  assert.equal(getArenaPlayableMinY('clan_war'), 20);

  for (const mapId of ['police', 'pyramid', 'school'] as const) {
    const layout = buildCombatMapLayout(mapId);
    const minY = getArenaPlayableMinY(mapId);
    const clamped = resolveCircleVsObstacles(950, 30, 18, layout.obstacles, layout.width, layout.height, minY);
    assert.ok(clamped.y >= 138, `${mapId} actor must stop in front of North Back Wall (got y=${clamped.y})`);

    // 2. Zero crate-vs-obstacle clipping across all themed arenas
    for (let i = 0; i < layout.crateSpawns.length; i++) {
      const c = layout.crateSpawns[i];
      assert.ok(c.y >= minY + 18, `${mapId} crate #${i} must be below north back wall`);
      for (const ob of layout.obstacles) {
        const cx = Math.max(ob.x, Math.min(ob.x + ob.w, c.x));
        const cy = Math.max(ob.y, Math.min(ob.y + ob.h, c.y));
        const dist = Math.hypot(c.x - cx, c.y - cy);
        assert.ok(
          dist >= 24,
          `${mapId} crate #${i} (${c.x.toFixed(1)},${c.y.toFixed(1)}) must not clip into ${ob.id} (dist=${dist.toFixed(1)})`
        );
      }
    }

    // 3. All solo/duo bot spawns sit cleanly below the north back wall
    for (const mode of ['solo', 'duo'] as const) {
      const roster = buildCombatRoster(mode, layout, CONFIG.HEROES[0]);
      for (const b of roster.bots) {
        assert.ok(b.y >= 138, `${mapId}/${mode} bot ${b.id} must spawn below North Back Wall (got y=${b.y})`);
      }
    }
  }

  // 4. Canvas mouse aiming accounts for player-vs-camera offset near map edges
  const rect = { left: 0, top: 0, width: 1440, height: 900 };
  // Player is shifted 100 world px LEFT of camera (at 900px height, worldScale = 96/64 = 1.5 -> 150px left of center => screenX = 570)
  // Clicking directly to the RIGHT of the player at screenX = 650 (still LEFT of screen center 720!) must aim RIGHT (angle ~ 0), not LEFT (~ PI)!
  const angleOffset = computeCanvasAimAngle(650, 450, rect, 200, 500, 300, 500);
  assert.ok(Math.abs(angleOffset) < 0.01, `Aiming right of offset player must yield angle ~0 (got ${angleOffset})`);
});






