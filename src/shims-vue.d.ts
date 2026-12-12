// 俾冇裝 Vue 擴充功能嘅編輯器認得 .vue 檔；vue-tsc 會直接讀真正嘅檔案，唔受影響
declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<object, object, unknown>
  export default component
}
