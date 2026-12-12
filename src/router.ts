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
    {
      path: '/history',
      name: 'history',
      component: () => import('./views/PlaceholderView.vue'),
      meta: { tab: 'history', title: '記錄', milestone: 'M2', description: '月曆、清單同搜尋' },
    },
    {
      path: '/stats',
      name: 'stats',
      component: () => import('./views/PlaceholderView.vue'),
      meta: { tab: 'stats', title: '統計', milestone: 'M4', description: '卡路里同收支圖表' },
    },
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
    { path: '/meal/new', name: 'meal-new', component: () => import('./views/MealEditorView.vue') },
    { path: '/meal/:id', name: 'meal-edit', component: () => import('./views/MealEditorView.vue'), props: true },
    { path: '/tx/new', name: 'tx-new', component: () => import('./views/TxEditorView.vue') },
    { path: '/tx/:id', name: 'tx-edit', component: () => import('./views/TxEditorView.vue'), props: true },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior: () => ({ top: 0 }),
})
