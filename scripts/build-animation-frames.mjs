#!/usr/bin/env node
/**
 * INVOKATION TCG — Automated Video → Optimized WebP Spritesheet Frames Pipeline (#70)
 *
 * Converts MP4/MOV/WEBM animation videos delivered by Juan into tiled WebP spritesheets
 * + manifest.json + assets/animations/index.json for PixiJS and DOM Canvas playback.
 *
 * Usage:
 *   pnpm run build:frames -- --input "d:\Games\videos\main screen.mp4"
 *   pnpm run build:frames -- --dir "d:\Games\videos"
 *   pnpm run build:frames -- --input "d:\Games\videos\carl-full.mp4" --chroma 0x00ff00 --fps 12
 *
 * FFmpeg resolution order:
 *   1) $env:FFMPEG_PATH
 *   2) System `ffmpeg` in PATH
 *   3) Workspace devDependency `ffmpeg-static`
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const ANIMATIONS_OUT_ROOT = path.join(REPO_ROOT, 'assets', 'animations');

/**
 * Canonical preset registry aligned with `INVOKATION_Plan_Animaciones_Juan.xlsx` (ANIM-01..ANIM-18).
 * Matching by normalized basename (case-insensitive, spaces/hyphens/underscores normalized).
 */
const KNOWN_ANIMATION_PRESETS = [
  {
    id: 'main-screen',
    matchNames: ['main screen', 'main-screen', 'main_screen', 'anim-01'],
    targetAsset: 'main screen.webp',
    category: 'stage',
    fps: 12,
    width: 960,
    cols: 4,
    rows: 4,
    quality: 66,
    loopMode: 'loop'
  },
  {
    id: 'stage-bloom',
    matchNames: ['stage_bloom', 'stage-bloom', 'stage bloom', 'anim-02'],
    targetAsset: 'stage_bloom.webp',
    category: 'stage',
    fps: 10,
    width: 720,
    cols: 4,
    rows: 4,
    quality: 56,
    loopMode: 'pingpong'
  },
  {
    id: 'stage-end',
    matchNames: ['stage_end', 'stage-end', 'stage end', 'anim-03'],
    targetAsset: 'stage_end.webp',
    category: 'stage',
    fps: 10,
    width: 840,
    cols: 4,
    rows: 4,
    quality: 62,
    crop: '1400:1080:260:0',
    loopMode: 'pingpong'
  },
  {
    id: 'stage-tutorials2',
    matchNames: ['stage_tutorials2', 'stage-tutorials2', 'stage tutorials2', 'stages animation test (1)', 'anim-04'],
    targetAsset: 'stage_tutorials2.webp',
    category: 'stage',
    fps: 12,
    width: 960,
    cols: 4,
    rows: 4,
    quality: 66,
    loopMode: 'loop'
  },
  {
    id: 'stage-carl-house',
    matchNames: ['stage_carl house', 'stage_carl_house', 'stage-carl-house', 'anim-05'],
    targetAsset: 'stage_Carl house.webp',
    category: 'stage',
    fps: 12,
    width: 960,
    cols: 4,
    rows: 4,
    quality: 66,
    loopMode: 'loop'
  },
  {
    id: 'stage-1st-rounds',
    matchNames: ['stage_1st rounds', 'stage_1st_rounds', 'stage-1st-rounds', 'anim-06'],
    targetAsset: 'stage_1st rounds.webp',
    category: 'stage',
    fps: 12,
    width: 960,
    cols: 4,
    rows: 4,
    quality: 66,
    loopMode: 'loop'
  },
  {
    id: 'stage-top8',
    matchNames: ['stage_top8', 'stage-top8', 'stage top8', 'anim-07'],
    targetAsset: 'stage_top8.webp',
    category: 'stage',
    fps: 12,
    width: 960,
    cols: 4,
    rows: 4,
    quality: 66,
    loopMode: 'loop'
  },
  {
    id: 'stage-final',
    matchNames: ['stage_final', 'stage-final', 'stage final', 'anim-08'],
    targetAsset: 'Stage_final.webp',
    category: 'stage',
    fps: 12,
    width: 960,
    cols: 4,
    rows: 4,
    quality: 66,
    loopMode: 'loop'
  },
  {
    id: 'stage-mirror',
    matchNames: ['stage_mirror', 'stage-mirror', 'stage mirror', 'anim-09'],
    targetAsset: 'stage_mirror.webp',
    category: 'stage',
    fps: 12,
    width: 960,
    cols: 4,
    rows: 4,
    quality: 66,
    loopMode: 'loop'
  },
  {
    id: 'stage-bloom2',
    matchNames: ['stage_bloom2', 'stage-bloom2', 'stage bloom2', 'anim-10'],
    targetAsset: 'stage_bloom2.webp',
    category: 'stage',
    fps: 10,
    width: 854,
    cols: 4,
    rows: 4,
    quality: 62,
    loopMode: 'loop'
  },
  {
    id: 'avatar-carl',
    matchNames: ['carl-full', 'carl_full', 'avatar-carl', 'anim-11'],
    targetAsset: 'carl-full.webp',
    category: 'avatar',
    fps: 12,
    width: 512,
    cols: 4,
    rows: 4,
    quality: 78,
    loopMode: 'loop'
  },
  {
    id: 'avatar-renn',
    matchNames: ['renn-full', 'renn_full', 'avatar-renn', 'anim-12'],
    targetAsset: 'renn-full.webp',
    category: 'avatar',
    fps: 12,
    width: 512,
    cols: 4,
    rows: 4,
    quality: 78,
    loopMode: 'loop'
  },
  {
    id: 'avatar-takeshi',
    matchNames: ['takeshi-full', 'takeshi_full', 'avatar-takeshi', 'anim-13'],
    targetAsset: 'takeshi-full.webp',
    category: 'avatar',
    fps: 12,
    width: 512,
    cols: 4,
    rows: 4,
    quality: 78,
    loopMode: 'loop'
  },
  {
    id: 'avatar-kefla',
    matchNames: ['kefla-full', 'kefla_full', 'avatar-kefla', 'anim-14'],
    targetAsset: 'kefla-full.webp',
    category: 'avatar',
    fps: 12,
    width: 512,
    cols: 4,
    rows: 4,
    quality: 78,
    loopMode: 'loop'
  },
  {
    id: 'avatar-lara',
    matchNames: ['lara-full', 'lara_full', 'avatar-lara', 'anim-15'],
    targetAsset: 'lara-full.webp',
    category: 'avatar',
    fps: 12,
    width: 512,
    cols: 4,
    rows: 4,
    quality: 78,
    loopMode: 'loop'
  },
  {
    id: 'avatar-demian',
    matchNames: ['demian-full', 'demian_full', 'avatar-demian', 'anim-16'],
    targetAsset: 'demian-full.webp',
    category: 'avatar',
    fps: 12,
    width: 512,
    cols: 4,
    rows: 4,
    quality: 78,
    loopMode: 'loop'
  },
  {
    id: 'cover-duat',
    matchNames: ['deck cover gotd&h no text', 'cover-duat', 'anim-17'],
    targetAsset: 'Deck Cover GotD&H text.webp',
    category: 'card',
    fps: 12,
    width: 480,
    cols: 4,
    rows: 4,
    quality: 76,
    loopMode: 'loop'
  },
  {
    id: 'cover-silent-mirror',
    matchNames: ['deck cover sotsm no text', 'cover-silent-mirror', 'anim-18'],
    targetAsset: 'Deck Cover SotSM text.webp',
    category: 'card',
    fps: 12,
    width: 480,
    cols: 4,
    rows: 4,
    quality: 76,
    loopMode: 'loop'
  }
];

