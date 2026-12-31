import { useEffect, useRef, useState } from 'react';
import { AttackKind } from '../game/types';

interface TouchControlsProps {
  onDirectionChange: (left: boolean, right: boolean, up: boolean, down: boolean) => void;
  onAttackPress: (kind: AttackKind, pressed: boolean) => void;
  fighterColor: 'red' | 'gold';
}

const STICK_MAX_RADIUS = 42;
const STICK_DEADZONE = 10;

interface Dirs {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
}

export function TouchControls({
  onDirectionChange,
  onAttackPress,
  fighterColor,
}: TouchControlsProps) {
  const stickZoneRef = useRef<HTMLDivElement | null>(null);
  const stickBaseRef = useRef<HTMLDivElement | null>(null);
  const stickKnobRef = useRef<HTMLDivElement | null>(null);

  const btnRefs = useRef<Record<AttackKind, HTMLButtonElement | null>>({
    a: null,
    b: null,
    c: null,
    d: null,
  });

  // Always keep latest callbacks in refs so native listeners never detach/reset on HUD re-renders
  const dirCbRef = useRef(onDirectionChange);
  const atkCbRef = useRef(onAttackPress);
  dirCbRef.current = onDirectionChange;
  atkCbRef.current = onAttackPress;

  const activeTouchIdRef = useRef<number | null>(null);
  const mouseDraggingRef = useRef(false);
  const lastDirRef = useRef<Dirs>({ left: false, right: false, up: false, down: false });
  const activeBtnTouchesRef = useRef<Map<number, AttackKind>>(new Map());
  const activeBtnMouseRef = useRef<AttackKind | null>(null);

  const [stickActive, setStickActive] = useState(false);
  const [activeDirs, setActiveDirs] = useState<Dirs>({ left: false, right: false, up: false, down: false });
  const [pressedBtn, setPressedBtn] = useState<Record<AttackKind, boolean>>({
    a: false,
    b: false,
    c: false,
    d: false,
  });

  useEffect(() => {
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
        const angle = Math.atan2(dy, dx); // -PI..PI, PI/2 = down, -PI/2 = up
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
        // Only release if the exact joystick touch is actually gone from active touches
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

      // Clean up any lifted attack button touches independently
      const btnMap = activeBtnTouchesRef.current;
      if (btnMap.size > 0) {
        const aliveIds = new Set<number>();
        for (let i = 0; i < e.touches.length; i++) {
          aliveIds.add(e.touches[i].identifier);
        }
        for (const [id, kind] of Array.from(btnMap.entries())) {
          if (!aliveIds.has(id)) {
            btnMap.delete(id);
            atkCbRef.current(kind, false);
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
        atkCbRef.current(kind, false);
        setPressedBtn((prev) => ({ ...prev, [kind]: false }));
      }
    };

    // Bind attack buttons with native non-passive touch listeners so multi-touch never steals joystick
    const btnCleanups: Array<() => void> = [];
    (['a', 'b', 'c', 'd'] as AttackKind[]).forEach((kind) => {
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
        atkCbRef.current(kind, true);
      };

      const onMouseDown = (e: MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        activeBtnMouseRef.current = kind;
        setPressedBtn((prev) => ({ ...prev, [kind]: true }));
        atkCbRef.current(kind, true);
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
      : 'border-amber-300/75 bg-amber-500/32 text-amber-50';

  const weakStyle = 'border-white/42 bg-black/40 text-white';

  const activeScale = (kind: AttackKind) => (pressedBtn[kind] ? 'scale-90 brightness-125' : '');

  const dirColor = fighterColor === 'red' ? 'text-red-400' : 'text-amber-300';

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex items-end justify-between px-[3.5%] pb-[5%]">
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
          {/* Directional arrows light up clearly for instant feedback */}
          <span className={`absolute top-1.5 text-[11px] font-bold transition-opacity ${activeDirs.up ? `${dirColor} opacity-100 scale-125` : 'text-white/40'}`}>▲</span>
          <span className={`absolute bottom-1.5 text-[11px] font-bold transition-opacity ${activeDirs.down ? `${dirColor} opacity-100 scale-125` : 'text-white/40'}`}>▼</span>
          <span className={`absolute left-2 text-[11px] font-bold transition-opacity ${activeDirs.left ? `${dirColor} opacity-100 scale-125` : 'text-white/40'}`}>◀</span>
          <span className={`absolute right-2 text-[11px] font-bold transition-opacity ${activeDirs.right ? `${dirColor} opacity-100 scale-125` : 'text-white/40'}`}>▶</span>

          {/* Inner guide ring */}
          <div className="h-11 w-11 rounded-full border border-white/16 sm:h-12 sm:w-12" />

          {/* Draggable Thumb Knob (updated via direct DOM transform for zero re-render reset) */}
          <div
            ref={stickKnobRef}
            className={`absolute h-12 w-12 rounded-full border-2 shadow-[0_4px_14px_rgba(0,0,0,0.68)] will-change-transform sm:h-14 sm:w-14 ${
              stickActive
                ? fighterColor === 'red'
                  ? 'border-red-400/95 bg-red-500/50'
                  : 'border-amber-300/95 bg-amber-400/50'
                : 'border-white/60 bg-white/25'
            }`}
          />
        </div>
      </div>

      {/* RIGHT: Classic KOF 4-Button Arc (A, B, C, D) */}
      <div className="pointer-events-auto relative h-[126px] w-[148px] touch-none sm:h-[146px] sm:w-[172px]">
        <button
          ref={(el) => {
            btnRefs.current.c = el;
          }}
          type="button"
          aria-label="Patada débil"
          className={`absolute bottom-0 left-0 flex h-[54px] w-[54px] cursor-pointer touch-none items-center justify-center rounded-full border-2 font-display text-2xl font-extrabold shadow-[0_4px_16px_rgba(0,0,0,0.5)] backdrop-blur-[2px] transition-transform duration-75 sm:h-[62px] sm:w-[62px] sm:text-3xl ${weakStyle} ${activeScale('c')}`}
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
          className={`absolute left-3.5 top-1 flex h-[54px] w-[54px] cursor-pointer touch-none items-center justify-center rounded-full border-2 font-display text-2xl font-extrabold shadow-[0_4px_16px_rgba(0,0,0,0.5)] backdrop-blur-[2px] transition-transform duration-75 sm:left-4 sm:top-1 sm:h-[62px] sm:w-[62px] sm:text-3xl ${weakStyle} ${activeScale('a')}`}
        >
          A
        </button>

        <button
          ref={(el) => {
            btnRefs.current.b = el;
          }}
          type="button"
          aria-label="Puño fuerte"
          className={`absolute right-2.5 top-[-2px] flex h-[58px] w-[58px] cursor-pointer touch-none items-center justify-center rounded-full border-2 font-display text-2xl font-extrabold shadow-[0_4px_18px_rgba(0,0,0,0.55)] backdrop-blur-[2px] transition-transform duration-75 sm:right-3 sm:h-[66px] sm:w-[66px] sm:text-3xl ${strongStyle} ${activeScale('b')}`}
        >
          B
        </button>
      </div>
    </div>
  );
}
