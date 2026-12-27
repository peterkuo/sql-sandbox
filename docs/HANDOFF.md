# sql-sandbox 專案交接

> **狀態：本機已驗收提交，待 GH 發布員單線建倉與 Pages 發布**

## 目標與使用情境

- 產品名稱：**零安裝 SQL 語法練功房 / SQL Sandbox**（9 人陪審團公投榜 #082｜語言教育與數理考試）
- 對標產品：SQLZoo / SoloLearn / Mimo（去除愛心體力限制與訂閱牆）
- 核心價值：100% 純前端零依賴 SQL 引擎＋電商／校園雙範例資料庫＋即時查詢執行＋50 關漸進刷題＋一鍵 JSON 備份，開箱即預跑範例查詢。
- 目標裝置：全裝置 RWD（桌面 `1280×800` 雙欄工作台；手機 `390×844` 三分頁單手排版），無須 COOP/COEP 或大型 WASM，相容 iOS Safari。
- 分享動機歸類（R053）：**成果／互動型 App** → 主頁頂列與通關橫幅保留「分享」按鈕，僅輸出非破梗進度摘要（例如 `SQL Sandbox · 12/50`）。

## 預覽編號與 GH 待發布規格

- 目前版本：**`v001 · Beta`**（`version.js` 為標準 `const RELEASE = 'v001';`）
- 預計儲存庫：`peterkuo/sql-sandbox`（公開，`main` 分支根目錄啟用 GitHub Pages）
- 預計正式網址：`https://peterkuo.github.io/sql-sandbox/`
- 統計路徑：GoatCounter `https://taione.goatcounter.com/count`，固定路徑 `/sql-sandbox/`（僅正式站線上頂層可見時觸發一次）
- `tools/directory-names.json`：已填妥 18 語系當地名稱並通過驗證。
- Local `catalog.mjs`：待登記與刷新（本階段收尾前完成）。
- GitHub 建倉、推送、Pages 啟用與 `directory-queue`：**嚴禁開發對話自行執行，統一交由「GH 發布員」單線排隊處理。**

## 施工前查核與適用條件

- 查核日期：2026-12-26
- 已閱讀並依循 `C:\projects\webApp\AGENTS.md`、`webapp-kit/AGENTS.md`、`START.md`、`publishing.md`、`design.md`、`languages.md`、`legal.md`、`docs/TASTE.md`。
- 專案類型：(C) 可泛化教育工具，**不標記** `data-region`。
- Beta 範圍說明：依使用者指令採 `v001 · Beta`；工作區 UI、資料表說明與 50 關題目提供繁中（`zh-TW`）與英文（`en`）雙語；外框說明／更新／下載／歷史版本／回饋連結維持全 18 語系。
- 捷徑評估：支援輕量安全 Hash 直達（`#db=campus`、`#quest=1..50`），不執行任何來自網址的 SQL；暫不提供預製 Siri `.shortcut`。
- 多份安裝與更新：沿用 `webapp-kit` 範本雙快取隔離（瀏覽器自動查版、獨立安裝版手動更新、離線單檔固定版本）。

## 檔案分工、資料保存與離線單檔

| 檔案 | 用途 |
| --- | --- |
| `sql-engine.js` | 純 JS 關聯式 SQL 引擎（詞法／語法解析、CTE、視窗函數、相關子查詢、集合運算、DML/DDL、獨立複本評分器、拼字提示與格式化） |
| `datasets.js` | 電商商店（5 表）與校園教務（5 表）合成範例資料庫（含 NULL、未下單顧客、未售出商品、自關聯、並列成績） |
| `challenges.js` | 5 階段 × 10 關 = 50 關繁英雙語題庫與標準解答 |
| `app.js` | UI 控制器（沙盒／50 關模式、草稿保留、資料表探索器、查詢紀錄、JSON 備份／還原、CSV 複製、分享、Top Layer Toast/Undo） |
| `locales.js` | 18 語系外框 + `en`/`zh-TW` 完整工作區雙語文案 |
| `index.html` / `style.css` | 暖紙低彩度無印風介面（支援桌面雙欄、手機三分頁、安全區留白、RTL、`prefers-reduced-motion`） |
| `site.js` / `sw.js` / `download.js` / `versions.js` | 更新隔離、GoatCounter 統計、單檔下載（`Ctrl+S`/`⌘S`）、按需歷史版本 |
| `offline.html` | 由 `tools/prepare-preview.mjs` 產出的 259 KB 獨立離線單檔（含完整 MIT 授權） |
| `tools/icons.mjs` | 自製無依賴 PNG 資料庫表格圖示（180 / 192 / 512） |

