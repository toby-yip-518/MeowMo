<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { askConfirm } from '@/composables/useConfirm'
import { useGoBack } from '@/composables/useGoBack'
import { useLiveQuery } from '@/composables/useLiveQuery'
import { alive, db } from '@/db/db'
import { deleteMeal, saveMeal, type LinkedExpenseInput } from '@/db/meals'
import { foodSuggestions, type FoodSuggestions } from '@/db/queries'
import { isISODate, todayISO } from '@/domain/dates'
import { DEFAULT_FOOD_CATEGORY_ID } from '@/domain/defaults'
import { MEAL_TYPES, parseKcal } from '@/domain/meal'
import { centsToInput, parseAmount } from '@/domain/money'
import type { MealItem, MealType } from '@/domain/types'
import { useCatalog } from '@/stores/catalog'

const props = defineProps<{ id?: string }>()
const route = useRoute()
const goBack = useGoBack()
const catalog = useCatalog()

interface ItemDraft {
  key: number
  name: string
  kcal: string
}
let nextKey = 0
const newItem = (name = '', kcal = ''): ItemDraft => ({ key: nextKey++, name, kcal })

const queryDate = typeof route.query.date === 'string' && isISODate(route.query.date) ? route.query.date : todayISO()

const form = reactive({
  date: queryDate,
  mealType: undefined as MealType | undefined,
  restaurant: '',
  homeCooked: false,
  items: [newItem()] as ItemDraft[],
  note: '',
  withExpense: false,
  amount: '',
  categoryId: DEFAULT_FOOD_CATEGORY_ID,
  paymentMethodId: undefined as string | undefined,
})

const isEdit = computed(() => Boolean(props.id))
const loaded = ref(!props.id)
const hadExpense = ref(false)
const saving = ref(false)
const error = ref('')

const suggestions = useLiveQuery(
  () => foodSuggestions(),
  { foods: new Map(), restaurants: [] } as FoodSuggestions,
)
const foodNames = computed(() => [...suggestions.value.foods.keys()])

onMounted(async () => {
  if (!props.id) return
  const meal = await db.meals.get(props.id)
  if (!alive(meal)) {
    goBack()
    return
  }
  form.date = meal.date
  form.mealType = meal.mealType
  form.restaurant = meal.restaurant ?? ''
  form.homeCooked = meal.homeCooked
  form.items = meal.items.length
    ? meal.items.map((it) => newItem(it.name, it.kcal === undefined ? '' : String(it.kcal)))
    : [newItem()]
  form.note = meal.note ?? ''
  if (meal.linkedTxId) {
    const tx = await db.transactions.get(meal.linkedTxId)
    if (alive(tx)) {
      hadExpense.value = true
      form.withExpense = true
      form.amount = centsToInput(tx.amountHKD)
      form.categoryId = tx.categoryId
      form.paymentMethodId = tx.paymentMethodId
    }
  }
  loaded.value = true
})

function toggleMealType(t: MealType) {
  form.mealType = form.mealType === t ? undefined : t
}

function addItem() {
  form.items.push(newItem())
}

function removeItem(key: number) {
  if (form.items.length > 1) form.items = form.items.filter((it) => it.key !== key)
}

/** 揀咗以前食過嘅嘢：自動填返上次嘅卡路里 */
async function fillKcal(item: ItemDraft) {
  const name = item.name.trim()
  if (!name || item.kcal.trim()) return
  // 建議清單未讀完（啱啱開頁）就直接查一次
  const foods = suggestions.ready.value ? suggestions.value.foods : (await foodSuggestions()).foods
  const kcal = foods.get(name)
  if (kcal !== undefined && !item.kcal.trim()) item.kcal = String(kcal)
}

function togglePayment(id: string) {
  form.paymentMethodId = form.paymentMethodId === id ? undefined : id
}

const totalKcal = computed(() => form.items.reduce((sum, it) => sum + (parseKcal(it.kcal) ?? 0), 0))

// 食物相關類別；如果呢筆支出原本用緊其他類別，都照顯示
const expenseCategories = computed(() => {
  const list = catalog.foodCategories
  if (!list.some((c) => c.id === form.categoryId)) {
    const current = catalog.categoryById.get(form.categoryId)
    if (current) return [...list, current]
  }
  return list
})

