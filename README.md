# 股票收支 App

手機用的股票收支工具（PWA）。Google 登入後，資料存在你自己 Google 雲端硬碟裡的一份試算表「股票收支 App 資料」。

## 功能

- **可用金額**：實際結餘＋交割款＋庫存實拿－目標結餘（目標結餘自動帶入貸款收支的結餘）。輸入股號自動帶出股名與即時價，市值扣除賣出手續費與證交稅。
- **交易**：記錄每筆淨損益，輸入股號自動帶股名，依月份分組。
- **統計**：損益總覽、每月統計、個股統計（交易次數、累計損益、勝率）。
- **貸款**：收入／支出明細與結餘；ETF 持股的市值與未實現損益。
- **設定**：Google 登入、手續費折扣、匯入原本的 Excel。

## 技術架構

- Next.js（App Router）＋ Tailwind CSS，部署在 Vercel
- `src/app/api/quote`：報價中繼。證交所 MIS 即時報價為主，抓不到時改用證交所／櫃買中心 OpenAPI 收盤資料
- `src/app/api/auth/*`：Google OAuth（整頁跳轉，手機與加到主畫面的 PWA 都能用）。refresh token 加密存在 httpOnly cookie，可保持登入 180 天
- `src/lib/google.ts`：前端拿短期 access token 後直接呼叫 Sheets API，權限只用 `drive.file`

## 本機開發

```bash
npm install
cp .env.example .env.local   # 填入 GOOGLE_CLIENT_ID、GOOGLE_CLIENT_SECRET、AUTH_SECRET
npm run dev
```

## 設定 Google 登入（只需做一次）

1. 到 [Google Cloud Console](https://console.cloud.google.com/) 建立專案。
2. 「API 和服務 → 程式庫」啟用 **Google Sheets API** 與 **Google Drive API**。
3. 「OAuth 同意畫面」：User Type 選「外部」，填 App 名稱與你的 Email；範圍加入 `.../auth/drive.file`；「測試使用者」加入你自己的 Gmail。
   - 想避免每 7 天要重新授權，可以按「發布應用程式」。`drive.file` 是非敏感範圍，自己用通常不需要送審。
4. 「憑證 → 建立憑證 → OAuth 用戶端 ID」，類型選「網頁應用程式」。
   - 已授權的重新導向 URI：`https://你的專案.vercel.app/api/auth/callback`、`http://localhost:3000/api/auth/callback`
5. 把用戶端 ID 與用戶端密碼填到 `.env.local` 和 Vercel 環境變數：
   - `GOOGLE_CLIENT_ID`
   - `GOOGLE_CLIENT_SECRET`
   - `AUTH_SECRET`：任意 32 字以上的亂數字串（可用 `openssl rand -base64 32` 產生），用來加密登入 cookie

## 部署到 Vercel

1. 在 [Vercel](https://vercel.com/new) 匯入這個 GitHub repo，Framework 會自動偵測為 Next.js。
2. Environment Variables 加上面三個變數。
3. 部署完成後，把 `https://Vercel網址/api/auth/callback` 加到 Google OAuth 的「已授權的重新導向 URI」。
4. 手機用 Safari／Chrome 打開網址 →「加入主畫面」，就能像 App 一樣使用。

> LINE、Facebook 等 App 內建瀏覽器不允許 Google 登入，App 會提示改用手機瀏覽器開啟。
