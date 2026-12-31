import { ATTACK_DATA, FIGHTER_SCALE, FighterState } from './types';

function drawCelLimb(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width: number,
  baseFill: string,
  highlightFill: string,
  outline = '#09090d',
  outlineWidth = 2.8
): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Crisp cel outer outline
  ctx.strokeStyle = outline;
  ctx.lineWidth = width + outlineWidth * 2;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  // Base fill
  ctx.strokeStyle = baseFill;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  // Cel highlight ridge
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * (width * 0.2);
  const ny = (dx / len) * (width * 0.2);
  ctx.strokeStyle = highlightFill;
  ctx.lineWidth = Math.max(2, width * 0.34);
  ctx.beginPath();
  ctx.moveTo(x1 + nx, y1 + ny);
  ctx.lineTo(x2 + nx, y2 + ny);
  ctx.stroke();

  ctx.restore();
}

function drawGroundShadow(ctx: CanvasRenderingContext2D, x: number, groundY: number, y: number, wide: boolean): void {
  const heightAbove = Math.max(0, groundY - y);
  const scale = Math.max(0.32, 1 - heightAbove / 420);
  ctx.save();
  ctx.fillStyle = `rgba(0, 0, 0, ${0.52 * scale})`;
  ctx.beginPath();
  ctx.ellipse(x, groundY + 5, (wide ? 78 : 62) * scale, 13 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSlashArc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  startA: number,
  endA: number,
  thickness: number,
  colorA: string,
  colorB: string,
  alpha: number
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = 'lighter';
  const grad = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
  grad.addColorStop(0, colorA);
  grad.addColorStop(0.65, colorB);
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.strokeStyle = grad;
  ctx.lineWidth = thickness;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, radius, startA, endA);
  ctx.stroke();

  // Inner sharp anime core line
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = Math.max(2.5, thickness * 0.28);
  ctx.beginPath();
  ctx.arc(cx, cy, radius + thickness * 0.14, startA + 0.09, endA - 0.09);
  ctx.stroke();
  ctx.restore();
}

interface Pose {
  bodyLean: number;
  hipY: number;
  headTilt: number;
  frontArm: { elbowX: number; elbowY: number; handX: number; handY: number };
  backArm: { elbowX: number; elbowY: number; handX: number; handY: number };
  frontLeg: { kneeX: number; kneeY: number; footX: number; footY: number };
  backLeg: { kneeX: number; kneeY: number; footX: number; footY: number };
  swordAngle: number;
  swordExtend: number;
  fistScale: number;
  bootScale: number;
}

