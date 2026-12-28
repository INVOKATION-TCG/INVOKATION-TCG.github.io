import './styles/app.css';
import { Application } from 'pixi.js';
import { render } from 'preact';
import { ArenaScene } from './arena/arena-scene.js';
import { registerNativeListeners } from './native/capacitor-bridge.js';
import { ClientMatchController } from './state/match-controller.js';
import type { ClientSnapshot } from './state/types.js';
import { App } from './ui/App.js';

function shouldSkipArenaRender(prev: ClientSnapshot | null, next: ClientSnapshot): boolean {
  if (!prev) return false;
  if (prev.selection.kind !== 'SELECT_CARD_POOL' || next.selection.kind !== 'SELECT_CARD_POOL') {
    return false;
  }
  return (
    prev.screen === next.screen &&
    prev.matchSessionId === next.matchSessionId &&
    prev.humanView === next.humanView &&
    prev.humanLegalMoves === next.humanLegalMoves &&
    prev.inspectedCardId === next.inspectedCardId &&
    prev.inspectedMap === next.inspectedMap &&
    prev.tutorialHintOpen === next.tutorialHintOpen &&
    prev.aiThinking === next.aiThinking &&
    prev.accessibilityEnabled === next.accessibilityEnabled &&
    prev.animationsEnabled === next.animationsEnabled &&
    prev.devRevealAiHand === next.devRevealAiHand &&
    prev.devAiHandIds === next.devAiHandIds &&
    prev.pendingExplosion === next.pendingExplosion
  );
}

async function bootstrap() {
  const canvas = document.getElementById('pixi-screen') as HTMLCanvasElement;
  const uiRoot = document.getElementById('ui-root') as HTMLElement;

  const app = new Application();
  await app.init({
    canvas,
    resizeTo: window,
    resolution: window.devicePixelRatio || 1,
    autoDensity: true,
    antialias: true,
    backgroundColor: 0x0b1118
  });

  const controller = new ClientMatchController();
  const scene = new ArenaScene(app, controller);
  void registerNativeListeners(controller);

  let prevRendered: ClientSnapshot | null = null;
  controller.subscribe((snapshot) => {
    if (!shouldSkipArenaRender(prevRendered, snapshot)) {
      scene.render(snapshot);
    }
    prevRendered = snapshot;
  });

  render(<App controller={controller} />, uiRoot);
}

bootstrap();
