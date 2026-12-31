import { spriteLoader, SpriteAction, LoadedSprite } from './spriteLoader';
import { ATTACK_DATA, FIGHTER_PROFILES, FighterAction, FighterId, FighterState } from './types';

// Reusable offscreen scratch canvas for crisp solid-silhouette hit flashes & tinted afterimages
let scratchCanvas: HTMLCanvasElement | null = null;
let scratchCtx: CanvasRenderingContext2D | null = null;

function ensureScratchCanvas(w: number, h: number): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  const cw = Math.max(64, Math.ceil(w));
  const ch = Math.max(64, Math.ceil(h));
  if (!scratchCanvas) {
    scratchCanvas = document.createElement('canvas');
    scratchCtx = scratchCanvas.getContext('2d');
  }
  if (!scratchCtx) return null;
  if (scratchCanvas.width < cw) scratchCanvas.width = cw;
  if (scratchCanvas.height < ch) scratchCanvas.height = ch;
  scratchCtx.setTransform(1, 0, 0, 1, 0, 0);
  scratchCtx.clearRect(0, 0, scratchCanvas.width, scratchCanvas.height);
  return scratchCtx;
}

function mapActionToSprite(action: FighterAction, blocking: boolean): SpriteAction {
  if (blocking || action === 'blockstun') return 'block';
  switch (action) {
    case 'walk':
      return 'walk';
    case 'jump':
      return 'jump';
    case 'crouch':
      return 'crouch';
    case 'hitstun':
      return 'hit';
    case 'attack_a':
      return 'attack_a';
    case 'attack_b':
      return 'attack_b';
    case 'attack_c':
      return 'attack_c';
    case 'attack_d':
      return 'attack_d';
    case 'attack_sp':
      return 'sp';
    case 'attack_ult':
      return 'ult';
    case 'transform':
      return 'transform';
    case 'dash':
      return 'walk';
    default:
      return 'idle';
  }
}

function drawGroundShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  y: number,
  wide: boolean,
  scaleFactor: number
): void {
  const heightAbove = Math.max(0, groundY - y);
  const airScale = Math.max(0.32, 1 - heightAbove / 460);
  const rx = (wide ? 118 : 92) * airScale * scaleFactor;
  const ry = 20 * airScale * scaleFactor;
  ctx.save();
  const grad = ctx.createRadialGradient(x, groundY + 6, 8, x, groundY + 6, rx);
  grad.addColorStop(0, `rgba(0, 0, 0, ${0.68 * airScale})`);
  grad.addColorStop(0.55, `rgba(0, 0, 0, ${0.34 * airScale})`);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(x, groundY + 6, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ============================================================================
// ADDITIVE ANIME SLASH / IMPACT SMEAR FX (globalCompositeOperation = 'lighter')
// ============================================================================

function drawAdditiveSmearArc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  startA: number,
  endA: number,
  maxWidth: number,
  outerColor: string,
  midColor: string,
  coreColor: string,
  alpha: number
): void {
  const steps = 18;
  const outerPts: Array<[number, number]> = [];
  const innerPts: Array<[number, number]> = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = startA + (endA - startA) * t;
    const profile = Math.sin(t * Math.PI);
    const w = maxWidth * Math.pow(profile, 0.72);
    const ro = radius + w * 0.56;
    const ri = radius - w * 0.44;
    outerPts.push([cx + Math.cos(a) * ro, cy + Math.sin(a) * ro]);
    innerPts.push([cx + Math.cos(a) * ri, cy + Math.sin(a) * ri]);
  }

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.globalCompositeOperation = 'lighter';

  const grad = ctx.createLinearGradient(
    cx + Math.cos(startA) * radius,
    cy + Math.sin(startA) * radius,
    cx + Math.cos(endA) * radius,
    cy + Math.sin(endA) * radius
  );
  grad.addColorStop(0, outerColor);
  grad.addColorStop(0.52, midColor);
  grad.addColorStop(1, outerColor);

  ctx.fillStyle = grad;
  ctx.beginPath();
  outerPts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  for (let i = innerPts.length - 1; i >= 0; i--) {
    ctx.lineTo(innerPts[i][0], innerPts[i][1]);
  }
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = coreColor;
  ctx.lineWidth = Math.max(2.5, maxWidth * 0.22);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 2; i <= steps - 2; i++) {
    const t = i / steps;
    const a = startA + (endA - startA) * t;
    const rx = cx + Math.cos(a) * (radius + maxWidth * 0.14);
    const ry = cy + Math.sin(a) * (radius + maxWidth * 0.14);
    if (i === 2) ctx.moveTo(rx, ry);
    else ctx.lineTo(rx, ry);
  }
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.68)';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.arc(cx, cy, radius + maxWidth * 0.74, startA + 0.16, endA - 0.1);
  ctx.stroke();

  ctx.restore();
}

