<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import BarChart from '@/components/BarChart.vue'
import CategoryDoughnut from '@/components/CategoryDoughnut.vue'
import { useLiveQuery } from '@/composables/useLiveQuery'
import { queryString, useQueryPatch } from '@/composables/useQueryPatch'
import { useToday } from '@/composables/useToday'
import { recordsBetween, type MealWithExpense } from '@/db/queries'
import { monthTitle, shiftMonth } from '@/domain/calendar'
import { addDays, formatDateLabel, isISODate } from '@/domain/dates'
import { formatMoney } from '@/domain/money'
import {
  categoryBreakdown,
  changeRatio,
  comparisonRanges,
  kcalRange,
  kcalSeries,
  kcalSummary,
  monthlyTotals,
  periodRange,
  totalsIn,
  type KcalView,
  type MoneyView,
} from '@/domain/stats'
import type { Transaction, TxType } from '@/domain/types'
import { useCatalog } from '@/stores/catalog'

const route = useRoute()
const patch = useQueryPatch()
const today = useToday()
const catalog = useCatalog()

const KCAL_VIEWS: { value: KcalView; label: string }[] = [
  { value: 'day', label: '每日' },
  { value: 'week', label: '每週' },
  { value: 'month', label: '每月' },
]
const MONEY_VIEWS: { value: MoneyView; label: string }[] = [
  { value: 'month', label: '月' },
  { value: 'year', label: '年' },
]

// 狀態放喺網址：?tab=money&mv=year&d=2026-12-12
const tab = computed(() => (route.query.tab === 'money' ? 'money' : 'kcal'))
const anchor = computed(() => {
  const d = queryString(route.query.d)
  return d && isISODate(d) ? d : today.value
})
const kcalView = computed<KcalView>(() => KCAL_VIEWS.find((v) => v.value === route.query.kv)?.value ?? 'day')
const moneyView = computed<MoneyView>(() => (route.query.mv === 'year' ? 'year' : 'month'))
const breakdownType = computed<TxType>(() => (route.query.bt === 'income' ? 'income' : 'expense'))

const kRange = computed(() => kcalRange(kcalView.value, anchor.value))
const period = computed(() => periodRange(moneyView.value, anchor.value))
const comparison = computed(() => comparisonRanges(moneyView.value, anchor.value, today.value))

const loadRange = computed(() =>
  tab.value === 'kcal' ? kRange.value : { from: comparison.value.previous.from, to: period.value.to },
)
const loadKey = computed(() => `${loadRange.value.from}|${loadRange.value.to}`)
const records = useLiveQuery(
  () => recordsBetween(loadRange.value.from, loadRange.value.to),
  { meals: [], txs: [] } as { meals: MealWithExpense[]; txs: Transaction[] },
  loadKey,
)

const fmtKcal = (n: number) => `${Math.round(n).toLocaleString('en-US')} kcal`
const fmtShortMoney = (n: number) => {
  const dollars = n / 100
  return dollars >= 10000 ? `$${(dollars / 1000).toFixed(0)}k` : `$${Math.round(dollars).toLocaleString('en-US')}`
}

// ---------- 導航 ----------

function go(direction: -1 | 1) {
  let next: string
  if (tab.value === 'money') next = shiftMonth(anchor.value, moneyView.value === 'month' ? direction : direction * 12)
  else if (kcalView.value === 'day') next = shiftMonth(anchor.value, direction)
  else if (kcalView.value === 'week') next = addDays(anchor.value, direction * 7 * 12)
  else next = shiftMonth(anchor.value, direction * 12)
  void patch({ d: next >= today.value ? undefined : next })
}

const canGoNext = computed(() => (tab.value === 'money' ? period.value.to : kRange.value.to) < today.value)

const title = computed(() => {
  if (tab.value === 'money') return moneyView.value === 'month' ? monthTitle(anchor.value) : `${anchor.value.slice(0, 4)}年`
  if (kcalView.value === 'day') return monthTitle(anchor.value)
  const { from, to } = kRange.value
  const short = (d: string) => `${Number(d.slice(5, 7))}月${Number(d.slice(8, 10))}日`
  return kcalView.value === 'week'
    ? `${short(from)} – ${short(to)}`
    : `${monthTitle(from)} – ${Number(to.slice(5, 7))}月`
})

