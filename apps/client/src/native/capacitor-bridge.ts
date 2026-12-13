import type { MatchController } from '../state/types.js';

/**
 * Evaluates hardware/gesture Back navigation in priority order:
 * 1. Close in-place card zoom (`inspectedCardId`)
 * 2. Cancel dismissible selection modal (`selection.kind !== 'IDLE' && !== 'DISCARD_TO_LIMIT'`)
 * 3. Return from active Match to Deck Selection Menu (`screen === 'MATCH'`)
 * 4. Request native app exit on root Menu (`screen === 'MENU'`)
 */
export function handleBackAction(controller: MatchController): 'HANDLED' | 'EXIT' {
  const snapshot = controller.getSnapshot();

  if (snapshot.inspectedCardId !== null) {
    controller.inspectCard(null);
    return 'HANDLED';
  }

  if (snapshot.selection.kind !== 'IDLE' && snapshot.selection.kind !== 'DISCARD_TO_LIMIT') {
    controller.cancelSelection();
    return 'HANDLED';
  }

  if (snapshot.screen === 'MATCH') {
    controller.returnToMenu();
    return 'HANDLED';
  }

  return 'EXIT';
}

/**
 * Returns true when running inside a Capacitor native shell (e.g. Android APK).
 */
export function isNativeApp(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

/**
 * Exits the Capacitor native application when running on Android/iOS.
 * Safely resolves to false in standard browsers and Node tests.
 */
export async function exitNativeApp(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    const { Capacitor } = await import('@capacitor/core');
    if (!Capacitor.isNativePlatform()) return false;
    const { App: CapApp } = await import('@capacitor/app');
    await CapApp.exitApp();
    return true;
  } catch {
    return false;
  }
}

/**
 * Attaches Capacitor's native Android hardware Back listener when running inside
 * the Capacitor native shell. Safely no-ops on standard browsers and Node tests.
 */
export async function registerNativeListeners(controller: MatchController): Promise<() => void> {
  if (typeof window === 'undefined') {
    return () => {};
  }

  try {
    const { Capacitor } = await import('@capacitor/core');
    if (!Capacitor.isNativePlatform()) {
      return () => {};
    }

    const { App: CapApp } = await import('@capacitor/app');
    const handle = await CapApp.addListener('backButton', () => {
      const outcome = handleBackAction(controller);
      if (outcome === 'EXIT') {
        void CapApp.exitApp();
      }
    });

    return () => {
      void handle.remove();
    };
  } catch {
    return () => {};
  }
}
