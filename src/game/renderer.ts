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
  factory: '/src/assets/images/map_factory_realistic_1798611911188.jpg',
  fortress: '/src/assets/images/map_fortress_realistic_1798611911908.jpg',
};

const BOSS_SPRITE_URLS: Record<BossEntity['kind'], string> = {
  truk_bengkel: '/src/assets/images/boss_road_a.png',
  kapal_keruk: '/src/assets/images/boss_road_b.png',
  kereta_pantura: '/src/assets/images/boss_road_c.png',
  mech_gula: '/src/assets/images/boss_road_d.png',
  benteng_langit: '/src/assets/images/boss_road_e.png',
};

const backdropCache: Partial<Record<LevelConfig['theme'], HTMLImageElement>> = {};
const backdropTileCache: Partial<Record<LevelConfig['theme'], HTMLCanvasElement>> = {};
const bossSpriteCache: Partial<Record<BossEntity['kind'], HTMLImageElement>> = {};
const bossFlashMaskCache: Partial<Record<BossEntity['kind'], HTMLCanvasElement>> = {};
const glowSpriteCache: Record<string, HTMLCanvasElement> = {};
const themeGradCache: Partial<
  Record<
    string,
    {
      sky: CanvasGradient;
      haze: CanvasGradient;
      road: CanvasGradient;
      overlay: CanvasGradient | null;
    }
  >
> = {};
let preloadPromise: Promise<void> | null = null;

function getGlowSprite(color: string): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  let c = glowSpriteCache[color];
  if (!c) {
    c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const gctx = c.getContext('2d');
    if (gctx) {
      const g = gctx.createRadialGradient(32, 32, 2, 32, 32, 32);
      g.addColorStop(0, color);
      g.addColorStop(0.45, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      gctx.fillStyle = g;
      gctx.fillRect(0, 0, 64, 64);
    }
    glowSpriteCache[color] = c;
  }
  return c;
}

function getBossFlashMask(
  kind: BossEntity['kind'],
  img: HTMLImageElement
): HTMLCanvasElement | null {
  if (typeof document === 'undefined' || img.naturalWidth <= 0) return null;
  let c = bossFlashMaskCache[kind];
  if (!c) {
    c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const mctx = c.getContext('2d');
    if (mctx) {
      mctx.drawImage(img, 0, 0);
      mctx.globalCompositeOperation = 'source-in';
      mctx.fillStyle = '#ffffff';
      mctx.fillRect(0, 0, c.width, c.height);
    }
    bossFlashMaskCache[kind] = c;
  }
  return c;
}

function getBackdropImage(theme: LevelConfig['theme']): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  let img = backdropCache[theme];
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = BACKDROP_URLS[theme];
    backdropCache[theme] = img;
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

function getBackdropTile(
  theme: LevelConfig['theme'],
  img: HTMLImageElement,
  drawH: number
): HTMLCanvasElement | null {
  if (typeof document === 'undefined' || img.naturalWidth <= 0) return null;
  const cached = backdropTileCache[theme];
  if (cached && cached.height === drawH) return cached;

  const drawW = Math.max(1, Math.round((img.naturalWidth / img.naturalHeight) * drawH));
  // Bake a seamless mirrored pair (normal + flipped) once so parallax scroll uses 1-2 plain drawImage calls!
  const c = document.createElement('canvas');
  c.width = drawW * 2;
  c.height = drawH;
  const bctx = c.getContext('2d');
  if (bctx) {
    bctx.drawImage(img, 0, 0, drawW, drawH);
    bctx.save();
    bctx.translate(drawW * 2, 0);
    bctx.scale(-1, 1);
    bctx.drawImage(img, 0, 0, drawW, drawH);
    bctx.restore();
  }
  backdropTileCache[theme] = c;
  return c;
}

function getBossSprite(kind: BossEntity['kind']): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  let img = bossSpriteCache[kind];
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = BOSS_SPRITE_URLS[kind];
    bossSpriteCache[kind] = img;
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

/**
 * Shared one-time preloader used by SplashScreen so all 5 map backdrops,
 * all 5 Road Destroyer boss sprites, and flash masks stay cached for the whole session.
 */
export function preloadGameAssets(
  onProgress?: (loaded: number, total: number) => void
): Promise<void> {
  if (preloadPromise) return preloadPromise;

  const tasks: Array<{ kind: 'backdrop' | 'boss' | 'extra'; key: string; url: string }> = [
    {
      kind: 'extra',
      key: 'title',
      url: '/src/assets/images/arjawinangun_title_art_1796454628955.jpg',
    },
    ...(Object.entries(BACKDROP_URLS) as Array<[LevelConfig['theme'], string]>).map(
      ([key, url]) => ({ kind: 'backdrop' as const, key, url })
    ),
    ...(Object.entries(BOSS_SPRITE_URLS) as Array<[BossEntity['kind'], string]>).map(
      ([key, url]) => ({ kind: 'boss' as const, key, url })
    ),
  ];

  // Warm up glow sprites immediately
  ['#ffffff', '#fb923c', '#fde047', '#38bdf8', '#ef4444', '#2dd4bf', '#f97316', '#facc15'].forEach(
    (c) => getGlowSprite(c)
  );

  let loaded = 0;
  const total = tasks.length;
  onProgress?.(0, total);

  preloadPromise = Promise.all(
    tasks.map(
      (task) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.decoding = 'async';
          const finish = () => {
            if (task.kind === 'backdrop') {
              backdropCache[task.key as LevelConfig['theme']] = img;
            } else if (task.kind === 'boss') {
              const bossKind = task.key as BossEntity['kind'];
              bossSpriteCache[bossKind] = img;
              if (img.naturalWidth > 0) {
                getBossFlashMask(bossKind, img);
              }
            }
            loaded += 1;
            onProgress?.(loaded, total);
            resolve();
          };
          img.onload = finish;
          img.onerror = finish;
          img.src = task.url;
        })
    )
  ).then(() => undefined);

  return preloadPromise;
}

function getThemeGradients(
  ctx: CanvasRenderingContext2D,
  level: LevelConfig,
  viewH: number
) {
  const key = `${level.theme}_${level.groundY}_${viewH}`;
  let cached = themeGradCache[key];
  if (cached) return cached;

  const gY = level.groundY;
  const sky = ctx.createLinearGradient(0, 0, 0, gY);
  sky.addColorStop(0, level.skyTop);
  sky.addColorStop(0.6, level.skyMid);
  sky.addColorStop(1, level.skyHorizon);

  const haze = ctx.createLinearGradient(0, gY - 260, 0, gY + 12);
  if (level.theme === 'market') {
    haze.addColorStop(0, 'rgba(28, 18, 16, 0.08)');
    haze.addColorStop(0.65, 'rgba(120, 53, 15, 0.22)');
    haze.addColorStop(1, 'rgba(28, 25, 23, 0.62)');
  } else if (level.theme === 'harbor') {
    haze.addColorStop(0, 'rgba(7, 20, 38, 0.12)');
    haze.addColorStop(0.65, 'rgba(15, 42, 68, 0.28)');
    haze.addColorStop(1, 'rgba(15, 23, 42, 0.68)');
  } else if (level.theme === 'factory') {
    haze.addColorStop(0, 'rgba(42, 18, 8, 0.10)');
    haze.addColorStop(0.62, 'rgba(154, 52, 18, 0.26)');
    haze.addColorStop(1, 'rgba(28, 16, 12, 0.72)');
  } else if (level.theme === 'fortress') {
    haze.addColorStop(0, 'rgba(15, 23, 42, 0.10)');
    haze.addColorStop(0.62, 'rgba(30, 58, 138, 0.26)');
    haze.addColorStop(1, 'rgba(12, 16, 36, 0.74)');
  } else {
    haze.addColorStop(0, 'rgba(18, 12, 24, 0.12)');
    haze.addColorStop(0.65, 'rgba(41, 24, 34, 0.30)');
    haze.addColorStop(1, 'rgba(24, 20, 26, 0.70)');
  }

  const road = ctx.createLinearGradient(0, gY, 0, viewH);
  if (level.theme === 'market') {
    road.addColorStop(0, '#3f3b37');
    road.addColorStop(0.18, '#292524');
    road.addColorStop(1, '#181615');
  } else if (level.theme === 'harbor') {
    road.addColorStop(0, '#334155');
    road.addColorStop(0.16, '#1e293b');
    road.addColorStop(1, '#0f172a');
  } else if (level.theme === 'factory') {
    road.addColorStop(0, '#44322a');
    road.addColorStop(0.18, '#2b1e18');
    road.addColorStop(1, '#17100d');
  } else if (level.theme === 'fortress') {
    road.addColorStop(0, '#273153');
    road.addColorStop(0.18, '#17203d');
    road.addColorStop(1, '#0b1024');
  } else {
    road.addColorStop(0, '#36333c');
    road.addColorStop(0.18, '#201e26');
    road.addColorStop(1, '#121016');
  }

  let overlay: CanvasGradient | null = null;
  if (level.theme === 'factory') {
    overlay = ctx.createLinearGradient(0, gY - 58, 0, gY + 6);
    overlay.addColorStop(0, 'rgba(251, 146, 60, 0)');
    overlay.addColorStop(1, 'rgba(194, 65, 12, 0.16)');
  } else if (level.theme === 'harbor') {
    overlay = ctx.createLinearGradient(0, gY - 45, 0, gY + 5);
    overlay.addColorStop(0, 'rgba(148, 163, 184, 0)');
    overlay.addColorStop(1, 'rgba(148, 163, 184, 0.12)');
  }

  cached = { sky, haze, road, overlay };
  themeGradCache[key] = cached;
  return cached;
}

