import { FIGHTER_PROFILES, FighterId } from './types';

export type SpriteAction =
  | 'idle'
  | 'walk'
  | 'jump'
  | 'crouch'
  | 'hit'
  | 'block'
  | 'attack_a'
  | 'attack_b'
  | 'attack_c'
  | 'attack_d'
  | 'sp'
  | 'transform'
  | 'ult';

export const ALL_SPRITE_ACTIONS: SpriteAction[] = [
  'idle',
  'walk',
  'jump',
  'crouch',
  'hit',
  'block',
  'attack_a',
  'attack_b',
  'attack_c',
  'attack_d',
  'sp',
  'transform',
  'ult',
];

export interface SpriteSheetConfig {
  /** Relative URL (e.g. ./sprites/nightfall/idle.png) so GitHub Pages & APK work. */
  src: string;
  /** Optional WebP fallback if PNG is missing. */
  webpFallback?: string;
  /** Number of horizontal frames in the sprite sheet (default 1 = single image). */
  frames: number;
  /** Optional explicit width of one frame (auto-computed if omitted). */
  frameWidth?: number;
  /** Optional explicit height of one frame (auto-computed if omitted). */
  frameHeight?: number;
  /** Playback rate in frames per second. */
  fps: number;
  /** Whether the animation loops (true for idle/walk, false for attacks). */
  loop: boolean;
  /** Horizontal pixel anchor (0 = left, 0.5 = center, 1 = right). */
  anchorX: number;
  /** Vertical pixel offset in world units (positive moves down). */
  offsetX: number;
  offsetY: number;
  /** Per-action relative scale multiplier. */
  scale: number;
}

export interface LoadedSprite {
  action: SpriteAction;
  config: SpriteSheetConfig;
  image: HTMLImageElement | null;
  status: 'loading' | 'ready' | 'missing';
  frameWidth: number;
  frameHeight: number;
}

export interface FighterSpriteCalibration {
  /** Base target height in 720p world units (~400-465px = 55%-65% of stage height). */
  baseHeight: number;
  /** User-calibrated global scale multiplier for this fighter. */
  scale: number;
  /** User-calibrated vertical anchor offset in world units (positive = down). */
  offsetY: number;
}

export const DEFAULT_CALIBRATION: Record<FighterId, FighterSpriteCalibration> = {
  nightfall: {
    baseHeight: 418,
    scale: 1.0,
    offsetY: 6,
  },
  daybreak: {
    baseHeight: 454,
    scale: 1.0,
    offsetY: 6,
  },
  scarlet: {
    baseHeight: 410,
    scale: 1.0,
    offsetY: 6,
  },
};

function makeActionConfig(
  fighterId: FighterId,
  action: SpriteAction,
  overrides: Partial<SpriteSheetConfig> = {}
): SpriteSheetConfig {
  const loop =
    action === 'idle' || action === 'walk' || action === 'crouch' || action === 'block';
  return {
    src: `./sprites/${fighterId}/${action}.png`,
    webpFallback: `./sprites/${fighterId}/${action}.webp`,
    frames: 1,
    fps: action === 'walk' ? 10 : action === 'idle' ? 6 : 12,
    loop,
    anchorX: 0.5,
    offsetX: 0,
    offsetY: 0,
    scale: 1.0,
    ...overrides,
  };
}

/**
 * Default relative sprite sheet configuration for all 3 fighters.
 * Place matching PNG/WebP files (or horizontal sprite strips) in `public/sprites/<personaje>/`
 * and update `frames`, `frameWidth`, `frameHeight`, and `fps` when replacing single images with sheets.
 */