// ---------- 卡路里 ----------

const series = computed(() => kcalSeries(kcalView.value, anchor.value, records.value.meals))
const kcalValues = computed(() => series.value.map((p) => (kcalView.value === 'day' ? p.total : p.avg)))
const kcalTitles = computed(() =>
  series.value.map((p) => {
    if (kcalView.value === 'day') return formatDateLabel(p.key)
    if (kcalView.value === 'week') return `${p.label} 嗰星期（${p.days} 日有記錄）`
    return `${p.label}（${p.days} 日有記錄）`
  }),
)
const kcalHighlight = computed(() => {
  if (kcalView.value === 'day') return series.value.findIndex((p) => p.key === today.value)
  return kRange.value.to >= today.value ? series.value.length - 1 : -1
})
const summary = computed(() => kcalSummary(records.value.meals, kRange.value))

// ---------- 收支 ----------

const totals = computed(() => totalsIn(records.value.txs, period.value))
const currentForCompare = computed(() => totalsIn(records.value.txs, comparison.value.current))
const previousForCompare = computed(() => totalsIn(records.value.txs, comparison.value.previous))
const compareLabel = computed(() => {
  const unit = moneyView.value === 'month' ? '上月' : '上年'
  return comparison.value.partial ? `比${unit}同期` : `比${unit}`
})

function change(kind: 'expense' | 'income') {
  const label = kind === 'expense' ? '支出' : '收入'
  const cur = currentForCompare.value[kind]
  const prev = previousForCompare.value[kind]
  if (cur === 0 && prev === 0) return `${label}：兩段時間都冇記錄`
  const ratio = changeRatio(cur, prev)
  if (ratio === null) return `${label}${compareLabel.value}：上一段冇記錄`
  const diff = cur - prev
  if (diff === 0) return `${label}${compareLabel.value}：一樣`
  return `${label}${compareLabel.value}${diff > 0 ? '多咗' : '少咗'} ${formatMoney(Math.abs(diff))}（${Math.abs(ratio * 100).toFixed(1)}%）`
}

const slices = computed(() =>
  categoryBreakdown(records.value.txs, breakdownType.value, period.value, (id) => catalog.categoryName(id)),
)
const sliceTotal = computed(() => slices.value.reduce((sum, s) => sum + s.amount, 0))

const months = computed(() => monthlyTotals(records.value.txs, anchor.value.slice(0, 4)))
const monthHighlight = computed(() =>
  anchor.value.slice(0, 4) === today.value.slice(0, 4) ? Number(today.value.slice(5, 7)) - 1 : -1,
)
</script>