function computePose(f: FighterState): Pose {
  const t = f.animTime;
  const at = f.actionTime;
  const breathe = Math.sin(t * 4.5) * 3.8;

  // Dynamic hero anime stance
  const p: Pose = {
    bodyLean: 0.11,
    hipY: -82 + breathe * 0.6,
    headTilt: 0,
    frontArm: { elbowX: 20, elbowY: -108 + breathe, handX: 40, handY: -128 + breathe },
    backArm: { elbowX: -22, elbowY: -112 + breathe, handX: 4, handY: -136 + breathe },
    frontLeg: { kneeX: 25, kneeY: -44, footX: 30, footY: -5 },
    backLeg: { kneeX: -24, kneeY: -46, footX: -32, footY: -5 },
    swordAngle: -2.18 + Math.sin(t * 3.1) * 0.05,
    swordExtend: 0,
    fistScale: 1,
    bootScale: 1,
  };

  if (f.action === 'walk') {
    const stride = Math.sin(t * 11.5);
    const lift = Math.max(0, Math.cos(t * 11.5));
    const liftBack = Math.max(0, -Math.cos(t * 11.5));
    p.bodyLean = 0.16;
    p.hipY = -82 + Math.abs(stride) * 4;
    p.frontLeg = { kneeX: stride * 26 + 8, kneeY: -44 - lift * 6, footX: stride * 36 + 8, footY: -5 - lift * 13 };
    p.backLeg = { kneeX: -stride * 26 - 6, kneeY: -44 - liftBack * 6, footX: -stride * 36 - 8, footY: -5 - liftBack * 13 };
    p.frontArm = { elbowX: 14 - stride * 8, elbowY: -108, handX: 38 - stride * 6, handY: -126 };
    p.backArm = { elbowX: -20 + stride * 10, elbowY: -110, handX: 8 + stride * 8, handY: -130 };
  } else if (f.action === 'dash') {
    p.bodyLean = f.dashDir * f.facing > 0 ? 0.38 : -0.28;
    p.hipY = -78;
    p.frontLeg = { kneeX: 28, kneeY: -44, footX: 42, footY: -11 };
    p.backLeg = { kneeX: -28, kneeY: -40, footX: -52, footY: -9 };
    p.frontArm = { elbowX: 24, elbowY: -108, handX: 48, handY: -120 };
    p.backArm = { elbowX: -32, elbowY: -110, handX: -52, handY: -100 };
  } else if (f.action === 'crouch') {
    p.bodyLean = 0.22;
    p.hipY = -50;
    p.frontLeg = { kneeX: 30, kneeY: -26, footX: 26, footY: -5 };
    p.backLeg = { kneeX: -20, kneeY: -25, footX: -34, footY: -5 };
    p.frontArm = { elbowX: 20, elbowY: -76, handX: 40, handY: -92 };
    p.backArm = { elbowX: -18, elbowY: -78, handX: 8, handY: -96 };
  } else if (f.action === 'jump') {
    const rising = f.vy < 0;
    p.bodyLean = rising ? 0.16 : -0.05;
    p.hipY = -88;
    p.frontLeg = { kneeX: 26, kneeY: rising ? -58 : -44, footX: rising ? 16 : 28, footY: rising ? -24 : -12 };
    p.backLeg = { kneeX: -22, kneeY: rising ? -48 : -56, footX: -32, footY: rising ? -18 : -28 };
    p.frontArm = { elbowX: 22, elbowY: -118, handX: 38, handY: -144 };
    p.backArm = { elbowX: -26, elbowY: -116, handX: -40, handY: -130 };
  } else if (f.action === 'blockstun' || f.blocking) {
    p.bodyLean = -0.15;
    p.hipY = f.crouching ? -50 : -79;
    const armShift = f.crouching ? 26 : 0;
    p.frontArm = { elbowX: 22, elbowY: -112 + armShift, handX: 28, handY: -142 + armShift };
    p.backArm = { elbowX: 8, elbowY: -118 + armShift, handX: 24, handY: -146 + armShift };
    if (f.crouching) {
      p.frontLeg = { kneeX: 28, kneeY: -26, footX: 24, footY: -5 };
      p.backLeg = { kneeX: -22, kneeY: -26, footX: -34, footY: -5 };
    }
    p.swordAngle = -1.35;
  } else if (f.action === 'hitstun') {
    p.bodyLean = -0.36;
    p.headTilt = -0.32;
    p.hipY = -78;
    p.frontArm = { elbowX: 16, elbowY: -124, handX: 28, handY: -152 };
    p.backArm = { elbowX: -30, elbowY: -112, handX: -50, handY: -132 };
    p.frontLeg = { kneeX: 18, kneeY: -42, footX: 32, footY: -5 };
    p.backLeg = { kneeX: -26, kneeY: -44, footX: -40, footY: -5 };
  } else if (f.action === 'attack_sp') {
    const cast = at >= 0.12;
    p.bodyLean = cast ? 0.3 : -0.2;
    p.frontArm = { elbowX: cast ? 38 : -8, elbowY: -120, handX: cast ? 72 : 4, handY: -122 };
    p.backArm = { elbowX: cast ? 28 : -20, elbowY: -116, handX: cast ? 58 : -6, handY: -120 };
    p.swordAngle = cast ? 0.0 : -2.1;
    p.swordExtend = cast ? 18 : 0;
  } else if (f.action === 'attack_ult') {
    const pulse = Math.sin(at * 34) * 5;
    p.bodyLean = 0.28;
    p.hipY = -80;
    p.frontArm = { elbowX: 36, elbowY: -124 + pulse, handX: 78, handY: -132 - pulse };
    p.backArm = { elbowX: -28, elbowY: -116, handX: -48, handY: -126 };
    p.frontLeg = { kneeX: 34, kneeY: -40, footX: 46, footY: -5 };
    p.backLeg = { kneeX: -26, kneeY: -42, footX: -44, footY: -5 };
    p.swordAngle = -1.1 + Math.sin(at * 18) * 0.6;
    p.swordExtend = 26;
  } else if (f.action === 'transform') {
    const pulse = Math.sin(at * 28) * 3;
    p.bodyLean = -0.18;
    p.headTilt = -0.18;
    p.hipY = -78 + pulse * 0.4;
    p.frontArm = { elbowX: 26, elbowY: -114, handX: 50, handY: -140 + pulse };
    p.backArm = { elbowX: -30, elbowY: -112, handX: -52, handY: -136 - pulse };
    p.frontLeg = { kneeX: 30, kneeY: -42, footX: 38, footY: -5 };
    p.backLeg = { kneeX: -28, kneeY: -42, footX: -40, footY: -5 };
    p.swordAngle = -0.45;
  } else if (f.attackKind) {
    const spec = ATTACK_DATA[f.id][f.attackKind];
    const inStartup = at < spec.startup;
    const inActive = at >= spec.startup && at <= spec.startup + spec.active;

    if (f.attackKind === 'a') {
      // A: Puño débil — quick crisp snap jab (tight extension, upright torso)
      if (inStartup) {
        p.bodyLean = 0.04;
        p.frontArm = { elbowX: 12, elbowY: -118, handX: 24, handY: -126 };
      } else if (inActive) {
        p.bodyLean = 0.22;
        p.frontArm = { elbowX: 38, elbowY: -122, handX: 74, handY: -126 };
        p.backArm = { elbowX: -22, elbowY: -110, handX: -4, handY: -124 };
        p.fistScale = 1.24;
      } else {
        p.bodyLean = 0.14;
        p.frontArm = { elbowX: 26, elbowY: -116, handX: 50, handY: -122 };
      }
      p.swordAngle = -1.7;
    } else if (f.attackKind === 'b') {
      // B: Puño fuerte — massive wind-up & lunging heavy punch / radiant greatsword cleave!
      if (inStartup) {
        p.bodyLean = -0.28;
        p.headTilt = 0.12;
        p.hipY = -78;
        p.frontArm = { elbowX: -18, elbowY: -134, handX: -40, handY: -162 };
        p.backArm = { elbowX: -28, elbowY: -108, handX: -12, handY: -134 };
        p.frontLeg = { kneeX: 26, kneeY: -40, footX: 36, footY: -5 };
        p.backLeg = { kneeX: -30, kneeY: -42, footX: -46, footY: -5 };
        p.swordAngle = -2.55;
      } else if (inActive) {
        p.bodyLean = 0.44;
        p.headTilt = -0.14;
        p.hipY = -74;
        p.frontArm = { elbowX: 46, elbowY: -114, handX: 98, handY: -118 };
        p.backArm = { elbowX: -28, elbowY: -104, handX: -48, handY: -94 };
        p.frontLeg = { kneeX: 38, kneeY: -38, footX: 52, footY: -5 };
        p.backLeg = { kneeX: -28, kneeY: -40, footX: -54, footY: -5 };
        p.swordAngle = 0.08;
        p.swordExtend = 24;
        p.fistScale = 1.62;
      } else {
        p.bodyLean = 0.28;
        p.hipY = -76;
        p.frontArm = { elbowX: 38, elbowY: -108, handX: 74, handY: -100 };
        p.frontLeg = { kneeX: 34, kneeY: -40, footX: 44, footY: -5 };
        p.swordAngle = 0.48;
        p.swordExtend = 10;
        p.fistScale = 1.25;
      }
    } else if (f.attackKind === 'c') {
      // C: Patada débil — quick snappy kick (low & agile for Scarlet)
      if (f.id === 'scarlet') {
        if (inStartup) {
          p.bodyLean = 0.08;
          p.hipY = -74;
          p.frontLeg = { kneeX: 18, kneeY: -44, footX: 10, footY: -18 };
        } else if (inActive) {
          p.bodyLean = -0.18;
          p.hipY = -70;
          p.frontLeg = { kneeX: 44, kneeY: -36, footX: 90, footY: -22 };
          p.backLeg = { kneeX: -14, kneeY: -38, footX: -22, footY: -5 };
          p.frontArm = { elbowX: 12, elbowY: -104, handX: 28, handY: -120 };
          p.backArm = { elbowX: -26, elbowY: -98, handX: -46, handY: -86 };
          p.bootScale = 1.24;
        } else {
          p.bodyLean = -0.06;
          p.hipY = -76;
          p.frontLeg = { kneeX: 30, kneeY: -44, footX: 46, footY: -20 };
        }
      } else {
        if (inStartup) {
          p.bodyLean = -0.06;
          p.frontLeg = { kneeX: 24, kneeY: -62, footX: 18, footY: -28 };
        } else if (inActive) {
          p.bodyLean = -0.16;
          p.frontLeg = { kneeX: 40, kneeY: -76, footX: 84, footY: -86 };
          p.backLeg = { kneeX: -8, kneeY: -42, footX: -14, footY: -5 };
          p.frontArm = { elbowX: 14, elbowY: -116, handX: 26, handY: -138 };
          p.backArm = { elbowX: -26, elbowY: -108, handX: -42, handY: -94 };
          p.bootScale = 1.22;
        } else {
          p.bodyLean = -0.08;
          p.frontLeg = { kneeX: 30, kneeY: -56, footX: 48, footY: -44 };
        }
      }
    } else if (f.attackKind === 'd') {
      // D: Patada fuerte — dramatic leaning high roundhouse / power thrust kick with huge pushback!
      if (inStartup) {
        p.bodyLean = 0.14;
        p.hipY = -76;
        p.frontLeg = { kneeX: -12, kneeY: -52, footX: -28, footY: -20 };
        p.backLeg = { kneeX: -6, kneeY: -40, footX: -12, footY: -5 };
      } else if (inActive) {
        p.bodyLean = -0.44;
        p.headTilt = 0.18;
        p.hipY = -88;
        p.frontLeg = { kneeX: 48, kneeY: -104, footX: 108, footY: -124 };
        p.backLeg = { kneeX: -10, kneeY: -44, footX: -18, footY: -5 };
        p.frontArm = { elbowX: 6, elbowY: -112, handX: 18, handY: -142 };
        p.backArm = { elbowX: -38, elbowY: -98, handX: -60, handY: -84 };
        p.bootScale = 1.56;
      } else {
        p.bodyLean = -0.22;
        p.hipY = -82;
        p.frontLeg = { kneeX: 36, kneeY: -76, footX: 66, footY: -62 };
        p.bootScale = 1.2;
      }
    }
  }

  return p;
}

