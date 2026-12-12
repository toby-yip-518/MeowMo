<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import DayRecords from '@/components/DayRecords.vue'
import MonthCalendar from '@/components/MonthCalendar.vue'
import RecordSearch from '@/components/RecordSearch.vue'
import { useLiveQuery } from '@/composables/useLiveQuery'
import { queryString, useQueryPatch } from '@/composables/useQueryPatch'
import { useToday } from '@/composables/useToday'
import { dayFlagsBetween, type DayFlags } from '@/db/queries'
import { monthCells, monthTitle, shiftMonth } from '@/domain/calendar'
import { isISODate } from '@/domain/dates'

const route = useRoute()
const patch = useQueryPatch()
const today = useToday()

const view = computed(() => (route.query.view === 'list' ? 'list' : 'calendar'))

// 揀咗邊日放喺網址（?date=），預設今日
const selected = computed(() => {
  const d = queryString(route.query.date)
  return d && isISODate(d) ? d : today.value
})
const cells = computed(() => monthCells(selected.value))
const gridKey = computed(() => `${cells.value[0]?.date}|${cells.value.at(-1)?.date}`)
const flags = useLiveQuery(
  () => {
    const first = cells.value[0]
    const last = cells.value.at(-1)
    return first && last ? dayFlagsBetween(first.date, last.date) : {}
  },
  {} as Record<string, DayFlags>,
  gridKey,
)

function select(date: string) {
  void patch({ date: date === today.value ? undefined : date })
}

function shift(months: number) {
  select(shiftMonth(selected.value, months))
}
</script>

<template>
  <main class="page">
    <h1 class="px-24 page-title">記錄</h1>

    <div class="segmented" role="radiogroup" aria-label="顯示方式">
      <button type="button" role="radio" :aria-checked="view === 'calendar'" @click="patch({ view: undefined })">
        月曆
      </button>
      <button type="button" role="radio" :aria-checked="view === 'list'" @click="patch({ view: 'list' })">
        清單・搜尋
      </button>
    </div>

    <template v-if="view === 'calendar'">
      <MonthCalendar
        :cells="cells"
        :selected="selected"
        :today="today"
        :flags="flags"
        :title="monthTitle(selected)"
        :show-today="selected !== today"
        @select="select"
        @shift="shift"
        @today="select(today)"
      />
      <DayRecords :date="selected" />
    </template>
    <RecordSearch v-else />
  </main>
</template>
