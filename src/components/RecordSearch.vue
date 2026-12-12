<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useLiveQuery } from '@/composables/useLiveQuery'
import { queryString, useQueryPatch } from '@/composables/useQueryPatch'
import { useToday } from '@/composables/useToday'
import { recordsBetween, type MealWithExpense } from '@/db/queries'
import { formatDateLabel, isISODate } from '@/domain/dates'
import { formatMoney } from '@/domain/money'
import {
  RANGE_PRESETS,
  SEARCH_KINDS,
  rangeFor,
  searchRecords,
  type RangePreset,
  type SearchKind,
} from '@/domain/search'
import type { Transaction } from '@/domain/types'
import { useCatalog } from '@/stores/catalog'
import MealRow from './MealRow.vue'
import TxRow from './TxRow.vue'

/** 清單同搜尋：所有篩選都放喺網址，返嚟時保持返 */
const route = useRoute()
const patch = useQueryPatch()
const today = useToday()
const catalog = useCatalog()

const kind = computed<SearchKind>(() => {
  const k = queryString(route.query.kind)
  return SEARCH_KINDS.find((x) => x.value === k)?.value ?? 'all'
})
const preset = computed<RangePreset>(() => {
  const r = queryString(route.query.range)
  return RANGE_PRESETS.find((x) => x.value === r)?.value ?? 'all'
})
const validDate = (v: unknown) => {
  const s = queryString(v)
  return s && isISODate(s) ? s : undefined
}
const customFrom = computed(() => validDate(route.query.from))
const customTo = computed(() => validDate(route.query.to))
const categoryId = computed(() => queryString(route.query.cat))

// 關鍵字：即時篩選，停手 0.3 秒先寫入網址
const keyword = ref(queryString(route.query.q) ?? '')
let timer: number | undefined
watch(keyword, (value) => {
  window.clearTimeout(timer)
  timer = window.setTimeout(() => void patch({ q: value.trim() || undefined }), 300)
})
onBeforeUnmount(() => window.clearTimeout(timer))

const range = computed(() => rangeFor(preset.value, today.value, { from: customFrom.value, to: customTo.value }))
const rangeKey = computed(() => `${range.value.from ?? ''}|${range.value.to ?? ''}`)
const records = useLiveQuery(
  () => recordsBetween(range.value.from, range.value.to),
  { meals: [], txs: [] } as { meals: MealWithExpense[]; txs: Transaction[] },
  rangeKey,
)
const recordsReady = records.ready

const outcome = computed(() =>
  searchRecords(
    records.value.meals,
    records.value.txs,
    { keyword: keyword.value, kind: kind.value, categoryId: categoryId.value },
    {
      categoryName: (id) => catalog.categoryName(id),
      paymentMethodName: (id) => catalog.paymentMethodById.get(id)?.name,
    },
  ),
)

// 一次最多顯示 100 筆，避免記錄多咗之後畫面卡
const PAGE = 100
const limit = ref(PAGE)
watch([keyword, kind, rangeKey, categoryId], () => {
  limit.value = PAGE
})
const visibleGroups = computed(() => {
  const groups = []
  let shown = 0
  for (const g of outcome.value.groups) {
    if (shown >= limit.value) break
    groups.push(g)
    shown += g.meals.length + g.txs.length
  }
  return groups
})
const hasMore = computed(() => visibleGroups.value.length < outcome.value.groups.length)

const hasFilters = computed(
  () => Boolean(keyword.value.trim()) || kind.value !== 'all' || preset.value !== 'all' || Boolean(categoryId.value),
)
const showKcal = computed(() => !categoryId.value && (kind.value === 'all' || kind.value === 'meal'))
const showExpense = computed(() => kind.value === 'all' || kind.value === 'expense')
const showIncome = computed(() => kind.value === 'all' || kind.value === 'income')

function dateHeading(date: string): string {
  return date.slice(0, 4) === today.value.slice(0, 4) ? formatDateLabel(date) : `${date.slice(0, 4)}年${formatDateLabel(date)}`
}

function setKind(k: SearchKind) {
  const cat = categoryId.value ? catalog.categoryById.get(categoryId.value) : undefined
  // 揀「餐飲」或者類型同類別唔夾：清走類別
  const keepCategory = cat && k !== 'meal' && (k === 'all' || cat.type === k)
  void patch({ kind: k === 'all' ? undefined : k, cat: keepCategory ? categoryId.value : undefined })
}

