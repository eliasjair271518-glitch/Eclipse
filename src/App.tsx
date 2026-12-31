import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Gamepad2,
  Infinity as InfinityIcon,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { PortraitAvatar } from './components/PortraitAvatar';
import { SpecialBtnKind, TouchControls } from './components/TouchControls';
import { soundEngine } from './game/audio';
import { FightingEngine } from './game/engine';
import {
  ALL_SPRITE_ACTIONS,
  FighterSpriteCalibration,
  MissingSpritesReport,
  spriteLoader,
} from './game/spriteLoader';
import {
  AttackKind,
  FIGHTER_PROFILES,
  FighterId,
  HudSnapshot,
  InputState,
  RivalMode,
  SP_COST,
  ScreenMode,
  TRANSFORM_THRESHOLD,
  ULT_COST,
} from './game/types';

const ROSTER: FighterId[] = ['nightfall', 'daybreak', 'scarlet'];

const INITIAL_HUD: HudSnapshot = {
  p1: {
    id: 'nightfall',
    name: 'NIGHTFALL',
    hp: 1000,
    displayHp: 1000,
    maxHp: 1000,
    energy: 60,
    maxEnergy: 100,
    transformed: false,
    awakenedTitle: 'Bestia de Sombra',
  },
  p2: {
    id: 'daybreak',
    name: 'DAYBREAK',
    hp: 1050,
    displayHp: 1050,
    maxHp: 1050,
    energy: 50,
    maxEnergy: 100,
    transformed: false,
    awakenedTitle: 'Alba Despertada',
    blocking: false,
  },
  rivalMode: 'quieto',
  infiniteEnergy: false,
  muted: false,
  banner: null,
};

const KEY_MAP: Record<string, keyof InputState> = {
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyJ: 'a',
  KeyK: 'b',
  KeyL: 'c',
  KeyM: 'd',
  Semicolon: 'd',
  KeyU: 'sp',
  KeyI: 'transform',
  KeyO: 'ult',
};

function fighterAccentText(id: FighterId): string {
  if (id === 'nightfall') return 'text-red-400';
  if (id === 'scarlet') return 'text-orange-400';
  return 'text-amber-300';
}

function fighterBarGradient(id: FighterId, dir: 'r' | 'l'): string {
  if (id === 'nightfall') {
    return dir === 'r'
      ? 'bg-gradient-to-r from-red-700 via-red-500 to-rose-400'
      : 'bg-gradient-to-l from-red-700 via-red-500 to-rose-400';
  }
  if (id === 'scarlet') {
    return dir === 'r'
      ? 'bg-gradient-to-r from-red-700 via-orange-500 to-amber-300'
      : 'bg-gradient-to-l from-red-700 via-orange-500 to-amber-300';
  }
  return dir === 'r'
    ? 'bg-gradient-to-r from-amber-600 via-amber-400 to-yellow-200'
    : 'bg-gradient-to-l from-amber-600 via-amber-400 to-yellow-200';
}

function fighterAvatarCrop(id: FighterId, mirror: boolean): string {
  if (id === 'nightfall') {
    return mirror
      ? 'object-cover object-[50%_28%] scale-[2.1] -scale-x-[2.1]'
      : 'object-cover object-[50%_28%] scale-[2.1]';
  }
  if (id === 'scarlet') {
    return mirror
      ? 'object-cover object-[50%_14%] scale-[1.55] -scale-x-[1.55]'
      : 'object-cover object-[50%_14%] scale-[1.55]';
  }
  return mirror
    ? 'object-cover object-[50%_14%] scale-[1.45] -scale-x-[1.45]'
    : 'object-cover object-[50%_14%] scale-[1.45]';
}

function fighterSelectCardCrop(id: FighterId): string {
  if (id === 'nightfall') return 'object-cover object-[50%_38%] scale-[1.55]';
  if (id === 'scarlet') return 'object-cover object-[50%_14%] scale-[1.2]';
  return 'object-cover object-[50%_15%] scale-[1.1]';
}

