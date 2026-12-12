<script setup lang="ts">
import { computed } from 'vue'
import { useLiveQuery } from '@/composables/useLiveQuery'
import { mealsOn, txOn, type MealWithExpense } from '@/db/queries'
import { formatDateLabel } from '@/domain/dates'
import { mealKcal } from '@/domain/meal'
import { formatMoney } from '@/domain/money'
import type { Transaction } from '@/domain/types'
import MealRow from './MealRow.vue'
import TxRow from './TxRow.vue'

/** 某一日嘅餐同收支，加快速新增 */
const props = defineProps<{ date: string }>()

const meals = useLiveQuery(() => mealsOn(props.date), [] as MealWithExpense[], () => props.date)
const txs = useLiveQuery(() => txOn(props.date), [] as Transaction[], () => props.date)
const mealsReady = meals.ready
const txsReady = txs.ready

const summary = computed(() => {
  const parts: string[] = []
  if (meals.value.length) {
    parts.push(`${meals.value.reduce((sum, m) => sum + mealKcal(m), 0).toLocaleString('en-US')} kcal`)
  }
  let expense = 0
  let income = 0
  for (const tx of txs.value) {
    if (tx.type === 'expense') expense += tx.amountHKD
    else income += tx.amountHKD
  }
  if (expense) parts.push(`支出 ${formatMoney(expense)}`)
  if (income) parts.push(`收入 ${formatMoney(income)}`)
  return parts.join('・')
})
</script>

<template>
  <section class="section" aria-labelledby="h-day">
    <div class="section-head head">
      <h2 id="h-day" class="px-12">{{ formatDateLabel(date) }}</h2>
      <span class="small muted">{{ summary }}</span>
    </div>
    <div class="quick">
      <RouterLink class="btn btn-small" :to="{ path: '/meal/new', query: { date } }">＋ 記一餐</RouterLink>
      <RouterLink class="btn btn-small" :to="{ path: '/tx/new', query: { type: 'expense', date } }">＋ 支出</RouterLink>
      <RouterLink class="btn btn-small" :to="{ path: '/tx/new', query: { type: 'income', date } }">＋ 收入</RouterLink>
    </div>
    <ul v-if="meals.length || txs.length" class="list">
      <li v-for="m in meals" :key="m.id"><MealRow :meal="m" /></li>
      <li v-for="tx in txs" :key="tx.id"><TxRow :tx="tx" /></li>
    </ul>
    <p v-else-if="mealsReady && txsReady" class="card empty small">呢日冇記錄。</p>
  </section>
</template>

<style scoped>
.head {
  flex-wrap: wrap;
}

.quick {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
