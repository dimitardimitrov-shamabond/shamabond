import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Ban,
  Camera,
  Check,
  Cloud,
  Coins,
  Copy,
  Cpu,
  Flag,
  Flame,
  Hammer,
  Home,
  Lock,
  Map as MapIcon,
  RotateCcw,
  Shield,
  Sliders,
  Sparkles,
  Store,
  Swords,
  TrainFront,
  Trash2,
  Trophy,
  Users,
  Utensils,
  Volume2,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import { ASSETS } from '../game/assets';
import { AUDIO } from '../game/audio';
import {
  COMBAT_MAPS,
  COMBAT_MODE_LIST,
  COMBAT_MODES,
  CombatMapChoice,
  CombatModeId,
} from '../game/combat';
import { CONFIG, HeroClassId, HeroDef, ResourceBag } from '../game/config';
import { HOUSE, HOUSE_STAGES, HOUSE_STYLE_CHOICES, StyleSlotId } from '../game/house';
import { HudSnapshot, MAIN } from '../game/main';
import {
  canAccessPrivateHouseDevice,
  canAfford,
  HousePlotDef,
  isHeroUnlocked,
} from '../game/rules';
import { HousePrivacy, SOCIAL } from '../game/social';
import { PWAInstallButton } from './PWAInstallButton';
import {
  BackpackModal,
  ClanModal,
  FriendsPartyModal,
  InboxDailyModal,
  LeaderboardModal,
  MatchQueueModal,
  ProfileModal,
} from './SocialModals';

interface GameModalsProps {
  snap: HudSnapshot;
}

const formatCost = (cost: Partial<ResourceBag>): string => {
  const parts: string[] = [];
  if (cost.coins) parts.push(`${cost.coins} Монети`);
  if (cost.wood) parts.push(`${cost.wood} Дъски`);
  if (cost.bricks) parts.push(`${cost.bricks} Тухли`);
  if (cost.metal) parts.push(`${cost.metal} Метал`);
  if (cost.chips) parts.push(`${cost.chips} Чипа`);
  if (cost.barter) parts.push(`${cost.barter} Бартер`);
  return parts.join(' · ');
};

