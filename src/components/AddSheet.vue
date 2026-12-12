<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'

const emit = defineEmits<{ close: [] }>()
const router = useRouter()
const firstButton = ref<HTMLButtonElement>()

function go(path: string) {
  emit('close')
  void router.push(path)
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') emit('close')
}

onMounted(() => {
  firstButton.value?.focus()
  window.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div class="backdrop" @click.self="emit('close')">
    <div class="sheet" role="dialog" aria-modal="true" aria-label="新增記錄">
      <button ref="firstButton" type="button" class="option" @click="go('/meal/new')">
        <span class="px-24">記一餐</span>
        <span class="small muted">食咗乜、卡路里，可以順手記支出</span>
      </button>
      <button type="button" class="option" @click="go('/tx/new?type=expense')">
        <span class="px-24">記支出</span>
      </button>
      <button type="button" class="option" @click="go('/tx/new?type=income')">
        <span class="px-24">記收入</span>
      </button>
      <button type="button" class="btn btn-ghost btn-block" @click="emit('close')">取消</button>
    </div>
  </div>
</template>

<style scoped>
.backdrop {
  position: fixed;
  inset: 0;
  z-index: 40;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: rgba(3, 3, 12, 0.72);
}

.sheet {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
  max-width: 520px;
  padding: 16px 16px calc(16px + var(--safe-bottom));
  background: var(--surface);
  border-top: 2px solid var(--brand);
  box-shadow: 0 -8px 24px var(--brand-glow);
}

.option {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  padding: 16px;
  border: 1px solid var(--line);
  background: var(--surface-2);
  color: var(--text);
  text-align: left;
}

.option:hover {
  border-color: var(--brand);
}
</style>
