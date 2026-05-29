# 迷因猜猜 (Meme Guess)

即時多人迷因看圖搶答遊戲。**Python (FastAPI + WebSocket) 後端 + React (Babel-in-browser) 前端**。

## 啟動

### 方式 A · Docker (建議,免裝環境)

```bash
docker compose up -d                  # 背景跑
open http://localhost:8000

# 改 admin token (預設 'admin')
MG_ADMIN_TOKEN=my-secret docker compose up -d

# 停止
docker compose down

# 改了 Python 套件需要重 build
docker compose up -d --build
```

題庫 (`backend/data/`) 透過 volume mount 進 container,admin 上傳的圖會直接落在你本機的 `backend/data/images/` 下,容器砍掉也不會丟。

### 方式 B · 直接跑 Python

```bash
pip install -r backend/requirements.txt
export MG_ADMIN_TOKEN=your-secret      # 可選,預設 'admin'
python -m uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000

open http://localhost:8000           # 遊戲
open http://localhost:8000/admin     # 題庫管理
```

**多人測試**:
- 開兩個視窗: 一邊「開一場」拿房間碼 (例 `BREH`),另一邊「用代碼加入」
- 同 Wi-Fi 其他裝置: `http://<你的內網 IP>:8000/?join=BREH`
- 用 `ipconfig getifaddr en0` 找內網 IP

## 玩法

- 主持人開房,房間人數 1-40 可調,回合數 1-20 可調
- 每回合 15 秒,中央顯示迷因圖,下方顯示「? ? ?」字數提示
- 玩家在聊天室打字猜答 (server-authoritative,**第一個猜對的人贏分**)
- 得分 = 答對時剩餘的秒數 (1-15,越快分數越高)
- 答錯的訊息顯示為一般 chat,猜對的會彈成綠色 highlight
- 全部回合跑完進結算畫面,主持人可點「再玩一場」

## 資料夾結構

```
backend/                 FastAPI + 遊戲狀態機
  main.py                HTTP / WebSocket / admin API 路由
  fetch_images.py        批次抓圖工具 (用 DuckDuckGo 圖片搜尋)
  requirements.txt       Python 套件
  game/
    room.py              房間 + 狀態機 (lobby→round_start→playing→round_end→game_over)
    manager.py           全域房間註冊
    questions.py         題庫存取 (JSON 持久化 + CRUD)
    utils.py             房間碼 / 答案比對 / 計分
  data/                  ← 題庫的真實資料 (不要刪)
    questions.json       所有題目 + 圖片路徑
    images/              每題對應的 PNG/JPG

frontend/                純靜態 (瀏覽器內跑 Babel,無需打包)
  index.html             遊戲頁入口
  admin.html             題庫管理頁入口
  app.jsx                狀態機驅動的 root component
  admin.jsx              admin 頁邏輯
  api.js                 WebSocket client + 全域 state + 自動重連
  components.jsx         共用 UI 元件 (Avatar/Timer/BlankRow/MemeCard/Leaderboard...)
  screens/
    entry.jsx            Home / Join / QR 邀請
    play.jsx             Lobby / Settings / RoundStart / Game (含結算 panel)
    result.jsx           最終排行榜
  styles.css             全部設計 tokens + 元件樣式

scripts/                 一次性題庫整理工具 (見內附 README)
  parse_twmeme.py        從 TWmeme repo 匯入歷年迷因
  add_memes.py           批次新增題目
  add_2026.py            針對特定關鍵字搜圖
  recategorize.py        分類遷移

design/                  原始設計稿 (參考用,可獨立瀏覽)
  canvas.html            14 個畫面並排展示
```

## 題庫管理 (`/admin`)

- 題目存於 `backend/data/questions.json`,圖檔存於 `backend/data/images/`
- 進 `/admin` 需 `MG_ADMIN_TOKEN`(預設 `admin`)
- UI 按年份分區,每題卡片可:
  - 點答案 → inline 編輯
  - 點圖片區 → 上傳新圖 (或拖檔)
  - 🔗 貼外部圖片 URL
  - 🗑 刪圖,× 刪題
- 每個年份區塊「+ 加題」直接新增到該年份;最末有「未分類」區可放臨時題目
- 全部變更即時寫回 JSON,可用「↻ 重讀」從硬碟同步 (跑完 `fetch_images.py` 後用)

## 後端 API

