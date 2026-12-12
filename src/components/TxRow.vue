<script setup lang="ts">
import { computed } from 'vue'
import { BASE_CURRENCY, formatForeign } from '@/domain/currency'
import { formatMoney } from '@/domain/money'
import type { Transaction } from '@/domain/types'
import { useCatalog } from '@/stores/catalog'
import CategoryBadge from './CategoryBadge.vue'

const props = defineProps<{ tx: Transaction }>()
const catalog = useCatalog()

const name = computed(() => catalog.categoryName(props.tx.categoryId))
const icon = computed(() => catalog.categoryById.get(props.tx.categoryId)?.icon)
const sub = computed(() =>
  [
    props.tx.paymentMethodId ? catalog.paymentMethodById.get(props.tx.paymentMethodId)?.name : undefined,
    props.tx.currency !== BASE_CURRENCY ? formatForeign(props.tx.amount, props.tx.currency) : undefined,
    props.tx.fxStatus === 'provisional' ? '暫用匯率' : undefined,
    props.tx.recurringRuleId ? '定期' : undefined,
    props.tx.linkedMealId ? '連住一餐' : undefined,
    props.tx.note,
  ]
    .filter(Boolean)
    .join('・'),
)
const amount = computed(() =>
  formatMoney(props.tx.type === 'expense' ? -props.tx.amountHKD : props.tx.amountHKD, { sign: true }),
)
</script>

<template>
  <RouterLink :to="`/tx/${tx.id}`" class="list-row">
    <CategoryBadge :name="name" :icon="icon" />
    <span class="list-main">
      <span class="list-title">{{ name }}</span>
      <span v-if="sub" class="list-sub">{{ sub }}</span>
    </span>
    <span class="px-12 amount" :class="tx.type">
      <span class="sr-only">{{ tx.type === 'expense' ? '支出' : '收入' }}</span>{{ amount }}
    </span>
  </RouterLink>
</template>

<style scoped>
.amount {
  flex: none;
}

.amount.income {
  color: var(--brand);
}
</style>