const VIDEO_EXTS = new Set(['.mp4', '.mov', '.webm', '.mkv']);
const BUDGET_WARNING_BYTES = 2.5 * 1024 * 1024;

function resolveFfmpegPath() {
  if (process.env.FFMPEG_PATH && fs.existsSync(process.env.FFMPEG_PATH)) {
    return process.env.FFMPEG_PATH;
  }
  const sysCheck = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' });
  if (sysCheck.status === 0) {
    return 'ffmpeg';
  }
  try {
    const staticBin = require('ffmpeg-static');
    if (staticBin && fs.existsSync(staticBin)) {
      return staticBin;
    }
  } catch {
    // fallback handled below
  }
  throw new Error(
    'FFmpeg not found. Install system ffmpeg, set FFMPEG_PATH, or run `pnpm install` for ffmpeg-static.'
  );
}

function normalizeKey(str) {
  return str.trim().toLowerCase().replace(/\s+/g, ' ');
}

function slugifyId(name) {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function findPresetForFile(filePath, explicitId) {
  const baseNoExt = path.basename(filePath, path.extname(filePath));
  const normBase = normalizeKey(baseNoExt);
  const normId = explicitId ? normalizeKey(explicitId) : '';
  return (
    KNOWN_ANIMATION_PRESETS.find(
      (p) =>
        (normId && (p.id === normId || p.matchNames.includes(normId))) ||
        p.id === normBase ||
        p.matchNames.includes(normBase)
    ) ?? null
  );
}

function probeVideo(ffmpegBin, inputPath) {
  const res = spawnSync(ffmpegBin, ['-hide_banner', '-i', inputPath], { encoding: 'utf8' });
  const stderr = res.stderr || '';
  const durMatch = stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  const dimMatch = stderr.match(/Video:.*?(\d{2,5})x(\d{2,5})(?:[\s,\[]|$)/);
  const fpsMatch = stderr.match(/(\d+(?:\.\d+)?)\s*fps/);

  const durationSec = durMatch
    ? Number(durMatch[1]) * 3600 + Number(durMatch[2]) * 60 + Number(durMatch[3])
    : 5.0;
  const srcWidth = dimMatch ? Number(dimMatch[1]) : 1920;
  const srcHeight = dimMatch ? Number(dimMatch[2]) : 1080;
  const srcFps = fpsMatch ? Number(fpsMatch[1]) : 30;
  return { durationSec, srcWidth, srcHeight, srcFps };
}

function parseCliArgs(argv) {
  const args = {
    input: null,
    dir: null,
    id: null,
    target: null,
    category: null,
    fps: null,
    width: null,
    quality: null,
    cols: null,
    rows: null,
    loopMode: null,
    crop: null,
    chroma: null,
    similarity: 0.18,
    blend: 0.08,
    maxSeconds: null,
    help: false
  };

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === '--') continue;
    const next = () => argv[++i];
    if (token === '--help' || token === '-h') args.help = true;
    else if (token === '--input' || token === '-i') args.input = next();
    else if (token === '--dir' || token === '-d') args.dir = next();
    else if (token === '--id') args.id = next();
    else if (token === '--target') args.target = next();
    else if (token === '--category') args.category = next();
    else if (token === '--fps') args.fps = Number(next());
    else if (token === '--width') args.width = Number(next());
    else if (token === '--quality') args.quality = Number(next());
    else if (token === '--loop-mode') args.loopMode = next();
    else if (token === '--crop') args.crop = next();
    else if (token === '--chroma') args.chroma = next();
    else if (token === '--similarity') args.similarity = Number(next());
    else if (token === '--blend') args.blend = Number(next());
    else if (token === '--max-seconds') args.maxSeconds = Number(next());
    else if (token === '--tile') {
      const [c, r] = String(next()).toLowerCase().split('x').map(Number);
      if (c > 0 && r > 0) {
        args.cols = c;
        args.rows = r;
      }
    } else if (!token.startsWith('-') && !args.input) {
      args.input = token;
    }
  }
  return args;
}