- 儲存鍵：`sql-sandbox:state:v1`（`schemaVersion: 1`）、`sql-sandbox:lang`，僅用 `getItem`/`setItem`/`removeItem` + `try/catch`（相容 `tools/history.mjs` 封存隔離）。
- 歷史版本：`history/index.json` 初始為 `[]`。

## 本機預覽、測試與驗證結果

```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node ../webapp-kit/tools/stability-lint.mjs sql-sandbox
node tools/preview.mjs
```

- **SQL 引擎與 50 關題庫自檢**：50 / 50 標準解答通過（含 DML `INSERT`/`UPDATE`/`DELETE`、`#43` `RANK`/`DENSE_RANK` 並列、`#36` `UNION ORDER BY` 替代寫法、無 `FROM` 計算、除零回 `NULL`、拼字建議與 `= NULL` 三值邏輯）。
- **`tools/verify.mjs`**：19 / 19 PASS（含 18 語系、離線單檔、CSP 歷史封存相容、GoatCounter 隔離、孤兒控件檢查、18 語系目錄名稱驗證）。
- **`stability-lint.mjs`**：PASS（0 error, 0 warn）。
- **靜態檢查**：79 個 DOM `id` 零重複、0 個寫死根路徑、`offline.html` 約 259 KB。
- **無頭 Chrome（Playwright）E2E**：
  - 桌面 `1280×800` 與手機 `390×844` 0 `console.error` / 0 `pageerror` / 0 HTTP ≥ 400 / 0 水平溢位 / 0 遮擋控件。
  - 核心流程走通：首屏預設查詢即出結果、切換校園 DB、清空 + Top Layer Undo 復原、錯誤拼字提示、50 關作答與通關、DML `#38` 作答、切換模式保留草稿、`localStorage` 重整保留、損毀 `localStorage` 容錯重載、`?` 說明視窗與 `Esc` 關閉、`#feedback` 連結參數正確、`zh-TW`/`de`/`ar`（RTL）無水平溢位、`file://offline.html` 獨立運作與刷題通過。
  - 截圖人工目視檢查確認排版均衡，並微調 `#sqlInput` 高度、預覽標籤語言同步與手機版編輯統計隱去。

## 已知限制與待辦（轉正前 / 實機）

- 尚未於實體 iPhone Safari / iPadOS / Android Chrome 驗證主畫面安裝、螢幕鍵盤遮擋與頂端安全區清晰度。
- 目前僅完成本機 `git commit`，**待 GH 發布員單線建倉、推送、啟用 Pages 與投遞 `directory-queue`**。
- Beta 轉正式版前：依規範執行 5 角色黑盒假人驗貨（Persona QA）並評估是否補齊其餘 16 語系題庫／工作區 UI 翻譯。
- SQL 引擎為教學核心子集（未含視窗函數以外的進階 Postgres/Oracle 專有語法、遞迴 CTE `WITH RECURSIVE`、觸發器或索引效能分析）。

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-26T15:23:59.967Z
- **GitHub 儲存庫**：https://github.com/peterkuo/sql-sandbox（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/sql-sandbox/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs sql-sandbox --sync --queue` 投遞至 `webApps` 待合批收錄。

- 2026-12-27 (v002): 依 R105/R154 補齊 `[hidden] { display: none !important; }` / `#toast:not(:popover-open):not(.show)` 防護，`stability-lint` 0 錯誤與 `stability-smoke` 8/8 通過。
