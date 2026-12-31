import arenaBgUrl from '../assets/images/arena_colosseum_anime_1798753108175.jpg';
import { FighterId, GROUND_Y, WORLD_HEIGHT, WORLD_WIDTH } from './types';

interface AshParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  ember: boolean;
  speed: number;
}

const ashParticles: AshParticle[] = [];
for (let i = 0; i < 56; i++) {
  ashParticles.push({
    x: Math.random() * WORLD_WIDTH,
    y: Math.random() * (GROUND_Y + 40),
    vx: -38 + Math.random() * 24,
    vy: i % 3 === 0 ? -(28 + Math.random() * 44) : 10 + Math.random() * 22,
    size: 1.6 + Math.random() * 3.6,
    phase: Math.random() * Math.PI * 2,
    ember: i % 3 === 0,
    speed: 0.7 + Math.random() * 0.9,
  });
}

// Preload the anime colosseum background painting once
let arenaImage: HTMLImageElement | null = null;
let arenaLoaded = false;
if (typeof window !== 'undefined') {
  arenaImage = new Image();
  arenaImage.decoding = 'async';
  arenaImage.onload = () => {
    arenaLoaded = true;
  };
  arenaImage.src = arenaBgUrl;
}

function drawAnimeSpeedLines(
  ctx: CanvasRenderingContext2D,
  time: number,
  color: string,
  alpha: number
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.translate(WORLD_WIDTH / 2, GROUND_Y - 140);
  const count = 28;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.sin(time * 9 + i) * 0.04;
    const inner = 260 + ((Math.sin(time * 22 + i * 3.1) + 1) * 0.5) * 140;
    const outer = 860;
    ctx.lineWidth = 1.2 + (i % 3) * 1.4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
    ctx.stroke();
  }
  ctx.restore();
}

function renderFallbackStage(ctx: CanvasRenderingContext2D, p: number): void {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  skyGrad.addColorStop(0, '#120e24');
  skyGrad.addColorStop(0.38, '#30203a');
  skyGrad.addColorStop(0.72, '#824031');
  skyGrad.addColorStop(1, '#e8904a');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, WORLD_WIDTH, GROUND_Y + 20);

  const floorGrad = ctx.createLinearGradient(0, GROUND_Y, 0, WORLD_HEIGHT);
  floorGrad.addColorStop(0, '#6e5849');
  floorGrad.addColorStop(0.3, '#3c302a');
  floorGrad.addColorStop(1, '#140f12');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, GROUND_Y, WORLD_WIDTH, WORLD_HEIGHT - GROUND_Y);

  const rim = ctx.createLinearGradient(0, GROUND_Y, WORLD_WIDTH, GROUND_Y);
  rim.addColorStop(0, 'rgba(251, 146, 60, 0.25)');
  rim.addColorStop(0.5 - p * 0.0005, 'rgba(254, 215, 170, 0.78)');
  rim.addColorStop(1, 'rgba(251, 146, 60, 0.25)');
  ctx.fillStyle = rim;
  ctx.fillRect(0, GROUND_Y - 1, WORLD_WIDTH, 3);
}

