import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  getAnimationAssetUrl,
  resolveAnimationFrameSlice,
  type AnimationsIndex
} from '../src/arena/animations.js';
import { TITLE_CHARACTER_FILES, getCharacterAssetUrl } from '../src/arena/assets.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ANIMATIONS_DIR = path.resolve(__dirname, '../../../assets/animations');
const CHARACTERS_DIR = path.resolve(__dirname, '../../../assets/characters');

describe('Animated Assets & FFmpeg Spritesheet Pipeline (#70)', () => {
  it('resolves cyclic loop frame slices across tiled sheets accurately', () => {
    const manifest = {
      frameCount: 62,
      frameWidth: 960,
      frameHeight: 540,
      cols: 4,
      rows: 4,
      loopMode: 'loop' as const
    };

    expect(resolveAnimationFrameSlice(manifest, 0)).toEqual({
      resolvedFrameIndex: 0,
      sheetIndex: 0,
      sx: 0,
      sy: 0,
      sw: 960,
      sh: 540
    });

    // Frame 17 -> sheet 1, local index 1 -> col 1, row 0
    expect(resolveAnimationFrameSlice(manifest, 17)).toEqual({
      resolvedFrameIndex: 17,
      sheetIndex: 1,
      sx: 960,
      sy: 0,
      sw: 960,
      sh: 540
    });

    // Wraps seamlessly after frameCount
    expect(resolveAnimationFrameSlice(manifest, 62)).toEqual(
      resolveAnimationFrameSlice(manifest, 0)
    );
  });

  it('resolves pingpong loop frame slices smoothly forward and backward without repeating endpoints', () => {
    const manifest = {
      frameCount: 4,
      frameWidth: 100,
      frameHeight: 50,
      cols: 2,
      rows: 2,
      loopMode: 'pingpong' as const
    };

    const sequence = Array.from({ length: 8 }, (_, tick) =>
      resolveAnimationFrameSlice(manifest, tick).resolvedFrameIndex
    );
    expect(sequence).toEqual([0, 1, 2, 3, 2, 1, 0, 1]);
  });

  it('builds properly encoded animation asset URLs preserving subdirectories', () => {
    expect(getAnimationAssetUrl('index.json')).toBe('/assets/animations/index.json');
    expect(getAnimationAssetUrl('main-screen/sheet_00.webp')).toBe(
      '/assets/animations/main-screen/sheet_00.webp'
    );
  });

  it('ships valid generated assets/animations/index.json and WebP spritesheets within WebGL and APK budgets', () => {
    const indexPath = path.join(ANIMATIONS_DIR, 'index.json');
    expect(fs.existsSync(indexPath)).toBe(true);

    const index = JSON.parse(fs.readFileSync(indexPath, 'utf8')) as AnimationsIndex;
    const expectedAssets = [
      'main screen.webp',
      'stage_bloom.webp',
      'stage_bloom2.webp',
      'stage_Carl house.webp',
      'stage_end.webp',
      'stage_top8.webp',
      'stage_tutorials2.webp'
    ];

    for (const targetAsset of expectedAssets) {
      const entry = index.byTargetAsset[targetAsset];
      expect(entry, `Missing animation manifest for ${targetAsset}`).toBeDefined();
      expect(entry!.frameCount).toBeGreaterThanOrEqual(40);
      expect(entry!.fps).toBeGreaterThanOrEqual(10);
      expect(entry!.frameWidth * entry!.cols).toBeLessThanOrEqual(4096);
      expect(entry!.frameHeight * entry!.rows).toBeLessThanOrEqual(4096);

      let totalBytes = 0;
      for (const sheetFile of entry!.sheets) {
        const fullPath = path.join(ANIMATIONS_DIR, entry!.id, sheetFile);
        expect(fs.existsSync(fullPath), `Missing sheet ${fullPath}`).toBe(true);
        totalBytes += fs.statSync(fullPath).size;
      }
      // Keep every stage animation within <= 2.5 MB budget defined in Guia_Tecnica_FFmpeg
      expect(totalBytes, `${entry!.id} exceeds 2.5 MB APK budget`).toBeLessThanOrEqual(
        2.5 * 1024 * 1024
      );
    }
  });

  it('ships trimmed alpha WebP title-screen character cutouts under 250 KB total', () => {
    let totalBytes = 0;
    for (const file of Object.values(TITLE_CHARACTER_FILES)) {
      expect(getCharacterAssetUrl(file)).toBe(`/assets/characters/${encodeURIComponent(file)}`);
      const fullPath = path.join(CHARACTERS_DIR, file);
      expect(fs.existsSync(fullPath)).toBe(true);
      totalBytes += fs.statSync(fullPath).size;
    }
    expect(totalBytes).toBeLessThanOrEqual(250 * 1024);
  });
});
