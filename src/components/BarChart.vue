<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { CHART_GRID, CHART_TEXT, Chart } from '@/charts/setup'

/** 單一系列柱狀圖；highlight 嗰條用強調色，其餘用中性色 */
const props = withDefaults(
  defineProps<{
    labels: string[]
    values: number[]
    /** tooltip 同數據表用嘅完整標籤 */
    titles?: string[]
    highlight?: number
    color?: string
    highlightColor?: string
    format: (value: number) => string
    label: string
    headers: [string, string]
  }>(),
  { color: '#5e64b8', highlightColor: '#ff9a4d', highlight: -1 },
)

const canvas = ref<HTMLCanvasElement>()
let chart: Chart<'bar'> | undefined

function colors() {
  return props.values.map((_, i) => (i === props.highlight ? props.highlightColor : props.color))
}

function render() {
  if (!canvas.value) return
  if (chart) {
    chart.data.labels = props.labels
    chart.data.datasets[0]!.data = props.values
    chart.data.datasets[0]!.backgroundColor = colors()
    chart.update()
    return
  }
  chart = new Chart(canvas.value, {
    type: 'bar',
    data: {
      labels: props.labels,
      datasets: [
        {
          data: props.values,
          backgroundColor: colors(),
          borderRadius: { topLeft: 4, topRight: 4 },
          borderSkipped: 'bottom',
          maxBarThickness: 18,
          categoryPercentage: 0.8,
          barPercentage: 0.9,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      scales: {
        x: { grid: { display: false }, ticks: { color: CHART_TEXT, maxRotation: 0, autoSkip: true, autoSkipPadding: 6 } },
        y: {
          beginAtZero: true,
          border: { display: false },
          grid: { color: CHART_GRID },
          ticks: { color: CHART_TEXT, maxTicksLimit: 5, callback: (v) => props.format(Number(v)) },
        },
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            title: (items) => props.titles?.[items[0]?.dataIndex ?? 0] ?? String(items[0]?.label ?? ''),
            label: (item) => props.format(Number(item.raw)),
          },
        },
      },
    },
  })
}

onMounted(render)
watch(() => [props.labels, props.values, props.highlight], render, { deep: true })
onBeforeUnmount(() => chart?.destroy())
</script>

<template>
  <figure class="chart">
    <div class="box">
      <canvas ref="canvas" role="img" :aria-label="label"></canvas>
    </div>
    <details class="table-view">
      <summary class="small muted">睇數據表</summary>
      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">{{ headers[0] }}</th>
              <th scope="col">{{ headers[1] }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(label, i) in labels" :key="i">
              <th scope="row">{{ titles?.[i] ?? label }}</th>
              <td>{{ format(values[i] ?? 0) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </details>
  </figure>
</template>

<style scoped>
.chart {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
}

.box {
  position: relative;
  height: 200px;
}

.table-scroll {
  max-height: 240px;
  overflow: auto;
  margin-top: 8px;
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

th,
td {
  padding: 6px 4px;
  border-bottom: 1px solid var(--line);
  text-align: left;
  font-weight: 400;
}

td {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
</style>
