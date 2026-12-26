import { useEffect, useRef, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import { soundEngine } from './audio';
import type { CharacterProfile } from './characterSlots';

type ForgeGameState = 'title' | 'character_select' | 'playing' | 'paused' | 'gameover';

export interface UseForgeShortcutsOptions {
  gameState: ForgeGameState;
  gameStateRef: MutableRefObject<ForgeGameState>;
  isFlexCardOpenRef: MutableRefObject<boolean>;
  handleHeroStrikeRef: MutableRefObject<(forceGolden?: boolean) => void>;
  activeSlotId: 1 | 2 | 3;
  characterSlots: (CharacterProfile | null)[];
  creatingSlotId: (1 | 2 | 3) | null;
  dailyOpen: boolean;
  picking: boolean;
  isGuideModalOpen: boolean;
  offlineEligible: boolean;
  leftPanelOpen: boolean;
  rightPanelOpen: boolean;
  setGameState: Dispatch<SetStateAction<ForgeGameState>>;
  setMuted: Dispatch<SetStateAction<boolean>>;
  setLeftPanelOpen: Dispatch<SetStateAction<boolean>>;
  setRightPanelOpen: Dispatch<SetStateAction<boolean>>;
  toggleHudVisibility: () => void;
  handleSelectSlot: (slotId: 1 | 2 | 3) => void;
  handleCreateNewInSlot: (slotId: 1 | 2 | 3) => void;
  handleCastClassSkill: (slotKey: 'W' | 'E' | 'R') => void;
}

/**
 * Handles all Drop #01 keyboard shortcuts (Space/Q strike with anti-hold-spam,
 * W/E/R class skills, P/Esc pause/panel dismiss, M mute, H HUD toggle, [ / ] panels)
 * and keeps window focus when returning to active play.
 */
export function useForgeShortcuts({
  gameState,
  gameStateRef,
  isFlexCardOpenRef,
  handleHeroStrikeRef,
  activeSlotId,
  characterSlots,
  creatingSlotId,
  dailyOpen,
  picking,
  isGuideModalOpen,
  offlineEligible,
  leftPanelOpen,
  rightPanelOpen,
  setGameState,
  setMuted,
  setLeftPanelOpen,
  setRightPanelOpen,
  toggleHudVisibility,
  handleSelectSlot,
  handleCreateNewInSlot,
  handleCastClassSkill,
}: UseForgeShortcutsOptions): void {
  const heldKeysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (gameState === 'playing') {
      window.focus();
      if (document.body) document.body.focus();
    }
  }, [gameState]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const isInput =
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        (e.target instanceof HTMLElement && e.target.isContentEditable);
      if (isInput) return;

      if (
        gameStateRef.current === 'title' ||
        dailyOpen ||
        isFlexCardOpenRef.current ||
        picking ||
        isGuideModalOpen ||
        offlineEligible
      ) {
        return;
      }

      const isSpace =
        e.code === 'Space' ||
        e.key === ' ' ||
        e.key === 'Spacebar' ||
        e.keyCode === 32 ||
        e.which === 32;

      const isQ = e.code === 'KeyQ' || e.key === 'q' || e.key === 'Q';

      if (isSpace) {
        e.preventDefault();
        if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
          if (document.activeElement.tagName === 'BUTTON' || document.activeElement.tagName === 'A') {
            document.activeElement.blur();
          }
        }
      }

      const keyId = e.code || e.key || String(e.keyCode);
      if (e.repeat || heldKeysRef.current.has(keyId)) {
        if (isSpace || isQ) {
          e.preventDefault();
          e.stopPropagation();
        }
        return;
      }
      heldKeysRef.current.add(keyId);

      const currentSt = gameStateRef.current;

      if (currentSt === 'character_select') {
        if (e.code === 'Escape' || e.key === 'Escape') {
          e.preventDefault();
          setGameState('playing');
          return;
        }
        if (isSpace || e.code === 'Enter' || e.key === 'Enter') {
          if (creatingSlotId !== null) return;
          e.preventDefault();
          e.stopPropagation();
          const targetSlot = activeSlotId || 1;
          const profile = characterSlots[targetSlot - 1];
          if (profile) {
            handleSelectSlot(targetSlot);
          } else {
            handleCreateNewInSlot(targetSlot);
          }
        }
        return;
      }

      if (
        e.code === 'KeyP' ||
        e.code === 'Escape' ||
        e.key === 'p' ||
        e.key === 'P' ||
        e.key === 'Escape'
      ) {
        e.preventDefault();
        if ((e.code === 'Escape' || e.key === 'Escape') && (leftPanelOpen || rightPanelOpen)) {
          setLeftPanelOpen(false);
          setRightPanelOpen(false);
          return;
        }
        setGameState((prev) =>
          prev === 'playing' ? 'paused' : prev === 'paused' ? 'playing' : prev
        );
        return;
      }

      if (e.code === 'KeyM' || e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        setMuted((prev) => {
          const next = !prev;
          soundEngine.setMuted(next);
          return next;
        });
        return;
      }

      if (e.code === 'BracketLeft') {
        e.preventDefault();
        setLeftPanelOpen((prev) => !prev);
        return;
      }
      if (e.code === 'BracketRight') {
        e.preventDefault();
        setRightPanelOpen((prev) => !prev);
        return;
      }

      if (e.code === 'KeyH' || e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        toggleHudVisibility();
        return;
      }

      if (currentSt !== 'playing') return;

      if (isSpace || isQ) {
        e.preventDefault();
        e.stopPropagation();
        handleHeroStrikeRef.current(false);
      } else if (e.code === 'KeyW' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        handleCastClassSkill('W');
      } else if (e.code === 'KeyE' || e.key === 'e' || e.key === 'E') {
        e.preventDefault();
        handleCastClassSkill('E');
      } else if (e.code === 'KeyR' || e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleCastClassSkill('R');
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const keyId = e.code || e.key || String(e.keyCode);
      heldKeysRef.current.delete(keyId);
    };

    const onBlur = () => {
      heldKeysRef.current.clear();
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('blur', onBlur);
    };
  }, [
    activeSlotId,
    characterSlots,
    creatingSlotId,
    handleSelectSlot,
    handleCreateNewInSlot,
    handleCastClassSkill,
    toggleHudVisibility,
    dailyOpen,
    picking,
    isGuideModalOpen,
    offlineEligible,
    leftPanelOpen,
    rightPanelOpen,
    gameStateRef,
    isFlexCardOpenRef,
    handleHeroStrikeRef,
    setGameState,
    setMuted,
    setLeftPanelOpen,
    setRightPanelOpen,
  ]);
}
