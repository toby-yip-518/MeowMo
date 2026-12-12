<script setup lang="ts">
import { ref } from 'vue'
import { askConfirm } from '@/composables/useConfirm'
import { useGoBack } from '@/composables/useGoBack'
import {
  MAX_NAME_LENGTH,
  addPaymentMethod,
  deletePaymentMethod,
  movePaymentMethod,
  renamePaymentMethod,
} from '@/db/catalog'
import type { PaymentMethod } from '@/domain/types'
import { useCatalog } from '@/stores/catalog'

const catalog = useCatalog()
const goBack = useGoBack()

const editingId = ref<string | null>(null)
const editName = ref('')
const newName = ref('')
const error = ref('')

const message = (e: unknown) => (e instanceof Error ? e.message : '做唔到，請再試一次')

function startEdit(p: PaymentMethod) {
  editingId.value = p.id
  editName.value = p.name
  error.value = ''
}

async function saveEdit() {
  if (!editingId.value) return
  try {
    await renamePaymentMethod(editingId.value, editName.value)
    editingId.value = null
    error.value = ''
  } catch (e) {
    error.value = message(e)
  }
}

async function remove(p: PaymentMethod) {
  const choice = await askConfirm({
    title: `刪除「${p.name}」？`,
    message: '已經記咗嘅收支會保留，照樣顯示呢個付款方式。',
    actions: [
      { label: '刪除', value: 'delete', kind: 'danger' },
      { label: '取消', value: 'cancel', kind: 'plain' },
    ],
  })
  if (choice !== 'delete') return
  try {
    await deletePaymentMethod(p.id)
    editingId.value = null
  } catch (e) {
    error.value = message(e)
  }
}

async function add() {
  error.value = ''
  try {
    await addPaymentMethod(newName.value)
    newName.value = ''
  } catch (e) {
    error.value = message(e)
  }
}
</script>

<template>
  <div>
    <header class="topbar">
      <button type="button" class="btn btn-ghost btn-small" @click="goBack">返回</button>
      <h1 class="topbar-title">付款方式</h1>
      <span></span>
    </header>

    <main class="page page-editor">
      <p class="small muted">預設嘅五個付款方式固定保留；自己加嘅可以改名同刪除。記收支時可以唔揀。</p>
      <p v-if="error" class="error" role="alert">{{ error }}</p>

      <ul class="list">
        <li v-for="(p, i) in catalog.activePaymentMethods" :key="p.id">
          <div class="list-item">
            <div class="row">
              <span class="list-main">
                <span class="list-title">{{ p.name }}</span>
              </span>
              <span v-if="p.builtIn" class="tag">預設</span>
              <button type="button" class="icon-btn" :disabled="i === 0" :aria-label="`將${p.name}向上移`" @click="movePaymentMethod(p.id, -1)">▲</button>
              <button
                type="button"
                class="icon-btn"
                :disabled="i === catalog.activePaymentMethods.length - 1"
                :aria-label="`將${p.name}向下移`"
                @click="movePaymentMethod(p.id, 1)"
              >
                ▼
              </button>
              <button
                v-if="!p.builtIn"
                type="button"
                class="btn btn-small"
                :aria-expanded="editingId === p.id"
                @click="editingId === p.id ? (editingId = null) : startEdit(p)"
              >
                改
              </button>
            </div>
            <form v-if="editingId === p.id" class="edit" @submit.prevent="saveEdit">
              <label class="label" :for="`pm-name-${p.id}`">名稱</label>
              <input :id="`pm-name-${p.id}`" v-model="editName" class="input" :maxlength="MAX_NAME_LENGTH" autocomplete="off" />
              <div class="edit-actions">
                <button type="submit" class="btn btn-primary btn-small">儲存</button>
                <button type="button" class="btn btn-ghost btn-small" @click="editingId = null">取消</button>
                <button type="button" class="btn btn-danger btn-small" @click="remove(p)">刪除</button>
              </div>
            </form>
          </div>
        </li>
      </ul>

      <form class="card card-pad add" @submit.prevent="add">
        <label class="label" for="new-pm">新增付款方式</label>
        <div class="add-row">
          <input id="new-pm" v-model="newName" class="input" :maxlength="MAX_NAME_LENGTH" placeholder="例如：AlipayHK" autocomplete="off" />
          <button type="submit" class="btn btn-primary">加</button>
        </div>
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
