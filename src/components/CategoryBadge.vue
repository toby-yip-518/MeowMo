<script setup lang="ts">
import { computed } from 'vue'

/**
 * 類別圖示。像素 icon 喺 M7 先畫，而家先用類別名嘅第一個字。
 */
const props = withDefaults(defineProps<{ name: string; size?: number; active?: boolean }>(), { size: 32 })

const glyph = computed(() => Array.from(props.name.trim())[0] ?? '?')
const fontSize = computed(() => (props.size >= 44 ? 24 : 12))
</script>

<template>
  <span
    class="badge"
    :class="{ active }"
    :style="{ width: `${size}px`, height: `${size}px`, fontSize: `${fontSize}px`, lineHeight: `${fontSize}px` }"
    aria-hidden="true"
    >{{ glyph }}</span
  >
</template>

<style scoped>
.badge {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--line);
  background: var(--surface-2);
  color: var(--text);
  font-family: var(--font-pixel);
}

.badge.active {
  border-color: var(--brand);
  color: var(--brand);
  box-shadow: 0 0 8px var(--brand-glow);
}
</style>