export const DEFAULT_SPRITE_CONFIG: Record<FighterId, Record<SpriteAction, SpriteSheetConfig>> = {
  nightfall: {
    idle: makeActionConfig('nightfall', 'idle', { anchorX: 0.5 }),
    walk: makeActionConfig('nightfall', 'walk'),
    jump: makeActionConfig('nightfall', 'jump'),
    crouch: makeActionConfig('nightfall', 'crouch'),
    hit: makeActionConfig('nightfall', 'hit'),
    block: makeActionConfig('nightfall', 'block'),
    attack_a: makeActionConfig('nightfall', 'attack_a'),
    attack_b: makeActionConfig('nightfall', 'attack_b'),
    attack_c: makeActionConfig('nightfall', 'attack_c'),
    attack_d: makeActionConfig('nightfall', 'attack_d'),
    sp: makeActionConfig('nightfall', 'sp'),
    transform: makeActionConfig('nightfall', 'transform', {
      // Billowing cape extends slightly behind him; shift anchor right so feet stay grounded at f.x
      anchorX: 0.62,
      scale: 1.06,
      offsetY: 2,
    }),
    ult: makeActionConfig('nightfall', 'ult'),
  },
  daybreak: {
    idle: makeActionConfig('daybreak', 'idle', {
      // Raised greatsword tilts slightly left; keep boots centered under f.x
      anchorX: 0.53,
    }),
    walk: makeActionConfig('daybreak', 'walk'),
    jump: makeActionConfig('daybreak', 'jump'),
    crouch: makeActionConfig('daybreak', 'crouch'),
    hit: makeActionConfig('daybreak', 'hit'),
    block: makeActionConfig('daybreak', 'block'),
    attack_a: makeActionConfig('daybreak', 'attack_a'),
    attack_b: makeActionConfig('daybreak', 'attack_b'),
    attack_c: makeActionConfig('daybreak', 'attack_c'),
    attack_d: makeActionConfig('daybreak', 'attack_d'),
    sp: makeActionConfig('daybreak', 'sp'),
    transform: makeActionConfig('daybreak', 'transform', {
      anchorX: 0.5,
      scale: 1.04,
      offsetY: 4,
    }),
    ult: makeActionConfig('daybreak', 'ult'),
  },
  scarlet: {
    idle: makeActionConfig('scarlet', 'idle', { anchorX: 0.5 }),
    walk: makeActionConfig('scarlet', 'walk'),
    jump: makeActionConfig('scarlet', 'jump'),
    crouch: makeActionConfig('scarlet', 'crouch'),
    hit: makeActionConfig('scarlet', 'hit'),
    block: makeActionConfig('scarlet', 'block'),
    attack_a: makeActionConfig('scarlet', 'attack_a'),
    attack_b: makeActionConfig('scarlet', 'attack_b'),
    attack_c: makeActionConfig('scarlet', 'attack_c'),
    attack_d: makeActionConfig('scarlet', 'attack_d'),
    sp: makeActionConfig('scarlet', 'sp'),
    transform: makeActionConfig('scarlet', 'transform', {
      anchorX: 0.5,
      scale: 1.07,
      offsetY: 3,
    }),
    ult: makeActionConfig('scarlet', 'ult'),
  },
};

export interface MissingSpritesReport {
  loaded: Record<FighterId, SpriteAction[]>;
  missing: Record<FighterId, SpriteAction[]>;
  pendingCount: number;
}

class SpriteLoader {
  private sprites: Record<FighterId, Partial<Record<SpriteAction, LoadedSprite>>> = {
    nightfall: {},
    daybreak: {},
    scarlet: {},
  };
  private portraits: Partial<Record<FighterId, { img: HTMLImageElement; ready: boolean }>> = {};
  private calibration: Record<FighterId, FighterSpriteCalibration> = {
    nightfall: { ...DEFAULT_CALIBRATION.nightfall },
    daybreak: { ...DEFAULT_CALIBRATION.daybreak },
    scarlet: { ...DEFAULT_CALIBRATION.scarlet },
  };
  private preloaded = false;
  private loggedSummary = false;
  private listeners = new Set<() => void>();

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private notify(): void {
    this.listeners.forEach((fn) => fn());
  }

  public preloadAll(): void {
    if (this.preloaded || typeof window === 'undefined') return;
    this.preloaded = true;

    const fighters: FighterId[] = ['nightfall', 'daybreak', 'scarlet'];
    for (const fighterId of fighters) {
      this.loadFallbackPortrait(fighterId);
      // Load idle and transform first so characters appear instantly
      const ordered: SpriteAction[] = [
        'idle',
        'transform',
        ...ALL_SPRITE_ACTIONS.filter((a) => a !== 'idle' && a !== 'transform'),
      ];
      for (const action of ordered) {
        this.loadSprite(fighterId, action);
      }
    }
  }

  private loadFallbackPortrait(fighterId: FighterId): void {
    if (this.portraits[fighterId]) return;
    const img = new Image();
    img.decoding = 'async';
    const entry = { img, ready: false };
    this.portraits[fighterId] = entry;
    img.onload = () => {
      entry.ready = true;
    };
    img.src = FIGHTER_PROFILES[fighterId].portraitUrl;
  }

