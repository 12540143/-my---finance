# WealthNote — 個人資產與財務管理系統

免費、無廣告、以隱私為優先的個人資產管理 Web App（v1.0 MVP）。  
前端部署於 **GitHub Pages**，資料存放於 **Firebase（Authentication + Cloud Firestore）**，每日收盤價由 **GitHub Actions** 排程自臺灣證券交易所（TWSE）與櫃買中心（TPEx）OpenAPI 更新。

## 已實作功能（v1.0 MVP）

- **F1 記帳**：快速記帳面板（僅 2 個必填：金額、分類）、支出／收入／轉帳／餘額調整、月報與分類排行、篩選搜尋、Firestore 離線快取。
- **F2 資產總覽**：淨資產（資產 − 負債）、較上期變化、每日自動產生淨值快照與走勢圖（1M／6M／1Y／全部）。
- **F3 帳戶管理**：現金／活存／定存／外幣／投資／負債分組與小計、封存、餘額調整、手動估值資產。
- **F4 資產配置**：資產類別／幣別／市場／短中長期維度、目標配置比例（強制合計 100%）、偏離門檻警示與再平衡金額試算（不推薦標的）。
- **F5 投資績效**：買進／賣出／現金股利／股票股利／分割合併、平均成本法、未實現／已實現損益、總報酬率、**XIRR**、報價過期警示，點擊數字展開公式與來源。
- **N1–N7 信任與隱私**：無廣告與第三方追蹤腳本、Google 登入與個資法告知、JSON/CSV 匯出、一鍵刪除帳號與資料、台股紅漲綠跌切換、深淺色主題。

## 本機開發

```bash
npm install
npm run dev      # 啟動開發伺服器
npm test         # 執行單元測試（含 10 組投資績效驗算案例）
npm run build    # TypeScript 檢查與生產環境建置
```

> 登入頁提供「先用本機範例資料體驗（不上傳雲端）」，在尚未完成 Firebase Console 設定前即可直接預覽所有功能。

## Firebase 與 GitHub Pages 設定

1. **Firebase Console（專案：`my-finance-44417`）**
   - 啟用 **Authentication → Sign-in method → Google**。
   - 在 **Authentication → Settings → Authorized domains** 加入 `12540143.github.io`。
   - 建立 **Cloud Firestore**（建議地區 `asia-east1` 台灣）。
   - 部署安全規則與複合索引：
     ```bash
     firebase deploy --only firestore:rules,firestore:indexes
     ```
2. **GitHub Repository Settings**
   - **Pages**：Source 設為 `GitHub Actions`。
   - **Secrets**（報價排程用）：新增 `FIREBASE_SERVICE_ACCOUNT`（Firebase 服務帳戶金鑰 JSON）。
   - **Variables**（選填，覆寫 `firebase-config.js`）：`VITE_FIREBASE_API_KEY`、`VITE_FIREBASE_AUTH_DOMAIN`、`VITE_FIREBASE_PROJECT_ID`、`VITE_FIREBASE_STORAGE_BUCKET`、`VITE_FIREBASE_MESSAGING_SENDER_ID`、`VITE_FIREBASE_APP_ID`、`VITE_FIREBASE_MEASUREMENT_ID`。

## 安全性聲明

本站免費、無廣告、不碰金流，不會主動聯繫您要求匯款或提供銀行／券商密碼。
