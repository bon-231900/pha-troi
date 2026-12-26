import { useEffect, useRef, type MutableRefObject } from 'react';
import { updateActiveSlotProgress } from './characterSlots';
import type { GoogleUserProfile } from './googleAuth';
import { safeStorage } from './storage';

/**
 * Reads the initial persisted save payload matching the active Google account
 * or Guest storage slot (strict Account vs Guest separation).
 */
export function getInitialSaveString(): string | null {
  try {
    const storedProfileStr = safeStorage.getItem('phatroi_google_profile');
    if (storedProfileStr) {
      const prof = JSON.parse(storedProfileStr);
      if (prof?.googleId) {
        const accSave = safeStorage.getItem(`phatroi_account_${prof.googleId}`);
        if (accSave && accSave.length > 50 && accSave !== '{}') {
          return accSave;
        }
        return null;
      }
    }
    return safeStorage.getItem('phatroi_guest_save') || safeStorage.getItem('phatroi_save_v6');
  } catch {
    return null;
  }
}

export interface UseForgePersistenceOptions<TSnapshot extends Record<string, unknown>> {
  snapshotRef: MutableRefObject<TSnapshot>;
  activeSlotId: 1 | 2 | 3;
  googleUser: GoogleUserProfile | null;
}

/**
 * Periodically auto-saves forge progress (every 3s with dirty-check so idle
 * intervals skip redundant localStorage writes) and flushes on `beforeunload`.
 */
export function useForgePersistence<TSnapshot extends Record<string, unknown>>({
  snapshotRef,
  activeSlotId,
  googleUser,
}: UseForgePersistenceOptions<TSnapshot>): void {
  const lastSavedPayloadRef = useRef<string>('');

  useEffect(() => {
    const saveState = (force = false) => {
      try {
        const snapshot = snapshotRef.current;
        const snapshotJson = JSON.stringify(snapshot);
        if (!force && snapshotJson === lastSavedPayloadRef.current) {
          return;
        }
        lastSavedPayloadRef.current = snapshotJson;
        const payload = {
          ...snapshot,
          lastActiveTimestamp: Date.now(),
        };
        const serialized = JSON.stringify(payload);
        updateActiveSlotProgress(activeSlotId, payload, googleUser?.googleId);
        const activeKey = googleUser
          ? `phatroi_account_${googleUser.googleId}`
          : 'phatroi_guest_save';
        safeStorage.setItem(activeKey, serialized);
        if (!googleUser) {
          safeStorage.setItem('phatroi_save_v6', serialized);
        }
      } catch {}
    };

    const timer = setInterval(() => saveState(false), 3000);
    const onBeforeUnload = () => saveState(true);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      clearInterval(timer);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [snapshotRef, googleUser, activeSlotId]);
}
