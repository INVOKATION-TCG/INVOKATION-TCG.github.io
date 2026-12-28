import { Assets, Rectangle, Texture } from 'pixi.js';

export type AnimationLoopMode = 'loop' | 'pingpong';

export interface AnimationManifest {
  id: string;
  targetAsset: string;
  category: 'stage' | 'avatar' | 'card' | string;
  fps: number;
  frameCount: number;
  frameWidth: number;
  frameHeight: number;
  cols: number;
  rows: number;
  loopMode: AnimationLoopMode;
  sheets: string[];
  totalBytes?: number;
  sourceVideo?: string;
}

export interface AnimationsIndex {
  version: number;
  generatedAt?: string;
  totalAnimations: number;
  totalBytes?: number;
  byTargetAsset: Record<string, AnimationManifest>;
}

export interface FrameSlice {
  resolvedFrameIndex: number;
  sheetIndex: number;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export interface PixiAnimationSequence {
  manifest: AnimationManifest;
  frames: Texture[];
}

const EMPTY_INDEX: AnimationsIndex = {
  version: 1,
  totalAnimations: 0,
  byTargetAsset: {}
};

let indexPromise: Promise<AnimationsIndex> | null = null;
let cachedIndex: AnimationsIndex | null = null;
const HTML_SHEETS_CACHE = new Map<string, Promise<HTMLImageElement[] | null>>();
const PIXI_SEQ_LOADED = new Map<string, PixiAnimationSequence | null>();
const PIXI_SEQ_PROMISES = new Map<string, Promise<PixiAnimationSequence | null>>();
const PIXI_SEQ_LISTENERS = new Map<string, Set<() => void>>();

export function getAnimationAssetUrl(relativePath: string): string {
  const encoded = relativePath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  return `/assets/animations/${encoded}`;
}

/**
 * Computes the sheet index and source rectangle for an arbitrary sequential tick index,
 * handling both standard cyclic loops and smooth ping-pong loops.
 */
export function resolveAnimationFrameSlice(
  manifest: Pick<
    AnimationManifest,
    'frameCount' | 'frameWidth' | 'frameHeight' | 'cols' | 'rows' | 'loopMode'
  >,
  tickIndex: number
): FrameSlice {
  const total = Math.max(1, manifest.frameCount);
  let resolvedFrameIndex = 0;

  if (manifest.loopMode === 'pingpong' && total > 1) {
    const cycleLen = total * 2 - 2;
    const mod = ((tickIndex % cycleLen) + cycleLen) % cycleLen;
    resolvedFrameIndex = mod < total ? mod : cycleLen - mod;
  } else {
    resolvedFrameIndex = ((tickIndex % total) + total) % total;
  }

  const perSheet = Math.max(1, manifest.cols * manifest.rows);
  const sheetIndex = Math.floor(resolvedFrameIndex / perSheet);
  const localIdx = resolvedFrameIndex % perSheet;
  const col = localIdx % manifest.cols;
  const row = Math.floor(localIdx / manifest.cols);

  return {
    resolvedFrameIndex,
    sheetIndex,
    sx: col * manifest.frameWidth,
    sy: row * manifest.frameHeight,
    sw: manifest.frameWidth,
    sh: manifest.frameHeight
  };
}

export function loadAnimationsIndex(): Promise<AnimationsIndex> {
  if (cachedIndex) return Promise.resolve(cachedIndex);
  if (indexPromise) return indexPromise;
  if (typeof fetch !== 'function') {
    cachedIndex = EMPTY_INDEX;
    return Promise.resolve(EMPTY_INDEX);
  }

  indexPromise = fetch(getAnimationAssetUrl('index.json'))
    .then(async (res) => {
      if (!res.ok) return EMPTY_INDEX;
      const data = (await res.json()) as Partial<AnimationsIndex>;
      if (!data || typeof data.byTargetAsset !== 'object' || data.byTargetAsset === null) {
        return EMPTY_INDEX;
      }
      return {
        version: data.version ?? 1,
        generatedAt: data.generatedAt,
        totalAnimations: data.totalAnimations ?? Object.keys(data.byTargetAsset).length,
        totalBytes: data.totalBytes,
        byTargetAsset: data.byTargetAsset
      };
    })
    .catch(() => EMPTY_INDEX)
    .then((idx) => {
      cachedIndex = idx;
      return idx;
    });

  return indexPromise;
}

export async function getAnimationManifestForAsset(
  targetAsset: string
): Promise<AnimationManifest | null> {
  const idx = await loadAnimationsIndex();
  return idx.byTargetAsset[targetAsset] ?? null;
}

function loadHtmlImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().then(() => resolve(img)).catch(() => resolve(img));
      } else {
        resolve(img);
      }
    };
    img.onerror = (err) => reject(err);
    img.src = url;
  });
}

