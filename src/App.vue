<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import AddSheet from './components/AddSheet.vue'
import ConfirmHost from './components/ConfirmHost.vue'
import TabBar from './components/TabBar.vue'
import { useToday } from './composables/useToday'
import { runRecurring } from './db/recurring'

const route = useRoute()
const addOpen = ref(false)

// App 開住過咗午夜：補返新一日嘅定期項目
const today = useToday()
watch(today, (date) => void runRecurring(date))

// 轉頁時收起新增選單
watch(
  () => route.fullPath,
  () => {
    addOpen.value = false
  },
)
</script>

<template>
  <div class="app-shell">
    <!-- 用 path 做 key：只改 query 時唔會重新載入頁面 -->
    <RouterView :key="route.path" />
    <TabBar v-if="route.meta.tab" :active="route.meta.tab" @add="addOpen = true" />
    <AddSheet v-if="addOpen" @close="addOpen = false" />
    <ConfirmHost />
  </div>
</template>
