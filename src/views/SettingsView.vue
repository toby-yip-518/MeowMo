<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useLiveQuery } from '@/composables/useLiveQuery'
import { isFxAuto, lastRatesDate, runFx, setFxAuto } from '@/db/fx'
import { formatDateLabel } from '@/domain/dates'

const version = __APP_VERSION__

const fxAuto = ref(true)
const fxBusy = ref(false)
const lastFx = useLiveQuery(() => lastRatesDate(), undefined as string | undefined)

onMounted(async () => {
  fxAuto.value = await isFxAuto()
})

async function toggleFx(on: boolean) {
  fxAuto.value = on
  await setFxAuto(on)
  if (on) void runFx()
}

async function updateFx() {
  fxBusy.value = true
  await runFx()
  fxBusy.value = false
}
</script>

<template>
  <main class="page">
    <h1 class="px-24 page-title">設定</h1>

    <section class="section" aria-labelledby="h-money">
      <h2 id="h-money" class="px-12 muted">記帳</h2>
      <ul class="list">
        <li>
          <RouterLink to="/settings/categories" class="list-row">
            <span class="list-main">
              <span class="list-title">類別</span>
              <span class="list-sub">新增、改名、排序、刪除，設定邊啲算食物相關</span>
            </span>
            <span class="px-12 muted" aria-hidden="true">›</span>
          </RouterLink>
        </li>
        <li>
          <RouterLink to="/settings/payment-methods" class="list-row">
            <span class="list-main">
              <span class="list-title">付款方式</span>
              <span class="list-sub">預設五個，可以自己加</span>
            </span>
            <span class="px-12 muted" aria-hidden="true">›</span>
          </RouterLink>
        </li>
        <li>
          <RouterLink to="/settings/recurring" class="list-row">
            <span class="list-main">
              <span class="list-title">定期項目</span>
              <span class="list-sub">月費、薪水自動入數</span>
            </span>
            <span class="px-12 muted" aria-hidden="true">›</span>
          </RouterLink>
        </li>
      </ul>
    </section>

    <section class="section" aria-labelledby="h-data">
      <h2 id="h-data" class="px-12 muted">資料</h2>
      <ul class="list">
        <li>
          <RouterLink to="/settings/sync" class="list-row">
            <span class="list-main">
              <span class="list-title">同步檔：匯出／匯入</span>
              <span class="list-sub">加密檔案，喺手機同電腦之間同步</span>
            </span>
            <span class="px-12 muted" aria-hidden="true">›</span>
          </RouterLink>
        </li>
        <li>
          <div class="list-item fx-item">
            <label class="check">
              <input type="checkbox" :checked="fxAuto" @change="toggleFx(($event.target as HTMLInputElement).checked)" />
              自動更新匯率
            </label>
            <p class="small muted">
              記外幣時用。開 App 嗰陣每日最多攞一次匯率（只會送出日期同幣種）；熄咗就完全唔會上網，要自己輸入匯率。
            </p>
            <p class="small muted">最新匯率日期：{{ lastFx ? formatDateLabel(lastFx) : '未攞過' }}</p>
            <button v-if="fxAuto" type="button" class="btn btn-small" :disabled="fxBusy" @click="updateFx">
              {{ fxBusy ? '更新緊…' : '而家更新' }}
            </button>
          </div>
        </li>
        <li>
          <div class="list-row disabled">
            <span class="list-main">
              <span class="list-title">匯出 Excel</span>
              <span class="list-sub">餐飲、收支、定期項目</span>
            </span>
            <span class="tag">M7</span>
          </div>
        </li>
      </ul>
      <p class="small muted">標住 M7 嘅功能會喺之後嘅階段加入。</p>
    </section>

    <section class="section" aria-labelledby="h-about">
      <h2 id="h-about" class="px-12 muted">關於</h2>
      <div class="card card-pad about small">
        <p>MeowMo 版本 {{ version }}。所有資料只存喺呢部機。</p>
        <p class="muted">
          像素字型：Fusion Pixel Font（© 2022 TakWolf），以
          <a href="licenses/fusion-pixel-font-OFL.txt" target="_blank" rel="noopener">SIL Open Font License 1.1</a>
          授權。
        </p>
      </div>
    </section>
  </main>
</template>

<style scoped>
.disabled {
  opacity: 0.6;
}

.fx-item {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px 14px;
}

.about {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
</style>
