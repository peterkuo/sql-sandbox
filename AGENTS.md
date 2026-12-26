# sql-sandbox 專案規則

此為獨立的 GitHub Pages 純靜態 Web App（**零安裝 SQL 語法練功房 / SQL Sandbox**，9 人陪審團公投榜 #082）。先讀相鄰 `../webapp-kit/AGENTS.md` 及其共用章節；無法存取時讀 [完整規則快照](docs/WEBAPP-RULES.md)。一律使用繁體中文（台灣）溝通。

- **專案邊界**：本資料夾 `C:\projects\webApp\sql-sandbox` 為獨立 Git 儲存庫（分支 `main`），切勿在 `C:\projects\webApp` 根目錄初始化 Git。
- **開工與交接順序**：`README.md` → `docs/HANDOFF.md` → `docs/KNOWLEDGE.md` → `docs/RIGHTS.md` → 檢查 Git 工作區與 `../webapp-kit/tools/lock.mjs status`。嚴格隔離不主動讀取其他專案。
- **首版 GH 單線解耦鐵律**：新 App 首發（尚無 GitHub 遠端倉）統一由常駐窗口「**GH 發布員**」單線建倉、啟用 Pages 與投遞 `directory-queue`；個別開發對話不得自行執行 `gh repo create` 或修改 `webApps`。
- **技術與體驗紅線**：
  - 100% 純前端零依賴（無 WASM、無 COOP/COEP、無外部 CDN、無後端、無廣告、免登入）。
  - 所有持久化資料僅使用 `localStorage.getItem` / `setItem` / `removeItem`（搭配 `try/catch` 與 `schemaVersion`），以確保 `tools/history.mjs` 隔離封存與 `offline.html` 完全相容。
  - SQL 結果一律以 `textContent` 渲染（嚴禁 `innerHTML` 塞入查詢輸出或使用者文字）。
  - `version.js` 嚴格保持 `const RELEASE = 'v001';` 格式，頁首顯示低調 `v001 · Beta` 與純文字不可點擊 `by TaiOne`。
  - 任何變更在首次預覽前執行 `node tools/prepare-preview.mjs`，再跑 `node --test tools/verify.mjs` 與 `../webapp-kit/tools/stability-lint.mjs sql-sandbox`。
- **本專案特定定位與例外**：
  - Beta 試作期（`v001 · Beta`）：工作區、資料表與 50 關題庫採繁中＋英文雙語 UI；外框說明／更新／下載／歷史版本維持全 18 語系（其餘 16 語系暫繼承英文工作區文案，轉正式版前再評估補齊）。
  - `tools/directory-names.json` 已填妥完整 18 語系當地名稱。