function drawNightfall(ctx: CanvasRenderingContext2D, f: FighterState, p: Pose, isGhost: boolean): void {
  const transformed = f.transformed;
  const hipX = 0;
  const hipY = p.hipY;
  const shoulderX = Math.sin(p.bodyLean) * 56;
  const shoulderY = hipY - Math.cos(p.bodyLean) * 56;
  const headX = shoulderX + Math.sin(p.bodyLean + p.headTilt) * 27;
  const headY = shoulderY - Math.cos(p.bodyLean + p.headTilt) * 27;

  const skin = f.hitFlash > 0 && !isGhost ? '#ffffff' : '#dfb090';
  const skinShade = f.hitFlash > 0 && !isGhost ? '#fecaca' : '#c08764';
  const jacket = f.hitFlash > 0 && !isGhost ? '#fca5a5' : transformed ? '#110814' : '#1b1c24';
  const jacketHi = transformed ? '#5b1428' : '#393c4d';
  const shirt = transformed ? '#220914' : '#0c0c12';
  const pants = transformed ? '#0f0912' : '#161720';
  const pantsHi = transformed ? '#3f1220' : '#2f3242';
  const outline = transformed ? '#590d16' : '#07070b';

  // Awakened Shadow Beast aura behind silhouette
  if (transformed && !isGhost) {
    ctx.save();
    const auraPulse = Math.sin(f.animTime * 15) * 7;
    const auraGrad = ctx.createRadialGradient(shoulderX, shoulderY + 12, 16, shoulderX, shoulderY + 8, 128 + auraPulse);
    auraGrad.addColorStop(0, 'rgba(239, 68, 68, 0.48)');
    auraGrad.addColorStop(0.52, 'rgba(127, 29, 29, 0.28)');
    auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(shoulderX, shoulderY + 10, 128 + auraPulse, 0, Math.PI * 2);
    ctx.fill();

    // Jagged dark beast mantle flames
    ctx.fillStyle = 'rgba(15, 4, 9, 0.88)';
    ctx.strokeStyle = 'rgba(255, 50, 80, 0.88)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(shoulderX - 18, shoulderY - 12);
    ctx.lineTo(shoulderX - 66, shoulderY - 54 + Math.sin(f.animTime * 14) * 9);
    ctx.lineTo(shoulderX - 48, shoulderY + 8);
    ctx.lineTo(shoulderX - 78, shoulderY + 38 + Math.cos(f.animTime * 13) * 9);
    ctx.lineTo(shoulderX - 28, shoulderY + 62);
    ctx.lineTo(shoulderX + 8, shoulderY + 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Spectral shadow wolf ears
    ctx.fillStyle = 'rgba(20, 4, 8, 0.92)';
    ctx.strokeStyle = '#ff3b5c';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(headX - 14, headY - 16);
    ctx.lineTo(headX - 28, headY - 54 + Math.sin(f.animTime * 18) * 3);
    ctx.lineTo(headX - 2, headY - 24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(headX + 2, headY - 22);
    ctx.lineTo(headX + 18, headY - 56 + Math.cos(f.animTime * 18) * 3);
    ctx.lineTo(headX + 18, headY - 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Back Arm
  drawCelLimb(ctx, shoulderX - 6, shoulderY + 6, p.backArm.elbowX, p.backArm.elbowY, 17, jacket, jacketHi, outline);
  drawCelLimb(ctx, p.backArm.elbowX, p.backArm.elbowY, p.backArm.handX, p.backArm.handY, 14, jacket, jacketHi, outline);
  ctx.fillStyle = skinShade;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(p.backArm.handX, p.backArm.handY, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Back Leg (cargo pants + combat boot)
  drawCelLimb(ctx, hipX - 8, hipY, p.backLeg.kneeX, p.backLeg.kneeY, 24, pants, pantsHi, outline);
  drawCelLimb(ctx, p.backLeg.kneeX, p.backLeg.kneeY, p.backLeg.footX, p.backLeg.footY, 21, pants, pantsHi, outline);
  ctx.fillStyle = '#09090d';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(p.backLeg.footX - 11, p.backLeg.footY - 7, 29, 15, 4);
  ctx.fill();
  ctx.stroke();

  // Broad athletic anime torso (shirt + open black streetwear jacket + silver chains)
  ctx.save();
  ctx.translate(hipX, hipY);
  ctx.rotate(p.bodyLean);

  // Inner black tee with subtle cel fold
  ctx.fillStyle = shirt;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-20, 8);
  ctx.lineTo(22, 8);
  ctx.lineTo(28, -58);
  ctx.lineTo(-26, -58);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Open hoodie jacket left & right flaps with sharp cel highlights
  ctx.fillStyle = jacket;
  ctx.beginPath();
  ctx.moveTo(-25, 13);
  ctx.lineTo(-6, 10);
  ctx.lineTo(-7, -58);
  ctx.lineTo(-30, -54);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = jacketHi;
  ctx.beginPath();
  ctx.moveTo(-27, -52);
  ctx.lineTo(-14, -54);
  ctx.lineTo(-16, -24);
  ctx.lineTo(-25, -26);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = jacket;
  ctx.beginPath();
  ctx.moveTo(25, 10);
  ctx.lineTo(8, 10);
  ctx.lineTo(9, -58);
  ctx.lineTo(30, -54);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Jacket zipper metallic seam
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-6, -56);
  ctx.lineTo(-6, 9);
  ctx.moveTo(9, -56);
  ctx.lineTo(9, 9);
  ctx.stroke();

  // Bright silver neck chain
  ctx.strokeStyle = transformed ? '#ff4d6d' : '#e2e8f0';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(2, -52, 13, 0.2, Math.PI - 0.2);
  ctx.stroke();

  // Hoodie raised collar behind neck
  ctx.fillStyle = '#12131b';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(-6, -58, 22, 11, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Front Leg (baggy cargo pants + pocket flap + dynamic silver chain!)
  drawCelLimb(ctx, hipX + 7, hipY, p.frontLeg.kneeX, p.frontLeg.kneeY, 25, pants, pantsHi, outline);
  drawCelLimb(ctx, p.frontLeg.kneeX, p.frontLeg.kneeY, p.frontLeg.footX, p.frontLeg.footY, 22, pants, pantsHi, outline);

  // Cargo pocket flap detail
  ctx.save();
  ctx.fillStyle = '#252734';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.8;
  ctx.fillRect(p.frontLeg.kneeX - 11, p.frontLeg.kneeY - 22, 17, 17);
  ctx.strokeRect(p.frontLeg.kneeX - 11, p.frontLeg.kneeY - 22, 17, 17);

  // Hanging silver pocket chain swaying smoothly with movement
  const chainSway = Math.max(-18, Math.min(18, -f.swayVel * 0.038));
  ctx.strokeStyle = transformed ? '#ff5c77' : '#f1f5f9';
  ctx.lineWidth = 2.6;
  ctx.setLineDash([4, 2]);
  ctx.beginPath();
  ctx.moveTo(hipX - 2, hipY + 4);
  ctx.quadraticCurveTo(hipX + 14 + chainSway, hipY + 34, p.frontLeg.kneeX - 2, hipY + 14);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Front Combat Boot (scales up dramatically during C/D kicks!)
  ctx.save();
  ctx.translate(p.frontLeg.footX, p.frontLeg.footY);
  ctx.scale(p.bootScale, p.bootScale);
  ctx.fillStyle = '#09090e';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(-12, -7, 32, 15, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = transformed ? '#ef4444' : '#52525b';
  ctx.fillRect(-10, 4, 28, 3.5);
  ctx.restore();

  // Anime Head + Sharp Beard + Messy Volumetric Spiky Black Hair + Expressive Red Eyes
  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate(p.bodyLean * 0.35 + p.headTilt);

  // Neck with shadow band
  ctx.fillStyle = skinShade;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.2;
  ctx.fillRect(-8, 12, 16, 15);
  ctx.fillStyle = skin;
  ctx.fillRect(0, 12, 8, 15);

  // Sculpted anime jawline
  ctx.fillStyle = skin;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-16, -15);
  ctx.lineTo(17, -12);
  ctx.lineTo(19, 5);
  ctx.lineTo(10, 19);
  ctx.lineTo(-5, 20);
  ctx.lineTo(-16, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Defined dark short beard & mustache
  ctx.fillStyle = '#0a0a0f';
  ctx.beginPath();
  ctx.moveTo(-14, 3);
  ctx.lineTo(-7, 10);
  ctx.lineTo(4, 13);
  ctx.lineTo(17, 7);
  ctx.lineTo(18, 11);
  ctx.lineTo(10, 20);
  ctx.lineTo(-6, 20);
  ctx.lineTo(-16, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(2, 6, 14, 3.5);

  // Sharp brow line
  ctx.strokeStyle = '#0a0a0f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(4, -7);
  ctx.lineTo(16, -4);
  ctx.stroke();

  // Expressive glowing crimson anime eye
  ctx.save();
  ctx.shadowColor = '#ff1e42';
  ctx.shadowBlur = transformed ? 18 : 11;
  ctx.fillStyle = '#180508';
  ctx.beginPath();
  ctx.ellipse(10.5, -2.5, 5.2, 2.8, -0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = transformed ? '#ff6b81' : '#ff2e4c';
  ctx.beginPath();
  ctx.ellipse(11, -2.5, transformed ? 4.4 : 3.4, 2.2, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(12, -3.2, 1.1, 0, Math.PI * 2);
  ctx.fill();
  if (transformed && !isGhost) {
    ctx.strokeStyle = 'rgba(255, 50, 80, 0.9)';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(9, -2.5);
    ctx.quadraticCurveTo(-10, -10, -36, -18 + Math.sin(f.animTime * 22) * 5);
    ctx.stroke();
  }
  ctx.restore();

  // Messy volumetric spiky black hair (multi-layered anime silhouette)
  ctx.fillStyle = '#0b0b12';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-18, -2);
  ctx.lineTo(-24, -14);
  ctx.lineTo(-14, -22);
  ctx.lineTo(-17, -30);
  ctx.lineTo(-5, -25);
  ctx.lineTo(1, -34);
  ctx.lineTo(10, -25);
  ctx.lineTo(18, -30);
  ctx.lineTo(20, -19);
  ctx.lineTo(27, -14);
  ctx.lineTo(19, -5);
  ctx.lineTo(11, -11);
  ctx.lineTo(4, -5);
  ctx.lineTo(-5, -12);
  ctx.lineTo(-10, -5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cool slate-blue hair sheen highlight band (classic anime cel gloss)
  ctx.fillStyle = transformed ? '#7f1d1d' : '#334155';
  ctx.beginPath();
  ctx.moveTo(-12, -16);
  ctx.lineTo(-2, -23);
  ctx.lineTo(10, -21);
  ctx.lineTo(15, -15);
  ctx.lineTo(4, -16);
  ctx.lineTo(-6, -12);
  ctx.closePath();
  ctx.fill();

  ctx.restore();

  // Front Arm & Dynamic Fist (scales up on A/B punch impact!)
  drawCelLimb(ctx, shoulderX + 7, shoulderY + 6, p.frontArm.elbowX, p.frontArm.elbowY, 18, jacket, jacketHi, outline);
  drawCelLimb(ctx, p.frontArm.elbowX, p.frontArm.elbowY, p.frontArm.handX, p.frontArm.handY, 15, jacket, jacketHi, outline);

  ctx.save();
  ctx.translate(p.frontArm.handX, p.frontArm.handY);
  ctx.scale(p.fistScale, p.fistScale);
  ctx.fillStyle = skin;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if ((transformed || f.attackKind === 'a' || f.attackKind === 'b') && !isGhost) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = f.attackKind === 'b' ? 'rgba(255, 45, 75, 0.72)' : 'rgba(220, 38, 38, 0.45)';
    ctx.beginPath();
    ctx.arc(0, 0, f.attackKind === 'b' ? 18 : 13, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Clear distinguishable attack arcs for A, B, C, D!
  if (!isGhost && f.attackKind) {
    const spec = ATTACK_DATA[f.id][f.attackKind];
    if (f.actionTime >= spec.startup * 0.85 && f.actionTime <= spec.startup + spec.active + 0.06) {
      if (f.attackKind === 'a') {
        drawSlashArc(ctx, 50, -124, 34, -0.55, 0.55, 9, '#ff8fa3', '#dc2626', 0.72);
      } else if (f.attackKind === 'b') {
        drawSlashArc(ctx, 36, -112, transformed ? 94 : 82, -1.3, 0.72, transformed ? 28 : 22, '#ff1e42', '#7f1d1d', 0.96);
        drawSlashArc(ctx, 28, -116, transformed ? 76 : 66, -1.1, 0.55, 11, '#090205', '#ff3b5c', 0.78);
      } else if (f.attackKind === 'c') {
        drawSlashArc(ctx, 38, -76, 52, -0.65, 0.45, 10, '#ff758f', '#991b1b', 0.74);
      } else if (f.attackKind === 'd') {
        drawSlashArc(ctx, 32, -96, transformed ? 98 : 88, -1.15, 0.65, transformed ? 28 : 22, '#ff2e4c', '#450a0a', 0.95);
        drawSlashArc(ctx, 26, -98, 72, -0.95, 0.5, 12, '#ffffff', '#ff3b5c', 0.65);
      }
    }
  }
}

function drawDaybreakSword(
  ctx: CanvasRenderingContext2D,
  handX: number,
  handY: number,
  angle: number,
  length: number,
  transformed: boolean,
  time: number
): void {
  ctx.save();
  ctx.translate(handX, handY);
  ctx.rotate(angle);

  // Hilt & wrapped grip
  ctx.fillStyle = '#4a3525';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.8;
  ctx.fillRect(-18, -4.5, 20, 9);
  ctx.strokeRect(-18, -4.5, 20, 9);
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(-20, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Ornate gold crossguard
  ctx.fillStyle = '#fbbf24';
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(11, -9);
  ctx.lineTo(14, 0);
  ctx.lineTo(11, 9);
  ctx.lineTo(0, 20);
  ctx.lineTo(-5, 7);
  ctx.lineTo(-5, -7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing cyan crystal at crossguard
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.moveTo(5, -6);
  ctx.lineTo(11, 0);
  ctx.lineTo(5, 6);
  ctx.lineTo(-1, 0);
  ctx.closePath();
  ctx.fill();

  // Radiant light aura
  const bladeW = transformed ? 18 : 12.5;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const pulse = 1 + Math.sin(time * 16) * 0.08;
  ctx.fillStyle = transformed ? 'rgba(253, 224, 71, 0.5)' : 'rgba(251, 191, 36, 0.3)';
  ctx.beginPath();
  ctx.moveTo(7, -(bladeW * 1.05) * pulse);
  ctx.lineTo(length + 18, 0);
  ctx.lineTo(7, (bladeW * 1.05) * pulse);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Main blade
  const bGrad = ctx.createLinearGradient(6, -bladeW, length, bladeW);
  bGrad.addColorStop(0, '#fde68a');
  bGrad.addColorStop(0.5, '#ffffff');
  bGrad.addColorStop(1, '#38bdf8');
  ctx.fillStyle = bGrad;
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(9, -bladeW * 0.58);
  ctx.lineTo(length - 12, -bladeW * 0.44);
  ctx.lineTo(length + 6, 0);
  ctx.lineTo(length - 12, bladeW * 0.44);
  ctx.lineTo(9, bladeW * 0.58);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.moveTo(12, -bladeW * 0.18);
  ctx.lineTo(length - 8, 0);
  ctx.lineTo(12, bladeW * 0.18);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawDaybreak(ctx: CanvasRenderingContext2D, f: FighterState, p: Pose, isGhost: boolean): void {
  const transformed = f.transformed;
  const hipX = 0;
  const hipY = p.hipY;
  const shoulderX = Math.sin(p.bodyLean) * 56;
  const shoulderY = hipY - Math.cos(p.bodyLean) * 56;
  const headX = shoulderX + Math.sin(p.bodyLean + p.headTilt) * 27;
  const headY = shoulderY - Math.cos(p.bodyLean + p.headTilt) * 27;

  const skin = f.hitFlash > 0 && !isGhost ? '#ffffff' : '#f4cca9';
  const skinShade = f.hitFlash > 0 && !isGhost ? '#fef08a' : '#d6a47f';
  const armorWhite = f.hitFlash > 0 && !isGhost ? '#fef3c7' : '#f1f5f9';
  const armorHi = '#ffffff';
  const gold = '#eab308';
  const cyan = '#38bdf8';
  const outline = '#172033';

  // Awakened luminous angel wings + halo + orbiting crystals
  if (transformed && !isGhost) {
    ctx.save();
    const wingBeat = Math.sin(f.animTime * 6.5) * 0.14;
    const aura = ctx.createRadialGradient(shoulderX, shoulderY + 6, 18, shoulderX, shoulderY + 6, 148);
    aura.addColorStop(0, 'rgba(254, 249, 195, 0.58)');
    aura.addColorStop(0.45, 'rgba(251, 191, 36, 0.28)');
    aura.addColorStop(0.75, 'rgba(56, 189, 248, 0.16)');
    aura.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(shoulderX, shoulderY + 6, 148, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(253, 224, 71, 0.9)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(headX, headY - 4, 38, Math.PI * 0.9, Math.PI * 2.1);
    ctx.stroke();

    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(shoulderX - 6, shoulderY + 6);
      ctx.rotate(dir * (0.28 + wingBeat) - 0.14);
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate(dir * i * 0.22);
        const wLen = 104 - i * 14;
        const wGrad = ctx.createLinearGradient(0, 0, dir * wLen, -38);
        wGrad.addColorStop(0, 'rgba(255, 253, 240, 0.95)');
        wGrad.addColorStop(0.65, 'rgba(253, 224, 71, 0.68)');
        wGrad.addColorStop(1, 'rgba(56, 189, 248, 0.25)');
        ctx.fillStyle = wGrad;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(dir * wLen * 0.45, -34, dir * wLen, -14 + i * 8);
        ctx.quadraticCurveTo(dir * wLen * 0.45, 9, 0, 9);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    for (let i = 0; i < 3; i++) {
      const a = f.animTime * 2.8 + (i * Math.PI * 2) / 3;
      const cx = shoulderX + Math.cos(a) * 62;
      const cy = shoulderY + Math.sin(a) * 28 - 10;
      ctx.fillStyle = '#e0f2fe';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 11);
      ctx.lineTo(cx + 6, cy);
      ctx.lineTo(cx, cy + 11);
      ctx.lineTo(cx - 6, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // Flowing white/gold battle coat tail (physics sway!)
  const coatSway = Math.max(-30, Math.min(30, -f.swayVel * 0.052));
  ctx.save();
  ctx.fillStyle = armorWhite;
  ctx.strokeStyle = gold;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(hipX - 10, hipY - 2);
  ctx.quadraticCurveTo(hipX - 42 + coatSway, hipY + 38, hipX - 54 + coatSway * 1.4, hipY + 68);
  ctx.lineTo(hipX - 16 + coatSway * 0.9, hipY + 56);
  ctx.lineTo(hipX + 10, hipY + 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Back Arm
  drawCelLimb(ctx, shoulderX - 5, shoulderY + 5, p.backArm.elbowX, p.backArm.elbowY, 16, armorWhite, armorHi, outline);
  drawCelLimb(ctx, p.backArm.elbowX, p.backArm.elbowY, p.backArm.handX, p.backArm.handY, 13, '#473324', '#6b4f3a', outline);

  // Back Leg
  drawCelLimb(ctx, hipX - 7, hipY, p.backLeg.kneeX, p.backLeg.kneeY, 21, '#e2e8f0', '#ffffff', outline);
  drawCelLimb(ctx, p.backLeg.kneeX, p.backLeg.kneeY, p.backLeg.footX, p.backLeg.footY, 18, armorWhite, armorHi, outline);
  ctx.fillStyle = gold;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(p.backLeg.kneeX, p.backLeg.kneeY, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.roundRect(p.backLeg.footX - 10, p.backLeg.footY - 7, 28, 14, 4);
  ctx.fill();
  ctx.stroke();

  // Armored Torso
  ctx.save();
  ctx.translate(hipX, hipY);
  ctx.rotate(p.bodyLean);

  ctx.fillStyle = '#1e2430';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-19, 7);
  ctx.lineTo(21, 7);
  ctx.lineTo(26, -59);
  ctx.lineTo(-24, -59);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // White & gold breastplate with crisp cel shading
  ctx.fillStyle = armorWhite;
  ctx.strokeStyle = gold;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-22, -2);
  ctx.lineTo(24, -2);
  ctx.lineTo(28, -56);
  ctx.lineTo(2, -48);
  ctx.lineTo(-25, -56);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cyan diamond chest crystal
  ctx.fillStyle = cyan;
  ctx.shadowColor = cyan;
  ctx.shadowBlur = transformed ? 16 : 8;
  ctx.beginPath();
  ctx.moveTo(4, -44);
  ctx.lineTo(13, -34);
  ctx.lineTo(4, -24);
  ctx.lineTo(-5, -34);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;

  // High knight collar
  ctx.fillStyle = armorWhite;
  ctx.strokeStyle = gold;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-18, -53);
  ctx.lineTo(-24, -74);
  ctx.lineTo(-6, -66);
  ctx.lineTo(12, -64);
  ctx.lineTo(16, -50);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cross-belt & cyan buckle
  ctx.fillStyle = '#5c3c24';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.8;
  ctx.fillRect(-21, -4, 44, 9);
  ctx.strokeRect(-21, -4, 44, 9);
  ctx.fillStyle = cyan;
  ctx.beginPath();
  ctx.moveTo(4, -7);
  ctx.lineTo(12, 0);
  ctx.lineTo(4, 7);
  ctx.lineTo(-4, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Front Leg
  drawCelLimb(ctx, hipX + 6, hipY, p.frontLeg.kneeX, p.frontLeg.kneeY, 22, '#f1f5f9', '#ffffff', outline);
  drawCelLimb(ctx, p.frontLeg.kneeX, p.frontLeg.kneeY, p.frontLeg.footX, p.frontLeg.footY, 19, armorWhite, armorHi, outline);
  ctx.strokeStyle = gold;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.frontLeg.kneeX + 5, p.frontLeg.kneeY);
  ctx.lineTo(p.frontLeg.footX + 5, p.frontLeg.footY - 6);
  ctx.stroke();
  ctx.fillStyle = cyan;
  ctx.beginPath();
  ctx.arc(p.frontLeg.kneeX + 3, p.frontLeg.kneeY, 4.8, 0, Math.PI * 2);
  ctx.fill();

  // Front armored boot (scales on C/D kicks!)
  ctx.save();
  ctx.translate(p.frontLeg.footX, p.frontLeg.footY);
  ctx.scale(p.bootScale, p.bootScale);
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = gold;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-11, -7, 30, 15, 4);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Head + Silver-White Spiky Hair + Expressive Golden Eyes
  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate(p.bodyLean * 0.35 + p.headTilt);

  ctx.fillStyle = skinShade;
  ctx.fillRect(-7, 12, 14, 14);
  ctx.fillStyle = skin;
  ctx.fillRect(0, 12, 7, 14);

  // Face
  ctx.fillStyle = skin;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-15, -14);
  ctx.lineTo(15, -12);
  ctx.lineTo(17, 5);
  ctx.lineTo(7, 18);
  ctx.lineTo(-6, 18);
  ctx.lineTo(-15, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sharp brow
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(4, -6);
  ctx.lineTo(15, -4);
  ctx.stroke();

  // Expressive golden-amber anime eye
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(9.5, -2, 4.6, 2.6, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = transformed ? '#fef08a' : '#f59e0b';
  ctx.shadowColor = '#fbbf24';
  ctx.shadowBlur = transformed ? 14 : 7;
  ctx.beginPath();
  ctx.ellipse(10.5, -2, 2.8, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(11.4, -2.8, 1.0, 0, Math.PI * 2);
  ctx.fill();

  // Volumetric windswept silver-white hair
  ctx.fillStyle = transformed ? '#ffffff' : '#e2e8f0';
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-18, -2);
  ctx.lineTo(-27, -14);
  ctx.lineTo(-15, -24);
  ctx.lineTo(-18, -33);
  ctx.lineTo(-4, -27);
  ctx.lineTo(6, -36);
  ctx.lineTo(15, -26);
  ctx.lineTo(25, -22);
  ctx.lineTo(22, -13);
  ctx.lineTo(14, -10);
  ctx.lineTo(9, -6);
  ctx.lineTo(2, -12);
  ctx.lineTo(-6, -5);
  ctx.lineTo(-12, -11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hair cel sheen
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(-10, -18);
  ctx.lineTo(2, -26);
  ctx.lineTo(12, -22);
  ctx.lineTo(15, -17);
  ctx.lineTo(4, -19);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Layered Pauldron Shoulder Armor
  ctx.save();
  ctx.fillStyle = armorWhite;
  ctx.strokeStyle = gold;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.ellipse(shoulderX + 2, shoulderY + 5, 19, 13, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = cyan;
  ctx.beginPath();
  ctx.arc(shoulderX + 6, shoulderY + 5, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Front Arm & Armored Gauntlet
  drawCelLimb(ctx, shoulderX + 6, shoulderY + 6, p.frontArm.elbowX, p.frontArm.elbowY, 17, armorWhite, armorHi, outline);
  drawCelLimb(ctx, p.frontArm.elbowX, p.frontArm.elbowY, p.frontArm.handX, p.frontArm.handY, 14, '#4a3525', '#78563c', gold, 2);

  // Espada de Luz
  const swordLength = transformed ? 124 : 92;
  drawDaybreakSword(
    ctx,
    p.frontArm.handX + Math.cos(p.swordAngle) * (p.swordExtend * 0.25),
    p.frontArm.handY + Math.sin(p.swordAngle) * (p.swordExtend * 0.25),
    p.swordAngle,
    swordLength + p.swordExtend,
    transformed,
    f.animTime
  );

  // Clear distinguishable attack arcs for A, B, C, D!
  if (!isGhost && f.attackKind) {
    const spec = ATTACK_DATA[f.id][f.attackKind];
    if (f.actionTime >= spec.startup * 0.85 && f.actionTime <= spec.startup + spec.active + 0.07) {
      if (f.attackKind === 'a') {
        drawSlashArc(ctx, 50, -124, 38, -0.58, 0.58, 10, '#fef08a', '#38bdf8', 0.74);
      } else if (f.attackKind === 'b') {
        drawSlashArc(ctx, 42, -110, transformed ? 126 : 104, -1.5, 0.78, transformed ? 32 : 24, '#fef08a', '#38bdf8', 0.96);
        drawSlashArc(ctx, 32, -110, transformed ? 104 : 84, -1.3, 0.62, 13, '#ffffff', '#f59e0b', 0.82);
      } else if (f.attackKind === 'c') {
        drawSlashArc(ctx, 42, -78, 56, -0.65, 0.45, 11, '#fde047', '#38bdf8', 0.76);
      } else if (f.attackKind === 'd') {
        drawSlashArc(ctx, 34, -98, transformed ? 106 : 94, -1.18, 0.66, transformed ? 28 : 22, '#fde047', '#38bdf8', 0.96);
        drawSlashArc(ctx, 28, -98, 78, -0.95, 0.52, 12, '#ffffff', '#f59e0b', 0.72);
      }
    }
  }
}

function drawKitsuneTail(
  ctx: CanvasRenderingContext2D,
  baseX: number,
  baseY: number,
  angle: number,
  length: number,
  width: number,
  wave: number,
  kitsunebiBlue: boolean
): void {
  ctx.save();
  ctx.translate(baseX, baseY);
  ctx.rotate(angle);

  const grad = ctx.createLinearGradient(0, 0, -length, 0);
  grad.addColorStop(0, '#991b1b');
  grad.addColorStop(0.42, '#ea580c');
  grad.addColorStop(0.76, '#fbbf24');
  grad.addColorStop(1, kitsunebiBlue ? '#bae6fd' : '#fff7ed');

  ctx.fillStyle = grad;
  ctx.strokeStyle = '#7c2d12';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-length * 0.42, -width + wave, -length, wave * 0.65);
  ctx.quadraticCurveTo(-length * 0.48, width * 0.95 + wave, 0, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing inner mystical core tip (kitsunebi flame)
  ctx.fillStyle = kitsunebiBlue ? 'rgba(186, 230, 253, 0.92)' : 'rgba(255, 251, 235, 0.9)';
  ctx.beginPath();
  ctx.moveTo(-length * 0.68, wave * 0.52);
  ctx.quadraticCurveTo(-length * 0.86, -width * 0.34 + wave * 0.68, -length * 1.03, wave * 0.64);
  ctx.quadraticCurveTo(-length * 0.86, width * 0.34 + wave * 0.68, -length * 0.68, wave * 0.52);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawScarlet(ctx: CanvasRenderingContext2D, f: FighterState, p: Pose, isGhost: boolean): void {
  const transformed = f.transformed;
  const hipX = 0;
  const hipY = p.hipY;
  const shoulderX = Math.sin(p.bodyLean) * 53;
  const shoulderY = hipY - Math.cos(p.bodyLean) * 53;
  const headX = shoulderX + Math.sin(p.bodyLean + p.headTilt) * 25;
  const headY = shoulderY - Math.cos(p.bodyLean + p.headTilt) * 25;

  const skin = f.hitFlash > 0 && !isGhost ? '#ffffff' : '#fbe2cf';
  const skinShade = f.hitFlash > 0 && !isGhost ? '#fed7aa' : '#e1b495';
  const ivory = f.hitFlash > 0 && !isGhost ? '#fef3c7' : '#f7f1e6';
  const ivoryShade = '#ddd2bf';
  const ivoryHi = '#fffdf9';
  const hairMain = transformed ? '#c2410c' : '#a8442a';
  const hairDark = '#6b2314';
  const hairHi = transformed ? '#fb923c' : '#dc6f49';
  const gold = '#d9a441';
  const outline = transformed ? '#451208' : '#2a1d19';

  const sway = Math.max(-24, Math.min(24, -f.swayVel * 0.044));

  // 1. Awakened Nine-Tailed Kitsune Aura & 9 Flaming Tails behind Scarlet!
  if (transformed && !isGhost) {
    ctx.save();
    // Intense crimson/gold flame aura
    const pulse = Math.sin(f.animTime * 11) * 7;
    const aura = ctx.createRadialGradient(shoulderX - 10, shoulderY + 12, 16, shoulderX - 10, shoulderY + 12, 146 + pulse);
    aura.addColorStop(0, 'rgba(251, 146, 60, 0.48)');
    aura.addColorStop(0.45, 'rgba(220, 38, 38, 0.28)');
    aura.addColorStop(0.76, 'rgba(56, 189, 248, 0.14)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(shoulderX - 10, shoulderY + 12, 146 + pulse, 0, Math.PI * 2);
    ctx.fill();

    // 9 fanning undulating flaming tails!
    const tailAngles = [-1.26, -0.96, -0.68, -0.4, -0.14, 0.12, 0.36, 0.62, 0.88];
    const tailLengths = [98, 114, 126, 134, 138, 130, 120, 108, 94];
    for (let i = 0; i < 9; i++) {
      const wave = Math.sin(f.animTime * 5.2 + i * 0.72) * 14 + sway * 0.35;
      drawKitsuneTail(
        ctx,
        hipX - 10,
        hipY - 4,
        tailAngles[i] + Math.sin(f.animTime * 2.6 + i * 0.5) * 0.06,
        tailLengths[i],
        19 + (i % 2) * 3,
        wave,
        i % 3 === 1
      );
    }

    // Orbiting mystical kitsunebi wisps (golden & pale-blue)
    for (let i = 0; i < 4; i++) {
      const a = f.animTime * 2.9 + (i * Math.PI) / 2;
      const wx = shoulderX - 4 + Math.cos(a) * 66;
      const wy = shoulderY + Math.sin(a) * 28 - 12;
      const isBlue = i % 2 === 1;
      const wg = ctx.createRadialGradient(wx, wy, 2, wx, wy, 15);
      wg.addColorStop(0, '#ffffff');
      wg.addColorStop(0.45, isBlue ? 'rgba(125, 211, 252, 0.9)' : 'rgba(251, 191, 36, 0.9)');
      wg.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.arc(wx, wy, 15, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 2. Flowing long wavy copper-red hair (back layer)
  ctx.save();
  ctx.fillStyle = hairDark;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(headX - 8, headY - 12);
  ctx.quadraticCurveTo(headX - 36 + sway * 0.6, headY + 18, headX - 46 + sway * 1.15, headY + 62);
  ctx.quadraticCurveTo(headX - 28 + sway * 0.9, headY + 54, headX - 32 + sway * 1.3, headY + 86);
  ctx.quadraticCurveTo(headX - 10 + sway * 0.7, headY + 64, headX + 2, headY + 26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = hairMain;
  ctx.beginPath();
  ctx.moveTo(headX - 6, headY - 10);
  ctx.quadraticCurveTo(headX - 28 + sway * 0.55, headY + 14, headX - 34 + sway * 1.05, headY + 56);
  ctx.quadraticCurveTo(headX - 16 + sway * 0.75, headY + 48, headX - 14 + sway * 0.95, headY + 70);
  ctx.quadraticCurveTo(headX - 2 + sway * 0.5, headY + 40, headX + 4, headY + 12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 3. Ivory blazer draped over shoulders (back cape & empty hanging sleeve!)
  ctx.save();
  ctx.fillStyle = ivoryShade;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(shoulderX - 12, shoulderY - 2);
  ctx.quadraticCurveTo(shoulderX - 34 + sway * 0.7, shoulderY + 34, shoulderX - 46 + sway * 1.2, shoulderY + 72);
  ctx.lineTo(shoulderX - 20 + sway * 0.9, shoulderY + 68);
  ctx.lineTo(shoulderX + 6, shoulderY + 28);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Empty hanging blazer sleeve (iconic detail from reference!)
  ctx.fillStyle = ivory;
  ctx.beginPath();
  ctx.moveTo(shoulderX - 14, shoulderY + 2);
  ctx.lineTo(shoulderX - 42 + sway * 0.85, shoulderY + 54);
  ctx.lineTo(shoulderX - 28 + sway * 0.85, shoulderY + 58);
  ctx.lineTo(shoulderX - 4, shoulderY + 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 4. Back Arm (ivory silk sleeve + graceful hand + gold watch glint)
  drawCelLimb(ctx, shoulderX - 4, shoulderY + 6, p.backArm.elbowX, p.backArm.elbowY, 13, ivory, ivoryHi, outline);
  drawCelLimb(ctx, p.backArm.elbowX, p.backArm.elbowY, p.backArm.handX, p.backArm.handY, 11, skin, '#fff3e8', outline);
  ctx.fillStyle = gold;
  ctx.fillRect(p.backArm.handX - 5, p.backArm.handY - 4, 8, 3);

  // 5. Back Leg (tailored ivory trousers + ivory low-heel pump)
  drawCelLimb(ctx, hipX - 6, hipY, p.backLeg.kneeX, p.backLeg.kneeY, 19, ivoryShade, ivory, outline);
  drawCelLimb(ctx, p.backLeg.kneeX, p.backLeg.kneeY, p.backLeg.footX, p.backLeg.footY, 15, ivoryShade, ivory, outline);
  ctx.fillStyle = ivory;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.backLeg.footX - 9, p.backLeg.footY - 5);
  ctx.lineTo(p.backLeg.footX + 18, p.backLeg.footY + 2);
  ctx.lineTo(p.backLeg.footX + 16, p.backLeg.footY + 7);
  ctx.lineTo(p.backLeg.footX - 10, p.backLeg.footY + 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 6. Sculpted feminine torso (ivory silk blouse, blazer lapel collar, gold necklace & belt!)
  ctx.save();
  ctx.translate(hipX, hipY);
  ctx.rotate(p.bodyLean);

  // Cream silk blouse with subtle waist taper
  ctx.fillStyle = ivory;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-14, 6);
  ctx.lineTo(15, 6);
  ctx.lineTo(22, -52);
  ctx.lineTo(-20, -52);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cel shadow fold on blouse
  ctx.fillStyle = ivoryShade;
  ctx.beginPath();
  ctx.moveTo(-14, 5);
  ctx.lineTo(-2, 5);
  ctx.lineTo(-4, -48);
  ctx.lineTo(-18, -50);
  ctx.closePath();
  ctx.fill();

  // Blazer front lapel framing blouse
  ctx.fillStyle = ivoryHi;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-21, -50);
  ctx.lineTo(-10, -52);
  ctx.lineTo(-8, -10);
  ctx.lineTo(-18, 4);
  ctx.lineTo(-24, -18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(21, -50);
  ctx.lineTo(11, -52);
  ctx.lineTo(8, -18);
  ctx.lineTo(18, -6);
  ctx.lineTo(24, -24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Delicate gold pendant necklace
  ctx.strokeStyle = gold;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(2, -46, 8, 0.25, Math.PI - 0.25);
  ctx.stroke();
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(2, -37, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // High-waisted ivory belt + gold rectangular buckle
  ctx.fillStyle = ivoryHi;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.8;
  ctx.fillRect(-15, -3, 31, 8);
  ctx.strokeRect(-15, -3, 31, 8);
  ctx.strokeStyle = gold;
  ctx.lineWidth = 2.4;
  ctx.strokeRect(-2, -3, 11, 8);
  ctx.restore();

  // 7. Front Leg (tailored ivory pants + center crease + low-heel pump scaling on kicks!)
  drawCelLimb(ctx, hipX + 5, hipY, p.frontLeg.kneeX, p.frontLeg.kneeY, 20, ivory, ivoryHi, outline);
  drawCelLimb(ctx, p.frontLeg.kneeX, p.frontLeg.kneeY, p.frontLeg.footX, p.frontLeg.footY, 16, ivory, ivoryHi, outline);

  ctx.save();
  ctx.translate(p.frontLeg.footX, p.frontLeg.footY);
  ctx.scale(p.bootScale, p.bootScale);
  ctx.fillStyle = ivoryHi;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-10, -5);
  ctx.lineTo(20, 2);
  ctx.lineTo(18, 7);
  ctx.lineTo(-10, 7);
  ctx.lineTo(-10, 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Low heel detail
  ctx.fillStyle = '#b69c7f';
  ctx.fillRect(-10, 3, 5, 5);
  ctx.restore();

  // 8. Anime Head + Long Auburn Wavy Hair + Amber Eyes + Gold Hoop + Kitsune Ears!
  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate(p.bodyLean * 0.35 + p.headTilt);

  // Fox ears in Kitsune awakened mode!
  if (transformed) {
    ctx.save();
    for (const [ex, rot] of [[-12, -0.32], [8, 0.25]]) {
      ctx.save();
      ctx.translate(ex, -16);
      ctx.rotate(rot + Math.sin(f.animTime * 9 + ex) * 0.04);
      ctx.fillStyle = hairMain;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-10, 4);
      ctx.lineTo(0, -30);
      ctx.lineTo(10, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Cream-white inner ear fluff
      ctx.fillStyle = '#fff7ed';
      ctx.beginPath();
      ctx.moveTo(-5, 2);
      ctx.lineTo(0, -18);
      ctx.lineTo(5, 2);
      ctx.closePath();
      ctx.fill();
      // Flame tip accent
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(0, -29, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // Slender neck
  ctx.fillStyle = skinShade;
  ctx.fillRect(-5, 11, 11, 13);
  ctx.fillStyle = skin;
  ctx.fillRect(0, 11, 6, 13);

  // Refined anime face silhouette
  ctx.fillStyle = skin;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-14, -14);
  ctx.lineTo(14, -12);
  ctx.lineTo(16, 4);
  ctx.lineTo(6, 17);
  ctx.lineTo(-5, 17);
  ctx.lineTo(-14, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Confident subtle mouth line
  ctx.strokeStyle = '#9a5b4a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(4, 10);
  ctx.quadraticCurveTo(9, 11.5, 12, 9);
  ctx.stroke();

  // Gold hoop earring
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(-6, 5, 4.2, 0, Math.PI * 2);
  ctx.stroke();

  // Determined amber anime eye
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(8.5, -1.5, 4.8, 3.0, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = transformed ? '#fb923c' : '#b45309';
  ctx.shadowColor = '#f59e0b';
  ctx.shadowBlur = transformed ? 14 : 5;
  ctx.beginPath();
  ctx.ellipse(9.5, -1.5, 3.0, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(10.5, -2.5, 1.1, 0, Math.PI * 2);
  ctx.fill();
  // Upper lash line
  ctx.strokeStyle = '#2d1510';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(3.5, -3.5);
  ctx.quadraticCurveTo(9, -5.2, 13.5, -2.2);
  ctx.stroke();

  // Front auburn wavy hair sweep & volume
  ctx.fillStyle = hairMain;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-16, 4);
  ctx.quadraticCurveTo(-20, -18, -4, -25);
  ctx.quadraticCurveTo(14, -28, 20, -12);
  ctx.quadraticCurveTo(16, -2, 14, 16);
  ctx.quadraticCurveTo(10, 4, 8, -9);
  ctx.quadraticCurveTo(0, -15, -6, -8);
  ctx.quadraticCurveTo(-12, 8, -16, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Copper hair shine highlight band
  ctx.fillStyle = hairHi;
  ctx.beginPath();
  ctx.moveTo(-10, -16);
  ctx.quadraticCurveTo(2, -23, 13, -15);
  ctx.lineTo(10, -11);
  ctx.quadraticCurveTo(1, -17, -9, -12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 9. Front Arm (ivory silk sleeve + hand + gold watch + fire palm glow!)
  drawCelLimb(ctx, shoulderX + 5, shoulderY + 6, p.frontArm.elbowX, p.frontArm.elbowY, 14, ivory, ivoryHi, outline);
  drawCelLimb(ctx, p.frontArm.elbowX, p.frontArm.elbowY, p.frontArm.handX, p.frontArm.handY, 11.5, skin, '#fff3e8', outline);

  ctx.save();
  ctx.translate(p.frontArm.handX, p.frontArm.handY);
  ctx.scale(p.fistScale, p.fistScale);
  ctx.fillStyle = skin;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, 8.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Fiery energy glow on palm during attacks or Kitsune mode
  if ((transformed || f.attackKind === 'a' || f.attackKind === 'b') && !isGhost) {
    ctx.globalCompositeOperation = 'lighter';
    const r = f.attackKind === 'b' ? 24 : f.attackKind === 'a' ? 16 : 14;
    const fg = ctx.createRadialGradient(0, 0, 2, 0, 0, r);
    fg.addColorStop(0, '#fff7ed');
    fg.addColorStop(0.42, 'rgba(251, 191, 36, 0.85)');
    fg.addColorStop(0.75, 'rgba(234, 88, 12, 0.6)');
    fg.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 10. Distinct Fiery Attack Arcs for A, B, C, D!
  if (!isGhost && f.attackKind) {
    const spec = ATTACK_DATA[f.id][f.attackKind];
    if (f.actionTime >= spec.startup * 0.85 && f.actionTime <= spec.startup + spec.active + 0.07) {
      if (f.attackKind === 'a') {
        // Small fiery palm spark burst
        drawSlashArc(ctx, 50, -124, 38, -0.58, 0.58, 11, '#fef08a', '#ea580c', 0.86);
      } else if (f.attackKind === 'b') {
        // Crimson & gold flame cross punch!
        drawSlashArc(ctx, 38, -112, transformed ? 104 : 88, -1.35, 0.72, transformed ? 30 : 24, '#fef08a', '#dc2626', 0.98);
        drawSlashArc(ctx, 30, -114, transformed ? 82 : 68, -1.15, 0.55, 14, '#fff7ed', '#f97316', 0.88);
      } else if (f.attackKind === 'c') {
        // Agile low kick ember trail
        drawSlashArc(ctx, 42, -26, 56, -0.35, 0.62, 12, '#fde047', '#dc2626', 0.84);
      } else if (f.attackKind === 'd') {
        // Blazing high spinning kitsune flame arc!
        drawSlashArc(ctx, 34, -98, transformed ? 108 : 94, -1.22, 0.72, transformed ? 32 : 26, '#fef08a', '#dc2626', 0.98);
        drawSlashArc(ctx, 28, -98, 78, -0.95, 0.58, 13, transformed ? '#bae6fd' : '#ffffff', '#f97316', 0.86);
      }
    }
  }
}

export function renderFighter(ctx: CanvasRenderingContext2D, f: FighterState, groundY: number): void {
  // Afterimage ghost trails (dash & transformed movement/attacks)
  for (const ghost of f.afterimages) {
    ctx.save();
    ctx.globalAlpha = ghost.alpha;
    ctx.translate(ghost.x, ghost.y);
    ctx.scale(ghost.facing * FIGHTER_SCALE, FIGHTER_SCALE);
    const ghostPose = computePose({
      ...f,
      action: ghost.action,
      actionTime: ghost.actionTime,
      attackKind: ghost.attackKind,
      transformed: ghost.transformed,
    });
    if (f.id === 'nightfall') {
      drawNightfall(ctx, { ...f, transformed: ghost.transformed }, ghostPose, true);
    } else if (f.id === 'scarlet') {
      drawScarlet(ctx, { ...f, transformed: ghost.transformed }, ghostPose, true);
    } else {
      drawDaybreak(ctx, { ...f, transformed: ghost.transformed }, ghostPose, true);
    }
    ctx.restore();
  }

  // Ground Shadow
  drawGroundShadow(ctx, f.x, groundY, f.y, f.transformed);

  // Larger scaled anime fighter body!
  ctx.save();
  ctx.translate(f.x, f.y);
  const scaleX = f.facing * FIGHTER_SCALE * (1 + f.landingSquash * 0.12);
  const scaleY = FIGHTER_SCALE * (1 - f.landingSquash * 0.12);
  ctx.scale(scaleX, scaleY);

  if (f.transformed) {
    ctx.save();
    const r = f.id === 'scarlet' ? 54 + Math.sin(f.animTime * 10) * 9 : 48 + Math.sin(f.animTime * 9) * 8;
    ctx.strokeStyle =
      f.id === 'nightfall'
        ? 'rgba(255, 50, 75, 0.75)'
        : f.id === 'scarlet'
        ? 'rgba(249, 115, 22, 0.85)'
        : 'rgba(253, 224, 71, 0.85)';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(0, -2, r, 11, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const pose = computePose(f);
  if (f.id === 'nightfall') {
    drawNightfall(ctx, f, pose, false);
  } else if (f.id === 'scarlet') {
    drawScarlet(ctx, f, pose, false);
  } else {
    drawDaybreak(ctx, f, pose, false);
  }

  // Hexagonal guard shield flash
  if (f.guardFlash > 0 || f.blocking) {
    ctx.save();
    const a = f.guardFlash > 0 ? Math.min(0.92, f.guardFlash * 4.5) : 0.3;
    const gx = 40;
    const gy = f.crouching ? -72 : -112;
    ctx.strokeStyle =
      f.id === 'nightfall'
        ? `rgba(248, 113, 113, ${a})`
        : f.id === 'scarlet'
        ? `rgba(251, 146, 60, ${a})`
        : `rgba(56, 189, 248, ${a})`;
    ctx.fillStyle =
      f.id === 'nightfall'
        ? `rgba(248, 113, 113, ${a * 0.22})`
        : f.id === 'scarlet'
        ? `rgba(251, 146, 60, ${a * 0.24})`
        : `rgba(56, 189, 248, ${a * 0.25})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(gx - 8, gy - 34);
    ctx.lineTo(gx + 15, gy - 16);
    ctx.lineTo(gx + 15, gy + 16);
    ctx.lineTo(gx - 8, gy + 34);
    ctx.lineTo(gx - 18, gy + 16);
    ctx.lineTo(gx - 18, gy - 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}
