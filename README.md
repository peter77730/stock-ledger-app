# 股票收支 App

手機用的股票收支工具（PWA）。Google 登入後，資料存在你自己 Google 雲端硬碟裡的一份試算表「股票收支 App 資料」。

## 目前功能

- **可用金額試算**：實際結餘＋交割款＋庫存實拿－目標結餘
- 輸入股號自動帶出股名與現價（上市、上櫃都支援）
- 庫存市值扣掉賣出手續費與證交稅（股票 0.3%、00 開頭 ETF 0.1%），手續費折扣與最低金額可自訂
- 盤中每 30 秒自動更新報價
- 未登入時資料存在手機；登入後自動同步到 Google 試算表

## 技術架構

- Next.js（App Router）＋ Tailwind CSS，部署在 Vercel
- `src/app/api/quote/route.ts`：報價中繼。證交所 MIS 即時報價為主，抓不到時改用證交所／櫃買中心 OpenAPI 的收盤資料（這些 API 都不允許瀏覽器直接呼叫，所以要經過伺服器）
- `src/lib/google.ts`：Google Identity Services 登入，權限只用 `drive.file`（App 只能存取自己建立的檔案），再直接從瀏覽器呼叫 Sheets API

## 本機開發

```bash
npm install
cp .env.example .env.local   # 填入 Google OAuth Client ID
npm run dev
```

## 設定 Google 登入（只需做一次）

1. 到 [Google Cloud Console](https://console.cloud.google.com/) 建立專案。
2. 「API 和服務 → 程式庫」啟用 **Google Sheets API** 與 **Google Drive API**。
3. 「OAuth 同意畫面」：User Type 選「外部」，填 App 名稱與你的 Email；範圍加入 `.../auth/drive.file`；「測試使用者」加入你自己的 Gmail。
   - 想避免每 7 天要重新授權，可以按「發布應用程式」。`drive.file` 是非敏感範圍，自己用通常不需要送審。
4. 「憑證 → 建立憑證 → OAuth 用戶端 ID」，類型選「網頁應用程式」。
   - 已授權的 JavaScript 來源：`http://localhost:3000` 和 Vercel 網址（例如 `https://你的專案.vercel.app`）
5. 把 Client ID 填到 `.env.local` 和 Vercel 的環境變數 `NEXT_PUBLIC_GOOGLE_CLIENT_ID`。

## 部署到 Vercel

1. 在 [Vercel](https://vercel.com/new) 匯入這個 GitHub repo，Framework 會自動偵測為 Next.js。
2. Environment Variables 加 `NEXT_PUBLIC_GOOGLE_CLIENT_ID`。
3. 部署完成後，把 Vercel 網址加回 Google OAuth 的「已授權的 JavaScript 來源」。
4. 手機用 Safari／Chrome 打開網址 →「加入主畫面」，就能像 App 一樣使用。
