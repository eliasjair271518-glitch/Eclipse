import { useRef, useState } from 'react';
import { AttackKind } from '../game/types';

interface TouchControlsProps {
  onDirectionChange: (left: boolean, right: boolean, up: boolean, down: boolean) => void;
  onAttackPress: (kind: AttackKind, pressed: boolean) => void;
  fighterColor: 'red' | 'gold';
}

const STICK_MAX_RADIUS = 38;
const STICK_DEADZONE = 11;

export function TouchControls({
  onDirectionChange,
  onAttackPress,
  fighterColor,
}: TouchControlsProps) {
  const stickBaseRef = useRef<HTMLDivElement | null>(null);
  const stickPointerId = useRef<number | null>(null);
  const [knob, setKnob] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const [pressedBtn, setPressedBtn] = useState<Record<AttackKind, boolean>>({
    a: false,
    b: false,
    c: false,
    d: false,
  });

  const updateStickFromClient = (clientX: number, clientY: number) => {
    const el = stickBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, STICK_MAX_RADIUS);
    const nx = dist > 0 ? (dx / dist) * clamped : 0;
    const ny = dist > 0 ? (dy / dist) * clamped : 0;

    setKnob({ x: nx, y: ny, active: true });

    const left = nx < -STICK_DEADZONE;
    const right = nx > STICK_DEADZONE;
    const up = ny < -STICK_DEADZONE * 1.15;
    const down = ny > STICK_DEADZONE * 1.05;
    onDirectionChange(left, right, up, down);
  };

  const resetStick = () => {
    stickPointerId.current = null;
    setKnob({ x: 0, y: 0, active: false });
    onDirectionChange(false, false, false, false);
  };

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (stickPointerId.current !== null) return;
    stickPointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateStickFromClient(e.clientX, e.clientY);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerId.current !== e.pointerId) return;
    e.preventDefault();
    updateStickFromClient(e.clientX, e.clientY);
  };

  const handleStickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerId.current !== e.pointerId) return;
    e.preventDefault();
    resetStick();
  };

  const bindAttack = (kind: AttackKind) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      setPressedBtn((prev) => ({ ...prev, [kind]: true }));
      onAttackPress(kind, true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      setPressedBtn((prev) => ({ ...prev, [kind]: false }));
      onAttackPress(kind, false);
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      setPressedBtn((prev) => ({ ...prev, [kind]: false }));
      onAttackPress(kind, false);
    },
  });

  const strongStyle =
    fighterColor === 'red'
      ? 'border-red-400/70 bg-red-600/32 text-red-50'
      : 'border-amber-300/75 bg-amber-500/30 text-amber-50';

  const weakStyle = 'border-white/40 bg-black/38 text-white';

  const activeScale = (kind: AttackKind) => (pressedBtn[kind] ? 'scale-90 brightness-125' : '');

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex items-end justify-between px-[3.5%] pb-[3.2%]">
      {/* LEFT: Classic Virtual Joystick */}
      <div
        ref={stickBaseRef}
        role="application"
        aria-label="Joystick de movimiento"
        onPointerDown={handleStickDown}
        onPointerMove={handleStickMove}
        onPointerUp={handleStickUp}
        onPointerCancel={handleStickUp}
        className="pointer-events-auto relative flex h-[112px] w-[112px] touch-none items-center justify-center rounded-full border-2 border-white/25 bg-black/32 backdrop-blur-[2px] sm:h-[130px] sm:w-[130px]"
      >
        {/* Subtle cardinal direction ticks */}
        <span className="pointer-events-none absolute top-2 text-[10px] font-bold text-white/45">▲</span>
        <span className="pointer-events-none absolute bottom-2 text-[10px] font-bold text-white/45">▼</span>
        <span className="pointer-events-none absolute left-2.5 text-[10px] font-bold text-white/45">◀</span>
        <span className="pointer-events-none absolute right-2.5 text-[10px] font-bold text-white/45">▶</span>

        {/* Inner guide ring */}
        <div className="pointer-events-none h-11 w-11 rounded-full border border-white/15 sm:h-12 sm:w-12" />

        {/* Draggable Thumb Knob */}
        <div
          className={`pointer-events-none absolute h-12 w-12 rounded-full border-2 shadow-[0_4px_14px_rgba(0,0,0,0.65)] transition-transform duration-75 sm:h-14 sm:w-14 ${
            knob.active
              ? fighterColor === 'red'
                ? 'border-red-400/90 bg-red-500/45'
                : 'border-amber-300/90 bg-amber-400/45'
              : 'border-white/55 bg-white/22'
          }`}
          style={{
            transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
          }}
        />
      </div>

      {/* RIGHT: Classic KOF 4-Button Arc (A, B, C, D) */}
      <div className="pointer-events-auto relative h-[126px] w-[148px] touch-none sm:h-[146px] sm:w-[172px]">
        {/* C: Patada débil (bottom-left) */}
        <button
          type="button"
          aria-label="Patada débil"
          {...bindAttack('c')}
          className={`absolute bottom-0 left-0 flex h-[54px] w-[54px] cursor-pointer items-center justify-center rounded-full border-2 font-display text-2xl font-extrabold shadow-[0_4px_16px_rgba(0,0,0,0.5)] backdrop-blur-[2px] transition-transform duration-75 sm:h-[62px] sm:w-[62px] sm:text-3xl ${weakStyle} ${activeScale('c')}`}
        >
          C
        </button>

        {/* D: Patada fuerte (bottom-right, slightly higher following arc) */}
        <button
          type="button"
          aria-label="Patada fuerte"
          {...bindAttack('d')}
          className={`absolute bottom-3.5 right-0 flex h-[58px] w-[58px] cursor-pointer items-center justify-center rounded-full border-2 font-display text-2xl font-extrabold shadow-[0_4px_18px_rgba(0,0,0,0.55)] backdrop-blur-[2px] transition-transform duration-75 sm:bottom-4 sm:h-[66px] sm:w-[66px] sm:text-3xl ${strongStyle} ${activeScale('d')}`}
        >
          D
        </button>

        {/* A: Puño débil (top-left, arched inward) */}
        <button
          type="button"
          aria-label="Puño débil"
          {...bindAttack('a')}
          className={`absolute left-3.5 top-1 flex h-[54px] w-[54px] cursor-pointer items-center justify-center rounded-full border-2 font-display text-2xl font-extrabold shadow-[0_4px_16px_rgba(0,0,0,0.5)] backdrop-blur-[2px] transition-transform duration-75 sm:left-4 sm:top-1 sm:h-[62px] sm:w-[62px] sm:text-3xl ${weakStyle} ${activeScale('a')}`}
        >
          A
        </button>

        {/* B: Puño fuerte (top-right, classic arc peak) */}
        <button
          type="button"
          aria-label="Puño fuerte"
          {...bindAttack('b')}
          className={`absolute right-2.5 top-[-2px] flex h-[58px] w-[58px] cursor-pointer items-center justify-center rounded-full border-2 font-display text-2xl font-extrabold shadow-[0_4px_18px_rgba(0,0,0,0.55)] backdrop-blur-[2px] transition-transform duration-75 sm:right-3 sm:h-[66px] sm:w-[66px] sm:text-3xl ${strongStyle} ${activeScale('b')}`}
        >
          B
        </button>
      </div>
    </div>
  );
}
