import './styles/app.css';
import { Application } from 'pixi.js';
import { render } from 'preact';
import { ArenaScene } from './arena/arena-scene.js';
import { registerNativeListeners } from './native/capacitor-bridge.js';
import { ClientMatchController } from './state/match-controller.js';
import { App } from './ui/App.js';

async function bootstrap() {
  const canvas = document.getElementById('pixi-screen') as HTMLCanvasElement;
  const uiRoot = document.getElementById('ui-root') as HTMLElement;

  const app = new Application();
  await app.init({
    canvas,
    resizeTo: window,
    resolution: window.devicePixelRatio || 1,
    autoDensity: true,
    backgroundColor: 0x0b1118
  });

  const controller = new ClientMatchController();
  const scene = new ArenaScene(app, controller);
  void registerNativeListeners(controller);

  controller.subscribe((snapshot) => {
    scene.render(snapshot);
  });

  render(<App controller={controller} />, uiRoot);
}

bootstrap();
