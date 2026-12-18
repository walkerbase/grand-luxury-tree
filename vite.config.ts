import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const ROOT_DIR = fileURLToPath(new URL('.', import.meta.url));
const MEDIAPIPE_WASM_DIR = path.resolve(ROOT_DIR, 'node_modules/@mediapipe/tasks-vision/wasm');
const MEDIAPIPE_WASM_FILES = ['vision_wasm_internal.js', 'vision_wasm_internal.wasm'];

function mediapipeLocalWasmPlugin(): Plugin {
  return {
    name: 'mediapipe-local-wasm',
    configureServer(server) {
      server.middlewares.use('/mediapipe/wasm', (req, res, next) => {
        const cleanPath = (req.url ?? '').split('?')[0].replace(/^\/+/, '');
        if (!MEDIAPIPE_WASM_FILES.includes(cleanPath)) {
          next();
          return;
        }
        const filePath = path.join(MEDIAPIPE_WASM_DIR, cleanPath);
        if (!fs.existsSync(filePath)) {
          next();
          return;
        }
        res.setHeader(
          'Content-Type',
          cleanPath.endsWith('.wasm') ? 'application/wasm' : 'application/javascript'
        );
        fs.createReadStream(filePath).pipe(res);
      });
    },
    writeBundle(options) {
      const outDir = options.dir ?? path.resolve(ROOT_DIR, 'dist');
      const targetDir = path.join(outDir, 'mediapipe', 'wasm');
      fs.mkdirSync(targetDir, { recursive: true });
      for (const file of MEDIAPIPE_WASM_FILES) {
        const src = path.join(MEDIAPIPE_WASM_DIR, file);
        if (fs.existsSync(src)) {
          fs.copyFileSync(src, path.join(targetDir, file));
        }
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), mediapipeLocalWasmPlugin()],
});
