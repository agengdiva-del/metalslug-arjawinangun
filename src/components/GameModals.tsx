import React from 'react';
import { HudSnapshot } from '../game/types';

interface GameModalsProps {
  hud: HudSnapshot;
  onResume: () => void;
  onNextLevel: () => void;
  onRestartLevel: () => void;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

export const GameModals: React.FC<GameModalsProps> = ({
  hud,
  onResume,
  onNextLevel,
  onRestartLevel,
  onPlayAgain,
  onMainMenu,
}) => {
  if (hud.screen === 'TITLE_MENU' || hud.screen === 'PLAYING') {
    return null;
  }

  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-stone-950/75 p-3">
      <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl bg-stone-900 border-2 border-amber-400/50 p-5 md:p-7 [@media(max-height:500px)]:p-4 shadow-2xl text-amber-50">
        {hud.screen === 'PAUSED' && (
          <>
            <h2 className="font-display font-bold text-3xl tracking-wide text-amber-300">
              Permainan Dijeda
            </h2>
            <p className="mt-1 text-sm font-semibold text-stone-300">
              Level {hud.levelIndex + 1}/{hud.levelCount} · {hud.levelName}
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onResume}
                className="w-full py-3 px-4 rounded-2xl bg-amber-400 hover:bg-amber-300 border-b-4 border-amber-600 text-stone-950 font-display font-bold text-lg cursor-pointer transition-colors"
              >
                Lanjut Main
              </button>
              <button
                type="button"
                onClick={onRestartLevel}
                className="w-full py-2.5 px-4 rounded-2xl bg-stone-800 hover:bg-stone-700 text-stone-100 font-bold text-sm cursor-pointer transition-colors"
              >
                Ulangi Level
              </button>
              <button
                type="button"
                onClick={onMainMenu}
                className="w-full py-2.5 px-4 rounded-2xl border-2 border-stone-700 hover:bg-stone-800 text-stone-300 font-bold text-sm cursor-pointer transition-colors"
              >
                Menu Utama
              </button>
            </div>
          </>
        )}

        {hud.screen === 'LEVEL_CLEAR' && (
          <>
            <div className="text-xs font-bold text-emerald-400">
              Level {hud.levelIndex + 1} Selesai!
            </div>
            <h2 className="mt-1 font-display font-bold text-3xl tracking-wide text-amber-300">
              Hebat! Paket Sampai!
            </h2>
            <p className="mt-1 text-sm font-semibold text-stone-300">
              {hud.bossName} berhasil dikalahkan di {hud.levelName}.
            </p>

            <div className="mt-5 grid grid-cols-3 gap-3 py-3 border-y border-stone-800 text-center">
              <div>
                <div className="text-xs font-bold text-stone-400">Skor</div>
                <div className="font-mono-num font-bold text-lg text-amber-200">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs font-bold text-stone-400">Lawan</div>
                <div className="font-mono-num font-bold text-lg text-amber-200">
                  {hud.enemiesDefeated}
                </div>
              </div>
              <div>
                <div className="text-xs font-bold text-stone-400">Paket</div>
                <div className="font-mono-num font-bold text-lg text-amber-200">
                  {hud.packagesDelivered}
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onNextLevel}
                className="w-full py-3 px-4 rounded-2xl bg-emerald-400 hover:bg-emerald-300 border-b-4 border-emerald-600 text-stone-950 font-display font-bold text-lg cursor-pointer transition-colors"
              >
                Level Berikutnya
              </button>
              <button
                type="button"
                onClick={onMainMenu}
                className="w-full py-2.5 px-4 rounded-2xl border-2 border-stone-700 hover:bg-stone-800 text-stone-300 font-bold text-sm cursor-pointer transition-colors"
              >
                Menu Utama
              </button>
            </div>
          </>
        )}

        {hud.screen === 'VICTORY' && (
          <>
            <div className="text-xs font-bold text-emerald-400">
              Semua Misi Selesai!
            </div>
            <h2 className="mt-1 font-display font-bold text-3xl tracking-wide text-amber-300">
              Hore! Kamu Juara!
            </h2>
            <p className="mt-1.5 text-sm font-semibold text-stone-300">
              Semua paket buah melewati 5 zona dari Pasar Arjawinangun hingga Benteng Langit berhasil terkirim dengan selamat!
            </p>

            <div className="mt-5 grid grid-cols-3 gap-3 py-3 border-y border-stone-800 text-center">
              <div>
                <div className="text-xs font-bold text-stone-400">Skor Akhir</div>
                <div className="font-mono-num font-bold text-lg text-amber-200">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs font-bold text-stone-400">Rekor</div>
                <div className="font-mono-num font-bold text-lg text-emerald-300">
                  {hud.highScore.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs font-bold text-stone-400">Lawan</div>
                <div className="font-mono-num font-bold text-lg text-amber-200">
                  {hud.enemiesDefeated}
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onPlayAgain}
                className="w-full py-3 px-4 rounded-2xl bg-amber-400 hover:bg-amber-300 border-b-4 border-amber-600 text-stone-950 font-display font-bold text-lg cursor-pointer transition-colors"
              >
                Main Lagi
              </button>
              <button
                type="button"
                onClick={onMainMenu}
                className="w-full py-2.5 px-4 rounded-2xl border-2 border-stone-700 hover:bg-stone-800 text-stone-300 font-bold text-sm cursor-pointer transition-colors"
              >
                Menu Utama
              </button>
            </div>
          </>
        )}

        {hud.screen === 'GAME_OVER' && (
          <>
            <div className="text-xs font-bold text-amber-400">
              Jangan Menyerah!
            </div>
            <h2 className="mt-1 font-display font-bold text-3xl tracking-wide text-rose-400">
              Yah, Coba Lagi Yuk!
            </h2>
            <p className="mt-1 text-sm font-semibold text-stone-300">
              Kurir kecapekan di {hud.levelName}. Ayo isi ulang buahmu dan lanjutkan petualangan!
            </p>

            <div className="mt-5 grid grid-cols-3 gap-3 py-3 border-y border-stone-800 text-center">
              <div>
                <div className="text-xs font-bold text-stone-400">Skor</div>
                <div className="font-mono-num font-bold text-lg text-amber-200">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs font-bold text-stone-400">Rekor</div>
                <div className="font-mono-num font-bold text-lg text-amber-200">
                  {hud.highScore.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs font-bold text-stone-400">Lawan</div>
                <div className="font-mono-num font-bold text-lg text-amber-200">
                  {hud.enemiesDefeated}
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onRestartLevel}
                className="w-full py-3 px-4 rounded-2xl bg-amber-400 hover:bg-amber-300 border-b-4 border-amber-600 text-stone-950 font-display font-bold text-lg cursor-pointer transition-colors"
              >
                Coba Lagi
              </button>
              <button
                type="button"
                onClick={onPlayAgain}
                className="w-full py-2.5 px-4 rounded-2xl bg-stone-800 hover:bg-stone-700 text-stone-100 font-bold text-sm cursor-pointer transition-colors"
              >
                Main Dari Awal
              </button>
              <button
                type="button"
                onClick={onMainMenu}
                className="w-full py-2.5 px-4 rounded-2xl border-2 border-stone-700 hover:bg-stone-800 text-stone-300 font-bold text-sm cursor-pointer transition-colors"
              >
                Menu Utama
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
