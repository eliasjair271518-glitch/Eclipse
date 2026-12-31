import { GROUND_Y, Projectile, UltimateSequence, WORLD_HEIGHT, WORLD_WIDTH } from './types';

export function renderProjectile(ctx: CanvasRenderingContext2D, proj: Projectile, time: number): void {
  ctx.save();
  ctx.translate(proj.x, proj.y);
  ctx.scale(proj.facing * 1.22, 1.22);

  if (proj.fighterId === 'nightfall') {
    // Tajo Sombrío — dark-crimson crescent slash wave
    const size = proj.transformed ? 54 : 42;
    const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, size * 1.45);
    glow.addColorStop(0, 'rgba(255, 50, 80, 0.92)');
    glow.addColorStop(0.5, 'rgba(127, 29, 29, 0.45)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, size * 1.45, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#090306';
    ctx.strokeStyle = '#ff2e4c';
    ctx.lineWidth = proj.transformed ? 5 : 3.5;
    ctx.beginPath();
    ctx.arc(-10, 0, size, -1.25, 1.25);
    ctx.quadraticCurveTo(6, 0, -10 + Math.cos(-1.25) * size, Math.sin(-1.25) * size);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#fecdd3';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(-2, 0, size * 0.78, -0.95, 0.95);
    ctx.stroke();
  } else if (proj.fighterId === 'daybreak') {
    // Lanza Solar — piercing white-golden solar javelin beam
    const pulse = Math.sin(time * 28) * 3;
    const len = proj.transformed ? 112 : 90;
    const halfH = proj.transformed ? 24 : 18;

    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, len * 0.95);
    glow.addColorStop(0, 'rgba(255,255,255,0.95)');
    glow.addColorStop(0.35, 'rgba(253, 224, 71, 0.62)');
    glow.addColorStop(0.7, 'rgba(56, 189, 248, 0.3)');
    glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(0, 0, len * 1.08, halfH * 2, 0, 0, Math.PI * 2);
    ctx.fill();

    const grad = ctx.createLinearGradient(-len, 0, len, 0);
    grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
    grad.addColorStop(0.4, '#38bdf8');
    grad.addColorStop(0.78, '#fde047');
    grad.addColorStop(1, '#ffffff');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(len * 0.75, 0);
    ctx.lineTo(0, -(halfH + pulse * 0.4));
    ctx.lineTo(-len, 0);
    ctx.lineTo(0, halfH + pulse * 0.4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(len * 0.62, 0);
    ctx.lineTo(0, -halfH * 0.38);
    ctx.lineTo(-len * 0.55, 0);
    ctx.lineTo(0, halfH * 0.38);
    ctx.closePath();
    ctx.fill();
  } else {
    // Bola Kitsunebi — swirling crimson fireball sphere with golden/blue mystical core
    const r = proj.transformed ? 38 : 30;
    const pulse = Math.sin(time * 24) * 3.5;

    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, r * 2.1);
    glow.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    glow.addColorStop(0.28, 'rgba(186, 230, 253, 0.85)');
    glow.addColorStop(0.55, 'rgba(249, 115, 22, 0.65)');
    glow.addColorStop(0.82, 'rgba(220, 38, 38, 0.25)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 2.1 + pulse, 0, Math.PI * 2);
    ctx.fill();

    // Swept flame tail
    const tailGrad = ctx.createLinearGradient(-r * 2.6, 0, r * 0.6, 0);
    tailGrad.addColorStop(0, 'rgba(220, 38, 38, 0)');
    tailGrad.addColorStop(0.5, 'rgba(234, 88, 12, 0.8)');
    tailGrad.addColorStop(1, '#fef08a');
    ctx.fillStyle = tailGrad;
    ctx.beginPath();
    ctx.moveTo(r * 0.6, 0);
    ctx.quadraticCurveTo(-r * 0.4, -r * 1.1, -r * 2.6, Math.sin(time * 28) * 10);
    ctx.quadraticCurveTo(-r * 0.4, r * 1.1, r * 0.6, 0);
    ctx.closePath();
    ctx.fill();

    // Core sphere
    const core = ctx.createRadialGradient(4, 0, 2, 0, 0, r);
    core.addColorStop(0, '#ffffff');
    core.addColorStop(0.32, '#bae6fd');
    core.addColorStop(0.66, '#fbbf24');
    core.addColorStop(1, '#dc2626');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.92 + pulse * 0.3, 0, Math.PI * 2);
    ctx.fill();

    // Orbiting spark arcs
    ctx.strokeStyle = 'rgba(255, 251, 235, 0.85)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.18, time * 8, time * 8 + 1.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.18, time * 8 + Math.PI, time * 8 + Math.PI + 1.4);
    ctx.stroke();
  }

  ctx.restore();
}

