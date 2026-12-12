import { shallowRef } from 'vue'

export interface ConfirmAction {
  label: string
  value: string
  kind?: 'primary' | 'danger' | 'plain'
}

export interface ConfirmRequest {
  title: string
  message?: string
  actions: ConfirmAction[]
}

interface PendingConfirm extends ConfirmRequest {
  resolve: (value: string | null) => void
}

/** 而家顯示緊嘅確認框（由 ConfirmHost 顯示） */
export const pendingConfirm = shallowRef<PendingConfirm | null>(null)

/** 彈一個確認框，回傳揀咗嘅 value；撳背景或者 Esc 回傳 null */
export function askConfirm(request: ConfirmRequest): Promise<string | null> {
  return new Promise((resolve) => {
    pendingConfirm.value?.resolve(null)
    pendingConfirm.value = { ...request, resolve }
  })
}

export function settleConfirm(value: string | null): void {
  const current = pendingConfirm.value
  pendingConfirm.value = null
  current?.resolve(value)
}
