import { useEffect, useRef, useState } from 'react';
import { AttackKind, SP_COST, TRANSFORM_THRESHOLD, ULT_COST } from '../game/types';

export type SpecialBtnKind = 'sp' | 'transform' | 'ult';
type AnyBtnKind = AttackKind | SpecialBtnKind;

interface TouchControlsProps {
  onDirectionChange: (left: boolean, right: boolean, up: boolean, down: boolean) => void;
  onAttackPress: (kind: AttackKind, pressed: boolean) => void;
  onSpecialPress: (kind: SpecialBtnKind, pressed: boolean) => void;
  energy: number;
  transformed: boolean;
  fighterColor: 'red' | 'gold' | 'orange';
}

const STICK_MAX_RADIUS = 42;
const STICK_DEADZONE = 10;

const ALL_BUTTONS: AnyBtnKind[] = ['a', 'b', 'c', 'd', 'sp', 'transform', 'ult'];

interface Dirs {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
}

export function TouchControls({
  onDirectionChange,
  onAttackPress,
  onSpecialPress,
  energy,
  transformed,
  fighterColor,
}: TouchControlsProps) {
  const stickZoneRef = useRef<HTMLDivElement | null>(null);
  const stickBaseRef = useRef<HTMLDivElement | null>(null);
  const stickKnobRef = useRef<HTMLDivElement | null>(null);

  const btnRefs = useRef<Record<AnyBtnKind, HTMLButtonElement | null>>({
    a: null,
    b: null,
    c: null,
    d: null,
    sp: null,
    transform: null,
    ult: null,
  });

  // Always keep latest callbacks in refs so native listeners never detach/reset on HUD re-renders
  const dirCbRef = useRef(onDirectionChange);
  const atkCbRef = useRef(onAttackPress);
  const spCbRef = useRef(onSpecialPress);
  dirCbRef.current = onDirectionChange;
  atkCbRef.current = onAttackPress;
  spCbRef.current = onSpecialPress;

  const activeTouchIdRef = useRef<number | null>(null);
  const mouseDraggingRef = useRef(false);
  const lastDirRef = useRef<Dirs>({ left: false, right: false, up: false, down: false });
  const activeBtnTouchesRef = useRef<Map<number, AnyBtnKind>>(new Map());
  const activeBtnMouseRef = useRef<AnyBtnKind | null>(null);

  const [stickActive, setStickActive] = useState(false);
  const [activeDirs, setActiveDirs] = useState<Dirs>({ left: false, right: false, up: false, down: false });
  const [pressedBtn, setPressedBtn] = useState<Record<AnyBtnKind, boolean>>({
    a: false,
    b: false,
    c: false,
    d: false,
    sp: false,
    transform: false,
    ult: false,
  });

  useEffect(() => {
    const dispatchBtn = (kind: AnyBtnKind, pressed: boolean) => {
      if (kind === 'sp' || kind === 'transform' || kind === 'ult') {
        spCbRef.current(kind, pressed);
      } else {
        atkCbRef.current(kind, pressed);
      }
    };

    const applyKnobTransform = (x: number, y: number, animate: boolean) => {
      const knobEl = stickKnobRef.current;
      if (!knobEl) return;
      knobEl.style.transition = animate ? 'transform 110ms cubic-bezier(0.16, 1, 0.3, 1)' : 'none';
      knobEl.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    };

    const emitDirs = (next: Dirs) => {
      const prev = lastDirRef.current;
      if (
        prev.left !== next.left ||
        prev.right !== next.right ||
        prev.up !== next.up ||
        prev.down !== next.down
      ) {
        lastDirRef.current = next;
        setActiveDirs(next);
        dirCbRef.current(next.left, next.right, next.up, next.down);
      }
    };

    const updateFromClient = (clientX: number, clientY: number) => {
      const baseEl = stickBaseRef.current;
      if (!baseEl) return;
      const rect = baseEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, STICK_MAX_RADIUS);
      const nx = dist > 0 ? (dx / dist) * clamped : 0;
      const ny = dist > 0 ? (dy / dist) * clamped : 0;

      applyKnobTransform(nx, ny, false);

      // Clean 8-way angle + deadzone evaluation so down/crouch and diagonals work effortlessly
      let left = false;
      let right = false;
      let up = false;
      let down = false;
      if (dist > STICK_DEADZONE) {
        const angle = Math.atan2(dy, dx);
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        left = cos < -0.36;
        right = cos > 0.36;
        up = sin < -0.45;
        down = sin > 0.4;
      }

      emitDirs({ left, right, up, down });
    };

    const releaseStick = () => {
      activeTouchIdRef.current = null;
      mouseDraggingRef.current = false;
      setStickActive(false);
      applyKnobTransform(0, 0, true);
      emitDirs({ left: false, right: false, up: false, down: false });
    };

    // Native touch listeners with { passive: false } — isolated per touch.identifier!
    const stickZone = stickZoneRef.current;

    const onStickTouchStart = (e: TouchEvent) => {
      if (e.cancelable) e.preventDefault();
      if (activeTouchIdRef.current !== null) return;
      const touch = e.changedTouches[0];
      if (!touch) return;
      activeTouchIdRef.current = touch.identifier;
      setStickActive(true);
      updateFromClient(touch.clientX, touch.clientY);
    };

    const onWindowTouchMove = (e: TouchEvent) => {
      const trackedId = activeTouchIdRef.current;
      if (trackedId === null) return;
      for (let i = 0; i < e.touches.length; i++) {
        const t = e.touches[i];
        if (t.identifier === trackedId) {
          if (e.cancelable) e.preventDefault();
          updateFromClient(t.clientX, t.clientY);
          return;
        }
      }
    };

    const onWindowTouchEnd = (e: TouchEvent) => {
      const trackedId = activeTouchIdRef.current;
      if (trackedId !== null) {
        let stillDown = false;
        for (let i = 0; i < e.touches.length; i++) {
          if (e.touches[i].identifier === trackedId) {
            stillDown = true;
            break;
          }
        }
        if (!stillDown) {
          releaseStick();
        }
      }

      // Clean up any lifted attack/special button touches independently
      const btnMap = activeBtnTouchesRef.current;
      if (btnMap.size > 0) {
        const aliveIds = new Set<number>();
        for (let i = 0; i < e.touches.length; i++) {
          aliveIds.add(e.touches[i].identifier);
        }
        for (const [id, kind] of Array.from(btnMap.entries())) {
          if (!aliveIds.has(id)) {
            btnMap.delete(id);
            dispatchBtn(kind, false);
            setPressedBtn((prev) => ({ ...prev, [kind]: false }));
          }
        }
      }
    };

    // Mouse fallback for desktop testing
    const onStickMouseDown = (e: MouseEvent) => {
      e.preventDefault();
      mouseDraggingRef.current = true;
      setStickActive(true);
      updateFromClient(e.clientX, e.clientY);
    };

    const onWindowMouseMove = (e: MouseEvent) => {
      if (!mouseDraggingRef.current) return;
      e.preventDefault();
      updateFromClient(e.clientX, e.clientY);
    };

    const onWindowMouseUp = () => {
      if (mouseDraggingRef.current) {
        releaseStick();
      }
      if (activeBtnMouseRef.current) {
        const kind = activeBtnMouseRef.current;
        activeBtnMouseRef.current = null;
        dispatchBtn(kind, false);
        setPressedBtn((prev) => ({ ...prev, [kind]: false }));
      }
    };

    // Bind ALL action buttons with native non-passive touch listeners so multi-touch never steals joystick
    const btnCleanups: Array<() => void> = [];
    ALL_BUTTONS.forEach((kind) => {
      const el = btnRefs.current[kind];
      if (!el) return;

      const onTouchStart = (e: TouchEvent) => {
        if (e.cancelable) e.preventDefault();
        e.stopPropagation();
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          activeBtnTouchesRef.current.set(t.identifier, kind);
        }
        setPressedBtn((prev) => ({ ...prev, [kind]: true }));
        dispatchBtn(kind, true);
      };

      const onMouseDown = (e: MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        activeBtnMouseRef.current = kind;
        setPressedBtn((prev) => ({ ...prev, [kind]: true }));
        dispatchBtn(kind, true);
      };

      el.addEventListener('touchstart', onTouchStart, { passive: false });
      el.addEventListener('mousedown', onMouseDown);
      btnCleanups.push(() => {
        el.removeEventListener('touchstart', onTouchStart);
        el.removeEventListener('mousedown', onMouseDown);
      });
    });

    if (stickZone) {
      stickZone.addEventListener('touchstart', onStickTouchStart, { passive: false });
      stickZone.addEventListener('mousedown', onStickMouseDown);
    }
    window.addEventListener('touchmove', onWindowTouchMove, { passive: false });
    window.addEventListener('touchend', onWindowTouchEnd, { passive: false });
    window.addEventListener('touchcancel', onWindowTouchEnd, { passive: false });
    window.addEventListener('mousemove', onWindowMouseMove);
    window.addEventListener('mouseup', onWindowMouseUp);

    return () => {
      if (stickZone) {
        stickZone.removeEventListener('touchstart', onStickTouchStart);
        stickZone.removeEventListener('mousedown', onStickMouseDown);
      }
      window.removeEventListener('touchmove', onWindowTouchMove);
      window.removeEventListener('touchend', onWindowTouchEnd);
      window.removeEventListener('touchcancel', onWindowTouchEnd);
      window.removeEventListener('mousemove', onWindowMouseMove);
      window.removeEventListener('mouseup', onWindowMouseUp);
      btnCleanups.forEach((fn) => fn());
    };
  }, []);

  const strongStyle =
    fighterColor === 'red'
      ? 'border-red-400/75 bg-red-600/35 text-red-50'
      : fighterColor === 'orange'
      ? 'border-orange-400/75 bg-orange-600/35 text-orange-50'
      : 'border-amber-300/75 bg-amber-500/32 text-amber-50';

  const weakStyle = 'border-white/42 bg-black/40 text-white';

  const activeScale = (kind: AnyBtnKind) => (pressedBtn[kind] ? 'scale-90 brightness-125' : '');

  const dirColor =
    fighterColor === 'red' ? 'text-red-400' : fighterColor === 'orange' ? 'text-orange-400' : 'text-amber-300';

  const spReady = energy >= SP_COST;
  const tfReady = energy >= TRANSFORM_THRESHOLD && !transformed;
  const ultReady = energy >= ULT_COST;

  const spClass = spReady
    ? fighterColor === 'red'
      ? 'border-rose-300 bg-rose-600/60 text-white shadow-[0_0_16px_rgba(244,63,94,0.72)]'
      : fighterColor === 'orange'
      ? 'border-orange-200 bg-orange-500/65 text-white shadow-[0_0_16px_rgba(249,115,22,0.75)]'
      : 'border-sky-200 bg-sky-500/60 text-white shadow-[0_0_16px_rgba(56,189,248,0.75)]'
    : 'border-white/25 bg-black/42 text-white/45';

  const tfClass = transformed
    ? 'border-white/75 bg-white/22 text-white shadow-[0_0_14px_rgba(255,255,255,0.45)]'
    : tfReady
    ? 'border-amber-200 bg-amber-500/65 text-slate-950 shadow-[0_0_18px_rgba(251,191,36,0.8)]'
    : 'border-white/25 bg-black/42 text-white/45';

  const ultClass = ultReady
    ? fighterColor === 'red'
      ? 'border-white bg-gradient-to-br from-rose-500 via-red-600 to-amber-400 text-white shadow-[0_0_24px_rgba(255,46,76,0.98)] animate-pulse'
      : fighterColor === 'orange'
      ? 'border-white bg-gradient-to-br from-amber-300 via-orange-500 to-red-600 text-white shadow-[0_0_24px_rgba(251,146,60,0.98)] animate-pulse'
      : 'border-white bg-gradient-to-br from-yellow-200 via-amber-400 to-sky-400 text-slate-950 shadow-[0_0_24px_rgba(253,224,71,0.98)] animate-pulse'
    : 'border-white/25 bg-black/42 text-white/40';

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex items-end justify-between px-[3.5%] pb-[4.5%]">
      {/* LEFT: Generous hit zone around classic virtual joystick so dragging down never leaves edge */}
      <div
        ref={stickZoneRef}
        role="application"
        aria-label="Joystick de movimiento"
        className="pointer-events-auto relative -m-5 flex h-[156px] w-[156px] touch-none items-center justify-center p-5 sm:-m-6 sm:h-[180px] sm:w-[180px] sm:p-6"
      >
        <div
          ref={stickBaseRef}
          className={`pointer-events-none relative flex h-[112px] w-[112px] items-center justify-center rounded-full border-2 backdrop-blur-[2px] sm:h-[130px] sm:w-[130px] ${
            stickActive ? 'border-white/45 bg-black/42' : 'border-white/28 bg-black/32'
          }`}
        >
          <span className={`absolute top-1.5 text-[11px] font-bold transition-opacity ${activeDirs.up ? `${dirColor} opacity-100 scale-125` : 'text-white/40'}`}>▲</span>
          <span className={`absolute bottom-1.5 text-[11px] font-bold transition-opacity ${activeDirs.down ? `${dirColor} opacity-100 scale-125` : 'text-white/40'}`}>▼</span>
          <span className={`absolute left-2 text-[11px] font-bold transition-opacity ${activeDirs.left ? `${dirColor} opacity-100 scale-125` : 'text-white/40'}`}>◀</span>
          <span className={`absolute right-2 text-[11px] font-bold transition-opacity ${activeDirs.right ? `${dirColor} opacity-100 scale-125` : 'text-white/40'}`}>▶</span>

          <div className="h-11 w-11 rounded-full border border-white/16 sm:h-12 sm:w-12" />

          <div
            ref={stickKnobRef}
            className={`absolute h-12 w-12 rounded-full border-2 shadow-[0_4px_14px_rgba(0,0,0,0.68)] will-change-transform sm:h-14 sm:w-14 ${
              stickActive
                ? fighterColor === 'red'
                  ? 'border-red-400/95 bg-red-500/50'
                  : fighterColor === 'orange'
                  ? 'border-orange-400/95 bg-orange-500/50'
                  : 'border-amber-300/95 bg-amber-400/50'
                : 'border-white/60 bg-white/25'
            }`}
          />
        </div>
      </div>

      {/* RIGHT: SP / TF / ULT curved arc above classic KOF A / B / C / D */}
      <div className="pointer-events-auto relative h-[182px] w-[166px] touch-none sm:h-[208px] sm:w-[192px]">
        {/* Curved Special Arc (top row) */}
        <button
          ref={(el) => {
            btnRefs.current.sp = el;
          }}
          type="button"
          aria-label="Poder Especial (25%)"
          className={`absolute left-0 top-[26px] flex h-[40px] w-[40px] cursor-pointer touch-none items-center justify-center rounded-full border-2 font-display text-[13px] font-extrabold tracking-wide backdrop-blur-[2px] transition-all duration-100 sm:top-[28px] sm:h-[46px] sm:w-[46px] sm:text-sm ${spClass} ${activeScale('sp')}`}
        >
          SP
        </button>

        <button
          ref={(el) => {
            btnRefs.current.transform = el;
          }}
          type="button"
          aria-label="Transformación (50%)"
          className={`absolute left-[50px] top-[4px] flex h-[40px] w-[40px] cursor-pointer touch-none items-center justify-center rounded-full border-2 font-display text-[13px] font-extrabold tracking-wide backdrop-blur-[2px] transition-all duration-100 sm:left-[58px] sm:top-[2px] sm:h-[46px] sm:w-[46px] sm:text-sm ${tfClass} ${activeScale('transform')}`}
        >
          TF
        </button>

        <button
          ref={(el) => {
            btnRefs.current.ult = el;
          }}
          type="button"
          aria-label="Movimiento Ultimate (100%)"
          className={`absolute right-[10px] top-0 flex h-[42px] w-[42px] cursor-pointer touch-none items-center justify-center rounded-full border-2 font-display text-[13px] font-extrabold tracking-wide backdrop-blur-[2px] transition-all duration-100 sm:right-[12px] sm:top-[-2px] sm:h-[48px] sm:w-[48px] sm:text-sm ${ultClass} ${activeScale('ult')}`}
        >
          ULT
        </button>

        {/* Classic KOF 4-Button Arc (A, B, C, D) */}
        <button
          ref={(el) => {
            btnRefs.current.c = el;
          }}
          type="button"
          aria-label="Patada débil"
          className={`absolute bottom-0 left-[12px] flex h-[54px] w-[54px] cursor-pointer touch-none items-center justify-center rounded-full border-2 font-display text-2xl font-extrabold shadow-[0_4px_16px_rgba(0,0,0,0.5)] backdrop-blur-[2px] transition-transform duration-75 sm:left-[14px] sm:h-[62px] sm:w-[62px] sm:text-3xl ${weakStyle} ${activeScale('c')}`}
        >
          C
        </button>

        <button
          ref={(el) => {
            btnRefs.current.d = el;
          }}
          type="button"
          aria-label="Patada fuerte"
          className={`absolute bottom-3.5 right-0 flex h-[58px] w-[58px] cursor-pointer touch-none items-center justify-center rounded-full border-2 font-display text-2xl font-extrabold shadow-[0_4px_18px_rgba(0,0,0,0.55)] backdrop-blur-[2px] transition-transform duration-75 sm:bottom-4 sm:h-[66px] sm:w-[66px] sm:text-3xl ${strongStyle} ${activeScale('d')}`}
        >
          D
        </button>

        <button
          ref={(el) => {
            btnRefs.current.a = el;
          }}
          type="button"
          aria-label="Puño débil"
          className={`absolute bottom-[60px] left-[28px] flex h-[54px] w-[54px] cursor-pointer touch-none items-center justify-center rounded-full border-2 font-display text-2xl font-extrabold shadow-[0_4px_16px_rgba(0,0,0,0.5)] backdrop-blur-[2px] transition-transform duration-75 sm:bottom-[68px] sm:left-[32px] sm:h-[62px] sm:w-[62px] sm:text-3xl ${weakStyle} ${activeScale('a')}`}
        >
          A
        </button>

        <button
          ref={(el) => {
            btnRefs.current.b = el;
          }}
          type="button"
          aria-label="Puño fuerte"
          className={`absolute bottom-[74px] right-[12px] flex h-[58px] w-[58px] cursor-pointer touch-none items-center justify-center rounded-full border-2 font-display text-2xl font-extrabold shadow-[0_4px_18px_rgba(0,0,0,0.55)] backdrop-blur-[2px] transition-transform duration-75 sm:bottom-[84px] sm:right-[14px] sm:h-[66px] sm:w-[66px] sm:text-3xl ${strongStyle} ${activeScale('b')}`}
        >
          B
        </button>
      </div>
    </div>
  );
}
