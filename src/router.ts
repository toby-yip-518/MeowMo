import { createRouter, createWebHashHistory } from 'vue-router'
import HomeView from './views/HomeView.vue'

declare module 'vue-router' {
  interface RouteMeta {
    /** 底部選單入面邊一格 */
    tab?: 'home' | 'history' | 'stats' | 'settings'
    title?: string
    milestone?: string
    description?: string
  }
}

// 用 hash 路由：GitHub Pages 唔使額外設定，重新整理都唔會 404
export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'home', component: HomeView, meta: { tab: 'home' } },
    { path: '/history', name: 'history', component: () => import('./views/HistoryView.vue'), meta: { tab: 'history' } },
    { path: '/stats', name: 'stats', component: () => import('./views/StatsView.vue'), meta: { tab: 'stats' } },
    {
      path: '/settings',
      name: 'settings',
      component: () => import('./views/SettingsView.vue'),
      meta: { tab: 'settings' },
    },
    { path: '/settings/categories', name: 'categories', component: () => import('./views/CategoriesView.vue') },
    {
      path: '/settings/payment-methods',
      name: 'payment-methods',
      component: () => import('./views/PaymentMethodsView.vue'),
    },
    { path: '/settings/sync', name: 'sync', component: () => import('./views/SyncView.vue') },
    { path: '/settings/export', name: 'export', component: () => import('./views/ExportView.vue') },
    {
      path: '/settings/recurring',
      name: 'recurring',
      component: () => import('./views/RecurringListView.vue'),
    },
    { path: '/recurring/new', name: 'recurring-new', component: () => import('./views/RecurringEditorView.vue') },
    {
      path: '/recurring/:id',
      name: 'recurring-edit',
      component: () => import('./views/RecurringEditorView.vue'),
      props: true,
    },
    { path: '/meal/new', name: 'meal-new', component: () => import('./views/MealEditorView.vue') },
    { path: '/meal/:id', name: 'meal-edit', component: () => import('./views/MealEditorView.vue'), props: true },
    { path: '/tx/new', name: 'tx-new', component: () => import('./views/TxEditorView.vue') },
    { path: '/tx/:id', name: 'tx-edit', component: () => import('./views/TxEditorView.vue'), props: true },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior(to, from, savedPosition) {
    // 由編輯頁返嚟：等內容讀好先返去原本位置
    if (savedPosition) return new Promise((resolve) => setTimeout(() => resolve(savedPosition), 150))
    // 同一頁只係改 query（例如揀日子、打搜尋字）：唔好跳
    if (to.path === from.path) return false
    return { top: 0 }
  },
})
