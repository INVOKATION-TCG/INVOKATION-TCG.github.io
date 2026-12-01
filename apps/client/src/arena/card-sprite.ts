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
  onTap?: () => void;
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
  const { width: w, height: h, instance, faceDown, highlight = 'NONE', onTap, onTextureLoaded } = opts;

  const def = instance ? getCardDefinition(instance.definitionCode) : null;
  const accentColor = def ? (CATEGORY_COLORS[def.category] ?? 0x64748b) : 0x475569;

  // Drop shadow for 2.5D depth
  const shadow = new Graphics();
  shadow.roundRect(-w / 2 + 3, -h / 2 + 5, w, h, 8);
  shadow.fill({ color: 0x000000, alpha: 0.45 });
  root.addChild(shadow);

  // Highlight halo
  if (highlight !== 'NONE') {
    const haloColor =
      highlight === 'TARGET' ? 0xef4444 : highlight === 'SELECTED' ? 0xfbbf24 : 0x38bdf8;
    const halo = new Graphics();
    halo.roundRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8, 10);
    halo.stroke({ color: haloColor, width: 3, alpha: 0.95 });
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

  // Dynamic overlay badges for face-up cards (since PNGs are clean artwork without text)
  if (def && !faceDown) {
    if (def.level !== null) {
      const lvBg = new Graphics();
      lvBg.roundRect(-w / 2 + 4, -h / 2 + 4, 28, 17, 4);
      lvBg.fill({ color: 0x0b121b, alpha: 0.88 });
      lvBg.stroke({ color: 0xfbbf24, width: 1 });
      root.addChild(lvBg);

      const lvText = new Text({
        text: `Lv${def.level}`,
        style: {
          fontFamily: 'system-ui, sans-serif',
          fontSize: 10,
          fontWeight: '800',
          fill: 0xfde68a
        }
      });
      lvText.anchor.set(0.5);
      lvText.position.set(-w / 2 + 18, -h / 2 + 12.5);
      root.addChild(lvText);
    }

    if (opts.effectiveForce !== undefined && def.category === 'HERO') {
      const fBg = new Graphics();
      fBg.roundRect(w / 2 - 34, h / 2 - 21, 30, 17, 4);
      fBg.fill({ color: 0x0b121b, alpha: 0.9 });
      fBg.stroke({ color: 0x38bdf8, width: 1 });
      root.addChild(fBg);

      const fText = new Text({
        text: `${opts.effectiveForce}F`,
        style: {
          fontFamily: 'system-ui, sans-serif',
          fontSize: 10,
          fontWeight: '800',
          fill: 0xbae6fd
        }
      });
      fText.anchor.set(0.5);
      fText.position.set(w / 2 - 19, h / 2 - 12.5);
      root.addChild(fText);
    }

    // Bottom name strip for instant legibility
    const strip = new Graphics();
    strip.roundRect(-w / 2 + 3, h / 2 - 18, w - 38, 14, 3);
    strip.fill({ color: 0x070c12, alpha: 0.82 });
    root.addChild(strip);

    const shortName = def.name.length > 12 ? `${def.name.slice(0, 11)}…` : def.name;
    const nameTxt = new Text({
      text: shortName,
      style: {
        fontFamily: 'system-ui, sans-serif',
        fontSize: 8.5,
        fontWeight: '600',
        fill: 0xe2e8f0
      }
    });
    nameTxt.position.set(-w / 2 + 6, h / 2 - 16);
    root.addChild(nameTxt);
  }

  if (onTap) {
    root.eventMode = 'static';
    root.cursor = 'pointer';
    root.on('pointertap', (e) => {
      e.stopPropagation();
      onTap();
    });
  }

  return root;
}
