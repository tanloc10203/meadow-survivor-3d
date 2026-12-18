import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

function emitVersionJson() {
  return {
    name: 'emit-version-json',
    configureServer(server) {
      server.middlewares.use('/version.json', (_req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-store');
        res.end(JSON.stringify({ version: pkg.version }));
      });
    },
    writeBundle(options) {
      const outDir = options.dir || 'dist';
      mkdirSync(outDir, { recursive: true });
      writeFileSync(resolve(outDir, 'version.json'), JSON.stringify({ version: pkg.version }));
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [emitVersionJson()],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  server: {
    port: 5173,
    host: '127.0.0.1',
  },
  build: {
    target: 'esnext',
  },
});