function setPreset(p: RangePreset) {
  void patch(p === 'custom' ? { range: p } : { range: p === 'all' ? undefined : p, from: undefined, to: undefined })
}

function setCategory(id: string) {
  if (!id) {
    void patch({ cat: undefined })
    return
  }
  const cat = catalog.categoryById.get(id)
  void patch({ cat: id, kind: cat?.type })
}

function clearAll() {
  keyword.value = ''
  void patch({ q: undefined, kind: undefined, range: undefined, from: undefined, to: undefined, cat: undefined })
}

const fmt = (n: number) => n.toLocaleString('en-US')
</script>

<template>
  <div class="search">
    <form class="filters" role="search" @submit.prevent>
      <label class="sr-only" for="search-q">搜尋</label>
      <input
        id="search-q"
        v-model="keyword"
        type="search"
        class="input"
        placeholder="搜尋食物、餐廳、備註、類別"
        autocomplete="off"
        enterkeyhint="search"
      />

      <div class="chips" role="group" aria-label="類型">
        <button
          v-for="k in SEARCH_KINDS"
          :key="k.value"
          type="button"
          class="chip"
          :aria-pressed="kind === k.value"
          @click="setKind(k.value)"
        >
          {{ k.label }}
        </button>
      </div>

      <div class="chips" role="group" aria-label="日期範圍">
        <button
          v-for="p in RANGE_PRESETS"
          :key="p.value"
          type="button"
          class="chip"
          :aria-pressed="preset === p.value"
          @click="setPreset(p.value)"
        >
          {{ p.label }}
        </button>
      </div>

      <div v-if="preset === 'custom'" class="custom-range">
        <div class="field">
          <label class="label" for="search-from">由</label>
          <input
            id="search-from"
            class="input"
            type="date"
            :value="customFrom ?? ''"
            @change="patch({ from: ($event.target as HTMLInputElement).value || undefined })"
          />
        </div>
        <div class="field">
          <label class="label" for="search-to">至</label>
          <input
            id="search-to"
            class="input"
            type="date"
            :value="customTo ?? ''"
            @change="patch({ to: ($event.target as HTMLInputElement).value || undefined })"
          />
        </div>
      </div>

      <div class="field">
        <label class="label" for="search-cat">類別</label>
        <select
          id="search-cat"
          class="input"
          :value="categoryId ?? ''"
          @change="setCategory(($event.target as HTMLSelectElement).value)"
        >
          <option value="">全部類別</option>
          <optgroup label="支出">
            <option v-for="c in catalog.byType('expense')" :key="c.id" :value="c.id">{{ c.name }}</option>
          </optgroup>
          <optgroup label="收入">
            <option v-for="c in catalog.byType('income')" :key="c.id" :value="c.id">{{ c.name }}</option>
          </optgroup>
        </select>
      </div>
    </form>

    <div class="card card-pad totals" aria-live="polite">
      <div class="totals-main">
        <p class="px-12">共 {{ outcome.count }} 筆</p>
        <button v-if="hasFilters" type="button" class="btn btn-ghost btn-small" @click="clearAll">清除篩選</button>
      </div>
      <p class="small muted totals-line">
        <span v-if="showKcal">{{ fmt(outcome.kcal) }} kcal</span>
        <span v-if="showExpense">支出 {{ formatMoney(outcome.expense) }}</span>
        <span v-if="showIncome">收入 {{ formatMoney(outcome.income) }}</span>
      </p>
    </div>

    <section v-for="g in visibleGroups" :key="g.date" class="section" :aria-label="dateHeading(g.date)">
      <h3 class="px-12 muted">{{ dateHeading(g.date) }}</h3>
      <ul class="list">
        <li v-for="m in g.meals" :key="m.id"><MealRow :meal="m" /></li>
        <li v-for="tx in g.txs" :key="tx.id"><TxRow :tx="tx" /></li>
      </ul>
    </section>

    <button v-if="hasMore" type="button" class="btn btn-block" @click="limit += PAGE">再顯示多啲</button>

    <div v-if="recordsReady && outcome.count === 0" class="card empty">
      <p class="small">{{ hasFilters ? '搵唔到符合嘅記錄。' : '未有任何記錄。' }}</p>
    </div>
  </div>
</template>

<style scoped>
.search,
.filters {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.search {
  gap: 16px;
}

.custom-range {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

select.input {
  appearance: auto;
}

.totals {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.totals-main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 36px;
}

.totals-line {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
}
</style>