  private loadSprite(fighterId: FighterId, action: SpriteAction): void {
    const config = DEFAULT_SPRITE_CONFIG[fighterId][action];
    const entry: LoadedSprite = {
      action,
      config,
      image: null,
      status: 'loading',
      frameWidth: config.frameWidth ?? 0,
      frameHeight: config.frameHeight ?? 0,
    };
    this.sprites[fighterId][action] = entry;

    const tryLoad = (url: string, allowWebpFallback: boolean) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        entry.image = img;
        entry.status = 'ready';
        entry.frameWidth = config.frameWidth ?? Math.max(1, Math.floor(img.naturalWidth / config.frames));
        entry.frameHeight = config.frameHeight ?? img.naturalHeight;
        this.checkAndLogSummary();
        this.notify();
      };
      img.onerror = () => {
        if (allowWebpFallback && config.webpFallback && url !== config.webpFallback) {
          tryLoad(config.webpFallback, false);
        } else {
          entry.status = 'missing';
          this.checkAndLogSummary();
          this.notify();
        }
      };
      img.src = url;
    };

    tryLoad(config.src, true);
  }

  private checkAndLogSummary(): void {
    if (this.loggedSummary) return;
    const report = this.getMissingReport();
    if (report.pendingCount > 0) return;
    this.loggedSummary = true;

    const fighters: FighterId[] = ['nightfall', 'daybreak', 'scarlet'];
    const summary: Record<string, { cargados: string[]; respaldo: string[] }> = {};
    for (const id of fighters) {
      summary[id] = {
        cargados: report.loaded[id],
        respaldo: report.missing[id],
      };
    }
    console.info(
      '[ECLIPSE Sprites] Carga completada (usando ./sprites/<personaje>/<accion>.png; las acciones faltantes reutilizan idle/transform con cinemática dinámica):',
      summary
    );
  }

  public getSprite(fighterId: FighterId, action: SpriteAction): LoadedSprite | null {
    const entry = this.sprites[fighterId][action];
    if (entry && entry.status === 'ready' && entry.image) {
      return entry;
    }
    return null;
  }

  /**
   * Resolves the best available loaded sprite for the current fighter action.
   * Returns `isExact = true` when the dedicated action sprite exists, or `false`
   * when reusing `transform.png` / `idle.png` with procedural KOF motion.
   */
  public getBestAvailableSprite(
    fighterId: FighterId,
    action: SpriteAction,
    transformed: boolean
  ): { sprite: LoadedSprite; isExact: boolean } | null {
    const exact = this.getSprite(fighterId, action);
    if (exact) {
      // If transformed and the action is idle/movement/basic without a dedicated transformed sheet,
      // prefer transform.png for visual identity continuity when available.
      if (transformed && action === 'idle') {
        const tf = this.getSprite(fighterId, 'transform');
        if (tf) return { sprite: tf, isExact: true };
      }
      return { sprite: exact, isExact: true };
    }

    if (transformed) {
      const tf = this.getSprite(fighterId, 'transform');
      if (tf) return { sprite: tf, isExact: false };
    }

    const idle = this.getSprite(fighterId, 'idle');
    if (idle) return { sprite: idle, isExact: false };

    return null;
  }

  public getFallbackPortrait(fighterId: FighterId): HTMLImageElement | null {
    const entry = this.portraits[fighterId];
    return entry && entry.ready ? entry.img : null;
  }

  public getMissingReport(): MissingSpritesReport {
    const loaded: Record<FighterId, SpriteAction[]> = {
      nightfall: [],
      daybreak: [],
      scarlet: [],
    };
    const missing: Record<FighterId, SpriteAction[]> = {
      nightfall: [],
      daybreak: [],
      scarlet: [],
    };
    let pendingCount = 0;

    const fighters: FighterId[] = ['nightfall', 'daybreak', 'scarlet'];
    for (const id of fighters) {
      for (const action of ALL_SPRITE_ACTIONS) {
        const entry = this.sprites[id][action];
        if (!entry || entry.status === 'loading') {
          pendingCount++;
        } else if (entry.status === 'ready') {
          loaded[id].push(action);
        } else {
          missing[id].push(action);
        }
      }
    }
    return { loaded, missing, pendingCount };
  }

  public getCalibration(fighterId: FighterId): FighterSpriteCalibration {
    return { ...this.calibration[fighterId] };
  }

  public getAllCalibrations(): Record<FighterId, FighterSpriteCalibration> {
    return {
      nightfall: { ...this.calibration.nightfall },
      daybreak: { ...this.calibration.daybreak },
      scarlet: { ...this.calibration.scarlet },
    };
  }

  public setCalibration(fighterId: FighterId, partial: Partial<FighterSpriteCalibration>): void {
    this.calibration[fighterId] = {
      ...this.calibration[fighterId],
      ...partial,
    };
  }

  public resetCalibration(fighterId?: FighterId): void {
    if (fighterId) {
      this.calibration[fighterId] = { ...DEFAULT_CALIBRATION[fighterId] };
    } else {
      this.calibration = {
        nightfall: { ...DEFAULT_CALIBRATION.nightfall },
        daybreak: { ...DEFAULT_CALIBRATION.daybreak },
        scarlet: { ...DEFAULT_CALIBRATION.scarlet },
      };
    }
  }
}

export const spriteLoader = new SpriteLoader();
