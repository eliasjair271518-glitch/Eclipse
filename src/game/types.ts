export type ScreenMode = 'MENU' | 'SELECT' | 'TRAINING';

export type FighterId = 'nightfall' | 'daybreak' | 'scarlet';

export type RivalMode = 'quieto' | 'guardia' | 'ia';

export type FighterAction =
  | 'idle'
  | 'walk'
  | 'crouch'
  | 'jump'
  | 'dash'
  | 'attack_a'
  | 'attack_b'
  | 'attack_c'
  | 'attack_d'
  | 'attack_sp'
  | 'attack_ult'
  | 'transform'
  | 'hitstun'
  | 'blockstun';

// Classic KOF 4-button single attacks (no combos, cancels, or projectiles)
export type AttackKind = 'a' | 'b' | 'c' | 'd';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface FighterProfile {
  id: FighterId;
  name: string;
  title: string;
  awakenedTitle: string;
  spName: string;
  ultName: string;
  specialty: string;
  portraitUrl: string;
  portraitCropClass: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  glowColor: string;
  maxHp: number;
  moveSpeed: number;
  jumpForce: number;
  dashSpeed: number;
  damageScale: number;
  stats: {
    velocidad: number;
    ataque: number;
    alcance: number;
  };
}

export const FIGHTER_PROFILES: Record<FighterId, FighterProfile> = {
  nightfall: {
    id: 'nightfall',
    name: 'NIGHTFALL',
    title: 'Sombra Urbana',
    awakenedTitle: 'Bestia de Sombra',
    spName: 'Tajo Sombrío',
    ultName: 'Eclipse Total',
    specialty: 'Daño oscuro y velocidad',
    portraitUrl: '/assets/aistudio/Screenshot_2026-12-31-12-40-10-184_com.google.android.apps.photos_3c4eeebd.jpg',
    portraitCropClass: 'object-cover object-center scale-[1.55]',
    primaryColor: '#dc2626',
    secondaryColor: '#18181b',
    accentColor: '#ff3b5c',
    glowColor: 'rgba(220, 38, 38, 0.55)',
    maxHp: 1000,
    moveSpeed: 390,
    jumpForce: 760,
    dashSpeed: 760,
    damageScale: 1.05,
    stats: {
      velocidad: 5,
      ataque: 4,
      alcance: 3,
    },
  },
  daybreak: {
    id: 'daybreak',
    name: 'DAYBREAK',
    title: 'Caballero de Luz',
    awakenedTitle: 'Alba Despertada',
    spName: 'Lanza Solar',
    ultName: 'Juicio Celestial',
    specialty: 'Espada de luz y alcance',
    portraitUrl: '/assets/aistudio/1798742209412_c825527a.jpg',
    portraitCropClass: 'object-cover object-top scale-[1.08]',
    primaryColor: '#f59e0b',
    secondaryColor: '#f8fafc',
    accentColor: '#38bdf8',
    glowColor: 'rgba(251, 191, 36, 0.55)',
    maxHp: 1050,
    moveSpeed: 335,
    jumpForce: 735,
    dashSpeed: 680,
    damageScale: 1.0,
    stats: {
      velocidad: 3,
      ataque: 5,
      alcance: 5,
    },
  },
  scarlet: {
    id: 'scarlet',
    name: 'SCARLET',
    title: 'Llama Carmesí',
    awakenedTitle: 'Kitsune de 9 Colas',
    spName: 'Bola Kitsunebi',
    ultName: 'Danza de las Nueve Colas',
    specialty: 'Fuego místico y agilidad',
    portraitUrl: '/assets/aistudio/1798744922043_c02b8b9d.jpg',
    portraitCropClass: 'object-cover object-[50%_14%] scale-[1.28]',
    primaryColor: '#ea580c',
    secondaryColor: '#faf5eb',
    accentColor: '#fbbf24',
    glowColor: 'rgba(249, 115, 22, 0.58)',
    maxHp: 980,
    moveSpeed: 375,
    jumpForce: 775,
    dashSpeed: 745,
    damageScale: 1.04,
    stats: {
      velocidad: 5,
      ataque: 4,
      alcance: 4,
    },
  },
};

export interface AttackSpec {
  id: AttackKind;
  label: string;
  startup: number;
  active: number;
  recovery: number;
  damage: number;
  chipDamage: number;
  energyGain: number;
  hitstun: number;
  blockstun: number;
  hitstop: number;
  knockbackX: number;
  knockbackY: number;
  hitLevel: 'high' | 'mid' | 'low';
  box: {
    offsetX: number;
    offsetY: number;
    w: number;
    h: number;
  };
  forwardStep: number;
}

// Hitboxes are defined in unscaled fighter-local units (fighter rendered at FIGHTER_SCALE = 1.32)
export const FIGHTER_SCALE = 1.32;