export function renderStage(
  ctx: CanvasRenderingContext2D,
  time: number,
  cameraFocusX: number,
  awakeningGlow: { active: boolean; side: FighterId | null; strength: number }
): void {
  const p = (cameraFocusX - WORLD_WIDTH / 2) * 0.14;

  if (arenaImage && arenaLoaded && arenaImage.naturalWidth > 0) {
    // Draw the anime-painted colosseum background slightly overscaled for seamless parallax
    const padX = 52;
    const padY = 18;
    const drawW = WORLD_WIDTH + padX * 2;
    const drawH = WORLD_HEIGHT + padY * 2;
    const offsetX = -padX - p * 0.55;
    const offsetY = -padY + 6;
    ctx.drawImage(arenaImage, offsetX, offsetY, drawW, drawH);
  } else {
    renderFallbackStage(ctx, p);
  }

  // Animated volumetric dusk sunbeams slicing gently across the breached center wall
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const beamPulse = 0.85 + Math.sin(time * 0.9) * 0.15;
  for (let i = 0; i < 3; i++) {
    const rx = WORLD_WIDTH * (0.42 + i * 0.13) - p * 0.35 + Math.sin(time * 0.5 + i) * 16;
    const beam = ctx.createLinearGradient(rx + 180, 0, rx - 80, GROUND_Y + 40);
    beam.addColorStop(0, `rgba(255, 224, 178, ${(0.11 - i * 0.015) * beamPulse})`);
    beam.addColorStop(0.65, `rgba(251, 146, 60, ${0.055 * beamPulse})`);
    beam.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(rx + 110, 0);
    ctx.lineTo(rx + 230, 0);
    ctx.lineTo(rx + 30, GROUND_Y + 50);
    ctx.lineTo(rx - 120, GROUND_Y + 50);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Pulsing warm magma/elemental light breathing up from the central stone crack
  const fissureX = WORLD_WIDTH * 0.5 - p * 0.55;
  const fissurePulse = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(time * 2.8));
  const glowColor = awakeningGlow.active
    ? awakeningGlow.side === 'daybreak'
      ? 'rgba(253, 224, 71,'
      : awakeningGlow.side === 'scarlet'
      ? 'rgba(249, 115, 22,'
      : 'rgba(239, 68, 68,'
    : 'rgba(251, 146, 60,';

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const crackGlow = ctx.createRadialGradient(
    fissureX,
    GROUND_Y + 48,
    8,
    fissureX,
    GROUND_Y + 42,
    awakeningGlow.active ? 270 : 190
  );
  crackGlow.addColorStop(0, `${glowColor} ${0.42 * fissurePulse})`);
  crackGlow.addColorStop(0.5, `${glowColor} ${0.14 * fissurePulse})`);
  crackGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = crackGlow;
  ctx.beginPath();
  ctx.ellipse(fissureX, GROUND_Y + 38, awakeningGlow.active ? 270 : 190, 56, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Soft warm horizon battle-dust layer right along the feet line so fighters blend into the painting
  const dustHaze = ctx.createLinearGradient(0, GROUND_Y - 120, 0, GROUND_Y + 18);
  dustHaze.addColorStop(0, 'rgba(255, 198, 140, 0)');
  dustHaze.addColorStop(0.85, 'rgba(255, 192, 130, 0.14)');
  dustHaze.addColorStop(1, 'rgba(30, 20, 18, 0.22)');
  ctx.fillStyle = dustHaze;
  ctx.fillRect(0, GROUND_Y - 120, WORLD_WIDTH, 138);

  // Subtle grounded contact plane shadow strip below the fighting line
  const floorDepth = ctx.createLinearGradient(0, GROUND_Y, 0, WORLD_HEIGHT);
  floorDepth.addColorStop(0, 'rgba(0, 0, 0, 0)');
  floorDepth.addColorStop(0.65, 'rgba(10, 6, 12, 0.18)');
  floorDepth.addColorStop(1, 'rgba(8, 4, 10, 0.56)');
  ctx.fillStyle = floorDepth;
  ctx.fillRect(0, GROUND_Y, WORLD_WIDTH, WORLD_HEIGHT - GROUND_Y);

  // Awakening dramatic atmosphere tint + crisp anime radial speed lines!
  if (awakeningGlow.active && awakeningGlow.strength > 0.01) {
    ctx.save();
    const isLight = awakeningGlow.side === 'daybreak';
    const isFire = awakeningGlow.side === 'scarlet';
    ctx.fillStyle = isLight
      ? `rgba(30, 22, 6, ${0.24 * awakeningGlow.strength})`
      : isFire
      ? `rgba(32, 8, 4, ${0.28 * awakeningGlow.strength})`
      : `rgba(18, 3, 10, ${0.36 * awakeningGlow.strength})`;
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
        ? `rgba(253, 224, 71, ${0.18 * awakeningGlow.strength})`
        : isFire
        ? `rgba(249, 115, 22, ${0.22 * awakeningGlow.strength})`
        : `rgba(220, 38, 38, ${0.2 * awakeningGlow.strength})`
    );
    wash.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, WORLD_WIDTH, GROUND_Y);

    drawAnimeSpeedLines(
      ctx,
      time,
      isLight ? '#fef08a' : isFire ? '#fb923c' : '#ff3b5c',
      0.16 * awakeningGlow.strength
    );
    ctx.restore();
  }

  // Animated floating anime embers, wind streaks & drifting stone dust
  ctx.save();
  for (const m of ashParticles) {
    const mx = (((m.x + time * m.vx * m.speed) % WORLD_WIDTH) + WORLD_WIDTH) % WORLD_WIDTH;
    const rawY = m.y + time * m.vy * m.speed;
    const maxY = GROUND_Y + 34;
    const my = ((rawY % maxY) + maxY) % maxY;
    const flick = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * 5 + m.phase));
    const drawX = mx - p * 0.72;

    if (m.ember) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle =
        awakeningGlow.active && awakeningGlow.side === 'daybreak'
          ? `rgba(254, 240, 138, ${flick * 0.9})`
          : awakeningGlow.active && awakeningGlow.side === 'nightfall'
          ? `rgba(255, 59, 92, ${flick * 0.92})`
          : `rgba(255, 168, 72, ${flick * 0.92})`;
      // Tapered diagonal ember streak (anime particle feel)
      ctx.translate(drawX, my);
      ctx.rotate(-0.62);
      ctx.beginPath();
      ctx.ellipse(0, 0, m.size * 1.9, m.size * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.fillStyle = `rgba(255, 228, 200, ${flick * 0.34})`;
      ctx.beginPath();
      ctx.ellipse(drawX, my, m.size * 1.2, m.size * 0.52, time * 0.6 + m.phase, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Subtle dark anime cinematic corner vignette framing the arena depth
  const vig = ctx.createRadialGradient(
    WORLD_WIDTH * 0.5,
    WORLD_HEIGHT * 0.46,
    WORLD_WIDTH * 0.34,
    WORLD_WIDTH * 0.5,
    WORLD_HEIGHT * 0.5,
    WORLD_WIDTH * 0.68
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(8, 4, 14, 0.38)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
}
