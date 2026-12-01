import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import preact from '@preact/preset-vite';
import { defineConfig, type Plugin } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ASSETS_DIR = path.resolve(__dirname, '../../assets');

function collectPngFiles(): Map<string, string> {
  const map = new Map<string, string>();
  const walk = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.toLowerCase().endsWith('.png')) {
        map.set(entry.name, full);
      }
    }
  };
  walk(REPO_ASSETS_DIR);
  return map;
}

function invokationAssetsPlugin(): Plugin {
  let pngMap = new Map<string, string>();

  return {
    name: 'invokation-assets-plugin',
    buildStart() {
      pngMap = collectPngFiles();
    },
    configureServer(server) {
      pngMap = collectPngFiles();
      server.middlewares.use('/assets/cards', (req, res, next) => {
        const cleanUrl = decodeURIComponent((req.url ?? '/').split('?')[0] ?? '/').replace(/^\/+/, '');
        let filePath = pngMap.get(cleanUrl);
        if (!filePath || !fs.existsSync(filePath)) {
          pngMap = collectPngFiles();
          filePath = pngMap.get(cleanUrl);
        }
        if (!filePath || !fs.existsSync(filePath)) {
          next();
          return;
        }
        res.setHeader('Content-Type', 'image/png');
        fs.createReadStream(filePath).pipe(res);
      });
    },
    writeBundle(options) {
      const outDir = options.dir ?? path.resolve(__dirname, 'dist');
      const targetDir = path.join(outDir, 'assets', 'cards');
      fs.mkdirSync(targetDir, { recursive: true });
      for (const [name, src] of pngMap.entries()) {
        fs.copyFileSync(src, path.join(targetDir, name));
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
