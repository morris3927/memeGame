"""加 2026 年迷因 + 用精準關鍵字抓圖。

只挑「有實體視覺對應」的 2026 梗。每個梗用客製化搜尋關鍵字提升命中率。
"""
import json
import time
import hashlib
from pathlib import Path

import requests
import urllib3
urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)
from ddgs import DDGS

ROOT = Path("/Users/morris/Desktop/Repo/network")
DATA = ROOT / "backend" / "data"
IMG = DATA / "images"
P = DATA / "questions.json"

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
    "Accept": "image/*,*/*",
}

# (答案, 搜尋關鍵字, 年份)
NEW = [
    ("高麗菜煮蛋",       "高麗菜葉煮蛋 火鍋 Threads",   2026),
    ("龐奇",             "龐奇 Panchi 紅毛猩猩 小猴",   2026),
    ("從從容容游刃有餘", "王世堅 從從容容游刃有餘 質詢", 2026),
    ("麥當勞獵人",       "麥當勞 獵人 卡包 聯名",       2026),
    ("我ven一下",        "我ven一下 蔡英文 TikTok",     2026),
    ("ㄅ級分",           "ㄅ級分 注音 評分",             2026),
    ("脆",               "Threads 脆 logo 台灣",         2026),
]

# 載入現有題庫
bank = json.loads(P.read_text(encoding="utf-8"))
existing = {q["answer"] for q in bank}
existing_hashes = set()
for q in bank:
    fname = q.get("image", "").split("/")[-1].split("?")[0]
    fp = IMG / fname
    if fp.exists():
        existing_hashes.add(hashlib.md5(fp.read_bytes()).hexdigest())

max_n = max(int(q["id"].lstrip("m")) for q in bank)


def fetch(query: str) -> list[str]:
    try:
        return [r["image"] for r in DDGS().images(query=query, region="tw-tzh", max_results=10) if r.get("image")]
    except Exception as e:
        print(f"  search err: {e}")
        return []


def download(url: str, dest: Path) -> bool:
    try:
        r = requests.get(url, headers=HEADERS, timeout=10, verify=False)
        if r.status_code != 200:
            return False
        data = r.content
        if len(data) < 3000 or len(data) > 5 * 1024 * 1024:
            return False
        # 用 hash 比對,避免又抓到一樣的垃圾圖
        h = hashlib.md5(data).hexdigest()
        if h in existing_hashes:
            return False
        dest.write_bytes(data)
        existing_hashes.add(h)
        return True
    except Exception:
        return False


def guess_ext(url: str) -> str:
    u = url.lower().split("?")[0]
    for e in (".png", ".gif", ".webp", ".jpeg", ".jpg"):
        if u.endswith(e):
            return ".jpg" if e == ".jpeg" else e
    return ".jpg"


added = []
for ans, query, year in NEW:
    if ans in existing:
        print(f"[skip] {ans} 已存在")
        continue
    max_n += 1
    qid = f"m{max_n:03d}"
    print(f"[{qid}] {ans:>15} ← {query!r}")
    urls = fetch(query)
    if not urls:
        print(f"   ⚠ 沒搜尋結果,跳過")
        continue
    success = False
    for url in urls[:8]:
        ext = guess_ext(url)
        dest = IMG / f"{qid}{ext}"
        if download(url, dest):
            print(f"   ✓ 已下載 ({dest.name})")
            added.append({
                "id": qid, "answer": ans, "emoji": "🖼️",
                "category": f"{year} 年", "difficulty": "normal",
                "image": f"/data/images/{dest.name}?v={dest.stat().st_mtime_ns}",
            })
            success = True
            break
        time.sleep(0.4)
    if not success:
        print(f"   ✗ 找不到唯一的圖,跳過")
    time.sleep(3)

bank.extend(added)
P.write_text(json.dumps(bank, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"\n✓ 加入 {len(added)} 題,現有 {len(bank)} 題")