export function loadHtmlAnimationSheets(
  manifest: AnimationManifest
): Promise<HTMLImageElement[] | null> {
  const existing = HTML_SHEETS_CACHE.get(manifest.id);
  if (existing) return existing;

  const p = Promise.all(
    manifest.sheets.map((sheetFile) =>
      loadHtmlImage(getAnimationAssetUrl(`${manifest.id}/${sheetFile}`))
    )
  ).catch(() => {
    HTML_SHEETS_CACHE.delete(manifest.id);
    return null;
  });
  HTML_SHEETS_CACHE.set(manifest.id, p);
  return p;
}

/**
 * Requests a PixiJS Texture[] sequence for a Stage or Card asset filename.
 * Returns null while loading (allowing instant static WebP fallback) and invokes onReady once decoded.
 */
export function requestPixiAnimationFrames(
  targetAsset: string,
  onReady?: () => void
): PixiAnimationSequence | null {
  if (PIXI_SEQ_LOADED.has(targetAsset)) {
    return PIXI_SEQ_LOADED.get(targetAsset) ?? null;
  }

  if (onReady) {
    let listeners = PIXI_SEQ_LISTENERS.get(targetAsset);
    if (!listeners) {
      listeners = new Set();
      PIXI_SEQ_LISTENERS.set(targetAsset, listeners);
    }
    listeners.add(onReady);
  }

  if (!PIXI_SEQ_PROMISES.has(targetAsset)) {
    const p = getAnimationManifestForAsset(targetAsset)
      .then(async (manifest): Promise<PixiAnimationSequence | null> => {
        if (!manifest || manifest.sheets.length === 0) return null;
        const sheetTextures = await Promise.all(
          manifest.sheets.map((sheetFile) =>
            Assets.load<Texture>(getAnimationAssetUrl(`${manifest.id}/${sheetFile}`))
          )
        );
        const frames: Texture[] = [];
        for (let i = 0; i < manifest.frameCount; i++) {
          const slice = resolveAnimationFrameSlice(
            { ...manifest, loopMode: 'loop' },
            i
          );
          const sheetTex = sheetTextures[slice.sheetIndex];
          if (!sheetTex) break;
          frames.push(
            new Texture({
              source: sheetTex.source,
              frame: new Rectangle(slice.sx, slice.sy, slice.sw, slice.sh)
            })
          );
        }
        return frames.length > 0 ? { manifest, frames } : null;
      })
      .catch(() => null)
      .then((seq) => {
        PIXI_SEQ_LOADED.set(targetAsset, seq);
        const listeners = PIXI_SEQ_LISTENERS.get(targetAsset);
        PIXI_SEQ_LISTENERS.delete(targetAsset);
        if (seq && listeners) {
          for (const cb of listeners) cb();
        }
        return seq;
      });
    PIXI_SEQ_PROMISES.set(targetAsset, p);
  }

  return null;
}

/** Resets in-memory caches (used by automated tests). */
export function __resetAnimationsCacheForTests(): void {
  indexPromise = null;
  cachedIndex = null;
  HTML_SHEETS_CACHE.clear();
  PIXI_SEQ_LOADED.clear();
  PIXI_SEQ_PROMISES.clear();
  PIXI_SEQ_LISTENERS.clear();
}
