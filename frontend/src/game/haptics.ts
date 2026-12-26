/**
 * Web Haptic Feedback Utility for Mobile (Android & iOS WebKit Vibration API)
 * Guards navigator.vibrate behind userActivation.hasBeenActive to prevent Chrome
 * intervention warnings before the user taps on the frame.
 */

type NavigatorWithUserActivation = Navigator & {
  userActivation?: {
    hasBeenActive: boolean;
    isActive?: boolean;
  };
};

function hasUserActivation(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as NavigatorWithUserActivation;
  return nav.userActivation ? nav.userActivation.hasBeenActive : true;
}

export const hapticEngine = {
  enabled: true,

  isSupported(): boolean {
    return (
      typeof window !== 'undefined' &&
      'navigator' in window &&
      typeof navigator.vibrate === 'function'
    );
  },

  canVibrate(): boolean {
    return this.enabled && this.isSupported() && hasUserActivation();
  },

  vibrate(pattern: VibratePattern): void {
    if (!this.canVibrate()) return;
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore blocked or unsupported vibration errors
    }
  },

  /**
   * Crisp, light haptic tick on regular hammer strike (10-15ms)
   */
  playStrike(isCrit = false, isGolden = false): void {
    if (isGolden) {
      // Double burst for Golden Hit
      this.vibrate([20, 30, 25]);
    } else if (isCrit) {
      // Sharp heavy pulse for Critical Strike
      this.vibrate([35, 20, 20]);
    } else {
      // Crisp single pulse
      this.vibrate(12);
    }
  },

  /**
   * Heavy resonance vibration when Overdrive triggers or boss shield breaks
   */
  playHeavyRumble(): void {
    this.vibrate([40, 40, 50, 30, 60]);
  },

  /**
   * Quick subtle click for UI button taps
   */
  playButtonTap(): void {
    this.vibrate(8);
  },
};
