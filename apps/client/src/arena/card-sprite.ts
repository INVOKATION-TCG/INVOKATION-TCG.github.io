import { getCardDefinition, type CardInstance } from '@invokation/engine';
import { Container, Graphics, Sprite, Text } from 'pixi.js';
import { CARD_REVERSE_FILENAME, requestCardTexture } from './assets.js';

export interface CardRenderOptions {
  width: number;
  height: number;
  instance?: CardInstance;
  effectiveForce?: number;
  faceDown?: boolean;
  highlight?: 'NONE' | 'PLAYABLE' | 'TARGET' | 'SELECTED';
  disabled?: boolean;
  onTap?: (anchor: { x: number; y: number; width: number; height: number }) => void;
  onTextureLoaded?: () => void;
}

const CATEGORY_COLORS: Record<string, number> = {
  HERO: 0xd4a442,
  POWER_UP: 0x3b82c4,
  ALIGNER: 0x2ea066,
  MAP: 0x9b59b6
};

export function createCardNode(opts: CardRenderOptions): Container {
  const root = new Container();
  const { width: w, height: h, instance, faceDown, highlight = 'NONE', disabled = false, onTap, onTextureLoaded } = opts;

  const def = instance ? getCardDefinition(instance.definitionCode) : null;
  const accentColor = def ? (CATEGORY_COLORS[def.category] ?? 0x64748b) : 0x475569;

  // Drop shadow for 2.5D depth
  const shadow = new Graphics();
  shadow.roundRect(-w / 2 + 3, -h / 2 + 5, w, h, 8);
  shadow.fill({ color: 0x000000, alpha: 0.45 });
  root.addChild(shadow);

  // Highlight halo
  if (highlight !== 'NONE') {
    const halo = new Graphics();
    if (highlight === 'PLAYABLE') {
      halo.roundRect(-w / 2 - 6, -h / 2 - 6, w + 12, h + 12, 12);
      halo.stroke({ color: 0x38bdf8, width: 5, alpha: 0.35 });
      halo.roundRect(-w / 2 - 3, -h / 2 - 3, w + 6, h + 6, 9);
      halo.stroke({ color: 0x7dd3fc, width: 2.8, alpha: 0.98 });
    } else {
      const haloColor = highlight === 'TARGET' ? 0xef4444 : 0xfbbf24;
      halo.roundRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8, 10);
      halo.stroke({ color: haloColor, width: 3, alpha: 0.95 });
    }
    root.addChild(halo);
  }

  // Card backing
  const bg = new Graphics();
  bg.roundRect(-w / 2, -h / 2, w, h, 7);
  bg.fill({ color: 0x16202e });
  bg.stroke({ color: faceDown ? 0x94a3b8 : accentColor, width: 2 });
  root.addChild(bg);

  const textureKey = faceDown ? CARD_REVERSE_FILENAME : def?.artworkFile;
  const tex = textureKey ? requestCardTexture(textureKey, onTextureLoaded) : null;

  if (tex) {
    const sprite = new Sprite(tex);
    sprite.anchor.set(0.5);
    sprite.width = w - 6;
    sprite.height = h - 6;
    if (disabled) {
      sprite.tint = 0x8f9bb3;
    }
    root.addChild(sprite);
  } else if (def && !faceDown) {
    // Clean vector fallback while PNG streams or if missing
    const title = new Text({
      text: def.name,
      style: {
        fontFamily: 'system-ui, sans-serif',
        fontSize: Math.max(9, Math.round(w * 0.11)),
        fontWeight: '700',
        fill: 0xf8fafc,
        wordWrap: true,
        wordWrapWidth: w - 12,
        align: 'center'
      }
    });
    title.anchor.set(0.5);
    title.position.set(0, -4);
    root.addChild(title);
  }

  // Dynamic overlay matching official layout (title on top parchment, Lv/Force tabs on right edge)
  if (def && !faceDown) {
    const shortName = def.name.length > 14 ? `${def.name.slice(0, 13)}…` : def.name;
    const nameTxt = new Text({
      text: shortName,
      style: {
        fontFamily: '"Arial Narrow", system-ui, sans-serif',
        fontSize: Math.max(7.5, Math.round(w * 0.095)),
        fontWeight: '800',
        fill: 0x0f172a,
        align: 'center'
      }
    });
    nameTxt.anchor.set(0.5);
    nameTxt.position.set(0, -h * 0.378);
    root.addChild(nameTxt);

    if (def.level !== null) {
      const lvBg = new Graphics();
      lvBg.roundRect(w / 2 - 28, -h * 0.14, 24, 14, 3);
      lvBg.fill({ color: 0xb45309, alpha: 0.96 });
      lvBg.stroke({ color: 0xfde68a, width: 1 });
      root.addChild(lvBg);

      const lvText = new Text({
        text: `Lv${def.level}`,
        style: {
          fontFamily: 'system-ui, sans-serif',
          fontSize: 8.5,
          fontWeight: '800',
          fill: 0xffffff
        }
      });
      lvText.anchor.set(0.5);
      lvText.position.set(w / 2 - 16, -h * 0.14 + 7);
      root.addChild(lvText);
    }

    if (opts.effectiveForce !== undefined && def.category === 'HERO') {
      const fBg = new Graphics();
      fBg.roundRect(w / 2 - 28, -h * 0.14 + 16, 24, 14, 3);
      fBg.fill({ color: 0x991b1b, alpha: 0.96 });
      fBg.stroke({ color: 0xfde68a, width: 1 });
      root.addChild(fBg);

      const fText = new Text({
        text: `${opts.effectiveForce}`,
        style: {
          fontFamily: 'system-ui, sans-serif',
          fontSize: 9,
          fontWeight: '800',
          fill: 0xffffff
        }
      });
      fText.anchor.set(0.5);
      fText.position.set(w / 2 - 16, -h * 0.14 + 23);
      root.addChild(fText);
    }
  }

  if (disabled) {
    const veil = new Graphics();
    veil.roundRect(-w / 2, -h / 2, w, h, 7);
    veil.fill({ color: 0x090d16, alpha: 0.52 });
    veil.stroke({ color: 0x334155, width: 1.5, alpha: 0.85 });
    root.addChild(veil);
    root.alpha = 0.78;
  }

  if (onTap) {
    root.eventMode = 'static';
    root.cursor = 'pointer';
    root.on('pointertap', (e) => {
      e.stopPropagation();
      const globalPos = root.getGlobalPosition();
      const wt = root.worldTransform;
      const scaleX = Math.hypot(wt.a, wt.b) || 1;
      const scaleY = Math.hypot(wt.c, wt.d) || 1;
      onTap({
        x: globalPos.x,
        y: globalPos.y,
        width: w * scaleX,
        height: h * scaleY
      });
    });
  }

  return root;
}