export const ATTACK_DATA: Record<FighterId, Record<AttackKind, AttackSpec>> = {
  nightfall: {
    a: {
      // A: Puño débil — rápido, corto alcance, daño bajo
      id: 'a',
      label: 'Puño débil',
      startup: 0.055,
      active: 0.085,
      recovery: 0.14,
      damage: 45,
      chipDamage: 5,
      energyGain: 10,
      hitstun: 0.24,
      blockstun: 0.14,
      hitstop: 0.045,
      knockbackX: 145,
      knockbackY: 0,
      hitLevel: 'mid',
      box: { offsetX: 22, offsetY: -136, w: 68, h: 36 },
      forwardStep: 65,
    },
    b: {
      // B: Puño fuerte — más lento, mayor alcance/impacto, daño alto
      id: 'b',
      label: 'Puño fuerte',
      startup: 0.145,
      active: 0.12,
      recovery: 0.28,
      damage: 112,
      chipDamage: 14,
      energyGain: 18,
      hitstun: 0.4,
      blockstun: 0.24,
      hitstop: 0.095,
      knockbackX: 335,
      knockbackY: -130,
      hitLevel: 'mid',
      box: { offsetX: 24, offsetY: -150, w: 102, h: 58 },
      forwardStep: 195,
    },
    c: {
      // C: Patada débil — rápida, alcance medio, daño bajo
      id: 'c',
      label: 'Patada débil',
      startup: 0.08,
      active: 0.095,
      recovery: 0.175,
      damage: 60,
      chipDamage: 7,
      energyGain: 12,
      hitstun: 0.28,
      blockstun: 0.17,
      hitstop: 0.055,
      knockbackX: 195,
      knockbackY: 0,
      hitLevel: 'mid',
      box: { offsetX: 26, offsetY: -104, w: 86, h: 42 },
      forwardStep: 95,
    },
    d: {
      // D: Patada fuerte — más lenta, gran alcance/empuje, daño alto
      id: 'd',
      label: 'Patada fuerte',
      startup: 0.175,
      active: 0.13,
      recovery: 0.32,
      damage: 124,
      chipDamage: 16,
      energyGain: 20,
      hitstun: 0.44,
      blockstun: 0.28,
      hitstop: 0.105,
      knockbackX: 430,
      knockbackY: -175,
      hitLevel: 'high',
      box: { offsetX: 28, offsetY: -140, w: 118, h: 66 },
      forwardStep: 225,
    },
  },
  daybreak: {
    a: {
      // A: Puño débil — rápido, corto alcance, daño bajo
      id: 'a',
      label: 'Puño débil',
      startup: 0.06,
      active: 0.09,
      recovery: 0.145,
      damage: 44,
      chipDamage: 5,
      energyGain: 10,
      hitstun: 0.24,
      blockstun: 0.14,
      hitstop: 0.045,
      knockbackX: 150,
      knockbackY: 0,
      hitLevel: 'mid',
      box: { offsetX: 24, offsetY: -136, w: 72, h: 36 },
      forwardStep: 60,
    },
    b: {
      // B: Puño fuerte (Espadazo pesado) — más lento, mayor alcance/impacto, daño alto
      id: 'b',
      label: 'Puño fuerte',
      startup: 0.16,
      active: 0.13,
      recovery: 0.3,
      damage: 122,
      chipDamage: 16,
      energyGain: 19,
      hitstun: 0.42,
      blockstun: 0.26,
      hitstop: 0.1,
      knockbackX: 355,
      knockbackY: -145,
      hitLevel: 'mid',
      box: { offsetX: 28, offsetY: -164, w: 128, h: 82 },
      forwardStep: 175,
    },
    c: {
      // C: Patada débil — rápida, alcance medio, daño bajo
      id: 'c',
      label: 'Patada débil',
      startup: 0.085,
      active: 0.1,
      recovery: 0.185,
      damage: 62,
      chipDamage: 7,
      energyGain: 12,
      hitstun: 0.28,
      blockstun: 0.18,
      hitstop: 0.06,
      knockbackX: 205,
      knockbackY: 0,
      hitLevel: 'mid',
      box: { offsetX: 28, offsetY: -104, w: 92, h: 42 },
      forwardStep: 88,
    },
    d: {
      // D: Patada fuerte — más lenta, gran alcance/empuje, daño alto
      id: 'd',
      label: 'Patada fuerte',
      startup: 0.185,
      active: 0.135,
      recovery: 0.33,
      damage: 128,
      chipDamage: 17,
      energyGain: 20,
      hitstun: 0.45,
      blockstun: 0.29,
      hitstop: 0.11,
      knockbackX: 450,
      knockbackY: -165,
      hitLevel: 'high',
      box: { offsetX: 30, offsetY: -142, w: 126, h: 68 },
      forwardStep: 210,
    },
  },
  scarlet: {
    a: {
      // A: Puño débil — rápido golpe de palma/puño con chispa de fuego
      id: 'a',
      label: 'Palma ígnea',
      startup: 0.052,
      active: 0.085,
      recovery: 0.135,
      damage: 46,
      chipDamage: 6,
      energyGain: 11,
      hitstun: 0.24,
      blockstun: 0.14,
      hitstop: 0.045,
      knockbackX: 150,
      knockbackY: 0,
      hitLevel: 'mid',
      box: { offsetX: 22, offsetY: -136, w: 74, h: 38 },
      forwardStep: 78,
    },
    b: {
      // B: Puño fuerte — golpe cruzado envuelto en llamas carmesí y doradas
      id: 'b',
      label: 'Cruce solar',
      startup: 0.145,
      active: 0.125,
      recovery: 0.275,
      damage: 116,
      chipDamage: 16,
      energyGain: 19,
      hitstun: 0.41,
      blockstun: 0.25,
      hitstop: 0.095,
      knockbackX: 365,
      knockbackY: -140,
      hitLevel: 'mid',
      box: { offsetX: 24, offsetY: -154, w: 114, h: 66 },
      forwardStep: 205,
    },
    c: {
      // C: Patada débil — patada baja y ágil con estela de brasas
      id: 'c',
      label: 'Patada ágil',
      startup: 0.075,
      active: 0.095,
      recovery: 0.17,
      damage: 58,
      chipDamage: 7,
      energyGain: 12,
      hitstun: 0.27,
      blockstun: 0.16,
      hitstop: 0.055,
      knockbackX: 190,
      knockbackY: 0,
      hitLevel: 'low',
      box: { offsetX: 24, offsetY: -62, w: 92, h: 44 },
      forwardStep: 115,
    },
    d: {
      // D: Patada fuerte — patada alta giratoria con arco de fuego intenso
      id: 'd',
      label: 'Giro kitsune',
      startup: 0.17,
      active: 0.135,
      recovery: 0.31,
      damage: 126,
      chipDamage: 18,
      energyGain: 21,
      hitstun: 0.45,
      blockstun: 0.28,
      hitstop: 0.105,
      knockbackX: 440,
      knockbackY: -175,
      hitLevel: 'high',
      box: { offsetX: 26, offsetY: -150, w: 124, h: 76 },
      forwardStep: 230,
    },
  },
};

