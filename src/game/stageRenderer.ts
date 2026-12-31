import { GROUND_Y, WORLD_HEIGHT, WORLD_WIDTH, FighterId } from './types';

interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  side: 'left' | 'right';
}

const motes: AmbientMote[] = [];
for (let i = 0; i < 42; i++) {
  const side = i < 21 ? 'left' : 'right';
  motes.push({
    x: side === 'left' ? Math.random() * (WORLD_WIDTH * 0.62) : WORLD_WIDTH * 0.38 + Math.random() * (WORLD_WIDTH * 0.62),
    y: Math.random() * (GROUND_Y - 10),
    vx: side === 'left' ? -8 + Math.random() * 18 : -16 + Math.random() * 12,
    vy: side === 'left' ? -(16 + Math.random() * 28) : 10 + Math.random() * 18,
    size: 2 + Math.random() * 3.5,
    phase: Math.random() * Math.PI * 2,
    side,
  });
}

function drawMarbleColumn(
  ctx: CanvasRenderingContext2D,
  x: number,
  topY: number,
  bottomY: number,
  w: number,
  broken: boolean,
  alpha: number
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  const h = bottomY - topY;
  const grad = ctx.createLinearGradient(x - w / 2, topY, x + w / 2, topY);
  grad.addColorStop(0, '#5a5042');
  grad.addColorStop(0.28, '#d4c3a1');
  grad.addColorStop(0.55, '#ede2c8');
  grad.addColorStop(0.82, '#9a8970');
  grad.addColorStop(1, '#3b3329');

  ctx.fillStyle = grad;
  ctx.beginPath();
  if (broken) {
    ctx.moveTo(x - w / 2, bottomY);
    ctx.lineTo(x - w / 2, topY + 26);
    ctx.lineTo(x - w * 0.2, topY + 8);
    ctx.lineTo(x + w * 0.1, topY + 34);
    ctx.lineTo(x + w * 0.38, topY + 12);
    ctx.lineTo(x + w / 2, topY + 24);
    ctx.lineTo(x + w / 2, bottomY);
  } else {
    ctx.rect(x - w / 2, topY, w, h);
  }
  ctx.closePath();
  ctx.fill();

  // Vertical fluting lines
  ctx.strokeStyle = 'rgba(42, 34, 24, 0.28)';
  ctx.lineWidth = 1.5;
  for (let i = -2; i <= 2; i++) {
    const fx = x + (i * w) / 7;
    const fTop = broken ? topY + 28 + Math.abs(i) * 4 : topY + 12;
    ctx.beginPath();
    ctx.moveTo(fx, fTop);
    ctx.lineTo(fx, bottomY - 12);
    ctx.stroke();
  }

  // Capital if not broken
  if (!broken) {
    ctx.fillStyle = '#d8c7a3';
    ctx.fillRect(x - w * 0.68, topY - 14, w * 1.36, 15);
    ctx.fillStyle = '#8b795f';
    ctx.fillRect(x - w * 0.58, topY + 1, w * 1.16, 7);
  }

  // Base plinth
  ctx.fillStyle = '#8f7e64';
  ctx.fillRect(x - w * 0.62, bottomY - 16, w * 1.24, 16);
  ctx.fillStyle = '#4f4435';
  ctx.fillRect(x - w * 0.72, bottomY - 6, w * 1.44, 6);
  ctx.restore();
}

function drawFloatingCrystal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  time: number,
  phase: number
): void {
  const bob = Math.sin(time * 1.7 + phase) * 9;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(scale, scale);

  // Outer aura
  const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, 46);
  aura.addColorStop(0, 'rgba(255, 244, 196, 0.55)');
  aura.addColorStop(0.45, 'rgba(56, 189, 248, 0.22)');
  aura.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, 46, 0, Math.PI * 2);
  ctx.fill();

  // Diamond body
  ctx.beginPath();
  ctx.moveTo(0, -34);
  ctx.lineTo(14, -4);
  ctx.lineTo(0, 34);
  ctx.lineTo(-14, -4);
  ctx.closePath();
  const bodyGrad = ctx.createLinearGradient(-14, -34, 14, 34);
  bodyGrad.addColorStop(0, '#fffdf0');
  bodyGrad.addColorStop(0.45, '#fde68a');
  bodyGrad.addColorStop(1, '#7dd3fc');
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Facets
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.beginPath();
  ctx.moveTo(0, -34);
  ctx.lineTo(14, -4);
  ctx.lineTo(0, 4);
  ctx.lineTo(-5, -8);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, -34);
  ctx.lineTo(14, -4);
  ctx.lineTo(0, 34);
  ctx.lineTo(-14, -4);
  ctx.closePath();
  ctx.stroke();

  ctx.restore();
}

