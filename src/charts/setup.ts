import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  DoughnutController,
  LinearScale,
  Tooltip,
} from 'chart.js'

/**
 * Chart.js 只登記用到嘅部分，同埋套用 App 嘅深色配色。
 * 類別顏色已經用 dataviz 驗證器檢查過（深色底 #10112B：亮度、色盲分辨、對比度全部過）。
 */
Chart.register(BarController, BarElement, CategoryScale, LinearScale, DoughnutController, ArcElement, Tooltip)

export const CHART_TEXT = '#a3a6da'
export const CHART_GRID = 'rgba(42, 47, 102, 0.7)'
export const CHART_SURFACE = '#10112b'

/** 圓餅圖：按金額由大到細用呢個次序，第 7 類之後合併做「其他」 */
export const CATEGORY_COLORS = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#9887ef'] as const
export const OTHER_COLOR = '#5b5f86'

Chart.defaults.color = CHART_TEXT
Chart.defaults.borderColor = CHART_GRID
Chart.defaults.font.family = "system-ui, -apple-system, 'Segoe UI', 'Noto Sans TC', 'Microsoft JhengHei', sans-serif"
Chart.defaults.font.size = 12
Chart.defaults.plugins.tooltip.backgroundColor = '#181a3d'
Chart.defaults.plugins.tooltip.borderColor = '#b88cff'
Chart.defaults.plugins.tooltip.borderWidth = 1
Chart.defaults.plugins.tooltip.titleColor = '#f0eeff'
Chart.defaults.plugins.tooltip.bodyColor = '#f0eeff'
Chart.defaults.plugins.tooltip.displayColors = false
Chart.defaults.plugins.tooltip.cornerRadius = 0

if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
  Chart.defaults.animation = false
}

export { Chart }
