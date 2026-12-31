import { soundEngine } from './audio';
import { renderFighter } from './fighterRenderer';
import { renderStage } from './stageRenderer';
import {
  ATTACK_DATA,
  AttackKind,
  FIGHTER_PROFILES,
  FIGHTER_SCALE,
  FighterId,
  FighterState,
  FloatingNumber,
  GRAVITY,
  GROUND_Y,
  HudSnapshot,
  InputState,
  Particle,
  Rect,
  RivalMode,
  STAGE_MAX_X,
  STAGE_MIN_X,
  TRANSFORM_THRESHOLD,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './types';

function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function createFighter(id: FighterId, side: 'p1' | 'p2', x: number, facing: 1 | -1, startingEnergy: number): FighterState {
  const profile = FIGHTER_PROFILES[id];
  return {
    id,
    side,
    x,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    facing,
    hp: profile.maxHp,
    displayHp: profile.maxHp,
    maxHp: profile.maxHp,
    energy: startingEnergy,
    maxEnergy: 100,
    transformed: false,
    transformAuraTime: 0,
    transformCalloutTimer: 0,
    action: 'idle',
    actionTime: 0,
    attackKind: null,
    attackHasHit: false,
    stunTimer: 0,
    hitFlash: 0,
    guardFlash: 0,
    dashDir: facing,
    dashTimer: 0,
    grounded: true,
    crouching: false,
    blocking: false,
    timeSinceDamaged: 10,
    lastTapDir: 0,
    lastTapTime: -10,
    afterimages: [],
    afterimageCooldown: 0,
    aiTimer: 0,
    aiDecision: 'idle',
    animTime: Math.random() * 10,
    swayVel: 0,
    landingSquash: 0,
  };
}

function getHurtbox(f: FighterState): Rect {
  const w = 54 * FIGHTER_SCALE;
  const h = (f.crouching ? 104 : 154) * FIGHTER_SCALE;
  return {
    x: f.x - w / 2,
    y: f.y - h,
    w,
    h,
  };
}

function getActiveHitbox(f: FighterState): Rect | null {
  if (!f.attackKind) return null;
  const spec = ATTACK_DATA[f.id][f.attackKind];
  if (f.actionTime < spec.startup || f.actionTime > spec.startup + spec.active) {
    return null;
  }
  const reachMult =
    f.transformed && f.id === 'daybreak' && (f.attackKind === 'b' || f.attackKind === 'd')
      ? 1.24
      : f.transformed && f.id === 'scarlet'
      ? 1.18
      : f.transformed
      ? 1.1
      : 1.0;

  const w = spec.box.w * FIGHTER_SCALE * reachMult;
  const h = spec.box.h * FIGHTER_SCALE * (f.transformed && (f.id === 'daybreak' || f.id === 'scarlet') ? 1.12 : 1.0);
  const offsetX = spec.box.offsetX * FIGHTER_SCALE;
  const offsetY = spec.box.offsetY * FIGHTER_SCALE;

  return {
    x: f.facing === 1 ? f.x + offsetX : f.x - offsetX - w,
    y: f.y + offsetY,
    w,
    h,
  };
}

function createEmptyInput(): InputState {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    a: false,
    b: false,
    c: false,
    d: false,
    transform: false,
  };
}

