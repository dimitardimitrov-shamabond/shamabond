import React, { useRef, useState } from 'react';
import { Smile } from 'lucide-react';
import { INPUT } from '../game/input';
import { CONFIG } from '../game/config';
import { MAIN } from '../game/main';
import { QUICK_EMOTES } from '../game/social';

interface TouchControlsProps {
  superCharge: number;
  hunger: number;
  hoverboard: boolean;
  mode: 'city' | 'arena';
  interactHint: string | null;
  cctvActive: boolean;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  superCharge,
  hunger,
  hoverboard,
  mode,
  interactHint,
  cctvActive,
}) => {
  // Left Virtual Joystick State
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0, active: false });
  const joyPointerId = useRef<number | null>(null);
  const [emotesOpen, setEmotesOpen] = useState(false);

  // Right Attack Button (Tap = Auto-aim; Drag = Manual Aim Line)
  const attackOrigin = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const [attackKnob, setAttackKnob] = useState({ x: 0, y: 0, dragging: false });

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    updateJoy(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    updateJoy(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    joyPointerId.current = null;
    setJoyKnob({ x: 0, y: 0, active: false });
    INPUT.setJoystick(0, 0);
  };

  const updateJoy = (clientX: number, clientY: number) => {
    const el = joyBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.4;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setJoyKnob({ x: dx, y: dy, active: true });
    INPUT.setJoystick(dx / maxR, dy / maxR);
  };

  // Attack Tap / Drag-Aim handlers
  const handleAttackDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    attackOrigin.current = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
    setAttackKnob({ x: 0, y: 0, dragging: false });
  };

  const handleAttackMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const orig = attackOrigin.current;
    if (!orig || orig.pointerId !== e.pointerId) return;
    const dx = e.clientX - orig.x;
    const dy = e.clientY - orig.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 14) {
      const clamped = Math.min(dist, 34);
      const angle = Math.atan2(dy, dx);
      setAttackKnob({
        x: Math.cos(angle) * clamped,
        y: Math.sin(angle) * clamped,
        dragging: true,
      });
      INPUT.setManualAim(true, angle);
    }
  };

  const handleAttackUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const orig = attackOrigin.current;
    if (!orig || orig.pointerId !== e.pointerId) return;
    const dx = e.clientX - orig.x;
    const dy = e.clientY - orig.y;
    const dist = Math.hypot(dx, dy);
    attackOrigin.current = null;
    setAttackKnob({ x: 0, y: 0, dragging: false });
    if (dist > 14) {
      INPUT.releaseManualAim(Math.atan2(dy, dx));
    } else {
      INPUT.setManualAim(false, 0);
      INPUT.triggerAttackTap();
    }
  };

  const superReady = superCharge >= CONFIG.SUPER_HITS_REQUIRED;
  const starving = hunger <= 0 && mode === 'city';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex items-end justify-between px-4 pb-4 sm:px-6 sm:pb-5 safe-x safe-bottom">
      {/* Left Virtual Joystick + Compact Quick Emotes Panel */}
      <div className="pointer-events-auto flex items-end gap-2.5">
        <div
          ref={joyBaseRef}
          onPointerDown={handleJoyDown}
          onPointerMove={handleJoyMove}
          onPointerUp={handleJoyUp}
          onPointerCancel={handleJoyUp}
          aria-label="Джойстик за движение"
          className="relative flex h-28 w-28 items-center justify-center rounded-full border-[3px] border-[#0a0b12] bg-[#111524]/88 shadow-[4px_4px_0_#05060b,inset_0_2px_0_rgba(255,255,255,0.1)] touch-none"
        >
          <div className="h-14 w-14 rounded-full border-2 border-[#2a3450]/75" />
          <div
            style={{
              transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)`,
            }}
            className={`absolute h-12 w-12 rounded-full border-[3px] border-[#0a0b12] transition-colors ${
              joyKnob.active ? 'bg-[#a3ff12]' : 'bg-[#e2e8f0]'
            } shadow-[3px_3px_0_#05060b]`}
          />
        </div>

        {/* Quick Emotes Button & Popover (City & Battle Arenas) */}
        {!cctvActive && (
          <div className="relative flex flex-col items-start">
            {emotesOpen && (
              <div
                data-testid="quick-emotes-popover"
                className="comic-panel mb-2 grid w-52 grid-cols-2 gap-1.5 rounded-xl p-2"
              >
                {QUICK_EMOTES.map((em) => (
                  <button
                    key={em.id}
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      MAIN.triggerEmote(em.id);
                      setEmotesOpen(false);
                    }}
                    className="flex items-center gap-1.5 rounded-lg border-2 border-[#0a0b12] bg-[#171d32] px-2 py-1.5 text-left text-[11px] font-bold text-white hover:border-[#a3ff12] hover:bg-[#232c48] whitespace-nowrap"
                  >
                    <span className="text-sm">{em.icon}</span>
                    <span className="truncate">{em.textBg}</span>
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              tabIndex={-1}
              data-testid="quick-emotes-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                setEmotesOpen((prev) => !prev);
              }}
              aria-label="Бързи емотикони"
              className={`comic-btn flex h-11 w-11 items-center justify-center rounded-xl ${
                emotesOpen ? 'bg-[#a3ff12] text-[#090d12]' : 'bg-[#171d32]/95 text-white hover:bg-[#232c48]'
              }`}
            >
              <Smile className="h-5 w-5" />
            </button>
          </div>
        )}
      </div>

      {/* Right Action Cluster (Hidden while in CCTV mode) */}
      {!cctvActive && (
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          {/* Context prompt hint above Action button */}
          {interactHint && (
            <div className="sor-skew rounded-md border-[3px] border-[#0a0b12] bg-[#111524]/95 px-3 py-1 text-xs font-extrabold text-[#a3ff12] shadow-[4px_4px_0_#05060b]">
              <span className="sor-unskew inline-block">{interactHint}</span>
            </div>
          )}

          <div className="flex items-end gap-3">
            {/* Utility column: Sprint, Hoverboard, Action */}
            <div className="flex flex-col items-end gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  tabIndex={-1}
                  disabled={starving}
                  onPointerDown={(e) => {
                    e.currentTarget.blur();
                    INPUT.setTouchSprint(true);
                  }}
                  onPointerUp={() => INPUT.setTouchSprint(false)}
                  onPointerLeave={() => INPUT.setTouchSprint(false)}
                  onPointerCancel={() => INPUT.setTouchSprint(false)}
                  className={`comic-btn flex h-11 min-w-[78px] items-center justify-center rounded-lg px-2.5 text-xs font-extrabold whitespace-nowrap ${
                    starving
                      ? 'cursor-not-allowed bg-[#181e30] text-slate-500'
                      : 'bg-[#232c46] text-white hover:bg-[#2e3a5c]'
                  }`}
                >
                  Спринт
                </button>

                {mode === 'city' && (
                  <button
                    type="button"
                    tabIndex={-1}
                    disabled={starving}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      INPUT.triggerHoverboard();
                    }}
                    className={`comic-btn flex h-11 min-w-[94px] items-center justify-center rounded-lg px-2.5 text-xs font-extrabold whitespace-nowrap ${
                      starving
                        ? 'cursor-not-allowed bg-[#181e30] text-slate-500'
                        : hoverboard
                        ? 'bg-[#a3ff12] text-[#090d12]'
                        : 'bg-[#171e34] text-[#a3ff12] hover:bg-[#232d4a]'
                    }`}
                  >
                    Ховърборд
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                {/* Action Button (Tap or Hold) */}
                {mode === 'city' && (
                  <button
                    type="button"
                    tabIndex={-1}
                    onPointerDown={(e) => {
                      e.currentTarget.blur();
                      INPUT.setTouchAction(true);
                    }}
                    onPointerUp={() => INPUT.setTouchAction(false)}
                    onPointerLeave={() => INPUT.setTouchAction(false)}
                    onPointerCancel={() => INPUT.setTouchAction(false)}
                    className={`comic-btn flex h-14 w-24 flex-col items-center justify-center rounded-xl text-xs font-extrabold ${
                      interactHint
                        ? 'bg-[#22c55e] text-[#07110a]'
                        : 'bg-[#232c46] text-slate-100 hover:bg-[#2e3a5c]'
                    }`}
                  >
                    <span>Действие</span>
                    <span className="font-mono-num text-[10px] opacity-80">[E]</span>
                  </button>
                )}

                {/* SUPER Button */}
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    INPUT.triggerSuper();
                  }}
                  className={`comic-btn flex h-16 w-16 flex-col items-center justify-center rounded-full text-xs font-extrabold ${
                    superReady
                      ? 'bg-[#facc15] text-[#0a0b12]'
                      : 'bg-[#1a2238] text-slate-200'
                  }`}
                  aria-label={`СУПЕР (${superCharge} от ${CONFIG.SUPER_HITS_REQUIRED})`}
                >
                  <span className="font-display text-[11px] leading-tight">СУПЕР</span>
                  <span className="font-mono-num text-[11px] font-bold">
                    {superCharge}/{CONFIG.SUPER_HITS_REQUIRED}
                  </span>
                </button>
              </div>
            </div>

            {/* Primary Attack Button (Tap = Auto-Aim, Drag = Manual Aim) */}
            <button
              type="button"
              tabIndex={-1}
              onPointerDown={(e) => {
                e.currentTarget.blur();
                handleAttackDown(e);
              }}
              onPointerMove={handleAttackMove}
              onPointerUp={handleAttackUp}
              onPointerCancel={handleAttackUp}
              aria-label="Атака (тап за авто-прицел, плъзгане за ръчен прицел)"
              className="comic-btn relative flex h-24 w-24 flex-col items-center justify-center rounded-full bg-[#dc2626] text-white hover:bg-[#ef4444] touch-none"
            >
              <div
                style={{
                  transform: `translate(${attackKnob.x}px, ${attackKnob.y}px)`,
                }}
                className="pointer-events-none flex flex-col items-center"
              >
                <span className="font-display text-sm tracking-wide">АТАКА</span>
                <span className="font-mono-num text-[10px] opacity-90">
                  {attackKnob.dragging ? 'ПРИЦЕЛ' : 'ТАП / ПЛЪЗНИ'}
                </span>
              </div>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
