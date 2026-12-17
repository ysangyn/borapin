import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import pkg from './package.json' with { type: 'json' };

// 이 빌드의 커밋 번호 (CI는 GITHUB_SHA, 내 컴퓨터는 git, 둘 다 없으면 dev)
const COMMIT = (() => {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 7);
  try {
    return execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return 'dev';
  }
})();
const require = createRequire(import.meta.url);
const BUILT_AT = new Date().toISOString();

/** 배포 확인용: index.html에 버전 표시, /version.json 만들기 */
function versionStamp(): Plugin {
  return {
    name: 'borapin-version',
    transformIndexHtml: () => [{ tag: 'meta', attrs: { name: 'borapin-version', content: `${pkg.version}+${COMMIT}` }, injectTo: 'head' }],
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version: pkg.version, commit: COMMIT, builtAt: BUILT_AT }) + '\n' });
    },
  };
}

/** @fontsource CSS에서 woff(옛 형식) 대체 소스를 뺀다: woff2만으로 충분하고, 빌드 산출물 180개·1.5MB를 줄인다 */
const dropWoff = () => ({
  name: 'drop-woff-fallback',
  enforce: 'pre' as const,
  transform(code: string, id: string) {
    if (!id.includes('@fontsource') || !id.endsWith('.css')) return null;
    return { code: code.replace(/,\s*url\([^)]*\.woff\)\s*format\(['"]woff['"]\)/g, ''), map: null };
  },
});

/** PDF 읽기용 pdf.js 글자표(CJK cmap)를 /pdfjs/cmaps/에 둔다 — 한글·중국어·일본어 PDF가 쓸 때만 받는다(미리 받기에서 뺌) */
function pdfCmaps(): Plugin {
  return {
    name: 'borapin-pdf-cmaps',
    generateBundle() {
      const dir = path.join(path.dirname(require.resolve('pdfjs-dist/package.json')), 'cmaps');
      for (const f of fs.readdirSync(dir)) if (f.endsWith('.bcmap')) this.emitFile({ type: 'asset', fileName: `pdfjs/cmaps/${f}`, source: fs.readFileSync(path.join(dir, f)) });
    },
  };
}

export default defineConfig({
  plugins: [dropWoff(), 
    react(),
    versionStamp(),
    pdfCmaps(),
    // 앱처럼 설치·오프라인: 화면과 지도 경계는 기기에 저장, 사진은 한 번 본 것만 저장
    VitePWA({
      // 새 버전은 UpdateWatcher가 받는다 (쓰던 내용이 있으면 저장할 때까지 기다림)
      registerType: 'prompt',
      injectRegister: false,
      manifest: false, // public/manifest.webmanifest를 그대로 쓴다 (공유 대상 포함)
      workbox: {
        globPatterns: ['**/*.{js,mjs,css,html,svg,png}', 'art/bora-rest.webp'],
        // 설치용 큰 아이콘은 설치할 때 브라우저가 따로 받는다
        // 처음 열 때 화면과 받기 경쟁하지 않게: 가끔 쓰는 큰 조각(엑셀·사진 넘기기)과 지도 경계(화면이 이미 받음)는 쓸 때 저장
        globIgnores: ['icons/bora-512.png', 'icons/bora-maskable-512.png', 'assets/write-excel-file-*.js', 'assets/tour-*.js', 'assets/trend-*.js', 'assets/photoswipe*.js', 'assets/photoswipe*.css', 'assets/pdf*.js', 'assets/pdf*.mjs', 'pdfjs/**'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/__/, /^\/psalm/],
        runtimeCaching: [
          {
            // 지도 경계: 한 번 받으면 기기에 두고, 뒤에서 새것이 있나 본다
            urlPattern: ({ url }) => url.pathname.endsWith('.topojson'),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'geo', expiration: { maxEntries: 4 } },
          },
          {
            // 동네(구·동) 경계: 지역 한 장을 연 지역만 받아 둔다
            urlPattern: ({ url }) => url.pathname.startsWith('/data/dong/'),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'dong', expiration: { maxEntries: 30 } },
          },
          {
            // 미리 저장하지 않은 앱 조각(이름에 해시가 있어 바뀌지 않음)
            urlPattern: ({ url }) => url.pathname.startsWith('/assets/'),
            handler: 'CacheFirst',
            options: { cacheName: 'chunks', expiration: { maxEntries: 40, maxAgeSeconds: 60 * 60 * 24 * 60 } },
          },
          {
            // 글꼴은 쓰는 글자 묶음만 그때그때 받아 저장
            urlPattern: ({ url }) => url.pathname.endsWith('.woff2'),
            handler: 'CacheFirst',
            options: { cacheName: 'fonts-local', expiration: { maxEntries: 120, maxAgeSeconds: 60 * 60 * 24 * 365 } },
          },
          {
            // 꾸밈 사진·그림: 한 번 본 것만 저장 (영상은 브라우저 캐시에 맡긴다)
            urlPattern: ({ url }) => /^\/(media|art)\/.+\.webp$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'scenery', expiration: { maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 * 30 } },
          },
          {
            // 지역 축제: 있는 걸 먼저 보여 주고 뒤에서 새로 받는다
            urlPattern: ({ url }) => url.pathname === '/data/festivals.json',
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'festivals', expiration: { maxEntries: 2 } },
          },
          {
            // 외교부·환율 자료: 번들 밖(/data)에서 받아 매일 바뀌어도 새 서비스워커가 생기지 않는다
            urlPattern: ({ url }) => url.pathname === '/data/abroad.json',
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'abroad', expiration: { maxEntries: 2 } },
          },
          {
            urlPattern: ({ url }) => url.hostname === 'cdn.jsdelivr.net',
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'fonts', expiration: { maxEntries: 120 } },
          },
        ],
      },
    }),
  ],
  define: { __APP_VERSION__: JSON.stringify(pkg.version), __COMMIT__: JSON.stringify(COMMIT) },
  server: { port: 5173, host: true },
  // 글꼴 조각은 작아도 CSS에 넣지 않는다 (쓰는 글자 조각만 받게). 그 밖의 작은 그림은 그대로 인라인
  build: { chunkSizeWarningLimit: 1500, assetsInlineLimit: (file) => (/\.(woff2?|ttf)$/.test(file) ? false : undefined) },
});
