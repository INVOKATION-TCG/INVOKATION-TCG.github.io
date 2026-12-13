import { getCardDefinition, type CardInstance } from '@invokation/engine';
import { Container, Graphics, Rectangle, Sprite, Text, Texture, type FederatedPointerEvent } from 'pixi.js';
import { CARD_REVERSE_FILENAME, requestCardTexture } from './assets.js';
import { getLocalizedCard } from '../i18n/index.js';

const CARD_ART_CROP_RATIO = 0.712;
const CROPPED_CARD_TEXTURES = new WeakMap<Texture, Texture>();
const MAP_DISC_TEXTURES = new WeakMap<Texture, Texture>();

export function getCroppedCardTexture(baseTex: Texture): Texture {
  const cached = CROPPED_CARD_TEXTURES.get(baseTex);
  if (cached) return cached;
  const cropH = Math.max(1, Math.round(baseTex.frame.height * CARD_ART_CROP_RATIO));
  const cropped = new Texture({
    source: baseTex.source,
    frame: new Rectangle(baseTex.frame.x, baseTex.frame.y, baseTex.frame.width, cropH)
  });
  CROPPED_CARD_TEXTURES.set(baseTex, cropped);
  return cropped;
}

export function getHeroMapDiscTexture(baseTex: Texture): Texture {
  const cached = MAP_DISC_TEXTURES.get(baseTex);
  if (cached) return cached;
  const cropSize = Math.max(
    1,
    Math.round(Math.min(baseTex.frame.width * 0.822, baseTex.frame.height * 0.589))
  );
  const cropX = Math.max(
    baseTex.frame.x,
    Math.round(baseTex.frame.x + baseTex.frame.width * 0.498 - cropSize / 2)
  );
  const cropY = Math.max(
    baseTex.frame.y,
    Math.round(baseTex.frame.y + baseTex.frame.height * 0.4405 - cropSize / 2)
  );
  const cropped = new Texture({
    source: baseTex.source,
    frame: new Rectangle(cropX, cropY, cropSize, cropSize)
  });
  MAP_DISC_TEXTURES.set(baseTex, cropped);
  return cropped;
}

export interface CardRenderOptions {
  width: number;
  height: number;
  instance?: CardInstance;
  effectiveForce?: number;
  faceDown?: boolean;
  highlight?: 'NONE' | 'PLAYABLE' | 'TARGET' | 'SELECTED';
  disabled?: boolean;
  onTap?: (
    anchor: { x: number; y: number; width: number; height: number },
    pointerType: string
  ) => void;
  onPointerDown?: (
    event: FederatedPointerEvent,
    anchor: { x: number; y: number; width: number; height: number }
  ) => void;
  onHoverStart?: (anchor: { x: number; y: number; width: number; height: number }) => void;
  onHoverEnd?: () => void;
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
  const {
    width: w,
    height: h,
    instance,
    faceDown,
    highlight = 'NONE',
    disabled = false,
    onTap,
    onPointerDown,
    onHoverStart,
    onHoverEnd,
    onTextureLoaded
  } = opts;

