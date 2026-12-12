/**
 * MeowMo 嘅資料模型。
 * 所有會同步嘅記錄都有 id、createdAt、updatedAt，刪除時只會加 deletedAt（刪除標記），
 * 咁樣兩部機合併嘅時候先知道邊筆被刪咗。
 */

export interface Syncable {
  id: string
  /** 建立時間（毫秒）；預設資料用 0 */
  createdAt: number
  /** 最後修改時間（毫秒）；合併時新嘅蓋舊嘅。預設資料用 0，任何真修改都會贏 */
  updatedAt: number
  /** 刪除標記（毫秒）；有值即係已刪除 */
  deletedAt?: number
}

export type TxType = 'expense' | 'income'
export type MealType = 'breakfast' | 'lunch' | 'dinner'

export interface MealItem {
  name: string
  kcal?: number
}

export interface Meal extends Syncable {
  /** 本地日期 YYYY-MM-DD */
  date: string
  mealType?: MealType
  restaurant?: string
  homeCooked: boolean
  items: MealItem[]
  note?: string
  /** 相連嘅支出 */
  linkedTxId?: string
}

export type FxStatus = 'none' | 'provisional' | 'final'

export interface Transaction extends Syncable {
  type: TxType
  /** 本地日期 YYYY-MM-DD */
  date: string
  /** 原幣金額，以「分」做單位 */
  amount: number
  /** ISO 4217 幣種，預設 HKD */
  currency: string
  /** 1 原幣 = fxRate 港幣 */
  fxRate: number
  fxStatus: FxStatus
  /** 港幣金額（分），統計一律用呢個 */
  amountHKD: number
  categoryId: string
  paymentMethodId?: string
  note?: string
  /** 相連嘅一餐 */
  linkedMealId?: string
  /** 由邊條定期規則生成（M3） */
  recurringRuleId?: string
  recurringPeriodKey?: string
  /** 預留：日後帳戶功能 */
  accountId?: string
}

export interface Category extends Syncable {
  type: TxType
  name: string
  /** 像素 icon 嘅名；未有 icon 時用名嘅第一個字 */
  icon: string
  order: number
  /** 可以連結餐飲記錄 */
  foodRelated: boolean
  /** 預設類別 */
  builtIn: boolean
}

export interface PaymentMethod extends Syncable {
  name: string
  order: number
  /** 預設付款方式：唔可以改名或者刪除 */
  builtIn: boolean
}

export type Frequency = 'weekly' | 'monthly' | 'yearly'

/** 定期項目（月費、薪水等） */
export interface RecurringRule extends Syncable {
  type: TxType
  /** 名稱，例如「手機月費」；自動加入嘅收支用佢做備註 */
  name: string
  /** 港幣（分）；外幣喺 M6 先做 */
  amount: number
  currency: string
  categoryId: string
  paymentMethodId?: string
  frequency: Frequency
  /** 第一期；決定每週星期幾、每月幾號、每年幾月幾號 */
  startDate: string
  endDate?: string
  paused: boolean
  /** 由呢日開始先自動入數（恢復、改咗時間表、或者揀咗唔補舊數） */
  activeFrom?: string
}

/** 只存本機、唔同步嘅設定 */
export interface SettingRow {
  key: string
  value: unknown
}
