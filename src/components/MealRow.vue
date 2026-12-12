<script setup lang="ts">
import { computed } from 'vue'
import type { MealWithExpense } from '@/db/queries'
import { mealFoodsText, mealHasKcal, mealKcal, mealTitle, mealTypeLabel, mealTypeShort } from '@/domain/meal'
import { formatMoney } from '@/domain/money'

const props = defineProps<{ meal: MealWithExpense }>()

const kcal = computed(() => (mealHasKcal(props.meal) ? `${mealKcal(props.meal).toLocaleString('en-US')} kcal` : ''))
</script>

<template>
  <RouterLink :to="`/meal/${meal.id}`" class="list-row">
    <span class="badge px-12" aria-hidden="true">{{ mealTypeShort(meal.mealType) }}</span>
    <span class="list-main">
      <span class="list-title">
        <span v-if="meal.mealType" class="sr-only">{{ mealTypeLabel(meal.mealType) }}：</span>{{ mealTitle(meal) }}
      </span>
      <span class="list-sub">{{ mealFoodsText(meal) }}</span>
    </span>
    <span class="list-side">
      <span v-if="kcal" class="px-12 kcal">{{ kcal }}</span>
      <span v-if="meal.expenseHKD !== undefined" class="px-12">{{ formatMoney(meal.expenseHKD) }}</span>
    </span>
  </RouterLink>
</template>

<style scoped>
.badge {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: 1px solid var(--line);
  background: var(--surface-2);
}

.kcal {
  color: var(--accent);
}
</style>