export function renderStage(
  ctx: CanvasRenderingContext2D,
  time: number,
  cameraFocusX: number,
  awakeningGlow: { active: boolean; side: FighterId | null; strength: number }
): void {
  const parallax = (cameraFocusX - WORLD_WIDTH / 2) * 0.14;

  // 1. Blended sky gradient: Crimson Night City (left) -> Deep Eclipse -> Celestial Dawn Gold (right)
  const skyGrad = ctx.createLinearGradient(0, 0, WORLD_WIDTH, GROUND_Y);
  skyGrad.addColorStop(0, '#100409');
  skyGrad.addColorStop(0.32, '#2d0b16');
  skyGrad.addColorStop(0.5, '#191426');
  skyGrad.addColorStop(0.72, '#3d3142');
  skyGrad.addColorStop(1, '#6b5333');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, WORLD_WIDTH, GROUND_Y + 20);

  // Subtle vertical atmospheric wash on each half
  const leftMist = ctx.createRadialGradient(WORLD_WIDTH * 0.16 - parallax * 0.4, GROUND_Y - 120, 40, WORLD_WIDTH * 0.18, GROUND_Y - 80, 520);
  leftMist.addColorStop(0, 'rgba(220, 38, 38, 0.32)');
  leftMist.addColorStop(0.55, 'rgba(127, 29, 29, 0.14)');
  leftMist.addColorStop(1, 'rgba(15, 5, 10, 0)');
  ctx.fillStyle = leftMist;
  ctx.fillRect(0, 0, WORLD_WIDTH, GROUND_Y);

  const rightRays = ctx.createRadialGradient(WORLD_WIDTH * 0.84 - parallax * 0.4, 80, 30, WORLD_WIDTH * 0.8, 120, 600);
  rightRays.addColorStop(0, 'rgba(253, 224, 71, 0.36)');
  rightRays.addColorStop(0.45, 'rgba(251, 191, 36, 0.16)');
  rightRays.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = rightRays;
  ctx.fillRect(0, 0, WORLD_WIDTH, GROUND_Y);

  // Stars on left dark half
  ctx.save();
  for (let i = 0; i < 42; i++) {
    const sx = ((i * 97.3) % (WORLD_WIDTH * 0.7)) - parallax * 0.15;
    const sy = (i * 53.7) % (GROUND_Y * 0.56);
    const twinkle = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(time * 2.1 + i * 1.7));
    ctx.fillStyle = i % 5 === 0 ? `rgba(254, 202, 202, ${twinkle})` : `rgba(226, 232, 240, ${twinkle * 0.7})`;
    ctx.fillRect(sx, sy, i % 6 === 0 ? 2.5 : 1.5, i % 6 === 0 ? 2.5 : 1.5);
  }
  ctx.restore();

  // Diagonal celestial sunbeams (right side)
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 4; i++) {
    const rx = WORLD_WIDTH * (0.64 + i * 0.095) - parallax * 0.3;
    const rayGrad = ctx.createLinearGradient(rx + 120, 0, rx - 180, GROUND_Y);
    rayGrad.addColorStop(0, `rgba(254, 243, 199, ${0.14 - i * 0.015})`);
    rayGrad.addColorStop(1, 'rgba(254, 243, 199, 0)');
    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.moveTo(rx + 90, 0);
    ctx.lineTo(rx + 190, 0);
    ctx.lineTo(rx - 90, GROUND_Y);
    ctx.lineTo(rx - 220, GROUND_Y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 2. Center Solar/Lunar ECLIPSE
  const ecX = WORLD_WIDTH * 0.5 - parallax * 0.22;
  const ecY = 198;
  ctx.save();
  const corona = ctx.createRadialGradient(ecX, ecY, 52, ecX, ecY, 210);
  corona.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
  corona.addColorStop(0.26, 'rgba(251, 191, 36, 0.34)');
  corona.addColorStop(0.55, 'rgba(220, 38, 38, 0.16)');
  corona.addColorStop(1, 'rgba(15, 10, 25, 0)');
  ctx.fillStyle = corona;
  ctx.beginPath();
  ctx.arc(ecX, ecY, 210, 0, Math.PI * 2);
  ctx.fill();

  // Split eclipse ring
  ctx.lineWidth = 4;
  const ringGrad = ctx.createLinearGradient(ecX - 78, ecY, ecX + 78, ecY);
  ringGrad.addColorStop(0, '#ff3b5c');
  ringGrad.addColorStop(0.5, '#f8fafc');
  ringGrad.addColorStop(1, '#fde047');
  ctx.strokeStyle = ringGrad;
  ctx.beginPath();
  ctx.arc(ecX, ecY, 74 + Math.sin(time * 1.4) * 1.5, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#07060d';
  ctx.beginPath();
  ctx.arc(ecX, ecY, 72, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 3. Distant silhouettes — Night City skyscrapers (left)
  ctx.save();
  const buildings = [
    { x: -30, w: 96, h: 390, windows: true },
    { x: 58, w: 72, h: 320, windows: true },
    { x: 120, w: 112, h: 430, windows: true },
    { x: 224, w: 68, h: 270, windows: false },
    { x: 282, w: 92, h: 345, windows: true },
    { x: 368, w: 76, h: 235, windows: true },
    { x: 438, w: 58, h: 175, windows: false },
  ];
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    const bx = b.x - parallax * 0.45;
    const by = GROUND_Y - b.h;
    ctx.fillStyle = i % 2 === 0 ? '#0d0912' : '#160d18';
    ctx.fillRect(bx, by, b.w, b.h);

    // Subtle red rim light facing center/left
    ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
    ctx.fillRect(bx + b.w - 3, by, 3, b.h);

    if (b.windows) {
      for (let wy = by + 22; wy < GROUND_Y - 35; wy += 20) {
        for (let wx = bx + 10; wx < bx + b.w - 14; wx += 14) {
          const seed = (wx * 13 + wy * 7 + i * 29) % 19;
          if (seed < 4) {
            ctx.fillStyle = seed === 0 ? 'rgba(248, 113, 113, 0.72)' : seed === 1 ? 'rgba(251, 191, 36, 0.35)' : 'rgba(56, 189, 248, 0.38)';
            ctx.fillRect(wx, wy, 7, 10);
          }
        }
      }
    }
  }

  // Far rooftop antenna & glowing red neon bar
  const neonX = 86 - parallax * 0.55;
  ctx.fillStyle = 'rgba(220, 38, 38, 0.85)';
  ctx.fillRect(neonX, GROUND_Y - 260, 44, 6);
  ctx.fillStyle = 'rgba(220, 38, 38, 0.22)';
  ctx.fillRect(neonX - 10, GROUND_Y - 270, 64, 26);

  // Far ruin arches (right side)
  ctx.strokeStyle = 'rgba(230, 210, 175, 0.26)';
  ctx.fillStyle = 'rgba(138, 118, 86, 0.25)';
  for (let i = 0; i < 3; i++) {
    const ax = 820 + i * 138 - parallax * 0.42;
    ctx.fillRect(ax, GROUND_Y - 245, 24, 245);
    ctx.fillRect(ax + 114, GROUND_Y - 245, 24, 245);
    ctx.beginPath();
    ctx.arc(ax + 69, GROUND_Y - 245, 57, Math.PI, 0, false);
    ctx.lineWidth = 18;
    ctx.stroke();
  }
  ctx.restore();

  // 4. Midground Props — Left urban streetlamps & Right marble columns/crystals
  const lampXs = [148, 362];
  for (const lxBase of lampXs) {
    const lx = lxBase - parallax * 0.72;
    ctx.save();
    ctx.fillStyle = '#18141c';
    ctx.fillRect(lx - 4, GROUND_Y - 248, 8, 248);
    ctx.fillRect(lx - 4, GROUND_Y - 248, 38, 6);
    // Lamp glow
    const lGlow = ctx.createRadialGradient(lx + 30, GROUND_Y - 242, 4, lx + 30, GROUND_Y - 242, 115);
    lGlow.addColorStop(0, 'rgba(255, 80, 90, 0.92)');
    lGlow.addColorStop(0.2, 'rgba(220, 38, 38, 0.4)');
    lGlow.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = lGlow;
    ctx.beginPath();
    ctx.arc(lx + 30, GROUND_Y - 242, 115, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fecaca';
    ctx.fillRect(lx + 20, GROUND_Y - 244, 20, 5);
    ctx.restore();
  }

  // Marble amphitheater columns (right side matching Daybreak's image)
  drawMarbleColumn(ctx, 840 - parallax * 0.72, GROUND_Y - 275, GROUND_Y, 38, true, 0.84);
  drawMarbleColumn(ctx, 978 - parallax * 0.72, GROUND_Y - 355, GROUND_Y, 46, false, 0.92);
  drawMarbleColumn(ctx, 1126 - parallax * 0.72, GROUND_Y - 385, GROUND_Y, 52, false, 0.96);

  // Floating celestial crystals
  drawFloatingCrystal(ctx, 908 - parallax * 0.65, 290, 0.68, time, 0.2);
  drawFloatingCrystal(ctx, 1054 - parallax * 0.65, 224, 0.88, time, 1.9);
  drawFloatingCrystal(ctx, 1185 - parallax * 0.65, 315, 0.56, time, 3.4);

  // 5. Ambient particles (left red embers, right golden feathers)
  ctx.save();
  for (const m of motes) {
    const mx = ((m.x + time * m.vx) % WORLD_WIDTH + WORLD_WIDTH) % WORLD_WIDTH;
    const rawY = m.y + time * m.vy;
    const my = ((rawY % (GROUND_Y - 12)) + (GROUND_Y - 12)) % (GROUND_Y - 12);
    if (m.side === 'left') {
      const flick = 0.4 + 0.55 * (0.5 + 0.5 * Math.sin(time * 4.5 + m.phase));
      ctx.fillStyle = `rgba(248, 113, 113, ${flick})`;
      ctx.beginPath();
      ctx.arc(mx - parallax * 0.5, my, m.size * 0.72, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.save();
      ctx.translate(mx - parallax * 0.5 + Math.sin(time * 2 + m.phase) * 14, my);
      ctx.rotate(Math.sin(time * 1.8 + m.phase) * 0.45 - 0.3);
      ctx.fillStyle = 'rgba(255, 248, 220, 0.72)';
      ctx.beginPath();
      ctx.ellipse(0, 0, m.size * 2.1, m.size * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();

  // 6. Awakening dynamic atmosphere darkening & tint
  if (awakeningGlow.active && awakeningGlow.strength > 0.01) {
    ctx.save();
    const isLight = awakeningGlow.side === 'daybreak';
    ctx.fillStyle = isLight
      ? `rgba(24, 18, 8, ${0.28 * awakeningGlow.strength})`
      : `rgba(14, 2, 6, ${0.38 * awakeningGlow.strength})`;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    const wash = ctx.createRadialGradient(
      WORLD_WIDTH / 2,
      GROUND_Y - 130,
      40,
      WORLD_WIDTH / 2,
      GROUND_Y - 130,
      WORLD_WIDTH * 0.65
    );
    wash.addColorStop(0, isLight ? `rgba(253, 224, 71, ${0.14 * awakeningGlow.strength})` : `rgba(220, 38, 38, ${0.18 * awakeningGlow.strength})`);
    wash.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, WORLD_WIDTH, GROUND_Y);
    ctx.restore();
  }

  // 7. Arena Floor — Seamless transition from wet dark asphalt to ancient golden flagstones
  const floorGrad = ctx.createLinearGradient(0, GROUND_Y, WORLD_WIDTH, GROUND_Y);
  floorGrad.addColorStop(0, '#131018');
  floorGrad.addColorStop(0.42, '#1f1924');
  floorGrad.addColorStop(0.56, '#362e29');
  floorGrad.addColorStop(1, '#584b39');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, GROUND_Y, WORLD_WIDTH, WORLD_HEIGHT - GROUND_Y);

  // Perspective floor depth darkening
  const floorDepth = ctx.createLinearGradient(0, GROUND_Y, 0, WORLD_HEIGHT);
  floorDepth.addColorStop(0, 'rgba(255,255,255,0.06)');
  floorDepth.addColorStop(0.18, 'rgba(0,0,0,0)');
  floorDepth.addColorStop(1, 'rgba(4,4,8,0.78)');
  ctx.fillStyle = floorDepth;
  ctx.fillRect(0, GROUND_Y, WORLD_WIDTH, WORLD_HEIGHT - GROUND_Y);

  // Perspective stone slab lines
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 240, 210, 0.14)';
  ctx.lineWidth = 1.5;
  for (let row = 0; row < 4; row++) {
    const ry = GROUND_Y + 14 + row * row * 12 + row * 12;
    ctx.beginPath();
    ctx.moveTo(0, ry);
    ctx.lineTo(WORLD_WIDTH, ry);
    ctx.stroke();
  }
  const vanishX = WORLD_WIDTH * 0.5 - parallax * 0.8;
  for (let i = -9; i <= 9; i++) {
    const topX = vanishX + i * 74;
    const botX = vanishX + i * 165;
    ctx.strokeStyle = i < 0 ? 'rgba(239, 68, 68, 0.14)' : 'rgba(253, 224, 71, 0.16)';
    ctx.beginPath();
    ctx.moveTo(topX, GROUND_Y);
    ctx.lineTo(botX, WORLD_HEIGHT);
    ctx.stroke();
  }
  ctx.restore();

  // Floor horizon luminous seam line (subtle crimson-to-gold energy split)
  const seamGrad = ctx.createLinearGradient(0, GROUND_Y, WORLD_WIDTH, GROUND_Y);
  seamGrad.addColorStop(0, 'rgba(220, 38, 38, 0.65)');
  seamGrad.addColorStop(0.45, 'rgba(248, 113, 113, 0.25)');
  seamGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.5)');
  seamGrad.addColorStop(0.55, 'rgba(56, 189, 248, 0.35)');
  seamGrad.addColorStop(1, 'rgba(251, 191, 36, 0.72)');
  ctx.fillStyle = seamGrad;
  ctx.fillRect(0, GROUND_Y - 1, WORLD_WIDTH, 3);
}
