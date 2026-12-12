<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import AddSheet from './components/AddSheet.vue'
import ConfirmHost from './components/ConfirmHost.vue'
import TabBar from './components/TabBar.vue'

const route = useRoute()
const addOpen = ref(false)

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
    <RouterView :key="route.fullPath" />
    <TabBar v-if="route.meta.tab" :active="route.meta.tab" @add="addOpen = true" />
    <AddSheet v-if="addOpen" @close="addOpen = false" />
    <ConfirmHost />
  </div>
</template>
