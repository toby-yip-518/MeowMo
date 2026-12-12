<script setup lang="ts">
const version = __APP_VERSION__
</script>

<template>
  <main class="page">
    <h1 class="px-24 page-title">設定</h1>

    <section class="section" aria-labelledby="h-money">
      <h2 id="h-money" class="px-12 muted">記帳</h2>
      <ul class="list">
        <li>
          <RouterLink to="/settings/categories" class="list-row">
            <span class="list-main">
              <span class="list-title">類別</span>
              <span class="list-sub">新增、改名、排序、刪除，設定邊啲算食物相關</span>
            </span>
            <span class="px-12 muted" aria-hidden="true">›</span>
          </RouterLink>
        </li>
        <li>
          <RouterLink to="/settings/payment-methods" class="list-row">
            <span class="list-main">
              <span class="list-title">付款方式</span>
              <span class="list-sub">預設五個，可以自己加</span>
            </span>
            <span class="px-12 muted" aria-hidden="true">›</span>
          </RouterLink>
        </li>
        <li>
          <RouterLink to="/settings/recurring" class="list-row">
            <span class="list-main">
              <span class="list-title">定期項目</span>
              <span class="list-sub">月費、薪水自動入數</span>
            </span>
            <span class="px-12 muted" aria-hidden="true">›</span>
          </RouterLink>
        </li>
      </ul>
    </section>

    <section class="section" aria-labelledby="h-data">
      <h2 id="h-data" class="px-12 muted">資料</h2>
      <ul class="list">
        <li>
          <RouterLink to="/settings/sync" class="list-row">
            <span class="list-main">
              <span class="list-title">同步檔：匯出／匯入</span>
              <span class="list-sub">加密檔案，喺手機同電腦之間同步</span>
            </span>
            <span class="px-12 muted" aria-hidden="true">›</span>
          </RouterLink>
        </li>
        <li>
          <div class="list-row disabled">
            <span class="list-main">
              <span class="list-title">外幣同匯率</span>
              <span class="list-sub">記外幣，自動換算港幣</span>
            </span>
            <span class="tag">M6</span>
          </div>
        </li>
        <li>
          <div class="list-row disabled">
            <span class="list-main">
              <span class="list-title">匯出 Excel</span>
              <span class="list-sub">餐飲、收支、定期項目</span>
            </span>
            <span class="tag">M7</span>
          </div>
        </li>
      </ul>
      <p class="small muted">標住 M6 至 M7 嘅功能會喺之後嘅階段加入。</p>
    </section>

    <section class="section" aria-labelledby="h-about">
      <h2 id="h-about" class="px-12 muted">關於</h2>
      <div class="card card-pad about small">
        <p>MeowMo 版本 {{ version }}。所有資料只存喺呢部機。</p>
        <p class="muted">
          像素字型：Fusion Pixel Font（© 2022 TakWolf），以
          <a href="licenses/fusion-pixel-font-OFL.txt" target="_blank" rel="noopener">SIL Open Font License 1.1</a>
          授權。
        </p>
      </div>
    </section>
  </main>
</template>

<style scoped>
.disabled {
  opacity: 0.6;
}

.about {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
</style>
