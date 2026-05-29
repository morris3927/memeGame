"""自動為題庫抓圖。

用 DuckDuckGo 圖片搜尋,每題抓一張存到 backend/data/images/<id>.jpg,
並更新 questions.json 的 image 欄位指向本地路徑。

用法:
    python -m backend.fetch_images               # 跑全部缺圖的題目
    python -m backend.fetch_images --all         # 全部重抓 (包含已有圖的)
    python -m backend.fetch_images --only m001   # 只抓特定 ID
    python -m backend.fetch_images --limit 10    # 只跑前 10 個

抓不到的會在最後印出清單,可以手動補。
"""

from __future__ import annotations

import argparse
import time
from pathlib import Path

import requests
import urllib3
urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

try:
    from ddgs import DDGS  # 新名字
except ImportError:
    from duckduckgo_search import DDGS  # 舊套件 fallback

from .game import questions as Q

IMAGES_DIR = Path(__file__).resolve().parent / "data" / "images"
IMAGES_DIR.mkdir(parents=True, exist_ok=True)

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36"
    ),
    "Accept": "image/avif,image/webp,image/png,image/jpeg,image/*,*/*",
    "Referer": "https://duckduckgo.com/",
}


def build_query(answer: str) -> str:
    """組搜尋關鍵字。加 '迷因' 或 'meme' 讓結果更貼。"""
    return f"{answer} 迷因 梗圖"


def search_image(query: str, max_results: int = 8, retries: int = 3) -> list[str]:
    """回傳候選圖片 URL list (依分數排)。被 rate-limit 時自動 retry。"""
    for attempt in range(retries):
        try:
            ddgs = DDGS()
            results = list(ddgs.images(
                query=query,
                region="tw-tzh",
                safesearch="moderate",
                size="Medium",
                max_results=max_results,
            ))
            return [r["image"] for r in results if r.get("image")]
        except Exception as e:
            msg = str(e)
            if "Ratelimit" in msg or "202" in msg or "rate" in msg.lower():
                wait = 5 + attempt * 5
                print(f"  ⏸ ratelimit, wait {wait}s...", end="", flush=True)
                time.sleep(wait)
                continue
            print(f"  ⚠ search failed: {e}")
            return []
    return []


def download(url: str, dest: Path) -> bool:
    try:
        # verify=False 是為了避開有些站台憑證怪異;對抓迷因圖足夠
        resp = requests.get(url, headers=HEADERS, timeout=10, verify=False, stream=True)
        if resp.status_code != 200:
            return False
        ct = resp.headers.get("Content-Type", "")
        if "image" not in ct and not any(url.lower().endswith(e) for e in (".jpg", ".jpeg", ".png", ".gif", ".webp")):
            return False
        data = resp.content
        if len(data) < 2000 or len(data) > 5 * 1024 * 1024:
            return False
        dest.write_bytes(data)
        return True
    except Exception:
        return False


def guess_ext(url: str) -> str:
    url_low = url.lower().split("?")[0]
    for ext in (".jpg", ".jpeg", ".png", ".gif", ".webp"):
        if url_low.endswith(ext):
            return ext if ext != ".jpeg" else ".jpg"
    return ".jpg"


def fetch_one(q: dict, force: bool = False) -> tuple[bool, str]:
    """回傳 (success, message)。"""
    qid = q["id"]
    answer = q["answer"]

    # 已有本地圖 + 不強制 → 跳過
    if not force and q.get("image", "").startswith("/data/images/"):
        return True, "skip (existing)"

    query = build_query(answer)
    urls = search_image(query)
    if not urls:
        return False, "no candidates"

    for i, url in enumerate(urls):
        ext = guess_ext(url)
        dest = IMAGES_DIR / f"{qid}{ext}"
        ok = download(url, dest)
        if ok:
            # 清掉同 ID 其他副檔名舊圖
            for old in IMAGES_DIR.glob(f"{qid}.*"):
                if old != dest:
                    old.unlink(missing_ok=True)
            rel = f"/data/images/{dest.name}?v={dest.stat().st_mtime_ns}"
            Q.update_question(qid, {"image": rel})
            return True, f"saved (try {i+1})"
        time.sleep(0.3)

    return False, f"all {len(urls)} candidates failed"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--all", action="store_true", help="重抓所有題目 (含已有圖)")
    ap.add_argument("--only", help="只抓特定題目 ID")
    ap.add_argument("--limit", type=int, default=0, help="只跑前 N 個")
    ap.add_argument("--delay", type=float, default=3.0, help="每題之間的延遲秒數")
    args = ap.parse_args()

    bank = Q.all_questions()
    if args.only:
        bank = [q for q in bank if q["id"] == args.only]
    elif not args.all:
        bank = [q for q in bank if not q.get("image")]
    if args.limit:
        bank = bank[: args.limit]

    if not bank:
        print("沒有需要抓圖的題目。")
        return

    print(f"準備抓 {len(bank)} 張圖到 {IMAGES_DIR}")
    success, failed = [], []
    for i, q in enumerate(bank):
        print(f"[{i+1:>3}/{len(bank)}] {q['id']} 「{q['answer']}」 ... ", end="", flush=True)
        ok, msg = fetch_one(q, force=args.all)
        print(msg)
        (success if ok else failed).append(q)
        if i < len(bank) - 1:
            time.sleep(args.delay)

    print()
    print(f"✓ 成功 {len(success)} / 失敗 {len(failed)}")
    if failed:
        print("\n需手動補圖的題目:")
        for q in failed:
            print(f"  {q['id']}  {q['answer']}")


if __name__ == "__main__":
    main()
