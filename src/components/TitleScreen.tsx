import React, { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { DifficultyMode } from '../game/types';

interface TitleScreenProps {
  highScore: number;
  initialDifficulty: DifficultyMode;
  muted: boolean;
  onToggleMute: () => void;
  onStart: (difficulty: DifficultyMode) => void;
}

const KEY_ART_PATH = '/src/assets/images/arjawinangun_title_art_1796454628955.jpg';

export const TitleScreen: React.FC<TitleScreenProps> = ({
  highScore,
  initialDifficulty,
  muted,
  onToggleMute,
  onStart,
}) => {
  const [difficulty, setDifficulty] = useState<DifficultyMode>(initialDifficulty);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onStart(difficulty);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [difficulty, onStart]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0d0c14] text-amber-50">
      {/* Illustrated Key-Art Backdrop */}
      {!imgFailed ? (
        <img
          src={KEY_ART_PATH}
          alt="Kurir Arjawinangun Delivery dengan senjata buah di jalur pantai Cirebon"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
      ) : (
        <div
          className="absolute inset-0 w-full h-full"
          style={{
            background:
              'radial-gradient(circle at 75% 45%, #c2410c 0%, #431407 45%, #0d0c14 100%)',
          }}
        />
      )}

      {/* Measured Scrim over Left Negative Space */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(95deg, rgba(16,14,28,0.94) 0%, rgba(16,14,28,0.78) 44%, rgba(16,14,28,0.18) 78%, rgba(16,14,28,0.34) 100%)',
        }}
      />

      {/* Audio Toggle Top-Right */}
      <div className="absolute top-5 right-6 z-20">
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Nyalakan Suara' : 'Matikan Suara'}
          className="flex items-center justify-center w-12 h-12 rounded-2xl bg-stone-900/90 border-2 border-amber-300/40 text-amber-100 hover:bg-stone-800 hover:border-amber-300 transition-colors cursor-pointer shadow-md"
        >
          {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
        </button>
      </div>

      {/* Left-Aligned Title Lockup & Controls */}
      <div className="relative z-10 h-full flex flex-col justify-between px-6 py-6 md:px-14 md:py-10 max-w-2xl [@media(max-height:500px)]:py-3 [@media(max-height:500px)]:px-8">
        <div className="flex items-center gap-3 text-xs sm:text-sm font-bold tracking-wide text-amber-200/95">
          <img
            src="/icons/icon-192.png"
            alt="Logo Arjawinangun Delivery"
            referrerPolicy="no-referrer"
            className="w-10 h-10 sm:w-12 sm:h-12 [@media(max-height:500px)]:w-9 [@media(max-height:500px)]:h-9 rounded-xl shadow-lg shadow-black/60 shrink-0"
          />
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span>5 Misi Seru</span>
            <span aria-hidden="true">·</span>
            <span>5 Senjata Buah</span>
            <span aria-hidden="true">·</span>
            <span>5 Boss Road Destroyer</span>
            {highScore > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num text-yellow-300">
                  Rekor {highScore.toLocaleString()}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="my-auto py-2 [@media(max-height:500px)]:py-1">
          {/* Kid-Friendly Rounded SVG Title Lockup */}
          <svg
            viewBox="0 0 600 170"
            className="w-full max-w-[500px] [@media(max-height:500px)]:max-w-[330px] h-auto drop-shadow-[0_6px_18px_rgba(0,0,0,0.85)]"
            role="img"
            aria-label="Arjawinangun Delivery"
          >
            <defs>
              <linearGradient id="titleGoldKid" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="55%" stopColor="#fbbf24" />
                <stop offset="100%" stopColor="#f97316" />
              </linearGradient>
              <linearGradient id="deliveryMint" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#22c55e" />
                <stop offset="100%" stopColor="#10b981" />
              </linearGradient>
            </defs>

            {/* Rounded Wooden Signboard Frame */}
            <rect
              x="12"
              y="14"
              width="560"
              height="136"
              rx="24"
              fill="rgba(28, 22, 42, 0.78)"
              stroke="#fbbf24"
              strokeWidth="4"
            />
            <rect
              x="22"
              y="22"
              width="540"
              height="120"
              rx="18"
              fill="none"
              stroke="#fde68a"
              strokeWidth="1.5"
              strokeDasharray="10 6"
              opacity="0.55"
            />

            <text
              x="292"
              y="82"
              textAnchor="middle"
              fill="url(#titleGoldKid)"
              stroke="#291505"
              strokeWidth="8"
              strokeLinejoin="round"
              paintOrder="stroke"
              style={{
                fontFamily: '"Fredoka", sans-serif',
                fontWeight: 700,
                fontSize: '56px',
                letterSpacing: '1px',
              }}
            >
              ARJAWINANGUN
            </text>

            <rect x="152" y="96" width="280" height="40" rx="14" fill="url(#deliveryMint)" stroke="#064e3b" strokeWidth="3" />
            <text
              x="292"
              y="124"
              textAnchor="middle"
              fill="#ffffff"
              style={{
                fontFamily: '"Fredoka", sans-serif',
                fontWeight: 700,
                fontSize: '26px',
                letterSpacing: '6px',
              }}
            >
              DELIVERY
            </text>
          </svg>

          <p className="mt-3 [@media(max-height:500px)]:mt-1.5 text-sm md:text-base [@media(max-height:500px)]:text-xs font-semibold text-amber-50/95 max-w-lg leading-relaxed">
            Ayo bantu Kurir Arjawinangun mengantar paket buah segar sambil mengalahkan pasukan pengganggu di setiap jalan!
          </p>

          {/* Difficulty Selector & Primary Start CTA */}
          <div className="mt-5 [@media(max-height:500px)]:mt-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onStart(difficulty)}
              className="px-7 py-3 [@media(max-height:500px)]:px-6 [@media(max-height:500px)]:py-2 rounded-2xl bg-amber-400 hover:bg-amber-300 active:translate-y-0.5 text-stone-950 font-display font-bold text-xl [@media(max-height:500px)]:text-lg tracking-wide shadow-lg shadow-amber-950/50 border-b-4 border-amber-600 transition-all cursor-pointer whitespace-nowrap"
            >
              Mulai Main
            </button>

            <div className="flex items-center p-1 rounded-2xl bg-stone-900/90 border-2 border-stone-700/80">
              <button
                type="button"
                onClick={() => setDifficulty('normal')}
                className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  difficulty === 'normal'
                    ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/50'
                    : 'text-stone-400 hover:text-stone-200 border border-transparent'
                }`}
              >
                Santai
              </button>
              <button
                type="button"
                onClick={() => setDifficulty('hard')}
                className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  difficulty === 'hard'
                    ? 'bg-orange-500/25 text-orange-300 border border-orange-400/50'
                    : 'text-stone-400 hover:text-stone-200 border border-transparent'
                }`}
              >
                Menantang
              </button>
            </div>
          </div>
        </div>

        {/* Compact Control Hint (hidden on ultra-short touch phones so screen stays clean) */}
        <div className="hidden sm:block [@media(max-height:500px)]:text-[11px] text-xs md:text-sm text-amber-100/85 font-semibold tracking-wide">
          Gerak: WASD / Panah · Lompat: Spasi · Tembak: Otomatis · Bom: K · Buah: 1-4 · Jeda: Esc
        </div>
      </div>
    </div>
  );
};
