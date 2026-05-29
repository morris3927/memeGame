# scripts/ — 一次性題庫工具

這幾支腳本是建置題庫時用過的 helper。**不會在正常遊戲流程被用到** —
題庫的真正來源是 `backend/data/questions.json`,線上 CRUD 走 `/api/admin/*`。

| 檔案 | 用途 | 備註 |
|---|---|---|
| `parse_twmeme.py` | 從 [TWmeme repo](https://github.com/itshsinyu/TWmeme) 解析 `history.html`,把每年的迷因 + 圖檔抓進題庫 | 需先 `git clone TWmeme` 到 `/tmp/` |
| `add_memes.py` | 批次塞一份「2023-2026 + 經典」流行語清單到 JSON | 直接執行加題,不抓圖 |
| `add_2026.py` | 針對特定 2026 梗用客製化關鍵字搜圖 (用 `ddgs` 套件 + `requests`) | 解決自動抓圖命中率低的問題 |
| `recategorize.py` | 把舊有用「表情包/抖音熱詞」分類的題目按出處重設為「YYYY 年」 | 一次性遷移 |

**執行方式** (都在專案根目錄下):
```bash
python3 scripts/parse_twmeme.py
python3 scripts/add_memes.py
# 抓圖類腳本 (DuckDuckGo 圖片搜尋):
python3 scripts/add_2026.py
```

如果要量產更多題的圖,正規工具是 `backend/fetch_images.py`:
```bash
python -m backend.fetch_images              # 抓所有缺圖的題目
python -m backend.fetch_images --only m042  # 只抓單題
python -m backend.fetch_images --all        # 強制全部重抓
```
