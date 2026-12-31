import { FighterId, GROUND_Y, WORLD_HEIGHT, WORLD_WIDTH } from './types';

interface AshParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  ember: boolean;
}

const ashParticles: AshParticle[] = [];
for (let i = 0; i < 48; i++) {
  ashParticles.push({
    x: Math.random() * WORLD_WIDTH,
    y: Math.random() * GROUND_Y,
    vx: -28 + Math.random() * 22,
    vy: i % 3 === 0 ? -(22 + Math.random() * 34) : 14 + Math.random() * 26,
    size: 1.8 + Math.random() * 3.4,
    phase: Math.random() * Math.PI * 2,
    ember: i % 3 === 0,
  });
}

function drawBrokenPillar(
  ctx: CanvasRenderingContext2D,
  x: number,
  topY: number,
  bottomY: number,
  w: number,
  tilt: number,
  cracksSeed: number
): void {
  ctx.save();
  ctx.translate(x, bottomY);
  ctx.rotate(tilt);

  const h = bottomY - topY;
  const grad = ctx.createLinearGradient(-w / 2, -h, w / 2, 0);
  grad.addColorStop(0, '#2a2220');
  grad.addColorStop(0.35, '#59483e');
  grad.addColorStop(0.68, '#7a6354');
  grad.addColorStop(1, '#261e1c');

  ctx.fillStyle = grad;
  ctx.strokeStyle = '#141010';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-w / 2, 0);
  ctx.lineTo(-w / 2, -h + 26);
  ctx.lineTo(-w * 0.24, -h + 4);
  ctx.lineTo(w * 0.04, -h + 34);
  ctx.lineTo(w * 0.28, -h + 10);
  ctx.lineTo(w / 2, -h + 28);
  ctx.lineTo(w / 2, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Warm dusk rim highlight facing arena center
  ctx.fillStyle = 'rgba(251, 146, 60, 0.28)';
  ctx.fillRect(w / 2 - 5, -h + 30, 4, h - 30);

  // Fluting lines
  ctx.strokeStyle = 'rgba(18, 12, 12, 0.38)';
  ctx.lineWidth = 1.6;
  for (let i = -1; i <= 1; i++) {
    const fx = (i * w) / 4.2;
    ctx.beginPath();
    ctx.moveTo(fx, -h + 36);
    ctx.lineTo(fx, -12);
    ctx.stroke();
  }

  // Jagged diagonal crack
  const cy = -h * (0.35 + (cracksSeed % 3) * 0.14);
  ctx.strokeStyle = '#140f0e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-w * 0.42, cy - 12);
  ctx.lineTo(-w * 0.12, cy + 4);
  ctx.lineTo(w * 0.16, cy - 6);
  ctx.lineTo(w * 0.38, cy + 16);
  ctx.stroke();

  // Cracked stone base plinth
  ctx.fillStyle = '#3b302b';
  ctx.fillRect(-w * 0.62, -16, w * 1.24, 16);
  ctx.strokeRect(-w * 0.62, -16, w * 1.24, 16);

  ctx.restore();
}

function drawRubbleMound(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  flip: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * flip, scale);

  const chunks = [
    { pts: [[-58, 0], [-42, -26], [-12, -32], [14, -18], [46, 0]], fill: '#2c2422' },
    { pts: [[-26, 0], [-18, -42], [16, -48], [38, -22], [54, 0]], fill: '#3d312c' },
    { pts: [[18, 0], [32, -22], [56, -16], [70, 0]], fill: '#221c1b' },
  ];

  for (const c of chunks) {
    ctx.fillStyle = c.fill;
    ctx.strokeStyle = '#120e0d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    c.pts.forEach(([px, py], idx) => {
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Rim highlight on top edge
    ctx.strokeStyle = 'rgba(253, 186, 116, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(c.pts[1][0], c.pts[1][1]);
    ctx.lineTo(c.pts[2][0], c.pts[2][1]);
    ctx.stroke();
  }

  ctx.restore();
}

