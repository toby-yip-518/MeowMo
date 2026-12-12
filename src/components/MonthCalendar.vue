<script setup lang="ts">
import { computed } from 'vue'
import type { DayFlags } from '@/db/queries'
import type { CalendarCell } from '@/domain/calendar'
import { WEEK_LABELS, formatDateLabel } from '@/domain/dates'

const props = defineProps<{
  cells: CalendarCell[]
  selected: string
  today: string
  flags: Record<string, DayFlags>
  title: string
  showToday: boolean
}>()

const emit = defineEmits<{
  select: [date: string]
  shift: [months: number]
  today: []
}>()

const days = computed(() =>
  props.cells.map((cell) => {
    const flag = props.flags[cell.date]
    const isToday = cell.date === props.today
    const label = [
      formatDateLabel(cell.date),
      isToday ? '今日' : '',
      flag?.meal ? '有記餐' : '',
      flag?.tx ? '有收支' : '',
      flag ? '' : '冇記錄',
    ]
      .filter(Boolean)
      .join('，')
    return {
      ...cell,
      meal: Boolean(flag?.meal),
      tx: Boolean(flag?.tx),
      isToday,
      isSelected: cell.date === props.selected,
      label,
    }
  }),
)
</script>

<template>
  <section class="cal card" aria-label="月曆">
    <div class="cal-head">
      <button type="button" class="icon-btn" aria-label="上個月" @click="emit('shift', -1)">◀</button>
      <h2 class="px-12 cal-title" aria-live="polite">{{ title }}</h2>
      <button type="button" class="icon-btn" aria-label="下個月" @click="emit('shift', 1)">▶</button>
      <button v-if="showToday" type="button" class="btn btn-small" @click="emit('today')">今日</button>
    </div>

    <div class="grid weekdays" aria-hidden="true">
      <span v-for="w in WEEK_LABELS" :key="w" class="px-12">{{ w }}</span>
    </div>

    <div class="grid days">
      <button
        v-for="d in days"
        :key="d.date"
        type="button"
        class="day"
        :class="{ out: !d.inMonth, today: d.isToday, selected: d.isSelected }"
        :aria-pressed="d.isSelected"
        :aria-label="d.label"
        @click="emit('select', d.date)"
      >
        <span class="num px-12">{{ d.day }}</span>
        <span class="dots" aria-hidden="true">
          <span class="dot meal" :class="{ on: d.meal }"></span>
          <span class="dot tx" :class="{ on: d.tx }"></span>
        </span>
      </button>
    </div>

    <p class="legend small muted" aria-hidden="true">
      <span class="dot meal on"></span>有記餐
      <span class="dot tx on"></span>有收支
    </p>
  </section>
</template>

<style scoped>
.cal {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
}

.cal-head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.cal-title {
  flex: 1;
  text-align: center;
}

.grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 4px;
}

.weekdays span {
  text-align: center;
  color: var(--muted);
}

.day {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 48px;
  padding: 0;
  border: 1px solid transparent;
  background: none;
  color: var(--text);
}

.day.out {
  color: var(--muted);
  opacity: 0.55;
}

.day.today .num {
  color: var(--accent);
}

.day.selected {
  border-color: var(--brand);
  background: var(--surface-2);
  box-shadow: 0 0 8px var(--brand-glow);
}

.dots {
  display: flex;
  gap: 4px;
}

.dot {
  display: inline-block;
  width: 6px;
  height: 6px;
}

.dot.meal.on {
  background: var(--accent);
}

.dot.tx.on {
  background: var(--brand);
}

.legend {
  display: flex;
  align-items: center;
  gap: 6px;
}

.legend .dot + * {
  margin-right: 8px;
}
</style>
