<script setup lang="ts">
import { ICON_CHOICES, ICON_LABELS } from '@/pixel/categoryIcons'
import CategoryBadge from './CategoryBadge.vue'

/** 揀類別 icon；空字串 = 用名嘅第一個字 */
defineProps<{ name: string }>()
const model = defineModel<string>({ default: '' })
</script>

<template>
  <fieldset class="fs">
    <legend class="label">圖示</legend>
    <div class="icons" role="radiogroup" aria-label="圖示">
      <button
        type="button"
        role="radio"
        class="pick"
        :aria-checked="model === ''"
        aria-label="用名嘅第一個字"
        @click="model = ''"
      >
        <CategoryBadge :name="name || '字'" :active="model === ''" />
      </button>
      <button
        v-for="key in ICON_CHOICES"
        :key="key"
        type="button"
        role="radio"
        class="pick"
        :aria-checked="model === key"
        :aria-label="ICON_LABELS[key] ?? key"
        @click="model = key"
      >
        <CategoryBadge :name="name" :icon="key" :active="model === key" />
      </button>
    </div>
  </fieldset>
</template>

<style scoped>
.icons {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(40px, 1fr));
  gap: 6px;
}

.pick {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 0;
  border: 0;
  background: none;
}
</style>
