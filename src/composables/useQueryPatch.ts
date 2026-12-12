import { useRoute, useRouter, type LocationQueryRaw } from 'vue-router'

/**
 * 改網址嘅 query（用 replace，唔會加入瀏覽記錄）。
 * 值係 undefined 或者空字串就刪走嗰個參數。
 * 頁面狀態放喺網址，由編輯頁返嚟時先會保持返。
 */
export function useQueryPatch() {
  const route = useRoute()
  const router = useRouter()
  return (patch: Record<string, string | undefined>) => {
    const query: LocationQueryRaw = { ...route.query }
    for (const [key, value] of Object.entries(patch)) {
      if (value === undefined || value === '') delete query[key]
      else query[key] = value
    }
    return router.replace({ query })
  }
}

export function queryString(value: unknown): string | undefined {
  return typeof value === 'string' && value !== '' ? value : undefined
}
