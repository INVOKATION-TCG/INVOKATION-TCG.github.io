import { describe, expect, it } from 'vitest';
import { exitNativeApp, handleBackAction, isNativeApp, registerNativeListeners } from '../src/native/capacitor-bridge.js';
import { ClientMatchController } from '../src/state/match-controller.js';

describe('Capacitor Native Back Navigation Bridge', () => {
  it('returns EXIT when on root Deck Selection Menu', () => {
    const controller = new ClientMatchController({ aiDelayMs: 5000 });
    expect(controller.getSnapshot().screen).toBe('MENU');

    const result = handleBackAction(controller);
    expect(result).toBe('EXIT');
    expect(controller.getSnapshot().screen).toBe('MENU');
    controller.dispose();
  });

  it('closes in-place card zoom first without leaving the active match', () => {
    const controller = new ClientMatchController({ aiDelayMs: 5000 });
    controller.startMatch(101);
    const handCardId = controller.getSnapshot().humanView!.self.hand[0]!;
    controller.inspectCard(handCardId, { x: 300, y: 500 });
    expect(controller.getSnapshot().inspectedCardId).toBe(handCardId);

    const result = handleBackAction(controller);
    expect(result).toBe('HANDLED');
    expect(controller.getSnapshot().inspectedCardId).toBeNull();
    expect(controller.getSnapshot().screen).toBe('MATCH');
    controller.dispose();
  });

  it('cancels dismissible selection overlays (e.g. zone inspector) before exiting match', () => {
    const controller = new ClientMatchController({ aiDelayMs: 5000 });
    controller.startMatch(102);
    const handCardId = controller.getSnapshot().humanView!.self.hand[0]!;
    controller.openZoneInspector('Your Ark', [handCardId]);
    expect(controller.getSnapshot().selection.kind).toBe('INSPECT_ZONE');

    const result = handleBackAction(controller);
    expect(result).toBe('HANDLED');
    expect(controller.getSnapshot().selection.kind).toBe('IDLE');
    expect(controller.getSnapshot().screen).toBe('MATCH');
    controller.dispose();
  });

  it('returns from an idle active match to Deck Menu instead of exiting the app', () => {
    const controller = new ClientMatchController({ aiDelayMs: 5000 });
    controller.startMatch(103);
    expect(controller.getSnapshot().screen).toBe('MATCH');

    const firstPress = handleBackAction(controller);
    expect(firstPress).toBe('HANDLED');
    expect(controller.getSnapshot().screen).toBe('MENU');

    const secondPress = handleBackAction(controller);
    expect(secondPress).toBe('EXIT');
    controller.dispose();
  });

  it('safely no-ops registerNativeListeners in non-native Node/Web environments', async () => {
    const controller = new ClientMatchController({ aiDelayMs: 5000 });
    const cleanup = await registerNativeListeners(controller);
    expect(typeof cleanup).toBe('function');
    cleanup();
    controller.dispose();
  });

  it('reports non-native and safely no-ops exitNativeApp on Web/Node (#45)', async () => {
    expect(isNativeApp()).toBe(false);
    await expect(exitNativeApp()).resolves.toBe(false);
  });
});