export function renderGameWorld(
  ctx: CanvasRenderingContext2D,
  state: RenderWorldState
): void {
  const { viewW, viewH, cameraX, shakeX, shakeY, level, time } = state;
  const grads = getThemeGradients(ctx, level, viewH);

  ctx.save();
  // Opaque sky fill avoids needing clearRect on alpha:false canvas
  ctx.fillStyle = grads.sky;
  ctx.fillRect(0, 0, viewW, viewH);

  if (shakeX !== 0 || shakeY !== 0) {
    ctx.translate(shakeX, shakeY);
  }

  drawRealisticParallaxBackdrop(ctx, level, cameraX, viewW, time, grads.haze);

  // World-space transform
  ctx.save();
  ctx.translate(-cameraX, 0);

  drawRealisticGround(ctx, level, cameraX, viewW, viewH, time, state.player, grads.road);
  drawRealisticPlatforms(ctx, state.platforms, cameraX, viewW, level.groundY);
  drawHazards(ctx, state.hazards, level.groundY, time);
  drawCrates(ctx, state.crates, cameraX, viewW, level.groundY);
  drawPickups(ctx, state.pickups, cameraX, viewW, level.groundY, time);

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
  drawProjectiles(ctx, state.projectiles, cameraX, viewW, time);
  drawParticles(ctx, state.particles);
  drawFloatingTexts(ctx, state.floatingTexts);

  ctx.restore(); // end world transform

  // Atmospheric foreground weather/dust/light shafts
  drawAtmosphericOverlay(ctx, level, cameraX, viewW, viewH, time, grads.overlay);

  ctx.restore();
}