<template>
  <main class="page">
    <h1 class="px-24 page-title">統計</h1>

    <div class="segmented" role="radiogroup" aria-label="統計內容">
      <button type="button" role="radio" :aria-checked="tab === 'kcal'" @click="patch({ tab: undefined, d: undefined })">
        卡路里
      </button>
      <button type="button" role="radio" :aria-checked="tab === 'money'" @click="patch({ tab: 'money', d: undefined })">
        收支
      </button>
    </div>

    <div class="chips" role="group" aria-label="時間單位">
      <template v-if="tab === 'kcal'">
        <button
          v-for="v in KCAL_VIEWS"
          :key="v.value"
          type="button"
          class="chip"
          :aria-pressed="kcalView === v.value"
          @click="patch({ kv: v.value === 'day' ? undefined : v.value, d: undefined })"
        >
          {{ v.label }}
        </button>
      </template>
      <template v-else>
        <button
          v-for="v in MONEY_VIEWS"
          :key="v.value"
          type="button"
          class="chip"
          :aria-pressed="moneyView === v.value"
          @click="patch({ mv: v.value === 'month' ? undefined : v.value, d: undefined })"
        >
          {{ v.label }}
        </button>
      </template>
    </div>

    <div class="nav">
      <button type="button" class="icon-btn" aria-label="之前" @click="go(-1)">◀</button>
      <h2 class="px-12 nav-title" aria-live="polite">{{ title }}</h2>
      <button type="button" class="icon-btn" aria-label="之後" :disabled="!canGoNext" @click="go(1)">▶</button>
    </div>

    <!-- 卡路里 -->
    <template v-if="tab === 'kcal'">
      <section class="card card-pad stat-tiles" aria-label="摘要">
        <div>
          <p class="small muted">平均每日</p>
          <p class="px-24 kcal">{{ summary.days ? summary.avg.toLocaleString('en-US') : '—' }}</p>
          <p class="small muted">kcal・{{ summary.days }} 日有記錄</p>
        </div>
        <div>
          <p class="small muted">最高一日</p>
          <p class="px-24">{{ summary.max ? summary.max.kcal.toLocaleString('en-US') : '—' }}</p>
          <p class="small muted">{{ summary.max ? formatDateLabel(summary.max.date) : '未有記錄' }}</p>
        </div>
      </section>

      <section class="card card-pad" aria-labelledby="h-kcal-chart">
        <h3 id="h-kcal-chart" class="px-12 chart-title">
          {{ kcalView === 'day' ? '每日卡路里' : '平均每日卡路里' }}
        </h3>
        <BarChart
          :labels="series.map((p) => p.label)"
          :values="kcalValues"
          :titles="kcalTitles"
          :highlight="kcalHighlight"
          :format="fmtKcal"
          :label="`${title}${kcalView === 'day' ? '每日' : '平均每日'}卡路里柱狀圖`"
          :headers="[kcalView === 'day' ? '日期' : '時段', '卡路里']"
        />
        <p v-if="kcalView !== 'day'" class="small muted">只計有記餐嘅日子。</p>
      </section>
    </template>

    <!-- 收支 -->
    <template v-else>
      <section class="card card-pad totals" aria-label="合計">
        <div class="total-main">
          <span class="small muted">支出</span>
          <span class="px-24">{{ formatMoney(totals.expense) }}</span>
        </div>
        <p class="small muted">{{ change('expense') }}</p>
        <div class="total-row">
          <span class="small muted">收入 <span class="px-12 income">{{ formatMoney(totals.income) }}</span></span>
          <span class="small muted">結餘 <span class="px-12">{{ formatMoney(totals.balance) }}</span></span>
        </div>
        <p class="small muted">{{ change('income') }}</p>
      </section>

      <section v-if="moneyView === 'year'" class="card card-pad" aria-labelledby="h-month-bars">
        <h3 id="h-month-bars" class="px-12 chart-title">每月支出</h3>
        <BarChart
          :labels="months.map((m) => `${m.month}`)"
          :values="months.map((m) => m.expense)"
          :titles="months.map((m) => `${anchor.slice(0, 4)}年${m.month}月`)"
          :highlight="monthHighlight"
          :format="formatMoney"
          :label="`${title}每月支出柱狀圖`"
          :headers="['月份', '支出']"
        />
      </section>

      <section class="card card-pad" aria-labelledby="h-breakdown">
        <div class="section-head">
          <h3 id="h-breakdown" class="px-12">按類別</h3>
          <div class="chips">
            <button
              type="button"
              class="chip"
              :aria-pressed="breakdownType === 'expense'"
              @click="patch({ bt: undefined })"
            >
              支出
            </button>
            <button
              type="button"
              class="chip"
              :aria-pressed="breakdownType === 'income'"
              @click="patch({ bt: 'income' })"
            >
              收入
            </button>
          </div>
        </div>
        <CategoryDoughnut
          v-if="slices.length"
          :slices="slices"
          :total="formatMoney(sliceTotal)"
          :total-label="breakdownType === 'expense' ? '支出' : '收入'"
          :format="formatMoney"
        />
        <p v-else class="empty small">呢段時間冇{{ breakdownType === 'expense' ? '支出' : '收入' }}記錄。</p>
      </section>
    </template>
  </main>
</template>

<style scoped>
.nav {
  display: flex;
  align-items: center;
  gap: 8px;
}

.nav-title {
  flex: 1;
  text-align: center;
}

.stat-tiles {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.stat-tiles > div {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.kcal {
  color: var(--accent);
}

.chart-title {
  margin-bottom: 12px;
}

.totals {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.total-main,
.total-row {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px 12px;
}

.income {
  color: var(--brand);
}

.section-head {
  margin-bottom: 12px;
}
</style>