export function renderUltimateBackdrop(ctx: CanvasRenderingContext2D, ult: UltimateSequence, time: number): void {
  if (!ult.active) return;
  const fadeIn = Math.min(1, ult.timer / 0.14);
  const fadeOut = Math.max(0, Math.min(1, (ult.duration - ult.timer) / 0.28));
  const a = fadeIn * fadeOut;

  ctx.save();
  if (ult.fighterId === 'nightfall') {
    // Eclipse Total: Dark abyss + colossal glowing crimson eclipse!
    ctx.fillStyle = `rgba(8, 2, 6, ${0.78 * a})`;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    const ex = WORLD_WIDTH * 0.5;
    const ey = WORLD_HEIGHT * 0.4;
    const r = 165 + Math.sin(time * 9) * 6;
    const halo = ctx.createRadialGradient(ex, ey, r * 0.82, ex, ey, r * 2.15);
    halo.addColorStop(0, `rgba(255, 30, 60, ${0.95 * a})`);
    halo.addColorStop(0.28, `rgba(185, 28, 28, ${0.48 * a})`);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(ex, ey, r * 2.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(255, 90, 110, ${0.96 * a})`;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(ex, ey, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = `rgba(5, 2, 6, ${0.94 * a})`;
    ctx.beginPath();
    ctx.arc(ex, ey, r - 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (ult.fighterId === 'daybreak') {
    // Juicio Celestial: Dramatic dark-gold sky illumination!
    ctx.fillStyle = `rgba(20, 14, 4, ${0.58 * a})`;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    const skyGlow = ctx.createRadialGradient(ult.targetX, 40, 30, ult.targetX, 200, 680);
    skyGlow.addColorStop(0, `rgba(254, 249, 195, ${0.62 * a})`);
    skyGlow.addColorStop(0.42, `rgba(251, 191, 36, ${0.32 * a})`);
    skyGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = skyGlow;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  } else {
    // Danza de las Nueve Colas: Deep crimson backdrop + colossal fan of 9 spectral flame tails!
    ctx.fillStyle = `rgba(24, 5, 4, ${0.68 * a})`;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    const cx = WORLD_WIDTH * 0.5;
    const cy = GROUND_Y - 120;
    const fanAngles = [-1.42, -1.12, -0.82, -0.52, -0.22, 0.08, 0.38, 0.68, 0.98];
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 9; i++) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(fanAngles[i] - Math.PI * 0.3 + Math.sin(time * 6 + i) * 0.04);
      const grad = ctx.createLinearGradient(0, 0, 0, -460);
      grad.addColorStop(0, `rgba(220, 38, 38, ${0.72 * a})`);
      grad.addColorStop(0.55, `rgba(251, 146, 60, ${0.56 * a})`);
      grad.addColorStop(0.85, i % 3 === 1 ? `rgba(186, 230, 253, ${0.58 * a})` : `rgba(254, 240, 138, ${0.6 * a})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-56, -240, 0, -460);
      ctx.quadraticCurveTo(56, -240, 0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  ctx.restore();
}

export function renderUltimateForeground(ctx: CanvasRenderingContext2D, ult: UltimateSequence): void {
  if (!ult.active && ult.slashMarks.length === 0 && ult.pillars.length === 0) return;

  // Sky-to-ground Light Swords / Flame Pillars
  for (const pil of ult.pillars) {
    const ratio = pil.life / pil.maxLife;
    const alpha = ratio < 0.15 ? ratio / 0.15 : 1 - (ratio - 0.15) / 0.85;
    const w = pil.width * (ratio < 0.12 ? 0.4 + (ratio / 0.12) * 0.6 : 1 - ratio * 0.35);

    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.globalCompositeOperation = 'lighter';

    const grad = ctx.createLinearGradient(pil.x - w, 0, pil.x + w, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.28, pil.colorB);
    grad.addColorStop(0.5, '#ffffff');
    grad.addColorStop(0.72, pil.colorB);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(pil.x - w, 0, w * 2, GROUND_Y + 14);

    // Inner bright pillar core
    ctx.fillStyle = pil.colorA;
    ctx.fillRect(pil.x - w * 0.32, 0, w * 0.64, GROUND_Y + 8);

    // Giant falling sword hilt silhouette for Daybreak's Juicio Celestial
    if (pil.isSword) {
      const swordY = Math.min(GROUND_Y - 120, -140 + Math.min(1, ratio * 3.8) * (GROUND_Y - 40));
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.fillRect(pil.x - 58, swordY - 12, 116, 22);
      ctx.strokeRect(pil.x - 58, swordY - 12, 116, 22);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(pil.x, swordY - 16);
      ctx.lineTo(pil.x + 14, swordY);
      ctx.lineTo(pil.x, swordY + 16);
      ctx.lineTo(pil.x - 14, swordY);
      ctx.closePath();
      ctx.fill();
    }

    // Impact ring on the arena floor
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = pil.colorA;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(pil.x, GROUND_Y, w * 1.45, 22, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  // Nightfall Eclipse Total razor-sharp crisscross slash marks!
  for (const s of ult.slashMarks) {
    const a = Math.max(0, s.life * 2.6);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.globalAlpha = Math.min(1, a);
    ctx.globalCompositeOperation = 'lighter';

    ctx.fillStyle = '#ff1e42';
    ctx.beginPath();
    ctx.moveTo(-s.length, 0);
    ctx.quadraticCurveTo(0, -14 * Math.min(1, s.life * 2), s.length, 0);
    ctx.quadraticCurveTo(0, 14 * Math.min(1, s.life * 2), -s.length, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-s.length * 0.85, 0);
    ctx.quadraticCurveTo(0, -4.5 * Math.min(1, s.life * 2), s.length * 0.85, 0);
    ctx.quadraticCurveTo(0, 4.5 * Math.min(1, s.life * 2), -s.length * 0.85, 0);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}
