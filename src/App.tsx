/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { RotateCw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GameModals } from './components/GameModals';
import { SplashScreen } from './components/SplashScreen';
import { TitleScreen } from './components/TitleScreen';
import { arcadeAudio } from './game/audio';
import { ArjawinangunEngine } from './game/engine';
import { DifficultyMode, FruitWeaponId, HudSnapshot } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  screen: 'TITLE_MENU',
  levelIndex: 0,
  levelCount: 5,
  levelName: 'Pasar Arjawinangun',
  levelLocation: 'Distrik Pasar · Cirebon Barat',
  hp: 5,
  maxHp: 5,
  armor: 0,
  lives: 3,
  score: 0,
  highScore: 0,
  combo: 0,
  comboTimer: 0,
  activeWeapon: 'jeruk',
  ammo: {
    jeruk: -1,
    semangka: 12,
    pisang: 0,
    nanas: 0,
  },
  durianBombs: 5,
  overdriveTimer: 0,
  progress: 0,
  bossWarning: false,
  bossActive: false,
  bossName: '',
  bossSubtitle: '',
  bossHp: 0,
  bossMaxHp: 1,
  bossPhase: 1,
  enemiesDefeated: 0,
  packagesDelivered: 0,
  difficulty: 'normal',
  autoFire: true,
};

function checkIsPortrait(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerHeight > window.innerWidth;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ArjawinangunEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);
  const [isPortrait, setIsPortrait] = useState<boolean>(checkIsPortrait);
  const [showSplash, setShowSplash] = useState<boolean>(true);

  useEffect(() => {
    const updateOrientation = () => {
      const portrait = checkIsPortrait();
      setIsPortrait(portrait);
      if (portrait) {
        engineRef.current?.pauseGame();
      } else {
        engineRef.current?.resize();
      }
    };
    window.addEventListener('resize', updateOrientation);
    window.addEventListener('orientationchange', updateOrientation);
    return () => {
      window.removeEventListener('resize', updateOrientation);
      window.removeEventListener('orientationchange', updateOrientation);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new ArjawinangunEngine(canvas, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const tryLockLandscape = useCallback(() => {
    try {
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (mode: string) => Promise<void>;
      };
      if (orientation && typeof orientation.lock === 'function') {
        orientation.lock('landscape').catch(() => {});
      }
    } catch {
      // Ignored on browsers that don't support orientation lock
    }
  }, []);

  const handleToggleMute = useCallback(() => {
    const next = arcadeAudio.toggleMute();
    setMuted(next);
  }, []);

  const handleStart = useCallback(
    (difficulty: DifficultyMode) => {
      tryLockLandscape();
      engineRef.current?.startNewGame(difficulty);
    },
    [tryLockLandscape]
  );

  const handlePause = useCallback(() => {
    engineRef.current?.pauseGame();
  }, []);

  const handleResume = useCallback(() => {
    tryLockLandscape();
    engineRef.current?.resumeGame();
  }, [tryLockLandscape]);

  const handleNextLevel = useCallback(() => {
    engineRef.current?.nextLevel();
  }, []);

  const handleRestartLevel = useCallback(() => {
    engineRef.current?.restartCurrentLevel();
  }, []);

  const handlePlayAgain = useCallback(() => {
    engineRef.current?.startNewGame(hud.difficulty);
  }, [hud.difficulty]);

  const handleMainMenu = useCallback(() => {
    engineRef.current?.returnToTitle();
  }, []);

  const handleSelectWeapon = useCallback((id: FruitWeaponId) => {
    engineRef.current?.selectWeapon(id);
  }, []);

  const handleTouchInput = useCallback(
    (key: 'left' | 'right' | 'up' | 'down' | 'shoot', pressed: boolean) => {
      engineRef.current?.setTouchInput(key, pressed);
    },
    []
  );

  const handleTouchAction = useCallback(
    (action: 'jump' | 'bomb' | 'cycle') => {
      engineRef.current?.triggerTouchAction(action);
    },
    []
  );

  const handleToggleAutoFire = useCallback(() => {
    engineRef.current?.toggleAutoFire();
  }, []);

  return (
    <main className="relative w-[100dvw] h-[100dvh] overflow-hidden bg-[#0d0c14]">
      {/* Isolated Full-Viewport Game Canvas */}
      <canvas
        ref={canvasRef}
        className="block w-full h-full cursor-crosshair"
      />

      {showSplash && !isPortrait && (
        <SplashScreen onFinish={() => setShowSplash(false)} />
      )}

      {!showSplash && hud.screen === 'TITLE_MENU' && !isPortrait && (
        <div className="absolute inset-0 z-20">
          <TitleScreen
            highScore={hud.highScore}
            initialDifficulty={hud.difficulty}
            muted={muted}
            onToggleMute={handleToggleMute}
            onStart={handleStart}
          />
        </div>
      )}

      {hud.screen !== 'TITLE_MENU' && !isPortrait && (
        <GameHud
          hud={hud}
          muted={muted}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
          onSelectWeapon={handleSelectWeapon}
          onToggleAutoFire={handleToggleAutoFire}
          onTouchInput={handleTouchInput}
          onTouchAction={handleTouchAction}
        />
      )}

      {!isPortrait && (
        <GameModals
          hud={hud}
          onResume={handleResume}
          onNextLevel={handleNextLevel}
          onRestartLevel={handleRestartLevel}
          onPlayAgain={handlePlayAgain}
          onMainMenu={handleMainMenu}
        />
      )}

      {/* Landscape-Only Guard Overlay for Phones Held Vertically */}
      {isPortrait && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0d0c14] text-amber-50 px-8 text-center">
          <img
            src="/icons/icon-192.png"
            alt="Arjawinangun Delivery"
            referrerPolicy="no-referrer"
            className="w-20 h-20 rounded-2xl shadow-xl mb-6"
          />
          <div className="relative flex items-center justify-center w-20 h-20 mb-5">
            <div className="animate-rotate-landscape w-11 h-16 rounded-xl border-4 border-amber-400 bg-stone-900 flex items-center justify-center shadow-lg">
              <div className="w-4 h-1 rounded-full bg-amber-300/80 mb-auto mt-1.5" />
            </div>
            <RotateCw className="absolute -bottom-1 -right-1 w-7 h-7 text-emerald-400" />
          </div>
          <h1 className="font-display font-bold text-2xl text-amber-300">
            Putar HP ke Landscape
          </h1>
          <p className="mt-2 text-sm font-semibold text-stone-300 max-w-xs leading-relaxed">
            Game ini dirancang khusus untuk layar mendatar agar pertempuran terlihat lebar, nyaman, dan lancar!
          </p>
        </div>
      )}
    </main>
  );
}
