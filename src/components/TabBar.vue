<script setup lang="ts">
import PixelSprite from './PixelSprite.vue'

defineProps<{ active?: string }>()
const emit = defineEmits<{ add: [] }>()
</script>

<template>
  <nav class="tabbar" aria-label="主選單">
    <RouterLink to="/" class="tab" :class="{ on: active === 'home' }">
      <PixelSprite sprite="icon-home" :scale="2" />
      <span>首頁</span>
    </RouterLink>
    <RouterLink to="/history" class="tab" :class="{ on: active === 'history' }">
      <PixelSprite sprite="icon-calendar" :scale="2" />
      <span>記錄</span>
    </RouterLink>
    <div class="fab-slot">
      <button type="button" class="fab" aria-label="新增記錄" @click="emit('add')">
        <PixelSprite sprite="icon-plus" :scale="2" />
      </button>
    </div>
    <RouterLink to="/stats" class="tab" :class="{ on: active === 'stats' }">
      <PixelSprite sprite="icon-chart" :scale="2" />
      <span>統計</span>
    </RouterLink>
    <RouterLink to="/settings" class="tab" :class="{ on: active === 'settings' }">
      <PixelSprite sprite="icon-settings" :scale="2" />
      <span>設定</span>
    </RouterLink>
  </nav>
</template>

<style scoped>
.tabbar {
  position: fixed;
  left: 50%;
  bottom: 0;
  z-index: 20;
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  width: 100%;
  max-width: 520px;
  height: calc(var(--tabbar-h) + var(--safe-bottom));
  padding: 0 8px var(--safe-bottom);
  background: var(--surface);
  border-top: 2px solid var(--line);
  transform: translateX(-50%);
}

.tab {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: var(--tabbar-h);
  color: var(--muted);
  font-family: var(--font-pixel);
  font-size: 12px;
  line-height: 12px;
  text-decoration: none;
}

.tab.on {
  color: var(--brand);
}

.fab-slot {
  display: flex;
  justify-content: center;
  height: var(--tabbar-h);
}

.fab {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  margin-top: -20px;
  padding: 0;
  border: 0;
  background: var(--brand);
  color: var(--bg);
  box-shadow: 0 0 16px var(--brand-glow);
}
</style>
