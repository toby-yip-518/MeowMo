<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { pendingConfirm, settleConfirm } from '@/composables/useConfirm'

const dialog = ref<HTMLElement>()

// 預設焦點放喺「取消」，避免一撳 Enter 就刪咗嘢
watch(pendingConfirm, async (request) => {
  if (!request) return
  await nextTick()
  const buttons = dialog.value?.querySelectorAll<HTMLButtonElement>('button') ?? []
  const cancel = [...buttons].find((b) => b.dataset.value === 'cancel')
  ;(cancel ?? buttons[0])?.focus()
})

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && pendingConfirm.value) settleConfirm(null)
}

onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div v-if="pendingConfirm" class="backdrop" @click.self="settleConfirm(null)">
    <div ref="dialog" class="dialog" role="alertdialog" aria-modal="true" :aria-label="pendingConfirm.title">
      <h2 class="px-12">{{ pendingConfirm.title }}</h2>
      <p v-if="pendingConfirm.message" class="small muted">{{ pendingConfirm.message }}</p>
      <div class="actions">
        <button
          v-for="action in pendingConfirm.actions"
          :key="action.value"
          type="button"
          class="btn btn-block"
          :class="{
            'btn-primary': action.kind === 'primary',
            'btn-danger': action.kind === 'danger',
            'btn-ghost': action.kind === 'plain',
          }"
          :data-value="action.value"
          @click="settleConfirm(action.value)"
        >
          {{ action.label }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.backdrop {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(3, 3, 12, 0.72);
}

.dialog {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  max-width: 360px;
  padding: 20px;
  background: var(--surface);
  border: 2px solid var(--brand);
  box-shadow: 0 0 20px var(--brand-glow);
}

.actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 4px;
}
</style>
