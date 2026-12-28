import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const STAGING_BOOKS_URL_PREFIX = '/__staging/books/';

const MIME_TYPES: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
};

function createStagingBooksMiddleware(stagingRoot: string) {
  return (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const rawUrl = req.url ?? '';
    if (!rawUrl.startsWith(STAGING_BOOKS_URL_PREFIX)) {
      next();
      return;
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.statusCode = 405;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.end('Method Not Allowed');
      return;
    }

    const pathname = rawUrl.split('?')[0] ?? '';
    let relativePath: string;
    try {
      relativePath = decodeURIComponent(pathname.slice(STAGING_BOOKS_URL_PREFIX.length));
    } catch {
      res.statusCode = 400;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.end('Bad Request');
      return;
    }

    const resolved = path.resolve(stagingRoot, relativePath);
    if (!resolved.startsWith(stagingRoot + path.sep)) {
      res.statusCode = 403;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.end('Forbidden');
      return;
    }

    try {
      const stat = fs.statSync(resolved);
      if (!stat.isFile()) {
        res.statusCode = 404;
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.end('Not Found');
        return;
      }

      const ext = path.extname(resolved).toLowerCase();
      res.statusCode = 200;
      res.setHeader('Content-Type', MIME_TYPES[ext] ?? 'application/octet-stream');
      res.setHeader('Content-Length', String(stat.size));
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');

      if (req.method === 'HEAD') {
        res.end();
        return;
      }

      fs.createReadStream(resolved).pipe(res);
    } catch {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.end('Not Found');
    }
  };
}

function stagingBooksMiddlewarePlugin(enabled: boolean): Plugin {
  const stagingRoot = path.resolve(process.cwd(), 'staging/books');
  return {
    name: 'levelup-staging-books',
    configureServer(server) {
      if (!enabled) return;
      server.middlewares.use(createStagingBooksMiddleware(stagingRoot));
    },
    configurePreviewServer(server) {
      if (!enabled) return;
      server.middlewares.use(createStagingBooksMiddleware(stagingRoot));
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const stagingEnabled =
    env.VITE_ENABLE_STAGING_BOOKS === 'true' || process.env.VITE_ENABLE_STAGING_BOOKS === 'true';

  return {
    base: '/',
    define: {
      __LEVELUP_STAGING_BOOKS__: JSON.stringify(stagingEnabled),
    },
    resolve: stagingEnabled
      ? undefined
      : {
          alias: [
            {
              find: /^\.\/stagingRegistry$/,
              replacement: path.resolve(process.cwd(), 'src/data/stagingRegistry.empty.ts'),
            },
          ],
        },
    plugins: [react(), tailwindcss(), stagingBooksMiddlewarePlugin(stagingEnabled)],
    build: {
      outDir: 'dist',
      sourcemap: false,
      chunkSizeWarningLimit: 1500,
    },
    server: {
      port: 3000,
      host: '0.0.0.0',
      hmr: false,
    },
    preview: {
      port: 3000,
      host: '0.0.0.0',
    },
  };
});
