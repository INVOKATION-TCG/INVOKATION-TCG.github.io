import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import preact from '@preact/preset-vite';
import { defineConfig, type Plugin } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ASSETS_DIR = path.resolve(__dirname, '../../assets');

function collectAssetFiles(extFilters: string[]): Map<string, string> {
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
  walk(REPO_ASSETS_DIR);
  return map;
}

function invokationAssetsPlugin(): Plugin {
  let imageMap = new Map<string, string>();
  let audioMap = new Map<string, string>();

  return {
    name: 'invokation-assets-plugin',
    buildStart() {
      imageMap = collectAssetFiles(['.webp', '.png']);
      audioMap = collectAssetFiles(['.mp3', '.wav']);
    },
    configureServer(server) {
      imageMap = collectAssetFiles(['.webp', '.png']);
      audioMap = collectAssetFiles(['.mp3', '.wav']);
      server.middlewares.use('/assets/cards', (req, res, next) => {
        const cleanUrl = decodeURIComponent((req.url ?? '/').split('?')[0] ?? '/').replace(/^\/+/, '');
        let filePath = imageMap.get(cleanUrl);
        if (!filePath || !fs.existsSync(filePath)) {
          imageMap = collectAssetFiles(['.webp', '.png']);
          filePath = imageMap.get(cleanUrl);
        }
        if (!filePath || !fs.existsSync(filePath)) {
          next();
          return;
        }
        res.setHeader(
          'Content-Type',
          cleanUrl.toLowerCase().endsWith('.webp') ? 'image/webp' : 'image/png'
        );
        fs.createReadStream(filePath).pipe(res);
      });
      server.middlewares.use('/assets/audio', (req, res, next) => {
        const cleanUrl = decodeURIComponent((req.url ?? '/').split('?')[0] ?? '/').replace(/^\/+/, '');
        let filePath = audioMap.get(cleanUrl);
        if (!filePath || !fs.existsSync(filePath)) {
          audioMap = collectAssetFiles(['.mp3', '.wav']);
          filePath = audioMap.get(cleanUrl);
        }
        if (!filePath || !fs.existsSync(filePath)) {
          next();
          return;
        }
        res.setHeader(
          'Content-Type',
          cleanUrl.toLowerCase().endsWith('.mp3') ? 'audio/mpeg' : 'audio/wav'
        );
        fs.createReadStream(filePath).pipe(res);
      });
    },
    writeBundle(options) {
      const outDir = options.dir ?? path.resolve(__dirname, 'dist');
      const cardsDir = path.join(outDir, 'assets', 'cards');
      const audioDir = path.join(outDir, 'assets', 'audio');
      fs.mkdirSync(cardsDir, { recursive: true });
      fs.mkdirSync(audioDir, { recursive: true });
      for (const [name, src] of imageMap.entries()) {
        fs.copyFileSync(src, path.join(cardsDir, name));
      }
      for (const [name, src] of audioMap.entries()) {
        fs.copyFileSync(src, path.join(audioDir, name));
      }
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