| Endpoint | 用途 |
|---|---|
| `GET  /` | 遊戲主頁 |
| `GET  /admin` | 題庫管理頁 |
| `POST /api/rooms` | 開新房間 → 4 字母代碼 |
| `GET  /api/rooms/{code}` | 查房間狀態 |
| `WS   /ws/{code}` | 玩家 WebSocket (join, guess, settings, etc.) |
| `GET  /api/admin/questions` | (需 token) 全部題目 |
| `POST /api/admin/questions` | 新增題目 |
| `PATCH /api/admin/questions/{id}` | 編輯題目 |
| `DELETE /api/admin/questions/{id}` | 刪除題目 |
| `POST /api/admin/questions/{id}/image` | 上傳圖片 (multipart) |
| `POST /api/admin/reload` | 從硬碟重讀題庫 (給 fetch_images 用) |

## 重要設計決策

- **Server-authoritative**: 答案比對在 server 端,client 不知道答案,防作弊
- **房間人數**: 預設 5,可調 1-40 (主持人在 lobby 直接 +/- 調整)
- **回合長度**: 固定 15 秒。回合越短玩越緊湊
- **計分**: `score = ceil(剩餘秒數)`,最少 1 分,鼓勵搶快
- **斷線重連**: client 在 localStorage 存 sessionId,server 比對後接管原玩家 (保留分數)
- **WebSocket 自動重連**: 網路掉了 1s → 2s → 4s → 8s 退避重試
- **JSON 為題庫真實來源**: 線上 admin CRUD 即時寫回,fresh install 從空 SEED 開始

──── 下面是原始的設計交接文件 ────

## Fidelity

**High-fidelity.** Final colors, typography, spacing, and layouts are all here. Recreate pixel-faithfully. Some details (drag/animate behaviors, real QR codes, real meme art) are placeholder; the production app should swap those for the real things while preserving the visual treatment.

## Game Mechanic

| Concept | Detail |
|---|---|
| Player count | 2–5 per room |
| Round flow | round start (3s countdown) → meme + blanks shown → players type in chat → first correct = round end; else timeout |
| Round length | Configurable 20–180s; default 60s |
| Total rounds | Configurable 3 / 5 / 8 / 12; default 5 |
| Answer reveal | Word count blanks always visible (e.g. `? ? ? ?` for 4-character answers). One blank is auto-revealed when remaining time hits 50% (configurable: off / 50% / 30%) |
| Buzzer rules | Any message typed in chat is silently compared to the answer. First exact match wins. Wrong guesses appear as normal chat messages |
| Wrong-guess penalty | Configurable: none / -5 / 3-second mute |
| Scoring | Winner gets base + (time_left / round_length) × bonus. Everyone else gets 0 for the round. Time-up = 0 for all |
| Final ranking | Cumulative score after N rounds → podium + medals |

## Tech Implementation Notes

- **Real-time transport**: WebSockets (Socket.io, native WS, or similar). The room must broadcast every chat message + blank-reveal event + scoreboard update to all members.
- **Server is source of truth**: clients never decide who won — the server compares incoming text to the answer and broadcasts the round result. This prevents cheating by inspecting client state.
- **Room state machine**: `lobby` → `round_start` → `playing` → `round_end` → (loop) → `game_over`
- **Sticky room codes**: 4-letter codes (A–Z), human-friendly (avoid I/O/Q for clarity).
- **Question bank format**:
  ```ts
  type MemeQuestion = {
    id: string;
    answer: string;        // exact answer (Chinese characters)
    answer_length: number; // derived
    emoji?: string;        // primary visual
    image_url?: string;    // optional full meme image
    category: '經典網路梗' | '台灣梗' | '表情包' | '電影名言' | '歌詞接龍' | '梗圖角色' | '抖音熱詞';
    difficulty: 'easy' | 'normal' | 'hard';
  }
  ```
- **Answer comparison**: case-insensitive, trim whitespace, normalize full-width vs half-width. Consider Levenshtein distance ≤ 1 for "close enough" → maybe a future feature, NOT default.

## Screens

All mobile screens are designed for **360 × 780** (post-status-bar). Desktop variants are **1100 × 680**. The design uses no scrolling within a screen — content is sized to fit.

### ① Entry

1. **Home** — Title `迷因` / `猜猜` (Impact-style, large stacked, second word in cyan), tagline `看圖、搶答、誰先想到那句話`, two primary CTAs (`開一場` / `用代碼加入`), three small footer links (`規則` / `題庫` / `設定`).
2. **Join Room** — 4 cell code input (auto-focus next), `ROOM CODE` label, status line confirming match (`✓ 找到房間「XXX」· N 人在等`), nickname input, emoji avatar grid (8 options), primary CTA `進房間 →`.
3. **QR Invite (Mobile)** — Big `ROOM CODE` text + faux QR card, share/copy buttons, `已加入 N/5` list, primary CTA `開始` (host only).
4. **QR Invite (Desktop)** — Three-column: left big room code (`160px` font), center large QR (`320px`), right player list + start. For projection / lobby TV.

