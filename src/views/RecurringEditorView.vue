<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watchEffect } from 'vue'
import CategoryGrid from '@/components/CategoryGrid.vue'
import { askConfirm } from '@/composables/useConfirm'
import { useGoBack } from '@/composables/useGoBack'
import { alive, db } from '@/db/db'
import { deleteRule, runRecurring, saveRule, setRulePaused } from '@/db/recurring'
import { addDays, formatDateLabel, isISODate, todayISO } from '@/domain/dates'
import { centsToInput, parseAmount } from '@/domain/money'
import { FREQUENCIES, describeSchedule, nextOccurrence, occurrencesBetween } from '@/domain/recurring'
import type { Frequency, RecurringRule, TxType } from '@/domain/types'
import { useCatalog } from '@/stores/catalog'

const props = defineProps<{ id?: string }>()
const goBack = useGoBack()
const catalog = useCatalog()
const today = todayISO()

const form = reactive({
  type: 'expense' as TxType,
  name: '',
  amount: '',
  categoryId: '',
  frequency: 'monthly' as Frequency,
  startDate: today,
  endDate: '',
  paymentMethodId: undefined as string | undefined,
})

const existing = ref<RecurringRule>()
const isEdit = computed(() => Boolean(props.id))
const loaded = ref(!props.id)
const saving = ref(false)
const error = ref('')
const nameInput = ref<HTMLInputElement>()

onMounted(async () => {
  if (!props.id) {
    await nextTick()
    nameInput.value?.focus()
    return
  }
  const rule = await db.recurringRules.get(props.id)
  if (!alive(rule)) {
    goBack()
    return
  }
  existing.value = rule
  Object.assign(form, {
    type: rule.type,
    name: rule.name,
    amount: centsToInput(rule.amount),
    categoryId: rule.categoryId,
    frequency: rule.frequency,
    startDate: rule.startDate,
    endDate: rule.endDate ?? '',
    paymentMethodId: rule.paymentMethodId,
  })
  loaded.value = true
})

// 呢個類型嘅類別；舊規則用緊已刪除嘅類別都照顯示
const categories = computed(() => {
  const list = catalog.byType(form.type)
  if (form.categoryId && !list.some((c) => c.id === form.categoryId)) {
    const current = catalog.categoryById.get(form.categoryId)
    if (current && current.type === form.type) return [...list, current]
  }
  return list
})

watchEffect(() => {
  if (!loaded.value || !categories.value.length) return
  if (!categories.value.some((c) => c.id === form.categoryId)) form.categoryId = categories.value[0]!.id
})

const schedule = computed(() =>
  isISODate(form.startDate) ? describeSchedule({ frequency: form.frequency, startDate: form.startDate }) : '',
)

// 預覽之後三期（由聽日或者開始日期起）
const preview = computed(() => {
  if (!isISODate(form.startDate)) return []
  const tomorrow = addDays(today, 1)
  const from = form.startDate > tomorrow ? form.startDate : tomorrow
  const horizon = addDays(from, 1200)
  const end = form.endDate && isISODate(form.endDate) && form.endDate < horizon ? form.endDate : horizon
  return occurrencesBetween({ frequency: form.frequency, startDate: form.startDate }, from, end)
    .slice(0, 3)
    .map((o) => formatDateLabel(o.date))
})

const ended = computed(() => Boolean(existing.value?.endDate && existing.value.endDate < today))
const statusLabel = computed(() => {
  if (!existing.value) return ''
  if (existing.value.paused) return '已暫停'
  return ended.value ? '已完結' : '進行中'
})
const statusText = computed(() => {
  const rule = existing.value
  if (!rule) return ''
  if (rule.paused) return '暫停期間唔會入數；恢復之後由嗰日開始計，唔會補返暫停期間嘅數。'
  const next = nextOccurrence(rule, today)
  return next ? `下一期：${formatDateLabel(next)}` : '已經冇之後嘅期數。'
})

function togglePayment(id: string) {
  form.paymentMethodId = form.paymentMethodId === id ? undefined : id
}

async function save() {
  error.value = ''
  const name = form.name.trim()
  const cents = parseAmount(form.amount)
  if (!name) {
    error.value = '請填名稱，例如「手機月費」'
    return
  }
  if (cents === null || cents === 0) {
    error.value = '請填金額，例如 168'
    return
  }
  if (!form.categoryId) {
    error.value = '請揀類別'
    return
  }
  if (!isISODate(form.startDate)) {
    error.value = '請揀開始日期'
    return
  }
  if (form.endDate && !isISODate(form.endDate)) {
    error.value = '結束日期格式唔啱'
    return
  }
  if (form.endDate && form.endDate < form.startDate) {
    error.value = '結束日期唔可以早過開始日期'
    return
  }

  // 新增而開始日期喺今日之前：問要唔要補返之前嘅期數
  let backfill: boolean | undefined
  if (!isEdit.value) {
    const yesterday = addDays(today, -1)
    const until = form.endDate && form.endDate < yesterday ? form.endDate : yesterday
    const past = occurrencesBetween({ frequency: form.frequency, startDate: form.startDate }, form.startDate, until)
    if (past.length) {
      const choice = await askConfirm({
        title: '要唔要補返之前嘅數？',
        message: `開始日期喺今日之前，之前有 ${past.length} 期（${formatDateLabel(past[0]!.date)} 起）。`,
        actions: [
          { label: `補返 ${past.length} 期`, value: 'yes', kind: 'primary' },
          { label: '唔使，由今日開始計', value: 'no', kind: 'plain' },
          { label: '取消', value: 'cancel', kind: 'plain' },
        ],
      })
      if (choice !== 'yes' && choice !== 'no') return
      backfill = choice === 'yes'
    }
  }

  saving.value = true
  try {
    await saveRule(
      {
        type: form.type,
        name,
        amount: cents,
        categoryId: form.categoryId,
        paymentMethodId: form.paymentMethodId,
        frequency: form.frequency,
        startDate: form.startDate,
        endDate: form.endDate || undefined,
      },
      { id: props.id, today, backfill },
    )
    await runRecurring(today)
    goBack()
  } catch (e) {
    error.value = e instanceof Error ? e.message : '儲存唔到，請再試一次'
  } finally {
    saving.value = false
  }
}

