<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import CategoryGrid from '@/components/CategoryGrid.vue'
import { askConfirm } from '@/composables/useConfirm'
import { useGoBack } from '@/composables/useGoBack'
import { useLiveQuery } from '@/composables/useLiveQuery'
import { alive, db } from '@/db/db'
import { mealsOn, type MealWithExpense } from '@/db/queries'
import { deleteTransaction, saveTransaction } from '@/db/transactions'
import { isISODate, todayISO } from '@/domain/dates'
import { mealTitle, mealTypeLabel } from '@/domain/meal'
import { centsToInput, parseAmount } from '@/domain/money'
import type { Meal, RecurringRule, TxType } from '@/domain/types'
import { useCatalog } from '@/stores/catalog'

const props = defineProps<{ id?: string }>()
const route = useRoute()
const goBack = useGoBack()
const catalog = useCatalog()

const queryDate = typeof route.query.date === 'string' && isISODate(route.query.date) ? route.query.date : todayISO()

const form = reactive({
  type: (route.query.type === 'income' ? 'income' : 'expense') as TxType,
  amount: '',
  categoryId: '',
  date: queryDate,
  paymentMethodId: undefined as string | undefined,
  note: '',
  linkedMealId: undefined as string | undefined,
})

const isEdit = computed(() => Boolean(props.id))
const loaded = ref(!props.id)
const saving = ref(false)
const error = ref('')
const amountInput = ref<HTMLInputElement>()

// 由定期項目自動加入嘅記錄：顯示嚟源
const recurringRuleId = ref<string>()
const recurringRule = useLiveQuery(
  () => (recurringRuleId.value ? db.recurringRules.get(recurringRuleId.value) : undefined),
  undefined as RecurringRule | undefined,
  recurringRuleId,
)

const title = computed(() => {
  if (isEdit.value) return '改記錄'
  return form.type === 'expense' ? '記支出' : '記收入'
})

onMounted(async () => {
  if (!props.id) {
    await nextTick()
    amountInput.value?.focus()
    return
  }
  const tx = await db.transactions.get(props.id)
  if (!alive(tx)) {
    goBack()
    return
  }
  Object.assign(form, {
    type: tx.type,
    amount: centsToInput(tx.amountHKD),
    categoryId: tx.categoryId,
    date: tx.date,
    paymentMethodId: tx.paymentMethodId,
    note: tx.note ?? '',
    linkedMealId: tx.linkedMealId,
  })
  recurringRuleId.value = tx.recurringRuleId
  loaded.value = true
})

// 呢個類型嘅類別；如果舊記錄用緊已刪除嘅類別，都照顯示
const categories = computed(() => {
  const list = catalog.byType(form.type)
  if (form.categoryId && !list.some((c) => c.id === form.categoryId)) {
    const current = catalog.categoryById.get(form.categoryId)
    if (current && current.type === form.type) return [...list, current]
  }
  return list
})

// 未揀類別或者轉咗類型：預設揀第一個
watchEffect(() => {
  if (!loaded.value || !categories.value.length) return
  if (!categories.value.some((c) => c.id === form.categoryId)) form.categoryId = categories.value[0]!.id
})

const selectedCategory = computed(() => catalog.categoryById.get(form.categoryId))
const canLinkMeal = computed(() => form.type === 'expense' && Boolean(selectedCategory.value?.foodRelated))
watch(canLinkMeal, (ok) => {
  if (!ok) form.linkedMealId = undefined
})

const mealsThatDay = useLiveQuery(() => mealsOn(form.date), [] as MealWithExpense[], () => form.date)
const linkedMeal = useLiveQuery(
  () => (form.linkedMealId ? db.meals.get(form.linkedMealId) : undefined),
  undefined as Meal | undefined,
  () => form.linkedMealId,
)
const mealOptions = computed(() => {
  const list: Meal[] = mealsThatDay.value.filter(
    (m) => !m.linkedTxId || m.linkedTxId === props.id || m.id === form.linkedMealId,
  )
  const current = linkedMeal.value
  if (alive(current) && !list.some((m) => m.id === current.id)) list.push(current)
  return list
})
const mealLabel = (m: Meal) => `${mealTypeLabel(m.mealType) || '一餐'}・${mealTitle(m)}`

function togglePayment(id: string) {
  form.paymentMethodId = form.paymentMethodId === id ? undefined : id
}

