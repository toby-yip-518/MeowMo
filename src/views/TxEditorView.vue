<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import CategoryGrid from '@/components/CategoryGrid.vue'
import { askConfirm } from '@/composables/useConfirm'
import { useGoBack } from '@/composables/useGoBack'
import { useLiveQuery } from '@/composables/useLiveQuery'
import { alive, db } from '@/db/db'
import { mealsOn, type MealWithExpense } from '@/db/queries'
import { lookupRate } from '@/db/fx'
import { deleteTransaction, saveTransaction } from '@/db/transactions'
import { BASE_CURRENCY, CURRENCIES, formatRate, parseRate, toHKD } from '@/domain/currency'
import { isISODate, todayISO } from '@/domain/dates'
import { mealTitle, mealTypeLabel } from '@/domain/meal'
import { centsToInput, formatMoney, parseAmount } from '@/domain/money'
import type { FxStatus, Meal, RecurringRule, TxType } from '@/domain/types'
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
  currency: BASE_CURRENCY,
  rate: '',
  rateStatus: 'none' as FxStatus,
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
    amount: centsToInput(tx.amount),
    currency: tx.currency,
    rate: tx.currency === BASE_CURRENCY ? '' : formatRate(tx.fxRate),
    rateStatus: tx.fxStatus,
    categoryId: tx.categoryId,
    date: tx.date,
    paymentMethodId: tx.paymentMethodId,
    note: tx.note ?? '',
    linkedMealId: tx.linkedMealId,
  })
  recurringRuleId.value = tx.recurringRuleId
  loaded.value = true
  rateReady = true
})

// ---------- 外幣 ----------

const isForeign = computed(() => form.currency !== BASE_CURRENCY)
const rateNote = ref('')
const rateLoading = ref(false)
// 編輯舊記錄時，載入完先開始自動搵匯率（唔好蓋走原本嘅匯率）
let rateReady = !props.id
let lookupSeq = 0

async function refreshRate() {
  rateNote.value = ''
  if (!isForeign.value) {
    form.rate = ''
    form.rateStatus = 'none'
    return
  }
  const seq = ++lookupSeq
  rateLoading.value = true
  const found = await lookupRate(form.currency, form.date)
  rateLoading.value = false
  if (seq !== lookupSeq) return
  if (!found) {
    form.rate = ''
    form.rateStatus = 'final'
    rateNote.value = '未有呢個幣種嘅匯率（可能冇網絡），請自己輸入。'
    return
  }
  form.rate = formatRate(found.rate)
  form.rateStatus = found.status
}

watch(
  () => [form.currency, form.date],
  () => {
    if (rateReady) void refreshRate()
  },
)

function onRateInput() {
  // 自己輸入嘅匯率當確定，唔會俾自動更新蓋走
  form.rateStatus = 'final'
  rateNote.value = ''
}

const rateStatusText = computed(() => {
  if (rateLoading.value) return '攞緊匯率…'
  if (form.rateStatus === 'provisional') return '暫用匯率：有網絡之後會自動改成當日匯率'
  return ''
})

const hkdPreview = computed(() => {
  const cents = parseAmount(form.amount)
  const rate = parseRate(form.rate)
  return cents && rate ? formatMoney(toHKD(cents, rate)) : ''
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
  const rate = isForeign.value ? parseRate(form.rate) : 1
  if (rate === null) {
    error.value = '請填匯率，例如 0.052'
    return
  }
  saving.value = true
  try {
    await saveTransaction(
      {
        type: form.type,
        date: form.date,
        amount: cents,
        currency: form.currency,
        fxRate: rate,
        fxStatus: form.rateStatus,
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
        <div class="amount-head">
          <label class="label" for="tx-amount">金額</label>
          <label class="sr-only" for="tx-currency">幣種</label>
          <select id="tx-currency" v-model="form.currency" class="currency">
            <option v-for="c in CURRENCIES" :key="c.code" :value="c.code">{{ c.code }} {{ c.name }}</option>
          </select>
        </div>
        <div class="amount-input">
          <span class="px-12 muted code" aria-hidden="true">{{ isForeign ? form.currency : '$' }}</span>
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

      <div v-if="isForeign" class="card card-pad fx">
        <div class="fx-row">
          <label class="label" for="tx-rate">1 {{ form.currency }} =</label>
          <input
            id="tx-rate"
            v-model="form.rate"
            class="input rate"
            inputmode="decimal"
            autocomplete="off"
            @input="onRateInput"
          />
          <span class="label">HKD</span>
        </div>
        <p v-if="hkdPreview" class="small">約 <span class="px-12">{{ hkdPreview }}</span>（統計用港幣計）</p>
        <p v-if="rateStatusText" class="small warn" role="status">{{ rateStatusText }}</p>
        <p v-if="rateNote" class="small warn" role="status">{{ rateNote }}</p>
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

.amount-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.currency {
  min-height: 36px;
  padding: 0 8px;
  border: 1px solid var(--line);
  background: var(--surface-2);
  color: var(--text);
  font-size: 14px;
}

.code {
  min-width: 28px;
}

.fx {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.fx-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.rate {
  max-width: 160px;
}

.warn {
  color: var(--accent);
}

.recurring-note {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
</style>
