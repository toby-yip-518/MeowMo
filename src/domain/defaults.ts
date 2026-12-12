import type { Category, PaymentMethod, TxType } from './types'

/**
 * 預設類別同付款方式用固定 ID，兩部機各自建立都係同一個 ID，同步時唔會重複。
 * createdAt / updatedAt 用 0：任何一部機真係改過，合併時都會贏。
 */

type CategorySeed = [id: string, name: string, icon: string, foodRelated?: boolean]

const EXPENSE: CategorySeed[] = [
  ['cat-exp-shopping', '購物', 'shopping'],
  ['cat-exp-food', '食物', 'food', true],
  ['cat-exp-phone', '手機', 'phone'],
  ['cat-exp-entertainment', '娛樂', 'entertainment'],
  ['cat-exp-education', '教育', 'education'],
  ['cat-exp-beauty', '美容', 'beauty'],
  ['cat-exp-sport', '運動', 'sport'],
  ['cat-exp-social', '社交', 'social'],
  ['cat-exp-transport', '交通', 'transport'],
  ['cat-exp-clothes', '衣服', 'clothes'],
  ['cat-exp-car', '汽車', 'car'],
  ['cat-exp-alcohol', '酒', 'alcohol', true],
  ['cat-exp-cigarette', '香煙', 'cigarette'],
  ['cat-exp-electronics', '電子', 'electronics'],
  ['cat-exp-travel', '旅行', 'travel'],
  ['cat-exp-medical', '醫療', 'medical'],
  ['cat-exp-pet', '寵物', 'pet'],
  ['cat-exp-repair', '維修', 'repair'],
  ['cat-exp-housing', '住房', 'housing'],
  ['cat-exp-home', '居家', 'home'],
  ['cat-exp-gift', '禮金', 'gift'],
  ['cat-exp-donation', '捐款', 'donation'],
  ['cat-exp-lottery', '彩票', 'lottery'],
  ['cat-exp-snack', '零食', 'snack', true],
  ['cat-exp-vegetable', '蔬菜', 'vegetable', true],
  ['cat-exp-fruit', '水果', 'fruit', true],
]

const INCOME: CategorySeed[] = [
  ['cat-inc-salary', '薪水', 'salary'],
  ['cat-inc-investment', '理財', 'investment'],
  ['cat-inc-parttime', '兼職', 'parttime'],
  ['cat-inc-gift', '禮金', 'gift'],
  ['cat-inc-other', '其他', 'other'],
]

function toCategories(type: TxType, seeds: CategorySeed[]): Category[] {
  return seeds.map(([id, name, icon, foodRelated = false], index) => ({
    id,
    type,
    name,
    icon,
    order: index,
    foodRelated,
    builtIn: true,
    createdAt: 0,
    updatedAt: 0,
  }))
}

export const DEFAULT_CATEGORIES: Category[] = [
  ...toCategories('expense', EXPENSE),
  ...toCategories('income', INCOME),
]

/** 記餐時「同時記支出」嘅預設類別 */
export const DEFAULT_FOOD_CATEGORY_ID = 'cat-exp-food'

export const DEFAULT_PAYMENT_METHODS: PaymentMethod[] = [
  ['pm-cash', '現金'],
  ['pm-octopus', '八達通'],
  ['pm-credit-card', '信用卡'],
  ['pm-bank-transfer', '銀行轉帳'],
  ['pm-e-wallet', '電子錢包'],
].map(([id, name], index) => ({
  id: id as string,
  name: name as string,
  order: index,
  builtIn: true,
  createdAt: 0,
  updatedAt: 0,
}))
