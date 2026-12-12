<script setup lang="ts">
import { computed } from 'vue'
import { composeSprite } from '@/pixel/compose'
import type { CatColorKey, SpriteName } from '@/pixel/sprites'

const props = withDefaults(
  defineProps<{
    sprite: SpriteName
    cat?: CatColorKey
    /** 每格幾多 px */
    scale?: number
    accent?: string
    accent2?: string
    /** icon 顏色，預設跟文字色 */
    ink?: string
    /** 發光顏色（CSS 色），唔填就冇 */
    glow?: string
    /** 有意思嘅圖先填；唔填就當裝飾，讀屏器會略過 */
    label?: string
  }>(),
  { cat: 'tabby', scale: 2 },
)

const composed = computed(() =>
  composeSprite(props.sprite, { cat: props.cat, accent: props.accent, accent2: props.accent2, ink: props.ink }),
)
const style = computed(() =>
  props.glow ? { filter: `drop-shadow(0 0 ${Math.max(3, props.scale)}px ${props.glow})` } : undefined,
)
</script>

<template>
  <svg
    class="pixel-sprite"
    :width="composed.width * scale"
    :height="composed.height * scale"
    :viewBox="`0 0 ${composed.width} ${composed.height}`"
    shape-rendering="crispEdges"
    :role="label ? 'img' : undefined"
    :aria-label="label"
    :aria-hidden="label ? undefined : 'true'"
    :style="style"
  >
    <path v-for="layer in composed.layers" :key="layer.key" :d="layer.d" :fill="layer.fill" />
  </svg>
</template>

<style scoped>
.pixel-sprite {
  display: block;
  flex: none;
  overflow: visible;
}
</style>