function buildOneAnimation(ffmpegBin, inputPath, cli) {
  if (!fs.existsSync(inputPath)) {
    throw new Error(`Input video not found: ${inputPath}`);
  }
  const preset = findPresetForFile(inputPath, cli.id);
  const baseNoExt = path.basename(inputPath, path.extname(inputPath));
  const id = cli.id ?? preset?.id ?? slugifyId(baseNoExt);
  const targetAsset = cli.target ?? preset?.targetAsset ?? `${baseNoExt}.webp`;
  const category = cli.category ?? preset?.category ?? 'stage';
  const fps = cli.fps ?? preset?.fps ?? 15;
  const targetWidth = cli.width ?? preset?.width ?? 960;
  const cols = cli.cols ?? preset?.cols ?? 4;
  const rows = cli.rows ?? preset?.rows ?? 4;
  const quality = cli.quality ?? preset?.quality ?? 74;
  const loopMode = cli.loopMode ?? preset?.loopMode ?? 'loop';
  const cropSpec = cli.crop ?? preset?.crop ?? null;

  const probe = probeVideo(ffmpegBin, inputPath);
  const effectiveDuration = cli.maxSeconds
    ? Math.min(probe.durationSec, cli.maxSeconds)
    : probe.durationSec;

  let effSrcW = probe.srcWidth;
  let effSrcH = probe.srcHeight;
  if (cropSpec) {
    const parts = cropSpec.split(':').map(Number);
    if (parts[0] > 0 && parts[1] > 0) {
      effSrcW = parts[0];
      effSrcH = parts[1];
    }
  }

  // Keep even frame height preserving (cropped) source aspect ratio
  const rawHeight = Math.round((targetWidth * effSrcH) / effSrcW);
  const frameHeight = rawHeight % 2 === 0 ? rawHeight : rawHeight + 1;
  const frameWidth = targetWidth % 2 === 0 ? targetWidth : targetWidth + 1;

  // Guard GPU texture size <= 4096px for Android WebGL compatibility
  const sheetW = frameWidth * cols;
  const sheetH = frameHeight * rows;
  if (sheetW > 4096 || sheetH > 4096) {
    throw new Error(
      `Spritesheet ${sheetW}x${sheetH} exceeds mobile WebGL 4096px limit. Reduce --width or --tile.`
    );
  }

  const outDir = path.join(ANIMATIONS_OUT_ROOT, id);
  fs.mkdirSync(outDir, { recursive: true });
  for (const oldFile of fs.readdirSync(outDir)) {
    if (/^sheet_\d+\.webp$/i.test(oldFile)) {
      fs.unlinkSync(path.join(outDir, oldFile));
    }
  }

  // Step 1: Count exact frames extracted at target fps (using null muxer for exactness)
  const preFilters = [
    ...(cropSpec ? [`crop=${cropSpec}`] : []),
    `fps=${fps}`,
    `scale=${frameWidth}:${frameHeight}:flags=lanczos`
  ];
  if (cli.chroma) {
    const color = cli.chroma.startsWith('0x') ? cli.chroma : `0x${cli.chroma.replace(/^#/, '')}`;
    preFilters.push(`colorkey=${color}:${cli.similarity}:${cli.blend}`);
  }

  const countArgs = [
    '-hide_banner',
    '-v',
    'info',
    '-i',
    inputPath,
    ...(cli.maxSeconds ? ['-t', String(cli.maxSeconds)] : []),
    '-an',
    '-vf',
    preFilters.join(','),
    '-f',
    'null',
    '-'
  ];
  const countRes = spawnSync(ffmpegBin, countArgs, { encoding: 'utf8' });
  if (countRes.status !== 0) {
    throw new Error(`FFmpeg frame count failed for ${inputPath}:\n${countRes.stderr}`);
  }
  const frameMatches = [...(countRes.stderr || '').matchAll(/frame=\s*(\d+)/g)];
  const exactFrameCount =
    frameMatches.length > 0
      ? Number(frameMatches[frameMatches.length - 1][1])
      : Math.max(1, Math.round(effectiveDuration * fps));

  // Step 2: Single-pass tiled WebP spritesheet generation
  const vfChain = [
    ...preFilters,
    ...(cli.chroma ? ['format=rgba'] : []),
    `tile=${cols}x${rows}:nb_frames=0:padding=0:margin=0`
  ].join(',');

  const outPattern = path.join(outDir, 'sheet_%02d.webp');
  const ffmpegArgs = [
    '-y',
    '-hide_banner',
    '-loglevel',
    'error',
    '-i',
    inputPath,
    ...(cli.maxSeconds ? ['-t', String(cli.maxSeconds)] : []),
    '-an',
    '-vf',
    vfChain,
    '-c:v',
    'libwebp',
    '-quality',
    String(quality),
    '-compression_level',
    '6',
    '-start_number',
    '0',
    outPattern
  ];

  const encRes = spawnSync(ffmpegBin, ffmpegArgs, { encoding: 'utf8' });
  if (encRes.status !== 0) {
    throw new Error(`FFmpeg spritesheet encoding failed for ${inputPath}:\n${encRes.stderr}`);
  }

  const sheets = fs
    .readdirSync(outDir)
    .filter((f) => /^sheet_\d+\.webp$/i.test(f))
    .sort();

  let totalBytes = 0;
  for (const s of sheets) {
    totalBytes += fs.statSync(path.join(outDir, s)).size;
  }

  const manifest = {
    id,
    targetAsset,
    category,
    fps,
    frameCount: exactFrameCount,
    frameWidth,
    frameHeight,
    cols,
    rows,
    loopMode,
    sheets,
    totalBytes,
    sourceVideo: path.basename(inputPath)
  };

  fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  const mb = (totalBytes / (1024 * 1024)).toFixed(2);
  const budgetTag = totalBytes > BUDGET_WARNING_BYTES ? ' [WARN: > 2.5 MB APK budget!]' : ' [OK]';
  console.log(
    `✓ ${id} (${targetAsset}): ${exactFrameCount} frames @ ${fps}fps, ${frameWidth}x${frameHeight}, ` +
      `${sheets.length} sheet(s) (${cols}x${rows}), ${mb} MB${budgetTag}`
  );
  return manifest;
}

