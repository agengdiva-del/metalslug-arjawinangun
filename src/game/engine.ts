import { arcadeAudio } from './audio';
import { createLevels } from './levels';
import { PlayerRenderState, renderGameWorld } from './renderer';
import {
  BossEntity,
  BossHazardZone,
  Crate,
  DifficultyMode,
  Enemy,
  EnemyKind,
  FloatingText,
  FruitWeaponId,
  GameScreenState,
  HudSnapshot,
  LevelConfig,
  Particle,
  Pickup,
  PickupKind,
  Projectile,
} from './types';
import { PICKUP_LABELS, WEAPON_ORDER, WEAPONS } from './weapons';

const GRAVITY = 1800;
const JUMP_VEL = -750;
const PLAYER_SPEED = 310;
const HIGH_SCORE_KEY = 'arjawinangun_delivery_highscore_v1';
const MAX_PARTICLES = 120;
const MAX_PROJECTILES = 90;
const MAX_FLOATING_TEXTS = 24;

export class ArjawinangunEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHudUpdate: (hud: HudSnapshot) => void;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private elapsedTime = 0;

  private viewW = 1280;
  private viewH = 720;

  private screen: GameScreenState = 'TITLE_MENU';
  private difficulty: DifficultyMode = 'normal';
  private levels: LevelConfig[] = createLevels();
  private levelIndex = 0;
  private level: LevelConfig = this.levels[0];

  private nextId = 1;
  private hitstopTimer = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private cameraX = 0;

  // Input state
  private held = new Set<string>();
  private jumpBufferTimer = 0;
  private coyoteTimer = 0;
  private mouseDown = false;
  private mouseWorldX = 0;
  private mouseWorldY = 0;
  private useMouseAim = false;
  private touchHeld = {
    left: false,
    right: false,
    up: false,
    down: false,
    shoot: false,
  };

  // Player state
  private player: PlayerRenderState = {
    x: 110,
    y: 508,
    w: 52,
    h: 92,
    vx: 0,
    vy: 0,
    facing: 1,
    aimAngle: 0,
    crouching: false,
    onGround: true,
    animTime: 0,
    invulnTimer: 0,
    muzzleTimer: 0,
    meleeTimer: 0,
    activeWeapon: 'jeruk',
    armor: 0,
    overdriveTimer: 0,
    squashX: 1,
    squashY: 1,
  };

  private hp = 5;
  private maxHp = 5;
  private lives = 3;
  private score = 0;
  private highScore = 0;
  private combo = 0;
  private comboTimer = 0;
  private enemiesDefeated = 0;
  private packagesDelivered = 0;

  private ammo: Record<FruitWeaponId, number> = {
    jeruk: -1,
    semangka: 12,
    pisang: 0,
    nanas: 0,
  };
  private durianBombs = 5;
  private fireCooldown = 0;
  private bombCooldown = 0;
  private autoFire = true;

  // World entities
  private crates: Crate[] = [];
  private pickups: Pickup[] = [];
  private projectiles: Projectile[] = [];
  private enemies: Enemy[] = [];
  private boss: BossEntity | null = null;
  private hazards: BossHazardZone[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];

  private bossLocked = false;
  private bossWarningTimer = 0;
  private bossSpawned = false;
  private lastHudEmit = 0;

  constructor(
    canvas: HTMLCanvasElement,
    onHudUpdate: (hud: HudSnapshot) => void
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.onHudUpdate = onHudUpdate;

    try {
      const saved = localStorage.getItem(HIGH_SCORE_KEY);
      if (saved) this.highScore = Number(saved) || 0;
    } catch {
      this.highScore = 0;
    }

    this.resize();
    this.loadLevel(0, true);
    this.attachListeners();
    this.emitHud(true);
    this.startLoop();
  }

  private attachListeners(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleResize);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    this.canvas.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    this.canvas.addEventListener('mousemove', this.handleMouseMove);
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleResize);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.canvas.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    this.canvas.removeEventListener('mousemove', this.handleMouseMove);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
  }

  private handleResize = (): void => {
    this.resize();
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden && this.screen === 'PLAYING') {
      this.pauseGame();
    }
  };

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(320, rect.width || window.innerWidth);
    const h = Math.max(200, rect.height || window.innerHeight);
    // Cap DPR at 1.5 universally to guarantee smooth 60 FPS on phones & high-DPI browsers
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    this.viewH = 720;
    this.viewW = Math.max(920, Math.min(1920, Math.round((w / h) * 720)));

    const nextW = Math.round(this.viewW * dpr);
    const nextH = Math.round(this.viewH * dpr);
    if (this.canvas.width !== nextW || this.canvas.height !== nextH) {
      this.canvas.width = nextW;
      this.canvas.height = nextH;
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.level && this.rafId !== null) {
      this.render();
    }
  }

  private handleBlur = (): void => {
    this.held.clear();
    this.mouseDown = false;
    this.touchHeld = {
      left: false,
      right: false,
      up: false,
      down: false,
      shoot: false,
    };
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleMouseMove = (e: MouseEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * this.viewW;
    const ny = ((e.clientY - rect.top) / rect.height) * this.viewH;
    this.mouseWorldX = nx + this.cameraX;
    this.mouseWorldY = ny;
    if (this.mouseDown) {
      this.useMouseAim = true;
    }
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (this.screen !== 'PLAYING') return;
    this.handleMouseMove(e);
    if (e.button === 2) {
      this.throwDurianBomb();
    } else if (e.button === 0) {
      this.mouseDown = true;
      this.useMouseAim = true;
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.mouseDown = false;
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;

    if (
      [
        'Space',
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
      ].includes(code)
    ) {
      e.preventDefault();
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.screen === 'PLAYING') {
        this.pauseGame();
      } else if (this.screen === 'PAUSED') {
        this.resumeGame();
      }
      return;
    }

    if (this.screen !== 'PLAYING') return;

    this.held.add(code);
    this.useMouseAim = false;

    if (code === 'Space' || code === 'KeyX') {
      this.jumpBufferTimer = 0.11;
    }

    if (code === 'KeyK' || code === 'KeyC' || code === 'KeyG') {
      this.throwDurianBomb();
    }

    if (code === 'Digit1') this.selectWeapon('jeruk');
    if (code === 'Digit2') this.selectWeapon('semangka');
    if (code === 'Digit3') this.selectWeapon('pisang');
    if (code === 'Digit4') this.selectWeapon('nanas');
    if (code === 'KeyQ') this.cycleWeapon(-1);
    if (code === 'KeyE') this.cycleWeapon(1);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.held.delete(e.code);
  };

  public setTouchInput(
    key: 'left' | 'right' | 'up' | 'down' | 'shoot',
    pressed: boolean
  ): void {
    this.touchHeld[key] = pressed;
    this.useMouseAim = false;
  }

  public triggerTouchAction(action: 'jump' | 'bomb' | 'cycle'): void {
    if (this.screen !== 'PLAYING') return;
    if (action === 'jump') {
      this.jumpBufferTimer = 0.12;
    } else if (action === 'bomb') {
      this.throwDurianBomb();
    } else if (action === 'cycle') {
      this.cycleWeapon(1);
    }
  }

  public startNewGame(difficulty: DifficultyMode): void {
    arcadeAudio.click();
    this.difficulty = difficulty;
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.enemiesDefeated = 0;
    this.packagesDelivered = 0;
    this.lives = difficulty === 'hard' ? 2 : 3;
    this.maxHp = difficulty === 'hard' ? 4 : 5;
    this.hp = this.maxHp;
    this.player.armor = 0;
    this.ammo = {
      jeruk: -1,
      semangka: 12,
      pisang: 0,
      nanas: 0,
    };
    this.durianBombs = 5;
    this.player.activeWeapon = 'jeruk';
    this.loadLevel(0, false);
    this.screen = 'PLAYING';
    this.emitHud(true);
  }

  public nextLevel(): void {
    arcadeAudio.click();
    const nextIdx = this.levelIndex + 1;
    if (nextIdx >= this.levels.length) {
      this.screen = 'VICTORY';
      this.emitHud(true);
      return;
    }
    this.hp = Math.min(this.maxHp, this.hp + 2);
    this.durianBombs = Math.max(this.durianBombs, 4);
    this.loadLevel(nextIdx, false);
    this.screen = 'PLAYING';
    this.emitHud(true);
  }

  public restartCurrentLevel(): void {
    arcadeAudio.click();
    this.hp = this.maxHp;
    this.lives = this.difficulty === 'hard' ? 2 : 3;
    this.ammo = {
      jeruk: -1,
      semangka: 12,
      pisang: 0,
      nanas: 0,
    };
    this.durianBombs = 5;
    this.player.activeWeapon = 'jeruk';
    this.loadLevel(this.levelIndex, false);
    this.screen = 'PLAYING';
    this.emitHud(true);
  }

  public pauseGame(): void {
    if (this.screen === 'PLAYING') {
      this.held.clear();
      this.mouseDown = false;
      this.touchHeld = {
        left: false,
        right: false,
        up: false,
        down: false,
        shoot: false,
      };
      this.screen = 'PAUSED';
      this.render();
      this.emitHud(true);
    }
  }

  public resumeGame(): void {
    if (this.screen === 'PAUSED') {
      arcadeAudio.click();
      this.screen = 'PLAYING';
      this.lastTimestamp = performance.now();
      this.emitHud(true);
    }
  }

  public returnToTitle(): void {
    arcadeAudio.click();
    this.held.clear();
    this.mouseDown = false;
    this.loadLevel(0, true);
    this.screen = 'TITLE_MENU';
    this.emitHud(true);
  }

  public selectWeapon(id: FruitWeaponId): void {
    if (id !== 'jeruk' && this.ammo[id] <= 0) return;
    if (this.player.activeWeapon !== id) {
      this.player.activeWeapon = id;
      arcadeAudio.click();
      this.emitHud(true);
    }
  }

  public toggleAutoFire(): void {
    this.autoFire = !this.autoFire;
    arcadeAudio.click();
    this.emitHud(true);
  }

  public cycleWeapon(dir: 1 | -1): void {
    const idx = WEAPON_ORDER.indexOf(this.player.activeWeapon);
    for (let step = 1; step <= WEAPON_ORDER.length; step++) {
      const nextIdx =
        (idx + dir * step + WEAPON_ORDER.length) % WEAPON_ORDER.length;
      const cand = WEAPON_ORDER[nextIdx];
      if (cand === 'jeruk' || this.ammo[cand] > 0) {
        this.selectWeapon(cand);
        return;
      }
    }
  }

  private loadLevel(index: number, isBackdropPreview: boolean): void {
    this.levels = createLevels();
    this.levelIndex = index;
    this.level = this.levels[index];

    this.cameraX = 0;
    this.hitstopTimer = 0;
    this.shakeTimer = 0;
    this.bossLocked = false;
    this.bossWarningTimer = 0;
    this.bossSpawned = false;
    this.boss = null;
    this.hazards = [];
    this.projectiles = [];
    this.enemies = [];
    this.pickups = [];
    this.particles = [];
    this.floatingTexts = [];

    this.player.x = 110;
    this.player.y = this.level.groundY - this.player.h;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.facing = 1;
    this.player.aimAngle = 0;
    this.player.crouching = false;
    this.player.onGround = true;
    this.player.invulnTimer = isBackdropPreview ? 0 : 1.0;
    this.player.overdriveTimer = 0;
    this.player.squashX = 1;
    this.player.squashY = 1;

    this.crates = this.level.crates.map((c) => {
      const y = this.level.groundY + (c.yOffset ?? 0) - 48;
      return {
        id: this.nextId++,
        x: c.x,
        y,
        w: 48,
        h: 48,
        hp: c.variant === 'steel' ? 48 : 26,
        maxHp: c.variant === 'steel' ? 48 : 26,
        drop: c.drop,
        flashTimer: 0,
        variant: c.variant ?? 'wood',
      };
    });
  }

  private startLoop(): void {
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      if (this.screen === 'PLAYING') {
        this.update(dt);
        this.render();
      } else if (this.screen === 'TITLE_MENU') {
        this.elapsedTime += dt;
        this.cameraX = (this.elapsedTime * 35) % 1600;
        this.render();
      }

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private update(dt: number): void {
    this.elapsedTime += dt;

    // Hitstop freeze for heavy impacts
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateCameraShake(dt);
      return;
    }

    this.updateCameraShake(dt);
    this.updatePlayer(dt);
    this.updateWavesAndBossTrigger(dt);
    this.updateEnemies(dt);
    this.updateBoss(dt);
    this.updateHazards(dt);
    this.updateProjectiles(dt);
    this.updatePickups(dt);
    this.updateCrates(dt);
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
      }
    }

    this.lastHudEmit += dt;
    if (this.lastHudEmit >= 0.09) {
      this.lastHudEmit = 0;
      this.emitHud(false);
    }
  }

  private updateCameraShake(dt: number): void {
    if (this.shakeTimer > 0) {
      this.shakeTimer -= dt;
      if (this.shakeTimer <= 0) {
        this.shakeIntensity = 0;
      }
    }
  }

  private addShake(intensity: number, duration: number): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  private updatePlayer(dt: number): void {
    const p = this.player;

    if (p.invulnTimer > 0) p.invulnTimer -= dt;
    if (p.muzzleTimer > 0) p.muzzleTimer -= dt;
    if (p.meleeTimer > 0) p.meleeTimer -= dt;
    if (p.overdriveTimer > 0) p.overdriveTimer -= dt;
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.bombCooldown > 0) this.bombCooldown -= dt;

    // Smooth squash-and-stretch recovery
    p.squashX += (1 - p.squashX) * Math.min(1, dt * 14);
    p.squashY += (1 - p.squashY) * Math.min(1, dt * 14);

    const moveLeft =
      this.held.has('KeyA') ||
      this.held.has('ArrowLeft') ||
      this.touchHeld.left;
    const moveRight =
      this.held.has('KeyD') ||
      this.held.has('ArrowRight') ||
      this.touchHeld.right;
    const aimUp =
      this.held.has('KeyW') ||
      this.held.has('ArrowUp') ||
      this.touchHeld.up;
    const holdDown =
      this.held.has('KeyS') ||
      this.held.has('ArrowDown') ||
      this.touchHeld.down;

    let moveDir = 0;
    if (moveLeft) moveDir -= 1;
    if (moveRight) moveDir += 1;

    p.crouching = holdDown && p.onGround;
    const speedMult = p.overdriveTimer > 0 ? 1.18 : 1;
    const targetSpeed = p.crouching
      ? moveDir * PLAYER_SPEED * 0.45
      : moveDir * PLAYER_SPEED * speedMult;
    p.vx = targetSpeed;

    if (moveDir !== 0 && !this.useMouseAim) {
      p.facing = moveDir > 0 ? 1 : -1;
    }

    // Coyote time & jump buffer
    if (p.onGround) {
      this.coyoteTimer = 0.09;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }
    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer -= dt;
    }

    // Drop down through one-way platform if holding Down + Jump
    const onPlatform =
      p.onGround && p.y + p.h < this.level.groundY - 2;
    if (this.jumpBufferTimer > 0 && holdDown && onPlatform) {
      this.jumpBufferTimer = 0;
      p.y += 10;
      p.onGround = false;
      this.coyoteTimer = 0;
    } else if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.jumpBufferTimer = 0;
      this.coyoteTimer = 0;
      p.vy = JUMP_VEL;
      p.onGround = false;
      p.squashX = 0.82;
      p.squashY = 1.22;
      arcadeAudio.jump();
      this.spawnBurst(p.x + p.w / 2, p.y + p.h, '#e7e5e4', 6, 90);
    }

    // Horizontal move & clamp
    p.x += p.vx * dt;
    const minX = this.bossLocked ? this.cameraX + 14 : Math.max(10, this.cameraX + 10);
    const maxX = this.bossLocked
      ? this.cameraX + this.viewW - p.w - 14
      : this.level.length - p.w - 20;
    p.x = Math.max(minX, Math.min(maxX, p.x));

    // Vertical gravity & platform collisions
    const prevBottom = p.y + p.h;
    p.vy += GRAVITY * dt;
    p.y += p.vy * dt;

    let landed = false;
    if (p.vy >= 0) {
      // Check platforms
      for (const plat of this.level.platforms) {
        if (
          p.x + p.w - 6 > plat.x &&
          p.x + 6 < plat.x + plat.w &&
          prevBottom <= plat.y + 12 &&
          p.y + p.h >= plat.y
        ) {
          p.y = plat.y - p.h;
          if (!p.onGround && p.vy > 240) {
            p.squashX = 1.24;
            p.squashY = 0.78;
            arcadeAudio.land();
          }
          p.vy = 0;
          landed = true;
          break;
        }
      }

      // Check ground
      if (!landed && p.y + p.h >= this.level.groundY) {
        p.y = this.level.groundY - p.h;
        if (!p.onGround && p.vy > 240) {
          p.squashX = 1.24;
          p.squashY = 0.78;
          arcadeAudio.land();
        }
        p.vy = 0;
        landed = true;
      }
    }
    p.onGround = landed;

    if (Math.abs(p.vx) > 10 && p.onGround) {
      p.animTime += dt;
    }

    // Aiming angle
    if (this.useMouseAim) {
      const shoulderX = p.x + p.w / 2;
      const shoulderY = p.y + (p.crouching ? 62 : 36);
      const dx = this.mouseWorldX - shoulderX;
      const dy = this.mouseWorldY - shoulderY;
      p.facing = dx >= 0 ? 1 : -1;
      p.aimAngle = Math.atan2(dy, dx);
    } else if (aimUp) {
      if (moveDir !== 0) {
        p.aimAngle = p.facing === 1 ? -Math.PI / 4 : -Math.PI * 0.75;
      } else {
        p.aimAngle = -Math.PI / 2;
      }
    } else {
      p.aimAngle = p.facing === 1 ? 0 : Math.PI;
    }

    // Continuous auto-fire (default ON) or manual shoot input
    const manualShoot =
      this.held.has('KeyJ') ||
      this.held.has('KeyZ') ||
      this.held.has('KeyF') ||
      this.mouseDown ||
      this.touchHeld.shoot;

    if ((this.autoFire || manualShoot) && this.fireCooldown <= 0) {
      this.firePlayerWeapon();
    }

    // Camera follow (unless locked in Boss Arena)
    if (!this.bossLocked) {
      const targetCam = Math.max(
        this.cameraX,
        p.x - this.viewW * 0.36
      );
      const maxCam = Math.max(0, this.level.length - this.viewW);
      this.cameraX = Math.min(maxCam, targetCam);
    }
  }

  private firePlayerWeapon(): void {
    const p = this.player;
    const spec = WEAPONS[p.activeWeapon];
    const cdMult = p.overdriveTimer > 0 ? 0.58 : 1;
    this.fireCooldown = spec.cooldown * cdMult;
    p.muzzleTimer = 0.06;

    const shoulderX = p.x + p.w / 2 + Math.cos(p.aimAngle) * 34;
    const shoulderY =
      p.y + (p.crouching ? 62 : 36) + Math.sin(p.aimAngle) * 34;

    // Close-range Metal Slug Melee Bonk!
    const meleeHit = this.tryCloseMelee();
    if (meleeHit) {
      p.meleeTimer = 0.14;
      arcadeAudio.meleeSlash();
    }

    if (p.activeWeapon === 'jeruk') {
      arcadeAudio.shootJeruk();
      const jitter = (Math.random() - 0.5) * 0.05;
      const ang = p.aimAngle + jitter;
      this.spawnProjectile({
        fromPlayer: true,
        kind: 'jeruk',
        x: shoulderX,
        y: shoulderY,
        vx: Math.cos(ang) * spec.speed,
        vy: Math.sin(ang) * spec.speed,
        radius: 6,
        damage: spec.damage,
        life: 1.2,
        pierce: 1,
        gravity: 0,
        bounces: 0,
        angle: ang,
        spin: 0,
        color: spec.color,
      });
    } else if (p.activeWeapon === 'semangka') {
      arcadeAudio.shootSemangka();
      this.addShake(4, 0.1);
      for (let i = -2; i <= 3; i++) {
        const spread = (i - 0.5) * 0.085;
        const ang = p.aimAngle + spread;
        const spd = spec.speed * (0.9 + Math.random() * 0.2);
        this.spawnProjectile({
          fromPlayer: true,
          kind: 'semangka',
          x: shoulderX,
          y: shoulderY,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          radius: 7,
          damage: spec.damage,
          life: 0.55,
          pierce: 1,
          gravity: 160,
          bounces: 0,
          angle: ang,
          spin: 8,
          color: spec.color,
        });
      }
      this.consumeAmmo('semangka');
    } else if (p.activeWeapon === 'pisang') {
      arcadeAudio.shootPisang();
      const ang = p.aimAngle;
      this.spawnProjectile({
        fromPlayer: true,
        kind: 'pisang',
        x: shoulderX,
        y: shoulderY,
        vx: Math.cos(ang) * spec.speed,
        vy: Math.sin(ang) * spec.speed - 45,
        radius: 9,
        damage: spec.damage,
        life: 1.4,
        pierce: 1,
        gravity: 110,
        bounces: 0,
        angle: ang,
        spin: 12,
        color: spec.color,
      });
      this.consumeAmmo('pisang');
    } else if (p.activeWeapon === 'nanas') {
      arcadeAudio.shootNanas();
      const ang = p.aimAngle;
      this.spawnProjectile({
        fromPlayer: true,
        kind: 'nanas',
        x: shoulderX,
        y: shoulderY,
        vx: Math.cos(ang) * spec.speed,
        vy: Math.sin(ang) * spec.speed,
        radius: 8,
        damage: spec.damage,
        life: 1.0,
        pierce: 4,
        gravity: 0,
        bounces: 0,
        angle: ang,
        spin: 0,
        color: spec.color,
      });
      this.consumeAmmo('nanas');
    }
  }

  private tryCloseMelee(): boolean {
    const px = this.player.x + this.player.w / 2 + this.player.facing * 32;
    const py = this.player.y + this.player.h / 2;
    let hit = false;
    for (const e of this.enemies) {
      const ex = e.x + e.w / 2;
      const ey = e.y + e.h / 2;
      if (Math.abs(ex - px) < 58 && Math.abs(ey - py) < 70) {
        this.damageEnemy(e, 38, true);
        hit = true;
      }
    }
    return hit;
  }

  private consumeAmmo(id: FruitWeaponId): void {
    if (id === 'jeruk') return;
    this.ammo[id] = Math.max(0, this.ammo[id] - 1);
    if (this.ammo[id] === 0) {
      this.player.activeWeapon = 'jeruk';
    }
    this.emitHud(false);
  }

  private throwDurianBomb(): void {
    if (this.bombCooldown > 0 || this.durianBombs <= 0) return;
    this.durianBombs -= 1;
    this.bombCooldown = 0.45;
    arcadeAudio.throwDurian();

    const p = this.player;
    this.spawnProjectile({
      fromPlayer: true,
      kind: 'durian',
      x: p.x + p.w / 2 + p.facing * 14,
      y: p.y + 18,
      vx: p.facing * 430 + p.vx * 0.4,
      vy: -420,
      radius: 13,
      damage: 110,
      life: 1.35,
      pierce: 1,
      gravity: 1180,
      bounces: 1,
      angle: 0,
      spin: p.facing * 9,
      color: '#84cc16',
    });
    this.emitHud(true);
  }

  private spawnProjectile(
    cfg: Omit<Projectile, 'id' | 'maxLife' | 'hitIds'>
  ): void {
    if (this.projectiles.length >= MAX_PROJECTILES) {
      // Evict the oldest expendable projectile instead of letting the array grow unbounded.
      const dropIdx = this.projectiles.findIndex(
        (p) => p.kind !== 'durian' && p.kind !== 'boss_orb'
      );
      if (dropIdx >= 0) {
        const last = this.projectiles.length - 1;
        this.projectiles[dropIdx] = this.projectiles[last];
        this.projectiles.pop();
      } else {
        return;
      }
    }
    this.projectiles.push({
      ...cfg,
      id: this.nextId++,
      maxLife: cfg.life,
      hitIds: [],
    });
  }

  private updateWavesAndBossTrigger(dt: number): void {
    // Trigger regular waves
    for (const w of this.level.waves) {
      if (!w.triggered && this.player.x >= w.triggerX) {
        w.triggered = true;
        for (const s of w.spawns) {
          this.spawnEnemy(
            s.kind,
            this.cameraX + s.offsetX,
            s.y !== undefined ? s.y - 86 : undefined
          );
        }
        if (w.parachuteDrop) {
          this.spawnPickup(
            this.cameraX + this.viewW * 0.58,
            -30,
            w.parachuteDrop,
            true
          );
        }
      }
    }

    // Trigger Boss Arena
    if (!this.bossLocked && this.player.x >= this.level.bossArenaX) {
      this.bossLocked = true;
      this.cameraX = Math.min(
        this.level.length - this.viewW,
        this.level.bossArenaX - 60
      );
      this.bossWarningTimer = 2.0;
      arcadeAudio.bossWarning();
      this.emitHud(true);
    }

    if (this.bossLocked && this.bossWarningTimer > 0) {
      this.bossWarningTimer -= dt;
      if (this.bossWarningTimer <= 0 && !this.bossSpawned) {
        this.spawnBoss();
        this.emitHud(true);
      }
    }
  }

  private spawnEnemy(kind: EnemyKind, x: number, y?: number): void {
    const diffMult = this.difficulty === 'hard' ? 1.35 : 1.0;
    const levelMult = 1 + this.levelIndex * 0.24;
    const scale = diffMult * levelMult;

    const specs: Record<
      EnemyKind,
      { w: number; h: number; hp: number; score: number; shield?: number }
    > = {
      bandit: { w: 48, h: 86, hp: 30, score: 120 },
      scooter: { w: 84, h: 74, hp: 48, score: 220 },
      grenadier: { w: 50, h: 86, hp: 38, score: 180 },
      shield: { w: 58, h: 92, hp: 44, score: 260, shield: 65 },
      copter: { w: 78, h: 58, hp: 42, score: 240 },
      sniper: { w: 48, h: 86, hp: 32, score: 250 },
      bazooka: { w: 58, h: 92, hp: 62, score: 320 },
      jetpack: { w: 50, h: 84, hp: 46, score: 280 },
    };

    const st = specs[kind];
    const startY = y ?? this.level.groundY - st.h;
    this.enemies.push({
      id: this.nextId++,
      kind,
      x,
      y: startY,
      vx: 0,
      vy: 0,
      w: st.w,
      h: st.h,
      hp: Math.round(st.hp * scale),
      maxHp: Math.round(st.hp * scale),
      facing: -1,
      state: 'patrol',
      stateTimer: 0.6 + Math.random() * 0.6,
      fireCooldown: 1.0 + Math.random() * 0.8,
      flashTimer: 0,
      shieldHp: st.shield ? Math.round(st.shield * scale) : 0,
      animTime: Math.random() * 5,
      onGround: kind !== 'copter' && kind !== 'jetpack',
      anchorX: x,
      anchorY: startY,
      scoreValue: st.score,
      dropChance: kind === 'shield' || kind === 'bazooka' ? 0.45 : 0.2,
      aimAngle: Math.PI,
    });
  }

  private spawnBoss(): void {
    this.bossSpawned = true;
    const diffMult = this.difficulty === 'hard' ? 1.35 : 1.0;
    const baseHpByLevel = [780, 1120, 1520, 1980, 2600][this.levelIndex] || 1100;
    const maxHp = Math.round(baseHpByLevel * diffMult);
    const dims: Record<
      LevelConfig['bossKind'],
      { w: number; h: number; yOffset: number }
    > = {
      truk_bengkel: { w: 320, h: 140, yOffset: 140 },   // Road Destroyer A
      kapal_keruk: { w: 332, h: 140, yOffset: 140 },    // Road Destroyer B
      kereta_pantura: { w: 338, h: 145, yOffset: 145 }, // Road Destroyer C
      mech_gula: { w: 344, h: 170, yOffset: 170 },      // Road Destroyer D
      benteng_langit: { w: 378, h: 148, yOffset: 148 }, // Road Destroyer E
    };
    const d = dims[this.level.bossKind];
    const homeX = this.cameraX + this.viewW - d.w - 36;
    const homeY = this.level.groundY - d.yOffset;

    this.boss = {
      kind: this.level.bossKind,
      name: this.level.bossName,
      subtitle: this.level.bossSubtitle,
      x: this.cameraX + this.viewW + 40,
      y: homeY,
      vx: 0,
      vy: 0,
      w: d.w,
      h: d.h,
      hp: maxHp,
      maxHp,
      phase: 1,
      facing: -1,
      state: 'enter',
      stateTimer: 1.2,
      attackIndex: 0,
      flashTimer: 0,
      animTime: 0,
      homeX,
      homeY,
      dyingExplosionTimer: 0,
      turretAngle: 0,
      clawOffset: 0,
      beamActive: false,
      beamY: this.level.groundY - 40,
    };
  }

  private updateEnemies(dt: number): void {
    const px = this.player.x + this.player.w / 2;
    const py = this.player.y + this.player.h / 2;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      // Prevent memory/CPU leak: cull enemies left far behind camera on wide maps
      if (!this.bossLocked && e.x + e.w < this.cameraX - 420) {
        this.enemies.splice(i, 1);
        continue;
      }
      e.animTime += dt;
      if (e.flashTimer > 0) e.flashTimer -= dt;

      const ex = e.x + e.w / 2;
      const ey = e.y + e.h / 2;
      const dx = px - ex;
      const dy = py - ey;
      const dist = Math.hypot(dx, dy);

      if (e.kind !== 'scooter') {
        e.facing = dx >= 0 ? 1 : -1;
      }

      // Gravity for ground units
      if (e.kind !== 'copter' && e.kind !== 'jetpack') {
        e.vy += GRAVITY * dt;
        e.y += e.vy * dt;
        // Platform / ground snap
        let onFloor = false;
        if (e.vy >= 0) {
          for (const plat of this.level.platforms) {
            if (
              ex > plat.x &&
              ex < plat.x + plat.w &&
              e.y + e.h >= plat.y &&
              e.y + e.h <= plat.y + 24
            ) {
              e.y = plat.y - e.h;
              e.vy = 0;
              onFloor = true;
              break;
            }
          }
          if (!onFloor && e.y + e.h >= this.level.groundY) {
            e.y = this.level.groundY - e.h;
            e.vy = 0;
            onFloor = true;
          }
        }
        e.onGround = onFloor;
      }

      // AI state machine per enemy type
      if (e.kind === 'scooter') {
        if (e.state === 'patrol') {
          e.stateTimer -= dt;
          if (dist < 760 && e.stateTimer <= 0) {
            e.state = 'windup';
            e.stateTimer = 0.45;
            e.facing = dx >= 0 ? 1 : -1;
          }
        } else if (e.state === 'windup') {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.state = 'charge';
            e.vx = e.facing * (this.difficulty === 'hard' ? 400 : 340);
          }
        } else if (e.state === 'charge') {
          e.x += e.vx * dt;
          if (Math.random() < 0.35) {
            this.spawnBurst(e.x + e.w / 2, e.y + e.h, '#a8a29e', 1, 40);
          }
          if (e.x < this.cameraX - 180 || e.x > this.cameraX + this.viewW + 220) {
            this.enemies.splice(i, 1);
            continue;
          }
        }
      } else if (e.kind === 'copter') {
        const targetX = px + Math.sin(this.elapsedTime * 1.4 + e.id) * 160;
        e.vx = Math.max(-160, Math.min(160, (targetX - ex) * 1.6));
        e.x += e.vx * dt;
        e.y = e.anchorY + Math.sin(this.elapsedTime * 3 + e.id) * 26;

        e.fireCooldown -= dt;
        if (e.state === 'patrol' && e.fireCooldown <= 0 && Math.abs(dx) < 220) {
          e.state = 'windup';
          e.stateTimer = 0.38;
        } else if (e.state === 'windup') {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.state = 'patrol';
            e.fireCooldown = this.difficulty === 'hard' ? 1.4 : 1.9;
            this.spawnProjectile({
              fromPlayer: false,
              kind: 'enemy_grenade',
              x: ex,
              y: ey + 18,
              vx: dx * 0.45,
              vy: 90,
              radius: 8,
              damage: 1,
              life: 2.2,
              pierce: 1,
              gravity: 780,
              bounces: 0,
              angle: 0,
              spin: 6,
              color: '#f97316',
            });
          }
        }
      } else if (e.kind === 'jetpack') {
        const hoverY = Math.min(this.level.groundY - 190, py - 90);
        const desiredX = px + (ex > px ? 210 : -210);
        e.x += Math.max(-210, Math.min(210, (desiredX - ex) * 2.1)) * dt;
        e.y += Math.max(-150, Math.min(150, (hoverY - e.y) * 2.5)) * dt;

        e.fireCooldown -= dt;
        if (e.state === 'patrol' && e.fireCooldown <= 0 && dist < 580) {
          e.state = 'windup';
          e.stateTimer = 0.36;
          e.aimAngle = Math.atan2(dy, dx);
        } else if (e.state === 'windup') {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.state = 'patrol';
            e.fireCooldown = this.difficulty === 'hard' ? 1.35 : 1.85;
            const spd = 390;
            this.spawnProjectile({
              fromPlayer: false,
              kind: 'enemy_bullet',
              x: ex,
              y: ey,
              vx: Math.cos(e.aimAngle) * spd,
              vy: Math.sin(e.aimAngle) * spd,
              radius: 5.5,
              damage: 1,
              life: 2.0,
              pierce: 1,
              gravity: 0,
              bounces: 0,
              angle: e.aimAngle,
              spin: 0,
              color: '#38bdf8',
            });
          }
        }
      } else {
        // Ground ranged / shield units
        const idealDist =
          e.kind === 'shield' ? 95 : e.kind === 'sniper' ? 420 : 280;
        if (e.state === 'patrol') {
          if (dist > idealDist + 55 && dist < 740) {
            const spd = e.kind === 'shield' ? 95 : 120;
            e.x += e.facing * spd * dt;
          } else if (dist < idealDist - 50 && e.kind !== 'shield') {
            e.x -= e.facing * 90 * dt;
          }
          e.fireCooldown -= dt;
          if (e.fireCooldown <= 0 && dist < 680) {
            e.state = 'windup';
            e.stateTimer = e.kind === 'sniper' ? 0.9 : 0.42;
            e.aimAngle = Math.atan2(dy, dx);
          }
        } else if (e.state === 'windup') {
          if (e.kind === 'sniper' && e.stateTimer > 0.25) {
            e.aimAngle = Math.atan2(dy, dx);
          }
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.state = 'patrol';
            const cdLevelMult = Math.max(0.62, 1 - this.levelIndex * 0.09);
            e.fireCooldown =
              (e.kind === 'sniper'
                ? 2.2
                : e.kind === 'bazooka'
                ? 2.1
                : this.difficulty === 'hard'
                ? 1.35
                : 1.8) * cdLevelMult;

            if (e.kind === 'grenadier') {
              this.spawnProjectile({
                fromPlayer: false,
                kind: 'enemy_grenade',
                x: ex,
                y: ey - 10,
                vx: Math.max(-360, Math.min(360, dx * 1.1)),
                vy: -420,
                radius: 8,
                damage: 1,
                life: 2.2,
                pierce: 1,
                gravity: 960,
                bounces: 1,
                angle: 0,
                spin: 9,
                color: '#ef4444',
              });
            } else if (e.kind === 'bazooka') {
              const ang = Math.atan2(dy - 25, dx);
              const spd = 380;
              this.spawnProjectile({
                fromPlayer: false,
                kind: 'enemy_rocket',
                x: ex + e.facing * 20,
                y: ey - 12,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                radius: 9,
                damage: 1,
                life: 2.6,
                pierce: 1,
                gravity: 80,
                bounces: 0,
                angle: ang,
                spin: 0,
                color: '#f97316',
              });
            } else {
              const spd = e.kind === 'sniper' ? 660 : 370;
              const ang =
                e.kind === 'sniper' ? e.aimAngle : Math.atan2(dy, dx);
              this.spawnProjectile({
                fromPlayer: false,
                kind: 'enemy_bullet',
                x: ex + e.facing * 18,
                y: ey - 8,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                radius: e.kind === 'sniper' ? 6 : 5,
                damage: 1,
                life: 2.2,
                pierce: 1,
                gravity: 0,
                bounces: 0,
                angle: ang,
                spin: 0,
                color: '#ef4444',
              });
            }
          }
        }
      }

      // Contact damage check with player
      if (
        this.rectsOverlap(
          this.player.x + 8,
          this.player.y + (this.player.crouching ? 34 : 6),
          this.player.w - 16,
          this.player.h - (this.player.crouching ? 34 : 8),
          e.x + 6,
          e.y + 6,
          e.w - 12,
          e.h - 10
        )
      ) {
        this.hurtPlayer(1);
      }
    }
  }

  private updateBoss(dt: number): void {
    const b = this.boss;
    if (!b) return;

    b.animTime += dt;
    if (b.flashTimer > 0) b.flashTimer -= dt;

    // Phase 2 transition at 50% HP
    if (b.phase === 1 && b.hp <= b.maxHp * 0.5 && b.state !== 'dying') {
      b.phase = 2;
      arcadeAudio.bossPhase();
      this.addShake(9, 0.35);
      this.hitstopTimer = 0.06;
      this.spawnBurst(b.x + b.w / 2, b.y + b.h / 2, '#f97316', 24, 240);
      this.addFloatingText(
        b.x + b.w / 2,
        b.y - 20,
        'FASE 2! SERANGAN PENUH!',
        '#fef08a',
        1.4
      );
      this.emitHud(true);
    }

    // Smoke damage indicator when low HP
    if (
      b.hp < b.maxHp * 0.5 &&
      this.particles.length < MAX_PARTICLES &&
      Math.random() < 0.25
    ) {
      this.particles.push({
        x: b.x + Math.random() * b.w,
        y: b.y + Math.random() * (b.h * 0.6),
        vx: -20 + Math.random() * 40,
        vy: -55 - Math.random() * 40,
        size: 8 + Math.random() * 8,
        color: '#57534e',
        life: 0.65,
        maxLife: 0.65,
        gravity: -20,
        shape: 'circle',
        angle: 0,
        spin: 0,
      });
    }

    if (b.state === 'dying') {
      b.stateTimer -= dt;
      b.dyingExplosionTimer -= dt;
      if (b.dyingExplosionTimer <= 0) {
        b.dyingExplosionTimer = 0.14;
        arcadeAudio.explodeDurian();
        this.addShake(8, 0.16);
        this.spawnBurst(
          b.x + Math.random() * b.w,
          b.y + Math.random() * b.h,
          '#fb923c',
          18,
          260
        );
      }
      if (b.stateTimer <= 0) {
        const clearBonus = (this.levelIndex + 1) * 3000;
        this.score += clearBonus;
        this.updateHighScore();
        this.boss = null;
        this.hazards = [];
        arcadeAudio.levelClear();
        this.screen =
          this.levelIndex >= this.levels.length - 1 ? 'VICTORY' : 'LEVEL_CLEAR';
        this.emitHud(true);
      }
      return;
    }

    const px = this.player.x + this.player.w / 2;
    const py = this.player.y + this.player.h / 2;

    if (b.state === 'enter') {
      b.x += (b.homeX - b.x) * Math.min(1, dt * 3.5);
      b.stateTimer -= dt;
      if (b.stateTimer <= 0 || Math.abs(b.x - b.homeX) < 4) {
        b.x = b.homeX;
        b.state = 'idle';
        b.stateTimer = 0.9;
      }
      return;
    }

    // Aim turret angle toward player
    b.turretAngle = Math.atan2(py - (b.y + 18), px - (b.x + 105)) - Math.PI;
    b.turretAngle = Math.max(-0.55, Math.min(0.65, b.turretAngle));

    const speedRate = b.phase === 2 ? 1.35 : 1.0;

    if (b.state === 'idle') {
      b.x += (b.homeX - b.x) * Math.min(1, dt * 4);
      b.clawOffset *= Math.max(0, 1 - dt * 8);
      b.beamActive = false;
      b.stateTimer -= dt * speedRate;

      if (b.stateTimer <= 0) {
        b.attackIndex = (b.attackIndex + 1) % 3;
        if (b.kind === 'truk_bengkel') {
          if (b.attackIndex === 2 && b.phase === 2) {
            b.state = 'ram_telegraph';
            b.stateTimer = 0.85;
          } else if (b.attackIndex === 1) {
            b.state = 'telegraph_special';
            b.stateTimer = 0.55;
          } else {
            b.state = 'telegraph_primary';
            b.stateTimer = 0.45;
          }
        } else if (b.kind === 'kapal_keruk') {
          if (b.attackIndex === 2) {
            b.state = 'telegraph_special';
            b.stateTimer = 0.65;
          } else {
            b.state = 'telegraph_primary';
            b.stateTimer = 0.5;
          }
        } else if (b.kind === 'mech_gula') {
          if (b.attackIndex === 2 && b.phase === 2) {
            b.state = 'ram_telegraph';
            b.stateTimer = 0.72;
          } else if (b.attackIndex === 1) {
            b.state = 'telegraph_special';
            b.stateTimer = 0.5;
          } else {
            b.state = 'telegraph_primary';
            b.stateTimer = 0.42;
          }
        } else if (b.kind === 'benteng_langit') {
          if (b.attackIndex === 2) {
            b.state = 'telegraph_special';
            b.stateTimer = 0.85;
            b.beamY =
              Math.random() < 0.5
                ? this.level.groundY - 52
                : this.level.groundY - 155;
          } else if (b.attackIndex === 1) {
            b.state = 'telegraph_special';
            b.stateTimer = 0.5;
          } else {
            b.state = 'telegraph_primary';
            b.stateTimer = 0.4;
          }
        } else {
          // Kereta Pantura
          if (b.attackIndex === 2 && b.phase === 2) {
            b.state = 'telegraph_special';
            b.stateTimer = 0.9;
            b.beamY =
              Math.random() < 0.5
                ? this.level.groundY - 46
                : this.level.groundY - 145;
          } else if (b.attackIndex === 1) {
            b.state = 'telegraph_special';
            b.stateTimer = 0.55;
          } else {
            b.state = 'telegraph_primary';
            b.stateTimer = 0.48;
          }
        }
      }
    } else if (b.state === 'telegraph_primary') {
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        this.executeBossPrimary(b, px, py);
        b.state = 'idle';
        b.stateTimer = b.phase === 2 ? 0.72 : 1.05;
      }
    } else if (b.state === 'telegraph_special') {
      b.stateTimer -= dt;
      if (b.kind === 'kapal_keruk') {
        b.clawOffset = -20; // pull back windup
      }
      if (b.stateTimer <= 0) {
        if (
          (b.kind === 'kereta_pantura' && b.phase === 2 && b.attackIndex === 2) ||
          (b.kind === 'benteng_langit' && b.attackIndex === 2)
        ) {
          b.state = 'attack_special';
          b.stateTimer = b.kind === 'benteng_langit' ? 1.2 : 1.05;
          b.beamActive = true;
          arcadeAudio.shootNanas();
          this.addShake(7, 0.55);
        } else {
          this.executeBossSpecial(b, px, py);
          b.state = 'idle';
          b.stateTimer = b.phase === 2 ? 0.85 : 1.2;
        }
      }
    } else if (b.state === 'attack_special') {
      b.stateTimer -= dt;
      // Check Raja Plasma Beam hit
      if (
        b.beamActive &&
        Math.abs(py - b.beamY) < (this.player.crouching ? 16 : 26)
      ) {
        this.hurtPlayer(1);
      }
      if (b.stateTimer <= 0) {
        b.beamActive = false;
        b.state = 'idle';
        b.stateTimer = 1.1;
      }
    } else if (b.state === 'ram_telegraph') {
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        b.state = 'ram_charge';
        b.stateTimer = 0.95;
        b.vx = -620;
        this.addShake(5, 0.25);
      }
    } else if (b.state === 'ram_charge') {
      b.x += b.vx * dt;
      b.stateTimer -= dt;
      if (b.x <= this.cameraX + 120) {
        b.vx = 480;
      }
      if (b.stateTimer <= 0 || (b.vx > 0 && b.x >= b.homeX)) {
        b.x = b.homeX;
        b.vx = 0;
        b.state = 'idle';
        b.stateTimer = 1.1;
      }
    }

    // Boss contact damage
    if (
      this.rectsOverlap(
        this.player.x + 6,
        this.player.y + 6,
        this.player.w - 12,
        this.player.h - 10,
        b.x + 10,
        b.y + 20,
        b.w - 20,
        b.h - 24
      )
    ) {
      this.hurtPlayer(1);
    }
  }

  private executeBossPrimary(b: BossEntity, px: number, py: number): void {
    const baseShots =
      b.kind === 'benteng_langit' ? 5 : b.kind === 'mech_gula' ? 4 : 3;
    const shots = b.phase === 2 ? baseShots + 1 : baseShots;
    const originX =
      b.x +
      b.w *
        (b.kind === 'benteng_langit'
          ? 0.27
          : b.kind === 'kereta_pantura'
          ? 0.39
          : b.kind === 'kapal_keruk'
          ? 0.53
          : b.kind === 'mech_gula'
          ? 0.61
          : 0.62);
    const originY =
      b.y +
      b.h *
        (b.kind === 'benteng_langit'
          ? 0.21
          : b.kind === 'kapal_keruk'
          ? 0.16
          : b.kind === 'kereta_pantura'
          ? 0.09
          : b.kind === 'mech_gula'
          ? 0.07
          : 0.08);
    const baseAng = Math.atan2(py - originY, px - originX);

    for (let i = 0; i < shots; i++) {
      const spread = (i - (shots - 1) / 2) * (b.kind === 'benteng_langit' ? 0.14 : 0.16);
      const ang = baseAng + spread;
      const spd =
        (b.phase === 2 ? 440 : 360) +
        (b.kind === 'benteng_langit' ? 60 : b.kind === 'mech_gula' ? 35 : 0);
      this.spawnProjectile({
        fromPlayer: false,
        kind: 'boss_orb',
        x: originX,
        y: originY,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        radius: b.kind === 'benteng_langit' ? 10 : 9,
        damage: 1,
        life: 2.9,
        pierce: 1,
        gravity: 0,
        bounces: 0,
        angle: ang,
        spin: 0,
        color:
          b.kind === 'kapal_keruk'
            ? '#2dd4bf'
            : b.kind === 'benteng_langit'
            ? '#38bdf8'
            : b.kind === 'mech_gula'
            ? '#fb923c'
            : '#f97316',
      });
    }
  }

  private executeBossSpecial(b: BossEntity, px: number, py: number): void {
    if (b.kind === 'truk_bengkel') {
      // Rolling bouncing tires
      const count = b.phase === 2 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        this.spawnProjectile({
          fromPlayer: false,
          kind: 'boss_tire',
          x: b.x - 10,
          y: this.level.groundY - 22,
          vx: -340 - i * 95,
          vy: -260 - i * 110,
          radius: 18,
          damage: 1,
          life: 3.5,
          pierce: 1,
          gravity: 1100,
          bounces: 4,
          angle: 0,
          spin: -10,
          color: '#111827',
        });
      }
    } else if (b.kind === 'kapal_keruk') {
      // Extend claw & drop aerial drone if phase 2
      b.clawOffset = 140;
      this.addShake(6, 0.18);
      if (
        Math.abs(px - (b.x - 150)) < 95 &&
        Math.abs(py - (b.y + 95)) < 85
      ) {
        this.hurtPlayer(1);
      }
      if (b.phase === 2 && this.enemies.length < 2) {
        this.spawnEnemy('copter', this.cameraX + this.viewW * 0.45, 175);
      }
    } else if (b.kind === 'mech_gula') {
      // Caramel boiler mortar zones + bouncing steel drum barrels
      const zones = b.phase === 2 ? 5 : 3;
      for (let i = 0; i < zones; i++) {
        const zx =
          this.cameraX +
          80 +
          ((this.viewW - 400) * (i + Math.random() * 0.45)) / zones;
        this.hazards.push({
          x: zx,
          y: this.level.groundY,
          w: 88,
          timer: b.phase === 2 ? 0.9 : 1.05,
          maxTimer: b.phase === 2 ? 0.9 : 1.05,
          kind: 'mortar',
        });
      }
      this.spawnProjectile({
        fromPlayer: false,
        kind: 'boss_tire',
        x: b.x - 8,
        y: this.level.groundY - 24,
        vx: -410,
        vy: -320,
        radius: 19,
        damage: 1,
        life: 3.4,
        pierce: 1,
        gravity: 1120,
        bounces: 4,
        angle: 0,
        spin: -11,
        color: '#b45309',
      });
    } else if (b.kind === 'benteng_langit') {
      // Final sky citadel storm: mortar barrage + aerial reinforcement drones!
      const zones = b.phase === 2 ? 6 : 4;
      for (let i = 0; i < zones; i++) {
        const zx =
          this.cameraX +
          70 +
          ((this.viewW - 380) * (i + Math.random() * 0.4)) / zones;
        this.hazards.push({
          x: zx,
          y: this.level.groundY,
          w: 86,
          timer: b.phase === 2 ? 0.82 : 0.98,
          maxTimer: b.phase === 2 ? 0.82 : 0.98,
          kind: 'mortar',
        });
      }
      if (this.enemies.length < (b.phase === 2 ? 3 : 2)) {
        this.spawnEnemy(
          Math.random() < 0.5 ? 'jetpack' : 'copter',
          this.cameraX + this.viewW * 0.42,
          175
        );
      }
    } else {
      // Mortar rain with danger zones
      const zones = b.phase === 2 ? 4 : 3;
      for (let i = 0; i < zones; i++) {
        const zx =
          this.cameraX +
          90 +
          ((this.viewW - 420) * (i + Math.random() * 0.5)) / zones;
        this.hazards.push({
          x: zx,
          y: this.level.groundY,
          w: 84,
          timer: 1.05,
          maxTimer: 1.05,
          kind: 'mortar',
        });
      }
      if (b.phase === 1 && this.enemies.length < 2) {
        this.spawnEnemy('bandit', b.x - 30);
      }
    }
  }

  private updateHazards(dt: number): void {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.timer -= dt;
      if (h.timer <= 0) {
        arcadeAudio.explodeDurian();
        this.addShake(6, 0.16);
        this.spawnBurst(h.x + h.w / 2, this.level.groundY - 12, '#f97316', 16, 220);
        const pCx = this.player.x + this.player.w / 2;
        if (
          pCx > h.x - 10 &&
          pCx < h.x + h.w + 10 &&
          this.player.y + this.player.h > this.level.groundY - 75
        ) {
          this.hurtPlayer(1);
        }
        this.hazards.splice(i, 1);
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.vy += pr.gravity * dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      if (pr.spin !== 0) {
        pr.angle += pr.spin * dt;
      }

      // Pisang accelerating rocket feel
      if (pr.kind === 'pisang') {
        pr.vx *= 1 + dt * 1.4;
      }

      // Ground bounce or impact
      if (pr.y + pr.radius >= this.level.groundY) {
        if (pr.bounces > 0) {
          pr.y = this.level.groundY - pr.radius;
          pr.vy = -Math.abs(pr.vy) * 0.62;
          pr.bounces -= 1;
        } else {
          if (pr.kind === 'durian' || pr.kind === 'pisang' || pr.kind === 'enemy_grenade') {
            this.detonateProjectile(pr);
          } else {
            this.spawnBurst(pr.x, pr.y, pr.color, 4, 80);
          }
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      if (
        pr.life <= 0 ||
        pr.x < this.cameraX - 180 ||
        pr.x > this.cameraX + this.viewW + 180 ||
        pr.y < -280 ||
        pr.y > this.viewH + 280
      ) {
        if (pr.kind === 'durian') {
          this.detonateProjectile(pr);
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      if (pr.fromPlayer) {
        let consumed = false;

        // Check crates
        for (let cIdx = this.crates.length - 1; cIdx >= 0; cIdx--) {
          const c = this.crates[cIdx];
          if (
            !pr.hitIds.includes(c.id) &&
            this.circleRectOverlap(pr.x, pr.y, pr.radius, c.x, c.y, c.w, c.h)
          ) {
            pr.hitIds.push(c.id);
            c.hp -= pr.damage;
            c.flashTimer = 0.06;
            if (pr.kind === 'durian' || pr.kind === 'pisang') {
              this.detonateProjectile(pr);
            } else {
              this.spawnBurst(pr.x, pr.y, '#d97706', 5, 110);
            }
            if (c.hp <= 0) {
              this.breakCrate(cIdx);
            }
            pr.pierce -= 1;
            if (pr.pierce <= 0) {
              consumed = true;
              break;
            }
          }
        }
        if (consumed) {
          this.projectiles.splice(i, 1);
          continue;
        }

        // Check enemies
        for (let eIdx = this.enemies.length - 1; eIdx >= 0; eIdx--) {
          const e = this.enemies[eIdx];
          if (
            !pr.hitIds.includes(e.id) &&
            this.circleRectOverlap(pr.x, pr.y, pr.radius, e.x, e.y, e.w, e.h)
          ) {
            pr.hitIds.push(e.id);
            if (pr.kind === 'durian' || pr.kind === 'pisang') {
              this.detonateProjectile(pr);
              consumed = true;
              break;
            }

            // Riot shield check: blocks frontal light shots unless Nanas or behind
            const hitFront =
              e.shieldHp > 0 &&
              ((e.facing === -1 && pr.vx > 0) ||
                (e.facing === 1 && pr.vx < 0));

            if (hitFront && pr.kind !== 'nanas') {
              const shieldDmg =
                pr.kind === 'semangka' ? pr.damage * 1.8 : pr.damage * 0.7;
              e.shieldHp -= shieldDmg;
              arcadeAudio.crateBreak();
              this.spawnBurst(pr.x, pr.y, '#94a3b8', 5, 140);
              if (e.shieldHp <= 0) {
                e.shieldHp = 0;
                this.addFloatingText(
                  e.x + e.w / 2,
                  e.y - 10,
                  'PERISAI HANCUR!',
                  '#38bdf8',
                  1.1
                );
              }
            } else {
              this.damageEnemy(e, pr.damage, false);
              this.spawnBurst(pr.x, pr.y, pr.color, 6, 130);
            }

            pr.pierce -= 1;
            if (pr.pierce <= 0) {
              consumed = true;
              break;
            }
          }
        }
        if (consumed) {
          this.projectiles.splice(i, 1);
          continue;
        }

        // Check boss
        if (
          this.boss &&
          this.boss.state !== 'dying' &&
          !pr.hitIds.includes(-999) &&
          this.circleRectOverlap(
            pr.x,
            pr.y,
            pr.radius,
            this.boss.x,
            this.boss.y,
            this.boss.w,
            this.boss.h
          )
        ) {
          pr.hitIds.push(-999);
          if (pr.kind === 'durian' || pr.kind === 'pisang') {
            this.detonateProjectile(pr);
          } else {
            this.damageBoss(pr.damage);
            this.spawnBurst(pr.x, pr.y, pr.color, 6, 150);
          }
          pr.pierce -= 1;
          if (pr.pierce <= 0) {
            this.projectiles.splice(i, 1);
            continue;
          }
        }
      } else {
        // Enemy projectile vs Player
        const pTop = this.player.y + (this.player.crouching ? 34 : 6);
        const pH = this.player.h - (this.player.crouching ? 34 : 8);
        if (
          this.circleRectOverlap(
            pr.x,
            pr.y,
            pr.radius,
            this.player.x + 6,
            pTop,
            this.player.w - 12,
            pH
          )
        ) {
          this.hurtPlayer(pr.damage);
          this.spawnBurst(pr.x, pr.y, '#ef4444', 8, 130);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private detonateProjectile(pr: Projectile): void {
    const isDurian = pr.kind === 'durian';
    const isEnemy = pr.kind === 'enemy_grenade';
    const radius = isDurian ? 125 : isEnemy ? 65 : 64;

    if (isDurian) {
      arcadeAudio.explodeDurian();
      this.hitstopTimer = 0.05;
      this.addShake(11, 0.28);
      this.spawnBurst(pr.x, pr.y, '#a3e635', 22, 290);
      if (this.particles.length < MAX_PARTICLES) {
        this.particles.push({
          x: pr.x,
          y: pr.y,
          vx: 0,
          vy: 0,
          size: 46,
          color: '#bef264',
          life: 0.3,
          maxLife: 0.3,
          gravity: 0,
          shape: 'ring',
          angle: 0,
          spin: 0,
        });
      }

      // Spawn 6 flying durian spike bolts
      for (let k = 0; k < 6; k++) {
        const ang = -Math.PI + (k * Math.PI) / 5;
        this.spawnProjectile({
          fromPlayer: true,
          kind: 'durian_spike',
          x: pr.x,
          y: pr.y - 6,
          vx: Math.cos(ang) * 440,
          vy: Math.sin(ang) * 440,
          radius: 5,
          damage: 24,
          life: 0.45,
          pierce: 2,
          gravity: 400,
          bounces: 0,
          angle: ang,
          spin: 0,
          color: '#bef264',
        });
      }
    } else if (isEnemy) {
      arcadeAudio.enemyDie();
      this.spawnBurst(pr.x, pr.y, '#ef4444', 12, 160);
      const px = this.player.x + this.player.w / 2;
      const py = this.player.y + this.player.h / 2;
      if (Math.hypot(px - pr.x, py - pr.y) < radius) {
        this.hurtPlayer(1);
      }
      return;
    } else {
      // Pisang rocket mini explosion
      arcadeAudio.enemyDie();
      this.addShake(5, 0.12);
      this.spawnBurst(pr.x, pr.y, '#facc15', 14, 200);
    }

    // Apply player AoE damage
    for (let eIdx = this.enemies.length - 1; eIdx >= 0; eIdx--) {
      const e = this.enemies[eIdx];
      const ex = e.x + e.w / 2;
      const ey = e.y + e.h / 2;
      if (Math.hypot(ex - pr.x, ey - pr.y) <= radius) {
        e.shieldHp = 0;
        this.damageEnemy(e, pr.damage, isDurian);
      }
    }

    for (let cIdx = this.crates.length - 1; cIdx >= 0; cIdx--) {
      const c = this.crates[cIdx];
      if (Math.hypot(c.x + c.w / 2 - pr.x, c.y + c.h / 2 - pr.y) <= radius) {
        c.hp -= pr.damage;
        if (c.hp <= 0) this.breakCrate(cIdx);
      }
    }

    if (this.boss && this.boss.state !== 'dying') {
      const b = this.boss;
      const cx = Math.max(b.x, Math.min(pr.x, b.x + b.w));
      const cy = Math.max(b.y, Math.min(pr.y, b.y + b.h));
      if (Math.hypot(cx - pr.x, cy - pr.y) <= radius) {
        this.damageBoss(pr.damage);
      }
    }
  }

  private damageEnemy(e: Enemy, amount: number, heavy: boolean): void {
    e.hp -= amount;
    e.flashTimer = 0.065;
    if (e.hp <= 0) {
      const idx = this.enemies.indexOf(e);
      if (idx !== -1) this.enemies.splice(idx, 1);

      arcadeAudio.enemyDie();
      if (heavy) this.addShake(5, 0.14);
      this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, '#f97316', 14, 180);

      this.enemiesDefeated += 1;
      this.combo += 1;
      this.comboTimer = 3.2;
      const mult = Math.min(4, 1 + Math.floor(this.combo / 4));
      const gained = e.scoreValue * mult;
      this.score += gained;
      this.updateHighScore();

      this.addFloatingText(
        e.x + e.w / 2,
        e.y - 8,
        mult > 1 ? `+${gained} x${mult}` : `+${gained}`,
        '#fde047',
        1.0
      );

      if (Math.random() < e.dropChance) {
        const pool: PickupKind[] = [
          'ammo_semangka',
          'ammo_pisang',
          'ammo_nanas',
          'ammo_durian',
          'heal_mangga',
          'paket_emas',
        ];
        const pick = pool[Math.floor(Math.random() * pool.length)];
        this.spawnPickup(e.x + e.w / 2 - 14, e.y + 10, pick, false);
      }
    } else {
      arcadeAudio.hitEnemy();
    }
  }

  private damageBoss(amount: number): void {
    const b = this.boss;
    if (!b || b.state === 'dying') return;

    b.hp -= amount;
    b.flashTimer = 0.055;
    this.score += 15;
    this.updateHighScore();
    arcadeAudio.hitEnemy();

    if (b.hp <= 0) {
      b.hp = 0;
      b.state = 'dying';
      b.stateTimer = 1.75;
      b.beamActive = false;
      this.hazards = [];
      this.hitstopTimer = 0.08;
      arcadeAudio.bossExplode();
      this.addShake(14, 0.5);
      this.emitHud(true);
    }
  }

  private hurtPlayer(dmg: number): void {
    if (this.player.invulnTimer > 0 || this.screen !== 'PLAYING') return;

    this.player.invulnTimer = 1.35;
    arcadeAudio.playerHurt();
    this.addShake(8, 0.22);
    this.hitstopTimer = 0.04;

    if (this.player.armor > 0) {
      this.player.armor -= 1;
      this.addFloatingText(
        this.player.x + this.player.w / 2,
        this.player.y - 12,
        'KELAPA MENAHAN!',
        '#34d399',
        1.1
      );
      this.spawnBurst(
        this.player.x + this.player.w / 2,
        this.player.y + 30,
        '#34d399',
        14,
        180
      );
      this.emitHud(true);
      return;
    }

    this.hp -= dmg;
    this.combo = 0;
    this.spawnBurst(
      this.player.x + this.player.w / 2,
      this.player.y + 30,
      '#ef4444',
      14,
      190
    );

    if (this.hp <= 0) {
      this.lives -= 1;
      if (this.lives > 0) {
        this.hp = this.maxHp;
        this.player.vy = -420;
        this.addFloatingText(
          this.player.x + this.player.w / 2,
          this.player.y - 20,
          'BANGKIT LAGI!',
          '#fde047',
          1.3
        );
      } else {
        this.hp = 0;
        arcadeAudio.gameOver();
        this.screen = 'GAME_OVER';
      }
    }
    this.emitHud(true);
  }

  private breakCrate(idx: number): void {
    const c = this.crates[idx];
    this.crates.splice(idx, 1);
    arcadeAudio.crateBreak();
    this.spawnBurst(c.x + c.w / 2, c.y + c.h / 2, '#d97706', 14, 170);
    this.spawnPickup(c.x + 7, c.y + 6, c.drop, false);
  }

  private spawnPickup(
    x: number,
    y: number,
    kind: PickupKind,
    fromParachute: boolean
  ): void {
    this.pickups.push({
      id: this.nextId++,
      x,
      y,
      vx: 0,
      vy: fromParachute ? 85 : -240,
      w: 28,
      h: 28,
      kind,
      life: 16,
      bobPhase: Math.random() * Math.PI * 2,
      fromParachute,
    });
  }

  private updateCrates(dt: number): void {
    for (const c of this.crates) {
      if (c.flashTimer > 0) c.flashTimer -= dt;
    }
  }

  private updatePickups(dt: number): void {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.life -= dt;
      if (pk.fromParachute && pk.y < this.level.groundY - pk.h) {
        pk.vy = 95;
      } else {
        pk.vy += GRAVITY * 0.7 * dt;
      }
      pk.y += pk.vy * dt;

      if (pk.y + pk.h >= this.level.groundY) {
        pk.y = this.level.groundY - pk.h;
        pk.vy = 0;
        pk.fromParachute = false;
      } else {
        for (const plat of this.level.platforms) {
          if (
            pk.vy > 0 &&
            pk.x + pk.w > plat.x &&
            pk.x < plat.x + plat.w &&
            pk.y + pk.h >= plat.y &&
            pk.y + pk.h <= plat.y + 20
          ) {
            pk.y = plat.y - pk.h;
            pk.vy = 0;
            pk.fromParachute = false;
            break;
          }
        }
      }

      if (
        this.rectsOverlap(
          this.player.x,
          this.player.y,
          this.player.w,
          this.player.h,
          pk.x,
          pk.y,
          pk.w,
          pk.h
        )
      ) {
        this.collectPickup(pk);
        this.pickups.splice(i, 1);
        continue;
      }

      if (pk.life <= 0 || pk.x + pk.w < this.cameraX - 320) {
        this.pickups.splice(i, 1);
      }
    }
  }

  private collectPickup(pk: Pickup): void {
    arcadeAudio.pickup();
    const info = PICKUP_LABELS[pk.kind];
    this.addFloatingText(pk.x + 14, pk.y - 8, info.label, info.color, 1.15);
    this.spawnBurst(pk.x + 14, pk.y + 14, info.color, 10, 140);

    switch (pk.kind) {
      case 'ammo_semangka':
        this.ammo.semangka += info.amount;
        this.player.activeWeapon = 'semangka';
        break;
      case 'ammo_pisang':
        this.ammo.pisang += info.amount;
        this.player.activeWeapon = 'pisang';
        break;
      case 'ammo_nanas':
        this.ammo.nanas += info.amount;
        this.player.activeWeapon = 'nanas';
        break;
      case 'ammo_durian':
        this.durianBombs += info.amount;
        break;
      case 'heal_mangga':
        if (this.hp < this.maxHp) {
          this.hp = Math.min(this.maxHp, this.hp + info.amount);
        } else {
          this.score += 350;
        }
        break;
      case 'armor_kelapa':
        this.player.armor = Math.min(3, this.player.armor + info.amount);
        break;
      case 'boost_kopi':
        this.player.overdriveTimer = info.amount;
        break;
      case 'paket_emas':
        this.packagesDelivered += 1;
        this.score += info.amount;
        break;
    }
    this.updateHighScore();
    this.emitHud(true);
  }

  private spawnBurst(
    x: number,
    y: number,
    color: string,
    count: number,
    speed: number
  ): void {
    const remaining = MAX_PARTICLES - this.particles.length;
    if (remaining <= 0) return;
    const n = Math.min(count, remaining);
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.75) * speed;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40,
        size: 3 + Math.random() * 4.5,
        color,
        life: 0.25 + Math.random() * 0.3,
        maxLife: 0.55,
        gravity: 480,
        shape: i % 2 === 0 ? 'circle' : 'shard',
        angle: ang,
        spin: (Math.random() - 0.5) * 14,
      });
    }
  }

  private updateParticles(dt: number): void {
    const arr = this.particles;
    for (let i = arr.length - 1; i >= 0; i--) {
      const pt = arr[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        // O(1) swap-and-pop removal avoids array shift overhead
        arr[i] = arr[arr.length - 1];
        arr.pop();
        continue;
      }
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.angle += pt.spin * dt;
    }
  }

  private addFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
    scale: number
  ): void {
    if (this.floatingTexts.length >= MAX_FLOATING_TEXTS) {
      this.floatingTexts.shift();
    }
    this.floatingTexts.push({
      x,
      y,
      vy: -55,
      text,
      color,
      life: 0.9,
      maxLife: 0.9,
      scale,
    });
  }

  private updateFloatingTexts(dt: number): void {
    const arr = this.floatingTexts;
    for (let i = arr.length - 1; i >= 0; i--) {
      const ft = arr[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        arr[i] = arr[arr.length - 1];
        arr.pop();
        continue;
      }
      ft.y += ft.vy * dt;
    }
  }

  private updateHighScore(): void {
    if (this.score > this.highScore) {
      this.highScore = this.score;
      try {
        localStorage.setItem(HIGH_SCORE_KEY, String(this.highScore));
      } catch {
        // ignore storage restrictions
      }
    }
  }

  private rectsOverlap(
    ax: number,
    ay: number,
    aw: number,
    ah: number,
    bx: number,
    by: number,
    bw: number,
    bh: number
  ): boolean {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  private circleRectOverlap(
    cx: number,
    cy: number,
    cr: number,
    rx: number,
    ry: number,
    rw: number,
    rh: number
  ): boolean {
    const closestX = Math.max(rx, Math.min(cx, rx + rw));
    const closestY = Math.max(ry, Math.min(cy, ry + rh));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy <= cr * cr;
  }

  private render(): void {
    const shakeX =
      this.shakeTimer > 0
        ? (Math.random() - 0.5) * 2 * this.shakeIntensity
        : 0;
    const shakeY =
      this.shakeTimer > 0
        ? (Math.random() - 0.5) * 2 * this.shakeIntensity
        : 0;

    renderGameWorld(this.ctx, {
      level: this.level,
      cameraX: this.cameraX,
      shakeX,
      shakeY,
      viewW: this.viewW,
      viewH: this.viewH,
      time: this.elapsedTime,
      player: this.player,
      platforms: this.level.platforms,
      crates: this.crates,
      pickups: this.pickups,
      projectiles: this.projectiles,
      enemies: this.enemies,
      boss: this.boss,
      hazards: this.hazards,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      bossWarningTimer: this.bossWarningTimer,
    });
  }

  private emitHud(force: boolean): void {
    if (!force && this.screen !== 'PLAYING') return;
    this.onHudUpdate({
      screen: this.screen,
      levelIndex: this.levelIndex,
      levelCount: this.levels.length,
      levelName: this.level.name,
      levelLocation: this.level.location,
      hp: this.hp,
      maxHp: this.maxHp,
      armor: this.player.armor,
      lives: this.lives,
      score: this.score,
      highScore: this.highScore,
      combo: this.combo,
      comboTimer: this.comboTimer,
      activeWeapon: this.player.activeWeapon,
      ammo: { ...this.ammo },
      durianBombs: this.durianBombs,
      overdriveTimer: this.player.overdriveTimer,
      progress: Math.min(
        1,
        Math.max(0, this.player.x / this.level.bossArenaX)
      ),
      bossWarning: this.bossWarningTimer > 0,
      bossActive: Boolean(this.boss),
      bossName: this.boss?.name ?? this.level.bossName,
      bossSubtitle: this.boss?.subtitle ?? this.level.bossSubtitle,
      bossHp: this.boss?.hp ?? 0,
      bossMaxHp: this.boss?.maxHp ?? 1,
      bossPhase: this.boss?.phase ?? 1,
      enemiesDefeated: this.enemiesDefeated,
      packagesDelivered: this.packagesDelivered,
      difficulty: this.difficulty,
      autoFire: this.autoFire,
    });
  }
}
