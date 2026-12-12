<script setup lang="ts">
import { computed } from 'vue'
import { CATEGORY_ICONS, hasIcon } from '@/pixel/categoryIcons'
import { composeRows } from '@/pixel/compose'

/** 類別圖示：有像素 icon 就用 icon，冇就用類別名嘅第一個字 */
const props = withDefaults(defineProps<{ name: string; icon?: string; size?: number; active?: boolean }>(), {
  size: 32,
})

const glyph = computed(() => Array.from(props.name.trim())[0] ?? '?')
const fontSize = computed(() => (props.size >= 44 ? 24 : 12))
const sprite = computed(() => (hasIcon(props.icon) ? composeRows(CATEGORY_ICONS[props.icon]!) : undefined))
const scale = computed(() => (props.size >= 44 ? 3 : 2))
</script>

<template>
  <span
    class="badge"
    :class="{ active }"
    :style="{ width: `${size}px`, height: `${size}px`, fontSize: `${fontSize}px`, lineHeight: `${fontSize}px` }"
    aria-hidden="true"
  >
    <svg
      v-if="sprite"
      :width="sprite.width * scale"
      :height="sprite.height * scale"
      :viewBox="`0 0 ${sprite.width} ${sprite.height}`"
      shape-rendering="crispEdges"
    >
      <path v-for="layer in sprite.layers" :key="layer.key" :d="layer.d" :fill="layer.fill" />
    </svg>
    <template v-else>{{ glyph }}</template>
  </span>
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