export class FightingEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private hudEmitTimer = 0;
  private worldTime = 0;
  private mode: 'AMBIENT' | 'TRAINING' = 'AMBIENT';

  private p1: FighterState;
  private p2: FighterState;
  private rivalMode: RivalMode = 'quieto';
  private p1Input: InputState = createEmptyInput();
  private p1Pressed: Partial<Record<keyof InputState, boolean>> = {};
  private p2Input: InputState = createEmptyInput();
  private p2Pressed: Partial<Record<keyof InputState, boolean>> = {};

  private particles: Particle[] = [];
  private floatingNumbers: FloatingNumber[] = [];

  private hitstopTimer = 0;
  private screenShake = 0;
  private screenFlash = 0;
  private screenFlashColor = '#ffffff';
  private zoomPulse = 0;
  private focusX = WORLD_WIDTH / 2;

  private bannerState: HudSnapshot['banner'] = null;
  private bannerTimer = 0;
  private bannerKey = 0;

  private dpr = 1;
  private viewWidth = WORLD_WIDTH;
  private viewHeight = WORLD_HEIGHT;

  constructor(canvas: HTMLCanvasElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.onHudUpdate = onHudUpdate;

    this.p1 = createFighter('nightfall', 'p1', 420, 1, 60);
    this.p2 = createFighter('daybreak', 'p2', 860, -1, 50);

    this.resize();
  }

  public start(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public resize(): void {
    const parent = this.canvas.parentElement;
    const w = parent ? parent.clientWidth : WORLD_WIDTH;
    const h = parent ? parent.clientHeight : WORLD_HEIGHT;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewWidth = Math.max(320, w);
    this.viewHeight = Math.max(180, h);
    this.canvas.width = Math.round(this.viewWidth * this.dpr);
    this.canvas.height = Math.round(this.viewHeight * this.dpr);
    this.canvas.style.width = `${this.viewWidth}px`;
    this.canvas.style.height = `${this.viewHeight}px`;
  }

  public setAmbientMode(): void {
    this.mode = 'AMBIENT';
    this.particles = [];
    this.floatingNumbers = [];
    this.p1 = createFighter('nightfall', 'p1', 390, 1, 60);
    this.p2 = createFighter('daybreak', 'p2', 890, -1, 60);
    this.focusX = WORLD_WIDTH / 2;
    this.screenFlash = 0;
    this.hitstopTimer = 0;
  }

  public startTraining(playerId: FighterId, rivalId?: FighterId): void {
    const resolvedRival: FighterId =
      rivalId ?? (playerId === 'nightfall' ? 'daybreak' : playerId === 'daybreak' ? 'nightfall' : 'nightfall');
    this.mode = 'TRAINING';
    this.p1 = createFighter(playerId, 'p1', 390, 1, 60);
    this.p2 = createFighter(resolvedRival, 'p2', 890, -1, 50);
    this.particles = [];
    this.floatingNumbers = [];
    this.p1Input = createEmptyInput();
    this.p2Input = createEmptyInput();
    this.p1Pressed = {};
    this.p2Pressed = {};
    this.hitstopTimer = 0;
    this.screenShake = 0;
    this.screenFlash = 0;
    this.zoomPulse = 0;
    const bannerColor =
      playerId === 'nightfall' ? '#ff3b5c' : playerId === 'scarlet' ? '#fb923c' : '#fde047';
    this.showBanner('ENTRENAMIENTO', 'A/B Puños · C/D Patadas', bannerColor, 1.45);
    this.emitHud();
  }

  public resetTraining(): void {
    const playerId = this.p1.id;
    const rivalId = this.p2.id;
    this.p1 = createFighter(playerId, 'p1', 390, 1, 60);
    this.p2 = createFighter(rivalId, 'p2', 890, -1, 50);
    this.particles = [];
    this.floatingNumbers = [];
    this.hitstopTimer = 0;
    this.screenShake = 0;
    this.screenFlash = 0.25;
    this.screenFlashColor = '#ffffff';
    soundEngine.playUiConfirm();
    this.emitHud();
  }

  public setRivalMode(mode: RivalMode): void {
    this.rivalMode = mode;
    this.p2Input = createEmptyInput();
    this.p2Pressed = {};
    soundEngine.playUiConfirm();
    this.emitHud();
  }

  public toggleMute(): boolean {
    const muted = soundEngine.toggleMute();
    this.emitHud();
    return muted;
  }

  public setInputKey(key: keyof InputState, pressed: boolean): void {
    if (pressed && !this.p1Input[key]) {
      this.p1Pressed[key] = true;
      if (this.mode === 'TRAINING' && (key === 'left' || key === 'right')) {
        const dir: -1 | 1 = key === 'left' ? -1 : 1;
        if (this.p1.lastTapDir === dir && this.worldTime - this.p1.lastTapTime < 0.26) {
          this.triggerDash(this.p1, dir);
          this.p1.lastTapDir = 0;
        } else {
          this.p1.lastTapDir = dir;
          this.p1.lastTapTime = this.worldTime;
        }
      }
    }
    this.p1Input[key] = pressed;
  }

  public setDirectionInput(left: boolean, right: boolean, up: boolean, down: boolean): void {
    this.p1Input.left = left;
    this.p1Input.right = right;
    this.p1Input.up = up;
    this.p1Input.down = down;
  }

  public clearInputs(): void {
    this.p1Input = createEmptyInput();
    this.p1Pressed = {};
  }

  private showBanner(text: string, subtext: string, color: string, duration = 1.15): void {
    this.bannerKey += 1;
    this.bannerState = { text, subtext, color, key: this.bannerKey };
    this.bannerTimer = duration;
  }

  private triggerDash(f: FighterState, dir: 1 | -1): void {
    if (!f.grounded || f.action === 'hitstun' || f.action === 'blockstun' || f.action === 'transform' || f.attackKind) {
      return;
    }
    const profile = FIGHTER_PROFILES[f.id];
    const speedMult = f.transformed && f.id === 'nightfall' ? 1.28 : f.transformed ? 1.1 : 1.0;
    f.action = 'dash';
    f.actionTime = 0;
    f.dashDir = dir;
    f.dashTimer = 0.17;
    f.vx = dir * profile.dashSpeed * speedMult;
    soundEngine.playDash();
    this.spawnDust(f.x, GROUND_Y, 6, -dir);
  }

  private update(dt: number): void {
    this.worldTime += dt;

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.bannerState = null;
      }
    }

    if (this.screenFlash > 0) {
      this.screenFlash = Math.max(0, this.screenFlash - dt * 2.4);
    }
    if (this.screenShake > 0) {
      this.screenShake = Math.max(0, this.screenShake - dt * 42);
    }
    if (this.zoomPulse > 0) {
      this.zoomPulse = Math.max(0, this.zoomPulse - dt * 2.8);
    }

    if (this.mode === 'AMBIENT') {
      this.p1.animTime += dt;
      this.p2.animTime += dt;
      this.p1.swayVel = Math.sin(this.worldTime * 1.9) * 140;
      this.p2.swayVel = Math.cos(this.worldTime * 1.7) * 180;
      this.p1.y = GROUND_Y;
      this.p2.y = GROUND_Y;
      this.p1.facing = 1;
      this.p2.facing = -1;
      this.focusX = WORLD_WIDTH / 2 + Math.sin(this.worldTime * 0.45) * 40;
      return;
    }

    this.updateParticles(dt * (this.hitstopTimer > 0 ? 0.25 : 1));
    this.updateFloatingNumbers(dt);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    this.updateRivalAI(dt);
    this.updateFighter(this.p1, this.p2, this.p1Input, this.p1Pressed, dt);
    this.updateFighter(this.p2, this.p1, this.p2Input, this.p2Pressed, dt);

    this.p1Pressed = {};
    this.p2Pressed = {};

    this.resolvePushboxes();
    this.checkMeleeHit(this.p1, this.p2);
    this.checkMeleeHit(this.p2, this.p1);

    // Training mode auto-regeneration
    if (this.p2.timeSinceDamaged > 2.6 && this.p2.hp < this.p2.maxHp && this.p2.action !== 'hitstun') {
      this.p2.hp = Math.min(this.p2.maxHp, this.p2.hp + this.p2.maxHp * 0.65 * dt);
    }
    if (this.p1.timeSinceDamaged > 3.2 && this.p1.hp < this.p1.maxHp && this.p1.action !== 'hitstun') {
      this.p1.hp = Math.min(this.p1.maxHp, this.p1.hp + this.p1.maxHp * 0.55 * dt);
    }

    for (const f of [this.p1, this.p2]) {
      if (f.displayHp > f.hp) {
        f.displayHp = Math.max(f.hp, f.displayHp - 360 * dt);
      } else {
        f.displayHp = f.hp;
      }
    }

    const targetFocus = (this.p1.x + this.p2.x) / 2;
    this.focusX += (targetFocus - this.focusX) * Math.min(1, dt * 6);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.032) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private updateRivalAI(dt: number): void {
    this.p2Input = createEmptyInput();
    this.p2Pressed = {};

    const dist = this.p1.x - this.p2.x;
    const absDist = Math.abs(dist);
    const backKey: keyof InputState = this.p2.facing === 1 ? 'left' : 'right';
    const fwdKey: keyof InputState = this.p2.facing === 1 ? 'right' : 'left';

    if (this.rivalMode === 'quieto') {
      return;
    }

    if (this.rivalMode === 'guardia') {
      this.p2Input[backKey] = true;
      return;
    }

    // 'ia' sparring partner using only standalone A/B/C/D attacks
    this.p2.aiTimer -= dt;
    const threatIncoming = this.p1.attackKind !== null && absDist < 260;

    if (this.p2.aiTimer <= 0) {
      this.p2.aiTimer = 0.35 + Math.random() * 0.45;
      const roll = Math.random();
      if (threatIncoming && roll < 0.48) {
        this.p2.aiDecision = 'guard';
      } else if (absDist > 235) {
        this.p2.aiDecision = roll < 0.8 ? 'approach' : 'idle';
      } else if (absDist < 125) {
        this.p2.aiDecision = roll < 0.45 ? 'retreat' : 'guard';
      } else {
        this.p2.aiDecision = roll < 0.45 ? 'approach' : roll < 0.72 ? 'retreat' : 'idle';
      }

      if (this.p2.action === 'idle' || this.p2.action === 'walk') {
        if (absDist < 210 && roll < 0.56) {
          const atkRoll = Math.random();
          if (atkRoll < 0.28) this.p2Pressed.a = true;
          else if (atkRoll < 0.54) this.p2Pressed.c = true;
          else if (atkRoll < 0.78) this.p2Pressed.b = true;
          else this.p2Pressed.d = true;
        }
      }
    }

    if (this.p2.aiDecision === 'approach') this.p2Input[fwdKey] = true;
    else if (this.p2.aiDecision === 'retreat') this.p2Input[backKey] = true;
    else if (this.p2.aiDecision === 'guard') this.p2Input[backKey] = true;
  }

  private updateFighter(
    f: FighterState,
    opponent: FighterState,
    input: InputState,
    pressed: Partial<Record<keyof InputState, boolean>>,
    dt: number
  ): void {
    const profile = FIGHTER_PROFILES[f.id];
    f.animTime += dt;
    f.timeSinceDamaged += dt;
    f.actionTime += dt;
    f.hitFlash = Math.max(0, f.hitFlash - dt);
    f.guardFlash = Math.max(0, f.guardFlash - dt);
    f.landingSquash = Math.max(0, f.landingSquash - dt * 5.2);
    f.transformCalloutTimer = Math.max(0, f.transformCalloutTimer - dt);

    if (f.transformed) {
      f.transformAuraTime += dt;
      f.energy = Math.max(0, f.energy - 6.8 * dt);
      if (Math.random() < 0.45) {
        this.spawnAuraParticle(f);
      }
      if (f.energy <= 0) {
        f.transformed = false;
        const fadeColor = f.id === 'nightfall' ? '#dc2626' : f.id === 'scarlet' ? '#f97316' : '#fde047';
        this.spawnBurst(f.x, f.y - 110, fadeColor, 12, 'shard');
      }
    }

    for (let i = f.afterimages.length - 1; i >= 0; i--) {
      f.afterimages[i].alpha -= dt * 3.8;
      if (f.afterimages[i].alpha <= 0) {
        f.afterimages.splice(i, 1);
      }
    }

    f.afterimageCooldown -= dt;
    const shouldGhost =
      f.action === 'dash' ||
      (f.transformed && (Math.abs(f.vx) > 220 || f.attackKind === 'b' || f.attackKind === 'd'));
    if (shouldGhost && f.afterimageCooldown <= 0) {
      f.afterimageCooldown = f.action === 'dash' ? 0.032 : 0.048;
      f.afterimages.push({
        x: f.x,
        y: f.y,
        facing: f.facing,
        action: f.action,
        actionTime: f.actionTime,
        attackKind: f.attackKind,
        transformed: f.transformed,
        alpha: f.id === 'nightfall' ? 0.34 : 0.26,
        color: profile.primaryColor,
      });
    }

    if (f.grounded && !f.attackKind && f.action !== 'hitstun' && f.action !== 'blockstun' && f.action !== 'dash' && f.action !== 'transform') {
      if (opponent.x > f.x + 8) f.facing = 1;
      else if (opponent.x < f.x - 8) f.facing = -1;
    }

    if (f.action === 'hitstun' || f.action === 'blockstun') {
      f.stunTimer -= dt;
      f.vx *= Math.pow(0.06, dt);
      if (f.stunTimer <= 0 && f.grounded) {
        f.action = 'idle';
        f.actionTime = 0;
        f.blocking = false;
      }
    } else if (f.action === 'transform') {
      f.vx = 0;
      if (f.actionTime >= 0.38) {
        f.action = 'idle';
        f.actionTime = 0;
      }
    } else if (f.action === 'dash') {
      f.dashTimer -= dt;
      if (f.dashTimer <= 0) {
        f.action = 'idle';
        f.actionTime = 0;
        f.vx *= 0.45;
      }
    } else if (f.attackKind) {
      // Single standalone attack — NO cancels or combos! Must finish full animation.
      const spec = ATTACK_DATA[f.id][f.attackKind];
      const total = spec.startup + spec.active + spec.recovery * (f.transformed && f.id === 'nightfall' ? 0.85 : 1);
      f.vx *= Math.pow(0.025, dt);
      if (f.actionTime >= total) {
        f.attackKind = null;
        f.action = f.grounded ? (input.down ? 'crouch' : 'idle') : 'jump';
        f.actionTime = 0;
      }
    } else {
      const speedMult =
        f.transformed && f.id === 'nightfall'
          ? 1.28
          : f.transformed && f.id === 'scarlet'
          ? 1.22
          : f.transformed
          ? 1.08
          : 1.0;
      const moveX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      const holdingBack = (f.facing === 1 && input.left) || (f.facing === -1 && input.right);

      f.crouching = f.grounded && input.down;
      f.blocking = f.grounded && holdingBack && this.isThreatActiveFor(f, opponent);

      if (pressed.transform && !f.transformed && f.energy >= TRANSFORM_THRESHOLD) {
        this.triggerTransform(f);
      } else if (pressed.a) {
        this.startAttack(f, 'a');
      } else if (pressed.b) {
        this.startAttack(f, 'b');
      } else if (pressed.c) {
        this.startAttack(f, 'c');
      } else if (pressed.d) {
        this.startAttack(f, 'd');
      } else if (f.grounded && input.up) {
        f.vy = -profile.jumpForce;
        f.grounded = false;
        f.crouching = false;
        f.action = 'jump';
        f.actionTime = 0;
        f.vx = moveX * profile.moveSpeed * speedMult * 0.92;
        soundEngine.playJump();
        this.spawnDust(f.x, GROUND_Y, 5, 0);
      } else if (f.grounded) {
        if (f.crouching) {
          f.vx = 0;
          f.action = 'crouch';
        } else if (moveX !== 0) {
          f.vx = moveX * profile.moveSpeed * speedMult * (holdingBack ? 0.78 : 1.0);
          f.action = 'walk';
        } else {
          f.vx = 0;
          f.action = 'idle';
        }
      }
    }

    const prevY = f.y;
    f.x += f.vx * dt;
    f.swayVel += (f.vx - f.swayVel) * Math.min(1, dt * 8);

    if (!f.grounded || f.vy < 0) {
      f.vy += GRAVITY * dt;
      f.y += f.vy * dt;
    }

    if (f.y >= GROUND_Y) {
      if (prevY < GROUND_Y - 10) {
        f.landingSquash = 1;
        this.spawnDust(f.x, GROUND_Y, 7, 0);
        if (f.action === 'jump') {
          f.action = input.down ? 'crouch' : 'idle';
          f.actionTime = 0;
        }
      }
      f.y = GROUND_Y;
      f.vy = 0;
      f.grounded = true;
    }

    f.x = Math.max(STAGE_MIN_X, Math.min(STAGE_MAX_X, f.x));
  }

  private isThreatActiveFor(defender: FighterState, attacker: FighterState): boolean {
    if (this.rivalMode === 'guardia' && defender.side === 'p2') {
      return true;
    }
    const dist = Math.abs(defender.x - attacker.x);
    return attacker.attackKind !== null && dist < 290;
  }

  private startAttack(f: FighterState, kind: AttackKind): void {
    const spec = ATTACK_DATA[f.id][kind];
    f.action = kind === 'a' ? 'attack_a' : kind === 'b' ? 'attack_b' : kind === 'c' ? 'attack_c' : 'attack_d';
    f.attackKind = kind;
    f.actionTime = 0;
    f.attackHasHit = false;
    f.blocking = false;
    if (f.grounded) {
      f.vx = f.facing * spec.forwardStep * (f.transformed && f.id === 'nightfall' ? 1.2 : 1);
    }
    soundEngine.playSwing(kind === 'b' || kind === 'd', f.id === 'daybreak' && (kind === 'a' || kind === 'b'));
  }

  private triggerTransform(f: FighterState): void {
    f.transformed = true;
    f.transformAuraTime = 0;
    f.transformCalloutTimer = 1.1;
    f.action = 'transform';
    f.attackKind = null;
    f.actionTime = 0;
    f.vx = 0;
    f.blocking = false;

    this.hitstopTimer = 0.3;
    this.screenFlash = 0.92;
    this.screenFlashColor =
      f.id === 'nightfall' ? '#ff2e4c' : f.id === 'scarlet' ? '#fb923c' : '#fef08a';
    this.screenShake = 18;
    this.zoomPulse = 1;

    soundEngine.playTransform(f.id === 'daybreak');

    const title = FIGHTER_PROFILES[f.id].awakenedTitle;
    const bannerColor =
      f.id === 'nightfall' ? '#ff3b5c' : f.id === 'scarlet' ? '#fb923c' : '#fde047';
    this.showBanner('DESPERTAR', `${FIGHTER_PROFILES[f.id].name} · ${title}`, bannerColor, 1.45);

    this.particles.push({
      x: f.x,
      y: f.y - 115,
      vx: 0,
      vy: 0,
      size: 32,
      alpha: 0.95,
      life: 0,
      maxLife: 0.48,
      color: bannerColor,
      shape: 'ring',
      rotation: 0,
      vRot: 0,
      gravity: 0,
      strokeWidth: 9,
    });
    if (f.id === 'scarlet') {
      this.spawnBurst(f.x, f.y - 118, '#f97316', 24, 'spark');
      this.spawnBurst(f.x, f.y - 118, '#fbbf24', 18, 'shard');
      this.spawnBurst(f.x, f.y - 118, '#bae6fd', 12, 'spark');
    } else {
      this.spawnBurst(f.x, f.y - 118, f.id === 'nightfall' ? '#ff2e4c' : '#fde047', 26, f.id === 'daybreak' ? 'feather' : 'shard');
      this.spawnBurst(f.x, f.y - 118, f.id === 'nightfall' ? '#0b0408' : '#38bdf8', 18, 'spark');
    }
    this.emitHud();
  }

  private resolvePushboxes(): void {
    const minDist = 86;
    const dx = this.p2.x - this.p1.x;
    const absDx = Math.abs(dx);
    const dy = Math.abs(this.p2.y - this.p1.y);
    if (absDx < minDist && dy < 145) {
      const overlap = (minDist - absDx) / 2;
      const dir = dx >= 0 ? 1 : -1;
      this.p1.x = Math.max(STAGE_MIN_X, Math.min(STAGE_MAX_X, this.p1.x - dir * overlap));
      this.p2.x = Math.max(STAGE_MIN_X, Math.min(STAGE_MAX_X, this.p2.x + dir * overlap));
    }
  }

  private checkMeleeHit(attacker: FighterState, defender: FighterState): void {
    if (!attacker.attackKind || attacker.attackHasHit) return;
    const hitbox = getActiveHitbox(attacker);
    if (!hitbox) return;
    const hurtbox = getHurtbox(defender);
    if (!rectsOverlap(hitbox, hurtbox)) return;

    attacker.attackHasHit = true;
    const spec = ATTACK_DATA[attacker.id][attacker.attackKind];
    const mult = attacker.transformed
      ? attacker.id === 'daybreak' || attacker.id === 'scarlet'
        ? 1.3
        : 1.25
      : 1.0;
    const damage = Math.round(spec.damage * FIGHTER_PROFILES[attacker.id].damageScale * mult);

    const impactX = (Math.max(hitbox.x, hurtbox.x) + Math.min(hitbox.x + hitbox.w, hurtbox.x + hurtbox.w)) / 2;
    const impactY = (Math.max(hitbox.y, hurtbox.y) + Math.min(hitbox.y + hitbox.h, hurtbox.y + hurtbox.h)) / 2;

    const soundStrength = attacker.attackKind === 'a' ? 'light' : attacker.attackKind === 'c' ? 'kick' : 'heavy';
    this.applyHit(
      attacker,
      defender,
      damage,
      spec.chipDamage,
      spec.energyGain,
      spec.hitstun,
      spec.blockstun,
      spec.hitstop,
      spec.knockbackX,
      spec.knockbackY,
      impactX,
      impactY,
      soundStrength
    );
  }

  private applyHit(
    attacker: FighterState,
    defender: FighterState,
    damage: number,
    chipDamage: number,
    energyGain: number,
    hitstun: number,
    blockstun: number,
    hitstop: number,
    knockbackX: number,
    knockbackY: number,
    impactX: number,
    impactY: number,
    strength: 'light' | 'heavy' | 'kick'
  ): void {
    const canBlock =
      defender.grounded &&
      defender.action !== 'hitstun' &&
      !defender.attackKind &&
      defender.action !== 'transform' &&
      (defender.blocking || (defender.side === 'p2' && this.rivalMode === 'guardia'));

    const pushDir = attacker.x <= defender.x ? 1 : -1;

    if (canBlock) {
      defender.hp = Math.max(1, defender.hp - chipDamage);
      defender.action = 'blockstun';
      defender.actionTime = 0;
      defender.stunTimer = blockstun;
      defender.guardFlash = 0.22;
      defender.vx = pushDir * knockbackX * 0.65;
      defender.timeSinceDamaged = 0;
      attacker.energy = Math.min(attacker.maxEnergy, attacker.energy + energyGain * 0.45);
      defender.energy = Math.min(defender.maxEnergy, defender.energy + energyGain * 0.55);

      this.hitstopTimer = hitstop * 0.65;
      this.screenShake = strength === 'heavy' ? 7 : 4;
      soundEngine.playBlock();
      this.spawnBurst(impactX, impactY, '#38bdf8', 10, 'spark');
      this.floatingNumbers.push({
        x: impactX,
        y: impactY - 22,
        vy: -70,
        text: 'BLOQUEO',
        color: '#7dd3fc',
        scale: 0.86,
        life: 0,
        maxLife: 0.55,
      });
      return;
    }

    defender.hp = Math.max(1, defender.hp - damage);
    defender.action = 'hitstun';
    defender.attackKind = null;
    defender.actionTime = 0;
    defender.stunTimer = hitstun;
    defender.hitFlash = 0.14;
    defender.blocking = false;
    defender.vx = pushDir * knockbackX;
    defender.timeSinceDamaged = 0;

    if (knockbackY < 0 || !defender.grounded) {
      defender.vy = knockbackY < 0 ? knockbackY : -220;
      defender.grounded = false;
    }

    if (!attacker.transformed) {
      attacker.energy = Math.min(attacker.maxEnergy, attacker.energy + energyGain);
    }
    if (!defender.transformed) {
      defender.energy = Math.min(defender.maxEnergy, defender.energy + energyGain * 0.55);
    }

    this.hitstopTimer = hitstop;
    this.screenShake = strength === 'light' ? 5 : strength === 'kick' ? 8 : 16;
    soundEngine.playHit(strength, attacker.id === 'daybreak');

    const hitColor =
      attacker.id === 'nightfall' ? '#ff3b5c' : attacker.id === 'scarlet' ? '#fb923c' : '#fde047';
    const secondaryHit =
      attacker.id === 'nightfall' ? '#ffffff' : attacker.id === 'scarlet' ? '#fde047' : '#38bdf8';

    this.particles.push({
      x: impactX,
      y: impactY,
      vx: 0,
      vy: 0,
      size: strength === 'heavy' ? 24 : 13,
      alpha: 0.92,
      life: 0,
      maxLife: 0.25,
      color: hitColor,
      shape: 'ring',
      rotation: 0,
      vRot: 0,
      gravity: 0,
      strokeWidth: strength === 'heavy' ? 6 : 3,
    });
    this.spawnBurst(impactX, impactY, hitColor, strength === 'heavy' ? 18 : 9, 'spark');
    this.spawnBurst(
      impactX,
      impactY,
      secondaryHit,
      strength === 'heavy' ? 10 : 4,
      attacker.id === 'daybreak' ? 'feather' : attacker.id === 'scarlet' ? 'spark' : 'shard'
    );
    if (attacker.id === 'scarlet' && attacker.transformed) {
      this.spawnBurst(impactX, impactY, '#bae6fd', strength === 'heavy' ? 8 : 3, 'shard');
    }

    this.floatingNumbers.push({
      x: impactX + (Math.random() - 0.5) * 26,
      y: impactY - 26,
      vy: -95 - Math.random() * 24,
      text: `${damage}`,
      color: strength === 'heavy' ? hitColor : '#f8fafc',
      scale: strength === 'heavy' ? 1.35 : 0.96,
      life: 0,
      maxLife: 0.72,
    });
  }

  private spawnBurst(x: number, y: number, color: string, count: number, shape: Particle['shape']): void {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = 110 + Math.random() * 340;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: shape === 'feather' ? 6 + Math.random() * 5 : 3 + Math.random() * 5,
        alpha: 1,
        life: 0,
        maxLife: 0.28 + Math.random() * 0.28,
        color,
        shape,
        rotation: a,
        vRot: (Math.random() - 0.5) * 9,
        gravity: shape === 'feather' ? 120 : shape === 'shard' ? 480 : 220,
      });
    }
  }

  private spawnAuraParticle(f: FighterState): void {
    const isLight = f.id === 'daybreak';
    const isFire = f.id === 'scarlet';
    const color = isLight
      ? Math.random() < 0.5
        ? '#fef08a'
        : '#38bdf8'
      : isFire
      ? Math.random() < 0.5
        ? '#f97316'
        : Math.random() < 0.72
        ? '#fbbf24'
        : '#bae6fd'
      : Math.random() < 0.65
      ? '#ff2e4c'
      : '#18060c';
    this.particles.push({
      x: f.x + (Math.random() - 0.5) * 92,
      y: f.y - 14 - Math.random() * 126,
      vx: (Math.random() - 0.5) * 58,
      vy: -(95 + Math.random() * 150),
      size: isLight ? 4 + Math.random() * 4 : isFire ? 4.5 + Math.random() * 5 : 5 + Math.random() * 6,
      alpha: 0.88,
      life: 0,
      maxLife: 0.44 + Math.random() * 0.26,
      color,
      shape: isLight ? 'feather' : isFire ? 'spark' : 'smoke',
      rotation: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 5,
      gravity: -40,
    });
  }

  private spawnDust(x: number, y: number, count: number, biasDir: number): void {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 34,
        y: y - 4,
        vx: biasDir * 80 + (Math.random() - 0.5) * 140,
        vy: -(25 + Math.random() * 75),
        size: 6 + Math.random() * 8,
        alpha: 0.55,
        life: 0,
        maxLife: 0.32 + Math.random() * 0.16,
        color: '#d6d3d1',
        shape: 'smoke',
        rotation: 0,
        vRot: 0,
        gravity: 40,
      });
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      const ratio = p.life / p.maxLife;
      if (p.shape === 'ring') {
        p.size += dt * 440;
        p.alpha = 1 - ratio;
      } else {
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.25, dt);
        p.rotation += p.vRot * dt;
        p.alpha = 1 - ratio;
      }
    }
  }

  private updateFloatingNumbers(dt: number): void {
    for (let i = this.floatingNumbers.length - 1; i >= 0; i--) {
      const fn = this.floatingNumbers[i];
      fn.life += dt;
      if (fn.life >= fn.maxLife) {
        this.floatingNumbers.splice(i, 1);
        continue;
      }
      fn.y += fn.vy * dt;
      fn.vy *= Math.pow(0.22, dt);
    }
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    ctx.fillStyle = '#09090f';
    ctx.fillRect(0, 0, this.viewWidth, this.viewHeight);

    const scaleX = this.viewWidth / WORLD_WIDTH;
    const scaleY = this.viewHeight / WORLD_HEIGHT;
    const baseScale = Math.min(scaleX, scaleY);
    const zoom = 1 + this.zoomPulse * 0.045;
    const scale = baseScale * zoom;

    const offsetX = (this.viewWidth - WORLD_WIDTH * scale) / 2;
    const offsetY = (this.viewHeight - WORLD_HEIGHT * scale) / 2;

    const shakeX = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake * 2 : 0;
    const shakeY = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake * 1.4 : 0;

    ctx.translate(offsetX + shakeX, offsetY + shakeY);
    ctx.scale(scale, scale);

    ctx.beginPath();
    ctx.rect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    ctx.clip();

    const awakeningFighter = this.p1.transformed ? this.p1 : this.p2.transformed ? this.p2 : null;
    renderStage(ctx, this.worldTime, this.focusX, {
      active: awakeningFighter !== null,
      side: awakeningFighter?.id ?? null,
      strength: awakeningFighter ? 1 : 0,
    });

    const first = this.p1.attackKind ? this.p2 : this.p1;
    const second = first === this.p1 ? this.p2 : this.p1;
    renderFighter(ctx, first, GROUND_Y);
    renderFighter(ctx, second, GROUND_Y);

    this.renderParticles(ctx);
    this.renderFloatingNumbers(ctx);

    if (this.screenFlash > 0.01) {
      ctx.save();
      ctx.globalAlpha = this.screenFlash * 0.55;
      ctx.fillStyle = this.screenFlashColor;
      ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
      ctx.restore();
    }

    ctx.restore();
  }

  private renderParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);

      if (p.shape === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.strokeWidth ?? 4;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.shape === 'spark') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(p.size * 2.2, 0);
        ctx.lineTo(0, p.size * 0.45);
        ctx.lineTo(-p.size * 1.4, 0);
        ctx.lineTo(0, -p.size * 0.45);
        ctx.closePath();
        ctx.fill();
      } else if (p.shape === 'shard') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(0, -p.size * 1.4);
        ctx.lineTo(p.size * 0.65, 0);
        ctx.lineTo(0, p.size * 1.4);
        ctx.lineTo(-p.size * 0.65, 0);
        ctx.closePath();
        ctx.fill();
      } else if (p.shape === 'feather') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 1.6, p.size * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private renderFloatingNumbers(ctx: CanvasRenderingContext2D): void {
    for (const fn of this.floatingNumbers) {
      const ratio = fn.life / fn.maxLife;
      const alpha = ratio > 0.65 ? (1 - ratio) / 0.35 : 1;
      const pop = ratio < 0.14 ? 0.7 + (ratio / 0.14) * 0.45 : 1.0;

      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(fn.x, fn.y);
      ctx.scale(fn.scale * pop, fn.scale * pop);
      ctx.font = 'italic 800 34px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5.5;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.88)';
      ctx.strokeText(fn.text, 0, 0);
      ctx.fillStyle = fn.color;
      ctx.fillText(fn.text, 0, 0);
      ctx.restore();
    }
  }

  private emitHud(): void {
    const p1Prof = FIGHTER_PROFILES[this.p1.id];
    const p2Prof = FIGHTER_PROFILES[this.p2.id];

    this.onHudUpdate({
      p1: {
        id: this.p1.id,
        name: p1Prof.name,
        hp: Math.round(this.p1.hp),
        displayHp: Math.round(this.p1.displayHp),
        maxHp: this.p1.maxHp,
        energy: Math.round(this.p1.energy),
        maxEnergy: this.p1.maxEnergy,
        transformed: this.p1.transformed,
        awakenedTitle: p1Prof.awakenedTitle,
      },
      p2: {
        id: this.p2.id,
        name: p2Prof.name,
        hp: Math.round(this.p2.hp),
        displayHp: Math.round(this.p2.displayHp),
        maxHp: this.p2.maxHp,
        energy: Math.round(this.p2.energy),
        maxEnergy: this.p2.maxEnergy,
        transformed: this.p2.transformed,
        awakenedTitle: p2Prof.awakenedTitle,
        blocking: this.p2.blocking || this.rivalMode === 'guardia',
      },
      rivalMode: this.rivalMode,
      muted: soundEngine.muted,
      banner: this.bannerState,
    });
  }
}