async function save() {
  error.value = ''
  const cents = parseAmount(form.amount)
  if (cents === null || cents === 0) {
    error.value = '請填金額，例如 52 或者 52.5'
    return
  }
  if (!form.categoryId) {
    error.value = '請揀類別'
    return
  }
  if (!isISODate(form.date)) {
    error.value = '請揀日期'
    return
  }
  saving.value = true
  try {
    await saveTransaction(
      {
        type: form.type,
        date: form.date,
        amount: cents,
        categoryId: form.categoryId,
        paymentMethodId: form.paymentMethodId,
        note: form.note.trim() || undefined,
        linkedMealId: canLinkMeal.value ? form.linkedMealId : undefined,
      },
      props.id,
    )
    goBack()
  } catch (e) {
    error.value = e instanceof Error ? e.message : '儲存唔到，請再試一次'
  } finally {
    saving.value = false
  }
}

async function remove() {
  if (!props.id) return
  const choice = await askConfirm({
    title: '刪除呢筆記錄？',
    message: form.linkedMealId ? '佢連住一餐，嗰餐會保留。' : undefined,
    actions: [
      { label: '刪除', value: 'delete', kind: 'danger' },
      { label: '取消', value: 'cancel', kind: 'plain' },
    ],
  })
  if (choice !== 'delete') return
  await deleteTransaction(props.id)
  goBack()
}
</script>

<template>
  <div>
    <header class="topbar">
      <button type="button" class="btn btn-ghost btn-small" @click="goBack">取消</button>
      <h1 class="topbar-title">{{ title }}</h1>
      <button type="button" class="btn btn-primary btn-small" :disabled="saving || !loaded" @click="save">儲存</button>
    </header>

    <form v-if="loaded" class="page page-editor" novalidate @submit.prevent="save">
      <p v-if="error" class="error" role="alert">{{ error }}</p>

      <p v-if="recurringRuleId" class="card card-pad small muted recurring-note">
        呢筆係由定期項目自動加入，改呢筆只會影響呢一期。
        <RouterLink
          v-if="recurringRule && recurringRule.deletedAt === undefined"
          :to="`/recurring/${recurringRuleId}`"
          class="px-12 link"
        >
          睇「{{ recurringRule.name }}」›
        </RouterLink>
      </p>

      <div class="segmented" role="radiogroup" aria-label="類型">
        <button type="button" role="radio" :aria-checked="form.type === 'expense'" @click="form.type = 'expense'">
          支出
        </button>
        <button type="button" role="radio" :aria-checked="form.type === 'income'" @click="form.type = 'income'">
          收入
        </button>
      </div>

      <div class="field">
        <label class="label" for="tx-amount">金額（港幣）</label>
        <div class="amount-input">
          <span class="px-24 muted" aria-hidden="true">$</span>
          <input
            id="tx-amount"
            ref="amountInput"
            v-model="form.amount"
            class="input"
            inputmode="decimal"
            placeholder="0.00"
            autocomplete="off"
          />
        </div>
      </div>

      <fieldset class="fs">
        <legend class="label">類別</legend>
        <CategoryGrid v-model="form.categoryId" :categories="categories" />
      </fieldset>

      <div class="field">
        <label class="label" for="tx-date">日期</label>
        <input id="tx-date" v-model="form.date" class="input" type="date" required />
      </div>

      <fieldset class="fs">
        <legend class="label">付款方式（可以唔揀）</legend>
        <div class="chips">
          <button
            v-for="p in catalog.activePaymentMethods"
            :key="p.id"
            type="button"
            class="chip"
            :aria-pressed="form.paymentMethodId === p.id"
            @click="togglePayment(p.id)"
          >
            {{ p.name }}
          </button>
        </div>
      </fieldset>

      <div class="field">
        <label class="label" for="tx-note">備註</label>
        <textarea id="tx-note" v-model="form.note" class="input" rows="2"></textarea>
      </div>

      <fieldset v-if="canLinkMeal" class="fs">
        <legend class="label">連結一餐（可以唔揀）</legend>
        <div class="chips">
          <button type="button" class="chip" :aria-pressed="!form.linkedMealId" @click="form.linkedMealId = undefined">
            唔連結
          </button>
          <button
            v-for="m in mealOptions"
            :key="m.id"
            type="button"
            class="chip"
            :aria-pressed="form.linkedMealId === m.id"
            @click="form.linkedMealId = m.id"
          >
            {{ mealLabel(m) }}
          </button>
        </div>
        <p v-if="!mealOptions.length" class="small muted hint">呢日未有可以連結嘅餐。</p>
        <RouterLink v-if="isEdit && form.linkedMealId" :to="`/meal/${form.linkedMealId}`" class="px-12 link hint">
          睇返嗰餐食咗乜 ›
        </RouterLink>
      </fieldset>

      <button v-if="isEdit" type="button" class="btn btn-danger btn-block" @click="remove">刪除呢筆記錄</button>
    </form>
  </div>
</template>

<style scoped>
.hint {
  display: inline-block;
  margin-top: 10px;
}

.recurring-note {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
</style>
