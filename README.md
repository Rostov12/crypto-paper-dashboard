# 加密模擬單面板（crypto-paper-dashboard）

公開的加密貨幣 ICT/SMC 模擬單追蹤面板。**沒有實單、沒有金額、沒有帳號**，只紀錄：每次掃盤判讀的方向、模擬進場區／停損／三個目標、觸發與結果、勝率與平均 R。

## 內容

- **進行中**：pending/open 的模擬單。
- **已結束**：stopped/closed_tp/expired，含實際 R、累積 R 曲線。
- **兩家對照**：2026-12-24 至 12-27 三天期間，Claude 版與 agy 版對同一盤面的判讀差異。
- **掃盤日誌**：最近一次日線偏向快照、近期掃盤事件與失敗紀錄。

## 技術

- 純前端（HTML + 原生 JS），無框架、無金鑰。
- `data.json` 由電腦端 `crypto-scan/export_dashboard.py` 每 15 分鐘產出並 push，手機 PWA 自動抓最新。
- 可用「加到主畫面」當 App（manifest + service worker）。

## 安全

- 面板不含任何帳號、API Key、本機路徑。
- 掃盤腳本從未讀 `autotrading` 資料夾、也不會寫入它。
- 模擬單只是結構判讀練習，不等於交易建議。
