import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Crosshair,
  Flame,
  Flag,
  Gamepad2,
  Pause,
  RefreshCw,
  Skull,
  User,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { FruitWeaponId, HudSnapshot } from '../game/types';
import { WEAPON_ORDER } from '../game/weapons';
import {
  FruitWeaponSvg,
  HeartIconSvg,
  ShieldCoconutSvg,
  StarScoreSvg,
} from './FruitIcons';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onSelectWeapon: (id: FruitWeaponId) => void;
  onToggleAutoFire: () => void;
  onTouchInput: (
    key: 'left' | 'right' | 'up' | 'down' | 'shoot',
    pressed: boolean
  ) => void;
  onTouchAction: (action: 'jump' | 'bomb' | 'cycle') => void;
}

type DirState = { left: boolean; right: boolean; up: boolean; down: boolean };

function detectTouchDefault(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.innerWidth < 1024
  );
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  onToggleMute,
  onPause,
  onSelectWeapon,
  onToggleAutoFire,
  onTouchInput,
  onTouchAction,
}) => {
  const [showTouchControls, setShowTouchControls] = useState<boolean>(
    detectTouchDefault
  );
  const [dirVisual, setDirVisual] = useState<DirState>({
    left: false,
    right: false,
    up: false,
    down: false,
  });
  const [thumbOffset, setThumbOffset] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const [shootHeld, setShootHeld] = useState(false);

  const dpadRef = useRef<HTMLDivElement | null>(null);
  const activePointerRef = useRef<number | null>(null);
  const lastDirRef = useRef<DirState>({
    left: false,
    right: false,
    up: false,
    down: false,
  });

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth < 900) {
        setShowTouchControls(true);
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const applyDirections = (next: DirState) => {
    const prev = lastDirRef.current;
    (['left', 'right', 'up', 'down'] as const).forEach((k) => {
      if (prev[k] !== next[k]) {
        onTouchInput(k, next[k]);
      }
    });
    lastDirRef.current = next;
    setDirVisual(next);
  };

  const resetDirections = () => {
    activePointerRef.current = null;
    setThumbOffset({ x: 0, y: 0 });
    applyDirections({ left: false, right: false, up: false, down: false });
  };

  useEffect(() => {
    if (!showTouchControls || hud.screen !== 'PLAYING') {
      resetDirections();
      if (shootHeld) {
        setShootHeld(false);
        onTouchInput('shoot', false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showTouchControls, hud.screen]);

  const updateDpadFromClient = (clientX: number, clientY: number) => {
    const el = dpadRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const rawDx = clientX - cx;
    const rawDy = clientY - cy;
    const maxR = rect.width * 0.36;
    const dist = Math.hypot(rawDx, rawDy);
    const clampedDist = Math.min(dist, maxR);
    const ang = Math.atan2(rawDy, rawDx);
    setThumbOffset({
      x: dist > 1 ? Math.cos(ang) * clampedDist : 0,
      y: dist > 1 ? Math.sin(ang) * clampedDist : 0,
    });

    const deadzone = rect.width * 0.14;
    applyDirections({
      left: rawDx < -deadzone,
      right: rawDx > deadzone,
      up: rawDy < -deadzone * 1.15,
      down: rawDy > deadzone * 1.15,
    });
  };

  const handleDpadPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    activePointerRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateDpadFromClient(e.clientX, e.clientY);
  };

  const handleDpadPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerRef.current !== e.pointerId) return;
    e.preventDefault();
    updateDpadFromClient(e.clientX, e.clientY);
  };

  const handleDpadPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerRef.current !== e.pointerId) return;
    e.preventDefault();
    resetDirections();
  };

  const bossPct = Math.max(
    0,
    Math.min(100, (hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100)
  );

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between safe-hud select-none">
      {/* Slim Top Perimeter Bar (Icon-first so battlefield stays wide open) */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left: Compact Hearts, Shield, Lives, Score & Combo Icons */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 bg-stone-950/65 border border-amber-400/30 rounded-xl px-2.5 py-1 shadow-sm">
            <div className="flex items-center gap-0.5">
              {Array.from({ length: hud.maxHp }).map((_, idx) => (
                <HeartIconSvg
                  key={idx}
                  filled={idx < hud.hp}
                  className="w-4 h-4 sm:w-[18px] sm:h-[18px]"
                />
              ))}
            </div>
            {hud.armor > 0 && (
              <div className="flex items-center gap-0.5 pl-1 border-l border-white/15">
                {Array.from({ length: hud.armor }).map((_, idx) => (
                  <ShieldCoconutSvg
                    key={idx}
                    className="w-4 h-4 sm:w-[18px] sm:h-[18px]"
                  />
                ))}
              </div>
            )}
            <div className="flex items-center gap-0.5 pl-1.5 border-l border-white/15 text-amber-200 font-mono-num text-xs font-bold">
              <User className="w-3.5 h-3.5 text-amber-400" />
              <span>{hud.lives}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 px-1">
            <div className="flex items-center gap-1 bg-stone-950/55 border border-white/10 rounded-lg px-2 py-0.5">
              <StarScoreSvg className="w-3.5 h-3.5" />
              <span className="font-mono-num text-xs sm:text-sm font-bold text-amber-100">
                {hud.score.toLocaleString()}
              </span>
            </div>

            {hud.combo > 1 && (
              <div className="flex items-center gap-0.5 bg-amber-500/25 border border-amber-400/50 rounded-lg px-1.5 py-0.5 text-[11px] font-mono-num font-bold text-yellow-300">
                <span>×{hud.combo}</span>
              </div>
            )}

            {hud.overdriveTimer > 0 && (
              <div className="flex items-center gap-0.5 bg-orange-500/25 border border-orange-400/55 rounded-lg px-1.5 py-0.5 text-[11px] font-mono-num font-bold text-amber-200">
                <Flame className="w-3 h-3 text-orange-400" />
                <span>{hud.overdriveTimer.toFixed(0)}s</span>
              </div>
            )}
          </div>
        </div>

        {/* Top-Center: Slim Boss Indicator (Compact bar, minimal text) */}
        <div className="flex-1 max-w-[260px] sm:max-w-xs flex flex-col items-center">
          {hud.bossWarning && (
            <div className="animate-warn flex items-center gap-2 bg-amber-950/85 border border-amber-400 rounded-xl px-3 py-1 shadow-lg">
              <AlertTriangle className="w-4 h-4 text-yellow-300 shrink-0" />
              <span className="font-display font-bold text-xs sm:text-sm text-yellow-300 tracking-wide truncate">
                {hud.bossName || 'BOSS'}
              </span>
            </div>
          )}

          {hud.bossActive && !hud.bossWarning && (
            <div className="w-full bg-stone-950/75 border border-rose-400/50 rounded-xl px-2.5 py-1.5 shadow-md">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-1 min-w-0">
                  <Skull
                    className={`w-3.5 h-3.5 shrink-0 ${
                      hud.bossPhase === 2 ? 'text-amber-400' : 'text-rose-400'
                    }`}
                  />
                  <span className="font-display font-bold text-amber-100 truncate">
                    {hud.bossPhase === 2 ? 'P2' : 'P1'}
                  </span>
                </div>
                <span className="font-mono-num font-bold text-amber-300 shrink-0">
                  {Math.ceil(hud.bossHp)}/{hud.bossMaxHp}
                </span>
              </div>
              <div className="mt-1 w-full h-2 bg-stone-800/90 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-100 ${
                    hud.bossPhase === 2 ? 'bg-amber-400' : 'bg-rose-500'
                  }`}
                  style={{ width: `${bossPct}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Top-Right: Compact Level Progress + Icon-Only Controls */}
        <div className="flex items-center gap-1.5">
          <div className="hidden sm:flex flex-col items-end bg-stone-950/65 border border-white/15 rounded-xl px-2.5 py-1">
            <div className="flex items-center gap-1 font-mono-num text-[11px] font-bold text-amber-200">
              <Flag className="w-3 h-3 text-emerald-400" />
              <span>
                {hud.levelIndex + 1}/{hud.levelCount}
              </span>
            </div>
            <div className="mt-1 w-16 h-1.5 bg-stone-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-400 rounded-full transition-all duration-150"
                style={{ width: `${Math.round(hud.progress * 100)}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowTouchControls((v) => !v)}
            aria-label={
              showTouchControls ? 'Sembunyikan Kontrol HP' : 'Tampilkan Kontrol HP'
            }
            title="Kontrol HP"
            className={`pointer-events-auto flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-xl border transition-colors cursor-pointer ${
              showTouchControls
                ? 'bg-emerald-500/25 border-emerald-400/70 text-emerald-200'
                : 'bg-stone-950/65 border-white/15 text-amber-100/85 hover:border-amber-400'
            }`}
          >
            <Gamepad2 className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Nyalakan Suara' : 'Matikan Suara'}
            className="pointer-events-auto flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-stone-950/65 border border-white/15 text-amber-100 hover:border-amber-400 hover:text-amber-300 transition-colors cursor-pointer"
          >
            {muted ? (
              <VolumeX className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
            ) : (
              <Volume2 className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
            )}
          </button>

          <button
            type="button"
            onClick={onPause}
            aria-label="Jeda Permainan"
            className="pointer-events-auto flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-stone-950/65 border border-white/15 text-amber-100 hover:border-amber-400 hover:text-amber-300 transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
          </button>
        </div>
      </div>

      {/* Bottom Perimeter: Compact Centered Icon Fruit Dock + Ergonomic Mobile Navigation */}
      <div className="relative flex items-end justify-center w-full">
        {/* Mobile Left Virtual D-Pad / Joystick */}
        {showTouchControls && (
          <div className="pointer-events-auto absolute left-0 bottom-0 flex items-end">
            <div
              ref={dpadRef}
              onPointerDown={handleDpadPointerDown}
              onPointerMove={handleDpadPointerMove}
              onPointerUp={handleDpadPointerEnd}
              onPointerCancel={handleDpadPointerEnd}
              onContextMenu={(e) => e.preventDefault()}
              aria-label="Navigasi Arah"
              className="relative w-32 h-32 sm:w-36 sm:h-36 rounded-full bg-stone-950/40 border-2 border-white/20 touch-none flex items-center justify-center shadow-lg"
            >
              {/* Directional arrow guides */}
              <ChevronUp
                className={`absolute top-1.5 w-6 h-6 transition-colors ${
                  dirVisual.up ? 'text-amber-300 scale-110' : 'text-white/50'
                }`}
              />
              <ChevronDown
                className={`absolute bottom-1.5 w-6 h-6 transition-colors ${
                  dirVisual.down ? 'text-amber-300 scale-110' : 'text-white/50'
                }`}
              />
              <ChevronLeft
                className={`absolute left-1.5 w-6 h-6 transition-colors ${
                  dirVisual.left ? 'text-amber-300 scale-110' : 'text-white/50'
                }`}
              />
              <ChevronRight
                className={`absolute right-1.5 w-6 h-6 transition-colors ${
                  dirVisual.right ? 'text-amber-300 scale-110' : 'text-white/50'
                }`}
              />

              {/* Responsive Thumb Stick Knob */}
              <div
                className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-amber-300/35 border-2 border-amber-200/75 shadow-inner pointer-events-none transition-transform duration-75"
                style={{
                  transform: `translate3d(${thumbOffset.x}px, ${thumbOffset.y}px, 0)`,
                }}
              />
            </div>
          </div>
        )}

        {/* Center Compact Icon-Only Fruit Weapon Dock */}
        <div className="pointer-events-auto flex items-center gap-1 bg-stone-950/65 border border-amber-400/25 rounded-2xl p-1 shadow-md">
          {WEAPON_ORDER.map((id) => {
            const ammoCount = hud.ammo[id];
            const isAvailable = id === 'jeruk' || ammoCount > 0;
            const isActive = hud.activeWeapon === id;

            return (
              <button
                key={id}
                type="button"
                disabled={!isAvailable}
                onClick={() => onSelectWeapon(id)}
                aria-label={id}
                className={`relative flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-xl border-2 transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                  isActive
                    ? 'bg-amber-400/25 border-amber-400 shadow-sm'
                    : 'bg-stone-900/60 border-transparent hover:bg-stone-800/80'
                }`}
              >
                <FruitWeaponSvg id={id} className="w-6 h-6 sm:w-7 sm:h-7" />
                <span className="absolute -bottom-0.5 -right-0.5 min-w-[16px] px-1 rounded-md bg-stone-950/90 font-mono-num text-[9px] font-bold leading-tight text-amber-200 border border-white/15">
                  {ammoCount < 0 ? '∞' : ammoCount}
                </span>
              </button>
            );
          })}

          <div className="w-px h-6 bg-white/15 mx-0.5" />

          <button
            type="button"
            onClick={() => onTouchAction('bomb')}
            aria-label="Bom Durian"
            className="relative flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-lime-950/65 border-2 border-lime-400/45 hover:bg-lime-900/70 transition-colors cursor-pointer"
          >
            <FruitWeaponSvg id="durian" className="w-6 h-6 sm:w-7 sm:h-7" />
            <span className="absolute -bottom-0.5 -right-0.5 min-w-[16px] px-1 rounded-md bg-stone-950/90 font-mono-num text-[9px] font-bold leading-tight text-lime-300 border border-lime-400/40">
              {hud.durianBombs}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleAutoFire}
            aria-label={hud.autoFire ? 'Matikan Auto Tembak' : 'Nyalakan Auto Tembak'}
            title="Auto Tembak"
            className={`flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-xl border-2 transition-colors cursor-pointer ${
              hud.autoFire
                ? 'bg-emerald-500/30 border-emerald-400 text-emerald-200'
                : 'bg-stone-900/70 border-stone-600 text-stone-400 hover:text-stone-200'
            }`}
          >
            <Zap className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>

        {/* Mobile Right Action Cluster (Icon-only circular thumb buttons) */}
        {showTouchControls && (
          <div className="pointer-events-auto absolute right-0 bottom-0 flex items-end gap-2 touch-none">
            <div className="flex flex-col gap-2 items-center">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onTouchAction('cycle');
                }}
                aria-label="Ganti Buah"
                className="flex items-center justify-center w-11 h-11 rounded-full bg-stone-950/50 border-2 border-white/30 text-amber-100 active:bg-amber-400/35 active:scale-95 transition-transform"
              >
                <RefreshCw className="w-5 h-5" />
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onTouchAction('bomb');
                }}
                aria-label="Lempar Bom Durian"
                className="relative flex items-center justify-center w-14 h-14 rounded-full bg-lime-950/60 border-2 border-lime-400/70 active:bg-lime-500/35 active:scale-95 transition-transform shadow-lg"
              >
                <FruitWeaponSvg id="durian" className="w-8 h-8" />
                <span className="absolute -top-1 -right-1 min-w-[20px] px-1 rounded-full bg-stone-950/90 border border-lime-400/60 font-mono-num text-[10px] font-bold text-lime-300">
                  {hud.durianBombs}
                </span>
              </button>
            </div>

            <div className="flex flex-col gap-2 items-center">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  setShootHeld(true);
                  onTouchInput('shoot', true);
                }}
                onPointerUp={(e) => {
                  e.preventDefault();
                  setShootHeld(false);
                  onTouchInput('shoot', false);
                }}
                onPointerLeave={() => {
                  setShootHeld(false);
                  onTouchInput('shoot', false);
                }}
                onPointerCancel={() => {
                  setShootHeld(false);
                  onTouchInput('shoot', false);
                }}
                aria-label="Tembak"
                className={`flex items-center justify-center w-14 h-14 rounded-full border-2 active:scale-95 transition-all shadow-lg ${
                  hud.autoFire || shootHeld
                    ? 'bg-emerald-500/35 border-emerald-300/85 text-emerald-100'
                    : 'bg-stone-950/55 border-amber-300/60 text-amber-200'
                }`}
              >
                <Crosshair className="w-7 h-7" />
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onTouchAction('jump');
                }}
                aria-label="Lompat"
                className="flex items-center justify-center w-16 h-16 rounded-full bg-amber-400/45 border-2 border-amber-200/85 text-amber-50 active:bg-amber-300/65 active:scale-95 transition-transform shadow-lg"
              >
                <ArrowUp className="w-8 h-8 stroke-[3]" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