function StatBar({ label, value, colorClass }: { label: string; value: number; colorClass: string }) {
  return (
    <div className="flex items-center gap-1.5 text-[10px] sm:gap-2 sm:text-[11px]">
      <span className="w-12 text-slate-300 sm:w-14">{label}</span>
      <div className="flex flex-1 gap-0.5 sm:gap-1">
        {[1, 2, 3, 4, 5].map((pip) => (
          <div
            key={pip}
            className={`h-1 flex-1 rounded-sm sm:h-1.5 ${pip <= value ? colorClass : 'bg-white/12'}`}
          />
        ))}
      </div>
    </div>
  );
}

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<FightingEngine | null>(null);

  const [screen, setScreen] = useState<ScreenMode>('MENU');
  const [p1Choice, setP1Choice] = useState<FighterId>('scarlet');
  const [p2Choice, setP2Choice] = useState<FighterId>('nightfall');
  const [editingSlot, setEditingSlot] = useState<'p1' | 'p2'>('p1');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);
  const [portraitNoticeDismissed, setPortraitNoticeDismissed] = useState(false);
  const [showTouchPad, setShowTouchPad] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 960;
  });
  const [showSpritePanel, setShowSpritePanel] = useState(false);
  const [calTarget, setCalTarget] = useState<FighterId>('nightfall');
  const [calValues, setCalValues] = useState<Record<FighterId, FighterSpriteCalibration>>(() =>
    spriteLoader.getAllCalibrations()
  );
  const [missingReport, setMissingReport] = useState<MissingSpritesReport>(() =>
    spriteLoader.getMissingReport()
  );
  const [copiedCal, setCopiedCal] = useState(false);

  useEffect(() => {
    return spriteLoader.subscribe(() => {
      setMissingReport(spriteLoader.getMissingReport());
    });
  }, []);

  useEffect(() => {
    const checkOrientation = () => {
      const portrait = window.innerHeight > window.innerWidth && window.innerWidth < 900;
      setIsPortraitMobile(portrait);
      if (!portrait) {
        setPortraitNoticeDismissed(false);
      }
      engineRef.current?.resize();
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new FightingEngine(canvas, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    engine.start();

    const handleResize = () => engine.resize();
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (screen !== 'TRAINING') {
      engineRef.current?.clearInputs();
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      const mapped = KEY_MAP[e.code];
      if (!mapped) return;
      if (e.code.startsWith('Arrow') || e.code === 'Space') {
        e.preventDefault();
      }
      soundEngine.unlock();
      engineRef.current?.setInputKey(mapped, true);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const mapped = KEY_MAP[e.code];
      if (!mapped) return;
      engineRef.current?.setInputKey(mapped, false);
    };

    const onBlur = () => {
      engineRef.current?.clearInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [screen]);

  const handleOpenSelect = () => {
    soundEngine.unlock();
    soundEngine.playUiConfirm();
    setEditingSlot('p1');
    setScreen('SELECT');
  };

  const handleSelectRosterCard = (id: FighterId) => {
    soundEngine.unlock();
    soundEngine.playUiConfirm();
    if (editingSlot === 'p1') {
      setP1Choice(id);
    } else {
      setP2Choice(id);
    }
  };

  const handleLaunchTraining = () => {
    soundEngine.unlock();
    soundEngine.playUiConfirm();
    engineRef.current?.startTraining(p1Choice, p2Choice);
    setScreen('TRAINING');
  };

  const handleBackToMenu = () => {
    soundEngine.playUiConfirm();
    engineRef.current?.setAmbientMode();
    setScreen('MENU');
  };

  const handleReset = () => {
    engineRef.current?.resetTraining();
  };

  const handleRivalMode = (mode: RivalMode) => {
    engineRef.current?.setRivalMode(mode);
  };

  const handleToggleInfiniteEnergy = () => {
    engineRef.current?.toggleInfiniteEnergy();
  };

  const handleToggleMute = () => {
    engineRef.current?.toggleMute();
  };

  const handleAttackPress = (kind: AttackKind, pressed: boolean) => {
    soundEngine.unlock();
    engineRef.current?.setInputKey(kind, pressed);
  };

  const handleSpecialPress = (kind: SpecialBtnKind, pressed: boolean) => {
    soundEngine.unlock();
    engineRef.current?.setInputKey(kind, pressed);
  };

  const handleOpenSpritePanel = () => {
    setCalTarget(hud.p1.id);
    setCalValues(spriteLoader.getAllCalibrations());
    setMissingReport(spriteLoader.getMissingReport());
    setShowSpritePanel((prev) => !prev);
  };

  const handleCalChange = (field: 'scale' | 'offsetY', value: number) => {
    spriteLoader.setCalibration(calTarget, { [field]: value });
    setCalValues(spriteLoader.getAllCalibrations());
    setCopiedCal(false);
  };

  const handleCalReset = () => {
    spriteLoader.resetCalibration(calTarget);
    setCalValues(spriteLoader.getAllCalibrations());
    setCopiedCal(false);
  };

  const handleCopyCal = async () => {
    const all = spriteLoader.getAllCalibrations();
    const snippet = `export const DEFAULT_CALIBRATION = {\n${ROSTER.map(
      (id) =>
        `  ${id}: { baseHeight: ${all[id].baseHeight}, scale: ${all[id].scale.toFixed(2)}, offsetY: ${Math.round(
          all[id].offsetY
        )} },`
    ).join('\n')}\n};`;
    try {
      await navigator.clipboard.writeText(snippet);
      setCopiedCal(true);
      window.setTimeout(() => setCopiedCal(false), 1800);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = snippet;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedCal(true);
      window.setTimeout(() => setCopiedCal(false), 1800);
    }
  };

  const p1HpPct = Math.max(0, Math.min(100, (hud.p1.hp / hud.p1.maxHp) * 100));
  const p1TrailPct = Math.max(0, Math.min(100, (hud.p1.displayHp / hud.p1.maxHp) * 100));
  const p2HpPct = Math.max(0, Math.min(100, (hud.p2.hp / hud.p2.maxHp) * 100));
  const p2TrailPct = Math.max(0, Math.min(100, (hud.p2.displayHp / hud.p2.maxHp) * 100));
  const p1SpReady = hud.p1.energy >= SP_COST;
  const p1EnergyReady = hud.p1.energy >= TRANSFORM_THRESHOLD;
  const p1UltReady = hud.p1.energy >= ULT_COST;

  return (
    <div className="relative flex h-[100dvh] w-screen items-center justify-center overflow-hidden bg-[#050409] text-slate-100">
      {/* Subtle Portrait Orientation Notice */}
      {isPortraitMobile && !portraitNoticeDismissed && (
        <div className="fixed inset-x-4 top-4 z-50 flex items-center justify-between gap-3 border border-amber-300/35 bg-[#12101a]/92 px-3.5 py-2.5 text-xs text-slate-100 shadow-xl backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-4 w-4 shrink-0 rotate-90 text-amber-300" />
            <span>Gira tu teléfono a horizontal para aprovechar la pantalla 16:9.</span>
          </div>
          <button
            type="button"
            aria-label="Cerrar aviso"
            onClick={() => setPortraitNoticeDismissed(true)}
            className="shrink-0 p-1 text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Strict 16:9 Landscape Game Frame */}
      <div className="relative h-[min(56.25vw,100dvh)] w-[min(100vw,177.7778dvh)] overflow-hidden bg-[#09090f] shadow-[0_0_90px_rgba(0,0,0,0.92)]">
        <canvas ref={canvasRef} className="block h-full w-full" />

        {/* 1. MENÚ PRINCIPAL MINIMALISTA */}
        {screen === 'MENU' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-between bg-gradient-to-b from-[#08060e]/82 via-[#09070f]/30 to-[#08060e]/82 px-6 py-[7%]">
            <div className="animate-menu-rise flex flex-col items-center text-center">
              <h1 className="font-display text-[clamp(3.2rem,9.5vw,7.5rem)] font-extrabold italic leading-none tracking-[0.06em] text-white drop-shadow-[0_6px_30px_rgba(0,0,0,0.9)]">
                <span className="bg-gradient-to-r from-red-500 via-white to-amber-300 bg-clip-text text-transparent">
                  ECLIPSE
                </span>
              </h1>
              <p className="mt-1 font-display text-[clamp(0.85rem,1.8vw,1.35rem)] font-semibold tracking-[0.26em] text-slate-200/90">
                NIGHTFALL <span className="text-slate-500">·</span> DAYBREAK <span className="text-slate-500">·</span> SCARLET
              </p>
            </div>

            <div className="animate-menu-rise pb-[3%]">
              <button
                type="button"
                onClick={handleOpenSelect}
                className="cursor-pointer border border-amber-300/65 bg-[#0d0a12]/82 px-[clamp(1.8rem,4vw,3.2rem)] py-[clamp(0.65rem,1.4vw,1.05rem)] font-display text-[clamp(1.1rem,2.4vw,1.7rem)] font-bold italic tracking-[0.18em] text-white shadow-[0_0_40px_rgba(220,38,38,0.22)] backdrop-blur-sm transition-all duration-150 hover:scale-[1.03] hover:border-white hover:bg-gradient-to-r hover:from-red-700/85 hover:via-[#1a1322]/90 hover:to-amber-600/85 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 whitespace-nowrap"
              >
                ENTRENAMIENTO
              </button>
            </div>
          </div>
        )}

        {/* 2. SELECCIÓN DE PERSONAJES (P1 + RIVAL P2) */}
        {screen === 'SELECT' && (
          <div className="absolute inset-0 z-20 flex flex-col justify-between bg-[#07060d]/86 px-[3.5%] py-[3%] backdrop-blur-[3px]">
            {/* Header & P1 / Rival Slot Switcher */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleBackToMenu}
                className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-300 transition-colors hover:text-white sm:text-sm whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-4 w-4" />
                Menú
              </button>

              <div className="flex items-center gap-1 border border-white/20 bg-black/60 p-0.5 sm:p-1">
                <button
                  type="button"
                  onClick={() => setEditingSlot('p1')}
                  className={`cursor-pointer px-2.5 py-1 text-[10px] font-bold tracking-wider transition-colors sm:px-3.5 sm:text-xs whitespace-nowrap shrink-0 ${
                    editingSlot === 'p1'
                      ? 'bg-red-500 text-white'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  P1: {FIGHTER_PROFILES[p1Choice].name}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingSlot('p2')}
                  className={`cursor-pointer px-2.5 py-1 text-[10px] font-bold tracking-wider transition-colors sm:px-3.5 sm:text-xs whitespace-nowrap shrink-0 ${
                    editingSlot === 'p2'
                      ? 'bg-sky-500 text-white'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  Rival: {FIGHTER_PROFILES[p2Choice].name}
                </button>
              </div>

              <div className="w-10 sm:w-14" aria-hidden="true" />
            </div>

            {/* 3 Playable Fighters Grid */}
            <div className="animate-select-in mx-auto my-auto grid w-full max-w-[94%] grid-cols-3 gap-[2.4%]">
              {ROSTER.map((id) => {
                const profile = FIGHTER_PROFILES[id];
                const isP1 = p1Choice === id;
                const isP2 = p2Choice === id;
                const isRed = id === 'nightfall';
                const isFire = id === 'scarlet';
                const barColor = isRed ? 'bg-red-500' : isFire ? 'bg-orange-400' : 'bg-amber-400';

                const borderClass =
                  isP1 && isP2
                    ? 'border-white shadow-[0_0_26px_rgba(255,255,255,0.28)]'
                    : isP1
                    ? 'border-red-500 shadow-[0_0_26px_rgba(239,68,68,0.32)]'
                    : isP2
                    ? 'border-sky-400 shadow-[0_0_26px_rgba(56,189,248,0.32)]'
                    : 'border-white/15 hover:border-white/50';

                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleSelectRosterCard(id)}
                    className={`group relative flex cursor-pointer flex-col overflow-hidden border bg-[#0e0b12]/90 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${borderClass}`}
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden">
                      <PortraitAvatar
                        fighterId={id}
                        className="h-full w-full transition-transform duration-300 group-hover:scale-105"
                        objectFitClass={fighterSelectCardCrop(id)}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#09080e] via-[#09080e]/22 to-transparent" />

                      {/* Crisp P1 / P2 selection indicators */}
                      {(isP1 || isP2) && (
                        <div className="absolute left-2 top-2 flex gap-1 text-[10px] font-extrabold tracking-wider">
                          {isP1 && <span className="bg-red-600 px-1.5 py-0.5 text-white">P1</span>}
                          {isP2 && <span className="bg-sky-500 px-1.5 py-0.5 text-white">P2</span>}
                        </div>
                      )}

                      <div className="absolute inset-x-0 bottom-0 p-[5%]">
                        <span
                          className={`block font-display text-[clamp(1.1rem,2.6vw,2.1rem)] font-extrabold italic leading-none tracking-wide ${fighterAccentText(
                            id
                          )}`}
                        >
                          {profile.name}
                        </span>
                        <span className="mt-0.5 block truncate text-[9px] text-slate-300 sm:text-[11px]">
                          {profile.title} · {profile.awakenedTitle}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1 border-t border-white/10 px-[6%] py-[4%] sm:gap-1.5">
                      <StatBar label="Velocidad" value={profile.stats.velocidad} colorClass={barColor} />
                      <StatBar label="Ataque" value={profile.stats.ataque} colorClass={barColor} />
                      <StatBar label="Alcance" value={profile.stats.alcance} colorClass={barColor} />
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Bottom Launch Action */}
            <div className="flex items-center justify-center">
              <button
                type="button"
                onClick={handleLaunchTraining}
                className="cursor-pointer border border-amber-300/75 bg-gradient-to-r from-red-700/85 via-orange-600/85 to-amber-500/85 px-8 py-2 font-display text-lg font-extrabold italic tracking-[0.16em] text-white shadow-[0_0_28px_rgba(249,115,22,0.3)] transition-transform duration-150 hover:scale-[1.03] active:scale-[0.97] sm:px-12 sm:py-2.5 sm:text-2xl whitespace-nowrap"
              >
                INICIAR ENTRENAMIENTO
              </button>
            </div>
          </div>
        )}

        {/* 3. HUD DE ENTRENAMIENTO */}
        {screen === 'TRAINING' && (
          <>
            <div className="pointer-events-none absolute inset-x-0 top-0 z-20 px-[2.5%] pt-[2%]">
              <div className="flex items-start gap-2 sm:gap-3.5">
                {/* P1 Health & Energy */}
                <div className="flex min-w-0 flex-1 items-start gap-2">
                  <div
                    className={`h-9 w-9 shrink-0 border sm:h-12 sm:w-12 md:h-14 md:w-14 ${
                      hud.p1.transformed
                        ? hud.p1.id === 'nightfall'
                          ? 'border-red-400 shadow-[0_0_16px_rgba(239,68,68,0.65)]'
                          : hud.p1.id === 'scarlet'
                          ? 'border-orange-400 shadow-[0_0_16px_rgba(249,115,22,0.7)]'
                          : 'border-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.65)]'
                        : 'border-white/30'
                    }`}
                  >
                    <PortraitAvatar
                      fighterId={hud.p1.id}
                      className="h-full w-full"
                      objectFitClass={fighterAvatarCrop(hud.p1.id, false)}
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="mb-0.5 flex items-baseline justify-between gap-2">
                      <span
                        className={`font-display text-sm font-extrabold italic leading-none tracking-wide sm:text-xl ${fighterAccentText(
                          hud.p1.id
                        )}`}
                      >
                        {hud.p1.name}
                      </span>
                      <span className="font-mono-num text-[10px] font-bold text-slate-200 sm:text-xs">
                        {hud.p1.hp}
                      </span>
                    </div>

                    <div className="relative h-3 w-full overflow-hidden border border-white/35 bg-black/75 -skew-x-12 sm:h-4">
                      <div
                        className="absolute inset-y-0 left-0 bg-amber-300/85 transition-[width] duration-75"
                        style={{ width: `${p1TrailPct}%` }}
                      />
                      <div
                        className={`absolute inset-y-0 left-0 ${fighterBarGradient(hud.p1.id, 'r')}`}
                        style={{ width: `${p1HpPct}%` }}
                      />
                    </div>

                    <div className="mt-1 flex items-center gap-1.5">
                      <div
                        className={`relative h-1.5 flex-1 overflow-hidden border bg-black/70 -skew-x-12 sm:h-2 ${
                          p1UltReady
                            ? 'border-white shadow-[0_0_12px_rgba(253,224,71,0.75)]'
                            : 'border-white/25'
                        }`}
                      >
                        <div
                          className={`h-full transition-[width] duration-75 ${
                            hud.p1.transformed || p1SpReady || p1EnergyReady || p1UltReady
                              ? fighterBarGradient(hud.p1.id, 'r')
                              : 'bg-slate-400'
                          } ${p1UltReady ? 'brightness-125' : ''}`}
                          style={{ width: `${hud.p1.energy}%` }}
                        />
                        <div className="absolute inset-y-0 left-1/4 w-[1px] bg-white/60" />
                        <div className="absolute inset-y-0 left-1/2 w-[1.5px] bg-white/90" />
                      </div>
                      <span
                        className={`font-mono-num text-[9px] font-bold sm:text-[10px] whitespace-nowrap ${
                          p1UltReady
                            ? 'text-yellow-200'
                            : hud.p1.transformed
                            ? 'text-white'
                            : p1EnergyReady
                            ? 'text-amber-300'
                            : p1SpReady
                            ? 'text-slate-200'
                            : 'text-slate-400'
                        }`}
                      >
                        {hud.infiniteEnergy
                          ? '∞ MAX'
                          : p1UltReady
                          ? 'MAX · ULT'
                          : `${hud.p1.energy}%`}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Center VS */}
                <div className="flex flex-col items-center pt-0.5">
                  <div className="border border-white/20 bg-black/65 px-2 py-0.5 font-display text-[11px] font-bold italic tracking-[0.14em] text-slate-200 sm:px-3 sm:text-xs">
                    VS
                  </div>
                  <span className="font-mono-num text-[9px] text-slate-300/85">∞</span>
                </div>

                {/* P2 Health & Energy (Mirrored) */}
                <div className="flex min-w-0 flex-1 flex-row-reverse items-start gap-2">
                  <div
                    className={`h-9 w-9 shrink-0 border sm:h-12 sm:w-12 md:h-14 md:w-14 ${
                      hud.p2.transformed
                        ? hud.p2.id === 'nightfall'
                          ? 'border-red-400 shadow-[0_0_16px_rgba(239,68,68,0.65)]'
                          : hud.p2.id === 'scarlet'
                          ? 'border-orange-400 shadow-[0_0_16px_rgba(249,115,22,0.7)]'
                          : 'border-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.65)]'
                        : 'border-white/30'
                    }`}
                  >
                    <PortraitAvatar
                      fighterId={hud.p2.id}
                      className="h-full w-full"
                      objectFitClass={fighterAvatarCrop(hud.p2.id, true)}
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="mb-0.5 flex flex-row-reverse items-baseline justify-between gap-2">
                      <span
                        className={`font-display text-sm font-extrabold italic leading-none tracking-wide sm:text-xl ${fighterAccentText(
                          hud.p2.id
                        )}`}
                      >
                        {hud.p2.name}
                      </span>
                      <span className="font-mono-num text-[10px] font-bold text-slate-200 sm:text-xs">
                        {hud.p2.hp}
                      </span>
                    </div>

                    <div className="relative h-3 w-full overflow-hidden border border-white/35 bg-black/75 skew-x-12 sm:h-4">
                      <div
                        className="absolute inset-y-0 right-0 bg-amber-300/85 transition-[width] duration-75"
                        style={{ width: `${p2TrailPct}%` }}
                      />
                      <div
                        className={`absolute inset-y-0 right-0 ${fighterBarGradient(hud.p2.id, 'l')}`}
                        style={{ width: `${p2HpPct}%` }}
                      />
                    </div>

                    <div className="mt-1 flex flex-row-reverse items-center gap-1.5">
                      <div className="relative h-1.5 flex-1 overflow-hidden border border-white/25 bg-black/70 skew-x-12 sm:h-2">
                        <div
                          className="absolute inset-y-0 right-0 bg-slate-400/90 transition-[width] duration-75"
                          style={{ width: `${hud.p2.energy}%` }}
                        />
                        <div className="absolute inset-y-0 right-1/2 w-[1.5px] bg-white/75" />
                      </div>
                      <span className="font-mono-num text-[9px] font-bold text-slate-400 sm:text-[10px]">
                        {hud.p2.energy}%
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Compact Utility Controls */}
              <div className="pointer-events-auto mt-1.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleBackToMenu}
                    className="flex cursor-pointer items-center gap-1 border border-white/20 bg-black/58 px-2 py-1 text-[10px] font-medium text-slate-200 backdrop-blur-sm hover:border-white/50 hover:text-white sm:text-xs whitespace-nowrap shrink-0"
                  >
                    <ArrowLeft className="h-3 w-3" />
                    Menú
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="flex cursor-pointer items-center gap-1 border border-white/20 bg-black/58 px-2 py-1 text-[10px] font-medium text-slate-200 backdrop-blur-sm hover:border-white/50 hover:text-white sm:text-xs whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reiniciar
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    aria-label={hud.muted ? 'Activar sonido' : 'Silenciar'}
                    className="flex cursor-pointer items-center justify-center border border-white/20 bg-black/58 px-1.5 py-1 text-slate-200 backdrop-blur-sm hover:border-white/50 hover:text-white shrink-0"
                  >
                    {hud.muted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleInfiniteEnergy}
                    aria-label="Energía Infinita"
                    className={`flex cursor-pointer items-center gap-1 border px-2 py-1 text-[10px] font-semibold backdrop-blur-sm whitespace-nowrap shrink-0 transition-colors sm:text-xs ${
                      hud.infiniteEnergy
                        ? 'border-amber-300/90 bg-amber-500/35 text-amber-100 shadow-[0_0_12px_rgba(251,191,36,0.35)]'
                        : 'border-white/20 bg-black/58 text-slate-300 hover:border-white/50 hover:text-white'
                    }`}
                  >
                    <InfinityIcon className="h-3 w-3" />
                    <span className="hidden sm:inline">Energía ∞</span>
                    <span className="sm:hidden">∞</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowTouchPad((prev) => !prev)}
                    aria-label="Mostrar u ocultar controles táctiles"
                    className={`flex cursor-pointer items-center justify-center border px-1.5 py-1 backdrop-blur-sm shrink-0 ${
                      showTouchPad
                        ? 'border-amber-400/70 bg-amber-500/25 text-amber-200'
                        : 'border-white/20 bg-black/58 text-slate-300 hover:border-white/50 hover:text-white'
                    }`}
                  >
                    <Gamepad2 className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenSpritePanel}
                    aria-label="Calibrar sprites y escala"
                    className={`flex cursor-pointer items-center gap-1 border px-2 py-1 text-[10px] font-medium backdrop-blur-sm whitespace-nowrap shrink-0 transition-colors sm:text-xs ${
                      showSpritePanel
                        ? 'border-sky-300/90 bg-sky-500/30 text-sky-100'
                        : 'border-white/20 bg-black/58 text-slate-300 hover:border-white/50 hover:text-white'
                    }`}
                  >
                    <SlidersHorizontal className="h-3 w-3" />
                    <span className="hidden sm:inline">Sprites</span>
                  </button>
                </div>

                {/* Rival Behavior Segmented Toggle */}
                <div className="flex items-center gap-0.5 border border-white/20 bg-black/60 p-0.5 backdrop-blur-sm">
                  <span className="hidden px-1.5 text-[10px] font-medium text-slate-400 sm:inline whitespace-nowrap">
                    Rival:
                  </span>
                  {(['quieto', 'guardia', 'ia'] as RivalMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => handleRivalMode(mode)}
                      className={`cursor-pointer px-2 py-0.5 text-[10px] font-semibold capitalize transition-colors whitespace-nowrap shrink-0 ${
                        hud.rivalMode === mode
                          ? 'bg-white text-slate-950'
                          : 'text-slate-300 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {mode === 'ia' ? 'IA' : mode}
                    </button>
                  ))}
                </div>
              </div>

              {/* Collapsible Quick Calibration Panel: Sprites / Escala */}
              {showSpritePanel && (
                <div className="pointer-events-auto mt-2 w-[min(276px,92vw)] border border-white/25 bg-[#0b0912]/90 p-2.5 text-[11px] text-slate-100 shadow-2xl backdrop-blur-md">
                  <div className="mb-2 flex items-center justify-between border-b border-white/15 pb-1.5">
                    <span className="font-display text-xs font-bold tracking-wider text-amber-300">
                      SPRITES / ESCALA
                    </span>
                    <button
                      type="button"
                      aria-label="Cerrar panel"
                      onClick={() => setShowSpritePanel(false)}
                      className="cursor-pointer p-0.5 text-slate-400 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mb-2 grid grid-cols-3 gap-1">
                    {ROSTER.map((id) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setCalTarget(id)}
                        className={`cursor-pointer border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide transition-colors ${
                          calTarget === id
                            ? 'border-amber-300 bg-amber-400/25 text-amber-200'
                            : 'border-white/15 bg-black/40 text-slate-300 hover:border-white/40'
                        }`}
                      >
                        {FIGHTER_PROFILES[id].name}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-2">
                    <label className="block">
                      <div className="mb-0.5 flex justify-between text-[10px]">
                        <span className="text-slate-300">Escala</span>
                        <span className="font-mono-num font-bold text-white">
                          {calValues[calTarget].scale.toFixed(2)}x
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.5}
                        max={1.5}
                        step={0.01}
                        value={calValues[calTarget].scale}
                        onChange={(e) => handleCalChange('scale', parseFloat(e.target.value))}
                        className="h-1.5 w-full cursor-pointer accent-amber-400"
                      />
                    </label>

                    <label className="block">
                      <div className="mb-0.5 flex justify-between text-[10px]">
                        <span className="text-slate-300">Offset Y</span>
                        <span className="font-mono-num font-bold text-white">
                          {Math.round(calValues[calTarget].offsetY)} px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={-120}
                        max={120}
                        step={1}
                        value={calValues[calTarget].offsetY}
                        onChange={(e) => handleCalChange('offsetY', parseFloat(e.target.value))}
                        className="h-1.5 w-full cursor-pointer accent-sky-400"
                      />
                    </label>
                  </div>

                  <div className="mt-2 border-t border-white/12 pt-1.5 text-[10px] text-slate-300">
                    <div className="flex items-center justify-between">
                      <span>Sprites cargados:</span>
                      <span className="font-mono-num font-bold text-emerald-300">
                        {missingReport.loaded[calTarget].length}/{ALL_SPRITE_ACTIONS.length}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[9px] text-slate-400">
                      Activos: {missingReport.loaded[calTarget].join(', ') || 'ninguno'}
                    </p>
                  </div>

                  <div className="mt-2 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleCopyCal}
                      className="flex flex-1 cursor-pointer items-center justify-center gap-1 border border-amber-300/60 bg-amber-500/20 px-2 py-1 text-[10px] font-semibold text-amber-100 hover:bg-amber-500/35"
                    >
                      {copiedCal ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      {copiedCal ? 'Copiado' : 'Copiar valores'}
                    </button>
                    <button
                      type="button"
                      onClick={handleCalReset}
                      className="cursor-pointer border border-white/20 bg-black/50 px-2 py-1 text-[10px] text-slate-300 hover:border-white/50 hover:text-white"
                    >
                      Reset
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Awakening / Training Banner */}
            {hud.banner && (
              <div
                key={hud.banner.key}
                className="pointer-events-none absolute inset-x-0 top-[28%] z-20 flex flex-col items-center text-center animate-select-in"
              >
                <span
                  className="font-display text-[clamp(2rem,6vw,4.5rem)] font-extrabold italic leading-none tracking-[0.14em] drop-shadow-[0_4px_24px_rgba(0,0,0,0.95)]"
                  style={{ color: hud.banner.color }}
                >
                  {hud.banner.text}
                </span>
                <span className="mt-1 bg-black/55 px-3 py-0.5 text-[11px] font-medium tracking-wider text-slate-100 backdrop-blur-xs sm:text-sm">
                  {hud.banner.subtext}
                </span>
              </div>
            )}

            {/* Desktop Keycap Legend (when touch pad hidden) */}
            {!showTouchPad && (
              <div className="pointer-events-none absolute inset-x-0 bottom-2.5 z-20 hidden justify-center md:flex">
                <div className="flex items-center gap-3 border border-white/15 bg-black/58 px-4 py-1 text-[11px] text-slate-300 backdrop-blur-xs">
                  <span><strong className="font-mono-num text-white">A/D</strong> Mover</span>
                  <span><strong className="font-mono-num text-white">W/S</strong> Saltar/Agach.</span>
                  <span><strong className="font-mono-num text-white">J/K/L/M</strong> A/B/C/D</span>
                  <span>
                    <strong className={p1SpReady ? 'font-mono-num text-sky-300' : 'font-mono-num text-white'}>U</strong>{' '}
                    SP
                  </span>
                  <span>
                    <strong className={p1EnergyReady ? 'font-mono-num text-amber-300' : 'font-mono-num text-white'}>I</strong>{' '}
                    TF
                  </span>
                  <span>
                    <strong className={p1UltReady ? 'font-mono-num text-yellow-200' : 'font-mono-num text-white'}>O</strong>{' '}
                    ULT
                  </span>
                </div>
              </div>
            )}

            {/* Classic KOF Touch Controls: Virtual Joystick (Left) + SP/TF/ULT + A/B/C/D Arc (Right) */}
            {showTouchPad && (
              <TouchControls
                onDirectionChange={(left, right, up, down) => {
                  soundEngine.unlock();
                  engineRef.current?.setDirectionInput(left, right, up, down);
                }}
                onAttackPress={handleAttackPress}
                onSpecialPress={handleSpecialPress}
                energy={hud.p1.energy}
                transformed={hud.p1.transformed}
                fighterColor={
                  hud.p1.id === 'nightfall' ? 'red' : hud.p1.id === 'scarlet' ? 'orange' : 'gold'
                }
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default App;
