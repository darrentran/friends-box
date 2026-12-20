/**
 * Lightweight mobile touch haptics helper (safe no-op on desktop / unsupported browsers).
 */
export type HapticStyle = 'light' | 'medium' | 'success' | 'error' | 'heavy';

const PATTERNS: Record<HapticStyle, number | number[]> = {
  light: 12,
  medium: 24,
  success: [18, 35, 28],
  error: [45, 35, 65],
  heavy: [35, 25, 80],
};

export function triggerHaptic(style: HapticStyle = 'light'): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(PATTERNS[style]);
    }
  } catch {
    // Ignore unsupported or restricted vibration APIs
  }
}
