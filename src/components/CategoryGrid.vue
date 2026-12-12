<script setup lang="ts">
import type { Category } from '@/domain/types'
import CategoryBadge from './CategoryBadge.vue'

defineProps<{ categories: Category[] }>()
const model = defineModel<string>()
</script>

<template>
  <div class="grid" role="radiogroup" aria-label="類別">
    <button
      v-for="c in categories"
      :key="c.id"
      type="button"
      role="radio"
      class="tile"
      :class="{ on: model === c.id }"
      :aria-checked="model === c.id"
      @click="model = c.id"
    >
      <CategoryBadge :name="c.name" :icon="c.icon" :size="48" :active="model === c.id" />
      <span class="name">{{ c.name }}</span>
    </button>
  </div>
</template>

<style scoped>
.grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px 8px;
}

.tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 4px 0;
  border: 0;
  background: none;
  color: var(--muted);
}

.tile.on {
  color: var(--brand);
}

.name {
  max-width: 100%;
  overflow: hidden;
  font-family: var(--font-pixel);
  font-size: 12px;
  line-height: 12px;
  white-space: nowrap;
  text-overflow: ellipsis;
}
</style>
