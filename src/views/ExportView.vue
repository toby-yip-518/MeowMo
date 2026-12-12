<script setup lang="ts">
import { computed, ref } from 'vue'
import { useGoBack } from '@/composables/useGoBack'
import { useLiveQuery } from '@/composables/useLiveQuery'
import { useToday } from '@/composables/useToday'
import { recordsBetween, type MealWithExpense } from '@/db/queries'
import { listRules } from '@/db/recurring'
import { formatDateLabel, isISODate } from '@/domain/dates'
import { RANGE_PRESETS, rangeFor, type RangePreset } from '@/domain/search'
import type { RecurringRule, Transaction } from '@/domain/types'
import { useCatalog } from '@/stores/catalog'

const goBack = useGoBack()
const today = useToday()
const catalog = useCatalog()

const preset = ref<RangePreset>('all')
const from = ref('')
const to = ref('')
const busy = ref(false)
const message = ref('')
const error = ref('')

const range = computed(() =>
  rangeFor(preset.value, today.value, {
    from: isISODate(from.value) ? from.value : undefined,
    to: isISODate(to.value) ? to.value : undefined,
  }),
)
const rangeKey = computed(() => `${range.value.from ?? ''}|${range.value.to ?? ''}`)
const records = useLiveQuery(
  () => recordsBetween(range.value.from, range.value.to),
  { meals: [], txs: [] } as { meals: MealWithExpense[]; txs: Transaction[] },
  rangeKey,
)
const rules = useLiveQuery(() => listRules(), [] as RecurringRule[])

const rangeText = computed(() => {
  const { from: f, to: t } = range.value
  if (!f && !t) return '全部日期'
  return `${f ? formatDateLabel(f) : '最早'} 至 ${t ? formatDateLabel(t) : '最近'}`
})

function fileName(): string {
  const stamp = today.value.replace(/-/g, '')
  const part = range.value.from || range.value.to ? `-${(range.value.from ?? '').replace(/-/g, '')}-${(range.value.to ?? '').replace(/-/g, '')}` : ''
  return `meowmo-${stamp}${part}.xlsx`
}

async function exportExcel() {
  busy.value = true
  error.value = ''
  message.value = ''
  try {
    const { buildWorkbook, workbookBlob } = await import('@/export/excel')
    const wb = await buildWorkbook(
      { meals: records.value.meals, txs: records.value.txs, rules: rules.value },
      {
        categoryName: (id) => catalog.categoryName(id),
        paymentMethodName: (id) => catalog.paymentMethodById.get(id)?.name,
        today: today.value,
      },
    )
    const blob = await workbookBlob(wb)
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = fileName()
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
    message.value = `已經下載「${a.download}」。`
  } catch (e) {
    error.value = e instanceof Error ? `整唔到 Excel：${e.message}` : '整唔到 Excel'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div>
    <header class="topbar">
      <button type="button" class="btn btn-ghost btn-small" @click="goBack">返回</button>
      <h1 class="topbar-title">匯出 Excel</h1>
      <span></span>
    </header>

    <main class="page page-editor">
      <p class="small muted">一個 .xlsx 檔，分三張表：餐飲、收支、定期項目。金額係數字，可以直接用 Excel 計。</p>

      <fieldset class="fs">
        <legend class="label">日期範圍</legend>
        <div class="chips">
          <button
            v-for="p in RANGE_PRESETS"
            :key="p.value"
            type="button"
            class="chip"
            :aria-pressed="preset === p.value"
            @click="preset = p.value"
          >
            {{ p.label }}
          </button>
        </div>
      </fieldset>

      <div v-if="preset === 'custom'" class="custom-range">
        <div class="field">
          <label class="label" for="export-from">由</label>
          <input id="export-from" v-model="from" class="input" type="date" />
        </div>
        <div class="field">
          <label class="label" for="export-to">至</label>
          <input id="export-to" v-model="to" class="input" type="date" />
        </div>
      </div>

      <section class="card card-pad summary" aria-live="polite">
        <p class="px-12">{{ rangeText }}</p>
        <p class="small muted">
          餐飲 {{ records.meals.length }} 筆・收支 {{ records.txs.length }} 筆・定期項目 {{ rules.length }} 個
        </p>
      </section>

      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <p v-if="message" class="small ok" role="status">{{ message }}</p>
      <button type="button" class="btn btn-primary btn-block" :disabled="busy" @click="exportExcel">
        {{ busy ? '整緊…' : '匯出 Excel' }}
      </button>
    </main>
  </div>
</template>

<style scoped>
.custom-range {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.summary {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ok {
  color: #7ee0b8;
}
</style>