function drawTornBanner(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  h: number,
  color: string,
  trim: string,
  time: number,
  phase: number
): void {
  const sway1 = Math.sin(time * 2.7 + phase) * 14;
  const sway2 = Math.sin(time * 3.5 + phase + 0.8) * 24;

  ctx.save();
  // Bent iron pole
  ctx.strokeStyle = '#292524';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, y + 60);
  ctx.lineTo(x + 6, y - h);
  ctx.stroke();

  // Crossbar
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 12, y - h + 6);
  ctx.lineTo(x + 28, y - h + 10);
  ctx.stroke();

  // Fluttering tattered fabric
  ctx.fillStyle = color;
  ctx.strokeStyle = '#120d0d';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x - 8, y - h + 8);
  ctx.lineTo(x + 24, y - h + 11);
  ctx.quadraticCurveTo(x + 26 + sway1, y - h + 58, x + 22 + sway2, y - h + 108);
  ctx.lineTo(x + 12 + sway2 * 0.9, y - h + 92);
  ctx.lineTo(x + 4 + sway2 * 1.05, y - h + 118);
  ctx.lineTo(x - 6 + sway1, y - h + 84);
  ctx.quadraticCurveTo(x - 10 + sway1 * 0.5, y - h + 46, x - 8, y - h + 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Trim stripe
  ctx.strokeStyle = trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 8, y - h + 12);
  ctx.quadraticCurveTo(x + 10 + sway1, y - h + 52, x + 8 + sway2 * 0.85, y - h + 88);
  ctx.stroke();
  ctx.restore();
}

