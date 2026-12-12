<script setup lang="ts">
import { computed, ref } from 'vue'
import CategoryBadge from '@/components/CategoryBadge.vue'
import IconPicker from '@/components/IconPicker.vue'
import { askConfirm } from '@/composables/useConfirm'
import { useGoBack } from '@/composables/useGoBack'
import { MAX_NAME_LENGTH, addCategory, deleteCategory, moveCategory, updateCategory } from '@/db/catalog'
import type { Category, TxType } from '@/domain/types'
import { useCatalog } from '@/stores/catalog'

const catalog = useCatalog()
const goBack = useGoBack()

const type = ref<TxType>('expense')
const list = computed(() => catalog.byType(type.value))

const editingId = ref<string | null>(null)
const editName = ref('')
const editFood = ref(false)
const editIcon = ref('')
const newIcon = ref('')
const newName = ref('')
const newFood = ref(false)
const error = ref('')

const message = (e: unknown) => (e instanceof Error ? e.message : '做唔到，請再試一次')

function switchType(t: TxType) {
  type.value = t
  editingId.value = null
  error.value = ''
}

function startEdit(c: Category) {
  editingId.value = c.id
  editName.value = c.name
  editFood.value = c.foodRelated
  editIcon.value = c.icon
  error.value = ''
}

async function saveEdit() {
  if (!editingId.value) return
  try {
    await updateCategory(editingId.value, { name: editName.value, foodRelated: editFood.value, icon: editIcon.value })
    editingId.value = null
    error.value = ''
  } catch (e) {
    error.value = message(e)
  }
}

async function remove(c: Category) {
  const choice = await askConfirm({
    title: `刪除「${c.name}」？`,
    message: '已經記咗嘅收支會保留，照樣顯示呢個類別名。',
    actions: [
      { label: '刪除', value: 'delete', kind: 'danger' },
      { label: '取消', value: 'cancel', kind: 'plain' },
    ],
  })
  if (choice !== 'delete') return
  await deleteCategory(c.id)
  editingId.value = null
}

async function add() {
  error.value = ''
  try {
    await addCategory(type.value, newName.value, newFood.value, newIcon.value)
    newName.value = ''
    newFood.value = false
    newIcon.value = ''
  } catch (e) {
    error.value = message(e)
  }
}
</script>

<template>
  <div>
    <header class="topbar">
      <button type="button" class="btn btn-ghost btn-small" @click="goBack">返回</button>
      <h1 class="topbar-title">類別</h1>
      <span></span>
    </header>

    <main class="page page-editor">
      <div class="segmented" role="radiogroup" aria-label="類型">
        <button type="button" role="radio" :aria-checked="type === 'expense'" @click="switchType('expense')">支出</button>
        <button type="button" role="radio" :aria-checked="type === 'income'" @click="switchType('income')">收入</button>
      </div>

      <p v-if="error" class="error" role="alert">{{ error }}</p>

      <ul class="list">
        <li v-for="(c, i) in list" :key="c.id">
          <div class="list-item">
            <div class="row">
              <CategoryBadge :name="c.name" :icon="c.icon" />
              <span class="list-main">
                <span class="list-title">{{ c.name }}</span>
                <span v-if="c.foodRelated" class="list-sub">食物相關，可以連結一餐</span>
              </span>
              <button type="button" class="icon-btn" :disabled="i === 0" :aria-label="`將${c.name}向上移`" @click="moveCategory(c.id, -1)">▲</button>
              <button type="button" class="icon-btn" :disabled="i === list.length - 1" :aria-label="`將${c.name}向下移`" @click="moveCategory(c.id, 1)">▼</button>
              <button type="button" class="btn btn-small" :aria-expanded="editingId === c.id" @click="editingId === c.id ? (editingId = null) : startEdit(c)">改</button>
            </div>
            <form v-if="editingId === c.id" class="edit" @submit.prevent="saveEdit">
              <label class="label" :for="`cat-name-${c.id}`">名稱</label>
              <input :id="`cat-name-${c.id}`" v-model="editName" class="input" :maxlength="MAX_NAME_LENGTH" autocomplete="off" />
              <label v-if="type === 'expense'" class="check">
                <input v-model="editFood" type="checkbox" />
                食物相關（記餐時可以揀，亦可以連結一餐）
              </label>
              <IconPicker v-model="editIcon" :name="editName" />
              <div class="edit-actions">
                <button type="submit" class="btn btn-primary btn-small">儲存</button>
                <button type="button" class="btn btn-ghost btn-small" @click="editingId = null">取消</button>
                <button type="button" class="btn btn-danger btn-small" @click="remove(c)">刪除</button>
              </div>
            </form>
          </div>
        </li>
      </ul>

      <form class="card card-pad add" @submit.prevent="add">
        <label class="label" for="new-cat">新增{{ type === 'expense' ? '支出' : '收入' }}類別</label>
        <div class="add-row">
          <input id="new-cat" v-model="newName" class="input" :maxlength="MAX_NAME_LENGTH" placeholder="例如：咖啡" autocomplete="off" />
          <button type="submit" class="btn btn-primary">加</button>
        </div>
        <label v-if="type === 'expense'" class="check">
          <input v-model="newFood" type="checkbox" />
          食物相關
        </label>
        <IconPicker v-model="newIcon" :name="newName" />
      </form>
    </main>
  </div>
</template>

<style scoped>
.list-item {
  border-bottom: 1px solid var(--line);
}

.row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 56px;
  padding: 8px 12px;
}

.edit {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 4px 12px 14px;
}

.edit-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.edit-actions .btn-danger {
  margin-left: auto;
}

.add {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.add-row {
  display: flex;
  gap: 8px;
}
</style>