async function save() {
  error.value = ''
  if (!isISODate(form.date)) {
    error.value = '請揀日期'
    return
  }

  const items: MealItem[] = []
  for (const it of form.items) {
    const name = it.name.trim()
    const kcal = parseKcal(it.kcal)
    if (!name) {
      if (it.kcal.trim()) {
        error.value = '有一樣嘢填咗卡路里但冇名，請補返食物名'
        return
      }
      continue
    }
    if (kcal === null) {
      error.value = `「${name}」嘅卡路里要係 0 至 99999 嘅整數`
      return
    }
    items.push({ name, kcal })
  }
  if (!items.length) {
    error.value = '最少要填一樣食物'
    return
  }

  let expense: LinkedExpenseInput | null = null
  if (form.withExpense) {
    const cents = parseAmount(form.amount)
    if (cents === null || cents === 0) {
      error.value = '請填支出金額，例如 52 或者 52.5'
      return
    }
    expense = { amount: cents, categoryId: form.categoryId, paymentMethodId: form.paymentMethodId }
  }

  saving.value = true
  try {
    await saveMeal(
      {
        date: form.date,
        mealType: form.mealType,
        restaurant: form.restaurant.trim() || undefined,
        homeCooked: form.homeCooked,
        items,
        note: form.note.trim() || undefined,
      },
      expense,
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
  const meal = await db.meals.get(props.id)
  const withExpense = Boolean(meal?.linkedTxId)
  const choice = await askConfirm(
    withExpense
      ? {
          title: '刪除呢餐？',
          message: '呢餐連住一筆支出。',
          actions: [
            { label: '連支出一齊刪', value: 'both', kind: 'danger' },
            { label: '只刪呢餐，保留支出', value: 'meal', kind: 'plain' },
            { label: '取消', value: 'cancel', kind: 'plain' },
          ],
        }
      : {
          title: '刪除呢餐？',
          actions: [
            { label: '刪除', value: 'meal', kind: 'danger' },
            { label: '取消', value: 'cancel', kind: 'plain' },
          ],
        },
  )
  if (choice !== 'both' && choice !== 'meal') return
  await deleteMeal(props.id, choice === 'both')
  goBack()
}
</script>

<template>
  <div>
    <header class="topbar">
      <button type="button" class="btn btn-ghost btn-small" @click="goBack">取消</button>
      <h1 class="topbar-title">{{ isEdit ? '改呢餐' : '記一餐' }}</h1>
      <button type="button" class="btn btn-primary btn-small" :disabled="saving || !loaded" @click="save">儲存</button>
    </header>

    <form v-if="loaded" class="page page-editor" novalidate @submit.prevent="save">
      <p v-if="error" class="error" role="alert">{{ error }}</p>

      <div class="field">
        <label class="label" for="meal-date">日期</label>
        <input id="meal-date" v-model="form.date" class="input" type="date" required />
      </div>

      <fieldset class="fs">
        <legend class="label">餐別（可以唔揀）</legend>
        <div class="chips">
          <button
            v-for="t in MEAL_TYPES"
            :key="t.value"
            type="button"
            class="chip"
            :aria-pressed="form.mealType === t.value"
            @click="toggleMealType(t.value)"
          >
            {{ t.label }}
          </button>
        </div>
      </fieldset>

      <div class="field">
        <label class="label" for="meal-restaurant">餐廳（可以留空）</label>
        <div class="inline">
          <input
            id="meal-restaurant"
            v-model="form.restaurant"
            class="input"
            list="restaurant-list"
            placeholder="例如：茶餐廳"
            autocomplete="off"
            :disabled="form.homeCooked"
          />
          <button type="button" class="chip tall" :aria-pressed="form.homeCooked" @click="form.homeCooked = !form.homeCooked">
            自己煮
          </button>
        </div>
        <datalist id="restaurant-list">
          <option v-for="r in suggestions.restaurants" :key="r" :value="r" />
        </datalist>
      </div>

      <fieldset class="fs">
        <legend class="label">食物</legend>
        <div class="items">
          <div v-for="(item, i) in form.items" :key="item.key" class="item">
            <label class="sr-only" :for="`food-${item.key}`">第 {{ i + 1 }} 樣食物</label>
            <input
              :id="`food-${item.key}`"
              v-model="item.name"
              class="input"
              list="food-list"
              placeholder="食物名"
              autocomplete="off"
              @change="fillKcal(item)"
            />
            <label class="sr-only" :for="`kcal-${item.key}`">{{ item.name || `第 ${i + 1} 樣食物` }}嘅卡路里</label>
            <input
              :id="`kcal-${item.key}`"
              v-model="item.kcal"
              class="input kcal"
              inputmode="numeric"
              placeholder="kcal"
              autocomplete="off"
            />
            <button
              type="button"
              class="icon-btn"
              :disabled="form.items.length === 1"
              :aria-label="`刪除第 ${i + 1} 樣食物`"
              @click="removeItem(item.key)"
            >
              ×
            </button>
          </div>
        </div>
        <datalist id="food-list">
          <option v-for="n in foodNames" :key="n" :value="n" />
        </datalist>
        <div class="items-foot">
          <button type="button" class="btn btn-small" @click="addItem">＋ 加一樣</button>
          <span class="px-12 muted">合共 {{ totalKcal.toLocaleString('en-US') }} kcal</span>
        </div>
      </fieldset>

      <div class="field">
        <label class="label" for="meal-note">備註</label>
        <textarea id="meal-note" v-model="form.note" class="input" rows="2"></textarea>
      </div>

      <section class="card card-pad expense" aria-label="支出">
        <label class="check">
          <input v-model="form.withExpense" type="checkbox" />
          同時記支出
        </label>
        <p v-if="hadExpense && !form.withExpense" class="small muted">儲存之後會刪除相連嘅支出。</p>
        <template v-if="form.withExpense">
          <div class="field">
            <label class="label" for="meal-amount">金額（港幣）</label>
            <div class="amount-input">
              <span class="px-24 muted" aria-hidden="true">$</span>
              <input
                id="meal-amount"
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
            <div class="chips">
              <button
                v-for="c in expenseCategories"
                :key="c.id"
                type="button"
                class="chip"
                :aria-pressed="form.categoryId === c.id"
                @click="form.categoryId = c.id"
              >
                {{ c.name }}
              </button>
            </div>
          </fieldset>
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
        </template>
      </section>

      <button v-if="isEdit" type="button" class="btn btn-danger btn-block" @click="remove">刪除呢餐</button>
    </form>
  </div>
</template>

<style scoped>
.inline {
  display: flex;
  gap: 8px;
}

.chip.tall {
  min-height: 44px;
}

.items {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.item {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 88px 36px;
  align-items: center;
  gap: 8px;
}

.item .icon-btn {
  height: 44px;
}

.items-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 10px;
}

.expense {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
</style>
