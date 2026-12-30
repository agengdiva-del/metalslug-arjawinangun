import React from 'react';
import { Pause, Volume2, VolumeX } from 'lucide-react';
import { FruitWeaponId, HudSnapshot } from '../game/types';
import { WEAPON_ORDER, WEAPONS } from '../game/weapons';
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
  const bossPct = Math.max(
    0,
    Math.min(100, (hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100)
  );

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-4 md:p-5">
      {/* Top Perimeter Row */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Friendly Courier Hearts, Shield, Lives & Star Score */}
        <div className="bg-stone-950/85 border-2 border-amber-400/40 rounded-2xl px-4 py-2.5 min-w-[235px] shadow-lg">
          <div className="flex items-center justify-between gap-4">
            <span className="font-display font-bold text-base tracking-wide text-amber-300">
              Kurir · Nyawa x{hud.lives}
            </span>
            <span className="font-mono-num text-xs font-bold text-stone-300">
              {hud.hp}/{hud.maxHp}
            </span>
          </div>

          {/* Cute Heart & Coconut Shield Row */}
          <div className="mt-1.5 flex items-center gap-1">
            {Array.from({ length: hud.maxHp }).map((_, idx) => (
              <HeartIconSvg
                key={idx}
                filled={idx < hud.hp}
                className="w-5 h-5"
              />
            ))}
            {hud.armor > 0 && (
              <div className="ml-1.5 flex items-center gap-0.5">
                {Array.from({ length: hud.armor }).map((_, idx) => (
                  <ShieldCoconutSvg key={idx} className="w-5 h-5" />
                ))}
              </div>
            )}
          </div>

          <div className="mt-2 flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <StarScoreSvg className="w-4 h-4" />
              <span className="font-mono-num text-base font-bold text-amber-100">
                {hud.score.toLocaleString()}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs font-bold">
              {hud.overdriveTimer > 0 && (
                <span className="font-mono-num text-amber-300">
                  Cepat {hud.overdriveTimer.toFixed(1)}s
                </span>
              )}
              {hud.combo > 1 && (
                <span className="font-display text-yellow-300">
                  Kombo {hud.combo}!
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Top-Center: Friendly Boss Warning or Boss Health Bar */}
        <div className="flex-1 max-w-md flex flex-col items-center">
          {hud.bossWarning && (
            <div className="animate-warn bg-amber-950/92 border-2 border-amber-400 rounded-2xl px-6 py-2.5 text-center shadow-xl">
              <div className="font-display font-bold text-xl tracking-wide text-yellow-300">
                Siap-siap! Boss Datang!
              </div>
              <div className="text-xs font-bold text-amber-100">
                {hud.bossName}
              </div>
            </div>
          )}

          {hud.bossActive && !hud.bossWarning && (
            <div className="w-full bg-stone-950/88 border-2 border-orange-400/55 rounded-2xl px-4 py-2.5 shadow-lg">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-display font-bold text-sm tracking-wide text-amber-200 truncate">
                  {hud.bossName}
                </span>
                <span className="font-mono-num font-bold text-amber-300 shrink-0">
                  {hud.bossPhase === 2 ? 'Tahap 2 · ' : ''}
                  {Math.ceil(hud.bossHp)}/{hud.bossMaxHp}
                </span>
              </div>
              <div className="mt-1.5 w-full h-3.5 bg-stone-800 rounded-full overflow-hidden p-0.5">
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

        {/* Top-Right: Level Progress & Mute/Pause Buttons */}
        <div className="flex items-start gap-2.5">
          <div className="hidden sm:block bg-stone-950/85 border-2 border-stone-700/80 rounded-2xl px-4 py-2 text-right min-w-[195px]">
            <div className="font-display text-sm font-bold text-amber-100">
              Level {hud.levelIndex + 1}/{hud.levelCount} · {hud.levelName}
            </div>
            <div className="mt-1.5 w-full h-2 bg-stone-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-400 rounded-full transition-all duration-150"
                style={{ width: `${Math.round(hud.progress * 100)}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Nyalakan Suara' : 'Matikan Suara'}
            className="pointer-events-auto flex items-center justify-center w-11 h-11 rounded-2xl bg-stone-950/85 border-2 border-stone-700/80 text-amber-100 hover:border-amber-400 hover:text-amber-300 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={onPause}
            aria-label="Jeda Permainan"
            className="pointer-events-auto flex items-center justify-center w-11 h-11 rounded-2xl bg-stone-950/85 border-2 border-stone-700/80 text-amber-100 hover:border-amber-400 hover:text-amber-300 transition-colors cursor-pointer"
          >
            <Pause className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Bottom Perimeter Row: Kid-Friendly Fruit Arsenal Dock + Touch Controls */}
      <div className="flex items-end justify-between gap-4">
        {/* Fruit Arsenal Dock */}
        <div className="pointer-events-auto flex items-center gap-1.5 bg-stone-950/88 border-2 border-amber-400/35 rounded-2xl p-1.5 shadow-lg">
          {WEAPON_ORDER.map((id) => {
            const spec = WEAPONS[id];
            const ammoCount = hud.ammo[id];
            const isAvailable = id === 'jeruk' || ammoCount > 0;
            const isActive = hud.activeWeapon === id;

            return (
              <button
                key={id}
                type="button"
                disabled={!isAvailable}
                onClick={() => onSelectWeapon(id)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border-2 text-left transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                  isActive
                    ? 'bg-amber-400/20 border-amber-400 text-amber-100'
                    : 'bg-stone-900/75 border-transparent text-stone-300 hover:bg-stone-800'
                }`}
              >
                <FruitWeaponSvg id={id} className="w-7 h-7 shrink-0" />
                <div className="leading-tight">
                  <div className="font-display font-bold text-xs tracking-wide">
                    {spec.keyHint} · {spec.shortTag}
                  </div>
                  <div className="font-mono-num text-[11px] font-bold text-amber-300">
                    {ammoCount < 0 ? 'Penuh' : ammoCount}
                  </div>
                </div>
              </button>
            );
          })}

          <div className="w-0.5 h-8 bg-stone-700 mx-0.5 rounded-full" />

          <button
            type="button"
            onClick={() => onTouchAction('bomb')}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-lime-950/70 border-2 border-lime-400/45 text-lime-200 hover:bg-lime-900/70 transition-colors cursor-pointer"
          >
            <FruitWeaponSvg id="durian" className="w-7 h-7 shrink-0" />
            <div className="leading-tight text-left">
              <div className="font-display font-bold text-xs tracking-wide">
                K · DURIAN
              </div>
              <div className="font-mono-num text-[11px] font-bold text-lime-300">
                {hud.durianBombs}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onToggleAutoFire}
            className={`px-3 py-1.5 rounded-xl border-2 text-center transition-colors cursor-pointer ${
              hud.autoFire
                ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                : 'bg-stone-900/80 border-stone-600 text-stone-400 hover:text-stone-200'
            }`}
          >
            <div className="font-display font-bold text-xs tracking-wide">
              AUTO
            </div>
            <div className="font-mono-num text-[10px] font-bold">
              {hud.autoFire ? 'ON' : 'OFF'}
            </div>
          </button>
        </div>

        {/* Mobile / Android Touch Controls (visible on small viewports or coarse pointer devices) */}
        <div className="pointer-events-auto flex [@media(pointer:fine)]:md:hidden items-end gap-3">
          <div className="grid grid-cols-3 gap-1.5">
            <div />
            <button
              type="button"
              onPointerDown={() => onTouchInput('up', true)}
              onPointerUp={() => onTouchInput('up', false)}
              onPointerLeave={() => onTouchInput('up', false)}
              onPointerCancel={() => onTouchInput('up', false)}
              className="w-12 h-11 rounded-2xl bg-stone-950/85 border-2 border-stone-600 text-stone-100 font-bold text-base active:bg-amber-500/30"
            >
              ▲
            </button>
            <div />
            <button
              type="button"
              onPointerDown={() => onTouchInput('left', true)}
              onPointerUp={() => onTouchInput('left', false)}
              onPointerLeave={() => onTouchInput('left', false)}
              onPointerCancel={() => onTouchInput('left', false)}
              className="w-12 h-11 rounded-2xl bg-stone-950/85 border-2 border-stone-600 text-stone-100 font-bold text-base active:bg-amber-500/30"
            >
              ◀
            </button>
            <button
              type="button"
              onPointerDown={() => onTouchInput('down', true)}
              onPointerUp={() => onTouchInput('down', false)}
              onPointerLeave={() => onTouchInput('down', false)}
              onPointerCancel={() => onTouchInput('down', false)}
              className="w-12 h-11 rounded-2xl bg-stone-950/85 border-2 border-stone-600 text-stone-100 font-bold text-base active:bg-amber-500/30"
            >
              ▼
            </button>
            <button
              type="button"
              onPointerDown={() => onTouchInput('right', true)}
              onPointerUp={() => onTouchInput('right', false)}
              onPointerLeave={() => onTouchInput('right', false)}
              onPointerCancel={() => onTouchInput('right', false)}
              className="w-12 h-11 rounded-2xl bg-stone-950/85 border-2 border-stone-600 text-stone-100 font-bold text-base active:bg-amber-500/30"
            >
              ▶
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onPointerDown={() => onTouchAction('bomb')}
              className="px-3 h-12 rounded-2xl bg-lime-950/90 border-2 border-lime-400/70 text-lime-200 font-display font-bold text-sm active:bg-lime-700/40"
            >
              BOM
            </button>
            <button
              type="button"
              onPointerDown={() => onTouchAction('jump')}
              className="px-4 h-12 rounded-2xl bg-stone-950/85 border-2 border-amber-400/60 text-amber-200 font-display font-bold text-sm active:bg-amber-500/30"
            >
              LOMPAT
            </button>
            <button
              type="button"
              onPointerDown={() => onToggleAutoFire()}
              className={`px-4 h-12 rounded-2xl font-display font-bold text-sm border-2 transition-colors ${
                hud.autoFire
                  ? 'bg-emerald-400 border-emerald-200 text-stone-950 active:bg-emerald-300'
                  : 'bg-amber-400 border-amber-200 text-stone-950 active:bg-amber-300'
              }`}
            >
              {hud.autoFire ? 'AUTO: ON' : 'TEMBAK'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