### ② Lobby & Settings

5. **Lobby** — Cyan code banner with `QR` quick-action, player rows (avatar + name + host badge + ready check), 1 empty-slot dashed row, today's category preview chip row, footer with settings icon + big `開始` button.
6. **Settings** — Sections: 題庫 (multi-select category chips), 每回合計時 (slider 20–180s), 總回合數 (segmented 3/5/8/12), 提示揭露 (segmented 不揭 / 50% / 30%), 搶答錯誤 (segmented 無懲罰 / 扣5分 / 禁言3秒), 難度 (segmented 輕鬆/普通/地獄). Bottom save CTA.

### ③ Play

7. **Round Start** — Round number stacked (`第 2 題`, Impact-style), preview card showing blanks `? ? ? ?` + category tag + length tag, big countdown `3` with bobbing animation.
8. **Game (Mobile)** — Top row: round badge + timer + settings icon. Compact horizontal **leaderboard pills** (first place cyan bg + dark text, you lime bg + dark text). Center: **meme card** (large emoji on subtle gradient — no caption since that's the answer). Below: **blank row** + category/length chips. Below: **chat scroll** (most-recent-bottom; wrong guesses with ❌ icon; system messages centered). Footer: **input + send button** + 1-line helper text explaining buzzer mode.
9. **Game (Mobile, hint revealed)** — Same as 8 but with the first blank green (`revealed` state) showing `我` instead of `?`. Chat history also longer, including a system message `提示揭露 · 第一字 = 我`.
10. **Game (Desktop)** — Three columns: left leaderboard (vertical rows), center meme + blanks + helper, right chat + input. Top thin header with logo + round + timer.
11. **Hint Reveal Transition** — Full-screen, paper-bg `lines` variant. Label `剩 50% 時間 · 自動揭一字`, big shake-animated `提示！`, `BEFORE` blank row (all `?`), down arrow, `AFTER` blank row (first char revealed, green bg). 1s auto-advance.

### ④ Result

12. **Round Result (Correct)** — Winner Impact text (`<name>搶到了`), time-to-buzz line, large answer card with emoji + caption (this is where the meme is finally fully revealed), per-player scoring rows (winner row lime bg with dark text), bottom CTA `下一回 →`.
13. **Round Result (Timeout)** — Red Impact `時間到 ⏰`, large answer reveal card, "closest guesses" tag row showing players' attempts, all-zero score row, bottom CTA.
14. **Final Leaderboard** — Header `迷因王` (Impact), 3-block **podium** (rank 1 in middle, taller, with bobbing winner avatar), full ranking list below (first place lime/dark, you bg-soft), medal chip row (`🏆 迷因王` / `⚡ 神速` / `🎨 神筆` / `🤡 最ㄎ`), CTAs `截圖` / `回首頁` / `再玩一場`.

## Design Tokens

### Colors (CSS custom properties)

```css
/* base */
--bg:         #0A1A2E;     /* page bg, deepest */
--bg-soft:    #112B4A;     /* slightly raised section */
--bg-deep:    #050E1C;     /* deepest tone (banner) */
--paper-card: #1B345B;     /* primary card surface */
--white:      #284B7E;     /* "lighter surface" — used as btn/chip default bg */

/* text */
--ink:        #F2F6FA;     /* primary text (on dark surfaces) */
--ink-soft:   #9DB1CB;     /* secondary text */
--ink-faint:  rgba(242, 246, 250, 0.42); /* tertiary / placeholder */
--accent-ink: #061226;     /* text on bright accent surfaces */

/* accents — all in blue family */
--pink:       #00D4FF;     /* PRIMARY action — electric cyan */
--cyan:       #5FB3FF;     /* secondary — sky blue */
--lime:       #5BE8C8;     /* success / highlight — aqua */
--violet:     #8B95FF;     /* blue-violet */
--orange:     #FFD06A;     /* warm pop (rare) */
--red:        #FF6464;     /* warning */
```

**Contrast rule**: any element with bg = pink / cyan / lime / violet / orange / red MUST set `color: var(--accent-ink)`. Anything on `--paper-card` or `--white` surface uses `color: var(--ink)`.

### Typography

| Use | Family | Weight | Notes |
|---|---|---|---|
| Display / "Impact" | `Bangers` (Latin), `Noto Sans TC` 900 (Chinese) | 900 | Letter-spacing 0.05em for Latin; 0 for Chinese. Apply `-webkit-text-stroke: 2.5px var(--accent-ink)` + `text-shadow: 3px 4px 0 var(--accent-ink)` + `paint-order: stroke fill` for the outlined-shadow effect. Use `.thick` variant for hero titles (`stroke 3.5px` + `shadow 5px 6px`). |
| Body | `Noto Sans TC` | 500 / 700 | Default body |
| Bold body | `Noto Sans TC` | 900 | Class `.zh-black` — for scores, names |
| Mono labels | `Space Mono` | 700 | `ROOM CODE`, timestamps, etc. |
| Comic accent | `Comic Neue` | 700 | Rarely used |
| Pixel labels | `Press Start 2P` | 400 | Rarely used |

### Spacing / Geometry

```
border width:  2.5px solid var(--ink)        /* default for cards/chips */
radius:        6px (cards/btns), 14px (large containers), 999px (pills)
shadow.hard:   4px 4px 0 var(--ink)
shadow.mid:    3px 3px 0 var(--ink)
shadow.soft:   2px 2px 0 var(--ink)
```

The shadow is a **brutalist hard-edge offset** (not blurred). All elevated surfaces get one of these three sizes. Hover = shadow grows by 1px and element translates `-1px,-1px`; active = shadow collapses to 1px and element translates `3px,3px`.

### Background patterns

```css
/* default: subtle dot pattern */
background-color: var(--bg);
background-image:
  radial-gradient(circle at 1px 1px,  rgba(255,255,255,0.10) 1.2px, transparent 1.6px),
  radial-gradient(circle at 8px 8px,  rgba(255,255,255,0.04) 1px,   transparent 1.4px);
background-size: 16px 16px, 16px 16px;

/* .lines variant: horizontal ruled paper feel */
background-image: repeating-linear-gradient(0deg, transparent 0, transparent 22px,
  rgba(255,255,255,0.06) 22px, rgba(255,255,255,0.06) 23px);
```

### Tilt / motion

- Cards & stickers may have small CSS rotations: `-3deg` / `-1.2deg` / `1.2deg` / `3deg` for visual rhythm. Avoid making everything dead-straight.
- `bob`, `shake`, `pulse`, `flash`, `marquee` keyframes are defined in `styles.css` — see file for exact timings.

## Tweaks (in-design configuration panel)

The right-bottom panel in the design canvas exposes 2 live-tweakable settings:

1. **Each-round timer** (slider, 20–180s)
2. **Hint reveal trigger** (radio: off / 50% / 30%)

In production these should live in the **Settings** screen (`#05`) and persist per room.

## Assets

- **Meme imagery**: All meme placeholders are large Unicode emojis (`😭`, `🤣`, `😼` …) on a subtle gradient inside a bordered card. Production should support BOTH single-emoji answers AND uploaded image macros — the meme card layout supports either.
- **QR code**: The `FakeQR` component generates a deterministic-looking pattern from a string seed. Replace with a real QR library (e.g. `qrcode` npm). The card around it (white bg + thick black border + hard shadow) should be preserved as-is for visual consistency.
- **Avatars**: Simple emoji on a colored rounded-square (border + hard shadow). 6 background colors cycle: pink/cyan/lime/orange/violet/red. Production should let users pick an emoji + color combo.
- **Fonts**: All Google Fonts. The HTML head loads them; in production load via your build system or `@font-face`.

## Files in this bundle

| File | Purpose |
|---|---|
| `迷因猜猜 設計.html` | Open in a browser to see the full design canvas — all 14 screens side-by-side |
| `styles.css` | All design tokens + base styles (the source of truth for visual treatment) |
| `components.jsx` | Reusable visual components: `Avatar`, `Timer`, `Tag`, `BlankRow`, `Sticker`, `MemeCard`, `Leaderboard`, `ChatRow`, `FakeQR`, etc. |
| `screens-entry.jsx` | Home / Join / QR (mobile + desktop) |
| `screens-play.jsx` | Lobby / Settings / RoundStart / Game (mobile + desktop) / HintReveal |
| `screens-result.jsx` | RoundResult (correct + timeout) / FinalLeaderboard |
| `app.jsx` | Composes all screens into the design canvas; not part of the product |
| `design-canvas.jsx`, `tweaks-panel.jsx` | Scaffolding for the side-by-side viewer (not product code) |

## Build notes / things the design assumes

- Mobile screen size is **360 × 780** (status-bar excluded). Common iPhone width with generous height. Be flexible — the bottom-anchored CTA on Home / Join / QR can move up if a smaller viewport demands it.
- Desktop screens (QR invite, main game) at **1100 × 680**. Treat as min size; allow growth in fullscreen but keep proportions.
- All cards are static — no internal scroll. Plan content to fit.
- Chat is **column-reverse** (most recent at the bottom, growing upward) — newest visible without manual scroll.
- The "host" sees a `主持人` chip in lobby/QR screens; only host can press the start CTA.