async function togglePause() {
  const rule = existing.value
  if (!props.id || !rule) return
  await setRulePaused(props.id, !rule.paused, today)
  existing.value = await db.recurringRules.get(props.id)
  if (rule.paused) await runRecurring(today)
}

async function remove() {
  if (!props.id) return
  const choice = await askConfirm({
    title: `刪除「${existing.value?.name ?? form.name}」？`,
    message: '之後唔會再自動入數；已經入咗數嘅記錄會保留。',
    actions: [
      { label: '刪除', value: 'delete', kind: 'danger' },
      { label: '取消', value: 'cancel', kind: 'plain' },
    ],
  })
  if (choice !== 'delete') return
  await deleteRule(props.id)
  goBack()
}
</script>

<template>
  <div>
    <header class="topbar">
      <button type="button" class="btn btn-ghost btn-small" @click="goBack">取消</button>
      <h1 class="topbar-title">{{ isEdit ? '改定期項目' : '新增定期項目' }}</h1>
      <button type="button" class="btn btn-primary btn-small" :disabled="saving || !loaded" @click="save">儲存</button>
    </header>

    <form v-if="loaded" class="page page-editor" novalidate @submit.prevent="save">
      <p v-if="error" class="error" role="alert">{{ error }}</p>

      <section v-if="isEdit && existing" class="card card-pad status" aria-label="狀態">
        <div class="status-row">
          <span class="px-12" :class="{ muted: existing.paused || ended }">{{ statusLabel }}</span>
          <button v-if="!ended" type="button" class="btn btn-small" @click="togglePause">
            {{ existing.paused ? '恢復' : '暫停' }}
          </button>
        </div>
        <p class="small muted">{{ statusText }}</p>
        <RouterLink class="px-12 link" :to="{ path: '/history', query: { view: 'list', q: existing.name } }">
          睇已經入咗數嘅記錄 ›
        </RouterLink>
      </section>

      <div class="segmented" role="radiogroup" aria-label="類型">
        <button type="button" role="radio" :aria-checked="form.type === 'expense'" @click="form.type = 'expense'">
          支出
        </button>
        <button type="button" role="radio" :aria-checked="form.type === 'income'" @click="form.type = 'income'">
          收入
        </button>
      </div>

      <div class="field">
        <label class="label" for="rule-name">名稱</label>
        <input
          id="rule-name"
          ref="nameInput"
          v-model="form.name"
          class="input"
          maxlength="20"
          placeholder="例如：手機月費"
          autocomplete="off"
        />
      </div>

      <div class="field">
        <label class="label" for="rule-amount">每期金額（港幣）</label>
        <div class="amount-input">
          <span class="px-24 muted" aria-hidden="true">$</span>
          <input
            id="rule-amount"
            v-model="form.amount"
            class="input"
            inputmode="decimal"
            placeholder="0.00"
            autocomplete="off"
          />
        </div>
        <p v-if="isEdit" class="small muted">改金額只會影響之後嘅期數，已經入咗數嘅記錄唔變。</p>
      </div>

      <fieldset class="fs">
        <legend class="label">類別</legend>
        <CategoryGrid v-model="form.categoryId" :categories="categories" />
      </fieldset>

      <fieldset class="fs">
        <legend class="label">頻率</legend>
        <div class="chips">
          <button
            v-for="f in FREQUENCIES"
            :key="f.value"
            type="button"
            class="chip"
            :aria-pressed="form.frequency === f.value"
            @click="form.frequency = f.value"
          >
            {{ f.label }}
          </button>
        </div>
      </fieldset>

      <div class="field">
        <label class="label" for="rule-start">開始日期（第一期）</label>
        <input id="rule-start" v-model="form.startDate" class="input" type="date" required />
        <p v-if="schedule" class="small muted">{{ schedule }}</p>
        <p v-if="isEdit" class="small muted">改咗頻率或者開始日期，由今日起計，唔會補返之前嘅數。</p>
      </div>

      <div class="field">
        <label class="label" for="rule-end">結束日期（可以唔填）</label>
        <div class="inline">
          <input id="rule-end" v-model="form.endDate" class="input" type="date" />
          <button v-if="form.endDate" type="button" class="btn btn-small" @click="form.endDate = ''">清除</button>
        </div>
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

      <section v-if="preview.length" class="card card-pad" aria-label="之後幾期">
        <p class="label">之後三期</p>
        <ul class="preview small">
          <li v-for="d in preview" :key="d">{{ d }}</li>
        </ul>
      </section>

      <button v-if="isEdit" type="button" class="btn btn-danger btn-block" @click="remove">刪除定期項目</button>
    </form>
  </div>
</template>

<style scoped>
.status {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.status-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.inline {
  display: flex;
  align-items: center;
  gap: 8px;
}

.preview {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 8px;
}
</style>