  const def = instance ? getCardDefinition(instance.definitionCode) : null;
  const localizedName = def ? getLocalizedCard(def.code).name : '';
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
      halo.roundRect(-w / 2 - 7, -h / 2 - 7, w + 14, h + 14, 13);
      halo.stroke({ color: 0x34d399, width: 8, alpha: 0.28 });
      halo.roundRect(-w / 2 - 5, -h / 2 - 5, w + 10, h + 10, 11);
      halo.stroke({ color: 0x4ade80, width: 4.5, alpha: 0.55 });
      halo.roundRect(-w / 2 - 3, -h / 2 - 3, w + 6, h + 6, 9);
      halo.stroke({ color: 0x86efac, width: 2.4, alpha: 0.98 });
    } else {
      const haloColor = highlight === 'TARGET' ? 0xdc2626 : 0xd4a442;
      halo.roundRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8, 10);
      halo.stroke({ color: haloColor, width: 3, alpha: 0.95 });
    }
    root.addChild(halo);
  }

  // Card backing
  const bg = new Graphics();
  bg.roundRect(-w / 2, -h / 2, w, h, 7);
  bg.fill({ color: 0x16120c });
  bg.stroke({ color: faceDown ? 0x8c6220 : accentColor, width: 2 });
  root.addChild(bg);

  const textureKey = faceDown ? CARD_REVERSE_FILENAME : def?.artworkFile;
  const tex = textureKey ? requestCardTexture(textureKey, onTextureLoaded) : null;

  if (tex) {
    const renderTex = faceDown ? tex : getCroppedCardTexture(tex);
    const sprite = new Sprite(renderTex);
    sprite.anchor.set(0.5);
    sprite.width = w - 6;
    sprite.height = h - 6;
    if (disabled) {
      sprite.tint = 0xb8c4d9;
    }
    root.addChild(sprite);
  } else if (def && !faceDown) {
    // Clean vector fallback while PNG streams or if missing
    const title = new Text({
      text: localizedName,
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

  // Dynamic overlay matching cropped layout (title on top parchment, Lv/Force tabs on right edge)
  if (def && !faceDown) {
    const maxTitleW = Math.round(w * 0.78);
    const maxTitleH = Math.round(h * 0.185);
    let titleFontSize = Math.max(10, Math.round(w * 0.125));
    const nameTxt = new Text({
      text: localizedName,
      style: {
        fontFamily: '"Trade Gothic Condensed", "Trade Gothic LT Std", "Roboto Condensed", "Arial Narrow", sans-serif',
        fontSize: titleFontSize,
        lineHeight: Math.round(titleFontSize * 1.05),
        fontWeight: '800',
        fill: 0x0f172a,
        align: 'center',
        wordWrap: true,
        wordWrapWidth: maxTitleW,
        breakWords: false
      }
    });
    while ((nameTxt.height > maxTitleH || nameTxt.width > maxTitleW) && titleFontSize > 8) {
      titleFontSize = Math.max(8, titleFontSize - 0.8);
      nameTxt.style.fontSize = titleFontSize;
      nameTxt.style.lineHeight = Math.round(titleFontSize * 1.05);
    }
    nameTxt.anchor.set(0.5);
    const fitScale = Math.min(
      1,
      nameTxt.width > maxTitleW ? maxTitleW / nameTxt.width : 1,
      nameTxt.height > maxTitleH ? maxTitleH / nameTxt.height : 1
    );
    if (fitScale < 1) {
      nameTxt.scale.set(fitScale);
    }
    nameTxt.position.set(0, -h * 0.305);
    root.addChild(nameTxt);

    const badgeW = Math.max(25, Math.round(w * 0.26));
    const badgeH = Math.max(15, Math.round(h * 0.145));
    const badgeX = w / 2 - badgeW - 4;
    const badgeTopY = -h * 0.10;

    if (def.level !== null) {
      const lvBg = new Graphics();
      lvBg.roundRect(badgeX, badgeTopY, badgeW, badgeH, 4);
      lvBg.fill({ color: 0xb45309, alpha: 0.96 });
      lvBg.stroke({ color: 0xfde68a, width: 1 });
      root.addChild(lvBg);

      const lvText = new Text({
        text: `Lv${def.level}`,
        style: {
          fontFamily: 'system-ui, sans-serif',
          fontSize: Math.max(9, Math.round(badgeH * 0.6)),
          fontWeight: '800',
          fill: 0xffffff
        }
      });
      lvText.anchor.set(0.5);
      lvText.position.set(badgeX + badgeW / 2, badgeTopY + badgeH / 2);
      root.addChild(lvText);
    }

    if (opts.effectiveForce !== undefined && def.category === 'HERO') {
      const fBg = new Graphics();
      fBg.roundRect(badgeX, badgeTopY + badgeH + 3, badgeW, badgeH, 4);
      fBg.fill({ color: 0x991b1b, alpha: 0.96 });
      fBg.stroke({ color: 0xfde68a, width: 1 });
      root.addChild(fBg);

      const fText = new Text({
        text: `${opts.effectiveForce}`,
        style: {
          fontFamily: 'system-ui, sans-serif',
          fontSize: Math.max(9.5, Math.round(badgeH * 0.65)),
          fontWeight: '800',
          fill: 0xffffff
        }
      });
      fText.anchor.set(0.5);
      fText.position.set(badgeX + badgeW / 2, badgeTopY + badgeH + 3 + badgeH / 2);
      root.addChild(fText);
    }
  }

  if (disabled) {
    const veil = new Graphics();
    veil.roundRect(-w / 2, -h / 2, w, h, 7);
    veil.fill({ color: 0x090d16, alpha: 0.26 });
    veil.stroke({ color: 0x334155, width: 1.5, alpha: 0.6 });
    root.addChild(veil);
    root.alpha = 0.9;
  }

  if (onTap || onPointerDown || onHoverStart || onHoverEnd) {
    const computeAnchor = () => {
      const globalPos = root.getGlobalPosition();
      const wt = root.worldTransform;
      const scaleX = Math.hypot(wt.a, wt.b) || 1;
      const scaleY = Math.hypot(wt.c, wt.d) || 1;
      return {
        x: globalPos.x,
        y: globalPos.y,
        width: w * scaleX,
        height: h * scaleY
      };
    };

    root.eventMode = 'static';
    if (onTap || onPointerDown) {
      root.cursor = 'pointer';
    }
    if (onPointerDown) {
      root.on('pointerdown', (e) => {
        e.stopPropagation();
        onPointerDown(e, computeAnchor());
      });
    }
    if (onTap) {
      root.on('pointertap', (e) => {
        e.stopPropagation();
        onTap(computeAnchor(), e.pointerType);
      });
    }
    if (onHoverStart) {
      root.on('pointerover', (e) => {
        if (e.pointerType !== 'mouse') return;
        onHoverStart(computeAnchor());
      });
    }
    if (onHoverEnd) {
      root.on('pointerout', (e) => {
        if (e.pointerType !== 'mouse') return;
        onHoverEnd();
      });
    }
  }

  return root;
}
