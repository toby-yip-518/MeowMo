import { liveQuery, type Subscription } from 'dexie'
import { onScopeDispose, shallowRef, watch, type Ref, type WatchSource } from 'vue'

/**
 * 將 Dexie 嘅 liveQuery 變成 Vue ref：資料庫一改，畫面自動更新。
 * deps 改變時會重新查詢（例如日期轉咗）。
 */
export function useLiveQuery<T>(
  querier: () => T | Promise<T>,
  initial: T,
  deps?: WatchSource | WatchSource[],
): Readonly<Ref<T>> & { ready: Ref<boolean> } {
  const value = shallowRef(initial) as Ref<T>
  const ready = shallowRef(false)
  let sub: Subscription | undefined

  const start = () => {
    sub?.unsubscribe()
    sub = liveQuery(querier).subscribe({
      next: (v) => {
        value.value = v
        ready.value = true
      },
      error: (err) => console.error('[MeowMo] 讀取資料失敗', err),
    })
  }

  if (deps) watch(deps, start, { immediate: true })
  else start()
  onScopeDispose(() => sub?.unsubscribe())

  return Object.assign(value, { ready })
}
