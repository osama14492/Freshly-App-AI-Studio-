import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  const rawBase = process.env.VITE_BASE_PATH?.trim() || '/';
  const withLeading = rawBase.startsWith('/') ? rawBase : `/${rawBase}`;
  const normalizedBase = withLeading.endsWith('/') ? withLeading : `${withLeading}/`;

  const adminManifestPath = path.resolve(__dirname, 'public/manifests/admin.webmanifest');

  return {
    base: normalizedBase,
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'favicon.ico',
          'favicon.png',
          'lcj-drinks-logo.png',
          'icon.svg',
          'apple-touch-icon.png',
          'sw-notifications.js',
          'manifests/admin.webmanifest',
          'icons/customer-180x180.png',
          'icons/customer-192x192.png',
          'icons/customer-512x512.png',
          'icons/customer-maskable-512x512.png',
          'icons/admin-180x180.png',
          'icons/admin-192x192.png',
          'icons/admin-512x512.png',
          'icons/admin-maskable-512x512.png',
        ],
        // Keep manifest: false so ONLY admin.html and admin-app.html link admin.webmanifest; customer index.html stays an instant web page
        manifest: false,
        injectManifest: undefined,
        workbox: {
          cacheId: 'lcj-drinks-menu-v1',
          cleanupOutdatedCaches: true,
          skipWaiting: true,
          clientsClaim: true,
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          navigateFallback: `${normalizedBase}index.html`,
          navigateFallbackDenylist: [/^\/__/, /^\/api/, /^\/admin(?:-app)?(?:\/|$|\?)/],
          importScripts: [`${normalizedBase}sw-notifications.js`],
          globPatterns: ['**/*.{js,css,html,ico,png,svg,jpg,webp,woff,woff2,webmanifest}'],
          globIgnores: [
            '**/assets/aistudio/**',
            'assets/aistudio/**',
            '**/freshly-images/**',
            'freshly-images/**',
          ],
          runtimeCaching: [
            {
              urlPattern: /\/freshly-images\/.*\.(?:webp|png|jpg|jpeg)(?:\?.*)?$/i,
              handler: 'NetworkFirst',
              options: {
                cacheName: 'lcj-drinks-images-v1',
                networkTimeoutSeconds: 4,
                expiration: {
                  maxEntries: 220,
                  maxAgeSeconds: 60 * 60 * 24 * 14,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          // Always disable vite-plugin-pwa's dev SW injector to prevent stale Workbox caches
          // and `import.meta.hot.send` crashes inside AI Studio preview iframes.
          enabled: false,
          type: 'module',
        },
      }),
      // Serve manifests in dev and purge any previously cached dev-sw.js registrations.
      {
        name: 'serve-manifest-and-purge-dev-sw',
        apply: 'serve',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            const urlPath = (req.url || '').split('?')[0];
            if (urlPath === '/manifests/admin.webmanifest') {
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/manifest+json');
              if (fs.existsSync(adminManifestPath)) {
                res.end(fs.readFileSync(adminManifestPath, 'utf8'));
              } else {
                res.statusCode = 404;
                res.end('{}');
              }
              return;
            }
            if (urlPath.startsWith('/dev-sw.js') || urlPath.startsWith('/sw.js')) {
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/javascript');
              res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
              res.setHeader('Service-Worker-Allowed', '/');
              res.end(
                "self.addEventListener('install', () => { self.skipWaiting(); });\n" +
                  "self.addEventListener('activate', (event) => {\n" +
                  "  event.waitUntil((async () => {\n" +
                  "    try { const ks = await caches.keys(); await Promise.all(ks.map((k) => caches.delete(k))); } catch {}\n" +
                  "    await self.registration.unregister();\n" +
                  "  })());\n" +
                  "});"
              );
              return;
            }
            next();
          });
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      sourcemap: false,
      chunkSizeWarningLimit: 900,
      rolldownOptions: {
        input: {
          main: path.resolve(__dirname, 'index.html'),
          admin: path.resolve(__dirname, 'admin.html'),
          adminApp: path.resolve(__dirname, 'admin-app.html'),
        },
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/firebase') || id.includes('node_modules/@firebase')) {
              return 'vendor-firebase';
            }
            if (
              id.includes('node_modules/react') ||
              id.includes('node_modules/react-dom') ||
              id.includes('node_modules/lucide-react') ||
              id.includes('node_modules/qrcode.react')
            ) {
              return 'vendor-ui';
            }
            return undefined;
          },
        },
      },
    },
    server: {
      allowedHosts: true,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
