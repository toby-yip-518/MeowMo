<script setup lang="ts">
import CategoryBadge from '@/components/CategoryBadge.vue'
import { useGoBack } from '@/composables/useGoBack'
import { useLiveQuery } from '@/composables/useLiveQuery'
import { useToday } from '@/composables/useToday'
import { listRules } from '@/db/recurring'
import { formatDateLabel } from '@/domain/dates'
import { formatMoney } from '@/domain/money'
import { describeSchedule, nextOccurrence } from '@/domain/recurring'
import type { RecurringRule } from '@/domain/types'
import { useCatalog } from '@/stores/catalog'

const catalog = useCatalog()
const goBack = useGoBack()
const today = useToday()

const rules = useLiveQuery(() => listRules(), [] as RecurringRule[])
const rulesReady = rules.ready

function status(rule: RecurringRule): string {
  if (rule.paused) return '已暫停'
  const next = nextOccurrence(rule, today.value)
  return next ? `下一期 ${formatDateLabel(next)}` : '已完結'
}

function amount(rule: RecurringRule): string {
  return formatMoney(rule.type === 'expense' ? -rule.amount : rule.amount, { sign: true })
}
</script>

<template>
  <div>
    <header class="topbar">
      <button type="button" class="btn btn-ghost btn-small" @click="goBack">返回</button>
      <h1 class="topbar-title">定期項目</h1>
      <span></span>
    </header>

    <main class="page page-editor">
      <p class="small muted">月費、薪水等會喺到期嗰日自動入數。如果幾日冇開 App，下次開嗰陣會補返未入嘅期數。</p>
      <RouterLink to="/recurring/new" class="btn btn-primary btn-block">＋ 新增定期項目</RouterLink>

      <ul v-if="rules.length" class="list">
        <li v-for="r in rules" :key="r.id">
          <RouterLink :to="`/recurring/${r.id}`" class="list-row" :class="{ dim: r.paused }">
            <CategoryBadge :name="catalog.categoryName(r.categoryId)" :icon="catalog.categoryById.get(r.categoryId)?.icon" />
            <span class="list-main">
              <span class="list-title">{{ r.name }}</span>
              <span class="list-sub">{{ describeSchedule(r) }}・{{ status(r) }}</span>
            </span>
            <span class="px-12 amount" :class="r.type">{{ amount(r) }}</span>
          </RouterLink>
        </li>
      </ul>
      <div v-else-if="rulesReady" class="card empty">
        <p class="small">未有定期項目。手機月費、串流服務、薪水等都可以加。</p>
      </div>
    </main>
  </div>
</template>

<style scoped>
.dim {
  opacity: 0.6;
}

.amount {
  flex: none;
}

.amount.income {
  color: var(--brand);
}
</style>
