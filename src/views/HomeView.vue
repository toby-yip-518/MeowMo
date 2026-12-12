<script setup lang="ts">
import { computed } from 'vue'
import AutoAddedNotice from '@/components/AutoAddedNotice.vue'
import MealRow from '@/components/MealRow.vue'
import PixelSprite from '@/components/PixelSprite.vue'
import TxRow from '@/components/TxRow.vue'
import { useLiveQuery } from '@/composables/useLiveQuery'
import { useToday } from '@/composables/useToday'
import { getSetting, mealsBetween, mealsOn, txBetween, txOn, type MealWithExpense } from '@/db/queries'
import { CAT_NAMES, MOOD_LABELS, catOfDay, moodOf } from '@/domain/cat'
import { WEEK_LABELS, formatDateLabel, monthLabel, monthRange, weekDates } from '@/domain/dates'
import { mealKcal } from '@/domain/meal'
import { formatMoney } from '@/domain/money'
import type { Meal, Transaction } from '@/domain/types'

const today = useToday()

const meals = useLiveQuery(() => mealsOn(today.value), [] as MealWithExpense[], today)
const mealsReady = meals.ready
const todayTx = useLiveQuery(() => txOn(today.value), [] as Transaction[], today)
const month = computed(() => monthRange(today.value))
const monthTx = useLiveQuery(() => txBetween(month.value.start, month.value.end), [] as Transaction[], month)
const week = computed(() => weekDates(today.value))
const weekMeals = useLiveQuery(() => mealsBetween(week.value[0]!, week.value[6]!), [] as Meal[], week)
const lastExportAt = useLiveQuery(() => getSetting<number>('lastExportAt'), undefined as number | undefined)

const cat = computed(() => catOfDay(today.value))
const mood = computed(() => moodOf(meals.value.length, todayTx.value.length))
const catLabel = computed(() => CAT_NAMES[cat.value] + MOOD_LABELS[mood.value])
const kcalToday = computed(() => meals.value.reduce((sum, m) => sum + mealKcal(m), 0))

const totals = computed(() => {
  let expense = 0
  let income = 0
  for (const tx of monthTx.value) {
    if (tx.type === 'expense') expense += tx.amountHKD
    else income += tx.amountHKD
  }
  return { expense, income, balance: income - expense }
})

const BAR_MAX = 64
const weekBars = computed(() => {
  const byDate = new Map<string, number>()
  for (const m of weekMeals.value) byDate.set(m.date, (byDate.get(m.date) ?? 0) + mealKcal(m))
  const values = week.value.map((d) => byDate.get(d) ?? 0)
  const max = Math.max(...values, 1)
  return week.value.map((date, i) => {
    const kcal = values[i] ?? 0
    return {
      date,
      label: WEEK_LABELS[i] ?? '',
      kcal,
      height: kcal ? Math.max(2, Math.round((kcal / max) * BAR_MAX)) : 0,
      isToday: date === today.value,
    }
  })
})
const weekAverage = computed(() => {
  const days = weekBars.value.filter((b) => b.kcal > 0)
  return days.length ? Math.round(days.reduce((sum, b) => sum + b.kcal, 0) / days.length) : null
})
const weekAria = computed(
  () =>
    '本週每日卡路里：' +
    weekBars.value.map((b) => `星期${b.label} ${b.kcal ? `${fmt(b.kcal)} kcal` : '未有記錄'}`).join('，'),
)

const lastExportText = computed(() => {
  if (!lastExportAt.value) return '未試過匯出'
  const days = Math.floor((Date.now() - lastExportAt.value) / 86_400_000)
  return days <= 0 ? '今日匯出過' : `上次匯出：${days} 日前`
})

const fmt = (n: number) => n.toLocaleString('en-US')
</script>

