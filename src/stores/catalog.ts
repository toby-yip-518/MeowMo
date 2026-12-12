import { defineStore } from 'pinia'
import { computed } from 'vue'
import { useLiveQuery } from '@/composables/useLiveQuery'
import { db } from '@/db/db'
import type { Category, PaymentMethod, TxType } from '@/domain/types'

/** 類別同付款方式（全 App 共用，資料庫一改就自動更新） */
export const useCatalog = defineStore('catalog', () => {
  const categories = useLiveQuery(() => db.categories.orderBy('order').toArray(), [] as Category[])
  const paymentMethods = useLiveQuery(() => db.paymentMethods.orderBy('order').toArray(), [] as PaymentMethod[])

  const activeCategories = computed(() => categories.value.filter((c) => c.deletedAt === undefined))
  /** 包括已刪除，舊記錄都搵到名 */
  const categoryById = computed(() => new Map(categories.value.map((c) => [c.id, c])))
  const foodCategories = computed(() => activeCategories.value.filter((c) => c.type === 'expense' && c.foodRelated))

  const activePaymentMethods = computed(() => paymentMethods.value.filter((p) => p.deletedAt === undefined))
  const paymentMethodById = computed(() => new Map(paymentMethods.value.map((p) => [p.id, p])))

  function byType(type: TxType): Category[] {
    return activeCategories.value.filter((c) => c.type === type)
  }

  function categoryName(id: string): string {
    return categoryById.value.get(id)?.name ?? '未知類別'
  }

  return {
    categories,
    paymentMethods,
    activeCategories,
    categoryById,
    foodCategories,
    activePaymentMethods,
    paymentMethodById,
    byType,
    categoryName,
  }
})