export interface Afterimage {
  x: number;
  y: number;
  facing: 1 | -1;
  action: FighterAction;
  actionTime: number;
  attackKind: AttackKind | null;
  transformed: boolean;
  alpha: number;
  color: string;
}

export interface FighterState {
  id: FighterId;
  side: 'p1' | 'p2';
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  displayHp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  transformed: boolean;
  transformAuraTime: number;
  transformCalloutTimer: number;
  action: FighterAction;
  actionTime: number;
  attackKind: AttackKind | null;
  attackHasHit: boolean;
  stunTimer: number;
  hitFlash: number;
  guardFlash: number;
  dashDir: 1 | -1;
  dashTimer: number;
  grounded: boolean;
  crouching: boolean;
  blocking: boolean;
  timeSinceDamaged: number;
  lastTapDir: -1 | 0 | 1;
  lastTapTime: number;
  afterimages: Afterimage[];
  afterimageCooldown: number;
  aiTimer: number;
  aiDecision: 'idle' | 'approach' | 'retreat' | 'guard';
  animTime: number;
  swayVel: number;
  landingSquash: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
  shape: 'circle' | 'spark' | 'shard' | 'feather' | 'ring' | 'smoke';
  rotation: number;
  vRot: number;
  gravity: number;
  strokeWidth?: number;
}

export interface FloatingNumber {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface Projectile {
  id: number;
  ownerSide: 'p1' | 'p2';
  fighterId: FighterId;
  x: number;
  y: number;
  vx: number;
  w: number;
  h: number;
  facing: 1 | -1;
  damage: number;
  chipDamage: number;
  hitstun: number;
  blockstun: number;
  hitstop: number;
  knockbackX: number;
  knockbackY: number;
  transformed: boolean;
  life: number;
  maxLife: number;
}

export interface UltimateSequence {
  active: boolean;
  attackerSide: 'p1' | 'p2';
  fighterId: FighterId;
  timer: number;
  duration: number;
  targetX: number;
  targetY: number;
  hitsDone: number;
  slashMarks: Array<{ x: number; y: number; angle: number; length: number; life: number }>;
  pillars: Array<{ x: number; width: number; life: number; maxLife: number; colorA: string; colorB: string; isSword?: boolean }>;
}

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  a: boolean;
  b: boolean;
  c: boolean;
  d: boolean;
  sp: boolean;
  transform: boolean;
  ult: boolean;
}

export interface HudSnapshot {
  p1: {
    id: FighterId;
    name: string;
    hp: number;
    displayHp: number;
    maxHp: number;
    energy: number;
    maxEnergy: number;
    transformed: boolean;
    awakenedTitle: string;
  };
  p2: {
    id: FighterId;
    name: string;
    hp: number;
    displayHp: number;
    maxHp: number;
    energy: number;
    maxEnergy: number;
    transformed: boolean;
    awakenedTitle: string;
    blocking: boolean;
  };
  rivalMode: RivalMode;
  infiniteEnergy: boolean;
  muted: boolean;
  banner: {
    text: string;
    subtext: string;
    color: string;
    key: number;
  } | null;
}

export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;
export const GROUND_Y = 598;
export const STAGE_MIN_X = 96;
export const STAGE_MAX_X = WORLD_WIDTH - 96;
export const GRAVITY = 1980;
export const SP_COST = 25;
export const TRANSFORM_THRESHOLD = 50;
export const ULT_COST = 100;
