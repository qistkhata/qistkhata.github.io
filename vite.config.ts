import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    base: '/',
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'prompt',
        filename: 'sw.js',
        scope: '/',
        includeAssets: [
          'icons/favicon-32.png',
          'icons/icon-192.png',
          'icons/icon-512.png',
          'icons/apple-touch-icon-180.png',
          'icons/icon-maskable-512.png',
        ],
        manifest: {
          id: '/',
          name: 'قسط کھاتہ — Qist Khata',
          short_name: 'قسط کھاتہ',
          description: 'آف لائن اقساط کاروبار مینیجر — گاہک، اقساط، وصولی اور محفوظ گوگل ڈرائیو بیک اپ۔',
          theme_color: '#1F4E8C',
          background_color: '#1F4E8C',
          display: 'standalone',
          orientation: 'portrait',
          dir: 'rtl',
          lang: 'ur',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/icons/icon-192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/icons/icon-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/icons/icon-maskable-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          cacheId: 'qist-khata-v2',
          globPatterns: ['**/*.{js,mjs,css,html,ico,png,svg,woff2}'],
          globIgnores: ['icons/source-1024.png', 'assets/aistudio/**'],
          maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
          cleanupOutdatedCaches: true,
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//, /^\/\.well-known\//],
        },
        devOptions: {
          enabled: false,
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." still resolve in production builds. Do not remove.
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
      // Rewrites the Nastaliq font preload & splash @font-face URL in index.html
      // to the exact hashed woff2 asset emitted by Vite so zero duplicate font files are shipped.
      {
        name: 'preload-nastaliq-font',
        transformIndexHtml: {
          order: 'post',
          handler(html, ctx) {
            if (!ctx.bundle) return html;
            const fontAsset = Object.values(ctx.bundle).find(
              (item) =>
                item.type === 'asset' &&
                item.fileName.includes('noto-nastaliq-urdu-arabic-700-normal') &&
                item.fileName.endsWith('.woff2')
            );
            if (!fontAsset) return html;
            return html.replaceAll(
              '/node_modules/@fontsource/noto-nastaliq-urdu/files/noto-nastaliq-urdu-arabic-700-normal.woff2',
              `/${fontAsset.fileName}`
            );
          },
        },
      },
      // Guard against Vite 8 @vite/client crashing with
      // "TypeError: Cannot read properties of undefined (reading 'send')"
      // when HMR/WebSocket is disabled in the dev environment.
      ...(process.env.DISABLE_HMR === 'true'
        ? [
            {
              name: 'disable-vite-client-ws-when-hmr-off',
              apply: 'serve' as const,
              transform(code: string, id: string) {
                if (
                  !id.includes('@vite/client') &&
                  !id.replace(/\\/g, '/').endsWith('/vite/dist/client/client.mjs')
                ) {
                  return null;
                }
                const patched = code
                  .replace(
                    'ws.send(JSON.stringify(data));',
                    'if (ws && ws.readyState === ws.OPEN) ws.send(JSON.stringify(data));'
                  )
                  .replace(
                    'else throw new SendBeforeConnectError("send was called before connect");',
                    'else return;'
                  )
                  .replace(
                    'transport.connect(createHMRHandler(handleMessage));',
                    '/* HMR disabled: skip WebSocket connect */'
                  );
                return patched === code ? null : {code: patched, map: null};
              },
            },
          ]
        : []),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      ws: process.env.DISABLE_HMR === 'true' ? false : undefined,
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
