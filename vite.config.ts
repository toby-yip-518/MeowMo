import { readFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, URL } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

export default defineConfig({
  // 用相對路徑，部署去 GitHub Pages 任何子路徑都得
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  // 專案喺 OneDrive 入面；Vite 嘅快取放出去，避免 OneDrive 同步時鎖住檔案
  cacheDir: path.join(os.tmpdir(), 'meowmo-vite-cache'),
  plugins: [
    vue(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.png', 'licenses/*.txt'],
      manifest: {
        name: 'MeowMo',
        short_name: 'MeowMo',
        description: '記錄每日食咗乜同收支',
        lang: 'zh-HK',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#07081A',
        background_color: '#07081A',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,png,svg,txt}'],
      },
    }),
  ],
  build: {
    // ExcelJS 大約 0.9MB，只喺匯出 Excel 時先載入
    chunkSizeWarningLimit: 1000,
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