<template>
  <main class="page">
    <header class="home-head">
      <h1 class="logo px-24">MeowMo</h1>
      <p class="px-12 muted">{{ formatDateLabel(today) }}</p>
    </header>

    <section class="hero" aria-label="今日總覽">
      <PixelSprite
        :sprite="mood"
        :cat="cat"
        :scale="5"
        :label="catLabel"
        accent="#B88CFF"
        accent2="#FF9A4D"
        glow="rgba(184, 140, 255, 0.4)"
      />
      <div class="hero-stats">
        <p class="px-12 muted">今日卡路里</p>
        <p class="hero-kcal">
          <span class="px-36 kcal">{{ fmt(kcalToday) }}</span>
          <span class="px-12 muted">kcal</span>
        </p>
        <p class="px-12 muted">{{ meals.length ? `已記 ${meals.length} 餐` : '今日未記餐' }}</p>
      </div>
    </section>

    <AutoAddedNotice />

    <section class="section" aria-labelledby="h-meals">
      <div class="section-head">
        <h2 id="h-meals" class="px-12">今日食咗乜</h2>
        <RouterLink class="px-12 link" :to="{ path: '/meal/new', query: { date: today } }">＋ 記一餐</RouterLink>
      </div>
      <ul v-if="meals.length" class="list">
        <li v-for="m in meals" :key="m.id"><MealRow :meal="m" /></li>
      </ul>
      <div v-else-if="mealsReady" class="card empty">
        <p class="small">今日未記餐。記低食咗乜，隻貓會陪你食。</p>
        <RouterLink class="btn btn-primary" :to="{ path: '/meal/new', query: { date: today } }">記一餐</RouterLink>
      </div>
    </section>

    <section class="section" aria-labelledby="h-tx">
      <div class="section-head">
        <h2 id="h-tx" class="px-12">今日收支</h2>
      </div>
      <ul v-if="todayTx.length" class="list">
        <li v-for="tx in todayTx" :key="tx.id"><TxRow :tx="tx" /></li>
      </ul>
      <p v-else class="small muted">今日未有收支。撳下面「＋」記一筆。</p>
    </section>

    <section class="card card-pad month" aria-labelledby="h-month">
      <div class="section-head">
        <h2 id="h-month" class="px-12">{{ monthLabel(today) }}收支</h2>
        <span class="small muted">{{ lastExportText }}</span>
      </div>
      <div class="month-main">
        <span class="small muted">支出</span>
        <span class="px-24">{{ formatMoney(totals.expense) }}</span>
      </div>
      <div class="month-sub small muted">
        <span>收入 <span class="px-12 income">{{ formatMoney(totals.income, { sign: totals.income > 0 }) }}</span></span>
        <span>結餘 <span class="px-12 balance">{{ formatMoney(totals.balance) }}</span></span>
      </div>
    </section>

    <section class="card card-pad week" aria-labelledby="h-week">
      <div class="section-head">
        <h2 id="h-week" class="px-12">本週卡路里</h2>
        <span class="px-12 muted">{{ weekAverage === null ? '未有資料' : `平均 ${fmt(weekAverage)} kcal` }}</span>
      </div>
      <div class="bars" role="img" :aria-label="weekAria">
        <div v-for="b in weekBars" :key="b.date" class="bar-slot">
          <div class="bar" :class="{ today: b.isToday }" :style="{ height: `${b.height}px` }"></div>
        </div>
      </div>
      <div class="bar-labels" aria-hidden="true">
        <span v-for="b in weekBars" :key="b.date" class="px-12" :class="{ today: b.isToday }">{{ b.label }}</span>
      </div>
    </section>
  </main>
</template>

<style scoped>
.home-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 4px 0;
}

.logo {
  color: var(--brand);
  text-shadow: 0 0 8px var(--brand-glow);
}

.hero {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 14px 16px;
  background: var(--surface);
  border: 2px solid var(--brand);
  box-shadow: 0 0 14px rgba(184, 140, 255, 0.3);
}

.hero-stats {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.hero-kcal {
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.kcal {
  color: var(--accent);
  text-shadow: 0 0 10px var(--accent-glow);
}

.month {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.month-main {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}

.month-sub {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 4px 12px;
}

.income {
  color: var(--brand);
}

.balance {
  color: var(--text);
}

.week {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.bars,
.bar-labels {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 8px;
  padding: 0 4px;
}

.bars {
  align-items: end;
  height: 64px;
  border-bottom: 1px solid var(--line);
}

.bar-slot {
  display: flex;
  justify-content: center;
  align-items: flex-end;
  height: 100%;
}

.bar {
  width: 100%;
  max-width: 28px;
  background: var(--bar);
}

.bar.today {
  background: var(--accent);
  box-shadow: 0 0 10px var(--accent-glow);
}

.bar-labels span {
  text-align: center;
  color: var(--muted);
}

.bar-labels span.today {
  color: var(--accent);
}
</style>
