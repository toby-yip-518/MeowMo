<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useGoBack } from '@/composables/useGoBack'
import { useLiveQuery } from '@/composables/useLiveQuery'
import { getSetting } from '@/db/queries'
import {
  exportEncrypted,
  getRememberedPassword,
  importEncrypted,
  markExported,
  rememberPassword,
  syncFileName,
  type ImportResult,
} from '@/db/sync'

const goBack = useGoBack()

const password = ref('')
const confirm = ref('')
const remember = ref(false)
const hadRemembered = ref(false)
const busy = ref(false)
const exportMsg = ref('')
const exportError = ref('')

const importFile = ref<File>()
const importPassword = ref('')
const importError = ref('')
const result = ref<ImportResult>()

const canShareFiles = computed(() => {
  if (typeof navigator === 'undefined' || !navigator.canShare) return false
  try {
    return navigator.canShare({ files: [new File(['x'], 'test.txt', { type: 'text/plain' })] })
  } catch {
    return false
  }
})

const lastExportAt = useLiveQuery(() => getSetting<number>('lastExportAt'), undefined as number | undefined)
const lastImportAt = useLiveQuery(() => getSetting<number>('lastImportAt'), undefined as number | undefined)
const fmtTime = (ms?: number) =>
  ms ? new Date(ms).toLocaleString('zh-HK', { dateStyle: 'medium', timeStyle: 'short' }) : '未試過'

onMounted(async () => {
  const saved = await getRememberedPassword()
  if (saved) {
    password.value = saved
    confirm.value = saved
    importPassword.value = saved
    remember.value = true
    hadRemembered.value = true
  }
})

async function makeFile(): Promise<File | null> {
  exportError.value = ''
  exportMsg.value = ''
  if (!password.value) {
    exportError.value = '請填密碼'
    return null
  }
  if (password.value !== confirm.value) {
    exportError.value = '兩次輸入嘅密碼唔一樣'
    return null
  }
  busy.value = true
  try {
    const text = await exportEncrypted(password.value)
    await rememberPassword(remember.value ? password.value : undefined)
    return new File([text], syncFileName(), { type: 'text/plain' })
  } catch (e) {
    exportError.value = e instanceof Error ? e.message : '整唔到同步檔'
    return null
  } finally {
    busy.value = false
  }
}

async function share() {
  const file = await makeFile()
  if (!file) return
  try {
    await navigator.share({ files: [file], title: 'MeowMo 同步檔' })
    await markExported()
    exportMsg.value = `已經分享「${file.name}」。`
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') exportMsg.value = '取消咗分享，冇匯出。'
    else exportError.value = '分享唔到，可以改用「下載」。'
  }
}

async function download() {
  const file = await makeFile()
  if (!file) return
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  await markExported()
  exportMsg.value = `已經下載「${file.name}」。`
}

function pickFile(e: Event) {
  importFile.value = (e.target as HTMLInputElement).files?.[0]
  result.value = undefined
  importError.value = ''
}

async function runImport() {
  importError.value = ''
  result.value = undefined
  if (!importFile.value) {
    importError.value = '請揀同步檔'
    return
  }
  if (!importPassword.value) {
    importError.value = '請填密碼'
    return
  }
  busy.value = true
  try {
    result.value = await importEncrypted(await importFile.value.text(), importPassword.value)
  } catch (e) {
    importError.value = e instanceof Error ? e.message : '匯入唔到'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div>
    <header class="topbar">
      <button type="button" class="btn btn-ghost btn-small" @click="goBack">返回</button>
      <h1 class="topbar-title">同步檔</h1>
      <span></span>
    </header>

    <main class="page page-editor">
      <section class="card card-pad steps" aria-label="點樣同步">
        <p class="px-12">點樣喺手機同電腦之間同步</p>
        <ol class="small muted">
          <li>喺一部機撳「匯出」，用密碼加密。</li>
          <li>手機用「分享」傳去 OneDrive 或者 Google Drive；電腦就下載個檔。</li>
          <li>喺另一部機撳「匯入」，揀返個檔，輸入同一個密碼。</li>
        </ol>
        <p class="small muted">兩邊嘅記錄會合併：每筆以最後修改嘅版本為準，刪咗嘅記錄亦會跟住刪。</p>
      </section>

      <section class="card card-pad block" aria-labelledby="h-export">
        <div class="section-head">
          <h2 id="h-export" class="px-12">匯出</h2>
          <span class="small muted">上次：{{ fmtTime(lastExportAt) }}</span>
        </div>
        <div class="field">
          <label class="label" for="sync-password">密碼</label>
          <input id="sync-password" v-model="password" class="input" type="password" autocomplete="new-password" />
        </div>
        <div class="field">
          <label class="label" for="sync-confirm">再輸入一次密碼</label>
          <input id="sync-confirm" v-model="confirm" class="input" type="password" autocomplete="new-password" />
        </div>
        <label class="check">
          <input v-model="remember" type="checkbox" />
          喺呢部機記住密碼
        </label>
        <p class="small warn">唔記得密碼就無辦法打開同步檔。記住密碼會方便啲，但係部機俾人拎到就可以直接匯出。</p>
        <p v-if="exportError" class="error" role="alert">{{ exportError }}</p>
        <p v-if="exportMsg" class="small ok" role="status">{{ exportMsg }}</p>
        <div class="actions">
          <button v-if="canShareFiles" type="button" class="btn btn-primary" :disabled="busy" @click="share">分享同步檔</button>
          <button type="button" class="btn" :class="{ 'btn-primary': !canShareFiles }" :disabled="busy" @click="download">
            下載同步檔
          </button>
        </div>
      </section>

      <section class="card card-pad block" aria-labelledby="h-import">
        <div class="section-head">
          <h2 id="h-import" class="px-12">匯入</h2>
          <span class="small muted">上次：{{ fmtTime(lastImportAt) }}</span>
        </div>
        <div class="field">
          <label class="label" for="sync-file">同步檔</label>
          <input id="sync-file" class="input file" type="file" accept=".txt,.meowmo,text/plain" @change="pickFile" />
        </div>
        <div class="field">
          <label class="label" for="sync-import-password">密碼</label>
          <input
            id="sync-import-password"
            v-model="importPassword"
            class="input"
            type="password"
            autocomplete="current-password"
          />
        </div>
        <p v-if="importError" class="error" role="alert">{{ importError }}</p>
        <div v-if="result" class="small ok" role="status">
          <p>匯入完成：新增 {{ result.added }} 筆、更新 {{ result.updated }} 筆、刪除 {{ result.deleted }} 筆。</p>
          <p class="muted">個檔喺 {{ fmtTime(result.exportedAt) }} 匯出。</p>
        </div>
        <button type="button" class="btn btn-primary btn-block" :disabled="busy" @click="runImport">
          {{ busy ? '處理緊…' : '匯入同合併' }}
        </button>
      </section>
    </main>
  </div>
</template>

<style scoped>
.steps,
.block {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.steps ol {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding-left: 20px;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.warn {
  color: var(--accent);
}

.ok {
  color: #7ee0b8;
}

.input.file {
  padding: 10px;
  font-size: 14px;
}
</style>
