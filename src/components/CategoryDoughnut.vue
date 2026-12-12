<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { CATEGORY_COLORS, CHART_SURFACE, Chart, OTHER_COLOR } from '@/charts/setup'
import type { Slice } from '@/domain/stats'

/** 類別圓餅圖 + 排名列表（列表寫明類別名，唔使靠顏色分辨） */
const props = defineProps<{
  slices: Slice[]
  total: string
  totalLabel: string
  format: (value: number) => string
}>()

const canvas = ref<HTMLCanvasElement>()
let chart: Chart<'doughnut'> | undefined

const colored = computed(() =>
  props.slices.map((s, i) => ({ ...s, color: s.id === 'other' ? OTHER_COLOR : (CATEGORY_COLORS[i] ?? OTHER_COLOR) })),
)

const pct = (share: number) => `${(share * 100).toFixed(share < 0.1 ? 1 : 0)}%`

function render() {
  if (!canvas.value) return
  const labels = colored.value.map((s) => s.name)
  const data = colored.value.map((s) => s.amount)
  const backgroundColor = colored.value.map((s) => s.color)
  if (chart) {
    chart.data.labels = labels
    chart.data.datasets[0]!.data = data
    chart.data.datasets[0]!.backgroundColor = backgroundColor
    chart.update()
    return
  }
  chart = new Chart(canvas.value, {
    type: 'doughnut',
    data: { labels, datasets: [{ data, backgroundColor, borderColor: CHART_SURFACE, borderWidth: 2, hoverOffset: 4 }] },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '64%',
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (item) => `${props.format(Number(item.raw))}（${pct(colored.value[item.dataIndex]?.share ?? 0)}）`,
          },
        },
      },
    },
  })
}

onMounted(render)
watch(() => props.slices, render, { deep: true })
onBeforeUnmount(() => chart?.destroy())
</script>

<template>
  <div class="doughnut">
    <div class="ring">
      <canvas ref="canvas" role="img" :aria-label="`${totalLabel}按類別分：${colored.map((s) => `${s.name} ${pct(s.share)}`).join('，')}`"></canvas>
      <div class="center" aria-hidden="true">
        <span class="small muted">{{ totalLabel }}</span>
        <span class="px-12">{{ total }}</span>
      </div>
    </div>
    <ol class="ranking">
      <li v-for="s in colored" :key="s.id">
        <span class="swatch" :style="{ background: s.color }" aria-hidden="true"></span>
        <span class="name">{{ s.name }}</span>
        <span class="share small muted">{{ pct(s.share) }}</span>
        <span class="amount px-12">{{ format(s.amount) }}</span>
        <span class="track" aria-hidden="true"><span class="fill" :style="{ width: `${s.share * 100}%`, background: s.color }"></span></span>
      </li>
    </ol>
  </div>
</template>

<style scoped>
.doughnut {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.ring {
  position: relative;
  height: 200px;
}

.center {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  pointer-events: none;
}

.ranking {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.ranking li {
  display: grid;
  grid-template-columns: 10px minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 4px 8px;
}

.swatch {
  width: 10px;
  height: 10px;
}

.name {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.share {
  font-variant-numeric: tabular-nums;
}

.track {
  grid-column: 2 / -1;
  height: 4px;
  background: var(--surface-2);
}

.fill {
  display: block;
  height: 100%;
}
</style>
