import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Backpack,
  Coins,
  Cpu,
  Crown,
  Eye,
  Heart,
  Mail,
  Moon,
  Pause,
  RotateCw,
  Settings,
  Sun,
  Swords,
  Trophy,
  User,
  Users,
  Utensils,
  WifiOff,
  Wrench,
  Zap,
} from 'lucide-react';
import { GameModals } from './components/GameModals';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { ShamabondLogo } from './components/ShamabondLogo';
import { TouchControls } from './components/TouchControls';
import { ASSETS } from './game/assets';
import { COMBAT_MODIFIERS, COMBAT_MODIFIER_LIST } from './game/combat';
import { CONFIG } from './game/config';
import { INPUT } from './game/input';
import { HudSnapshot, MAIN } from './game/main';
import { computeCanvasAimAngle } from './game/rules';
import { SOCIAL } from './game/social';
import { TUTORIAL } from './game/tutorial';

const formatClock = (seconds: number): string => {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [snap, setSnap] = useState<HudSnapshot>(() => MAIN.buildSnapshot());
  const [isPortrait, setIsPortrait] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false
  );

  // Mount isolated 60fps Canvas loop once
  useEffect(() => {
    const unsub = MAIN.subscribe(setSnap);
    let unmountCanvas = () => {};
    if (canvasRef.current) {
      unmountCanvas = MAIN.mount(canvasRef.current);
    }

    // Support ?autostart=1 (plus optional ?tp=x,y and ?hero=id) for automated visual verification
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        MAIN.enterCity(true);
        const heroParam = params.get('hero');
        if (heroParam) {
          const previewHero = CONFIG.HEROES.find((h) => h.id === heroParam);
          if (previewHero) {
            MAIN.sim.setHero(previewHero);
          }
        }
        const tpParam = params.get('tp');
        if (tpParam) {
          const parts = tpParam.split(',').map((v) => Number(v.trim()));
          if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
            MAIN.sim.player.x = parts[0];
            MAIN.sim.player.y = parts[1];
            MAIN.sim.cameraX = parts[0];
            MAIN.sim.cameraY = parts[1];
          }
        }
      }
    }

    return () => {
      unsub();
      unmountCanvas();
    };
  }, []);

  // Track Landscape vs Portrait orientation
  useEffect(() => {
    const onResize = () => {
      setIsPortrait(window.innerHeight > window.innerWidth);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  // Title Screen Enter/Space keyboard start handshake
  useEffect(() => {
    const onTitleKey = (e: KeyboardEvent) => {
      if (MAIN.screen !== 'title' || MAIN.activeModal) return;
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        MAIN.enterCity();
      }
    };
    window.addEventListener('keydown', onTitleKey);
    return () => window.removeEventListener('keydown', onTitleKey);
  }, []);

  const currentHpPct = Math.max(0, Math.min(100, (snap.hp / Math.max(1, snap.maxHp)) * 100));
  const [delayedHpPct, setDelayedHpPct] = useState<number>(100);

  // Streets of Rage 4 fighting-game delayed white damage trail bar
  useEffect(() => {
    if (currentHpPct >= delayedHpPct) {
      setDelayedHpPct(currentHpPct);
      return;
    }
    const timer = window.setTimeout(() => {
      setDelayedHpPct(currentHpPct);
    }, 240);
    return () => window.clearTimeout(timer);
  }, [currentHpPct, delayedHpPct]);

  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (MAIN.screen !== 'playing' || MAIN.activeModal) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const angle = computeCanvasAimAngle(
      e.clientX,
      e.clientY,
      rect,
      MAIN.sim.player.x,
      MAIN.sim.player.y,
      MAIN.sim.cameraX,
      MAIN.sim.cameraY
    );
    if (e.button === 0) {
      INPUT.triggerMouseAttack(angle);
    } else if (e.button === 2) {
      INPUT.triggerMouseSuper(angle);
    }
  };

  const tutorialBanner =
    snap.screen === 'playing' && snap.mode === 'city'
      ? TUTORIAL.getStepBanner(snap.tutorial)
      : null;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0d1015]">
      {/* Isolated 2.5D Comic Metropolis Canvas Surface */}
      <canvas
        ref={canvasRef}
        data-testid="game-canvas"
        onMouseDown={handleCanvasMouseDown}
        onContextMenu={(e) => e.preventDefault()}
        className="block h-full w-full"
      />

      {/* Offline Status Banner (PWA) */}
      <OfflineIndicator />

      {/* PNG / Asset Preloader Overlay (Progress Bar until ready) */}
      {!snap.preload.done && (
        <div
          data-testid="preloader-overlay"
          className="fixed inset-0 z-[110] flex flex-col items-center justify-center bg-[#0b0e14] p-6 text-center"
        >
          {ASSETS.getSpriteDataUrl('logo_shamabond') ? (
            <img
              src={ASSETS.getSpriteDataUrl('logo_shamabond')!}
              alt="SHAMABOND"
              className="mb-4 max-h-24 w-auto object-contain"
            />
          ) : (
            <ShamabondLogo />
          )}
          <div className="mt-5 w-full max-w-xs">
            <div className="h-3 w-full overflow-hidden rounded-full border-2 border-[#0b0e13] bg-slate-900">
              <div
                className="h-full bg-[#a3ff12] transition-all duration-150"
                style={{ width: `${snap.preload.percent}%` }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between font-mono-num text-xs font-bold text-slate-300">
              <span>{snap.preload.stageLabelBg}</span>
              <span className="text-[#a3ff12]">{snap.preload.percent}%</span>
            </div>
          </div>
        </div>
      )}

      {/* Portrait Orientation Lock Notice (Landscape Mobile Optimization) */}
      {isPortrait && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Завърти телефона хоризонтално"
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#0b0e14] p-8 text-center"
        >
          <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-[#a3ff12] bg-[#141a24] shadow-[0_6px_0_#07090d]">
            <RotateCw className="h-10 w-10 text-[#a3ff12]" />
          </div>
          <h1 className="font-display text-2xl text-white">
            Завърти телефона хоризонтално за игра
          </h1>
          <p className="mt-2 max-w-xs text-sm text-slate-400">
            SHAMABOND е оптимизирана за хоризонтален екран (Landscape) и плавни 60fps битки.
          </p>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TITLE SCREEN OVERLAY (Live Metropolis Camera Pan behind it)          */}
      {/* ==================================================================== */}
      {snap.screen === 'title' && !isPortrait && (
        <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between bg-gradient-to-b from-[#080a12]/80 via-[#0d1222]/32 to-[#070911]/86 p-4 sm:p-6 safe-top safe-bottom safe-x">
          {/* Top-Left Profile + Social Hub & Top-Right Resources + PWA + Settings */}
          <div className="pointer-events-auto flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {/* Profile Card (Ник#ID) */}
              <button
                type="button"
                data-testid="open-profile-btn"
                onClick={() => MAIN.openModal({ kind: 'profile' })}
                className="comic-panel flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-left transition-colors hover:border-[#a3ff12]"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-md border-2 border-[#a3ff12] bg-[#142318] text-[#a3ff12]">
                  <User className="h-4 w-4" />
                </div>
                <div>
                  <div className="font-display text-xs text-white">
                    {snap.social.clan ? `[${snap.social.clan.tag}] ` : ''}
                    {snap.social.nickname}
                    <span className="font-mono-num text-[#a3ff12]">{snap.social.tagId}</span>
                  </div>
                  <div className="flex items-center gap-2 font-mono-num text-[10px] font-bold">
                    <span className="text-[#facc15]">🏆 {snap.totalTrophies}</span>
                    <span className="text-slate-500">·</span>
                    <span className="text-amber-300">💰 {snap.profile.bag.coins}</span>
                  </div>
                </div>
              </button>

              {/* Social Hub Buttons: Поща/Бонус, Приятели, Клан, Класация */}
              <button
                type="button"
                data-testid="open-inbox-btn"
                onClick={() => MAIN.openModal({ kind: 'inbox' })}
                className="comic-btn relative flex h-10 items-center gap-1.5 rounded-lg bg-[#171d32] px-2.5 text-xs font-bold text-white hover:bg-[#222b47] whitespace-nowrap"
              >
                <Mail className="h-4 w-4 text-[#a3ff12]" />
                <span>Поща</span>
                {snap.unreadInboxCount > 0 && (
                  <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 font-mono-num text-[10px] font-extrabold text-white">
                    {snap.unreadInboxCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                data-testid="open-friends-btn"
                onClick={() => MAIN.openModal({ kind: 'friends' })}
                className="comic-btn flex h-10 items-center gap-1.5 rounded-lg bg-[#171d32] px-2.5 text-xs font-bold text-white hover:bg-[#222b47] whitespace-nowrap"
              >
                <Users className="h-4 w-4 text-cyan-400" />
                <span>
                  Приятели{SOCIAL.getPartyFriends().length > 0 ? ` (${1 + SOCIAL.getPartyFriends().length})` : ''}
                </span>
              </button>

              <button
                type="button"
                data-testid="open-clan-btn"
                onClick={() => MAIN.openModal({ kind: 'clan' })}
                className="comic-btn flex h-10 items-center gap-1.5 rounded-lg bg-[#171d32] px-2.5 text-xs font-bold text-white hover:bg-[#222b47] whitespace-nowrap"
              >
                <Crown className="h-4 w-4 text-[#facc15]" />
                <span>{snap.social.clan ? `[${snap.social.clan.tag}]` : 'Клан'}</span>
              </button>

              <button
                type="button"
                data-testid="open-leaderboard-btn"
                onClick={() => MAIN.openModal({ kind: 'leaderboard' })}
                className="comic-btn flex h-10 items-center gap-1.5 rounded-lg bg-[#171d32] px-2.5 text-xs font-bold text-white hover:bg-[#222b47] whitespace-nowrap"
              >
                <Trophy className="h-4 w-4 text-[#facc15]" />
                <span className="hidden md:inline">Класация</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className="comic-panel hidden items-center gap-2.5 rounded-lg px-3 py-2 font-mono-num text-[11px] font-bold xl:flex">
                <span className="text-orange-300">Д:{snap.profile.bag.wood}</span>
                <span className="text-rose-300">Т:{snap.profile.bag.bricks}</span>
                <span className="text-sky-300">М:{snap.profile.bag.metal}</span>
                <span className="text-[#a3ff12]">Ч:{snap.profile.bag.chips}</span>
              </div>

              <PWAInstallButton compact />

              <button
                type="button"
                onClick={() => MAIN.openModal({ kind: 'settings' })}
                aria-label="Настройки"
                className="comic-btn flex h-10 w-10 items-center justify-center rounded-lg bg-[#171d32] text-slate-100 hover:bg-[#222b47]"
              >
                <Settings className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Center Graffiti Emblem + Primary CTAs */}
          <div className="pointer-events-auto mx-auto flex w-full max-w-4xl flex-col items-center text-center">
            <ShamabondLogo />

            <div className="mt-3 text-xs font-extrabold tracking-wide text-slate-100 drop-shadow-[0_2px_0_#05060b]">
              Активен герой:{' '}
              <span className="text-[#a3ff12]">{snap.activeHero.nameBg}</span>
              <span className="mx-2 text-slate-400">·</span>
              Твоята Къща: <span className="text-cyan-300">Етап {snap.profile.house.stage}/20</span>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                data-start="true"
                onClick={(e) => {
                  e.currentTarget.blur();
                  MAIN.enterCity();
                }}
                className="comic-btn flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#a3ff12] px-8 py-3.5 font-display text-base tracking-wide text-[#090d12] hover:bg-[#b8ff42] whitespace-nowrap"
              >
                ВЛЕЗ В ГРАДА
              </button>

              <button
                type="button"
                data-testid="open-combat-lobby-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  MAIN.openCombatLobby();
                }}
                className="comic-btn flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#dc2626] px-6 py-3.5 font-display text-sm tracking-wide text-white hover:bg-[#ef4444] whitespace-nowrap"
              >
                <Swords className="h-4 w-4 shrink-0" />
                БОЙНИ РЕЖИМИ
              </button>

              <button
                type="button"
                onClick={() => MAIN.openModal({ kind: 'heroes' })}
                className="comic-btn flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#1a2238] px-6 py-3.5 font-display text-sm tracking-wide text-white hover:bg-[#25304d] whitespace-nowrap"
              >
                <Users className="h-4 w-4 shrink-0 text-[#a3ff12]" />
                ГЕРОИ
              </button>
            </div>
          </div>

          {/* Flat Bottom Control Hint */}
          <div className="text-center text-xs font-semibold text-slate-300/90 drop-shadow-[0_1px_0_#05060b]">
            WASD / Джойстик: Движение · ЛКМ / Space: Стрелба · ПКМ / Q: СУПЕР · E: Действие · F: Ховърборд · B: Раница · M: Карта · 1–6: Емоции
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* ACTIVE GAMEPLAY HUD (>= 85% clear viewport, world-matched comic UI)  */}
      {/* ==================================================================== */}
      {snap.screen === 'playing' && !isPortrait && (
        <>
          {/* 5-Phase Storm Pulsing Neon Vignette Overlay */}
          {snap.mode === 'arena' && snap.arena.playerInStorm && !snap.dead && (
            <div data-testid="storm-vignette-overlay" className="storm-vignette fixed inset-0 z-10" />
          )}

          {/* Top Perimeter Bar */}
          <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-start justify-between gap-2 p-3 safe-top safe-x">
            {/* Top-Left: Vitals (HP, Hunger), Ping Indicator & Backpack */}
            <div className="pointer-events-auto flex flex-col gap-1.5">
              <div className="comic-panel sor-skew flex items-center gap-3 rounded-lg px-3.5 py-2">
                <div className="sor-unskew">
                  <div className="flex items-center justify-between gap-3 text-[11px] font-bold">
                    <span className="font-display text-white">{snap.activeHero.nameBg}</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num text-[#facc15]">{snap.totalTrophies} 🏆</span>
                      {/* Subtle Ping Indicator (ms + 4 signal bars) */}
                      <span
                        data-testid="ping-indicator"
                        className="flex items-end gap-0.5 font-mono-num text-[10px]"
                        style={{ color: snap.ping.color }}
                        title={`Пинг: ${snap.ping.ms} ms`}
                      >
                        <span className="mr-0.5">{snap.ping.ms}ms</span>
                        {[1, 2, 3, 4].map((b) => (
                          <span
                            key={b}
                            className="inline-block w-[3px] rounded-sm"
                            style={{
                              height: `${4 + b * 2}px`,
                              backgroundColor: b <= snap.ping.bars ? snap.ping.color : '#334155',
                            }}
                          />
                        ))}
                      </span>
                    </div>
                  </div>

                  {/* HP Bar with Streets of Rage 4 Delayed White Damage Trail */}
                  <div className="mt-1 flex items-center gap-1.5">
                    <Heart className={`h-3.5 w-3.5 ${currentHpPct < 25 ? 'text-rose-500 animate-pulse' : 'text-emerald-400'}`} />
                    <div className="relative h-3 w-32 overflow-hidden rounded-sm border-2 border-[#0a0a0f] bg-slate-950">
                      {/* Delayed white damage trail bar */}
                      <div
                        data-testid="hp-trail-bar"
                        className="absolute inset-y-0 left-0 bg-white/90 transition-all duration-500 ease-out"
                        style={{ width: `${delayedHpPct}%` }}
                      />
                      {/* Active HP fill */}
                      <div
                        className={`relative h-full transition-all duration-100 ${
                          currentHpPct < 25
                            ? 'bg-rose-500'
                            : currentHpPct < 55
                              ? 'bg-amber-400'
                              : 'bg-emerald-500'
                        }`}
                        style={{ width: `${currentHpPct}%` }}
                      />
                    </div>
                    <span className="font-mono-num text-[11px] font-bold text-white">
                      {snap.hp}/{snap.maxHp}
                    </span>
                  </div>

                  {/* Hunger Bar (City only; disabled in Battle Arena) */}
                  {snap.mode === 'city' ? (
                    <div className="mt-1 flex items-center gap-1.5">
                      <Utensils
                        className={`h-3.5 w-3.5 ${
                          snap.hunger <= 15 ? 'text-red-400' : 'text-amber-400'
                        }`}
                      />
                      <div className="h-2.5 w-28 overflow-hidden rounded-sm border border-black bg-slate-900">
                        <div
                          className={`h-full ${
                            snap.hunger <= 15 ? 'bg-red-500' : 'bg-amber-400'
                          }`}
                          style={{ width: `${snap.hunger}%` }}
                        />
                      </div>
                      <span
                        className={`font-mono-num text-[11px] font-bold ${
                          snap.hunger === 0 ? 'text-red-400' : 'text-amber-200'
                        }`}
                      >
                        {snap.hunger}%
                      </span>
                      {snap.profile.bag.food > 0 && (
                        <button
                          type="button"
                          tabIndex={-1}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            MAIN.eatStreetFood();
                          }}
                          className="ml-1 rounded bg-amber-500 px-1.5 py-0.5 text-[10px] font-extrabold text-slate-950 hover:bg-amber-400 whitespace-nowrap"
                        >
                          Хапни ({snap.profile.bag.food})
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono-num text-[11px] font-bold">
                      <span className="text-slate-300">Елиминации: {snap.arena.kills}</span>
                      {(snap.arena.combatMode === 'solo' || snap.arena.combatMode === 'duo') && (
                        <span className="flex items-center gap-0.5 text-[#a3ff12]">
                          <Zap className="h-3 w-3" />
                          {snap.arena.playerSparks} Искри (+{snap.arena.playerSparks * 10}%)
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Compact Backpack Resource Line + Backpack Modal Button (City) */}
              {snap.mode === 'city' && (
                <div className="flex items-center gap-1.5">
                  <div className="comic-panel flex items-center gap-2.5 rounded-lg px-3 py-1 font-mono-num text-[11px] font-bold">
                    <span className="flex items-center gap-1 text-[#facc15]">
                      <Coins className="h-3.5 w-3.5" />
                      {snap.profile.bag.coins}
                    </span>
                    <span className="text-orange-300">Д:{snap.profile.bag.wood}</span>
                    <span className="text-rose-300">Т:{snap.profile.bag.bricks}</span>
                    <span className="text-sky-300">М:{snap.profile.bag.metal}</span>
                    <span className="flex items-center gap-0.5 text-[#a3ff12]">
                      <Cpu className="h-3 w-3" />
                      {snap.profile.bag.chips}
                    </span>
                  </div>
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid="open-backpack-btn"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      MAIN.openModal({ kind: 'backpack' });
                    }}
                    className="comic-btn flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-extrabold text-slate-950 hover:bg-amber-400 whitespace-nowrap"
                  >
                    <Backpack className="h-3.5 w-3.5" />
                    Раница
                  </button>
                </div>
              )}
            </div>

            {/* Top-Center: Day/Night Cycle + Population Debug Bar + Active Operation/Mission/Event/Tutorial */}
            <div className="pointer-events-auto flex max-w-3xl flex-col items-center gap-1.5">
              {snap.mode === 'city' && (
                <div className="comic-panel sor-skew rounded-lg px-3.5 py-1.5 text-xs font-bold">
                  <div className="sor-unskew flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1">
                  <div className="flex items-center gap-1.5">
                    {snap.isNight ? (
                      <Moon className="h-4 w-4 text-[#a3ff12]" />
                    ) : (
                      <Sun className="h-4 w-4 text-amber-400" />
                    )}
                    <span className={snap.isNight ? 'text-[#a3ff12]' : 'text-white'}>
                      {snap.dayNightLabelBg}
                    </span>
                    <span className="font-mono-num text-slate-300">
                      {formatClock(snap.dayNightRemaining)}
                    </span>
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        MAIN.toggleDayNight();
                      }}
                      className="rounded border border-slate-600 bg-slate-800 px-2 py-0.5 text-[11px] font-bold text-slate-200 hover:bg-slate-700 whitespace-nowrap"
                    >
                      Смени Ден/Нощ
                    </button>
                  </div>

                  <span className="hidden text-slate-600 sm:inline">|</span>

                  <div className="flex items-center gap-1 text-[11px]">
                    <span className="text-slate-300 whitespace-nowrap">Популация:</span>
                    {CONFIG.POPULATION_PRESETS.map((pop) => (
                      <button
                        key={pop}
                        type="button"
                        tabIndex={-1}
                        data-testid={`pop-btn-${pop}`}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          MAIN.setPopulation(pop);
                        }}
                        className={`rounded border px-2 py-0.5 font-mono-num text-[11px] font-extrabold whitespace-nowrap transition-colors ${
                          snap.population === pop
                            ? 'border-[#a3ff12] bg-[#a3ff12] text-[#090d12]'
                            : 'border-slate-600 bg-slate-800 text-slate-200 hover:bg-slate-700'
                        }`}
                      >
                        {pop}
                      </button>
                    ))}
                    <span className="hidden font-mono-num text-[10px] text-slate-400 md:inline">
                      ({snap.unlockedPlotsCount} парцела)
                    </span>
                  </div>
                  </div>
                </div>
              )}

              {/* COMBAT v2 Top-Center Arena Scoreboard & Active Modifier Strip */}
              {snap.mode === 'arena' && (
                <div className="comic-panel flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-lg border-[#a3ff12]/80 px-4 py-1.5 text-xs font-bold">
                  <span
                    data-testid="arena-mode-counter"
                    className="font-display text-sm tracking-wide text-[#a3ff12]"
                  >
                    {snap.arena.combatMode === 'solo' &&
                      `ОЦЕЛЕЛИ: ${snap.arena.aliveCount}/${snap.arena.totalCombatants}`}
                    {snap.arena.combatMode === 'duo' &&
                      `ОТБОРИ: ${snap.arena.teamsAlive}/${snap.arena.totalTeams}`}
                    {snap.arena.combatMode === 'team3v3' &&
                      `3v3: ${snap.arena.blueScore} — ${snap.arena.redScore}`}
                    {snap.arena.combatMode === 'clan12v12' &&
                      `КЛАН 12v12: ${snap.arena.blueScore} — ${snap.arena.redScore}`}
                  </span>

                  <span className="text-slate-600">|</span>

                  <span className="font-mono-num text-[11px] text-white">
                    {snap.arena.mapNameBg}
                  </span>

                  {snap.arena.combatMode === 'duo' && (
                    <>
                      <span className="text-slate-600">|</span>
                      <span
                        className={`font-mono-num text-[11px] ${
                          snap.arena.allyAlive ? 'text-sky-400' : 'text-red-400'
                        }`}
                      >
                        Партньор: {snap.arena.allyAlive ? 'ЖИВ' : 'ПОВАЛЕН'}
                      </span>
                    </>
                  )}

                  {(snap.arena.combatMode === 'team3v3' || snap.arena.combatMode === 'clan12v12') && (
                    <>
                      <span className="text-slate-600">|</span>
                      <span className="font-mono-num text-[11px] text-slate-300">
                        Цел: {snap.arena.killTarget}
                      </span>
                    </>
                  )}

                  {snap.arena.modifierId && (
                    <>
                      <span className="text-slate-600">|</span>
                      <span
                        className="font-mono-num text-[11px] font-extrabold"
                        style={{ color: COMBAT_MODIFIERS[snap.arena.modifierId].accentColor }}
                      >
                        {COMBAT_MODIFIERS[snap.arena.modifierId].nameBg}
                      </span>
                    </>
                  )}
                </div>
              )}

              {/* 5-Phase Storm Warning Banner ("В БУРЯТА! (-X%/сек)") */}
              {snap.mode === 'arena' && snap.arena.playerInStorm && !snap.dead && (
                <div
                  data-testid="in-storm-banner"
                  className="comic-panel flex animate-pulse items-center gap-2 rounded-lg border-red-500 bg-red-950/90 px-4 py-1.5 font-display text-xs text-red-200"
                >
                  <AlertTriangle className="h-4 w-4 text-[#a3ff12]" />
                  <span>
                    В БУРЯТА! (-{snap.arena.stormPctPerSec}%/сек) · Фаза {snap.arena.stormPhase}/5
                  </span>
                </div>
              )}

              {/* Active Expansion Big Operation Banner */}
              {snap.activeOperation && (
                <div
                  data-testid="active-operation-banner"
                  className="comic-panel w-full rounded-lg border-cyan-400 px-3.5 py-2 text-center"
                >
                  <div className="flex flex-wrap items-center justify-center gap-2 font-display text-xs text-cyan-300">
                    <span>{snap.activeOperation.titleBg}</span>
                    <span className="font-mono-num text-[#a3ff12]">
                      Фаза {snap.activeOperation.phaseIndex + 1}/3
                    </span>
                    <span className="font-mono-num text-white">
                      ({Math.ceil(snap.activeOperation.timer)}с)
                    </span>
                    {snap.activeOperation.coopAiAllies && (
                      <span className="font-mono-num text-[10px] text-emerald-300">
                        · 6 AI съюзници
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-200">
                    {snap.activeOperation.phaseTextBg}
                  </p>
                </div>
              )}

              {/* Active Dynamic City Event Banner */}
              {snap.activeEvent && (
                <div className="comic-panel w-full rounded-lg border-[#facc15] px-3.5 py-2 text-center">
                  <div className="flex items-center justify-center gap-2 font-display text-xs text-[#facc15]">
                    <span>{snap.activeEvent.titleBg}</span>
                    <span className="font-mono-num">({Math.ceil(snap.activeEvent.timer)}с)</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-200">{snap.activeEvent.descBg}</p>
                </div>
              )}

              {/* Active City Mission Banner */}
              {snap.activeMission && (
                <div className="comic-panel w-full rounded-lg border-orange-400 px-3.5 py-2 text-center">
                  <div className="flex items-center justify-center gap-2 font-display text-xs text-orange-300">
                    <span>{snap.activeMission.titleBg}</span>
                    <span className="font-mono-num">
                      ({Math.ceil(snap.activeMission.timer)}с · Цели: {snap.activeMission.remainingTargets})
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-200">
                    {snap.activeMission.objectiveBg}
                  </p>
                </div>
              )}

              {/* 4-Step Onboarding & Step 4 Automated Camera Tour Banner */}
              {tutorialBanner && !snap.activeMission && !snap.activeEvent && !snap.activeOperation && (
                <div className="comic-panel w-full rounded-lg border-[#a3ff12] px-3.5 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num text-[10px] font-bold text-[#a3ff12]">
                      {tutorialBanner.stepLabelBg}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {tutorialBanner.isCameraTour && (
                        <button
                          type="button"
                          tabIndex={-1}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            MAIN.nextTourStop();
                          }}
                          className="rounded bg-[#a3ff12] px-2 py-0.5 text-[11px] font-extrabold text-[#090d12] whitespace-nowrap"
                        >
                          Следваща
                        </button>
                      )}
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          MAIN.skipTutorial();
                        }}
                        className="rounded bg-slate-800 px-2 py-0.5 text-[11px] font-bold text-slate-300 hover:bg-slate-700 whitespace-nowrap"
                      >
                        Пропусни
                      </button>
                    </div>
                  </div>
                  <div className="font-display text-xs text-white">{tutorialBanner.titleBg}</div>
                  <p className="mt-0.5 text-[11px] text-slate-300">{tutorialBanner.instructionBg}</p>
                </div>
              )}
            </div>

            {/* Top-Right: Compact Square Utility Controls (above Canvas Minimap) */}
            <div className="pointer-events-auto flex items-center gap-2">
              {snap.mode === 'city' && (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    MAIN.openModal({ kind: 'heroes' });
                  }}
                  aria-label="Герои"
                  className="comic-btn flex h-10 items-center gap-1.5 rounded-lg bg-[#161c26] px-2.5 text-xs font-bold text-white hover:bg-slate-700 whitespace-nowrap"
                >
                  <Users className="h-4 w-4 text-[#a3ff12]" />
                  <span className="hidden sm:inline">Герои</span>
                </button>
              )}

              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  MAIN.openModal({ kind: 'settings' });
                }}
                aria-label="Настройки"
                className="comic-btn flex h-10 w-10 items-center justify-center rounded-lg bg-[#161c26] text-slate-100 hover:bg-slate-700"
              >
                <Settings className="h-4 w-4" />
              </button>

              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  MAIN.togglePause();
                }}
                aria-label="Пауза / Изход"
                className="comic-btn flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#161c26] px-2.5 text-xs font-bold text-slate-100 hover:bg-slate-700 whitespace-nowrap"
              >
                <Pause className="h-4 w-4" />
                {snap.mode === 'arena' && <span className="hidden sm:inline">Пауза / Изход</span>}
              </button>
            </div>
          </div>

          {/* Arena Kill Feed (Top-Right below Minimap, 3 latest eliminations, 4s auto-fade) */}
          {snap.mode === 'arena' && snap.arena.killFeed.length > 0 && (
            <div
              data-testid="kill-feed"
              className="pointer-events-none fixed right-4 top-[192px] z-20 flex flex-col items-end gap-1"
            >
              {snap.arena.killFeed.slice(0, 3).map((kf) => (
                <div
                  key={kf.id}
                  className="rounded border border-slate-700/80 bg-[#0d121a]/90 px-2.5 py-1 text-[11px] font-bold shadow"
                >
                  <span className={kf.isPlayerKiller ? 'text-[#a3ff12]' : 'text-sky-300'}>
                    {kf.killerName}
                  </span>
                  <span className="mx-1 text-slate-400">
                    {kf.killerName === 'БУРЯ' ? '⚡' : '⚔️'}
                  </span>
                  <span className={kf.isPlayerVictim ? 'text-red-400 underline' : 'text-red-300'}>
                    {kf.victimName}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* 3-2-1-СТАРТ! Pre-Match Center Countdown Overlay */}
          {snap.mode === 'arena' && (snap.arena.startCountdown > 0 || snap.arena.startBannerTimer > 0) && (
            <div
              data-testid="arena-countdown-overlay"
              className="pointer-events-none fixed inset-0 z-30 flex items-start justify-center pt-20"
            >
              <div className="comic-panel rounded-2xl border-[#a3ff12] bg-[#0b0f17]/90 px-9 py-4 text-center">
                <div className="font-display text-5xl tracking-wider text-[#a3ff12] drop-shadow">
                  {snap.arena.startCountdown > 0
                    ? Math.ceil(snap.arena.startCountdown)
                    : 'СТАРТ!'}
                </div>
                <div className="mt-1 text-xs font-bold text-slate-200">
                  {snap.arena.startCountdown > 0
                    ? 'Приготви се за битка!'
                    : 'Успех в арената!'}
                </div>
              </div>
            </div>
          )}

          {/* Spectator Mode Bottom Bar (Solo / Duo after elimination) */}
          {snap.mode === 'arena' && snap.arena.spectating && (
            <div
              data-testid="spectator-banner"
              className="fixed bottom-6 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-xl border-2 border-sky-400 bg-[#0d1420]/95 px-4 py-2.5 shadow-xl"
            >
              <Eye className="h-5 w-5 text-sky-400" />
              <div className="text-left">
                <div className="font-display text-xs text-sky-300">РЕЖИМ НАБЛЮДАТЕЛ</div>
                <div className="text-xs font-bold text-white">
                  Наблюдаваш: {snap.arena.spectateTargetName}
                </div>
              </div>
              <button
                type="button"
                data-testid="spectator-lobby-btn"
                onClick={() => MAIN.leaveSpectatorToLobby()}
                className="comic-btn rounded-lg bg-[#a3ff12] px-3.5 py-2 font-display text-xs text-[#090d12] whitespace-nowrap"
              >
                КЪМ ЛОБИТО
              </button>
            </div>
          )}

          {/* Clickable Overlay aligned directly over Canvas Minimap (opens Full City Map) */}
          {snap.mode === 'city' && !snap.cctvActive && !snap.activeModal && !snap.dead && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="minimap-open-btn"
              aria-label="Пълна карта на града"
              title="Отвори Пълната Карта на Града [M]"
              onClick={(e) => {
                e.currentTarget.blur();
                MAIN.openFullMap();
              }}
              className="fixed right-4 top-[62px] z-20 h-[122px] w-[156px] cursor-pointer rounded-md border border-transparent transition-colors hover:border-[#a3ff12]/80 focus:outline-none"
            />
          )}

          {/* CCTV Exit Control Bar */}
          {snap.cctvActive && (
            <div className="fixed bottom-6 left-1/2 z-30 -translate-x-1/2">
              <button
                type="button"
                onClick={() => MAIN.toggleCctv(false)}
                className="comic-btn rounded-lg bg-red-600 px-5 py-2.5 font-display text-xs text-white hover:bg-red-500"
              >
                ИЗХОД ОТ CCTV КАМЕРА [ESC]
              </button>
            </div>
          )}

          {/* City 5-Second Respawn Countdown Overlay */}
          {snap.dead && snap.mode === 'city' && (
            <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4">
              <div className="comic-panel max-w-sm rounded-xl p-6 text-center">
                <Wrench className="mx-auto mb-2 h-9 w-9 text-red-400" />
                <h2 className="font-display text-xl text-red-400">ПОВАЛЕН В ГРАДА!</h2>
                <p className="mt-1 text-xs text-slate-300">
                  Изгуби 30% от неприбраните ресурси в раницата. Личният Сейф остава 100% защитен.
                </p>
                <div className="mt-4 font-display text-3xl text-[#a3ff12]">
                  {snap.respawnTimer}с
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  Съживяване пред Твоята Къща...
                </p>
              </div>
            </div>
          )}

          {/* Arena Respawn (3v3 / 12v12) & Duo Revive (12s) Countdown Overlay */}
          {snap.dead && snap.mode === 'arena' && snap.respawnTimer > 0 && (
            <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center p-4">
              <div className="comic-panel max-w-sm rounded-xl border-sky-400 p-5 text-center">
                <Swords className="mx-auto mb-2 h-8 w-8 text-sky-400" />
                <h2 className="font-display text-lg text-white">
                  {snap.arena.combatMode === 'duo'
                    ? 'ПОВАЛЕН — ПАРТНЬОРЪТ ТЕ СЪЖИВЯВА!'
                    : 'РЕСПАУН В СИНЯТА БАЗА'}
                </h2>
                <div className="mt-2 font-display text-3xl text-[#a3ff12]">
                  {snap.respawnTimer}с
                </div>
                <p className="mt-1 text-xs text-slate-300">
                  {snap.arena.combatMode === 'duo'
                    ? 'Ако твоят син съотборник оцелее, връщаш се директно до него!'
                    : 'Подготви се за следващата атака.'}
                </p>
              </div>
            </div>
          )}

          {/* 2-Second Pre-Match Modifier Roulette Overlay (Battle Royale Solo & Duo) */}
          {snap.mode === 'arena' &&
            snap.arena.rouletteTimer > 0 &&
            snap.arena.modifierId && (() => {
              const isSpinning = snap.arena.rouletteTimer > 0.75;
              const spinIdx = Math.floor(snap.arena.rouletteTimer * 10) % COMBAT_MODIFIER_LIST.length;
              const shownMod = isSpinning
                ? COMBAT_MODIFIER_LIST[spinIdx]
                : COMBAT_MODIFIERS[snap.arena.modifierId];
              return (
                <div
                  data-testid="modifier-roulette-overlay"
                  className="pointer-events-none fixed inset-x-0 top-20 z-40 flex justify-center px-4"
                >
                  <div className="comic-panel w-full max-w-md rounded-xl border-[#a3ff12] bg-[#0f1520]/95 p-4 text-center">
                    <div className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-slate-300">
                      {isSpinning
                        ? 'РУЛЕТКА ЗА МОДИФИКАТОР...'
                        : 'АКТИВЕН МОДИФИКАТОР ЗА РУНДА!'}
                    </div>
                    <div
                      className="mt-1 font-display text-xl"
                      style={{ color: shownMod.accentColor }}
                    >
                      {shownMod.nameBg}
                    </div>
                    <p className="mt-1 text-xs text-slate-200">{shownMod.descBg}</p>
                    <div className="mt-2 font-mono-num text-xs font-extrabold text-[#a3ff12]">
                      Битката започва след {snap.arena.rouletteTimer.toFixed(1)}с
                    </div>
                  </div>
                </div>
              );
            })()}

          {/* Subtle Toast Feed (bottom-center above controls) */}
          {snap.toasts.length > 0 && (
            <div className="pointer-events-none fixed bottom-24 left-1/2 z-30 flex -translate-x-1/2 flex-col items-center gap-1.5">
              {snap.toasts.map((t) => (
                <div
                  key={t.id}
                  className={`rounded-md border px-3.5 py-1.5 text-xs font-bold shadow-md ${
                    t.tone === 'event'
                      ? 'border-[#facc15] bg-[#1f1a0d]/95 text-[#facc15]'
                      : t.tone === 'warn'
                      ? 'border-red-500 bg-[#221014]/95 text-red-200'
                      : t.tone === 'success'
                      ? 'border-[#4ade80] bg-[#0f2117]/95 text-[#a3ff12]'
                      : 'border-slate-600 bg-[#12161f]/95 text-slate-100'
                  }`}
                >
                  {t.text}
                </div>
              ))}
            </div>
          )}

          {/* Touch Joystick & Action Buttons */}
          {!snap.dead && !snap.activeModal && (
            <TouchControls
              superCharge={snap.superCharge}
              hunger={snap.hunger}
              hoverboard={snap.hoverboard}
              mode={snap.mode}
              interactHint={snap.nearbyInteractHintBg}
              cctvActive={snap.cctvActive}
            />
          )}
        </>
      )}

      {/* Network Reconnect Overlay (30s countdown + Bot Takeover in Duo/3v3) */}
      {snap.network.disconnected && (
        <div
          data-testid="reconnect-overlay"
          className="fixed inset-0 z-[85] flex items-center justify-center bg-black/80 p-4"
        >
          <div className="comic-panel max-w-sm rounded-xl border-amber-400 p-6 text-center">
            <WifiOff className="mx-auto mb-2 h-10 w-10 animate-pulse text-amber-400" />
            <h2 className="font-display text-lg text-amber-300">
              Връзката прекъсна — Пресвързване ({snap.network.reconnectTimer} сек)...
            </h2>
            <p className="mt-2 text-xs text-slate-300">
              {snap.mode === 'arena' &&
              (snap.arena.combatMode === 'duo' || snap.arena.combatMode === 'team3v3')
                ? 'AI бот временно пое управлението на твоя герой, за да не оставяш отбора си сам!'
                : 'Опитваме автоматично възстановяване на връзката със сървъра.'}
            </p>
            <button
              type="button"
              data-testid="reconnect-now-btn"
              onClick={() => MAIN.reconnectNow()}
              className="comic-btn mt-4 w-full rounded-lg bg-[#a3ff12] py-2.5 font-display text-xs text-[#090d12]"
            >
              ПРЕСВЪРЖИ СЕГА
            </button>
          </div>
        </div>
      )}

      {/* Modals (Settings, Heroes, 20-Stage House, Social, Matchmaking, Buildings, Pause, Arena Results) */}
      {!isPortrait && <GameModals snap={snap} />}
    </div>
  );
}
