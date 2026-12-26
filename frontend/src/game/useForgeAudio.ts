import { useEffect } from 'react';
import { soundEngine } from './audio';

export interface UseForgeAudioOptions {
  gameState: 'title' | 'character_select' | 'playing' | 'paused' | 'gameover';
  dailyOpen: boolean;
}

/**
 * Unlocks Web Audio on the first user gesture, synchronizes background music
 * with active play/pause/modal states, and updates `document.body.dataset.state`.
 */
export function useForgeAudio({ gameState, dailyOpen }: UseForgeAudioOptions): void {
  useEffect(() => {
    const handleFirstGesture = () => {
      soundEngine.unlockAudio();
    };
    window.addEventListener('pointerdown', handleFirstGesture, { once: true });
    window.addEventListener('keydown', handleFirstGesture, { once: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
  }, []);

  useEffect(() => {
    if (dailyOpen) {
      soundEngine.pauseBgm();
    } else if (gameState === 'playing') {
      soundEngine.resumeBgm();
    } else if (gameState === 'paused' || gameState === 'character_select') {
      soundEngine.pauseBgm();
    }
  }, [gameState, dailyOpen]);

  useEffect(() => {
    document.body.dataset.state = gameState;
  }, [gameState]);
}