// Comic Sprite / Inline SVG Portrait for each playable hero
const HeroPortrait: React.FC<{ hero: HeroDef }> = ({ hero }) => {
  const spriteUrl = ASSETS.getSpriteDataUrl(`hero_${hero.id}`);
  if (spriteUrl) {
    return (
      <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border-2 border-[#0b0e13] bg-[#18202c] p-0.5">
        <img
          src={spriteUrl}
          alt={hero.nameBg}
          className="h-full w-full object-contain object-top"
        />
      </div>
    );
  }
  return (
    <svg viewBox="0 0 64 64" className="h-14 w-14 shrink-0 rounded-lg border-2 border-[#0b0e13] bg-[#161c26]">
      <rect width="64" height="64" fill="#18202c" />
      <circle cx="32" cy="54" r="18" fill={hero.palette.secondary} stroke="#0b0e13" strokeWidth="2" />
      {hero.id === 'bubble_cube' && (
        <>
          <rect x="16" y="14" width="32" height="30" rx="6" fill="#facc15" stroke="#0b0e13" strokeWidth="2" />
          <rect x="18" y="12" width="12" height="7" fill="#38bdf8" stroke="#0b0e13" strokeWidth="1.5" />
          <rect x="34" y="12" width="12" height="7" fill="#38bdf8" stroke="#0b0e13" strokeWidth="1.5" />
          <circle cx="26" cy="28" r="5" fill="#fff" stroke="#0b0e13" strokeWidth="1.5" />
          <circle cx="38" cy="28" r="5" fill="#fff" stroke="#0b0e13" strokeWidth="1.5" />
          <circle cx="27" cy="28" r="2.5" fill="#2563eb" />
          <circle cx="39" cy="28" r="2.5" fill="#2563eb" />
          <polygon points="32,44 28,53 32,57 36,53" fill="#ef4444" stroke="#0b0e13" strokeWidth="1.5" />
        </>
      )}
      {hero.id === 'kaio_sai' && (
        <>
          <circle cx="32" cy="30" r="12" fill="#f1c29b" stroke="#0b0e13" strokeWidth="2" />
          <polygon points="18,28 13,14 26,20 30,8 37,19 48,11 45,25 51,29 20,29" fill="#0f172a" stroke="#0b0e13" strokeWidth="1.5" />
          <rect x="20" y="42" width="24" height="16" rx="4" fill="#f97316" stroke="#0b0e13" strokeWidth="2" />
        </>
      )}
      {hero.id === 'web_street' && (
        <>
          <circle cx="32" cy="28" r="13" fill="#dc2626" stroke="#0b0e13" strokeWidth="2" />
          <polygon points="22,27 30,29 24,33" fill="#fff" stroke="#0b0e13" strokeWidth="1.2" />
          <polygon points="42,27 34,29 40,33" fill="#fff" stroke="#0b0e13" strokeWidth="1.2" />
          <rect x="19" y="42" width="26" height="16" rx="4" fill="#18181b" stroke="#0b0e13" strokeWidth="2" />
        </>
      )}
      {hero.id === 'dark_knight_x' && (
        <>
          <polygon points="21,23 19,9 27,18" fill="#1e293b" stroke="#0b0e13" strokeWidth="1.5" />
          <polygon points="43,23 45,9 37,18" fill="#1e293b" stroke="#0b0e13" strokeWidth="1.5" />
          <circle cx="32" cy="29" r="13" fill="#1e293b" stroke="#0b0e13" strokeWidth="2" />
          <rect x="25" y="34" width="14" height="7" fill="#e2bfa3" />
          <rect x="24" y="27" width="5" height="2.5" fill="#fff" />
          <rect x="35" y="27" width="5" height="2.5" fill="#fff" />
        </>
      )}
      {hero.id === 'grog_ogre' && (
        <>
          <polygon points="18,24 11,19 14,29" fill="#65a30d" stroke="#0b0e13" strokeWidth="1.5" />
          <polygon points="46,24 53,19 50,29" fill="#65a30d" stroke="#0b0e13" strokeWidth="1.5" />
          <rect x="18" y="16" width="28" height="26" rx="8" fill="#65a30d" stroke="#0b0e13" strokeWidth="2" />
          <rect x="24" y="25" width="4" height="4" fill="#0b0e13" />
          <rect x="36" y="25" width="4" height="4" fill="#0b0e13" />
          <rect x="15" y="42" width="34" height="18" rx="5" fill="#78350f" stroke="#0b0e13" strokeWidth="2" />
        </>
      )}
      {![
        'bubble_cube',
        'kaio_sai',
        'web_street',
        'dark_knight_x',
        'grog_ogre',
      ].includes(hero.id) && (
        <>
          <rect
            x={hero.classId === 'tank' ? 14 : 18}
            y="41"
            width={hero.classId === 'tank' ? 36 : 28}
            height="19"
            rx="5"
            fill={hero.palette.primary}
            stroke="#0b0e13"
            strokeWidth="2"
          />
          <rect
            x="27"
            y="42"
            width="10"
            height="17"
            fill={hero.palette.secondary}
            stroke="#0b0e13"
            strokeWidth="1.4"
          />
          <circle
            cx="32"
            cy="28"
            r="12"
            fill={hero.palette.skin}
            stroke="#0b0e13"
            strokeWidth="2"
          />
          <path
            d="M20,25 A12,12 0 0,1 44,25 Z"
            fill={hero.palette.primary}
            stroke="#0b0e13"
            strokeWidth="2"
          />
          {hero.classId === 'shooter' || hero.classId === 'speedster' ? (
            <rect
              x="22"
              y="24"
              width="20"
              height="6"
              rx="2"
              fill={hero.palette.accent}
              stroke="#0b0e13"
              strokeWidth="1.5"
            />
          ) : (
            <>
              <rect x="24" y="25" width="5" height="4.5" fill="#fff" stroke="#0b0e13" strokeWidth="1.2" />
              <rect x="35" y="25" width="5" height="4.5" fill="#fff" stroke="#0b0e13" strokeWidth="1.2" />
              <rect x="26" y="26.5" width="2.2" height="2.2" fill="#0b0e13" />
              <rect x="37" y="26.5" width="2.2" height="2.2" fill="#0b0e13" />
            </>
          )}
        </>
      )}
    </svg>
  );
};

// ----------------------------------------------------------------------------
// 3-SECOND NEON CIRCUIT MINI-GAME (Neon Maintenance Tower Mission)
// ----------------------------------------------------------------------------
const NeonCircuitMiniGame: React.FC = () => {
  const [timeLeft, setTimeLeft] = useState(3.0);
  const [sequence, setSequence] = useState<number[]>([0, 1, 2, 3]);
  const [step, setStep] = useState(0);

  useEffect(() => {
    // Randomize 4-node sequence on mount
    const arr = [0, 1, 2, 3];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    setSequence(arr);

    const start = performance.now();
    const id = window.setInterval(() => {
      const elapsed = (performance.now() - start) / 1000;
      const rem = Math.max(0, 3.0 - elapsed);
      setTimeLeft(rem);
      if (rem <= 0) {
        window.clearInterval(id);
        MAIN.finishCircuitMiniGame(false);
      }
    }, 50);

    return () => window.clearInterval(id);
  }, []);

  const handleNodeClick = (nodeId: number) => {
    if (sequence[step] === nodeId) {
      if (step + 1 >= sequence.length) {
        MAIN.finishCircuitMiniGame(true);
      } else {
        setStep(step + 1);
      }
    } else {
      MAIN.finishCircuitMiniGame(false);
    }
  };

  return (
    <div className="comic-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="comic-panel comic-modal-slide-in w-full max-w-md rounded-xl p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg text-[#a3ff12]">НЕОНОВА ВЕРИГА — 3 СЕКУНДИ!</h2>
          <span className="font-mono-num text-lg font-bold text-[#facc15]">
            {timeLeft.toFixed(1)}с
          </span>
        </div>
        <p className="mb-4 text-xs text-slate-300">
          Натисни светещите възли по ред (1 → 2 → 3 → 4), преди времето да изтече!
        </p>

        <div className="mb-3 h-2 w-full overflow-hidden rounded bg-slate-800">
          <div
            className="h-full bg-[#a3ff12]"
            style={{ width: `${(timeLeft / 3.0) * 100}%` }}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          {[0, 1, 2, 3].map((nodeId) => {
            const orderIdx = sequence.indexOf(nodeId);
            const done = orderIdx < step;
            const current = orderIdx === step;
            return (
              <button
                key={nodeId}
                type="button"
                onClick={() => handleNodeClick(nodeId)}
                className={`comic-btn flex h-20 flex-col items-center justify-center rounded-lg font-display text-lg ${
                  done
                    ? 'bg-emerald-700 text-emerald-100'
                    : current
                    ? 'bg-[#a3ff12] text-[#090d12]'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <span>Възел #{orderIdx + 1}</span>
                <span className="text-[11px] font-sans font-bold opacity-80">
                  {done ? 'СВЪРЗАН' : current ? 'НАТИСНИ СЕГА!' : 'ЧАКА'}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------------
// 20-STAGE HOUSE MODAL (Repair, Interior View, Styles, Appliances & Safe)
// ----------------------------------------------------------------------------
const HouseModal: React.FC<{ snap: HudSnapshot }> = ({ snap }) => {
  const [tab, setTab] = useState<'repair' | 'interior' | 'styles' | 'safe'>('repair');
  const house = snap.profile.house;
  const nextStage = HOUSE.getNextStage(house.stage);
  const canUp = HOUSE.canUpgrade(house.stage, snap.totalTrophies, snap.profile.bag);
  const safeSlots = HOUSE.getSafeSlots(house.stage);
  const heroSlots = HOUSE.getUnlockedHeroSlots(house.stage);

  const floorStyle = HOUSE_STYLE_CHOICES.floor.options.find((o) => o.id === house.styles.floor);
  const showcaseStyle = HOUSE_STYLE_CHOICES.showcase.options.find((o) => o.id === house.styles.showcase);

  return (
    <div className="comic-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3">
      <div className="comic-panel comic-modal-slide-in flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-700 px-5 py-3">
          <div>
            <h2 className="font-display text-lg text-[#a3ff12]">
              ТВОЯТА КЪЩА — ЕТАП {house.stage} / 20
            </h2>
            <p className="text-xs text-slate-400">
              {HOUSE_STAGES[house.stage].titleBg} · Отключени слотове за герои: {heroSlots}/6 · Сейф: {safeSlots} слота
            </p>
          </div>
          <button
            type="button"
            onClick={() => MAIN.closeModal()}
            aria-label="Затвори къщата"
            className="comic-btn flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Tabs + House Privacy Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#10141c] px-5 py-2">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['repair', 'Ремонт (20 етапа)'],
                ['interior', 'Интериор и Уреди'],
                ['styles', 'Стил и Дизайн'],
                ['safe', `Личен Сейф (${safeSlots})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`rounded-md px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors ${
                  tab === id
                    ? 'bg-[#a3ff12] text-[#090d12]'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* House Privacy Selector */}
          <div className="flex items-center gap-1 text-[10px]">
            <span className="font-bold text-slate-400">Достъп:</span>
            {(
              [
                ['all', 'Всички'],
                ['friends', 'Приятели'],
                ['locked', 'Заключена'],
              ] as Array<[HousePrivacy, string]>
            ).map(([priv, lbl]) => (
              <button
                key={priv}
                type="button"
                data-testid={`house-privacy-${priv}`}
                onClick={() => MAIN.setHousePrivacy(priv)}
                className={`rounded px-2 py-1 font-bold whitespace-nowrap ${
                  snap.social.housePrivacy === priv
                    ? 'bg-teal-400 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        {/* Content Body */}
        <div className="custom-scroll flex-1 overflow-y-auto p-5">
          {tab === 'repair' && (
            <div className="space-y-4">
              {/* Next Stage Hero Action Card */}
              <div className="rounded-lg border border-slate-700 bg-[#141a24] p-4">
                {nextStage ? (
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="text-xs font-bold text-[#a3ff12]">
                        СЛЕДВАЩ ЕТАП {nextStage.stage} / 20
                      </div>
                      <h3 className="font-display text-base text-white">{nextStage.titleBg}</h3>
                      <p className="mt-1 text-xs text-slate-300">{nextStage.descBg}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-3 font-mono-num text-xs">
                        <span
                          className={
                            snap.totalTrophies >= nextStage.reqTrophies
                              ? 'text-[#a3ff12]'
                              : 'text-amber-400'
                          }
                        >
                          Купи: {snap.totalTrophies} / {nextStage.reqTrophies}
                        </span>
                        <span className="text-slate-500">·</span>
                        <span className="text-slate-200">{formatCost(nextStage.cost)}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => MAIN.upgradeHouse()}
                      disabled={!canUp.ok}
                      className={`comic-btn flex shrink-0 items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-extrabold whitespace-nowrap ${
                        canUp.ok
                          ? 'bg-[#22c55e] text-[#06140a] hover:bg-[#4ade80]'
                          : 'cursor-not-allowed bg-slate-800 text-slate-500'
                      }`}
                    >
                      <Hammer className="h-4 w-4" />
                      {canUp.ok ? `РЕМОНТИРАЙ (ЕТАП ${nextStage.stage})` : canUp.reasonBg}
                    </button>
                  </div>
                ) : (
                  <div className="text-center font-display text-base text-[#a3ff12]">
                    МЕГА-ИМЕНИЕТО Е ЗАВЪРШЕНО НА 100% (ЕТАП 20)!
                  </div>
                )}
              </div>

              {/* All 20 Stages Roadmap */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {HOUSE_STAGES.slice(1).map((st) => {
                  const done = house.stage >= st.stage;
                  const currentNext = house.stage + 1 === st.stage;
                  return (
                    <div
                      key={st.stage}
                      className={`flex items-start justify-between rounded-lg border p-3 ${
                        done
                          ? 'border-emerald-700/70 bg-emerald-950/25'
                          : currentNext
                          ? 'border-[#a3ff12]/80 bg-[#1a2230]'
                          : 'border-slate-800 bg-[#11151d]'
                      }`}
                    >
                      <div className="pr-2">
                        <div className="flex items-center gap-2 text-xs font-bold">
                          <span className="font-mono-num text-[#a3ff12]">#{st.stage}</span>
                          <span className="text-white">{st.titleBg}</span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-400">{st.descBg}</p>
                        <div className="mt-1 font-mono-num text-[11px] text-slate-300">
                          {st.reqTrophies} Купи · {formatCost(st.cost)}
                        </div>
                      </div>
                      <div className="shrink-0">
                        {done ? (
                          <Check className="h-4 w-4 text-[#4ade80]" />
                        ) : (
                          <Lock className="h-4 w-4 text-slate-600" />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'interior' && (
            <div className="space-y-4">
              {/* Visual 2.5D House Interior Preview */}
              <div
                className="relative overflow-hidden rounded-lg border-2 border-[#0b0e13] p-4"
                style={{
                  backgroundColor: house.stage >= 5 ? floorStyle?.color ?? '#334155' : '#26292f',
                }}
              >
                <div className="mb-3 flex items-center justify-between">
                  <span className="font-display text-sm text-white">
                    ИНТЕРИОР НА БАЗАТА (ЕТАП {house.stage})
                  </span>
                  <span className="text-xs text-slate-200">
                    {house.stage >= 13 ? `Витрина: ${showcaseStyle?.labelBg}` : 'Базова стая'}
                  </span>
                </div>

                {/* Interactive Appliances Grid */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {/* Bed (Stage 6) */}
                  <div className="rounded-lg border border-slate-700 bg-[#12161f]/95 p-3">
                    <div className="flex items-center justify-between text-xs font-bold text-white">
                      <span>Легло (Етап 6)</span>
                      <Home className="h-4 w-4 text-sky-400" />
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Възстановява 100% живот безплатно.
                    </p>
                    <button
                      type="button"
                      disabled={house.stage < 6}
                      onClick={() => MAIN.useHouseBed()}
                      className={`comic-btn mt-2 w-full rounded py-1.5 text-xs font-bold ${
                        house.stage >= 6
                          ? 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                          : 'cursor-not-allowed bg-slate-800 text-slate-500'
                      }`}
                    >
                      {house.stage >= 6 ? 'Почини си (+100% HP)' : 'Заключено (Етап 6)'}
                    </button>
                  </div>

                  {/* Kitchen (Stage 7) */}
                  <div className="rounded-lg border border-slate-700 bg-[#12161f]/95 p-3">
                    <div className="flex items-center justify-between text-xs font-bold text-white">
                      <span>Кухня (Етап 7)</span>
                      <Utensils className="h-4 w-4 text-amber-400" />
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Сготви домашно ястие за 15 Монети (+100% Глад).
                    </p>
                    <button
                      type="button"
                      disabled={house.stage < 7}
                      onClick={() => MAIN.useHouseKitchen()}
                      className={`comic-btn mt-2 w-full rounded py-1.5 text-xs font-bold ${
                        house.stage >= 7
                          ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                          : 'cursor-not-allowed bg-slate-800 text-slate-500'
                      }`}
                    >
                      {house.stage >= 7 ? 'Сготви (15 Монети)' : 'Заключено (Етап 7)'}
                    </button>
                  </div>

                  {/* CCTV Camera (Stage 12) */}
                  <div className="rounded-lg border border-slate-700 bg-[#12161f]/95 p-3">
                    <div className="flex items-center justify-between text-xs font-bold text-white">
                      <span>CCTV Камера (Етап 12)</span>
                      <Camera className="h-4 w-4 text-[#a3ff12]" />
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Наблюдавай целия град и мести камерата с джойстика.
                    </p>
                    <button
                      type="button"
                      disabled={house.stage < 12}
                      onClick={() => MAIN.toggleCctv(true)}
                      className={`comic-btn mt-2 w-full rounded py-1.5 text-xs font-bold ${
                        house.stage >= 12
                          ? 'bg-[#a3ff12] text-[#090d12] hover:bg-lime-300'
                          : 'cursor-not-allowed bg-slate-800 text-slate-500'
                      }`}
                    >
                      {house.stage >= 12 ? 'Включи CCTV изглед' : 'Заключено (Етап 12)'}
                    </button>
                  </div>

                  {/* Passive Generator (Stage 20) */}
                  <div className="rounded-lg border border-slate-700 bg-[#12161f]/95 p-3 sm:col-span-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 text-xs font-bold text-white">
                          <Zap className="h-4 w-4 text-[#a3ff12]" />
                          <span>Пасивен Генератор (Етап 20)</span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          Натрупано: {Math.floor(house.generatorCoins)} Монети ·{' '}
                          {Math.floor(house.generatorChips)} Неонови чипове
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={house.stage < 20}
                        onClick={() => MAIN.collectPassiveGenerator()}
                        className={`comic-btn rounded px-4 py-1.5 text-xs font-bold ${
                          house.stage >= 20
                            ? 'bg-[#22c55e] text-[#06140a]'
                            : 'cursor-not-allowed bg-slate-800 text-slate-500'
                        }`}
                      >
                        {house.stage >= 20 ? 'Събери ресурси' : 'Заключено (Етап 20)'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Teleport Station (Stage 18) */}
              <div className="rounded-lg border border-slate-700 bg-[#141a24] p-4">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="font-display text-sm text-cyan-400">
                    ГРАДСКИ ТЕЛЕПОРТ (ЕТАП 18)
                  </h3>
                  <span className="text-xs text-slate-400">
                    {house.stage >= 18 ? 'Активен' : 'Отключва се на Етап 18'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {CONFIG.BUILDINGS.filter((b) => !b.nightOnly && b.id !== 'house').map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      disabled={house.stage < 18}
                      onClick={() => MAIN.useHouseTeleport(b.id)}
                      className={`comic-btn rounded px-3 py-1.5 text-xs font-bold whitespace-nowrap ${
                        house.stage >= 18
                          ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                          : 'cursor-not-allowed bg-slate-800 text-slate-500'
                      }`}
                    >
                      {b.shortNameBg}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'styles' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(Object.keys(HOUSE_STYLE_CHOICES) as StyleSlotId[]).map((slotId) => {
                const slot = HOUSE_STYLE_CHOICES[slotId];
                const unlocked = house.stage >= slot.stage;
                const selected = house.styles[slotId];
                return (
                  <div
                    key={slotId}
                    className={`rounded-lg border p-3 ${
                      unlocked ? 'border-slate-700 bg-[#141a24]' : 'border-slate-800 bg-[#10141c] opacity-70'
                    }`}
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-display text-xs text-white">{slot.titleBg}</span>
                      <span className="font-mono-num text-[11px] text-[#a3ff12]">
                        Етап {slot.stage}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {slot.options.map((opt) => {
                        const active = selected === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={!unlocked}
                            onClick={() => MAIN.setHouseStyle(slotId, opt.id)}
                            className={`flex w-full items-center justify-between rounded border px-2.5 py-2 text-left text-xs transition-colors ${
                              active && unlocked
                                ? 'border-[#a3ff12] bg-[#1c2821] text-white'
                                : 'border-slate-700 bg-slate-900/70 text-slate-300 hover:bg-slate-800'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className="h-4 w-4 shrink-0 rounded border border-black"
                                style={{ backgroundColor: opt.color }}
                              />
                              <div>
                                <div className="font-bold">{opt.labelBg}</div>
                                <div className="text-[10px] text-slate-400">{opt.descBg}</div>
                              </div>
                            </div>
                            {active && unlocked && <Check className="h-4 w-4 text-[#a3ff12]" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'safe' && (
            <div className="space-y-4">
              {safeSlots === 0 ? (
                <div className="rounded-lg border border-slate-700 bg-[#141a24] p-6 text-center">
                  <Shield className="mx-auto mb-2 h-9 w-9 text-slate-500" />
                  <h3 className="font-display text-base text-white">
                    Биометричен Сейф — Заключен
                  </h3>
                  <p className="mt-1 text-xs text-slate-400">
                    Отключва се на Етап 11 (12 слота) и се разширява до 32 слота на Етап 15. Предметите в Сейфа остават 100% защитени при смърт в града!
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-lg border border-emerald-700/60 bg-emerald-950/20 p-3 text-xs text-emerald-200">
                    Биометричен Сейф активен ({safeSlots} слота) · Всичко прибрано тук е 100% защитено при смърт в града!
                  </div>
                  {(
                    [
                      ['coins', 'Монети'],
                      ['wood', 'Дъски'],
                      ['bricks', 'Тухли'],
                      ['metal', 'Метал'],
                      ['chips', 'Неонови чипове'],
                    ] as const
                  ).map(([key, label]) => (
                    <div
                      key={key}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-700 bg-[#141a24] px-4 py-2.5"
                    >
                      <div className="font-mono-num text-xs">
                        <span className="font-bold text-white">{label}</span>
                        <span className="ml-3 text-slate-400">Раница: {snap.profile.bag[key]}</span>
                        <span className="ml-3 text-[#4ade80]">В Сейфа: {house.safe[key]}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => MAIN.safeTransfer('deposit', key, key === 'coins' ? 50 : 5)}
                          className="comic-btn rounded bg-[#22c55e] px-2.5 py-1 text-xs font-bold text-[#06140a]"
                        >
                          Прибери +{key === 'coins' ? 50 : 5}
                        </button>
                        <button
                          type="button"
                          onClick={() => MAIN.safeTransfer('withdraw', key, key === 'coins' ? 50 : 5)}
                          className="comic-btn rounded bg-slate-700 px-2.5 py-1 text-xs font-bold text-white"
                        >
                          Вземи -{key === 'coins' ? 50 : 5}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------------
// HEROES CATALOG MODAL (5 Playable + 25 Step-2 Locked Cards)
// ----------------------------------------------------------------------------
const HeroesModal: React.FC<{ snap: HudSnapshot }> = ({ snap }) => {
  const [classFilter, setClassFilter] = useState<HeroClassId | 'all'>('all');
  const needsFreeStarter = !snap.profile.freeStarterHeroId;

  const filtered = CONFIG.HEROES.filter(
    (h) => classFilter === 'all' || h.classId === classFilter
  );

  return (
    <div className="comic-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3">
      <div className="comic-panel comic-modal-slide-in flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl">
        <div className="flex items-center justify-between border-b border-slate-700 px-5 py-3">
          <div>
            <h2 className="font-display text-lg text-[#a3ff12]">
              ГЕРОИ НА SHAMABOND ({CONFIG.HEROES.length} АРХЕТИПА)
            </h2>
            <p className="text-xs text-slate-400">
              {needsFreeStarter
                ? 'Избери 1 безплатен стартов герой от първите 5!'
                : `Общи Купи: ${snap.totalTrophies} · Всеки герой пази собствени Купи · 4 балансирани класа с равна сила`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => MAIN.closeModal()}
            aria-label="Затвори герои"
            className="comic-btn flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Balanced Class Filter Bar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 bg-[#10141c] px-5 py-2.5">
          <button
            type="button"
            onClick={() => setClassFilter('all')}
            className={`rounded-md px-3 py-1.5 text-xs font-bold whitespace-nowrap ${
              classFilter === 'all' ? 'bg-[#a3ff12] text-[#090d12]' : 'bg-slate-800 text-slate-300'
            }`}
          >
            Всички ({CONFIG.HEROES.length})
          </button>
          {(Object.keys(CONFIG.CLASSES) as HeroClassId[]).map((cid) => {
            const cls = CONFIG.CLASSES[cid];
            return (
              <button
                key={cid}
                type="button"
                onClick={() => setClassFilter(cid)}
                className={`rounded-md px-3 py-1.5 text-xs font-bold whitespace-nowrap ${
                  classFilter === cid ? 'bg-[#a3ff12] text-[#090d12]' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {cls.nameBg} · {cls.roleSummaryBg}
              </button>
            );
          })}
        </div>

        {/* Hero Grid */}
        <div className="custom-scroll grid flex-1 grid-cols-1 gap-3 overflow-y-auto p-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((hero) => {
            const cls = CONFIG.CLASSES[hero.classId];
            const selected = snap.profile.selectedHeroId === hero.id;
            const isStarterFive = CONFIG.HEROES.findIndex((h) => h.id === hero.id) < 5;
            const canClaimFree = needsFreeStarter && isStarterFive;
            const unlocked =
              canClaimFree ||
              isHeroUnlocked(
                hero.id,
                snap.profile.freeStarterHeroId,
                snap.totalTrophies,
                snap.profile.house.stage
              );
            const heroTrophies = snap.profile.heroTrophies[hero.id] ?? 0;

            return (
              <div
                key={hero.id}
                data-testid={`hero-card-${hero.id}`}
                className={`flex flex-col justify-between rounded-lg border p-3.5 ${
                  selected
                    ? 'border-[#a3ff12] bg-[#16221c]'
                    : unlocked
                    ? 'border-slate-700 bg-[#141923]'
                    : 'border-slate-800 bg-[#10141b]'
                }`}
              >
                <div>
                  <div className="flex items-start gap-3">
                    <HeroPortrait hero={hero} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="truncate font-display text-sm text-white">{hero.nameBg}</h3>
                        <span className="font-mono-num text-xs font-bold text-[#facc15]">
                          {heroTrophies} Купи
                        </span>
                      </div>
                      <div className="text-[11px] font-bold" style={{ color: cls.accent }}>
                        {cls.nameBg} · Сила {cls.powerIndex}
                      </div>
                      <div className="mt-1 text-[11px] text-slate-300">
                        Оръжие: <span className="text-white">{hero.weaponNameBg}</span>
                      </div>
                      <div className="text-[11px] text-slate-300">
                        СУПЕР: <span className="text-[#a3ff12]">{hero.superNameBg}</span>
                      </div>
                    </div>
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
                    {hero.descriptionBg}
                  </p>
                  <div className="mt-2 flex items-center gap-3 font-mono-num text-[11px] text-slate-300">
                    <span>HP {hero.maxHp}</span>
                    <span>·</span>
                    <span>Щета {hero.damage}</span>
                    <span>·</span>
                    <span>Обсег {Math.round(hero.range / 10)}м</span>
                  </div>
                </div>

                <div className="mt-3">
                  <button
                    type="button"
                    disabled={!unlocked}
                    onClick={() => MAIN.selectHero(hero.id)}
                    className={`comic-btn w-full rounded-lg py-2 text-xs font-extrabold ${
                      selected
                        ? 'bg-[#a3ff12] text-[#090d12]'
                        : unlocked
                        ? 'bg-[#22c55e] text-[#06140a] hover:bg-[#4ade80]'
                        : 'cursor-not-allowed bg-slate-800 text-slate-400'
                    }`}
                  >
                    {selected
                      ? 'ИЗБРАН ГЕРОЙ'
                      : canClaimFree
                      ? 'ВЗЕМИ БЕЗПЛАТНО'
                      : unlocked
                      ? 'ИЗБЕРИ ГЕРОЙ'
                      : `Отключване: ${hero.unlockTrophies} Купи или Къща Етап ${hero.unlockHouseStage}`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------------
// GRAFFITI COMBAT LOBBY MODAL (4 Modes + 3 Themed Maps + 12v12 Clan War)
// ----------------------------------------------------------------------------
const CombatLobbyModal: React.FC<{ snap: HudSnapshot }> = ({ snap }) => {
  const [selectedMode, setSelectedMode] = useState<CombatModeId>(MAIN.lastCombatMode);
  const [selectedMap, setSelectedMap] = useState<CombatMapChoice>(MAIN.lastMapChoice);

  const modeDef = COMBAT_MODES[selectedMode];
  const isClanWar = selectedMode === 'clan12v12';

  const mapOptions: Array<{ id: CombatMapChoice; titleBg: string; descBg: string; accent: string }> = [
    {
      id: 'random',
      titleBg: 'Случайна Карта',
      descBg: 'Автоматичен избор между Полиция, Училище и Пирамида',
      accent: '#a3ff12',
    },
    {
      id: 'police',
      titleBg: COMBAT_MAPS.police.nameBg,
      descBg: COMBAT_MAPS.police.subtitleBg,
      accent: COMBAT_MAPS.police.accentColor,
    },
    {
      id: 'school',
      titleBg: COMBAT_MAPS.school.nameBg,
      descBg: COMBAT_MAPS.school.subtitleBg,
      accent: COMBAT_MAPS.school.accentColor,
    },
    {
      id: 'pyramid',
      titleBg: COMBAT_MAPS.pyramid.nameBg,
      descBg: COMBAT_MAPS.pyramid.subtitleBg,
      accent: COMBAT_MAPS.pyramid.accentColor,
    },
  ];

  return (
    <div
      data-testid="combat-lobby-modal"
      className="comic-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3"
    >
      <div className="comic-panel comic-modal-slide-in flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border-[#a3ff12]">
        {/* Graffiti Header */}
        <div className="flex items-center justify-between border-b border-slate-700 bg-[#10151f] px-5 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border-2 border-[#0b0e13] bg-[#dc2626] text-white">
              <Swords className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg tracking-wide text-[#a3ff12]">
                БОЙНО ЛОБИ — SHAMABOND COMBAT
              </h2>
              <p className="text-xs text-slate-300">
                Равни характеристики за всички класове · Избери режим и карта (без влияние от популацията в града)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => MAIN.closeModal()}
            aria-label="Затвори Бойното Лоби"
            className="comic-btn flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="custom-scroll grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 lg:grid-cols-12">
          {/* Left Column: 4 Combat Modes */}
          <div className="space-y-2.5 lg:col-span-7">
            <div className="flex items-center justify-between">
              <span className="font-display text-xs uppercase tracking-wider text-slate-300">
                1. ИЗБЕРИ РЕЖИМ НА БИТКА
              </span>
              <span className="font-mono-num text-[11px] font-bold text-[#a3ff12]">
                Активен брой бойци: {modeDef.totalCombatants}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {COMBAT_MODE_LIST.map((m) => {
                const active = selectedMode === m.id;
                const badgeText =
                  m.id === 'solo'
                    ? '16 БОЙЦИ'
                    : m.id === 'duo'
                    ? '16 БОЙЦИ · 8×2'
                    : m.id === 'team3v3'
                    ? '6 БОЙЦИ · 3v3'
                    : '24 БОЙЦИ · 12v12';
                const accent =
                  m.id === 'solo'
                    ? 'border-[#a3ff12] bg-[#17241a]'
                    : m.id === 'duo'
                    ? 'border-sky-400 bg-[#12202d]'
                    : m.id === 'team3v3'
                    ? 'border-amber-400 bg-[#251f12]'
                    : 'border-red-500 bg-[#271318]';

                return (
                  <button
                    key={m.id}
                    type="button"
                    data-testid={`mode-btn-${m.id}`}
                    onClick={() => {
                      AUDIO.playClick();
                      setSelectedMode(m.id);
                    }}
                    className={`comic-btn flex flex-col justify-between rounded-xl border-2 p-3.5 text-left transition-colors ${
                      active
                        ? accent
                        : 'border-slate-700 bg-[#141a24] hover:border-slate-500 hover:bg-[#192130]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm text-white">{m.titleBg}</span>
                      </div>
                      <div className="mt-1 font-mono-num text-xs font-extrabold text-[#a3ff12]">
                        {badgeText}
                      </div>
                      <p className="mt-1.5 text-[11px] leading-snug text-slate-300">
                        {m.subtitleBg}
                      </p>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between border-t border-slate-700/70 pt-2 text-[10px] font-bold text-slate-400">
                      <span>{m.hasStorm ? 'Неонова Буря + Искри' : `Цел: ${m.killTarget} елиминации`}</span>
                      <span>{m.respawnSeconds > 0 ? `Респаун ${m.respawnSeconds}с` : m.reviveSeconds > 0 ? `Съживяване ${m.reviveSeconds}с` : '1 живот'}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Column: Map Selection + Active Hero + Launch */}
          <div className="flex flex-col justify-between gap-3 lg:col-span-5">
            <div className="space-y-2.5">
              <div className="font-display text-xs uppercase tracking-wider text-slate-300">
                2. ИЗБЕРИ КАРТА
              </div>

              {isClanWar ? (
                <div className="rounded-xl border-2 border-red-500/80 bg-[#201318] p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm text-white">
                      {COMBAT_MAPS.clan_war.nameBg}
                    </span>
                    <span className="font-mono-num text-xs font-bold text-red-300">
                      3200 × 1800 px
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-300">
                    {COMBAT_MAPS.clan_war.subtitleBg}
                  </p>
                  <div className="mt-3 grid grid-cols-3 gap-1.5 font-mono-num text-[10px] font-bold text-center">
                    <div className="rounded border border-sky-500/50 bg-sky-950/50 py-1.5 text-sky-300">
                      12 СИНИ (ЛЯВО)
                    </div>
                    <div className="rounded border border-amber-500/50 bg-amber-950/40 py-1.5 text-amber-300">
                      3 МОСТА + ЦЕНТЪР
                    </div>
                    <div className="rounded border border-red-500/50 bg-red-950/50 py-1.5 text-red-300">
                      12 ЧЕРВЕНИ (ДЯСНО)
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {mapOptions.map((mp) => {
                    const active = selectedMap === mp.id;
                    return (
                      <button
                        key={mp.id}
                        type="button"
                        data-testid={`map-btn-${mp.id}`}
                        onClick={() => {
                          AUDIO.playClick();
                          setSelectedMap(mp.id);
                        }}
                        className={`rounded-lg border-2 p-2.5 text-left transition-colors ${
                          active
                            ? 'border-[#a3ff12] bg-[#18251c]'
                            : 'border-slate-700 bg-[#141a24] hover:bg-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-display text-xs text-white">{mp.titleBg}</span>
                          {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#a3ff12]" />}
                        </div>
                        <p className="mt-1 text-[10px] leading-snug text-slate-400">{mp.descBg}</p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Party Squad Strip + Active Hero + Launch Matchmaking */}
            <div className="space-y-2.5 rounded-xl border border-slate-700 bg-[#121721] p-3.5">
              {/* Party Squad Integration */}
              <div className="flex items-center justify-between gap-2 rounded-lg border border-teal-500/40 bg-[#101e24] px-3 py-2 text-xs">
                <div className="min-w-0">
                  <div className="font-bold text-teal-300">
                    Група: {1 + SOCIAL.getPartyFriends().length}/4{' '}
                    {snap.social.party.active ? `(${snap.social.party.roomCode})` : '(Соло)'}
                  </div>
                  <div className="truncate text-[10px] text-slate-300">
                    {SOCIAL.getPartyFriends().length > 0
                      ? SOCIAL.getPartyFriends()
                          .map((f) => f.nickname)
                          .join(', ')
                      : 'Покани приятели за Дуо, 3v3 или 12v12!'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => MAIN.openModal({ kind: 'friends' })}
                  className="comic-btn shrink-0 rounded-lg bg-teal-400 px-2.5 py-1.5 text-[11px] font-extrabold text-slate-950 whitespace-nowrap"
                >
                  Приятели
                </button>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <HeroPortrait hero={snap.activeHero} />
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase text-slate-400">
                      Твоят боец
                    </div>
                    <div className="truncate font-display text-sm text-white">
                      {snap.activeHero.nameBg}
                    </div>
                    <div className="text-[11px] font-bold text-[#a3ff12]">
                      {CONFIG.CLASSES[snap.activeHero.classId].nameBg} · {snap.activeHero.weaponNameBg}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => MAIN.openModal({ kind: 'heroes' })}
                  className="comic-btn shrink-0 rounded-lg bg-slate-800 px-3 py-2 text-xs font-bold text-white hover:bg-slate-700 whitespace-nowrap"
                >
                  Смени герой
                </button>
              </div>

              <button
                type="button"
                data-testid="start-combat-btn"
                onClick={() => MAIN.startMatchmaking(selectedMode, selectedMap)}
                className="comic-btn flex w-full items-center justify-center gap-2 rounded-xl bg-[#a3ff12] py-3.5 font-display text-base text-[#090d12] hover:bg-[#b8ff42]"
              >
                <Swords className="h-5 w-5" />
                ТЪРСИ МАЧ ({modeDef.shortTitleBg})
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------------
// SETTINGS MODAL (Volume 0–100% + Graphics High / Low)
// ----------------------------------------------------------------------------
const SettingsModal: React.FC<{ snap: HudSnapshot }> = ({ snap }) => {
  const [confirmDeleteStep, setConfirmDeleteStep] = useState(0);

  return (
    <div
      data-testid="settings-modal"
      className="comic-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="comic-panel comic-modal-slide-in flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-xl">
        <div className="flex items-center justify-between border-b border-slate-700 px-5 py-3">
          <div className="flex items-center gap-2">
            <Sliders className="h-5 w-5 text-[#a3ff12]" />
            <h2 className="font-display text-lg text-white">НАСТРОЙКИ И АКАУНТ</h2>
          </div>
          <button
            type="button"
            onClick={() => MAIN.closeModal()}
            aria-label="Затвори настройки"
            className="comic-btn flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800 text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="custom-scroll flex-1 space-y-5 overflow-y-auto p-5">
          {/* Volume 0-100% */}
          <div>
            <div className="mb-2 flex items-center justify-between text-sm font-bold">
              <label htmlFor="volume-slider" className="flex items-center gap-2 text-slate-200">
                <Volume2 className="h-4 w-4 text-[#a3ff12]" />
                Сила на звука
              </label>
              <span className="font-mono-num text-[#a3ff12]">{snap.profile.settings.volume}%</span>
            </div>
            <input
              id="volume-slider"
              type="range"
              min={0}
              max={100}
              value={snap.profile.settings.volume}
              onChange={(e) => MAIN.setVolume(Number(e.target.value))}
              className="h-2 w-full cursor-pointer accent-[#a3ff12]"
            />
          </div>

          {/* Graphics: High / Low */}
          <div>
            <div className="mb-2 text-sm font-bold text-slate-200">Графика</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => MAIN.setGraphics('high')}
                className={`comic-btn rounded-lg py-2.5 text-xs font-extrabold ${
                  snap.profile.settings.graphics === 'high'
                    ? 'bg-[#a3ff12] text-[#090d12]'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                Висока (Частици + Сенки)
              </button>
              <button
                type="button"
                onClick={() => MAIN.setGraphics('low')}
                className={`comic-btn rounded-lg py-2.5 text-xs font-extrabold ${
                  snap.profile.settings.graphics === 'low'
                    ? 'bg-[#a3ff12] text-[#090d12]'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                Ниска (Макс 60fps)
              </button>
            </div>
            <p className="mt-1.5 text-xs text-slate-400">
              При Ниска графика се изключват частиците, динамичното сияние и сенките за по-слаби телефони.
            </p>
          </div>

          {/* City Population Selector (8 / 15 / 25 players) */}
          <div className="border-t border-slate-800 pt-4">
            <div className="mb-2 flex items-center justify-between text-sm font-bold">
              <span className="flex items-center gap-1.5 text-slate-200">
                <Users className="h-4 w-4 text-[#a3ff12]" />
                Популация на града
              </span>
              <span className="font-mono-num text-xs text-[#a3ff12]">
                Ниво {snap.expansionTier} ({snap.unlockedPlotsCount} парцела)
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {CONFIG.POPULATION_PRESETS.map((pop) => (
                <button
                  key={pop}
                  type="button"
                  onClick={() => MAIN.setPopulation(pop)}
                  className={`comic-btn rounded-lg py-2 text-xs font-extrabold whitespace-nowrap ${
                    snap.population === pop
                      ? 'bg-[#a3ff12] text-[#090d12]'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {pop} играчи
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[11px] text-slate-400">
              11+ отключва Неонови Хълмове (+10 парцела, Метро, Оп. 4). 21+ отключва Летището и Бункера (+12 парцела, Оп. 5).
            </p>
          </div>

          {/* CLOUD_SAVE & Auth Provider + Export/Reset */}
          <div className="space-y-2.5 border-t border-slate-800 pt-4">
            <div className="flex items-center justify-between text-sm font-bold text-slate-200">
              <span className="flex items-center gap-1.5">
                <Cloud className="h-4 w-4 text-sky-400" />
                Облачен Запис (CLOUD_SAVE v3)
              </span>
              <span className="text-[10px] text-emerald-400">{snap.authLabelBg}</span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ['guest', 'Гост'],
                  ['apple', 'Apple ID'],
                  ['google', 'Google'],
                ] as const
              ).map(([prov, lbl]) => (
                <button
                  key={prov}
                  type="button"
                  onClick={() => MAIN.setAuthProvider(prov)}
                  className={`comic-btn rounded-lg py-2 text-xs font-extrabold ${
                    snap.authProvider === prov
                      ? 'bg-sky-400 text-slate-950'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => MAIN.exportSaveCode()}
                className="comic-btn flex items-center justify-center gap-1.5 rounded-lg bg-slate-800 py-2 text-xs font-bold text-slate-100 hover:bg-slate-700"
              >
                <Copy className="h-3.5 w-3.5 text-[#a3ff12]" />
                Копирай запис
              </button>
              <button
                type="button"
                onClick={() => MAIN.resetProgress()}
                className="comic-btn flex items-center justify-center gap-1.5 rounded-lg bg-slate-800 py-2 text-xs font-bold text-amber-300 hover:bg-slate-700"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Нулирай прогрес
              </button>
            </div>
          </div>

          {/* PWA Install + Reconnect Test + Camera Tour */}
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-800 pt-4">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => MAIN.toggleSimulateDisconnect()}
              className="comic-btn flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700"
            >
              <WifiOff className="h-3.5 w-3.5 text-amber-400" />
              Тест: Прекъсване
            </button>
            {snap.screen === 'playing' && snap.mode === 'city' && (
              <button
                type="button"
                onClick={() => MAIN.startCameraTour()}
                className="comic-btn rounded-lg bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700"
              >
                Камера-обиколка
              </button>
            )}
          </div>

          {/* App Store Safety: Double-Confirmation Account & Data Deletion */}
          <div className="rounded-xl border border-red-900/70 bg-red-950/25 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-extrabold text-red-300">Опасна зона (App Store защита)</div>
                <div className="text-[10px] text-red-200/75">
                  Изтрива акаунта, профила, приятелите и целия локален запис.
                </div>
              </div>
              {confirmDeleteStep === 0 ? (
                <button
                  type="button"
                  data-testid="delete-account-step1"
                  onClick={() => setConfirmDeleteStep(1)}
                  className="comic-btn flex items-center gap-1.5 rounded-lg bg-red-900/80 px-3 py-1.5 text-xs font-bold text-red-100 hover:bg-red-800"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Изтрий акаунт и данни
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="delete-account-confirm"
                    onClick={() => {
                      setConfirmDeleteStep(0);
                      MAIN.deleteAccountAndData();
                    }}
                    className="comic-btn rounded-lg bg-red-600 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-red-500"
                  >
                    ПОТВЪРДИ ИЗТРИВАНЕ
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteStep(0)}
                    className="rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-slate-300"
                  >
                    Отказ
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------------
// GUEST HOUSE INTERIOR MODAL (Visiting Other Players' Plots — Гостуване)
// ----------------------------------------------------------------------------
const GuestHouseModal: React.FC<{ plot: HousePlotDef }> = ({ plot }) => {
  const [deniedDevice, setDeniedDevice] = useState<'safe' | 'cctv' | null>(null);
  const [deniedMsg, setDeniedMsg] = useState<string | null>(null);

  const ownerHero = CONFIG.HEROES.find((h) => h.id === plot.ownerHeroId) ?? CONFIG.HEROES[0];
  const floorStyle = HOUSE_STYLE_CHOICES.floor.options.find((o) => o.id === plot.styles.floor);
  const facadeStyle = HOUSE_STYLE_CHOICES.facade.options.find((o) => o.id === plot.styles.facade);
  const yardStyle = HOUSE_STYLE_CHOICES.yard.options.find((o) => o.id === plot.styles.yard);
  const showcaseStyle = HOUSE_STYLE_CHOICES.showcase.options.find((o) => o.id === plot.styles.showcase);
  const poolStyle = HOUSE_STYLE_CHOICES.pool.options.find((o) => o.id === plot.styles.pool);

  const tryPrivateDevice = (device: 'safe' | 'cctv') => {
    const check = canAccessPrivateHouseDevice(false);
    if (!check.allowed) {
      AUDIO.playError();
      setDeniedDevice(device);
      setDeniedMsg(check.errorBg ?? 'ДОСТЪПЪТ ОТКАЗАН — ЛИЧНА СОБСТВЕНОСТ!');
    }
  };

  return (
    <div className="comic-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3">
      <div className="comic-panel comic-modal-slide-in flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border-sky-500">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-700 bg-[#101621] px-5 py-3">
          <div className="flex items-center gap-3">
            <HeroPortrait hero={ownerHero} />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono-num text-xs font-extrabold text-sky-400">
                  ПАРЦЕЛ #{plot.plotNumber}
                </span>
                <span className="text-slate-600">·</span>
                <span className="font-mono-num text-xs font-bold text-[#facc15]">
                  🏆 {plot.ownerTrophies} Купи
                </span>
              </div>
              <h2 className="font-display text-lg text-white">
                ГОСТУВАНЕ: {plot.ownerNameBg.toUpperCase()}
              </h2>
              <p className="text-xs text-slate-400">
                Етап {plot.stage} / 20 · {HOUSE_STAGES[Math.min(20, plot.stage)].titleBg}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              title="Докладвай собственика"
              onClick={() => MAIN.reportPlayer(`plot_${plot.plotNumber}`, plot.ownerNameBg)}
              className="comic-btn flex h-9 items-center gap-1 rounded-lg bg-slate-800 px-2.5 text-[11px] font-bold text-amber-300 hover:bg-slate-700"
            >
              <Flag className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Докладвай</span>
            </button>
            <button
              type="button"
              title="Блокирай собственика"
              onClick={() => {
                MAIN.blockPlayer(`plot_${plot.plotNumber}`, plot.ownerNameBg);
                MAIN.closeModal();
              }}
              className="comic-btn flex h-9 items-center gap-1 rounded-lg bg-slate-800 px-2.5 text-[11px] font-bold text-red-400 hover:bg-red-950"
            >
              <Ban className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Блокирай</span>
            </button>
            <button
              type="button"
              onClick={() => MAIN.closeModal()}
              aria-label="Излез от къщата"
              className="comic-btn flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="custom-scroll flex-1 space-y-4 overflow-y-auto p-5">
          {/* Red Access Denied Alert Banner */}
          {deniedMsg && (
            <div
              role="alert"
              className="flex items-center gap-3 rounded-lg border-2 border-red-500 bg-red-950/90 px-4 py-3 text-red-100 shadow-lg"
            >
              <AlertTriangle className="h-6 w-6 shrink-0 text-red-400" />
              <div>
                <div className="font-display text-sm text-red-300">{deniedMsg}</div>
                <div className="text-[11px] text-red-200/80">
                  Само собственикът ({plot.ownerNameBg}) има биометричен достъп до Сейфа и CCTV конзолата.
                </div>
              </div>
            </div>
          )}

          {/* Owner Interior & Style Showcase */}
          <div
            className="rounded-lg border-2 border-[#0b0e13] p-4"
            style={{ backgroundColor: plot.stage >= 5 ? floorStyle?.color ?? '#2b3442' : '#252a33' }}
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="font-display text-sm text-white">
                ИНТЕРИОР И СТИЛ НА СОБСТВЕНИКА
              </span>
              <span className="rounded bg-black/50 px-2 py-0.5 text-[11px] font-bold text-sky-300">
                Режим: Гост (Само оглед)
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded border border-slate-700 bg-[#121721]/95 p-2.5">
                <div className="text-[10px] font-bold text-slate-400">ФАСАДА</div>
                <div className="mt-0.5 text-xs font-bold text-white">
                  {plot.stage >= 8 ? facadeStyle?.labelBg : 'Стандартна'}
                </div>
              </div>
              <div className="rounded border border-slate-700 bg-[#121721]/95 p-2.5">
                <div className="text-[10px] font-bold text-slate-400">ПОДОВА НАСТИЛКА</div>
                <div className="mt-0.5 text-xs font-bold text-white">
                  {plot.stage >= 5 ? floorStyle?.labelBg : 'Базов бетон'}
                </div>
              </div>
              <div className="rounded border border-slate-700 bg-[#121721]/95 p-2.5">
                <div className="text-[10px] font-bold text-slate-400">ДВОР</div>
                <div className="mt-0.5 text-xs font-bold text-white">
                  {plot.stage >= 10 ? yardStyle?.labelBg : 'Базов двор'}
                </div>
              </div>
              <div className="rounded border border-slate-700 bg-[#121721]/95 p-2.5">
                <div className="text-[10px] font-bold text-slate-400">ВИТРИНА / БАСЕЙН</div>
                <div className="mt-0.5 text-xs font-bold text-white">
                  {plot.stage >= 16
                    ? poolStyle?.labelBg
                    : plot.stage >= 13
                    ? showcaseStyle?.labelBg
                    : 'В процес на ремонт'}
                </div>
              </div>
            </div>

            {/* Trophy Pedestal */}
            <div className="mt-3 flex items-center justify-between rounded-lg border border-amber-500/40 bg-[#141923]/95 px-4 py-2.5">
              <div className="flex items-center gap-2.5">
                <Trophy className="h-5 w-5 text-[#facc15]" />
                <div>
                  <div className="text-xs font-bold text-white">Трофейна стена на {plot.ownerNameBg}</div>
                  <div className="text-[11px] text-slate-400">
                    Любим герой: {ownerHero.nameBg} · Колекция: {plot.ownerTrophies} Купи
                  </div>
                </div>
              </div>
              <span className="font-mono-num text-sm font-extrabold text-[#facc15]">
                Етап {plot.stage}
              </span>
            </div>
          </div>

          {/* Protected Private Devices (Biometric Safe & CCTV Console) */}
          <div>
            <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-400">
              Защитени лични устройства в къщата
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                data-testid="guest-biometric-safe"
                onClick={() => tryPrivateDevice('safe')}
                className={`comic-btn flex items-center justify-between rounded-lg border-2 p-3.5 text-left transition-colors ${
                  deniedDevice === 'safe'
                    ? 'border-red-500 bg-red-950/90 text-red-100'
                    : 'border-slate-700 bg-[#141a24] text-white hover:border-red-400/70'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Shield className={`h-6 w-6 ${deniedDevice === 'safe' ? 'text-red-400' : 'text-emerald-400'}`} />
                  <div>
                    <div className="font-display text-sm">Биометричен Сейф</div>
                    <div className="text-[11px] text-slate-400">
                      {deniedDevice === 'safe' ? 'ДОСТЪПЪТ ОТКАЗАН!' : 'Опитай да отвориш сейфа'}
                    </div>
                  </div>
                </div>
                <Lock className={`h-4 w-4 ${deniedDevice === 'safe' ? 'text-red-400' : 'text-slate-500'}`} />
              </button>

              <button
                type="button"
                data-testid="guest-cctv-console"
                onClick={() => tryPrivateDevice('cctv')}
                className={`comic-btn flex items-center justify-between rounded-lg border-2 p-3.5 text-left transition-colors ${
                  deniedDevice === 'cctv'
                    ? 'border-red-500 bg-red-950/90 text-red-100'
                    : 'border-slate-700 bg-[#141a24] text-white hover:border-red-400/70'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Camera className={`h-6 w-6 ${deniedDevice === 'cctv' ? 'text-red-400' : 'text-sky-400'}`} />
                  <div>
                    <div className="font-display text-sm">CCTV Конзола</div>
                    <div className="text-[11px] text-slate-400">
                      {deniedDevice === 'cctv' ? 'ДОСТЪПЪТ ОТКАЗАН!' : 'Опитай да включиш камерите'}
                    </div>
                  </div>
                </div>
                <Lock className={`h-4 w-4 ${deniedDevice === 'cctv' ? 'text-red-400' : 'text-slate-500'}`} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------------
// FULL CITY MAP MODAL (7000x7000 World, Hatched Locked Sectors, 34 Plots & Metro)
// ----------------------------------------------------------------------------
const FullMapModal: React.FC<{ snap: HudSnapshot }> = ({ snap }) => {
  const tier = snap.expansionTier;
  const s = 0.1; // 7000 world units -> 700 SVG units

  return (
    <div className="comic-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3">
      <div className="comic-panel comic-modal-slide-in flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-700 px-5 py-3">
          <div className="flex items-center gap-2.5">
            <MapIcon className="h-5 w-5 text-[#a3ff12]" />
            <div>
              <h2 className="font-display text-lg text-[#a3ff12]">
                ПЪЛНА КАРТА НА МЕГАПОЛИСА SHAMABOND (7000 × 7000)
              </h2>
              <p className="text-xs text-slate-400">
                Ниво {tier} · {snap.population} активни играчи · {snap.unlockedPlotsCount}/34 отключени парцела · Кликни парцел за гостуване
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => MAIN.closeModal()}
            aria-label="Затвори картата"
            className="comic-btn flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Main Split Layout: SVG Interactive Map + Control Sidebar */}
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4 lg:flex-row">
          {/* Interactive 7000x7000 SVG City Map */}
          <div className="flex flex-1 items-center justify-center rounded-lg border-2 border-[#0b0e13] bg-[#0e131b] p-2">
            <svg
              viewBox="0 0 700 700"
              className="aspect-square max-h-[66vh] w-full max-w-[540px] rounded border border-slate-800 bg-[#151b24]"
            >
              <defs>
                <pattern
                  id="locked-hatch"
                  width="14"
                  height="14"
                  patternTransform="rotate(45 0 0)"
                  patternUnits="userSpaceOnUse"
                >
                  <rect width="14" height="14" fill="rgba(127, 29, 29, 0.34)" />
                  <line x1="0" y1="0" x2="0" y2="14" stroke="#ef4444" strokeWidth="3.5" strokeOpacity="0.55" />
                </pattern>
              </defs>

              {/* Base & Expansion Districts */}
              {CONFIG.DISTRICTS.map((d) => {
                const locked = d.minTier > tier;
                const isNarrow = d.w <= 1050;
                const cx = (d.x + d.w / 2) * s;
                let labelY = (d.y + d.h / 2) * s;
                let lockY = labelY + 16;
                let mapLabel = d.nameBg;
                if (d.id === 'tier2_neon_hills_north') {
                  mapLabel = 'Неонови Хълмове (Север)';
                  labelY = 20;
                  lockY = 34;
                } else if (d.id === 'tier2_neon_hills_east') {
                  mapLabel = 'Неонови Хълмове';
                  labelY = 122;
                  lockY = 138;
                } else if (d.id === 'tier3_airport_west') {
                  mapLabel = 'Летище';
                  labelY = 46;
                  lockY = 62;
                } else if (d.id === 'tier3_bunker') {
                  mapLabel = 'Подземният Бункер';
                  labelY = 622;
                  lockY = 636;
                } else if (d.id === 'residential') {
                  labelY = (d.y + 180) * s;
                } else if (d.id === 'industrial') {
                  labelY = (d.y + 180) * s;
                } else if (d.id === 'central_square') {
                  labelY = (d.y + 180) * s;
                }
                return (
                  <g key={d.id}>
                    <rect
                      x={d.x * s}
                      y={d.y * s}
                      width={d.w * s}
                      height={d.h * s}
                      fill={locked ? 'url(#locked-hatch)' : d.color}
                      stroke={locked ? '#ef4444' : '#475569'}
                      strokeWidth={locked ? 2.5 : 1.5}
                      strokeDasharray={locked ? '8 5' : undefined}
                    />
                    <text
                      x={cx}
                      y={labelY}
                      textAnchor="middle"
                      fill={locked ? '#fecaca' : '#e2e8f0'}
                      fontSize={isNarrow ? 10 : 12}
                      fontWeight="800"
                      opacity={locked ? 0.96 : 0.85}
                    >
                      {mapLabel}
                    </text>
                    {locked && (
                      <text
                        x={cx}
                        y={lockY}
                        textAnchor="middle"
                        fill="#f87171"
                        fontSize={isNarrow ? 10 : 12}
                        fontWeight="900"
                      >
                        🔒 {d.minTier === 2 ? '11+ ИГРАЧИ' : '21+ ИГРАЧИ'}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Main Roads */}
              <rect x="342" y="0" width="16" height="700" fill="#1e2430" opacity="0.7" />
              <rect x="0" y="342" width="700" height="16" fill="#1e2430" opacity="0.7" />
              <rect x="100" y="48" width="520" height="10" fill="#ca8a04" opacity={tier >= 2 ? 0.65 : 0.25} />
              <rect x="44" y="120" width="20" height="510" fill="#94a3b8" opacity={tier >= 3 ? 0.6 : 0.2} />

              {/* Central Fountain */}
              <circle cx={350} cy={350} r={10} fill="#4ade80" stroke="#090c10" strokeWidth="2" />

              {/* All 34 Numbered House Plots (Clickable!) */}
              {snap.housePlots.map((plot) => {
                const unlocked = plot.sectorTier <= tier;
                return (
                  <g
                    key={plot.plotNumber}
                    className={unlocked ? 'cursor-pointer' : 'cursor-not-allowed'}
                    onClick={() => {
                      if (unlocked) {
                        MAIN.teleportToPlot(plot.plotNumber, !plot.isPlayerPlot);
                      }
                    }}
                  >
                    <rect
                      x={plot.x * s}
                      y={plot.y * s}
                      width={plot.w * s}
                      height={plot.h * s}
                      rx={3}
                      fill={
                        plot.isPlayerPlot
                          ? '#a3ff12'
                          : plot.isPartyFriend
                          ? '#2dd4bf'
                          : unlocked
                          ? '#38bdf8'
                          : '#334155'
                      }
                      stroke="#090c10"
                      strokeWidth="1.5"
                      opacity={unlocked ? 0.95 : 0.4}
                    />
                    <text
                      x={(plot.x + plot.w / 2) * s}
                      y={(plot.y + plot.h / 2 + 35) * s}
                      textAnchor="middle"
                      fill="#090c10"
                      fontSize="9"
                      fontWeight="900"
                    >
                      #{plot.plotNumber}
                    </text>
                  </g>
                );
              })}

              {/* Metro Stations */}
              {CONFIG.BUILDINGS.filter((b) => b.id.startsWith('metro_')).map((m) => {
                const unlocked = !m.minTier || m.minTier <= tier;
                return (
                  <g
                    key={m.id}
                    className={unlocked ? 'cursor-pointer' : ''}
                    onClick={() => unlocked && MAIN.metroTravel(m.id)}
                  >
                    <circle
                      cx={(m.x + m.w / 2) * s}
                      cy={(m.y + m.h / 2) * s}
                      r={10}
                      fill={unlocked ? '#0ea5e9' : '#475569'}
                      stroke="#ffffff"
                      strokeWidth="2"
                    />
                    <text
                      x={(m.x + m.w / 2) * s}
                      y={(m.y + m.h / 2 + 38) * s}
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="10"
                      fontWeight="900"
                    >
                      M
                    </text>
                  </g>
                );
              })}

              {/* Roaming AI Citizens */}
              {snap.aiPositions.map((ai, i) => (
                <circle
                  key={i}
                  cx={ai.x * s}
                  cy={ai.y * s}
                  r={4}
                  fill={ai.isCoopAlly ? '#4ade80' : '#facc15'}
                  stroke="#090c10"
                  strokeWidth="1"
                />
              ))}

              {/* Active Operation Marker */}
              {snap.activeOperation && (
                <circle
                  cx={snap.activeOperation.targetX * s}
                  cy={snap.activeOperation.targetY * s}
                  r={11}
                  fill="none"
                  stroke="#f97316"
                  strokeWidth="3"
                />
              )}

              {/* Player Marker */}
              <circle
                cx={snap.playerX * s}
                cy={snap.playerY * s}
                r={7}
                fill="#ffffff"
                stroke="#a3ff12"
                strokeWidth="3"
              />
            </svg>
          </div>

          {/* Right Sidebar: Population Control, Legend, Metro & Quick Visit */}
          <div className="flex w-full flex-col gap-3 lg:w-72">
            {/* Solo Population Expansion Control */}
            <div className="rounded-lg border border-slate-700 bg-[#141a24] p-3.5">
              <div className="mb-2 flex items-center justify-between text-xs font-extrabold text-white">
                <span className="flex items-center gap-1.5">
                  <Users className="h-4 w-4 text-[#a3ff12]" />
                  Популация на града
                </span>
                <span className="font-mono-num text-[#a3ff12]">Ниво {tier}/3</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {CONFIG.POPULATION_PRESETS.map((pop) => (
                  <button
                    key={pop}
                    type="button"
                    onClick={() => MAIN.setPopulation(pop)}
                    className={`comic-btn rounded py-1.5 text-xs font-extrabold whitespace-nowrap ${
                      snap.population === pop
                        ? 'bg-[#a3ff12] text-[#090d12]'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {pop}
                  </button>
                ))}
              </div>
              <div className="mt-2 space-y-1 text-[11px] text-slate-400">
                <div className={tier >= 1 ? 'text-emerald-300' : ''}>
                  • До 10 играчи: 5 квартала, 12 парцела, 3 операции
                </div>
                <div className={tier >= 2 ? 'text-emerald-300' : 'text-red-300'}>
                  • 11+ играчи: Неонови Хълмове (+10 парцела, Метро, Оп. 4)
                </div>
                <div className={tier >= 3 ? 'text-emerald-300' : 'text-red-300'}>
                  • 21+ играчи: Летище и Бункер (+12 парцела, Метро, Оп. 5)
                </div>
              </div>
            </div>

            {/* Quick Navigation & Visiting */}
            <div className="rounded-lg border border-slate-700 bg-[#141a24] p-3.5">
              <div className="mb-2 text-xs font-extrabold text-white">Бърз достъп и Гостуване</div>
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => MAIN.teleportToPlot(1, false)}
                  className="comic-btn flex items-center justify-between rounded bg-[#22c55e] px-3 py-2 text-xs font-extrabold text-[#06140a]"
                >
                  <span>Парцел #1 (Твоята Къща)</span>
                  <Home className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => MAIN.teleportToPlot(2, true)}
                  className="comic-btn flex items-center justify-between rounded bg-sky-500 px-3 py-2 text-xs font-extrabold text-slate-950"
                >
                  <span>Гостувай: Парцел #2</span>
                  <Users className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => MAIN.openModal({ kind: 'operations' })}
                  className="comic-btn flex items-center justify-between rounded bg-orange-500 px-3 py-2 text-xs font-extrabold text-slate-950"
                >
                  <span>Щаб Големи Операции</span>
                  <Swords className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Metro Stations Fast Travel */}
            <div className="rounded-lg border border-slate-700 bg-[#141a24] p-3.5">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold text-sky-300">
                <TrainFront className="h-4 w-4" />
                Метро Мрежа
              </div>
              <div className="space-y-1.5">
                {CONFIG.BUILDINGS.filter((b) => b.id.startsWith('metro_')).map((m) => {
                  const unlocked = !m.minTier || m.minTier <= tier;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => MAIN.metroTravel(m.id)}
                      className={`comic-btn flex w-full items-center justify-between rounded px-2.5 py-1.5 text-xs font-bold ${
                        unlocked
                          ? 'bg-slate-800 text-white hover:bg-slate-700'
                          : 'cursor-not-allowed bg-slate-900 text-slate-500'
                      }`}
                    >
                      <span>{m.shortNameBg}</span>
                      {unlocked ? (
                        <span className="text-[10px] text-[#a3ff12]">ПЪТУВАЙ</span>
                      ) : (
                        <span className="flex items-center gap-1 text-[10px] text-red-400">
                          <Lock className="h-3 w-3" />
                          {m.minTier === 2 ? '11+' : '21+'}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------------
// METRO NETWORK MODAL
// ----------------------------------------------------------------------------
const MetroModal: React.FC<{ snap: HudSnapshot }> = ({ snap }) => {
  const destinations = [
    ...CONFIG.BUILDINGS.filter((b) => b.id.startsWith('metro_')),
    CONFIG.BUILDINGS.find((b) => b.id === 'house')!,
  ];

  return (
    <div className="comic-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="comic-panel comic-modal-slide-in w-full max-w-md rounded-xl p-5">
        <div className="mb-4 flex items-center justify-between border-b border-slate-700 pb-3">
          <div className="flex items-center gap-2">
            <TrainFront className="h-5 w-5 text-sky-400" />
            <h2 className="font-display text-lg text-white">МЕТРО SHAMABOND</h2>
          </div>
          <button
            type="button"
            onClick={() => MAIN.closeModal()}
            aria-label="Затвори метро"
            className="comic-btn flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800 text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-2.5">
          {destinations.map((dest) => {
            const unlocked = !dest.minTier || dest.minTier <= snap.expansionTier;
            return (
              <button
                key={dest.id}
                type="button"
                disabled={!unlocked}
                onClick={() => MAIN.metroTravel(dest.id)}
                className={`comic-btn flex w-full items-center justify-between rounded-lg p-3 text-left ${
                  unlocked
                    ? 'bg-slate-800 text-white hover:bg-slate-700'
                    : 'cursor-not-allowed bg-slate-900 text-slate-500'
                }`}
              >
                <div>
                  <div className="font-display text-sm">{dest.nameBg}</div>
                  <div className="text-[11px] text-slate-400">{dest.descriptionBg}</div>
                </div>
                {unlocked ? (
                  <span className="shrink-0 rounded bg-[#a3ff12] px-2 py-1 text-[10px] font-extrabold text-[#090d12]">
                    ПЪТУВАЙ
                  </span>
                ) : (
                  <span className="flex shrink-0 items-center gap-1 text-xs font-bold text-red-400">
                    <Lock className="h-3.5 w-3.5" />
                    {dest.minTier === 2 ? '11+' : '21+'}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------------
// BIG OPERATIONS HQ MODAL (3 Base + Op 4 Highway Blockade + Op 5 Co-op Bunker)
// ----------------------------------------------------------------------------
const OperationsModal: React.FC<{ snap: HudSnapshot }> = ({ snap }) => {
  return (
    <div className="comic-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3">
      <div className="comic-panel comic-modal-slide-in flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl">
        <div className="flex items-center justify-between border-b border-slate-700 px-5 py-3">
          <div>
            <h2 className="font-display text-lg text-orange-400">
              ЩАБ ЗА ГОЛЕМИ ОПЕРАЦИИ (НИВО {snap.expansionTier}/3)
            </h2>
            <p className="text-xs text-slate-400">
              Увеличи популацията на града (11+ / 21+ играчи), за да отключиш Операция 4 и Кооперативна Операция 5!
            </p>
          </div>
          <button
            type="button"
            onClick={() => MAIN.closeModal()}
            aria-label="Затвори операции"
            className="comic-btn flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="custom-scroll flex-1 space-y-3 overflow-y-auto p-5">
          {CONFIG.OPERATIONS.map((op) => {
            const unlocked = op.minTier <= snap.expansionTier;
            return (
              <div
                key={op.id}
                className={`rounded-lg border p-4 ${
                  unlocked
                    ? 'border-slate-700 bg-[#141a24]'
                    : 'border-red-900/60 bg-[#141016] opacity-80'
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-sm text-white">{op.titleBg}</h3>
                      {op.coopAiAllies && (
                        <span className="rounded bg-emerald-900/80 px-1.5 py-0.5 text-[10px] font-bold text-[#a3ff12]">
                          КООПЕРАТИВНА С AI ГЕРОИ
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">{op.subtitleBg}</div>
                    <ul className="mt-2 space-y-0.5 text-[11px] text-slate-300">
                      {op.phasesBg.map((ph, idx) => (
                        <li key={idx}>• {ph}</li>
                      ))}
                    </ul>
                    <div className="mt-2 font-mono-num text-xs font-bold text-emerald-400">
                      Награда: {formatCost(op.reward)}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!unlocked}
                    onClick={() => MAIN.startOperation(op.id)}
                    className={`comic-btn shrink-0 rounded-lg px-4 py-2.5 text-xs font-extrabold whitespace-nowrap ${
                      unlocked
                        ? 'bg-orange-500 text-slate-950 hover:bg-orange-400'
                        : 'cursor-not-allowed bg-slate-800 text-red-400'
                    }`}
                  >
                    {unlocked
                      ? 'СТАРТИРАЙ'
                      : `ЗАКЛЮЧЕНА (${op.minTier === 2 ? '11+' : '21+'} ИГРАЧИ)`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------------
// BUILDING INTERACTION MODAL (Missions, Market 4 Villagers, Night Merchant, Orders)
// ----------------------------------------------------------------------------
const BuildingModal: React.FC<{ snap: HudSnapshot; building: NonNullable<HudSnapshot['activeModal']> & { kind: 'building' } }> = ({
  snap,
  building: modalData,
}) => {
  const b = modalData.building;
  const [villagerIdx, setVillagerIdx] = useState(0);

  if (b.id === 'house') {
    return <HouseModal snap={snap} />;
  }

  return (
    <div className="comic-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="comic-panel comic-modal-slide-in flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl">
        <div className="flex items-center justify-between border-b border-slate-700 px-5 py-3">
          <div>
            <h2 className="font-display text-lg text-[#a3ff12]">{b.nameBg.toUpperCase()}</h2>
            <p className="text-xs text-slate-400">{b.descriptionBg}</p>
          </div>
          <button
            type="button"
            onClick={() => MAIN.closeModal()}
            aria-label="Затвори сграда"
            className="comic-btn flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="custom-scroll flex-1 overflow-y-auto p-5">
          {/* 4 City Mission Buildings */}
          {(b.id === 'fire_station' ||
            b.id === 'police_station' ||
            b.id === 'neon_tower' ||
            b.id === 'courier_center') && (
            <div className="space-y-4">
              <div className="rounded-lg border border-slate-700 bg-[#141a24] p-4">
                <div className="flex items-center gap-2 font-display text-sm text-white">
                  {b.id === 'fire_station' && <Flame className="h-4 w-4 text-orange-400" />}
                  {b.id === 'police_station' && <Shield className="h-4 w-4 text-sky-400" />}
                  {b.id === 'neon_tower' && <Cpu className="h-4 w-4 text-[#a3ff12]" />}
                  {b.id === 'courier_center' && <Store className="h-4 w-4 text-amber-400" />}
                  <span>
                    {b.id === 'fire_station' && 'Мисия: Пожарна тревога'}
                    {b.id === 'police_station' && 'Мисия: Полицейско преследване'}
                    {b.id === 'neon_tower' && 'Мисия: Неонова поддръжка (3-сек верига)'}
                    {b.id === 'courier_center' && 'Мисия: Куриерска пратка (без стрелба)'}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  {b.id === 'fire_station' &&
                    'Стигни до горящата сграда, изгаси 3 огнища и разбий 2 паднали греди с Атака. Награда: +7 Дъски, +6 Тухли, +65 Монети.'}
                  {b.id === 'police_station' &&
                    'Преследвай бягащия крадец през площада, докато той хвърля препятствия зад гърба си. Награда: +6 Метал, +115 Монети.'}
                  {b.id === 'neon_tower' &&
                    'Стигни до повредения неонов билборд, отблъсни охранителните дронове и реши 3-секундната верига. Награда: +5 Неонови чипове, +85 Монети.'}
                  {b.id === 'courier_center' &&
                    'Занеси крехка пратка през градския трафик за 42 секунди (оръжието е заключено!). Награда: +110 Монети, +2 Храна, +2 Бартер.'}
                </p>
                {snap.isNight && (
                  <p className="mt-2 text-xs font-bold text-[#a3ff12]">
                    Активна Неонова Нощ: Всички награди са умножени по x1.5!
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  const map = {
                    fire_station: 'fire',
                    police_station: 'police',
                    neon_tower: 'neon',
                    courier_center: 'courier',
                  } as const;
                  MAIN.startCityMission(map[b.id as keyof typeof map]);
                }}
                className="comic-btn w-full rounded-lg bg-[#22c55e] py-3 font-display text-sm text-[#06140a] hover:bg-[#4ade80]"
              >
                ПРИЕМИ МИСИЯТА
              </button>
            </div>
          )}

          {/* Central Bank (Финансов квартал) */}
          {b.id === 'bank' && (
            <div className="space-y-4">
              <div className="rounded-lg border-2 border-[#0a0b12] bg-[#141a28] p-4">
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm text-emerald-300">
                    Централен Трезор SHAMABOND
                  </span>
                  <span className="font-mono-num text-xs font-bold text-[#facc15]">
                    В раницата: {snap.profile.bag.coins} 💰
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  В Личния сейф в къщата ти са защитени{' '}
                  <strong className="text-[#a3ff12]">{snap.profile.house.safe.coins} монети</strong>.
                  Поеми охраната на бронирания банков конвой във Финансовия квартал за голям бонус!
                </p>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => MAIN.startOperation('op_2_convoy')}
                  className="comic-btn rounded-lg bg-[#a3ff12] py-3 font-display text-xs text-[#090d12] hover:bg-[#b8ff42]"
                >
                  ОПЕРАЦИЯ 2: КОНВОЙ НА БАНКАТА
                </button>
                <button
                  type="button"
                  onClick={() => MAIN.openModal({ kind: 'backpack' })}
                  className="comic-btn rounded-lg bg-[#1e293b] py-3 font-display text-xs text-white hover:bg-slate-700"
                >
                  ОТВОРИ РАНИЦАТА
                </button>
              </div>
            </div>
          )}

          {/* Market with 4 Specialized Villagers */}
          {b.id === 'market' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {CONFIG.MARKET_VILLAGERS.map((v, idx) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setVillagerIdx(idx)}
                    className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                      villagerIdx === idx
                        ? 'border-[#a3ff12] bg-[#18261e]'
                        : 'border-slate-700 bg-[#121720] hover:bg-slate-800'
                    }`}
                  >
                    <div className="text-xs font-extrabold text-white">{v.nameBg}</div>
                    <div className="text-[10px] text-slate-400">{v.roleBg}</div>
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                {CONFIG.MARKET_VILLAGERS[villagerIdx].trades.map((tr) => {
                  const affordable = canAfford(snap.profile.bag, tr.cost);
                  return (
                    <div
                      key={tr.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-700 bg-[#141a24] p-3"
                    >
                      <div>
                        <div className="text-xs font-bold text-white">{tr.labelBg}</div>
                        <div className="font-mono-num text-[11px] text-slate-400">
                          Цена: {formatCost(tr.cost)}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!affordable}
                        onClick={() => MAIN.executeTrade(tr.cost, tr.reward, tr.effect)}
                        className={`comic-btn rounded px-3.5 py-1.5 text-xs font-extrabold ${
                          affordable
                            ? 'bg-[#a3ff12] text-[#090d12]'
                            : 'cursor-not-allowed bg-slate-800 text-slate-500'
                        }`}
                      >
                        ОБМЕНИ
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Secret Night Merchant */}
          {b.id === 'night_merchant' && (
            <div className="space-y-2.5">
              <div className="rounded-lg border border-[#a3ff12]/40 bg-[#15221b] p-3 text-xs text-[#a3ff12]">
                Тайни нощни оферти — само в тъмната уличка зад площада!
              </div>
              {CONFIG.NIGHT_MERCHANT_TRADES.map((tr) => {
                const affordable = canAfford(snap.profile.bag, tr.cost);
                return (
                  <div
                    key={tr.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-700 bg-[#141a24] p-3"
                  >
                    <div>
                      <div className="text-xs font-bold text-white">{tr.labelBg}</div>
                      <div className="font-mono-num text-[11px] text-slate-400">
                        Цена: {formatCost(tr.cost)}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!affordable}
                      onClick={() => MAIN.executeTrade(tr.cost, tr.reward)}
                      className={`comic-btn rounded px-3.5 py-1.5 text-xs font-extrabold ${
                        affordable
                          ? 'bg-[#a3ff12] text-[#090d12]'
                          : 'cursor-not-allowed bg-slate-800 text-slate-500'
                      }`}
                    >
                      КУПИ
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Emergency Orders Board */}
          {b.id === 'orders_board' && (
            <div className="space-y-2.5">
              {CONFIG.EMERGENCY_ORDERS.map((ord) => {
                const affordable = canAfford(snap.profile.bag, ord.cost);
                return (
                  <div
                    key={ord.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-700 bg-[#141a24] p-3.5"
                  >
                    <div>
                      <div className="text-xs font-bold text-[#facc15]">{ord.titleBg}</div>
                      <div className="text-[11px] text-slate-300">{ord.descBg}</div>
                      <div className="mt-1 font-mono-num text-[11px] text-emerald-400">
                        Награда: {formatCost(ord.reward)}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!affordable}
                      onClick={() => MAIN.executeTrade(ord.cost, ord.reward)}
                      className={`comic-btn rounded px-3.5 py-1.5 text-xs font-extrabold ${
                        affordable
                          ? 'bg-[#facc15] text-[#090d12]'
                          : 'cursor-not-allowed bg-slate-800 text-slate-500'
                      }`}
                    >
                      ПРЕДАЙ
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------------
// PAUSE & COMBAT v2 RESULTS MODALS
// ----------------------------------------------------------------------------
export const GameModals: React.FC<GameModalsProps> = ({ snap }) => {
  if (snap.activeModal?.kind === 'combat_lobby') {
    return <CombatLobbyModal snap={snap} />;
  }
  if (snap.activeModal?.kind === 'match_queue') {
    return <MatchQueueModal snap={snap} />;
  }
  if (snap.activeModal?.kind === 'settings') {
    return <SettingsModal snap={snap} />;
  }
  if (snap.activeModal?.kind === 'heroes') {
    return <HeroesModal snap={snap} />;
  }
  if (snap.activeModal?.kind === 'profile') {
    return <ProfileModal snap={snap} />;
  }
  if (snap.activeModal?.kind === 'friends') {
    return <FriendsPartyModal snap={snap} />;
  }
  if (snap.activeModal?.kind === 'clan') {
    return <ClanModal snap={snap} />;
  }
  if (snap.activeModal?.kind === 'inbox') {
    return <InboxDailyModal snap={snap} />;
  }
  if (snap.activeModal?.kind === 'leaderboard') {
    return <LeaderboardModal snap={snap} />;
  }
  if (snap.activeModal?.kind === 'backpack') {
    return <BackpackModal snap={snap} />;
  }
  if (snap.activeModal?.kind === 'circuit') {
    return <NeonCircuitMiniGame />;
  }
  if (snap.activeModal?.kind === 'guest_house') {
    return <GuestHouseModal plot={snap.activeModal.plot} />;
  }
  if (snap.activeModal?.kind === 'full_map') {
    return <FullMapModal snap={snap} />;
  }
  if (snap.activeModal?.kind === 'metro') {
    return <MetroModal snap={snap} />;
  }
  if (snap.activeModal?.kind === 'operations') {
    return <OperationsModal snap={snap} />;
  }
  if (snap.activeModal?.kind === 'building') {
    return <BuildingModal snap={snap} building={snap.activeModal} />;
  }

  // Pause Modal
  if (snap.screen === 'paused') {
    const modeLabel =
      snap.mode === 'city'
        ? 'Град SHAMABOND'
        : `${COMBAT_MODES[snap.arena.combatMode].titleBg} · ${snap.arena.mapNameBg}`;
    return (
      <div
        key="pause-modal"
        className="comic-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      >
        <div className="comic-panel comic-modal-slide-in w-full max-w-sm rounded-xl p-5 text-center">
          <h2 className="font-display text-2xl text-[#a3ff12]">ПАУЗА</h2>
          <p className="mt-1 text-xs text-slate-400">{modeLabel}</p>
          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => MAIN.togglePause()}
              className="comic-btn rounded-lg bg-[#22c55e] py-2.5 font-display text-sm text-[#06140a]"
            >
              ПРОДЪЛЖИ
            </button>
            <button
              type="button"
              onClick={() => MAIN.openModal({ kind: 'settings' })}
              className="comic-btn rounded-lg bg-slate-800 py-2.5 text-xs font-bold text-white"
            >
              НАСТРОЙКИ
            </button>
            {snap.mode === 'arena' && (
              <>
                <button
                  type="button"
                  onClick={() => MAIN.openCombatLobby()}
                  className="comic-btn rounded-lg bg-red-600 py-2.5 text-xs font-bold text-white hover:bg-red-500"
                >
                  БОЙНО ЛОБИ (СМЕНИ РЕЖИМ)
                </button>
                <button
                  type="button"
                  onClick={() => MAIN.enterCity()}
                  className="comic-btn rounded-lg bg-slate-700 py-2.5 text-xs font-bold text-white"
                >
                  ОБРАТНО В ГРАДА
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => MAIN.returnToTitle()}
              className="comic-btn rounded-lg bg-slate-900 py-2.5 text-xs font-bold text-slate-300"
            >
              СТАРТОВ ЕКРАН
            </button>
          </div>
        </div>
      </div>
    );
  }

  // COMBAT v2 + Pre-Art Master Patch Post-Match Scoreboard & MVP Results Modal
  if (snap.screen === 'gameover' && snap.arena.result) {
    const r = snap.arena.result;
    const isTeamMode = r.mode === 'team3v3' || r.mode === 'clan12v12';
    const isWin = isTeamMode ? Boolean(r.won) : r.rank <= 5;
    const headingText = isTeamMode
      ? r.won
        ? r.mode === 'clan12v12'
          ? `ПОБЕДА В КЛАНОВА ВОЙНА! (${r.blueScore ?? 0} — ${r.redScore ?? 0})`
          : `ПОБЕДА В 3v3 АРЕНА! (${r.blueScore ?? 0} — ${r.redScore ?? 0})`
        : r.mode === 'clan12v12'
        ? `ЗАГУБА В КЛАНОВА ВОЙНА (${r.blueScore ?? 0} — ${r.redScore ?? 0})`
        : `ЗАГУБА В 3v3 АРЕНА (${r.blueScore ?? 0} — ${r.redScore ?? 0})`
      : r.rank === 1
      ? 'ПОБЕДА! #1 В АРЕНАТА!'
      : `РЕЗУЛТАТ: #${r.rank} / 16`;

    return (
      <div
        key="arena-result-modal"
        data-testid="arena-result-modal"
        className="comic-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3"
      >
        <div className="comic-panel comic-modal-slide-in flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl p-5 text-center">
          <div className="flex flex-wrap items-center justify-center gap-2">
            {isWin ? (
              <Trophy className="h-8 w-8 text-[#facc15]" />
            ) : (
              <Swords className="h-8 w-8 text-red-400" />
            )}
            <h2 className="font-display text-xl text-white">{headingText}</h2>
            {(r.isMvp || snap.arena.playerIsMvp) && (
              <span
                data-testid="mvp-badge"
                className="flex items-center gap-1 rounded-md border border-[#facc15] bg-amber-950/90 px-2.5 py-1 font-display text-xs text-[#facc15] shadow"
              >
                <Award className="h-3.5 w-3.5" />
                ★ MVP (+2 Купи)
              </span>
            )}
          </div>
          <div className="mt-0.5 text-[11px] font-bold uppercase tracking-wider text-[#a3ff12]">
            {COMBAT_MODES[snap.arena.combatMode].titleBg} · {snap.arena.mapNameBg} · Време: {Math.round(snap.arena.elapsed)}с
          </div>

          {/* Rewards Row */}
          <div className="mt-3 grid grid-cols-3 gap-2 font-mono-num">
            <div className="rounded-lg border border-slate-700 bg-[#141a24] p-2">
              <div className="text-[10px] text-slate-400">КУПИ</div>
              <div
                className={`text-lg font-bold ${
                  r.trophyDelta > 0
                    ? 'text-[#a3ff12]'
                    : r.trophyDelta < 0
                    ? 'text-red-400'
                    : 'text-slate-300'
                }`}
              >
                {r.trophyDelta > 0 ? `+${r.trophyDelta}` : r.trophyDelta}
              </div>
            </div>
            <div className="rounded-lg border border-slate-700 bg-[#141a24] p-2">
              <div className="text-[10px] text-slate-400">МОНЕТИ</div>
              <div className="flex items-center justify-center gap-1 text-lg font-bold text-[#facc15]">
                <Coins className="h-4 w-4" />+{r.coins}
              </div>
            </div>
            <div className="rounded-lg border border-slate-700 bg-[#141a24] p-2">
              <div className="text-[10px] text-slate-400">МАТЕРИАЛИ</div>
              <div className="flex items-center justify-center gap-1 text-xs font-bold text-emerald-400">
                <Sparkles className="h-3.5 w-3.5" />
                {r.wood + r.bricks + r.metal + r.chips > 0
                  ? `+${r.wood}/${r.bricks}/${r.metal}/${r.chips}`
                  : '0'}
              </div>
            </div>
          </div>

          {/* Post-Match Stats Table (Елиминации, Щети, Искри + MVP) */}
          {snap.arena.scoreboard.length > 0 && (
            <div className="custom-scroll mt-3 flex-1 overflow-y-auto rounded-lg border border-slate-700 bg-[#0e131b] text-left">
              <table className="w-full text-xs">
                <thead className="border-b border-slate-800 bg-[#131924] text-[10px] uppercase text-slate-400">
                  <tr>
                    <th className="px-3 py-2">Боец</th>
                    <th className="px-2 py-2 text-center">Елиминации</th>
                    <th className="px-2 py-2 text-center">Щети</th>
                    <th className="px-2 py-2 text-center">Искри</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 font-mono-num">
                  {snap.arena.scoreboard.slice(0, 8).map((row) => (
                    <tr
                      key={row.id}
                      className={
                        row.isPlayer
                          ? 'bg-[#17281c] text-white'
                          : row.teamId === 0
                          ? 'bg-sky-950/25 text-sky-100'
                          : 'text-slate-300'
                      }
                    >
                      <td className="px-3 py-1.5 font-sans font-bold">
                        <span>{row.name}</span>
                        {row.isMvp && (
                          <span className="ml-1.5 rounded bg-[#facc15] px-1.5 py-0.5 font-mono-num text-[9px] font-black text-slate-950">
                            MVP
                          </span>
                        )}
                      </td>
                      <td className="px-2 py-1.5 text-center font-bold text-[#a3ff12]">{row.kills}</td>
                      <td className="px-2 py-1.5 text-center">{row.damage}</td>
                      <td className="px-2 py-1.5 text-center text-amber-300">⚡{row.sparks}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              data-start="true"
              onClick={() => MAIN.replayCombatMatch()}
              className="comic-btn flex-1 rounded-lg bg-[#a3ff12] py-2.5 font-display text-xs text-[#090d12]"
            >
              ИГРАЙ ПАК
            </button>
            <button
              type="button"
              onClick={() => MAIN.openCombatLobby()}
              className="comic-btn flex-1 rounded-lg bg-red-600 py-2.5 font-display text-xs text-white"
            >
              БОЙНО ЛОБИ
            </button>
            <button
              type="button"
              onClick={() => MAIN.enterCity()}
              className="comic-btn flex-1 rounded-lg bg-slate-700 py-2.5 font-display text-xs text-white"
            >
              КЪМ ГРАДА
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
