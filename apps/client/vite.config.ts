import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import preact from '@preact/preset-vite';
import { defineConfig, type Plugin } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ASSETS_DIR = path.resolve(__dirname, '../../assets');

function collectAssetFilesFromDirs(dirs: string[], extFilters: string[]): Map<string, string> {
  const map = new Map<string, string>();
  const walk = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (extFilters.some((ext) => entry.name.toLowerCase().endsWith(ext))) {
        map.set(entry.name, full);
      }
    }
  };
  for (const dir of dirs) {
    walk(dir);
  }
  return map;
}

const CARD_AND_UI_DIRS = [
  'Gladiator_s Heart Deck',
  'Mage_s Wisdom Deck',
  'Amazonica Force Deck',
  'Guardians of the Duat & Heka',
  'School of the Silent Mirror',
  'The Strategy - Corporate Tech',
  'ui'
];

function collectRelativeAssetFiles(dir: string, extFilters: string[]): Map<string, string> {
  const map = new Map<string, string>();
  const walk = (currentDir: string) => {
    if (!fs.existsSync(currentDir)) return;
    for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
      const full = path.join(currentDir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (extFilters.some((ext) => entry.name.toLowerCase().endsWith(ext))) {
        const rel = path.relative(dir, full).split(path.sep).join('/');
        map.set(rel, full);
      }
    }
  };
  walk(dir);
  return map;
}

function collectAllMaps() {
  const cardDirs = CARD_AND_UI_DIRS.map((d) => path.join(REPO_ASSETS_DIR, d));
  return {
    cardImageMap: collectAssetFilesFromDirs(cardDirs, ['.webp', '.png']),
    avatarImageMap: collectAssetFilesFromDirs([path.join(REPO_ASSETS_DIR, 'avatars')], ['.webp', '.png']),
    stageImageMap: collectAssetFilesFromDirs([path.join(REPO_ASSETS_DIR, 'Stages')], ['.webp', '.png']),
    characterImageMap: collectAssetFilesFromDirs([path.join(REPO_ASSETS_DIR, 'characters')], ['.webp', '.png']),
    animationMap: collectRelativeAssetFiles(path.join(REPO_ASSETS_DIR, 'animations'), ['.webp', '.json']),
    audioMap: collectAssetFilesFromDirs([path.join(REPO_ASSETS_DIR, 'audio')], ['.mp3', '.wav'])
  };
}

function serveStaticMap(
  reqUrl: string | undefined,
  res: import('node:http').ServerResponse,
  next: () => void,
  getMap: () => Map<string, string>,
  refreshMap: () => Map<string, string>,
  contentTypes: Record<string, string>
) {
  const cleanUrl = decodeURIComponent((reqUrl ?? '/').split('?')[0] ?? '/').replace(/^\/+/, '');
  let map = getMap();
  let filePath = map.get(cleanUrl);
  if (!filePath || !fs.existsSync(filePath)) {
    map = refreshMap();
    filePath = map.get(cleanUrl);
  }
  if (!filePath || !fs.existsSync(filePath)) {
    next();
    return;
  }
  const ext = path.extname(cleanUrl).toLowerCase();
  res.setHeader('Content-Type', contentTypes[ext] ?? 'application/octet-stream');
  fs.createReadStream(filePath).pipe(res);
}

function copyAssetMap(outDir: string, subDir: string, assetMap: Map<string, string>) {
  const targetDir = path.join(outDir, 'assets', subDir);
  fs.mkdirSync(targetDir, { recursive: true });
  for (const [name, src] of assetMap.entries()) {
    const destPath = path.join(targetDir, ...name.split('/'));
    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    fs.copyFileSync(src, destPath);
  }
}

function invokationAssetsPlugin(): Plugin {
  let maps = collectAllMaps();

  return {
    name: 'invokation-assets-plugin',
    buildStart() {
      maps = collectAllMaps();
    },
    configureServer(server) {
      maps = collectAllMaps();
      const imageContentTypes = { '.webp': 'image/webp', '.png': 'image/png' };
      const animationContentTypes = { '.webp': 'image/webp', '.json': 'application/json; charset=utf-8' };
      const audioContentTypes = { '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };

      server.middlewares.use('/assets/cards', (req, res, next) => {
        serveStaticMap(
          req.url,
          res,
          next,
          () => maps.cardImageMap,
          () => {
            maps = collectAllMaps();
            return maps.cardImageMap;
          },
          imageContentTypes
        );
      });
      server.middlewares.use('/assets/avatars', (req, res, next) => {
        serveStaticMap(
          req.url,
          res,
          next,
          () => maps.avatarImageMap,
          () => {
            maps = collectAllMaps();
            return maps.avatarImageMap;
          },
          imageContentTypes
        );
      });
      server.middlewares.use('/assets/stages', (req, res, next) => {
        serveStaticMap(
          req.url,
          res,
          next,
          () => maps.stageImageMap,
          () => {
            maps = collectAllMaps();
            return maps.stageImageMap;
          },
          imageContentTypes
        );
      });
      server.middlewares.use('/assets/characters', (req, res, next) => {
        serveStaticMap(
          req.url,
          res,
          next,
          () => maps.characterImageMap,
          () => {
            maps = collectAllMaps();
            return maps.characterImageMap;
          },
          imageContentTypes
        );
      });
      server.middlewares.use('/assets/animations', (req, res, next) => {
        serveStaticMap(
          req.url,
          res,
          next,
          () => maps.animationMap,
          () => {
            maps = collectAllMaps();
            return maps.animationMap;
          },
          animationContentTypes
        );
      });
      server.middlewares.use('/assets/audio', (req, res, next) => {
        serveStaticMap(
          req.url,
          res,
          next,
          () => maps.audioMap,
          () => {
            maps = collectAllMaps();
            return maps.audioMap;
          },
          audioContentTypes
        );
      });
    },
    writeBundle(options) {
      const outDir = options.dir ?? path.resolve(__dirname, 'dist');
      copyAssetMap(outDir, 'cards', maps.cardImageMap);
      copyAssetMap(outDir, 'avatars', maps.avatarImageMap);
      copyAssetMap(outDir, 'stages', maps.stageImageMap);
      copyAssetMap(outDir, 'characters', maps.characterImageMap);
      copyAssetMap(outDir, 'animations', maps.animationMap);
      copyAssetMap(outDir, 'audio', maps.audioMap);
    }
  };
}

export default defineConfig({
  plugins: [preact(), invokationAssetsPlugin()],
  server: {
    port: 5173,
    host: true
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true
  }
});
