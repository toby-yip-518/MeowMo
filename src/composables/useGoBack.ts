import { useRouter } from 'vue-router'

/** 有上一頁就返上一頁，否則返首頁（例如直接開編輯頁連結時） */
export function useGoBack() {
  const router = useRouter()
  return () => {
    const state = window.history.state as { back?: string | null } | null
    if (state?.back) router.back()
    else void router.replace('/')
  }
}
