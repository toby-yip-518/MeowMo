<script setup lang="ts">
import { computed } from 'vue'
import { useLiveQuery } from '@/composables/useLiveQuery'
import { autoAddedTxs, clearAutoAdded } from '@/db/recurring'
import { formatDateLabel } from '@/domain/dates'
import { formatMoney } from '@/domain/money'
import type { Transaction } from '@/domain/types'

/** 首頁：「已自動加入 N 筆定期項目」，撳「知道」收埋 */
const txs = useLiveQuery(() => autoAddedTxs(), [] as Transaction[])

const MAX_SHOWN = 3
const shown = computed(() => [...txs.value].reverse().slice(0, MAX_SHOWN))
const more = computed(() => Math.max(0, txs.value.length - MAX_SHOWN))

function amount(tx: Transaction): string {
  return formatMoney(tx.type === 'expense' ? -tx.amountHKD : tx.amountHKD, { sign: true })
}
</script>

<template>
  <div v-if="txs.length" class="notice" role="status">
    <span class="tag-auto px-12" aria-hidden="true">自動</span>
    <div class="notice-main">
      <p class="small">已自動加入 {{ txs.length }} 筆定期項目</p>
      <ul class="small">
        <li v-for="tx in shown" :key="tx.id">
          <RouterLink :to="`/tx/${tx.id}`" class="item">
            {{ tx.note }}・{{ formatDateLabel(tx.date) }}・<span class="num">{{ amount(tx) }}</span>
          </RouterLink>
        </li>
        <li v-if="more" class="muted">仲有 {{ more }} 筆</li>
      </ul>
    </div>
    <button type="button" class="btn btn-ghost btn-small" @click="clearAutoAdded()">知道</button>
  </div>
</template>

<style scoped>
.notice {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 12px;
  background: var(--surface-2);
  border: 1px dashed var(--line);
}

.tag-auto {
  flex: none;
  margin-top: 4px;
  padding: 4px 6px;
  background: var(--accent);
  color: var(--bg);
}

.notice-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.item {
  color: var(--muted);
  text-decoration: none;
}

.item:hover {
  color: var(--text);
  text-decoration: underline;
}
</style>
