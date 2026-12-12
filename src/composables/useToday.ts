import { onBeforeUnmount, onMounted, ref } from 'vue'
import { todayISO } from '@/domain/dates'

/** 今日日期；過咗午夜或者由背景返嚟時自動更新 */
export function useToday() {
  const today = ref(todayISO())
  const refresh = () => {
    const t = todayISO()
    if (t !== today.value) today.value = t
  }
  let timer: number | undefined
  onMounted(() => {
    document.addEventListener('visibilitychange', refresh)
    timer = window.setInterval(refresh, 60_000)
  })
  onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', refresh)
    window.clearInterval(timer)
  })
  return today
}
