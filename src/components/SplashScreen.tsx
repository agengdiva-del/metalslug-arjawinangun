import React, { useEffect, useRef, useState } from 'react';
import { preloadGameAssets } from '../game/renderer';
import { FruitWeaponSvg } from './FruitIcons';

interface SplashScreenProps {
  onFinish: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onFinish }) => {
  const [progress, setProgress] = useState(0);
  const [fading, setFading] = useState(false);
  const finishTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let loaded = 0;
    let total = 11;
    let cancelled = false;
    let done = false;
    const startTime = performance.now();
    const MIN_DURATION = 1800;

    const finish = () => {
      if (cancelled || done) return;
      done = true;
      setProgress(100);
      setFading(true);
      finishTimerRef.current = window.setTimeout(() => {
        if (!cancelled) onFinish();
      }, 360);
    };

    const tickId = window.setInterval(() => {
      const elapsed = performance.now() - startTime;
      const timeRatio = Math.min(1, elapsed / MIN_DURATION);
      const assetRatio = loaded / Math.max(1, total);
      const target = Math.min(
        100,
        Math.round(Math.max(timeRatio * 96, assetRatio * 100))
      );
      setProgress((prev) => (target > prev ? target : prev));

      if (elapsed >= MIN_DURATION && loaded >= total) {
        window.clearInterval(tickId);
        finish();
      }
    }, 60);

    const maxTimer = window.setTimeout(() => {
      window.clearInterval(tickId);
      finish();
    }, 4500);

    // Reuse the renderer's single shared asset cache (no duplicate Image allocations!)
    preloadGameAssets((l, t) => {
      loaded = l;
      total = t;
    }).then(() => {
      loaded = total;
    });

    return () => {
      cancelled = true;
      window.clearInterval(tickId);
      window.clearTimeout(maxTimer);
      if (finishTimerRef.current !== null) {
        window.clearTimeout(finishTimerRef.current);
      }
    };
  }, [onFinish]);

  const handleSkip = () => {
    if (progress < 25 || fading) return;
    setFading(true);
    finishTimerRef.current = window.setTimeout(() => onFinish(), 220);
  };

  return (
    <div
      onClick={handleSkip}
      role="status"
      aria-label="Memuat Arjawinangun Delivery"
      className={`fixed inset-0 z-40 flex flex-col items-center justify-center overflow-hidden bg-[#0d0c14] text-amber-50 select-none transition-opacity duration-300 cursor-pointer ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Dimmed Sunset Key-Art Background */}
      <img
        src="/src/assets/images/arjawinangun_title_art_1796454628955.jpg"
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover opacity-30"
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(234,88,12,0.34) 0%, rgba(15,12,28,0.88) 58%, rgba(13,12,20,0.98) 100%)',
        }}
      />

      {/* Centered Emblem & Brand Title */}
      <div className="relative z-10 flex flex-col items-center px-6 text-center">
        <div className="relative flex items-center justify-center">
          <div
            className="animate-splash-glow absolute -inset-4 rounded-[2.2rem] opacity-70"
            style={{
              background:
                'radial-gradient(circle, rgba(251,191,36,0.65) 0%, rgba(249,115,22,0.28) 55%, rgba(0,0,0,0) 75%)',
            }}
          />
          <img
            src="/icons/icon-512.png"
            alt="Logo Arjawinangun Delivery"
            referrerPolicy="no-referrer"
            className="animate-splash-pop relative w-32 h-32 sm:w-40 sm:h-40 [@media(max-height:460px)]:w-28 [@media(max-height:460px)]:h-28 rounded-[1.8rem] shadow-2xl ring-4 ring-amber-300/60"
          />
        </div>

        <h1
          className="mt-4 [@media(max-height:460px)]:mt-2.5 font-display font-bold text-3xl sm:text-5xl [@media(max-height:460px)]:text-3xl tracking-wide text-amber-300"
          style={{
            WebkitTextStroke: '1.5px #451a03',
            textShadow: '0 4px 10px rgba(0,0,0,0.9)',
          }}
        >
          ARJAWINANGUN DELIVERY
        </h1>

        <div className="mt-1.5 flex items-center gap-2.5">
          <FruitWeaponSvg id="jeruk" className="w-5 h-5" />
          <FruitWeaponSvg id="semangka" className="w-5 h-5" />
          <FruitWeaponSvg id="pisang" className="w-5 h-5" />
          <FruitWeaponSvg id="nanas" className="w-5 h-5" />
          <FruitWeaponSvg id="durian" className="w-5 h-5" />
        </div>

        <div className="mt-6 [@media(max-height:460px)]:mt-4 w-64 sm:w-80">
          <div className="w-full h-3.5 rounded-full bg-stone-900/90 border-2 border-amber-400/50 overflow-hidden p-0.5 shadow-lg">
            <div
              className="h-full rounded-full transition-all duration-100"
              style={{
                width: `${progress}%`,
                background:
                  'linear-gradient(90deg, #f59e0b 0%, #fde047 55%, #34d399 100%)',
              }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11px] font-bold text-amber-100/80 tracking-wide">
            <span>Menyiapkan paket buah...</span>
            <span className="font-mono-num text-amber-300">{progress}%</span>
          </div>
        </div>
      </div>
    </div>
  );
};