export function renderStage(
  ctx: CanvasRenderingContext2D,
  time: number,
  cameraFocusX: number,
  awakeningGlow: { active: boolean; side: FighterId | null; strength: number }
): void {
  const p = (cameraFocusX - WORLD_WIDTH / 2) * 0.14;

  // 1. Stormy fiery twilight sky above the destroyed combat arena
  const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  skyGrad.addColorStop(0, '#100c18');
  skyGrad.addColorStop(0.28, '#261a24');
  skyGrad.addColorStop(0.58, '#542c24');
  skyGrad.addColorStop(0.84, '#9a4629');
  skyGrad.addColorStop(1, '#d97736');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, WORLD_WIDTH, GROUND_Y + 20);

  // Glowing horizon battle haze
  const hazeGrad = ctx.createRadialGradient(WORLD_WIDTH * 0.5 - p * 0.25, GROUND_Y - 60, 40, WORLD_WIDTH * 0.5 - p * 0.25, GROUND_Y - 40, 680);
  hazeGrad.addColorStop(0, 'rgba(253, 186, 116, 0.52)');
  hazeGrad.addColorStop(0.45, 'rgba(220, 38, 38, 0.22)');
  hazeGrad.addColorStop(1, 'rgba(15, 10, 18, 0)');
  ctx.fillStyle = hazeGrad;
  ctx.fillRect(0, 0, WORLD_WIDTH, GROUND_Y);

  // Drifting smoky storm clouds
  ctx.save();
  const clouds = [
    { x: 180, y: 120, rx: 240, ry: 46, spd: 9, a: 0.48 },
    { x: 640, y: 95, rx: 310, ry: 54, spd: 12, a: 0.42 },
    { x: 1080, y: 145, rx: 260, ry: 48, spd: 8, a: 0.46 },
    { x: 420, y: 210, rx: 220, ry: 34, spd: 15, a: 0.3 },
    { x: 890, y: 230, rx: 240, ry: 38, spd: 11, a: 0.32 },
  ];
  for (const c of clouds) {
    const cx = ((c.x + time * c.spd) % (WORLD_WIDTH + 520)) - 260 - p * 0.2;
    const cg = ctx.createRadialGradient(cx, c.y, 12, cx, c.y, c.rx);
    cg.addColorStop(0, `rgba(28, 19, 24, ${c.a})`);
    cg.addColorStop(0.65, `rgba(42, 24, 24, ${c.a * 0.55})`);
    cg.addColorStop(1, 'rgba(42, 24, 24, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(cx, c.y, c.rx, c.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Volumetric sun/fire shafts piercing through the breached colosseum gap
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 3; i++) {
    const rx = WORLD_WIDTH * (0.34 + i * 0.16) - p * 0.25;
    const beam = ctx.createLinearGradient(rx - 40, 0, rx + 80, GROUND_Y);
    beam.addColorStop(0, `rgba(254, 215, 170, ${0.14 - i * 0.02})`);
    beam.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(rx - 45, 0);
    ctx.lineTo(rx + 65, 0);
    ctx.lineTo(rx + 210, GROUND_Y);
    ctx.lineTo(rx - 10, GROUND_Y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 2. Distant ruined mountain/city crags beyond the collapsed arena gap
  ctx.save();
  ctx.fillStyle = '#241819';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.lineTo(0, 420);
  ctx.lineTo(190 - p * 0.2, 360);
  ctx.lineTo(350 - p * 0.2, 415);
  ctx.lineTo(540 - p * 0.2, 378);
  ctx.lineTo(680 - p * 0.2, 442);
  ctx.lineTo(860 - p * 0.2, 385);
  ctx.lineTo(1060 - p * 0.2, 345);
  ctx.lineTo(WORLD_WIDTH, 410);
  ctx.lineTo(WORLD_WIDTH, GROUND_Y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 3. Massive Destroyed Colosseum Amphitheater Wall (curved shattered tiers + broken arches!)
  ctx.save();
  const wallX = -p * 0.48;
  // Left shattered wall wing
  ctx.fillStyle = '#1f181a';
  ctx.strokeStyle = '#0e0a0b';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-40 + wallX, GROUND_Y);
  ctx.lineTo(-40 + wallX, 185);
  ctx.lineTo(110 + wallX, 198);
  ctx.lineTo(185 + wallX, 248);
  ctx.lineTo(255 + wallX, 212);
  ctx.lineTo(340 + wallX, 290);
  ctx.lineTo(420 + wallX, 315);
  ctx.lineTo(485 + wallX, 398);
  ctx.lineTo(540 + wallX, GROUND_Y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Right shattered wall wing
  ctx.beginPath();
  ctx.moveTo(WORLD_WIDTH + 40 + wallX, GROUND_Y);
  ctx.lineTo(WORLD_WIDTH + 40 + wallX, 170);
  ctx.lineTo(1140 + wallX, 188);
  ctx.lineTo(1055 + wallX, 240);
  ctx.lineTo(975 + wallX, 205);
  ctx.lineTo(895 + wallX, 286);
  ctx.lineTo(820 + wallX, 330);
  ctx.lineTo(758 + wallX, 412);
  ctx.lineTo(720 + wallX, GROUND_Y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Warm rim highlight along broken inner crater gap
  ctx.strokeStyle = 'rgba(253, 186, 116, 0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(340 + wallX, 290);
  ctx.lineTo(420 + wallX, 315);
  ctx.lineTo(485 + wallX, 398);
  ctx.moveTo(895 + wallX, 286);
  ctx.lineTo(820 + wallX, 330);
  ctx.lineTo(758 + wallX, 412);
  ctx.stroke();

  // Carved colosseum spectator arches (showing sky through destroyed gaps!)
  const archPositions = [52, 162, 272, 916, 1026, 1136];
  for (let i = 0; i < archPositions.length; i++) {
    const ax = archPositions[i] + wallX;
    // Lower tier arch
    ctx.fillStyle = '#38201e';
    ctx.beginPath();
    ctx.arc(ax, 465, 28, Math.PI, 0, false);
    ctx.lineTo(ax + 28, 535);
    ctx.lineTo(ax - 28, 535);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 92, 74, 0.45)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Upper tier broken arch
    if (i !== 2 && i !== 3) {
      ctx.fillStyle = '#4c2b22';
      ctx.beginPath();
      ctx.arc(ax, 325, 24, Math.PI, 0, false);
      ctx.lineTo(ax + 24, 382);
      ctx.lineTo(ax - 24, 382);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  // Horizontal stadium ledge molding
  ctx.fillStyle = '#332826';
  ctx.fillRect(-40 + wallX, 412, 530, 12);
  ctx.fillRect(755 + wallX, 412, 560, 12);
  ctx.restore();

  // 4. Low battered arena perimeter parapet & torn banners
  drawTornBanner(ctx, 210 - p * 0.6, GROUND_Y - 120, 130, '#7f1d1d', '#f59e0b', time, 0.4);
  drawTornBanner(ctx, 1072 - p * 0.6, GROUND_Y - 120, 138, '#1e3a5f', '#fbbf24', time, 2.2);

  // Foreground broken columns on left & right framing the combat zone
  drawBrokenPillar(ctx, 118 - p * 0.78, GROUND_Y - 335, GROUND_Y, 54, 0.04, 1);
  drawBrokenPillar(ctx, 308 - p * 0.72, GROUND_Y - 165, GROUND_Y, 44, -0.09, 2);
  drawBrokenPillar(ctx, 982 - p * 0.72, GROUND_Y - 185, GROUND_Y, 46, 0.08, 3);
  drawBrokenPillar(ctx, 1168 - p * 0.78, GROUND_Y - 360, GROUND_Y, 58, -0.05, 4);

  // Scattered fallen rubble mounds along back edge
  drawRubbleMound(ctx, 195 - p * 0.74, GROUND_Y + 4, 1.05, 1);
  drawRubbleMound(ctx, 412 - p * 0.68, GROUND_Y + 2, 0.68, -1);
  drawRubbleMound(ctx, 878 - p * 0.68, GROUND_Y + 2, 0.72, 1);
  drawRubbleMound(ctx, 1086 - p * 0.74, GROUND_Y + 4, 1.1, -1);

  // Floating glowing dust & rising embers
  ctx.save();
  for (const m of ashParticles) {
    const mx = ((m.x + time * m.vx) % WORLD_WIDTH + WORLD_WIDTH) % WORLD_WIDTH;
    const rawY = m.y + time * m.vy;
    const my = ((rawY % (GROUND_Y - 8)) + (GROUND_Y - 8)) % (GROUND_Y - 8);
    const flick = 0.45 + 0.5 * (0.5 + 0.5 * Math.sin(time * 4.5 + m.phase));
    if (m.ember) {
      ctx.fillStyle = `rgba(251, 146, 60, ${flick})`;
      ctx.beginPath();
      ctx.arc(mx - p * 0.5, my, m.size * 0.78, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = `rgba(214, 200, 190, ${flick * 0.45})`;
      ctx.beginPath();
      ctx.ellipse(mx - p * 0.5, my, m.size * 1.1, m.size * 0.55, time + m.phase, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Awakening dramatic atmosphere tint
  if (awakeningGlow.active && awakeningGlow.strength > 0.01) {
    ctx.save();
    const isLight = awakeningGlow.side === 'daybreak';
    const isFire = awakeningGlow.side === 'scarlet';
    ctx.fillStyle = isLight
      ? `rgba(26, 20, 8, ${0.26 * awakeningGlow.strength})`
      : isFire
      ? `rgba(28, 8, 4, ${0.32 * awakeningGlow.strength})`
      : `rgba(18, 4, 8, ${0.38 * awakeningGlow.strength})`;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    const wash = ctx.createRadialGradient(
      WORLD_WIDTH / 2,
      GROUND_Y - 140,
      40,
      WORLD_WIDTH / 2,
      GROUND_Y - 140,
      WORLD_WIDTH * 0.65
    );
    wash.addColorStop(
      0,
      isLight
        ? `rgba(253, 224, 71, ${0.15 * awakeningGlow.strength})`
        : isFire
        ? `rgba(249, 115, 22, ${0.2 * awakeningGlow.strength})`
        : `rgba(220, 38, 38, ${0.18 * awakeningGlow.strength})`
    );
    wash.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, WORLD_WIDTH, GROUND_Y);
    ctx.restore();
  }

  // 5. Shattered Stone Arena Floor with Impact Crater & Deep Jagged Fissures!
  const floorGrad = ctx.createLinearGradient(0, GROUND_Y, 0, WORLD_HEIGHT);
  floorGrad.addColorStop(0, '#5a4a3f');
  floorGrad.addColorStop(0.22, '#3c312b');
  floorGrad.addColorStop(0.68, '#231c1b');
  floorGrad.addColorStop(1, '#120e0f');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, GROUND_Y, WORLD_WIDTH, WORLD_HEIGHT - GROUND_Y);

  // Subtle sunlit warm dust highlight along the arena fighting line
  const rimGrad = ctx.createLinearGradient(0, GROUND_Y, WORLD_WIDTH, GROUND_Y);
  rimGrad.addColorStop(0, 'rgba(251, 146, 60, 0.22)');
  rimGrad.addColorStop(0.5, 'rgba(254, 215, 170, 0.72)');
  rimGrad.addColorStop(1, 'rgba(251, 146, 60, 0.22)');
  ctx.fillStyle = rimGrad;
  ctx.fillRect(0, GROUND_Y - 1, WORLD_WIDTH, 3);

  // Perspective stone arena tile grid
  ctx.save();
  ctx.strokeStyle = 'rgba(18, 12, 12, 0.55)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 4; row++) {
    const ry = GROUND_Y + 14 + row * row * 12 + row * 12;
    ctx.beginPath();
    ctx.moveTo(0, ry);
    ctx.lineTo(WORLD_WIDTH, ry);
    ctx.stroke();
  }
  const vanishX = WORLD_WIDTH * 0.5 - p * 0.8;
  for (let i = -9; i <= 9; i++) {
    const topX = vanishX + i * 76;
    const botX = vanishX + i * 172;
    ctx.beginPath();
    ctx.moveTo(topX, GROUND_Y);
    ctx.lineTo(botX, WORLD_HEIGHT);
    ctx.stroke();
  }

  // Dramatic central impact crater & radiating fracture cracks
  const craterX = WORLD_WIDTH * 0.5 - p * 0.62;
  const craterY = GROUND_Y + 34;
  ctx.fillStyle = 'rgba(20, 14, 14, 0.52)';
  ctx.beginPath();
  ctx.ellipse(craterX, craterY, 132, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  const fissures = [
    [[craterX - 42, craterY - 4], [craterX - 145, craterY - 12], [craterX - 245, craterY + 18]],
    [[craterX + 38, craterY + 4], [craterX + 150, craterY + 16], [craterX + 265, craterY - 8]],
    [[craterX - 18, craterY + 8], [craterX - 92, craterY + 46], [craterX - 165, craterY + 82]],
    [[craterX + 24, craterY + 10], [craterX + 86, craterY + 52], [craterX + 178, craterY + 88]],
  ];
  for (const line of fissures) {
    ctx.strokeStyle = '#0d0909';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    line.forEach(([lx, ly], idx) => {
      if (idx === 0) ctx.moveTo(lx, ly);
      else ctx.lineTo(lx, ly);
    });
    ctx.stroke();

    // Subtle ember glow leaking deep inside main crater cracks
    ctx.strokeStyle = awakeningGlow.active
      ? awakeningGlow.side === 'daybreak'
        ? 'rgba(253, 224, 71, 0.48)'
        : 'rgba(239, 68, 68, 0.52)'
      : 'rgba(249, 115, 22, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  // Scattered small foreground stone debris chips
  const pebbles = [
    [168, GROUND_Y + 26, 10, 5],
    [292, GROUND_Y + 58, 14, 6],
    [484, GROUND_Y + 44, 8, 4],
    [762, GROUND_Y + 52, 11, 5],
    [945, GROUND_Y + 34, 15, 6],
    [1108, GROUND_Y + 62, 12, 5],
  ];
  for (const [px, py, rw, rh] of pebbles) {
    ctx.fillStyle = '#2d2320';
    ctx.strokeStyle = '#120d0c';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(px - p * 0.85, py, rw, rh, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