function drawStarBurst(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  alpha: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.globalCompositeOperation = 'lighter';

  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, radius);
  glow.addColorStop(0, '#ffffff');
  glow.addColorStop(0.32, color);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  for (const ang of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
    ctx.save();
    ctx.rotate(ang);
    const len = ang % (Math.PI / 2) === 0 ? radius * 1.15 : radius * 0.62;
    const w = ang % (Math.PI / 2) === 0 ? radius * 0.11 : radius * 0.06;
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.lineTo(0, -w);
    ctx.lineTo(len, 0);
    ctx.lineTo(0, w);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function getFighterPalette(id: FighterId): { outer: string; mid: string; core: string; aura: string; shield: string } {
  if (id === 'nightfall') {
    return {
      outer: 'rgba(127, 29, 29, 0.25)',
      mid: '#ff1e42',
      core: '#fff1f2',
      aura: '#ff2e4c',
      shield: '#ff4d6d',
    };
  }
  if (id === 'scarlet') {
    return {
      outer: 'rgba(194, 65, 12, 0.24)',
      mid: '#f97316',
      core: '#fef9c3',
      aura: '#fb923c',
      shield: '#fbbf24',
    };
  }
  return {
    outer: 'rgba(56, 189, 248, 0.22)',
    mid: '#fde047',
    core: '#ffffff',
    aura: '#facc15',
    shield: '#7dd3fc',
  };
}

function drawAwakenedAuraBehind(
  ctx: CanvasRenderingContext2D,
  f: FighterState,
  height: number
): void {
  const pal = getFighterPalette(f.id);
  const pulse = 1 + Math.sin(f.animTime * 11) * 0.07;
  const cy = -height * 0.48;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const grad = ctx.createRadialGradient(0, cy, height * 0.08, 0, cy, height * 0.56 * pulse);
  if (f.id === 'nightfall') {
    grad.addColorStop(0, 'rgba(255, 30, 66, 0.46)');
    grad.addColorStop(0.45, 'rgba(127, 29, 29, 0.24)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  } else if (f.id === 'scarlet') {
    grad.addColorStop(0, 'rgba(251, 191, 36, 0.42)');
    grad.addColorStop(0.42, 'rgba(249, 115, 22, 0.26)');
    grad.addColorStop(0.75, 'rgba(186, 230, 253, 0.14)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  } else {
    grad.addColorStop(0, 'rgba(254, 249, 195, 0.48)');
    grad.addColorStop(0.45, 'rgba(250, 204, 21, 0.22)');
    grad.addColorStop(0.78, 'rgba(56, 189, 248, 0.14)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, cy, height * 0.44 * pulse, height * 0.56 * pulse, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rising soft energy flame wisps
  for (let i = 0; i < 4; i++) {
    const phase = (f.animTime * 2.2 + i * 0.25) % 1;
    const rx = (i % 2 === 0 ? -1 : 1) * (28 + Math.sin(f.animTime * 5 + i * 2) * 32);
    const ry = -phase * height * 0.92;
    ctx.globalAlpha = (1 - phase) * 0.34;
    ctx.fillStyle = pal.aura;
    ctx.beginPath();
    ctx.ellipse(rx, ry - 20, 18 + (1 - phase) * 14, 52 + (1 - phase) * 36, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawGroundEnergyRing(
  ctx: CanvasRenderingContext2D,
  color: string,
  radius: number,
  alpha: number,
  lineWidth = 5
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.ellipse(0, 0, radius, radius * 0.2, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawGuardBarrier(ctx: CanvasRenderingContext2D, f: FighterState, drawH: number): void {
  const pal = getFighterPalette(f.id);
  const pulse = 1 + Math.sin(f.animTime * 26) * 0.05;
  const gx = 74;
  const gy = f.crouching ? -drawH * 0.36 : -drawH * 0.52;
  const r = (f.guardFlash > 0 ? 78 : 60) * pulse;

  ctx.save();
  ctx.translate(gx, gy);
  ctx.globalCompositeOperation = 'lighter';

  const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, r);
  grad.addColorStop(0, f.guardFlash > 0 ? 'rgba(255,255,255,0.9)' : 'rgba(186,230,253,0.52)');
  grad.addColorStop(0.55, pal.shield);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.42, r * 1.15, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = f.guardFlash > 0 ? 4.5 : 2.8;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.36, r * 1.02, 0, -Math.PI * 0.46, Math.PI * 0.46);
  ctx.stroke();

  ctx.restore();
}

// ============================================================================
// DYNAMIC KOF POSE KINEMATICS (makes single-image sprites feel alive!)
// ============================================================================

interface DynamicTransform {
  offsetX: number;
  offsetY: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
}

function computeDynamicTransform(
  f: FighterState,
  action: FighterAction,
  actionTime: number,
  isExact: boolean
): DynamicTransform {
  const tf: DynamicTransform = { offsetX: 0, offsetY: 0, scaleX: 1, scaleY: 1, rotation: 0 };
  const t = f.animTime;

  // Landing squash
  if (f.landingSquash > 0.01) {
    tf.scaleX *= 1 + f.landingSquash * 0.14;
    tf.scaleY *= 1 - f.landingSquash * 0.15;
  }

  // Always add subtle breathing life on idle/transform
  if (action === 'idle') {
    const breath = Math.sin(t * 4.2);
    tf.scaleY *= 1 + breath * 0.018;
    tf.scaleX *= 1 - breath * 0.012;
    tf.rotation += Math.sin(t * 2.1) * 0.012;
    return tf;
  }

  // If a dedicated animated sprite sheet exists for this action, keep kinematics minimal
  if (isExact) {
    if (action === 'hitstun') {
      tf.offsetX += Math.sin(t * 60) * 5;
      tf.rotation -= 0.06;
    }
    return tf;
  }

  if (action === 'walk') {
    const bob = Math.abs(Math.sin(t * 11));
    const moveDir = f.vx * f.facing >= 0 ? 1 : -1;
    tf.offsetY -= bob * 14;
    tf.rotation += moveDir * 0.075 + Math.sin(t * 11) * 0.025;
    tf.scaleY *= 1 + bob * 0.025;
  } else if (action === 'dash') {
    const fwd = f.dashDir * f.facing > 0;
    tf.rotation += fwd ? 0.2 : -0.15;
    tf.scaleX *= 1.07;
    tf.scaleY *= 0.94;
    tf.offsetX += fwd ? 18 : -16;
  } else if (action === 'crouch') {
    tf.scaleY *= 0.72;
    tf.scaleX *= 1.13;
    tf.rotation += 0.05;
  } else if (action === 'jump') {
    const rising = f.vy < 0;
    tf.scaleY *= rising ? 1.08 : 0.96;
    tf.scaleX *= rising ? 0.94 : 1.04;
    tf.rotation += rising ? 0.08 : -0.04;
  } else if (action === 'blockstun' || f.blocking) {
    tf.rotation -= 0.1;
    tf.offsetX -= 12;
    tf.scaleY *= f.crouching ? 0.72 : 0.95;
    tf.scaleX *= f.crouching ? 1.12 : 1.04;
  } else if (action === 'hitstun') {
    tf.rotation -= 0.19;
    tf.offsetX -= 20 + Math.sin(t * 62) * 5;
    tf.scaleX *= 0.94;
    tf.scaleY *= 1.04;
  } else if (action === 'transform') {
    const pulse = Math.sin(actionTime * 32) * 0.045;
    tf.scaleX *= 1.06 + pulse;
    tf.scaleY *= 1.08 + pulse;
    tf.rotation -= 0.06;
  } else if (action === 'attack_sp') {
    const cast = actionTime >= 0.12;
    tf.rotation += cast ? 0.16 : -0.1;
    tf.offsetX += cast ? 28 : -16;
    tf.scaleX *= cast ? 1.08 : 0.96;
    tf.scaleY *= cast ? 0.96 : 1.03;
  } else if (action === 'attack_ult') {
    const pulse = Math.sin(actionTime * 34) * 0.04;
    tf.rotation += 0.14;
    tf.offsetX += 24;
    tf.scaleX *= 1.1 + pulse;
    tf.scaleY *= 1.08 + pulse;
  } else if (f.attackKind) {
    const spec = ATTACK_DATA[f.id][f.attackKind];
    const inStartup = actionTime < spec.startup;
    const inActive = actionTime >= spec.startup && actionTime <= spec.startup + spec.active;
    const baseCrouch = f.crouching ? 0.74 : 1.0;

    if (f.attackKind === 'a') {
      tf.scaleY *= baseCrouch;
      if (inStartup) {
        tf.offsetX -= 10;
        tf.rotation -= 0.04;
      } else if (inActive) {
        tf.offsetX += 30;
        tf.rotation += 0.13;
        tf.scaleX *= 1.09;
      } else {
        tf.offsetX += 12;
        tf.rotation += 0.05;
      }
    } else if (f.attackKind === 'b') {
      tf.scaleY *= baseCrouch;
      if (inStartup) {
        tf.offsetX -= 28;
        tf.rotation -= 0.16;
        tf.scaleY *= 0.95;
      } else if (inActive) {
        tf.offsetX += 56;
        tf.rotation += 0.24;
        tf.scaleX *= 1.15;
        tf.scaleY *= 0.93;
      } else {
        tf.offsetX += 24;
        tf.rotation += 0.1;
      }
    } else if (f.attackKind === 'c') {
      tf.scaleY *= baseCrouch;
      if (inStartup) {
        tf.offsetX -= 12;
        tf.rotation += 0.03;
      } else if (inActive) {
        tf.offsetX += 34;
        tf.offsetY -= 16;
        tf.rotation -= 0.1;
        tf.scaleX *= 1.08;
      } else {
        tf.offsetX += 14;
        tf.rotation -= 0.04;
      }
    } else if (f.attackKind === 'd') {
      if (inStartup) {
        tf.offsetX -= 22;
        tf.rotation += 0.1;
        tf.scaleY *= 0.92;
      } else if (inActive) {
        tf.offsetX += 48;
        tf.offsetY -= 42;
        tf.rotation -= 0.22;
        tf.scaleX *= 1.13;
        tf.scaleY *= 0.96;
      } else {
        tf.offsetX += 20;
        tf.offsetY -= 14;
        tf.rotation -= 0.09;
      }
    }
  }

  return tf;
}

// ============================================================================
// ATTACK ADDITIVE ENERGY ARCS (scaled to 55%-65% anime fighter size!)
// ============================================================================

function drawAttackEffects(ctx: CanvasRenderingContext2D, f: FighterState, drawH: number): void {
  const pal = getFighterPalette(f.id);
  const at = f.actionTime;

  if (f.attackKind) {
    const spec = ATTACK_DATA[f.id][f.attackKind];
    if (at < spec.startup * 0.72 || at > spec.startup + spec.active + 0.08) return;
    const progress = Math.max(0, Math.min(1, (at - spec.startup) / Math.max(0.04, spec.active + 0.06)));
    const fade = 1 - progress * 0.72;
    const isTf = f.transformed;
    const crouchY = f.crouching ? drawH * 0.2 : 0;

    if (f.attackKind === 'a') {
      drawAdditiveSmearArc(
        ctx,
        118,
        -drawH * 0.62 + crouchY,
        isTf ? 96 : 82,
        -0.68,
        0.62,
        isTf ? 34 : 26,
        pal.outer,
        pal.mid,
        pal.core,
        0.9 * fade
      );
      drawStarBurst(ctx, 188, -drawH * 0.62 + crouchY, isTf ? 56 : 42, pal.mid, 0.85 * fade);
    } else if (f.attackKind === 'b') {
      drawAdditiveSmearArc(
        ctx,
        104,
        -drawH * 0.56 + crouchY,
        isTf ? 210 : 182,
        -1.35,
        0.78,
        isTf ? 86 : 68,
        pal.outer,
        pal.mid,
        pal.core,
        0.98 * fade
      );
      drawAdditiveSmearArc(
        ctx,
        82,
        -drawH * 0.58 + crouchY,
        isTf ? 162 : 138,
        -1.15,
        0.58,
        34,
        pal.outer,
        pal.core,
        '#ffffff',
        0.82 * fade
      );
      if (f.id === 'scarlet') {
        drawStarBurst(ctx, 240, -drawH * 0.55 + crouchY, isTf ? 96 : 74, '#bae6fd', 0.9 * fade);
      } else {
        drawStarBurst(ctx, 244, -drawH * 0.55 + crouchY, isTf ? 94 : 74, pal.mid, 0.9 * fade);
      }
    } else if (f.attackKind === 'c') {
      const kickY = f.id === 'scarlet' ? -drawH * 0.24 : -drawH * 0.44;
      drawAdditiveSmearArc(
        ctx,
        110,
        kickY + crouchY * 0.5,
        isTf ? 130 : 112,
        -0.55,
        0.65,
        isTf ? 38 : 30,
        pal.outer,
        pal.mid,
        pal.core,
        0.88 * fade
      );
      drawStarBurst(ctx, 206, kickY + crouchY * 0.5, isTf ? 58 : 44, pal.mid, 0.78 * fade);
    } else if (f.attackKind === 'd') {
      drawAdditiveSmearArc(
        ctx,
        88,
        -drawH * 0.5,
        isTf ? 220 : 190,
        -1.25,
        0.66,
        isTf ? 82 : 64,
        pal.outer,
        pal.mid,
        pal.core,
        0.96 * fade
      );
      drawStarBurst(ctx, 252, -drawH * 0.56, isTf ? 100 : 78, pal.mid, 0.9 * fade);
    }
  } else if (f.action === 'attack_sp') {
    const fade = Math.max(0, 1 - at / 0.44);
    drawStarBurst(ctx, 136, -drawH * 0.56, 72 + Math.sin(at * 32) * 18, pal.mid, 0.95 * fade);
    drawAdditiveSmearArc(ctx, 90, -drawH * 0.56, 135, -1.0, 1.0, 42, pal.outer, pal.mid, pal.core, 0.85 * fade);
  } else if (f.action === 'transform') {
    const r = 110 + at * 340;
    const fade = Math.max(0, 1 - at / 0.4);
    drawGroundEnergyRing(ctx, pal.mid, r, fade * 0.9, 8);
    drawStarBurst(ctx, 0, -drawH * 0.5, 130 * fade + 36, pal.mid, fade * 0.9);
  } else if (f.action === 'attack_ult') {
    drawGroundEnergyRing(ctx, pal.mid, 145 + Math.sin(at * 26) * 20, 0.72, 6);
    drawAdditiveSmearArc(ctx, 84, -drawH * 0.52, 185, -1.4, 1.0, 56, pal.outer, pal.mid, '#ffffff', 0.65);
  }
}

// ============================================================================
// SPRITE SHEET DRAW HELPER (supports single images & horizontal strips!)
// ============================================================================

function drawLoadedSprite(
  ctx: CanvasRenderingContext2D,
  loaded: LoadedSprite,
  animTime: number,
  actionTime: number,
  targetHeight: number,
  tintColor?: string,
  tintAlpha = 0
): { drawW: number; drawH: number } {
  const img = loaded.image;
  if (!img || loaded.frameWidth <= 0 || loaded.frameHeight <= 0) {
    return { drawW: 0, drawH: 0 };
  }

  const cfg = loaded.config;
  let frameIndex = 0;
  if (cfg.frames > 1) {
    const clock = cfg.loop ? animTime : actionTime;
    const raw = Math.floor(clock * cfg.fps);
    frameIndex = cfg.loop ? raw % cfg.frames : Math.min(cfg.frames - 1, Math.max(0, raw));
  }

  const sx = frameIndex * loaded.frameWidth;
  const sy = 0;
  const sw = loaded.frameWidth;
  const sh = loaded.frameHeight;

  const drawH = targetHeight * cfg.scale;
  const aspect = sw / sh;
  const drawW = drawH * aspect;

  const dx = -drawW * cfg.anchorX + cfg.offsetX;
  const dy = -drawH + cfg.offsetY;

  if (tintColor && tintAlpha > 0.01) {
    const sc = ensureScratchCanvas(drawW + 8, drawH + 8);
    if (sc && scratchCanvas) {
      sc.globalCompositeOperation = 'source-over';
      sc.drawImage(img, sx, sy, sw, sh, 4, 4, drawW, drawH);
      sc.globalCompositeOperation = 'source-in';
      sc.fillStyle = tintColor;
      sc.fillRect(0, 0, drawW + 8, drawH + 8);
      sc.globalCompositeOperation = 'source-over';

      if (tintAlpha < 0.99) {
        // Draw original image, then blend silhouette flash over it
        ctx.drawImage(img, sx, sy, sw, sh, dx, dy, drawW, drawH);
        ctx.save();
        ctx.globalAlpha *= tintAlpha;
        ctx.drawImage(scratchCanvas, 0, 0, drawW + 8, drawH + 8, dx - 4, dy - 4, drawW + 8, drawH + 8);
        ctx.restore();
      } else {
        // Pure tinted silhouette (used for crisp afterimages)
        ctx.drawImage(scratchCanvas, 0, 0, drawW + 8, drawH + 8, dx - 4, dy - 4, drawW + 8, drawH + 8);
      }
      return { drawW, drawH };
    }
  }

  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, drawW, drawH);
  return { drawW, drawH };
}

// ============================================================================
// STYLIZED PORTRAIT FALLBACK (never rigid Minecraft boxes!)
// ============================================================================

function drawStylizedPortraitFallback(
  ctx: CanvasRenderingContext2D,
  fighterId: FighterId,
  targetHeight: number,
  transformed: boolean
): void {
  const profile = FIGHTER_PROFILES[fighterId];
  const portrait = spriteLoader.getFallbackPortrait(fighterId);
  const w = targetHeight * 0.56;
  const h = targetHeight * 0.88;
  const cx = 0;
  const cy = -h * 0.52;

  ctx.save();
  // Glowing diamond energy crest frame
  const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, h * 0.65);
  grad.addColorStop(0, profile.primaryColor);
  grad.addColorStop(0.65, profile.glowColor);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(cx, cy, w * 0.78, h * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();

  const buildCrest = () => {
    ctx.beginPath();
    ctx.moveTo(cx, -h);
    ctx.quadraticCurveTo(w * 0.56, cy - h * 0.16, w * 0.42, cy + h * 0.24);
    ctx.lineTo(cx, -6);
    ctx.lineTo(-w * 0.42, cy + h * 0.24);
    ctx.quadraticCurveTo(-w * 0.56, cy - h * 0.16, cx, -h);
    ctx.closePath();
  };

  ctx.save();
  buildCrest();
  ctx.clip();
  ctx.fillStyle = '#0d0914';
  ctx.fillRect(-w, -h, w * 2, h);
  if (portrait) {
    const pAspect = portrait.naturalWidth / Math.max(1, portrait.naturalHeight);
    const drawH = h;
    const drawW = Math.max(w, drawH * pAspect);
    ctx.drawImage(portrait, -drawW / 2, -h, drawW, drawH);
  }
  ctx.restore();

  buildCrest();
  ctx.strokeStyle = transformed ? '#ffffff' : profile.accentColor;
  ctx.lineWidth = transformed ? 5 : 3;
  ctx.stroke();
  ctx.restore();
}

// ============================================================================
// MAIN RENDERER ENTRY
// ============================================================================

export function renderFighter(ctx: CanvasRenderingContext2D, f: FighterState, groundY: number): void {
  const cal = spriteLoader.getCalibration(f.id);
  const targetHeight = cal.baseHeight * cal.scale;
  const spriteAction = mapActionToSprite(f.action, f.blocking);

  // Soft elliptical shadow grounded at the fighter's exact stage coordinate
  drawGroundShadow(ctx, f.x, groundY, f.y, f.transformed, cal.scale);

  // Render tinted sprite afterimages on dashes, heavy awakened swings & Ultimates
  for (const ghost of f.afterimages) {
    const ghostAction = mapActionToSprite(ghost.action, false);
    const resolved = spriteLoader.getBestAvailableSprite(f.id, ghostAction, ghost.transformed);
    ctx.save();
    ctx.globalAlpha = Math.max(0, ghost.alpha);
    ctx.translate(ghost.x, ghost.y + cal.offsetY);
    ctx.scale(ghost.facing, 1);

    const gtf = computeDynamicTransform(f, ghost.action, ghost.actionTime, resolved?.isExact ?? false);
    ctx.translate(gtf.offsetX, gtf.offsetY);
    ctx.rotate(gtf.rotation);
    ctx.scale(gtf.scaleX, gtf.scaleY);

    if (resolved) {
      drawLoadedSprite(ctx, resolved.sprite, f.animTime, ghost.actionTime, targetHeight, ghost.color, 1);
    } else {
      drawStylizedPortraitFallback(ctx, f.id, targetHeight, ghost.transformed);
    }
    ctx.restore();
  }

  // Main fighter transform anchored at feet (f.x, f.y + cal.offsetY)
  const resolved = spriteLoader.getBestAvailableSprite(f.id, spriteAction, f.transformed);
  const dyn = computeDynamicTransform(f, f.action, f.actionTime, resolved?.isExact ?? false);

  ctx.save();
  ctx.translate(f.x, f.y + cal.offsetY);
  ctx.scale(f.facing, 1);

  if (f.transformed) {
    drawAwakenedAuraBehind(ctx, f, targetHeight);
  }

  ctx.save();
  ctx.translate(dyn.offsetX, dyn.offsetY);
  ctx.rotate(dyn.rotation);
  ctx.scale(dyn.scaleX, dyn.scaleY);

  let renderedHeight = targetHeight;
  if (resolved) {
    const flashAlpha = f.hitFlash > 0 ? Math.min(0.88, f.hitFlash * 7.2) : 0;
    const flashColor = f.id === 'nightfall' ? '#fecdd3' : '#ffffff';
    const drawn = drawLoadedSprite(
      ctx,
      resolved.sprite,
      f.animTime,
      f.actionTime,
      targetHeight,
      flashAlpha > 0.01 ? flashColor : undefined,
      flashAlpha
    );
    renderedHeight = drawn.drawH || targetHeight;
  } else {
    drawStylizedPortraitFallback(ctx, f.id, targetHeight, f.transformed);
  }

  ctx.restore();

  // Energy guard shield overlay when blocking
  if (f.blocking || f.action === 'blockstun') {
    drawGuardBarrier(ctx, f, renderedHeight);
  }

  // Additive slash / impact / transform FX on top of the sprite
  drawAttackEffects(ctx, f, renderedHeight);

  ctx.restore();
}
