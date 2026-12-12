import { createPinia } from 'pinia'
import { createApp } from 'vue'
import { registerSW } from 'virtual:pwa-register'
import App from './App.vue'
import { runRecurring } from './db/recurring'
import { ensureSeed } from './db/seed'
import { router } from './router'
import './styles/base.css'

async function start() {
  await ensureSeed()

  // 開發時用 ?demo 載入示範資料（正式版唔會包含）
  if (import.meta.env.DEV && new URLSearchParams(location.search).has('demo')) {
    const { loadDemoData } = await import('./dev/demo')
    await loadDemoData()
  }

  // 定期項目：補返到今日為止未入數嘅期數
  await runRecurring()

  // 請瀏覽器唔好自動清走本機資料（裝咗落主畫面嘅 PWA 通常會批准）
  void navigator.storage?.persist?.().catch(() => false)

  createApp(App).use(createPinia()).use(router).mount('#app')

  // 離線快取；有新版本時自動更新
  registerSW({ immediate: true })
}

void start()
