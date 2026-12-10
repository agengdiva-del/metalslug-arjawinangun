import {
  BossEntity,
  BossHazardZone,
  Crate,
  Enemy,
  FloatingText,
  FruitWeaponId,
  LevelConfig,
  Particle,
  Pickup,
  Platform,
  Projectile,
} from './types';

export interface PlayerRenderState {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  aimAngle: number;
  crouching: boolean;
  onGround: boolean;
  animTime: number;
  invulnTimer: number;
  muzzleTimer: number;
  meleeTimer: number;
  activeWeapon: FruitWeaponId;
  armor: number;
  overdriveTimer: number;
  squashX: number;
  squashY: number;
}

export interface RenderWorldState {
  level: LevelConfig;
  cameraX: number;
  shakeX: number;
  shakeY: number;
  viewW: number;
  viewH: number;
  time: number;
  player: PlayerRenderState;
  platforms: Platform[];
  crates: Crate[];
  pickups: Pickup[];
  projectiles: Projectile[];
  enemies: Enemy[];
  boss: BossEntity | null;
  hazards: BossHazardZone[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  bossWarningTimer: number;
}

const BACKDROP_URLS: Record<LevelConfig['theme'], string> = {
  market: '/src/assets/images/map_market_realistic_1796455255063.jpg',
  harbor: '/src/assets/images/map_harbor_realistic_1796455255774.jpg',
  mountain: '/src/assets/images/map_mountain_realistic_1796455254751.jpg',
};

const backdropCache: Partial<Record<LevelConfig['theme'], HTMLImageElement>> = {};

function getBackdropImage(theme: LevelConfig['theme']): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  let img = backdropCache[theme];
  if (!img) {
    img = new Image();
    img.src = BACKDROP_URLS[theme];
    backdropCache[theme] = img;
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function renderGameWorld(
  ctx: CanvasRenderingContext2D,
  state: RenderWorldState
): void {
  const { viewW, viewH, cameraX, shakeX, shakeY, level, time } = state;

  ctx.save();
  ctx.clearRect(0, 0, viewW, viewH);

  // Fallback sky gradient behind photorealistic map
  const skyGrad = ctx.createLinearGradient(0, 0, 0, level.groundY);
  skyGrad.addColorStop(0, level.skyTop);
  skyGrad.addColorStop(0.6, level.skyMid);
  skyGrad.addColorStop(1, level.skyHorizon);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, viewW, viewH);

  ctx.save();
  ctx.translate(shakeX, shakeY);

  drawRealisticParallaxBackdrop(ctx, level, cameraX, viewW, time);

  // World-space transform
  ctx.save();
  ctx.translate(-cameraX, 0);

  drawRealisticGround(ctx, level, cameraX, viewW, viewH, time, state.player);
  drawRealisticPlatforms(ctx, state.platforms, cameraX, viewW, level.groundY);
  drawHazards(ctx, state.hazards, level.groundY, time);
  drawCrates(ctx, state.crates, cameraX, viewW, level.groundY);
  drawPickups(ctx, state.pickups, level.groundY, time);

  if (state.boss) {
    drawRealisticBoss(ctx, state.boss, level.groundY, time);
  }

  for (const enemy of state.enemies) {
    if (enemy.x + enemy.w < cameraX - 140 || enemy.x > cameraX + viewW + 140) {
      continue;
    }
    drawRealisticEnemy(ctx, enemy, level.groundY, time);
  }

  drawRealisticPlayer(ctx, state.player, level.groundY, time);
  drawProjectiles(ctx, state.projectiles, time);
  drawParticles(ctx, state.particles);
  drawFloatingTexts(ctx, state.floatingTexts);

  ctx.restore(); // end world transform

  // Atmospheric foreground weather/dust/light shafts
  drawAtmosphericOverlay(ctx, level, cameraX, viewW, viewH, time);

  ctx.restore(); // end shake
  ctx.restore();
}

function drawRealisticParallaxBackdrop(
  ctx: CanvasRenderingContext2D,
  level: LevelConfig,
  cameraX: number,
  viewW: number,
  time: number
): void {
  const gY = level.groundY;
  const img = getBackdropImage(level.theme);

  if (img) {
    // Seamless horizontally-mirrored parallax panorama
    const drawH = gY + 18;
    const drawW = Math.round((img.naturalWidth / img.naturalHeight) * drawH);
    const scrollX = cameraX * 0.22;
    const startTile = Math.floor(scrollX / drawW) - 1;
    const endTile = Math.ceil((scrollX + viewW) / drawW) + 1;

    for (let i = startTile; i <= endTile; i++) {
      const dx = i * drawW - scrollX;
      ctx.save();
      if (Math.abs(i) % 2 === 1) {
        ctx.translate(dx + drawW, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(img, 0, 0, drawW + 1, drawH);
      } else {
        ctx.drawImage(img, dx, 0, drawW + 1, drawH);
      }
      ctx.restore();
    }

    // Subtle atmospheric haze near the horizon for foreground figure-ground separation
    const haze = ctx.createLinearGradient(0, gY - 260, 0, gY + 12);
    if (level.theme === 'market') {
      haze.addColorStop(0, 'rgba(28, 18, 16, 0.08)');
      haze.addColorStop(0.65, 'rgba(120, 53, 15, 0.22)');
      haze.addColorStop(1, 'rgba(28, 25, 23, 0.62)');
    } else if (level.theme === 'harbor') {
      haze.addColorStop(0, 'rgba(7, 20, 38, 0.12)');
      haze.addColorStop(0.65, 'rgba(15, 42, 68, 0.28)');
      haze.addColorStop(1, 'rgba(15, 23, 42, 0.68)');
    } else {
      haze.addColorStop(0, 'rgba(18, 12, 24, 0.12)');
      haze.addColorStop(0.65, 'rgba(41, 24, 34, 0.30)');
      haze.addColorStop(1, 'rgba(24, 20, 26, 0.70)');
    }
    ctx.fillStyle = haze;
    ctx.fillRect(0, gY - 260, viewW, 272);
  }

  // Midground roadside utility poles & warm streetlamps (0.55x parallax)
  const poleStep = 380;
  const pStart = Math.floor((cameraX * 0.55) / poleStep) - 1;
  const pEnd = pStart + Math.ceil(viewW / poleStep) + 2;

  for (let i = pStart; i <= pEnd; i++) {
    const px = i * poleStep - cameraX * 0.55;
    // Utility pole
    ctx.fillStyle = 'rgba(24, 24, 27, 0.85)';
    ctx.fillRect(px, gY - 235, 8, 235);
    ctx.fillRect(px - 14, gY - 222, 36, 5);

    // Lamp arm & fixture
    ctx.strokeStyle = 'rgba(39, 39, 42, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px + 4, gY - 205);
    ctx.quadraticCurveTo(px + 26, gY - 220, px + 42, gY - 208);
    ctx.stroke();

    // Lamp glow cone
    const flicker = 0.88 + Math.sin(time * 9 + i * 2) * 0.06;
    const cone = ctx.createRadialGradient(
      px + 42,
      gY - 204,
      3,
      px + 42,
      gY - 120,
      145
    );
    const bulbColor =
      level.theme === 'harbor'
        ? `rgba(186, 230, 253, ${0.22 * flicker})`
        : `rgba(253, 186, 116, ${0.24 * flicker})`;
    cone.addColorStop(0, bulbColor);
    cone.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(px + 34, gY - 206);
    ctx.lineTo(px + 125, gY);
    ctx.lineTo(px - 40, gY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = level.theme === 'harbor' ? '#e0f2fe' : '#fef08a';
    ctx.beginPath();
    ctx.ellipse(px + 42, gY - 205, 5, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Overhead sagging power wires
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(px - 10, gY - 220);
    ctx.quadraticCurveTo(
      px + poleStep * 0.5,
      gY - 186,
      px + poleStep - 10,
      gY - 220
    );
    ctx.stroke();
  }
}

function drawAtmosphericOverlay(
  ctx: CanvasRenderingContext2D,
  level: LevelConfig,
  cameraX: number,
  viewW: number,
  viewH: number,
  time: number
): void {
  if (level.theme === 'mountain') {
    // Subtle diagonal storm rain
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.16)';
    ctx.lineWidth = 1;
    for (let r = 0; r < 42; r++) {
      const rx = ((r * 137 + time * 420 - cameraX * 0.4) % (viewW + 120)) - 60;
      const ry = ((r * 89 + time * 880) % viewH);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 10, ry + 26);
      ctx.stroke();
    }
  } else if (level.theme === 'market') {
    // Warm sunlit dust motes
    ctx.fillStyle = 'rgba(254, 240, 138, 0.25)';
    for (let m = 0; m < 18; m++) {
      const mx = ((m * 193 - cameraX * 0.25 + time * 24) % viewW + viewW) % viewW;
      const my = 120 + ((m * 71 + Math.sin(time + m) * 20) % 440);
      ctx.beginPath();
      ctx.arc(mx, my, 1.5 + (m % 2), 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Coastal mist band near dock surface
    const mist = ctx.createLinearGradient(0, level.groundY - 45, 0, level.groundY + 5);
    mist.addColorStop(0, 'rgba(148, 163, 184, 0)');
    mist.addColorStop(1, 'rgba(148, 163, 184, 0.12)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, level.groundY - 45, viewW, 50);
  }
}

function drawRealisticGround(
  ctx: CanvasRenderingContext2D,
  level: LevelConfig,
  cameraX: number,
  viewW: number,
  viewH: number,
  time: number,
  player: PlayerRenderState
): void {
  const gY = level.groundY;
  const roadH = viewH - gY + 40;

  // Multi-tone asphalt / concrete surface gradient
  const roadGrad = ctx.createLinearGradient(0, gY, 0, viewH);
  if (level.theme === 'market') {
    roadGrad.addColorStop(0, '#3f3b37');
    roadGrad.addColorStop(0.18, '#292524');
    roadGrad.addColorStop(1, '#181615');
  } else if (level.theme === 'harbor') {
    roadGrad.addColorStop(0, '#334155');
    roadGrad.addColorStop(0.16, '#1e293b');
    roadGrad.addColorStop(1, '#0f172a');
  } else {
    roadGrad.addColorStop(0, '#36333c');
    roadGrad.addColorStop(0.18, '#201e26');
    roadGrad.addColorStop(1, '#121016');
  }
  ctx.fillStyle = roadGrad;
  ctx.fillRect(cameraX - 40, gY, viewW + 80, roadH);

  // Concrete curb top bevel & drop shadow
  ctx.fillStyle = '#78716c';
  ctx.fillRect(cameraX - 40, gY, viewW + 80, 4);
  ctx.fillStyle = '#57534e';
  ctx.fillRect(cameraX - 40, gY + 4, viewW + 80, 7);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  ctx.fillRect(cameraX - 40, gY + 11, viewW + 80, 4);

  // Procedural asphalt aggregate & weathered road details
  const startTile = Math.floor((cameraX - 60) / 140) * 140;
  for (let x = startTile; x < cameraX + viewW + 160; x += 140) {
    // Curb expansion joints
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(x, gY, 2, 11);

    // Asphalt grain pebbles
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    for (let g = 0; g < 6; g++) {
      ctx.fillRect(x + ((g * 23) % 125), gY + 18 + ((g * 17) % 68), 3, 2);
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    for (let g = 0; g < 5; g++) {
      ctx.fillRect(x + 12 + ((g * 29) % 115), gY + 22 + ((g * 19) % 72), 4, 2);
    }

    // Wet puddles reflecting sky / light
    if (Math.abs(Math.floor(x / 140)) % 3 === 1) {
      const pw = 68;
      const py = gY + 34;
      ctx.fillStyle =
        level.theme === 'market'
          ? 'rgba(251, 146, 60, 0.16)'
          : level.theme === 'harbor'
          ? 'rgba(56, 189, 248, 0.18)'
          : 'rgba(203, 213, 225, 0.16)';
      ctx.beginPath();
      ctx.ellipse(x + 64, py, pw * 0.5, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.beginPath();
      ctx.ellipse(
        x + 60 + Math.sin(time * 2 + x) * 2,
        py - 1,
        pw * 0.28,
        2.5,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    // Weathered lane paint
    if (level.theme === 'market' || level.theme === 'mountain') {
      ctx.fillStyle =
        level.theme === 'market'
          ? 'rgba(245, 158, 11, 0.45)'
          : 'rgba(226, 232, 240, 0.35)';
      ctx.fillRect(x + 28, gY + 56, 72, 6);
    } else {
      // Harbor dock steel tie-down cleats
      ctx.fillStyle = '#475569';
      ctx.fillRect(x + 40, gY + 14, 22, 6);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(x + 44, gY + 11, 5, 4);
      ctx.fillRect(x + 53, gY + 11, 5, 4);
    }
  }

  // Dynamic Muzzle Flash Ground Light Pool
  if (player.muzzleTimer > 0) {
    const gx = player.x + player.w / 2 + player.facing * 26;
    const glow = ctx.createRadialGradient(gx, gY + 6, 4, gx, gY + 6, 95);
    glow.addColorStop(0, 'rgba(253, 224, 71, 0.38)');
    glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(gx, gY + 10, 95, 24, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Boss arena barricade hazard pylon
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(level.bossArenaX - 5, gY - 30, 10, 30);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(level.bossArenaX - 5, gY - 24, 10, 6);
  ctx.fillRect(level.bossArenaX - 5, gY - 12, 10, 6);
}

function drawContactShadow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  entityBottomY: number,
  groundY: number,
  baseRadiusX: number
): void {
  const heightAboveGround = Math.max(0, groundY - entityBottomY);
  const scale = Math.max(0.35, 1 - heightAboveGround / 280);
  const alpha = Math.max(0.12, 0.48 - heightAboveGround / 360);
  ctx.save();
  ctx.fillStyle = `rgba(0, 0, 0, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(cx, groundY + 3, baseRadiusX * scale, 5.5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRealisticPlatforms(
  ctx: CanvasRenderingContext2D,
  platforms: Platform[],
  cameraX: number,
  viewW: number,
  groundY: number
): void {
  for (const p of platforms) {
    if (p.x + p.w < cameraX - 80 || p.x > cameraX + viewW + 80) continue;

    if (p.style === 'awning') {
      // Steel/Timber support posts with concrete footings
      for (const postX of [p.x + 12, p.x + p.w - 20]) {
        const postH = groundY - (p.y + 14);
        const postGrad = ctx.createLinearGradient(postX, 0, postX + 8, 0);
        postGrad.addColorStop(0, '#44403c');
        postGrad.addColorStop(0.5, '#78716c');
        postGrad.addColorStop(1, '#292524');
        ctx.fillStyle = postGrad;
        ctx.fillRect(postX, p.y + 14, 8, postH);
        // Base flange
        ctx.fillStyle = '#1c1917';
        ctx.fillRect(postX - 3, groundY - 6, 14, 6);
      }

      // Corrugated metal & striped fabric canopy
      const roofGrad = ctx.createLinearGradient(0, p.y, 0, p.y + 20);
      roofGrad.addColorStop(0, p.color || '#b91c1c');
      roofGrad.addColorStop(0.7, '#7f1d1d');
      roofGrad.addColorStop(1, '#292524');
      ctx.fillStyle = roofGrad;
      ctx.fillRect(p.x, p.y, p.w, 18);

      // Corrugated ribs & weathered highlights
      for (let sx = 0; sx < p.w; sx += 16) {
        ctx.fillStyle =
          (sx / 16) % 2 === 0
            ? 'rgba(254, 243, 199, 0.38)'
            : 'rgba(0, 0, 0, 0.22)';
        ctx.fillRect(p.x + sx, p.y, 8, 15);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(p.x, p.y, p.w, 2.5);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(p.x, p.y + 16, p.w, 5);
    } else if (p.style === 'container') {
      const base = p.color || '#0369a1';
      const cGrad = ctx.createLinearGradient(0, p.y, 0, p.y + 46);
      cGrad.addColorStop(0, base);
      cGrad.addColorStop(0.2, base);
      cGrad.addColorStop(1, '#0f172a');
      ctx.fillStyle = cGrad;
      ctx.fillRect(p.x, p.y, p.w, 46);

      // Top highlight rim
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.fillRect(p.x, p.y, p.w, 3);

      // Corrugated vertical ribs
      for (let rx = p.x + 14; rx < p.x + p.w - 12; rx += 18) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
        ctx.fillRect(rx, p.y + 6, 6, 34);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.fillRect(rx + 6, p.y + 6, 2, 34);
      }

      // Corner steel castings
      ctx.fillStyle = '#334155';
      ctx.fillRect(p.x, p.y, 10, 10);
      ctx.fillRect(p.x + p.w - 10, p.y, 10, 10);
      ctx.fillRect(p.x, p.y + 36, 10, 10);
      ctx.fillRect(p.x + p.w - 10, p.y + 36, 10, 10);
    } else {
      // Steel Truss Bridge / Timber Dock
      const bGrad = ctx.createLinearGradient(0, p.y, 0, p.y + 22);
      bGrad.addColorStop(0, '#64748b');
      bGrad.addColorStop(0.3, p.color || '#475569');
      bGrad.addColorStop(1, '#1e293b');
      ctx.fillStyle = bGrad;
      ctx.fillRect(p.x, p.y, p.w, 22);

      // Top plate highlight & rivets
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(p.x, p.y, p.w, 3);
      ctx.fillStyle = '#0f172a';
      for (let bx = p.x + 12; bx < p.x + p.w - 10; bx += 24) {
        ctx.beginPath();
        ctx.arc(bx, p.y + 11, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawCrates(
  ctx: CanvasRenderingContext2D,
  crates: Crate[],
  cameraX: number,
  viewW: number,
  groundY: number
): void {
  for (const c of crates) {
    if (c.x + c.w < cameraX - 50 || c.x > cameraX + viewW + 50) continue;
    drawContactShadow(ctx, c.x + c.w / 2, c.y + c.h, groundY, 22);

    ctx.save();
    if (c.flashTimer > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(c.x, c.y, c.w, c.h);
      ctx.restore();
      continue;
    }

    if (c.variant === 'steel') {
      const grad = ctx.createLinearGradient(c.x, c.y, c.x, c.y + c.h);
      grad.addColorStop(0, '#475569');
      grad.addColorStop(1, '#1e293b');
      ctx.fillStyle = grad;
      ctx.fillRect(c.x, c.y, c.w, c.h);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.strokeRect(c.x + 1, c.y + 1, c.w - 2, c.h - 2);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(c.x + 6, c.y + c.h / 2 - 4, c.w - 12, 8);
    } else if (c.variant === 'basket') {
      const grad = ctx.createLinearGradient(c.x, c.y, c.x, c.y + c.h);
      grad.addColorStop(0, '#d97706');
      grad.addColorStop(1, '#78350f');
      ctx.fillStyle = grad;
      ctx.fillRect(c.x, c.y, c.w, c.h);
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 1.5;
      for (let wy = c.y + 9; wy < c.y + c.h; wy += 9) {
        ctx.beginPath();
        ctx.moveTo(c.x + 2, wy);
        ctx.lineTo(c.x + c.w - 2, wy);
        ctx.stroke();
      }
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(c.x + c.w / 2, c.y + c.h / 2, 7, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const grad = ctx.createLinearGradient(c.x, c.y, c.x, c.y + c.h);
      grad.addColorStop(0, '#b45309');
      grad.addColorStop(1, '#582909');
      ctx.fillStyle = grad;
      ctx.fillRect(c.x, c.y, c.w, c.h);
      ctx.strokeStyle = '#291505';
      ctx.lineWidth = 2;
      ctx.strokeRect(c.x + 1, c.y + 1, c.w - 2, c.h - 2);
      ctx.beginPath();
      ctx.moveTo(c.x + 3, c.y + 3);
      ctx.lineTo(c.x + c.w - 3, c.y + c.h - 3);
      ctx.moveTo(c.x + c.w - 3, c.y + 3);
      ctx.lineTo(c.x + 3, c.y + c.h - 3);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawPickups(
  ctx: CanvasRenderingContext2D,
  pickups: Pickup[],
  groundY: number,
  time: number
): void {
  for (const p of pickups) {
    drawContactShadow(ctx, p.x + p.w / 2, p.y + p.h, groundY, 15);

    const bob = Math.sin(time * 5 + p.bobPhase) * 4;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2 + bob;

    ctx.save();

    if (p.fromParachute && p.vy > 0 && p.vy < 140) {
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx - 18, cy - 36);
      ctx.lineTo(cx - 6, cy - 10);
      ctx.moveTo(cx + 18, cy - 36);
      ctx.lineTo(cx + 6, cy - 10);
      ctx.stroke();

      const chuteGrad = ctx.createLinearGradient(cx - 20, cy - 56, cx + 20, cy - 36);
      chuteGrad.addColorStop(0, '#fb923c');
      chuteGrad.addColorStop(1, '#c2410c');
      ctx.fillStyle = chuteGrad;
      ctx.beginPath();
      ctx.arc(cx, cy - 36, 20, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
    }

    const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, 22);
    halo.addColorStop(0, 'rgba(253, 224, 71, 0.35)');
    halo.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.fill();

    switch (p.kind) {
      case 'ammo_semangka': {
        ctx.fillStyle = '#15803d';
        ctx.beginPath();
        ctx.arc(cx, cy + 2, 12, 0, Math.PI);
        ctx.fill();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(cx, cy + 2, 9.5, 0, Math.PI);
        ctx.fill();
        ctx.fillStyle = '#111827';
        ctx.fillRect(cx - 4, cy + 4, 2, 2);
        ctx.fillRect(cx + 2, cy + 5, 2, 2);
        break;
      }
      case 'ammo_pisang': {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(cx - 2, cy + 2, 10, -0.4, 1.5);
        ctx.stroke();
        break;
      }
      case 'ammo_nanas': {
        ctx.fillStyle = '#eab308';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 3, 8, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.moveTo(cx - 6, cy - 6);
        ctx.lineTo(cx, cy - 15);
        ctx.lineTo(cx + 6, cy - 6);
        ctx.fill();
        break;
      }
      case 'ammo_durian': {
        ctx.fillStyle = '#84cc16';
        ctx.beginPath();
        ctx.arc(cx, cy, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#365314';
        ctx.lineWidth = 2;
        for (let a = 0; a < 8; a++) {
          const ang = (a * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(ang) * 9, cy + Math.sin(ang) * 9);
          ctx.lineTo(cx + Math.cos(ang) * 14, cy + Math.sin(ang) * 14);
          ctx.stroke();
        }
        break;
      }
      case 'heal_mangga': {
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 1, 9, 11, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx - 4, cy - 1, 8, 3);
        ctx.fillRect(cx - 1.5, cy - 4, 3, 9);
        break;
      }
      case 'armor_kelapa': {
        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.arc(cx, cy, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ecfdf5';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        break;
      }
      case 'boost_kopi': {
        ctx.fillStyle = '#f5f5f4';
        ctx.fillRect(cx - 8, cy - 6, 16, 14);
        ctx.fillStyle = '#451a03';
        ctx.fillRect(cx - 6, cy - 4, 12, 4);
        break;
      }
      case 'paket_emas': {
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(cx - 10, cy - 9, 20, 18);
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 2;
        ctx.strokeRect(cx - 10, cy - 9, 20, 18);
        ctx.beginPath();
        ctx.moveTo(cx, cy - 9);
        ctx.lineTo(cx, cy + 9);
        ctx.stroke();
        break;
      }
    }
    ctx.restore();
  }
}

function drawRealisticPlayer(
  ctx: CanvasRenderingContext2D,
  p: PlayerRenderState,
  groundY: number,
  time: number
): void {
  const footX = p.x + p.w / 2;
  const footY = p.y + p.h;
  drawContactShadow(ctx, footX, footY, groundY, p.crouching ? 32 : 26);

  if (p.invulnTimer > 0 && Math.floor(time * 24) % 2 === 0) {
    return;
  }

  const CHAR_SCALE = 1.44;
  ctx.save();
  ctx.translate(footX, footY);
  ctx.scale(p.facing * p.squashX * CHAR_SCALE, p.squashY * CHAR_SCALE);

  // Overdrive coffee rim glow
  if (p.overdriveTimer > 0) {
    const aura = ctx.createRadialGradient(0, -34, 8, 0, -34, 36);
    aura.addColorStop(0, 'rgba(251, 191, 36, 0.42)');
    aura.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -34, 36, 0, Math.PI * 2);
    ctx.fill();
  }

  // Kelapa Shield bubble
  if (p.armor > 0) {
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, -33, 25, 38, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(52, 211, 153, 0.1)';
    ctx.fill();
  }

  const crouchY = p.crouching ? 21 : 0;
  const speedRatio = Math.min(1, Math.abs(p.vx) / 280);
  const runPhase = p.animTime * 15;
  const bodyBob =
    p.onGround && speedRatio > 0.1 ? Math.abs(Math.sin(runPhase)) * -3.5 : 0;

  // Articulated leg helper with crisp outlines & shaded cargo trousers
  const drawLeg = (
    hipX: number,
    hipY: number,
    phaseOffset: number,
    isBack: boolean
  ) => {
    let kneeX = hipX;
    let kneeY = hipY + 13;
    let ankleX = hipX;
    let ankleY = -5;

    if (p.crouching) {
      kneeX = hipX + (isBack ? -6 : 10);
      kneeY = hipY + 9;
      ankleX = hipX + (isBack ? -8 : 8);
      ankleY = -4;
    } else if (!p.onGround) {
      kneeX = hipX + (isBack ? -6 : 9);
      kneeY = hipY + 10;
      ankleX = hipX + (isBack ? -11 : 5);
      ankleY = -8;
    } else if (speedRatio > 0.1) {
      const s = Math.sin(runPhase + phaseOffset);
      const c = Math.cos(runPhase + phaseOffset);
      kneeX = hipX + s * 10;
      kneeY = hipY + 12 - Math.max(0, c) * 4;
      ankleX = hipX + s * 13 - c * 4;
      ankleY = -4 - Math.max(0, c) * 5;
    }

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Dark ink outer outline
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(kneeX, kneeY);
    ctx.lineTo(ankleX, ankleY);
    ctx.stroke();

    // Thigh + Calf fill
    ctx.strokeStyle = isBack ? '#1e293b' : '#334155';
    ctx.lineWidth = 8.2;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(kneeX, kneeY);
    ctx.lineTo(ankleX, ankleY);
    ctx.stroke();

    if (!isBack) {
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(hipX + 1.5, hipY + 1);
      ctx.lineTo(kneeX + 1.5, kneeY);
      ctx.stroke();
    }

    // Knee pad
    ctx.fillStyle = isBack ? '#0f172a' : '#1c1917';
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(kneeX + 1, kneeY, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Laced Leather Boot with white sole trim
    ctx.fillStyle = isBack ? '#7c2d12' : '#b45309';
    ctx.strokeStyle = '#291505';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(ankleX - 4.5, ankleY - 2.5, 14, 7, 2.5);
    ctx.fill();
    ctx.stroke();

    // Boot tread sole
    ctx.fillStyle = '#18181b';
    ctx.fillRect(ankleX - 4.5, ankleY + 3.5, 14.5, 2.5);
  };

  // 1. Back Leg
  drawLeg(-3, -27 + crouchY + bodyBob, Math.PI, true);

  // 2. Heavy Delivery Backpack (richly detailed wooden/gold crate)
  const packY = -56 + crouchY + bodyBob;
  const packGrad = ctx.createLinearGradient(-23, packY, -6, packY + 29);
  packGrad.addColorStop(0, '#d97706');
  packGrad.addColorStop(0.55, '#b45309');
  packGrad.addColorStop(1, '#78350f');
  ctx.fillStyle = packGrad;
  ctx.beginPath();
  ctx.roundRect(-23, packY, 17, 29, 3.5);
  ctx.fill();
  ctx.strokeStyle = '#291505';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Crate plank lines & star delivery emblem
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(-22, packY + 12, 15, 4);
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(-14.5, packY + 14, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(-16, packY + 2, 4, 3);

  // 3. Front Leg
  drawLeg(3, -27 + crouchY + bodyBob, 0, false);

  // 4. Torso: Courier Utility Jacket with bright reflective safety stripes
  const torsoY = -53 + crouchY + bodyBob;
  const vestGrad = ctx.createLinearGradient(-10, torsoY, 11, torsoY + 28);
  vestGrad.addColorStop(0, '#84cc16');
  vestGrad.addColorStop(0.5, '#65a30d');
  vestGrad.addColorStop(1, '#3f6212');
  ctx.fillStyle = vestGrad;
  ctx.beginPath();
  ctx.roundRect(-10, torsoY, 20, 28, 4.5);
  ctx.fill();
  ctx.strokeStyle = '#1a2e05';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // High-vis amber delivery stripe & white collar
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(-5.5, torsoY - 2, 11, 5);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(-9.5, torsoY + 13, 19, 3.5);

  // Pockets & Belt
  ctx.fillStyle = '#4d7c0f';
  ctx.fillRect(-7.5, torsoY + 5.5, 6.5, 6);
  ctx.fillRect(2, torsoY + 5.5, 6.5, 6);
  ctx.fillStyle = '#451a03';
  ctx.fillRect(-10, torsoY + 21, 20, 4.5);
  ctx.fillStyle = '#fde047';
  ctx.fillRect(1, torsoY + 21, 5, 4.5);

  // 5. Sculpted Head, Expressive Face & Bandana
  const headY = -64 + crouchY + bodyBob;
  // Neck
  ctx.fillStyle = '#e59a66';
  ctx.fillRect(-3.5, torsoY - 5, 7.5, 6);

  // Head contour with crisp ink outline
  const skinGrad = ctx.createLinearGradient(-8, headY - 8, 9, headY + 9);
  skinGrad.addColorStop(0, '#ffedd5');
  skinGrad.addColorStop(0.6, '#fdba74');
  skinGrad.addColorStop(1, '#d98a55');
  ctx.fillStyle = skinGrad;
  ctx.beginPath();
  ctx.roundRect(-8, headY - 8, 17, 17, [7, 7, 6, 5]);
  ctx.fill();
  ctx.strokeStyle = '#431407';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Ear & cheerful cheek
  ctx.fillStyle = '#d98a55';
  ctx.beginPath();
  ctx.arc(-5, headY + 1.5, 2.6, 0, Math.PI * 2);
  ctx.fill();

  // Expressive Hero Eye (white sclera + iris + sparkle) & determined smile
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(4.5, headY + 0.5, 3, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(5.3, headY + 0.5, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(5.9, headY - 0.3, 0.7, 0, Math.PI * 2);
  ctx.fill();
  // Eyebrow & smile
  ctx.strokeStyle = '#1c1917';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(2, headY - 3);
  ctx.lineTo(7.5, headY - 2.2);
  ctx.moveTo(3, headY + 5.5);
  ctx.quadraticCurveTo(5.5, headY + 6.8, 7.5, headY + 5);
  ctx.stroke();

  // Tousled Dark Hair
  ctx.fillStyle = '#1c1917';
  ctx.beginPath();
  ctx.arc(-0.5, headY - 6.5, 9, Math.PI, 0);
  ctx.lineTo(9, headY - 5);
  ctx.lineTo(5, headY - 8);
  ctx.lineTo(1, headY - 5.5);
  ctx.closePath();
  ctx.fill();

  // Crimson Bandana + Fluttering Cloth Ribbons
  const bandGrad = ctx.createLinearGradient(-9, headY - 7, 9, headY - 1);
  bandGrad.addColorStop(0, '#ef4444');
  bandGrad.addColorStop(1, '#b91c1c');
  ctx.fillStyle = bandGrad;
  ctx.beginPath();
  ctx.roundRect(-9, headY - 6.5, 18.5, 5.2, 2.2);
  ctx.fill();
  ctx.strokeStyle = '#450a0a';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  const tailWave = Math.sin(time * 17 + p.x * 0.05) * (2.5 + speedRatio * 3);
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 3.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-8, headY - 4.5);
  ctx.quadraticCurveTo(-16, headY - 7 + tailWave, -24, headY - 2 + tailWave * 1.2);
  ctx.moveTo(-8, headY - 2.5);
  ctx.quadraticCurveTo(-15, headY + 1 - tailWave * 0.6, -20, headY + 4.5 - tailWave);
  ctx.stroke();

  // 6. Articulated Weapon Arm & Chunky Fruit Blaster
  const shoulderX = 1.5;
  const shoulderY = torsoY + 8;
  ctx.save();
  ctx.translate(shoulderX, shoulderY);
  const localAngle = p.facing === 1 ? p.aimAngle : Math.PI - p.aimAngle;
  ctx.rotate(localAngle);

  // Rolled sleeve + forearm + tactical glove
  ctx.fillStyle = '#f1f5f9';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.1;
  ctx.fillRect(-3, -4, 8, 8);
  ctx.strokeRect(-3, -4, 8, 8);
  ctx.fillStyle = '#fdba74';
  ctx.fillRect(4, -2.8, 9, 5.6);
  ctx.fillStyle = '#1c1917';
  ctx.beginPath();
  ctx.roundRect(11, -3.5, 6, 7, 2);
  ctx.fill();

  const gunMeta: Record<FruitWeaponId, [string, string, string]> = {
    jeruk: ['#f97316', '#fde047', '#ea580c'],
    semangka: ['#16a34a', '#fb7185', '#15803d'],
    pisang: ['#facc15', '#fef9c3', '#ca8a04'],
    nanas: ['#eab308', '#fef08a', '#16a34a'],
  };
  const [chamberColor, glowColor, shroudColor] = gunMeta[p.activeWeapon];

  // Gun receiver
  const steelGrad = ctx.createLinearGradient(0, -6.5, 0, 6.5);
  steelGrad.addColorStop(0, '#64748b');
  steelGrad.addColorStop(0.5, '#334155');
  steelGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = steelGrad;
  ctx.beginPath();
  ctx.roundRect(2, -6, 23, 11, 2.5);
  ctx.fill();
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Wooden grip
  ctx.fillStyle = '#92400e';
  ctx.fillRect(4.5, 3.5, 5.5, 6.5);

  // Fruit power chamber
  ctx.fillStyle = chamberColor;
  ctx.beginPath();
  ctx.roundRect(9, -8.5, 12, 8, 2.5);
  ctx.fill();
  ctx.strokeStyle = '#1c1917';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.fillStyle = glowColor;
  ctx.fillRect(11.5, -6.8, 7.5, 2.8);

  // Barrel & muzzle shroud
  ctx.fillStyle = shroudColor;
  ctx.fillRect(23, -5, 7, 9);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(28, -4, 4, 7);

  if (p.muzzleTimer > 0) {
    const flashGlow = ctx.createRadialGradient(35, -0.5, 2, 35, -0.5, 17);
    flashGlow.addColorStop(0, '#ffffff');
    flashGlow.addColorStop(0.4, '#fef08a');
    flashGlow.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = flashGlow;
    ctx.beginPath();
    ctx.arc(35, -0.5, 17, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  if (p.meleeTimer > 0) {
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.95)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(17, torsoY + 10, 30, -1.1, 1.1);
    ctx.stroke();
  }

  ctx.restore();
}

function drawRealisticEnemy(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  groundY: number,
  time: number
): void {
  drawContactShadow(ctx, e.x + e.w / 2, e.y + e.h, groundY, e.w * 0.48);

  ctx.save();
  const cx = e.x + e.w / 2;
  const bottomY = e.y + e.h;

  ctx.translate(cx, bottomY);

  if (e.flashTimer > 0) {
    ctx.scale(e.facing, 1);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(-e.w / 2, -e.h, e.w, e.h, 8);
    ctx.fill();
    ctx.restore();
    return;
  }

  const ENEMY_SCALE = 1.44;
  ctx.scale(e.facing * ENEMY_SCALE, ENEMY_SCALE);

  const walk = Math.sin(e.animTime * 12) * 6;

  switch (e.kind) {
    case 'bandit':
    case 'sniper': {
      const jacketTop = e.kind === 'sniper' ? '#475569' : '#14b8a6';
      const jacketBot = e.kind === 'sniper' ? '#1e293b' : '#0f766e';
      // Legs with outline
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 9.2;
      ctx.beginPath();
      ctx.moveTo(-4, -22);
      ctx.lineTo(-5 + walk * 0.6, -4);
      ctx.moveTo(4, -22);
      ctx.lineTo(5 - walk * 0.6, -4);
      ctx.stroke();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 6.8;
      ctx.stroke();

      // Boots
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.roundRect(-8.5 + walk * 0.6, -5.5, 10, 5.5, 2);
      ctx.roundRect(0.5 - walk * 0.6, -5.5, 10, 5.5, 2);
      ctx.fill();

      // Jacket
      const jGrad = ctx.createLinearGradient(-10.5, -46, 10.5, -21);
      jGrad.addColorStop(0, jacketTop);
      jGrad.addColorStop(1, jacketBot);
      ctx.fillStyle = jGrad;
      ctx.beginPath();
      ctx.roundRect(-10.5, -46, 21, 25, 4);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // Belt
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(-10.5, -27, 21, 4);

      // Head & Expressive Bandit Face
      ctx.fillStyle = '#fdba74';
      ctx.beginPath();
      ctx.roundRect(-7.5, -60, 15, 14, 5);
      ctx.fill();
      ctx.strokeStyle = '#431407';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Helmet / Hood
      ctx.fillStyle = e.kind === 'sniper' ? '#0f172a' : '#115e59';
      ctx.beginPath();
      ctx.arc(0, -57, 10, Math.PI, 0);
      ctx.fill();
      ctx.stroke();

      // Goggles
      ctx.fillStyle = e.kind === 'sniper' ? '#f43f5e' : '#facc15';
      ctx.beginPath();
      ctx.roundRect(1, -57, 7.5, 4.5, 1.5);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Rifle
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(-3, -39, e.kind === 'sniper' ? 33 : 24, 5.5, 1.5);
      ctx.fill();
      ctx.strokeStyle = '#020617';
      ctx.stroke();
      break;
    }
    case 'scooter': {
      // Headlight volumetric beam
      const beam = ctx.createLinearGradient(22, -34, 110, -28);
      beam.addColorStop(0, 'rgba(254, 240, 138, 0.48)');
      beam.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(22, -36);
      ctx.lineTo(110, -56);
      ctx.lineTo(110, -10);
      ctx.closePath();
      ctx.fill();

      // Chrome exhaust pipe
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-28, -15, 16, 4.5);

      // Vibrant Scooter Chassis
      const mGrad = ctx.createLinearGradient(-24, -30, 20, -14);
      mGrad.addColorStop(0, '#f43f5e');
      mGrad.addColorStop(1, '#9f1239');
      ctx.fillStyle = mGrad;
      ctx.beginPath();
      ctx.roundRect(-25, -28, 48, 16, 6);
      ctx.fill();
      ctx.strokeStyle = '#4c0519';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Cream front shield & headlamp
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.roundRect(10, -44, 10, 22, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(20, -37, 4, 0, Math.PI * 2);
      ctx.fill();

      // Dual rubber wheels with spokes
      for (const wx of [-15, 16]) {
        ctx.fillStyle = '#09090b';
        ctx.beginPath();
        ctx.arc(wx, -10.5, 10.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.arc(wx, -10.5, 5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rider with vibrant helmet
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(-12, -48, 19, 22, 5);
      ctx.fill();
      ctx.strokeStyle = '#09090b';
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(0, -55, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#854d0e';
      ctx.stroke();
      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.roundRect(2, -58, 7.5, 5.5, 2);
      ctx.fill();
      break;
    }
    case 'grenadier': {
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 9.2;
      ctx.beginPath();
      ctx.moveTo(-4, -22);
      ctx.lineTo(-5 + walk * 0.5, -4);
      ctx.moveTo(4, -22);
      ctx.lineTo(5 - walk * 0.5, -4);
      ctx.stroke();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 6.8;
      ctx.stroke();

      const gGrad = ctx.createLinearGradient(-11.5, -46, 11.5, -21);
      gGrad.addColorStop(0, '#f97316');
      gGrad.addColorStop(1, '#9a3412');
      ctx.fillStyle = gGrad;
      ctx.beginPath();
      ctx.roundRect(-11.5, -46, 23, 25, 4.5);
      ctx.fill();
      ctx.strokeStyle = '#431407';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Bandolier strap
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-9, -44);
      ctx.lineTo(9, -23);
      ctx.stroke();

      // Head & Red Beret
      ctx.fillStyle = '#fdba74';
      ctx.beginPath();
      ctx.roundRect(-7.5, -60, 15, 14, 5);
      ctx.fill();
      ctx.strokeStyle = '#431407';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.roundRect(-9, -63, 18, 6.5, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(3, -55, 2.5, 3);
      break;
    }
    case 'shield': {
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 9.6;
      ctx.beginPath();
      ctx.moveTo(-4, -22);
      ctx.lineTo(-5 + walk * 0.4, -4);
      ctx.moveTo(4, -22);
      ctx.lineTo(5 - walk * 0.4, -4);
      ctx.stroke();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 7;
      ctx.stroke();

      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.roundRect(-12, -47, 23, 27, 4);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = '#fed7aa';
      ctx.beginPath();
      ctx.roundRect(-7.5, -60, 15, 13.5, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(0, -57, 10, Math.PI, 0);
      ctx.fill();

      // Reinforced Steel Riot Shield with bright visor
      if (e.shieldHp > 0) {
        const sGrad = ctx.createLinearGradient(8, -57, 21, -4);
        sGrad.addColorStop(0, '#cbd5e1');
        sGrad.addColorStop(0.5, '#64748b');
        sGrad.addColorStop(1, '#334155');
        ctx.fillStyle = sGrad;
        ctx.beginPath();
        ctx.roundRect(9, -57, 12, 53, 3);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(11.5, -48, 7, 10);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(11.5, -24, 7, 4);
      }
      break;
    }
    case 'copter': {
      const hover = Math.sin(time * 9 + e.id) * 4;
      ctx.translate(0, hover);

      // Landing skids
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-16, -9);
      ctx.lineTo(16, -9);
      ctx.moveTo(-10, -14);
      ctx.lineTo(-10, -9);
      ctx.moveTo(10, -14);
      ctx.lineTo(10, -9);
      ctx.stroke();

      const hull = ctx.createLinearGradient(-26, -38, 26, -10);
      hull.addColorStop(0, '#64748b');
      hull.addColorStop(1, '#1e293b');
      ctx.fillStyle = hull;
      ctx.beginPath();
      ctx.ellipse(0, -24, 26, 14.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Glossy cockpit dome
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(10, -24, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(12, -26.5, 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Spinning rotor
      const bladeW = 14 + Math.abs(Math.sin(time * 45)) * 28;
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-bladeW, -42, bladeW * 2, 4);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, -40, 3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'bazooka': {
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(-4, -22);
      ctx.lineTo(-5, -4);
      ctx.moveTo(4, -22);
      ctx.lineTo(5, -4);
      ctx.stroke();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 7.4;
      ctx.stroke();

      const bGrad = ctx.createLinearGradient(-13, -50, 13, -21);
      bGrad.addColorStop(0, '#dc2626');
      bGrad.addColorStop(1, '#7f1d1d');
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.roundRect(-13, -50, 26, 29, 5);
      ctx.fill();
      ctx.strokeStyle = '#450a0a';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = '#fdba74';
      ctx.beginPath();
      ctx.roundRect(-7.5, -63, 15, 13.5, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-8, -64, 16, 5);

      // Shoulder Rocket Tube
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(-14, -55, 42, 11, 2.5);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(23, -56, 6, 13);
      break;
    }
    case 'jetpack': {
      const hover = Math.sin(time * 12 + e.id) * 4;
      ctx.translate(0, hover);
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.moveTo(-15, -18);
      ctx.lineTo(-10.5, -1 + Math.random() * 11);
      ctx.lineTo(-6, -18);
      ctx.fill();

      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.roundRect(-17, -47, 11, 27, 3);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.roundRect(-8, -49, 19, 29, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(2, -57, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.roundRect(4, -60, 7, 5, 2);
      ctx.fill();
      break;
    }
  }

  if (e.state === 'windup') {
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#b91c1c';
    ctx.lineWidth = 3;
    ctx.font = '700 20px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeText('!', 0, -e.h / ENEMY_SCALE - 9);
    ctx.fillText('!', 0, -e.h / ENEMY_SCALE - 9);
  }

  if (e.kind === 'sniper' && e.state === 'windup') {
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.8)';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(cx + e.facing * 32, bottomY - 52);
    ctx.lineTo(
      cx + Math.cos(e.aimAngle) * 560,
      bottomY - 52 + Math.sin(e.aimAngle) * 560
    );
    ctx.stroke();
    ctx.restore();
    return;
  }

  ctx.restore();

  if (e.hp < e.maxHp) {
    const bw = 46;
    const ratio = Math.max(0, e.hp / e.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.beginPath();
    ctx.roundRect(e.x + e.w / 2 - bw / 2, e.y - 14, bw, 6, 3);
    ctx.fill();
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.roundRect(e.x + e.w / 2 - bw / 2 + 1, e.y - 13, Math.max(0, (bw - 2) * ratio), 4, 2);
    ctx.fill();
  }
}

function drawRealisticBoss(
  ctx: CanvasRenderingContext2D,
  b: BossEntity,
  groundY: number,
  time: number
): void {
  drawContactShadow(ctx, b.x + b.w / 2, b.y + b.h, groundY, b.w * 0.48);

  ctx.save();
  const isFlashing = b.flashTimer > 0;

  if (b.kind === 'truk_bengkel') {
    const bob =
      b.state === 'ram_charge'
        ? Math.sin(time * 40) * 3
        : Math.sin(time * 5) * 1.5;
    ctx.translate(b.x, b.y + bob);

    if (b.state === 'ram_telegraph') {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
      ctx.fillRect(-380, b.h - 80, 380, 70);
    }

    // Armored Cargo Body
    const bodyGrad = ctx.createLinearGradient(20, 30, 20, b.h - 30);
    bodyGrad.addColorStop(0, isFlashing ? '#ffffff' : '#6b7280');
    bodyGrad.addColorStop(0.5, isFlashing ? '#ffffff' : '#374151');
    bodyGrad.addColorStop(1, isFlashing ? '#ffffff' : '#1f2937');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.roundRect(20, 30, b.w - 30, b.h - 60, 4);
    ctx.fill();

    // Cab
    const cabGrad = ctx.createLinearGradient(0, 56, 0, b.h - 30);
    cabGrad.addColorStop(0, isFlashing ? '#ffffff' : '#dc2626');
    cabGrad.addColorStop(1, isFlashing ? '#ffffff' : '#7f1d1d');
    ctx.fillStyle = cabGrad;
    ctx.beginPath();
    ctx.roundRect(0, 56, 72, b.h - 86, [8, 2, 2, 2]);
    ctx.fill();

    // Glass windshield with diagonal reflection
    ctx.fillStyle = b.phase === 2 ? '#fb923c' : '#38bdf8';
    ctx.fillRect(10, 68, 40, 26);
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath();
    ctx.moveTo(14, 68);
    ctx.lineTo(28, 68);
    ctx.lineTo(18, 94);
    ctx.lineTo(10, 94);
    ctx.closePath();
    ctx.fill();

    // Roof Turret
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(88, 4, 52, 28);
    ctx.save();
    ctx.translate(105, 16);
    ctx.rotate(b.turretAngle);
    ctx.fillStyle = '#9ca3af';
    ctx.fillRect(-44, -6, 44, 12);
    ctx.restore();

    // Giant Tires with tread & bolts
    const wheelSpin = time * 8;
    for (const wx of [44, 152, 208]) {
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.arc(wx, b.h - 24, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#6b7280';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(
        wx + Math.cos(wheelSpin) * 14,
        b.h - 24 + Math.sin(wheelSpin) * 14
      );
      ctx.lineTo(
        wx - Math.cos(wheelSpin) * 14,
        b.h - 24 - Math.sin(wheelSpin) * 14
      );
      ctx.stroke();
      ctx.fillStyle = '#9ca3af';
      ctx.beginPath();
      ctx.arc(wx, b.h - 24, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (b.kind === 'kapal_keruk') {
    const hover = Math.sin(time * 3.5) * 6;
    ctx.translate(b.x, b.y + hover);

    // Hydraulic Claw Arm
    ctx.strokeStyle = isFlashing ? '#ffffff' : '#d97706';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(50, 65);
    ctx.lineTo(-40 - b.clawOffset, 95);
    ctx.stroke();
    ctx.fillStyle = isFlashing ? '#ffffff' : '#b91c1c';
    ctx.beginPath();
    ctx.arc(-48 - b.clawOffset, 95, 22, 0, Math.PI * 2);
    ctx.fill();

    const hullGrad = ctx.createLinearGradient(10, 40, 10, b.h - 20);
    hullGrad.addColorStop(0, isFlashing ? '#ffffff' : '#334155');
    hullGrad.addColorStop(1, isFlashing ? '#ffffff' : '#0f172a');
    ctx.fillStyle = hullGrad;
    ctx.beginPath();
    ctx.roundRect(10, 40, b.w - 20, b.h - 60, 6);
    ctx.fill();

    ctx.fillStyle = isFlashing ? '#ffffff' : '#0284c7';
    ctx.fillRect(24, 20, b.w - 60, 46);

    ctx.fillStyle = b.phase === 2 ? '#ef4444' : '#2dd4bf';
    ctx.beginPath();
    ctx.arc(46, 86, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#475569';
    ctx.fillRect(-10, 125, 42, 24);
    ctx.fillRect(b.w - 40, 125, 42, 24);
  } else {
    ctx.translate(b.x, b.y);
    const locoGrad = ctx.createLinearGradient(18, 28, 18, b.h - 28);
    locoGrad.addColorStop(0, isFlashing ? '#ffffff' : '#44403c');
    locoGrad.addColorStop(1, isFlashing ? '#ffffff' : '#1c1917');
    ctx.fillStyle = locoGrad;
    ctx.beginPath();
    ctx.roundRect(18, 28, b.w - 24, b.h - 56, 4);
    ctx.fill();

    ctx.fillStyle = isFlashing ? '#ffffff' : '#991b1b';
    ctx.fillRect(0, 74, 60, b.h - 102);

    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(0, b.h - 28);
    ctx.lineTo(-34, b.h - 8);
    ctx.lineTo(0, b.h - 8);
    ctx.closePath();
    ctx.fill();

    const coreGlow = ctx.createRadialGradient(72, 108, 4, 72, 108, 34);
    coreGlow.addColorStop(0, '#ffffff');
    coreGlow.addColorStop(0.5, b.phase === 2 ? '#fef08a' : '#f97316');
    coreGlow.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = coreGlow;
    ctx.beginPath();
    ctx.arc(72, 108, 34, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#44403c';
    ctx.fillRect(115, -16, 62, 46);
    ctx.fillStyle = '#78716c';
    ctx.fillRect(92, -10, 32, 18);

    if (b.beamActive) {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.85)';
      ctx.fillRect(-980, b.beamY - b.y - 16, 1020, 32);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-980, b.beamY - b.y - 6, 1020, 12);
    }

    for (const wx of [48, 120, 196]) {
      ctx.fillStyle = '#1c1917';
      ctx.beginPath();
      ctx.arc(wx, b.h - 24, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawHazards(
  ctx: CanvasRenderingContext2D,
  hazards: BossHazardZone[],
  groundY: number,
  time: number
): void {
  for (const h of hazards) {
    const ratio = 1 - h.timer / h.maxTimer;
    const pulse = 0.35 + Math.sin(time * 24) * 0.2;
    ctx.fillStyle = `rgba(239, 68, 68, ${pulse})`;
    ctx.fillRect(h.x, groundY - 12, h.w, 12);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.85)';
    ctx.fillRect(h.x, groundY - 4, h.w * ratio, 4);
  }
}

function drawProjectiles(
  ctx: CanvasRenderingContext2D,
  projectiles: Projectile[],
  time: number
): void {
  for (const pr of projectiles) {
    ctx.save();
    ctx.translate(pr.x, pr.y);
    ctx.rotate(pr.angle);

    switch (pr.kind) {
      case 'jeruk': {
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(2, -1, pr.radius * 0.45, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'semangka': {
        ctx.fillStyle = '#16a34a';
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius + 1, 0, Math.PI);
        ctx.fill();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius - 1, 0, Math.PI);
        ctx.fill();
        break;
      }
      case 'pisang': {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, 10, -0.5, 1.8);
        ctx.stroke();
        break;
      }
      case 'nanas': {
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(-18, -4, 36, 8);
        ctx.fillStyle = '#eab308';
        ctx.fillRect(-14, -7, 28, 3);
        ctx.fillRect(-14, 4, 28, 3);
        break;
      }
      case 'durian': {
        ctx.fillStyle = '#84cc16';
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#365314';
        ctx.lineWidth = 2.5;
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10);
          ctx.lineTo(Math.cos(a) * 16, Math.sin(a) * 16);
          ctx.stroke();
        }
        break;
      }
      case 'durian_spike': {
        ctx.fillStyle = '#bef264';
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(-6, -4);
        ctx.lineTo(-6, 4);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'enemy_rocket':
      case 'boss_mortar': {
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(-10, -5, 20, 10);
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(-11, 0, 4 + Math.sin(time * 30), 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'boss_tire': {
        ctx.fillStyle = '#111827';
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#9ca3af';
        ctx.lineWidth = 3;
        ctx.stroke();
        break;
      }
      default: {
        ctx.fillStyle = pr.color || '#ef4444';
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius * 0.45, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
    }
    ctx.restore();
  }
}

function drawParticles(
  ctx: CanvasRenderingContext2D,
  particles: Particle[]
): void {
  for (const pt of particles) {
    const alpha = Math.max(0, pt.life / pt.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.angle);

    if (pt.shape === 'ring') {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 3;
      const expand = (1 - alpha) * pt.size * 2.8;
      ctx.beginPath();
      ctx.arc(0, 0, expand, 0, Math.PI * 2);
      ctx.stroke();
    } else if (pt.shape === 'square') {
      ctx.fillStyle = pt.color;
      ctx.fillRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size);
    } else if (pt.shape === 'shard') {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.moveTo(pt.size, 0);
      ctx.lineTo(-pt.size * 0.6, -pt.size * 0.5);
      ctx.lineTo(-pt.size * 0.6, pt.size * 0.5);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(0, 0, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawFloatingTexts(
  ctx: CanvasRenderingContext2D,
  texts: FloatingText[]
): void {
  for (const ft of texts) {
    const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.6);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `700 ${Math.round(18 * ft.scale)}px "Fredoka", sans-serif`;
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }
}
