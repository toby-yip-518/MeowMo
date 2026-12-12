# MeowMo

記錄每日食咗乜同收支嘅個人 PWA。資料只存喺部機（瀏覽器 IndexedDB），日常使用唔使網絡。

- 需求同決定：[Requirement.md](Requirement.md)、[SPEC.md](SPEC.md)
- 設計 demo（配色同貓）：見 SPEC.md §3

## 開發

需要 Node.js 22 或以上。

```bash
npm install
npm run dev        # 開發伺服器：http://localhost:5173
npm test           # 單元測試
npm run build      # 型別檢查 + 建置去 dist/
npm run preview    # 試行建置版本（包括離線快取）
```

開發時喺網址加 `?demo`（例如 `http://localhost:5173/?demo`）會載入一週示範資料。示範資料只會喺資料庫未有餐飲記錄時加入，正式版唔會包含呢個功能。

## 結構

```
src/
  domain/      純邏輯（冇 UI、冇資料庫），有單元測試：型別、金額、日期、貓、預設資料
  pixel/       像素圖資料同 SVG 組合
  db/          Dexie 資料庫、讀寫函數、查詢
  stores/      Pinia（類別、付款方式）
  composables/ Vue 共用工具（liveQuery、確認框、今日日期）
  components/  共用元件
  views/       頁面
  styles/      全域樣式（配色、字型）
  dev/         開發用示範資料
```

### 資料規則

- 金額用「分」做整數儲存；統計一律用 `amountHKD`。
- 日期用本地日期字串 `YYYY-MM-DD`。
- 刪除只加 `deletedAt`（刪除標記），日後同步先知道邊筆被刪咗。
- 預設類別同付款方式用固定 ID，`updatedAt` 係 0，兩部機同步時唔會重複。
- 定期項目自動加入嘅收支：ID 係 `rec:{規則ID}:{期數}`，`updatedAt` 係 0（用戶一改就會變），刪咗嘅期數唔會再生返。
- 改資料庫結構：喺 `src/db/db.ts` 加新 `version()`，唔好改舊嘅。

## 部署（GitHub Pages）

推上 GitHub 嘅 `main` 之後，`.github/workflows/deploy.yml` 會自動測試、建置同部署。第一次要做：

1. 喺 GitHub 開一個新 repo（呢個專案用 `toby-yip-518/MeowMo`，public）。
2. 喺呢個資料夾：
   ```bash
   git remote add origin https://github.com/toby-yip-518/MeowMo.git
   git push -u origin main
   ```
3. 去 repo 嘅 **Settings → Pages**，Source 揀 **GitHub Actions**。
4. 等 Actions 跑完，網址係 `https://toby-yip-518.github.io/MeowMo/`。
5. 手機用 Chrome 開個網址，撳選單入面嘅「安裝應用程式」或者「加到主畫面」。

之後每次推上 `main` 都會自動更新；App 開住嗰陣會喺背景更新，下次開就係新版。

## 功能一覽

| 階段 | 內容 |
|---|---|
| M1 | 首頁、記餐（可以順手記支出）、記收支、類別同付款方式 |
| M2 | 記錄頁：月曆、清單同搜尋 |
| M3 | 定期項目：月費、薪水自動入數 |
| M4 | 統計：卡路里、收支、類別圓餅圖、同上月／上年比較 |
| M5 | 加密同步檔：喺手機同電腦之間合併記錄 |
| M6 | 外幣同匯率 |
| M7 | 匯出 Excel、類別像素 icon、GitHub Pages 部署 |

## 授權

像素字型 Fusion Pixel Font © 2022 TakWolf，以 SIL Open Font License 1.1 授權，見 `public/licenses/fusion-pixel-font-OFL.txt`。