function drawRealisticParallaxBackdrop(
  ctx: CanvasRenderingContext2D,
  level: LevelConfig,
  cameraX: number,
  viewW: number,
  time: number,
  hazeGrad: CanvasGradient
): void {
  const gY = level.groundY;
  const img = getBackdropImage(level.theme);

  if (img) {
    // Draw from cached seamless mirrored-pair canvas (zero per-tile save/restore/scale!)
    const drawH = gY + 18;
    const tile = getBackdropTile(level.theme, img, drawH);
    if (tile) {
      const pairW = tile.width;
      const scrollX = ((cameraX * 0.22) % pairW + pairW) % pairW;
      let dx = -scrollX;
      while (dx < viewW) {
        ctx.drawImage(tile, dx, 0);
        dx += pairW;
      }
    }

    ctx.fillStyle = hazeGrad;
    ctx.fillRect(0, gY - 260, viewW, 272);
  }

  // Midground roadside utility poles & warm streetlamps (0.55x parallax)
  const poleStep = 380;
  const pStart = Math.floor((cameraX * 0.55) / poleStep) - 1;
  const pEnd = pStart + Math.ceil(viewW / poleStep) + 2;
  const bulbHex =
    level.theme === 'harbor'
      ? '#bae6fd'
      : level.theme === 'fortress'
      ? '#38bdf8'
      : level.theme === 'factory'
      ? '#fb923c'
      : '#fdba74';
  const bulbFill =
    level.theme === 'harbor'
      ? '#e0f2fe'
      : level.theme === 'fortress'
      ? '#38bdf8'
      : level.theme === 'factory'
      ? '#fb923c'
      : '#fef08a';
  const coneSprite = getGlowSprite(bulbHex);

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

    // Pre-baked radial glow sprite instead of allocating createRadialGradient every frame!
    if (coneSprite) {
      const flicker = 0.22 + Math.sin(time * 9 + i * 2) * 0.025;
      ctx.globalAlpha = flicker;
      ctx.drawImage(coneSprite, px - 58, gY - 252, 200, 220);
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = bulbFill;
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
  time: number,
  overlayGrad: CanvasGradient | null
): void {
  if (level.theme === 'mountain') {
    // Batched diagonal storm rain (single stroke call!)
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let r = 0; r < 34; r++) {
      const rx = ((r * 137 + time * 420 - cameraX * 0.4) % (viewW + 120)) - 60;
      const ry = (r * 89 + time * 880) % viewH;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 10, ry + 26);
    }
    ctx.stroke();
  } else if (level.theme === 'market') {
    // Warm sunlit dust motes
    ctx.fillStyle = 'rgba(254, 240, 138, 0.25)';
    for (let m = 0; m < 14; m++) {
      const mx = ((m * 193 - cameraX * 0.25 + time * 24) % viewW + viewW) % viewW;
      const my = 120 + ((m * 71 + Math.sin(time + m) * 20) % 440);
      ctx.fillRect(mx, my, 2.5, 2.5);
    }
  } else if (level.theme === 'factory') {
    if (overlayGrad) {
      ctx.fillStyle = overlayGrad;
      ctx.fillRect(0, level.groundY - 58, viewW, 64);
    }
    for (let e = 0; e < 20; e++) {
      const ex = ((e * 149 - cameraX * 0.35 + Math.sin(time * 2.2 + e) * 26) % viewW + viewW) % viewW;
      const ey = viewH - ((e * 67 + time * (52 + (e % 4) * 16)) % viewH);
      ctx.fillStyle = e % 2 === 0 ? 'rgba(253, 186, 116, 0.52)' : 'rgba(249, 115, 22, 0.45)';
      ctx.fillRect(ex, ey, 3, 3);
    }
  } else if (level.theme === 'fortress') {
    // Batched diagonal twilight storm rain (single stroke call!)
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.18)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let r = 0; r < 40; r++) {
      const rx = ((r * 127 + time * 480 - cameraX * 0.45) % (viewW + 140)) - 70;
      const ry = (r * 83 + time * 980) % viewH;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 14, ry + 30);
    }
    ctx.stroke();
    for (let s = 0; s < 16; s++) {
      const sx = ((s * 179 - cameraX * 0.3 + time * 30) % viewW + viewW) % viewW;
      const sy = 90 + ((s * 97 + Math.sin(time * 2.5 + s) * 28) % (level.groundY - 120));
      ctx.fillStyle = s % 3 === 0 ? 'rgba(244, 63, 94, 0.38)' : 'rgba(56, 189, 248, 0.46)';
      ctx.fillRect(sx, sy, 3.5, 3.5);
    }
  } else if (overlayGrad) {
    ctx.fillStyle = overlayGrad;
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
  player: PlayerRenderState,
  roadGrad: CanvasGradient
): void {
  const gY = level.groundY;
  const roadH = viewH - gY + 40;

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
          : level.theme === 'factory'
          ? 'rgba(234, 88, 12, 0.20)'
          : level.theme === 'fortress'
          ? 'rgba(34, 211, 238, 0.22)'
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

    // Weathered lane paint / themed deck trim
    if (level.theme === 'market' || level.theme === 'mountain') {
      ctx.fillStyle =
        level.theme === 'market'
          ? 'rgba(245, 158, 11, 0.45)'
          : 'rgba(226, 232, 240, 0.35)';
      ctx.fillRect(x + 28, gY + 56, 72, 6);
    } else if (level.theme === 'factory') {
      // Industrial copper-yellow hazard chevrons
      ctx.fillStyle = 'rgba(217, 119, 6, 0.55)';
      ctx.fillRect(x + 12, gY + 14, 48, 7);
      ctx.fillStyle = 'rgba(28, 25, 23, 0.72)';
      ctx.fillRect(x + 24, gY + 14, 10, 7);
      ctx.fillRect(x + 44, gY + 14, 10, 7);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(x + 88, gY + 46, 34, 8);
    } else if (level.theme === 'fortress') {
      // Cyber-steel glowing deck guide strips
      ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.fillRect(x + 20, gY + 13, 62, 4);
      ctx.fillStyle = 'rgba(244, 63, 94, 0.45)';
      ctx.fillRect(x + 98, gY + 13, 18, 4);
      ctx.fillStyle = 'rgba(30, 64, 175, 0.5)';
      ctx.fillRect(x + 16, gY + 52, 92, 5);
    } else {
      // Harbor dock steel tie-down cleats
      ctx.fillStyle = '#475569';
      ctx.fillRect(x + 40, gY + 14, 22, 6);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(x + 44, gY + 11, 5, 4);
      ctx.fillRect(x + 53, gY + 11, 5, 4);
    }
  }

  // Dynamic Muzzle Flash Ground Light Pool (pre-baked glow sprite)
  if (player.muzzleTimer > 0) {
    const glowSprite = getGlowSprite('#fde047');
    if (glowSprite) {
      const gx = player.x + player.w / 2 + player.facing * 26;
      ctx.globalAlpha = 0.36;
      ctx.drawImage(glowSprite, gx - 88, gY - 14, 176, 48);
      ctx.globalAlpha = 1;
    }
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
      // Steel/Timber support posts with concrete footings (flat crisp bevel, zero gradient alloc!)
      for (const postX of [p.x + 12, p.x + p.w - 20]) {
        const postH = groundY - (p.y + 14);
        ctx.fillStyle = '#44403c';
        ctx.fillRect(postX, p.y + 14, 8, postH);
        ctx.fillStyle = '#78716c';
        ctx.fillRect(postX + 2, p.y + 14, 3, postH);
        ctx.fillStyle = '#1c1917';
        ctx.fillRect(postX - 3, groundY - 6, 14, 6);
      }

      // Corrugated metal & striped fabric canopy
      ctx.fillStyle = p.color || '#b91c1c';
      ctx.fillRect(p.x, p.y, p.w, 12);
      ctx.fillStyle = '#292524';
      ctx.fillRect(p.x, p.y + 12, p.w, 6);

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
      ctx.fillStyle = base;
      ctx.fillRect(p.x, p.y, p.w, 30);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(p.x, p.y + 30, p.w, 16);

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
      ctx.fillStyle = p.color || '#475569';
      ctx.fillRect(p.x, p.y, p.w, 14);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(p.x, p.y + 14, p.w, 8);

      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(p.x, p.y, p.w, 3);
      ctx.fillStyle = '#0f172a';
      for (let bx = p.x + 12; bx < p.x + p.w - 10; bx += 24) {
        ctx.fillRect(bx - 2, p.y + 9, 4, 4);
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

    if (c.flashTimer > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(c.x, c.y, c.w, c.h);
      continue;
    }

    if (c.variant === 'steel') {
      ctx.fillStyle = '#475569';
      ctx.fillRect(c.x, c.y, c.w, c.h * 0.55);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(c.x, c.y + c.h * 0.55, c.w, c.h * 0.45);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.strokeRect(c.x + 1, c.y + 1, c.w - 2, c.h - 2);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(c.x + 6, c.y + c.h / 2 - 4, c.w - 12, 8);
    } else if (c.variant === 'basket') {
      ctx.fillStyle = '#d97706';
      ctx.fillRect(c.x, c.y, c.w, c.h * 0.55);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(c.x, c.y + c.h * 0.55, c.w, c.h * 0.45);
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
      ctx.fillStyle = '#b45309';
      ctx.fillRect(c.x, c.y, c.w, c.h * 0.55);
      ctx.fillStyle = '#582909';
      ctx.fillRect(c.x, c.y + c.h * 0.55, c.w, c.h * 0.45);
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
  }
}

function drawPickups(
  ctx: CanvasRenderingContext2D,
  pickups: Pickup[],
  cameraX: number,
  viewW: number,
  groundY: number,
  time: number
): void {
  const haloSprite = getGlowSprite('#fde047');

  for (const p of pickups) {
    if (p.x + p.w < cameraX - 80 || p.x > cameraX + viewW + 80) continue;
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

      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.arc(cx, cy - 36, 20, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
    }

    if (haloSprite) {
      ctx.globalAlpha = 0.34;
      ctx.drawImage(haloSprite, cx - 22, cy - 22, 44, 44);
      ctx.globalAlpha = 1;
    }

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

const ANIME_INK = '#1b1128';

function drawAnimeEye(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  irisColor: string,
  highlightColor = '#ffffff',
  angryTilt = 0,
  pupilOffsetX = 0.6
): void {
  // Large expressive white sclera
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // Clip iris & pupil inside sclera
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();

  // Vivid anime iris
  ctx.fillStyle = irisColor;
  ctx.beginPath();
  ctx.ellipse(x + pupilOffsetX, y + 0.4, rx * 0.72, ry * 0.78, 0, 0, Math.PI * 2);
  ctx.fill();

  // Lower luminous iris crescent
  ctx.fillStyle = highlightColor;
  ctx.globalAlpha = 0.35;
  ctx.beginPath();
  ctx.ellipse(x + pupilOffsetX, y + ry * 0.48, rx * 0.45, ry * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Deep pupil
  ctx.fillStyle = ANIME_INK;
  ctx.beginPath();
  ctx.ellipse(x + pupilOffsetX * 1.15, y + 0.2, rx * 0.38, ry * 0.44, 0, 0, Math.PI * 2);
  ctx.fill();

  // Classic twin white anime sparkle catchlights
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + pupilOffsetX * 0.4 - rx * 0.22, y - ry * 0.34, Math.max(0.9, rx * 0.3), 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + pupilOffsetX * 1.2 + rx * 0.22, y + ry * 0.22, Math.max(0.55, rx * 0.16), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Sclera ink outline + thick upper curved anime eyelash
  ctx.strokeStyle = ANIME_INK;
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 2.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - rx - 0.6, y - ry * 0.35 + angryTilt);
  ctx.quadraticCurveTo(x, y - ry * 1.18, x + rx + 0.8, y - ry * 0.22 - angryTilt);
  ctx.stroke();
}

function drawAnimeStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  innerR: number,
  points: number,
  fill: string,
  stroke?: string
): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const ang = (i * Math.PI) / points - Math.PI / 2;
    const px = x + Math.cos(ang) * r;
    const py = y + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.4;
    ctx.stroke();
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
  drawContactShadow(ctx, footX, footY, groundY, p.crouching ? 32 : 27);

  if (p.invulnTimer > 0 && Math.floor(time * 24) % 2 === 0) {
    return;
  }

  const CHAR_SCALE = 1.44;
  ctx.save();
  ctx.translate(footX, footY);
  ctx.scale(p.facing * p.squashX * CHAR_SCALE, p.squashY * CHAR_SCALE);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Super-Shonen Golden Aura when Kopi Overdrive is active!
  if (p.overdriveTimer > 0) {
    ctx.save();
    const flamePulse = Math.sin(time * 24) * 3;
    ctx.fillStyle = 'rgba(253, 224, 71, 0.34)';
    ctx.beginPath();
    ctx.moveTo(-22, 0);
    ctx.lineTo(-27 - flamePulse, -28);
    ctx.lineTo(-14, -22);
    ctx.lineTo(-18, -56 - flamePulse);
    ctx.lineTo(-4, -46);
    ctx.lineTo(0, -78 - flamePulse * 1.4);
    ctx.lineTo(8, -48);
    ctx.lineTo(20, -60 - flamePulse);
    ctx.lineTo(15, -24);
    ctx.lineTo(26 + flamePulse, -30);
    ctx.lineTo(22, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Kelapa Shield Anime Energy Bubble
  if (p.armor > 0) {
    ctx.fillStyle = 'rgba(52, 211, 153, 0.14)';
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, -34, 27, 40, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Crisp glossy anime bubble highlight
    ctx.strokeStyle = 'rgba(236, 253, 245, 0.85)';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(0, -34, 22, -2.5, -1.75);
    ctx.stroke();
  }

  const crouchY = p.crouching ? 20 : 0;
  const speedRatio = Math.min(1, Math.abs(p.vx) / 280);
  const runPhase = p.animTime * 16;
  const bodyBob =
    p.onGround && speedRatio > 0.1 ? Math.abs(Math.sin(runPhase)) * -3.8 : 0;

  // Dynamic cel-shaded anime leg helper with oversized chunky shonen sneakers
  const drawLeg = (
    hipX: number,
    hipY: number,
    phaseOffset: number,
    isBack: boolean
  ) => {
    let kneeX = hipX;
    let kneeY = hipY + 11;
    let ankleX = hipX;
    let ankleY = -5;

    if (p.crouching) {
      kneeX = hipX + (isBack ? -6 : 9);
      kneeY = hipY + 8;
      ankleX = hipX + (isBack ? -7 : 8);
      ankleY = -4;
    } else if (!p.onGround) {
      kneeX = hipX + (isBack ? -6 : 9);
      kneeY = hipY + 9;
      ankleX = hipX + (isBack ? -12 : 6);
      ankleY = -8;
    } else if (speedRatio > 0.1) {
      const s = Math.sin(runPhase + phaseOffset);
      const c = Math.cos(runPhase + phaseOffset);
      kneeX = hipX + s * 10;
      kneeY = hipY + 10 - Math.max(0, c) * 4;
      ankleX = hipX + s * 13 - c * 4;
      ankleY = -4 - Math.max(0, c) * 5;
    }

    // Bold anime outer ink stroke
    ctx.strokeStyle = ANIME_INK;
    ctx.lineWidth = 11.2;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(kneeX, kneeY);
    ctx.lineTo(ankleX, ankleY);
    ctx.stroke();

    // Vibrant indigo-slate anime trousers (cel-shaded back vs front)
    ctx.strokeStyle = isBack ? '#312e81' : '#3b4a7a';
    ctx.lineWidth = 7.8;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(kneeX, kneeY);
    ctx.lineTo(ankleX, ankleY);
    ctx.stroke();

    // Hard cel-highlight edge on front leg
    if (!isBack) {
      ctx.strokeStyle = '#60a5fa';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(hipX + 1.8, hipY + 1);
      ctx.lineTo(kneeX + 1.6, kneeY - 1);
      ctx.stroke();
    }

    // Chunky anime sneaker-boot (bright orange-red & white rubber sole!)
    ctx.fillStyle = isBack ? '#c2410c' : '#f97316';
    ctx.strokeStyle = ANIME_INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(ankleX - 5, ankleY - 3.5, 16, 8, [4, 6, 2, 2]);
    ctx.fill();
    ctx.stroke();
    // White anime sneaker toe stripe & sole
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(ankleX - 4.2, ankleY + 2.2, 14.4, 2.2);
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(ankleX + 1, ankleY - 0.5, 2, 0, Math.PI * 2);
    ctx.fill();
  };

  // 1. Back Leg
  drawLeg(-3, -24 + crouchY + bodyBob, Math.PI, true);

  // 2. Cute Chunky Delivery Backpack (cel-shaded anime wooden crate + leaf charm!)
  const packY = -51 + crouchY + bodyBob;
  ctx.fillStyle = '#d97706';
  ctx.strokeStyle = ANIME_INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-24, packY, 18, 28, 5);
  ctx.fill();
  // Hard cel-shadow band on left side of crate
  ctx.fillStyle = '#92400e';
  ctx.beginPath();
  ctx.roundRect(-23.2, packY + 1, 7, 26, [4, 0, 0, 4]);
  ctx.fill();
  // Glossy top rim
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(-19, packY + 1.5, 11, 4);
  ctx.stroke();

  // Cream tape band & red heart/star seal
  ctx.fillStyle = '#fef9c3';
  ctx.fillRect(-23, packY + 12, 16, 4.5);
  drawAnimeStar(ctx, -14.5, packY + 14.2, 4.2, 2.1, 5, '#ef4444');
  // Little green leaf peeking out of the parcel box!
  ctx.fillStyle = '#4ade80';
  ctx.strokeStyle = ANIME_INK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(-18, packY - 3, 5.5, 3, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 3. Front Leg
  drawLeg(3.5, -24 + crouchY + bodyBob, 0, false);

  // 4. Torso: Crisp cel-shaded anime courier hoodie-jacket (emerald + gold!)
  const torsoY = -46 + crouchY + bodyBob;
  ctx.fillStyle = '#22c55e';
  ctx.strokeStyle = ANIME_INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-10.5, torsoY, 21, 24, 6);
  ctx.fill();
  // Hard cel-shadow on back half
  ctx.fillStyle = '#15803d';
  ctx.beginPath();
  ctx.roundRect(-9.8, torsoY + 1, 9, 22, [5, 0, 0, 5]);
  ctx.fill();
  // White zipper collar + glowing amber sash stripe
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(-7, torsoY - 2, 14, 6.5, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#facc15';
  ctx.fillRect(-9.5, torsoY + 10.5, 19, 4);
  ctx.fillStyle = '#fef9c3';
  ctx.fillRect(2, torsoY + 11.2, 6, 1.5);
  // Belt + gold buckle
  ctx.fillStyle = '#78350f';
  ctx.fillRect(-10.5, torsoY + 18, 21, 4.5);
  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = ANIME_INK;
  ctx.lineWidth = 1.2;
  ctx.fillRect(1.5, torsoY + 17.8, 6, 4.8);
  ctx.strokeRect(1.5, torsoY + 17.8, 6, 4.8);

  // Re-stroke torso crisp ink border
  ctx.strokeStyle = ANIME_INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-10.5, torsoY, 21, 24, 6);
  ctx.stroke();

  // 5. Big Expressive Chibi-Anime Head!
  const headY = -58 + crouchY + bodyBob;
  // Fluffy anime neck collar / scarf
  ctx.fillStyle = '#ef4444';
  ctx.strokeStyle = ANIME_INK;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.roundRect(-10, torsoY - 4, 20, 6.5, 3.2);
  ctx.fill();
  ctx.stroke();

  // Back spiky anime hair silhouette behind head
  ctx.fillStyle = '#1e1b4b';
  ctx.strokeStyle = ANIME_INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-11, headY + 2);
  ctx.lineTo(-19, headY + 1);
  ctx.lineTo(-14, headY - 6);
  ctx.lineTo(-21, headY - 12);
  ctx.lineTo(-11, headY - 13);
  ctx.lineTo(-13, headY - 21);
  ctx.lineTo(-4, headY - 16);
  ctx.lineTo(2, headY - 23);
  ctx.lineTo(6, headY - 16);
  ctx.lineTo(14, headY - 18);
  ctx.lineTo(12, headY - 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rounded chibi-anime face with soft peach cel-shading
  ctx.fillStyle = '#ffe4c4';
  ctx.strokeStyle = ANIME_INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-10.5, headY - 10, 22, 20, [9, 9, 8, 9]);
  ctx.fill();
  // Hard warm cel-shadow along jaw/back cheek
  ctx.fillStyle = '#f5c293';
  ctx.beginPath();
  ctx.roundRect(-9.8, headY + 4, 19.6, 5.2, [0, 0, 7, 8]);
  ctx.fill();
  ctx.stroke();

  // Cute anime ear
  ctx.fillStyle = '#f5c293';
  ctx.beginPath();
  ctx.arc(-8.5, headY + 1.5, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rosy kawaii anime cheek blush!
  ctx.fillStyle = 'rgba(251, 113, 133, 0.52)';
  ctx.beginPath();
  ctx.ellipse(2.2, headY + 4.4, 3.2, 1.7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Huge Expressive Shonen Anime Eye
  drawAnimeEye(ctx, 5.8, headY + 0.3, 4.1, 4.8, '#d97706', '#fef08a', 0.4, 0.7);

  // Confident Anime Eyebrow & Action Grin / Open Shout when Firing!
  ctx.strokeStyle = ANIME_INK;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(1.6, headY - 5.2);
  ctx.lineTo(9.8, headY - 3.6);
  ctx.stroke();

  if (p.muzzleTimer > 0) {
    // Excited anime "battle grin / shout!"
    ctx.fillStyle = '#991b1b';
    ctx.strokeStyle = ANIME_INK;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(4.5, headY + 4.8, 5.2, 3.8, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(5.2, headY + 5.1, 3.8, 1.2);
  } else {
    ctx.strokeStyle = ANIME_INK;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(4, headY + 6.4);
    ctx.quadraticCurveTo(6.8, headY + 8.3, 9.2, headY + 5.8);
    ctx.stroke();
  }

  // Front Anime Bangs & Glossy Indigo Hair Halo Ring!
  ctx.fillStyle = '#25215c';
  ctx.strokeStyle = ANIME_INK;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.arc(0.5, headY - 7.5, 11.8, Math.PI * 0.92, Math.PI * 2.08);
  ctx.lineTo(13, headY - 3.5);
  ctx.lineTo(8.5, headY - 7);
  ctx.lineTo(5, headY - 3.2);
  ctx.lineTo(1, headY - 7.2);
  ctx.lineTo(-3.5, headY - 2.5);
  ctx.lineTo(-7.5, headY - 6.5);
  ctx.lineTo(-12, headY - 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Iconic Anime Glossy Hair Highlight Arc
  ctx.strokeStyle = '#818cf8';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0.5, headY - 8.2, 8.2, -2.55, -1.65);
  ctx.stroke();

  // Bouncy Ahoge (signature anime hair tuft!)
  const ahogeWave = Math.sin(time * 10 + speedRatio * 4) * 2.5;
  ctx.strokeStyle = ANIME_INK;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-1, headY - 18.5);
  ctx.quadraticCurveTo(3 + ahogeWave * 0.6, headY - 27, -4 + ahogeWave, headY - 28.5);
  ctx.stroke();
  ctx.strokeStyle = '#4338ca';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Crimson Shonen Hachimaki Headband + Fluttering Dramatic Tails
  ctx.fillStyle = '#ef4444';
  ctx.strokeStyle = ANIME_INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(-12, headY - 9.2, 24.5, 5.4, 2.6);
  ctx.fill();
  ctx.stroke();
  // Cute white forehead badge plate
  ctx.fillStyle = '#fef9c3';
  ctx.fillRect(3, headY - 8.6, 7.5, 4);
  ctx.strokeStyle = ANIME_INK;
  ctx.lineWidth = 1.1;
  ctx.strokeRect(3, headY - 8.6, 7.5, 4);

  const tailWave = Math.sin(time * 17 + p.x * 0.05) * (3 + speedRatio * 4);
  ctx.lineCap = 'round';
  for (const [dy, len, mul] of [
    [-7, 29, 1.3],
    [-4.8, 24, -0.8],
  ] as Array<[number, number, number]>) {
    ctx.strokeStyle = ANIME_INK;
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.moveTo(-11, headY + dy);
    ctx.quadraticCurveTo(-19, headY + dy - 3 + tailWave * mul, -len, headY + dy + 2 + tailWave * mul * 1.1);
    ctx.stroke();
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3.2;
    ctx.stroke();
  }

  // 6. Articulated Arm & Super-Chunky Cel-Shaded Anime Fruit Blaster
  const shoulderX = 1.8;
  const shoulderY = torsoY + 8.5;
  ctx.save();
  ctx.translate(shoulderX, shoulderY);
  const localAngle = p.facing === 1 ? p.aimAngle : Math.PI - p.aimAngle;
  ctx.rotate(localAngle);

  // Recoil kick when firing
  const recoil = p.muzzleTimer > 0 ? -2.8 : 0;
  ctx.translate(recoil, 0);

  // Puffed sleeve + forearm + cute chunky fingerless glove
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = ANIME_INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(-3.5, -4.5, 8.5, 9, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffe4c4';
  ctx.fillRect(4.5, -2.8, 8.5, 5.6);
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.roundRect(10.5, -3.8, 6.8, 7.6, 2.5);
  ctx.fill();
  ctx.stroke();

  const gunMeta: Record<FruitWeaponId, [string, string, string]> = {
    jeruk: ['#fb923c', '#fef08a', '#ea580c'],
    semangka: ['#22c55e', '#fb7185', '#15803d'],
    pisang: ['#facc15', '#fef9c3', '#ca8a04'],
    nanas: ['#eab308', '#fef9c3', '#16a34a'],
  };
  const [chamberColor, glowColor, shroudColor] = gunMeta[p.activeWeapon];

  // Cel-shaded anime blaster body
  ctx.fillStyle = '#475569';
  ctx.strokeStyle = ANIME_INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(2, -6.5, 24, 12, 4);
  ctx.fill();
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(3, 0.5, 22, 4.5);
  ctx.stroke();

  // Grip
  ctx.fillStyle = '#b45309';
  ctx.fillRect(4.5, 4, 6, 7);
  ctx.strokeRect(4.5, 4, 6, 7);

  // Glossy Fruit Core Tank
  ctx.fillStyle = chamberColor;
  ctx.beginPath();
  ctx.roundRect(8, -10.5, 13.5, 9.5, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = glowColor;
  ctx.beginPath();
  ctx.roundRect(10.5, -8.5, 8.5, 3, 1.5);
  ctx.fill();

  // Chunky Barrel Nozzle
  ctx.fillStyle = shroudColor;
  ctx.beginPath();
  ctx.roundRect(23.5, -5.8, 8.5, 10.6, 2.5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(28, -4.5, 3.5, 8);

  // Punchy Anime Star Muzzle Flash!
  if (p.muzzleTimer > 0) {
    drawAnimeStar(ctx, 37, -0.5, 16, 6.5, 7, '#fef08a', '#f97316');
    drawAnimeStar(ctx, 37, -0.5, 8.5, 4, 6, '#ffffff');
  }

  ctx.restore();

  if (p.meleeTimer > 0) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(18, torsoY + 10, 32, -1.15, 1.15);
    ctx.stroke();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3.5;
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
    ctx.roundRect(-e.w / 2, -e.h, e.w, e.h, 10);
    ctx.fill();
    ctx.restore();
    return;
  }

  const ENEMY_SCALE = 1.44;
  ctx.scale(e.facing * ENEMY_SCALE, ENEMY_SCALE);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const walk = Math.sin(e.animTime * 13) * 6;
  const bob = Math.abs(Math.sin(e.animTime * 13)) * -2;

  switch (e.kind) {
    case 'bandit':
    case 'sniper': {
      const isSniper = e.kind === 'sniper';
      const topColor = isSniper ? '#6366f1' : '#14b8a6';
      const shadowColor = isSniper ? '#3730a3' : '#0f766e';
      const scarfColor = isSniper ? '#f43f5e' : '#facc15';

      // Legs
      ctx.strokeStyle = ANIME_INK;
      ctx.lineWidth = 9.4;
      ctx.beginPath();
      ctx.moveTo(-4, -20 + bob);
      ctx.lineTo(-5 + walk * 0.65, -4);
      ctx.moveTo(4, -20 + bob);
      ctx.lineTo(5 - walk * 0.65, -4);
      ctx.stroke();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 6.2;
      ctx.stroke();

      // Chunky boots
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = ANIME_INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-9 + walk * 0.65, -6, 11.5, 6.2, 3);
      ctx.roundRect(0.2 - walk * 0.65, -6, 11.5, 6.2, 3);
      ctx.fill();
      ctx.stroke();

      // Cel-shaded anime jacket
      ctx.fillStyle = topColor;
      ctx.beginPath();
      ctx.roundRect(-10.5, -40 + bob, 21, 21, 6);
      ctx.fill();
      ctx.fillStyle = shadowColor;
      ctx.beginPath();
      ctx.roundRect(-9.8, -39 + bob, 9, 19, [5, 0, 0, 5]);
      ctx.fill();
      ctx.stroke();

      // Fluttering anime ninja scarf!
      const sw = Math.sin(time * 14 + e.id) * 3;
      ctx.strokeStyle = ANIME_INK;
      ctx.lineWidth = 6.2;
      ctx.beginPath();
      ctx.moveTo(-7, -38 + bob);
      ctx.quadraticCurveTo(-18, -39 + bob + sw, -25, -33 + bob + sw * 1.2);
      ctx.stroke();
      ctx.strokeStyle = scarfColor;
      ctx.lineWidth = 3.2;
      ctx.stroke();

      // Oversized Chibi-Anime Villain Head
      const hy = -51 + bob;
      ctx.fillStyle = '#ffe4c4';
      ctx.strokeStyle = ANIME_INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-9.5, hy - 9, 20, 19, [9, 9, 8, 8]);
      ctx.fill();
      ctx.stroke();

      // Spiky dark hair / shinobi hood
      ctx.fillStyle = isSniper ? '#1e1b4b' : '#0f766e';
      ctx.beginPath();
      ctx.arc(0, hy - 5.5, 11.5, Math.PI * 0.9, Math.PI * 2.1);
      ctx.lineTo(10, hy - 4);
      ctx.lineTo(-10, hy - 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Spiky back tuft
      ctx.beginPath();
      ctx.moveTo(-10, hy - 6);
      ctx.lineTo(-17, hy - 11);
      ctx.lineTo(-6, hy - 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Anime headband metal plate
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(0.5, hy - 9, 8.5, 4.2);
      ctx.strokeStyle = ANIME_INK;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(0.5, hy - 9, 8.5, 4.2);

      // Expressive fierce anime eye / sniper visor
      if (isSniper) {
        ctx.fillStyle = '#fb7185';
        ctx.strokeStyle = ANIME_INK;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(1, hy - 3.5, 9.5, 6.2, 2.5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(2.5, hy - 2.3, 4.2, 1.8);
      } else {
        drawAnimeEye(ctx, 5, hy + 0.5, 3.6, 4.1, '#ef4444', '#fde047', 1.5, 0.8);
      }

      // Chunky Anime Blaster Rifle
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = ANIME_INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-2, -33 + bob, isSniper ? 35 : 26, 7.2, 2.8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = scarfColor;
      ctx.fillRect(isSniper ? 28 : 19, -34 + bob, 4.5, 9.2);
      ctx.strokeRect(isSniper ? 28 : 19, -34 + bob, 4.5, 9.2);
      break;
    }
    case 'scooter': {
      // Headlight beam
      const beam = ctx.createLinearGradient(22, -34, 110, -28);
      beam.addColorStop(0, 'rgba(254, 240, 138, 0.52)');
      beam.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(22, -36);
      ctx.lineTo(110, -56);
      ctx.lineTo(110, -10);
      ctx.closePath();
      ctx.fill();

      // Puffy cartoon exhaust cloud behind scooter
      ctx.fillStyle = 'rgba(248, 250, 252, 0.8)';
      ctx.strokeStyle = ANIME_INK;
      ctx.lineWidth = 1.2;
      const puff = Math.sin(time * 22 + e.id) * 2.5;
      ctx.beginPath();
      ctx.arc(-31, -13 + puff * 0.4, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Exhaust pipe
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = ANIME_INK;
      ctx.lineWidth = 1.6;
      ctx.fillRect(-27, -16, 15, 5);
      ctx.strokeRect(-27, -16, 15, 5);

      // Cute Rounded Anime Moped Body (glossy coral-pink!)
      ctx.fillStyle = '#fb7185';
      ctx.strokeStyle = ANIME_INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-25, -29, 49, 17, [8, 11, 6, 8]);
      ctx.fill();
      ctx.fillStyle = '#e11d48';
      ctx.beginPath();
      ctx.roundRect(-24, -19, 47, 6.2, [0, 0, 5, 7]);
      ctx.fill();
      ctx.stroke();

      // Cream front shield + round smiling anime headlamp
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.roundRect(10, -45, 11, 24, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(21, -37, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Fat Cartoon Tires with bright yellow star rims!
      for (const wx of [-15, 16]) {
        ctx.fillStyle = ANIME_INK;
        ctx.beginPath();
        ctx.arc(wx, -10.5, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.arc(wx, -10.5, 5.2, 0, Math.PI * 2);
        ctx.fill();
        drawAnimeStar(ctx, wx, -10.5, 4.5, 2.1, 4, '#f59e0b');
      }

      // Chibi Bosozoku Anime Rider
      const sw = Math.sin(time * 20 + e.id) * 3;
      ctx.strokeStyle = ANIME_INK;
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(-7, -43);
      ctx.quadraticCurveTo(-21, -46 + sw, -30, -41 - sw);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.8;
      ctx.stroke();

      ctx.fillStyle = '#3b82f6';
      ctx.strokeStyle = ANIME_INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-12, -46, 19, 20, 6);
      ctx.fill();
      ctx.stroke();

      // Big glossy yellow round anime helmet
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(0, -56, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // White shine spot on helmet
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.ellipse(-4, -62, 4.5, 2.3, -0.45, 0, Math.PI * 2);
      ctx.fill();
      // Bright cyan anime visor
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.roundRect(1.5, -59.5, 9.5, 6.8, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(3.2, -58.2, 4.5, 1.8);
      break;
    }
    case 'grenadier': {
      // Legs
      ctx.strokeStyle = ANIME_INK;
      ctx.lineWidth = 9.4;
      ctx.beginPath();
      ctx.moveTo(-4, -20 + bob);
      ctx.lineTo(-5 + walk * 0.55, -4);
      ctx.moveTo(4, -20 + bob);
      ctx.lineTo(5 - walk * 0.55, -4);
      ctx.stroke();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 6.2;
      ctx.stroke();

      // Chunky orange anime jacket
      ctx.fillStyle = '#f97316';
      ctx.strokeStyle = ANIME_INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-11.5, -41 + bob, 23, 22, 6);
      ctx.fill();
      ctx.fillStyle = '#c2410c';
      ctx.beginPath();
      ctx.roundRect(-10.8, -40 + bob, 9.5, 20, [5, 0, 0, 5]);
      ctx.fill();
      ctx.stroke();

      // Bandolier with glossy round mini-bombs
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-9, -39 + bob);
      ctx.lineTo(9, -22 + bob);
      ctx.stroke();
      for (const [bx, by] of [
        [-4, -34],
        [2, -28],
      ] as Array<[number, number]>) {
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = ANIME_INK;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(bx, by + bob, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Big expressive chibi-anime head & red captain beret
      const hy = -52 + bob;
      ctx.fillStyle = '#ffe4c4';
      ctx.strokeStyle = ANIME_INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-9.5, hy - 9, 20, 19, [9, 9, 8, 8]);
      ctx.fill();
      ctx.stroke();

      drawAnimeEye(ctx, 5, hy + 0.5, 3.8, 4.3, '#f97316', '#fef08a', 1.7, 0.8);

      // Mischievous open anime grin
      ctx.fillStyle = '#991b1b';
      ctx.beginPath();
      ctx.arc(5, hy + 6.5, 2.8, 0, Math.PI);
      ctx.fill();

      // Cute puffed anime red beret with star pin
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.ellipse(-1, hy - 10, 13, 6.2, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawAnimeStar(ctx, 5, hy - 10.5, 3.6, 1.8, 5, '#fef08a');
      break;
    }
    case 'shield': {
      // Heavy chibi-samurai legs
      ctx.strokeStyle = ANIME_INK;
      ctx.lineWidth = 9.8;
      ctx.beginPath();
      ctx.moveTo(-4, -20 + bob);
      ctx.lineTo(-5 + walk * 0.4, -4);
      ctx.moveTo(4, -20 + bob);
      ctx.lineTo(5 - walk * 0.4, -4);
      ctx.stroke();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 6.5;
      ctx.stroke();

      // Chunky navy samurai-riot armor
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = ANIME_INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-12, -43 + bob, 24, 24, 6);
      ctx.fill();
      ctx.stroke();

      // Head + Crested Kabuto-Style Anime Helmet!
      const hy = -53 + bob;
      ctx.fillStyle = '#ffe4c4';
      ctx.beginPath();
      ctx.roundRect(-9, hy - 8.5, 19, 17, 7);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(0, hy - 5.5, 11.5, Math.PI * 0.85, Math.PI * 2.15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Gold anime V-horn crest!
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(2, hy - 11);
      ctx.lineTo(-5, hy - 22);
      ctx.lineTo(3, hy - 15);
      ctx.lineTo(11, hy - 22);
      ctx.lineTo(5, hy - 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      drawAnimeEye(ctx, 4.5, hy, 3.5, 3.8, '#38bdf8', '#e0f2fe', 1.6, 0.7);

      // Giant Rounded Cel-Shaded Mecha Riot Shield
      if (e.shieldHp > 0) {
        ctx.fillStyle = '#94a3b8';
        ctx.strokeStyle = ANIME_INK;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(8, -56 + bob, 14, 52, 5);
        ctx.fill();
        ctx.fillStyle = '#475569';
        ctx.fillRect(15, -55 + bob, 6, 50);
        ctx.stroke();
        // Glossy cyan visor window
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.roundRect(10.5, -47 + bob, 9, 12, 2.5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(12, -45.5 + bob, 3, 7);
        // Yellow caution stripe
        ctx.fillStyle = '#facc15';
        ctx.fillRect(10, -22 + bob, 10, 5.5);
        ctx.strokeRect(10, -22 + bob, 10, 5.5);
      }
      break;
    }
    case 'copter': {
      const hover = Math.sin(time * 9 + e.id) * 4.5;
      ctx.translate(0, hover);

      // Cute skids
      ctx.strokeStyle = ANIME_INK;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-17, -9);
      ctx.lineTo(17, -9);
      ctx.moveTo(-10, -14);
      ctx.lineTo(-10, -9);
      ctx.moveTo(10, -14);
      ctx.lineTo(10, -9);
      ctx.stroke();

      // Tail fin
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = ANIME_INK;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(-22, -24);
      ctx.lineTo(-34, -32);
      ctx.lineTo(-32, -18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Chunky Kawaii-Mecha Wasp Drone Body
      ctx.fillStyle = '#60a5fa';
      ctx.beginPath();
      ctx.ellipse(0, -25, 27, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.ellipse(0, -19, 24, 9, 0, 0, Math.PI);
      ctx.fill();
      ctx.stroke();

      // Cute yellow hazard stripe
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-16, -30, 8, 12);

      // Big expressive anime drone eye-dome!
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(11, -25, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawAnimeEye(ctx, 13, -25, 5.2, 5.8, '#0284c7', '#7dd3fc', 0.8, 1.0);

      // Spinning cartoon rotor disc
      const bladeW = 16 + Math.abs(Math.sin(time * 44)) * 28;
      ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
      ctx.strokeStyle = ANIME_INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-bladeW, -46, bladeW * 2, 5.5, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, -43, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'bazooka': {
      // Thick anime boots & legs
      ctx.strokeStyle = ANIME_INK;
      ctx.lineWidth = 10.6;
      ctx.beginPath();
      ctx.moveTo(-4.5, -21 + bob);
      ctx.lineTo(-5.5, -4);
      ctx.moveTo(4.5, -21 + bob);
      ctx.lineTo(5.5, -4);
      ctx.stroke();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 7;
      ctx.stroke();

      // Broad Crimson Tough-Guy Aniki Armor Vest
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = ANIME_INK;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.roundRect(-13.5, -46 + bob, 27, 26, 6);
      ctx.fill();
      ctx.fillStyle = '#b91c1c';
      ctx.beginPath();
      ctx.roundRect(-12.5, -45 + bob, 11, 24, [5, 0, 0, 5]);
      ctx.fill();
      ctx.stroke();

      // Gold shoulder pauldron
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(-8, -42 + bob, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Big anime head + Pompadour hair + shiny sunglasses!
      const hy = -57 + bob;
      ctx.fillStyle = '#ffe4c4';
      ctx.beginPath();
      ctx.roundRect(-10, hy - 9, 20.5, 19, 8);
      ctx.fill();
      ctx.stroke();

      // Epic Anime Pompadour Hair!
      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath();
      ctx.moveTo(-10, hy - 6);
      ctx.quadraticCurveTo(-8, hy - 22, 16, hy - 18);
      ctx.quadraticCurveTo(18, hy - 10, 8, hy - 8);
      ctx.lineTo(-10, hy - 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#818cf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-2, hy - 15);
      ctx.quadraticCurveTo(5, hy - 17, 11, hy - 15);
      ctx.stroke();

      // Cool anime triangular shades with white glint!
      ctx.fillStyle = ANIME_INK;
      ctx.beginPath();
      ctx.roundRect(1, hy - 3.5, 10, 5.2, 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(3, hy - 2.4, 3.2, 1.5);

      // Oversized Chunky Anime Rocket Bazooka
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = ANIME_INK;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.roundRect(-15, -52 + bob, 44, 12.5, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(23, -53.5 + bob, 7.5, 15.5);
      ctx.strokeRect(23, -53.5 + bob, 7.5, 15.5);
      drawAnimeStar(ctx, 2, -45.8 + bob, 4.2, 2, 5, '#fef08a');
      break;
    }
    case 'jetpack': {
      const hover = Math.sin(time * 12 + e.id) * 4.5;
      ctx.translate(0, hover);

      // Layered anime thruster flames (deterministic sin flicker, zero Math.random in render!)
      const fl = 4 + Math.sin(time * 42 + e.id * 3) * 4.5;
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(-18, -19);
      ctx.lineTo(-11.5, 1 + fl);
      ctx.lineTo(-5, -19);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(-15.5, -19);
      ctx.lineTo(-11.5, -5 + fl * 0.6);
      ctx.lineTo(-7.5, -19);
      ctx.fill();

      // Chunky cel-shaded twin jetpack
      ctx.fillStyle = '#94a3b8';
      ctx.strokeStyle = ANIME_INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-18, -46, 12, 28, 4);
      ctx.fill();
      ctx.stroke();

      // Vibrant blue sky-ace flying suit
      ctx.fillStyle = '#3b82f6';
      ctx.beginPath();
      ctx.roundRect(-8, -47, 19, 27, 6);
      ctx.fill();
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(-7.2, -46, 8, 25);
      ctx.stroke();

      // Glossy White Sci-Fi Anime Helmet with cute cat-ear fins!
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(2.5, -56, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Cat-ear antenna fins
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.moveTo(-4, -64);
      ctx.lineTo(-8, -73);
      ctx.lineTo(1, -66);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Big glowing cyan anime visor
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.roundRect(2, -60, 10.5, 7.5, 3.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(5.5, -58, 3.2, 1.4, -0.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  // Classic Anime Shock/Alert Exclamation Bubble!
  if (e.state === 'windup') {
    const wy = -e.h / ENEMY_SCALE - 10;
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 3.2;
    ctx.font = '700 22px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeText('!', 0, wy);
    ctx.fillText('!', 0, wy);
  }

  if (e.kind === 'sniper' && e.state === 'windup') {
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.85)';
    ctx.lineWidth = 2.4;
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
    const bw = 48;
    const ratio = Math.max(0, e.hp / e.maxHp);
    ctx.fillStyle = ANIME_INK;
    ctx.beginPath();
    ctx.roundRect(e.x + e.w / 2 - bw / 2, e.y - 15, bw, 7.5, 4);
    ctx.fill();
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.roundRect(e.x + e.w / 2 - bw / 2 + 1.5, e.y - 13.5, Math.max(0, (bw - 3) * ratio), 4.5, 2.5);
    ctx.fill();
  }
}

const BOSS_MUZZLE_RATIOS: Record<BossEntity['kind'], { mx: number; my: number; ex: number; ey: number; glowColor: string }> = {
  truk_bengkel: { mx: 0.62, my: 0.08, ex: 0.94, ey: 0.56, glowColor: '#fb923c' },   // A: rear roof minigun
  kapal_keruk: { mx: 0.53, my: 0.16, ex: 0.92, ey: 0.62, glowColor: '#2dd4bf' },    // B: roof cannon turret
  kereta_pantura: { mx: 0.39, my: 0.09, ex: 0.93, ey: 0.58, glowColor: '#facc15' }, // C: armored roof turret + front buzzsaw
  mech_gula: { mx: 0.61, my: 0.07, ex: 0.92, ey: 0.55, glowColor: '#f97316' },      // D: rear minigun + front bulldozer plow
  benteng_langit: { mx: 0.27, my: 0.21, ex: 0.94, ey: 0.56, glowColor: '#38bdf8' }, // E: heavy main tank cannon
};

function drawRealisticBoss(
  ctx: CanvasRenderingContext2D,
  b: BossEntity,
  groundY: number,
  time: number
): void {
  drawContactShadow(ctx, b.x + b.w / 2, b.y + b.h, groundY, b.w * 0.48);

  const meta = BOSS_MUZZLE_RATIOS[b.kind];
  const img = getBossSprite(b.kind);
  const isFlashing = b.flashTimer > 0;
  const isCharging = b.state === 'ram_charge';
  const rumble = isCharging
    ? Math.sin(time * 48) * 2.8
    : Math.sin(time * (b.phase === 2 ? 12 : 7.5)) * 1.4;
  const recoilX =
    b.state === 'attack_special' || b.state === 'telegraph_primary'
      ? Math.sin(time * 36) * 2.4
      : 0;

  ctx.save();
  ctx.translate(b.x + recoilX, b.y + rumble);

  // Ram telegraph warning lane for A (wedge ram nose) and D (giant bulldozer plow)
  if (b.state === 'ram_telegraph') {
    const warnPulse = 0.2 + Math.sin(time * 28) * 0.12;
    ctx.fillStyle = `rgba(239, 68, 68, ${warnPulse})`;
    ctx.fillRect(-440, b.h - 96, 440, 92);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.72)';
    ctx.fillRect(-440, b.h - 8, 440, 5);
  }

  // Subtle trailing exhaust & tread dust behind the war vehicle
  for (let i = 0; i < 3; i++) {
    const phase = (time * (isCharging ? 3.4 : 1.7) + i * 0.33) % 1;
    const puffX = b.w * meta.ex + phase * (isCharging ? 78 : 42);
    const puffY = b.h * 0.84 - phase * 26;
    const puffR = 8 + phase * (isCharging ? 20 : 14);
    ctx.fillStyle = `rgba(203, 213, 225, ${(1 - phase) * 0.32})`;
    ctx.beginPath();
    ctx.arc(puffX, puffY, puffR, 0, Math.PI * 2);
    ctx.fill();
  }

  // Phase 2 subtle crimson/amber engine heat glow behind vehicle (pre-baked sprite!)
  if (b.phase === 2) {
    const heatSprite = getGlowSprite('#ef4444');
    if (heatSprite) {
      ctx.globalAlpha = 0.24 + Math.sin(time * 10) * 0.08;
      ctx.drawImage(heatSprite, -24, -18, b.w + 48, b.h + 32);
      ctx.globalAlpha = 1;
    }
  }

  // Slight tilt when ram-charging forward
  ctx.save();
  if (isCharging) {
    ctx.translate(b.w * 0.5, b.h * 0.85);
    ctx.rotate(-0.025);
    ctx.translate(-b.w * 0.5, -b.h * 0.85);
  }

  if (img) {
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(img, 0, 0, b.w, b.h);

    // Exact silhouette white hit-flash when struck by fruit weapons
    if (isFlashing) {
      const mask = getBossFlashMask(b.kind, img);
      if (mask) {
        ctx.save();
        ctx.globalAlpha = 0.68;
        ctx.drawImage(mask, 0, 0, b.w, b.h);
        ctx.restore();
      }
    }
  } else {
    // Fallback armored silhouette while sprite finishes loading
    ctx.fillStyle = isFlashing ? '#ffffff' : '#334155';
    ctx.beginPath();
    ctx.roundRect(10, 24, b.w - 20, b.h - 32, 12);
    ctx.fill();
  }
  ctx.restore();

  // Boss C (kereta_pantura): sparks & metallic glint along the giant front rotary buzzsaw wheel
  if (b.kind === 'kereta_pantura') {
    const sawX = b.w * 0.085;
    const sawY = b.h * 0.65;
    ctx.save();
    ctx.translate(sawX, sawY);
    ctx.rotate(-time * (b.phase === 2 ? 14 : 9));
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.55)';
    ctx.lineWidth = 2.5;
    for (let s = 0; s < 4; s++) {
      const ang = (s * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * 18, Math.sin(ang) * 18);
      ctx.lineTo(Math.cos(ang) * 34, Math.sin(ang) * 34);
      ctx.stroke();
    }
    ctx.restore();
    // Ground sparks kicking off bottom of buzzsaw blade
    for (let sp = 0; sp < 4; sp++) {
      const p = (time * 9 + sp * 0.25) % 1;
      ctx.fillStyle = sp % 2 === 0 ? '#fef08a' : '#f97316';
      ctx.beginPath();
      ctx.arc(sawX + 8 + p * 28, b.h - 8 - Math.sin(p * Math.PI) * 16, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Boss B (kapal_keruk): claw-strike energy slash effect when extending front spike ram
  if (b.kind === 'kapal_keruk' && b.clawOffset > 8) {
    const ext = Math.min(1, b.clawOffset / 140);
    ctx.save();
    ctx.fillStyle = `rgba(45, 212, 191, ${0.42 * ext})`;
    ctx.beginPath();
    ctx.moveTo(12, b.h * 0.56);
    ctx.lineTo(-14 - b.clawOffset, b.h * 0.44);
    ctx.lineTo(-22 - b.clawOffset, b.h * 0.62);
    ctx.lineTo(-14 - b.clawOffset, b.h * 0.78);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Weapon muzzle charge telegraph & gunfire flash aligned to exact barrel tip! (pre-baked glow sprite)
  const muzzleX = b.w * meta.mx;
  const muzzleY = b.h * meta.my;
  if (b.state === 'telegraph_primary' || b.state === 'telegraph_special') {
    const gSprite = getGlowSprite(meta.glowColor);
    if (gSprite) {
      const pulse = 1 + Math.sin(time * 36) * 0.22;
      const rad = (b.state === 'telegraph_special' ? 28 : 20) * pulse;
      ctx.drawImage(gSprite, muzzleX - rad, muzzleY - rad, rad * 2, rad * 2);
    }
  }

  // Active cannon laser beam firing straight across the arena from the turret barrel!
  if (b.beamActive) {
    const localBeamY = b.beamY - (b.y + rumble);
    const beamColor = b.phase === 2 ? 'rgba(244, 63, 94, 0.90)' : 'rgba(56, 189, 248, 0.90)';
    ctx.fillStyle = beamColor;
    ctx.fillRect(muzzleX - 1020, localBeamY - 22, 1020, 44);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(muzzleX - 1020, localBeamY - 9, 1020, 18);

    const flareSprite = getGlowSprite(meta.glowColor);
    if (flareSprite) {
      ctx.drawImage(flareSprite, muzzleX - 44, localBeamY - 44, 88, 88);
    }
  }

  // Headlight / aggressive visor glint for phase intensity
  const glintColor = b.phase === 2 ? '#ef4444' : meta.glowColor;
  ctx.fillStyle = glintColor;
  ctx.globalAlpha = 0.6 + Math.sin(time * 16) * 0.25;
  ctx.beginPath();
  ctx.arc(b.w * 0.14, b.h * 0.44, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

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
  cameraX: number,
  viewW: number,
  time: number
): void {
  for (const pr of projectiles) {
    if (pr.x < cameraX - 60 || pr.x > cameraX + viewW + 60) continue;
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