function rebuildAnimationsIndex() {
  fs.mkdirSync(ANIMATIONS_OUT_ROOT, { recursive: true });
  const byTargetAsset = {};
  const animations = [];

  for (const entry of fs.readdirSync(ANIMATIONS_OUT_ROOT, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const manifestPath = path.join(ANIMATIONS_OUT_ROOT, entry.name, 'manifest.json');
    if (!fs.existsSync(manifestPath)) continue;
    try {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      animations.push(manifest);
      if (manifest.targetAsset) {
        byTargetAsset[manifest.targetAsset] = manifest;
      }
    } catch (err) {
      console.warn(`Skipping invalid manifest at ${manifestPath}:`, err.message);
    }
  }

  animations.sort((a, b) => a.id.localeCompare(b.id));
  const indexPayload = {
    version: 1,
    generatedAt: new Date().toISOString(),
    totalAnimations: animations.length,
    totalBytes: animations.reduce((sum, a) => sum + (a.totalBytes || 0), 0),
    byTargetAsset
  };

  fs.writeFileSync(
    path.join(ANIMATIONS_OUT_ROOT, 'index.json'),
    JSON.stringify(indexPayload, null, 2) + '\n',
    'utf8'
  );
  console.log(
    `\nUpdated assets/animations/index.json (${animations.length} animation(s), ` +
      `${(indexPayload.totalBytes / (1024 * 1024)).toFixed(2)} MB total)`
  );
}

function main() {
  const cli = parseCliArgs(process.argv.slice(2));
  if (cli.help || (!cli.input && !cli.dir)) {
    console.log(`
INVOKATION Video → WebP Spritesheet Frames Builder (#70)

Usage:
  pnpm run build:frames -- --input "<path/to/video.mp4>" [options]
  pnpm run build:frames -- --dir "<path/to/videos-folder>" [options]

Options:
  --id <slug>           Override animation folder ID (auto-detected from filename)
  --target <file.webp>  Static asset filename replaced by this loop (e.g. "main screen.webp")
  --category <type>     stage | avatar | card (default: auto)
  --fps <n>             Frames per second (default: 15 stages, 12 avatars/covers)
  --width <px>          Output frame width preserving aspect ratio (default: 960 stages, 512 avatars)
  --tile <CxR>          Spritesheet grid per WebP sheet (default: 4x4, max 4096px)
  --quality <0-100>     WebP compression quality (default: 74)
  --loop-mode <mode>    loop | pingpong (default: loop)
  --chroma <hex>        Optional colorkey hex for avatar alpha removal (e.g. 0x00ff00)
  --max-seconds <sec>   Optional trim duration in seconds
`);
    process.exit(cli.help ? 0 : 1);
  }

  const ffmpegBin = resolveFfmpegPath();
  console.log(`Using FFmpeg: ${ffmpegBin}\n`);

  if (cli.dir) {
    if (!fs.existsSync(cli.dir)) {
      throw new Error(`Directory not found: ${cli.dir}`);
    }
    const videos = fs
      .readdirSync(cli.dir)
      .filter((f) => VIDEO_EXTS.has(path.extname(f).toLowerCase()))
      .sort();
    if (videos.length === 0) {
      console.log(`No video files found in ${cli.dir}`);
      return;
    }
    for (const v of videos) {
      buildOneAnimation(ffmpegBin, path.join(cli.dir, v), cli);
    }
  } else if (cli.input) {
    buildOneAnimation(ffmpegBin, cli.input, cli);
  }

  rebuildAnimationsIndex();
}

main();
