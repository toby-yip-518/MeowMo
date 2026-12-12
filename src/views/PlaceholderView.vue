<script setup lang="ts">
import { useRoute } from 'vue-router'
import PixelSprite from '@/components/PixelSprite.vue'

const route = useRoute()
</script>

<template>
  <main class="page">
    <h1 class="px-24 page-title">{{ route.meta.title }}</h1>
    <div class="card empty">
      <PixelSprite sprite="sleep" cat="cow" :scale="4" accent="#B88CFF" />
      <p class="px-12">呢頁喺 {{ route.meta.milestone }} 先做</p>
      <p class="small">{{ route.meta.description }}</p>
    </div>
  </main>
</template>
