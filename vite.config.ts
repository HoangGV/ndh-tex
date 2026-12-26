import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, process.cwd(), '');
  const siteUrl = (env.VITE_SITE_URL || '').replace(/\/+$/, '');
  const ogImageUrl = siteUrl ? `${siteUrl}/ndh-tex.webp` : '/ndh-tex.webp';
  const resolvedSiteUrl = siteUrl || '/';

  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'icon-ndh-tex.webp',
          'ndh-tex.webp',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
          'changelog.json',
          'templates/ndhtex.sty',
          'texmf/ex_test.sty',
          'workers/busytex-bridge.worker.js',
        ],
        manifest: {
          id: '/',
          name: 'NDH τex — Trình soạn thảo LaTeX trực tuyến',
          short_name: 'NDH τex',
          description:
            'Trình soạn thảo LaTeX miễn phí chạy trên trình duyệt dành cho giáo viên Việt Nam (Vật lí, Công nghệ). Không cần cài đặt phần mềm.',
          lang: 'vi',
          theme_color: '#4168e1',
          background_color: '#ffffff',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          categories: ['education', 'productivity', 'utilities'],
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,webp,svg,sty,tex,json,woff,woff2}'],
          navigateFallbackDenylist: [/^\/workers\//, /^\/templates\//, /^\/texmf\//],
          runtimeCaching: [
            {
              urlPattern: /\/changelog\.json$/i,
              handler: 'NetworkFirst',
              options: {
                cacheName: 'ndh-tex-changelog-cache',
                networkTimeoutSeconds: 4,
                expiration: {
                  maxEntries: 2,
                  maxAgeSeconds: 60 * 60 * 24 * 7,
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
          enabled: true,
          type: 'module',
        },
      }),
      {
        name: 'inject-site-meta-urls',
        transformIndexHtml(html: string): string {
          return html
            .replaceAll('__OG_IMAGE_URL__', ogImageUrl)
            .replaceAll('__SITE_URL__', resolvedSiteUrl);
        },
      },
      // Copies src/assets into dist/ so root-relative URLs still resolve
      // in production builds.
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
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
      exclude: ['texlyre-busytex'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
