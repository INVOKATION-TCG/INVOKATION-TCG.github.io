import type { MatchController } from '../../002-arena-ui/contracts/client-controller.js';

/**
 * Contract for the Capacitor Android bridge (`apps/client/src/native/capacitor-bridge.ts`).
 * Safe no-op on standard desktop/mobile web browsers.
 */
export interface NativeBridge {
  /**
   * Resolves a single hardware/gesture Back press against the current client state.
   * Returns `'HANDLED'` if an overlay/screen was popped in-app, or `'EXIT'` if at root menu.
   */
  handleBackAction(controller: MatchController): 'HANDLED' | 'EXIT';

  /**
   * Subscribes Capacitor's native `backButton` listener when running inside the Android shell.
   */
  registerNativeListeners(controller: MatchController): Promise<() => void>;
}
