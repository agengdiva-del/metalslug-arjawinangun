/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GameModals } from './components/GameModals';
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

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ArjawinangunEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);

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

  const handleToggleMute = useCallback(() => {
    const next = arcadeAudio.toggleMute();
    setMuted(next);
  }, []);

  const handleStart = useCallback((difficulty: DifficultyMode) => {
    engineRef.current?.startNewGame(difficulty);
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.pauseGame();
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.resumeGame();
  }, []);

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
    <main className="relative w-screen h-screen overflow-hidden bg-[#0d0c14]">
      {/* Isolated Full-Viewport Game Canvas */}
      <canvas
        ref={canvasRef}
        className="block w-full h-full cursor-crosshair"
      />

      {hud.screen === 'TITLE_MENU' && (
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

      {hud.screen !== 'TITLE_MENU' && (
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

      <GameModals
        hud={hud}
        onResume={handleResume}
        onNextLevel={handleNextLevel}
        onRestartLevel={handleRestartLevel}
        onPlayAgain={handlePlayAgain}
        onMainMenu={handleMainMenu}
      />
    </main>
  );
}
