"""迷因題庫。

存於 backend/data/questions.json,啟動時自動 seed 預設題目。
所有 CRUD 操作都會同步寫回檔案。
"""

from __future__ import annotations

import json
import random
import threading
from dataclasses import dataclass
from pathlib import Path
from typing import Literal


Category = Literal[
    "經典網路梗", "台灣梗", "表情包", "電影名言", "歌詞接龍",
    "梗圖角色", "抖音熱詞", "YouTuber 系列", "新聞片段", "政治流行語",
]
Difficulty = Literal["easy", "normal", "hard"]


@dataclass(frozen=True)
class Question:
    id: str
    answer: str
    emoji: str
    category: str
    difficulty: str
    image: str = ""  # 本地路徑 (/data/images/m001.jpg) 或外部 URL,空 = 用 emoji

    @property
    def answer_length(self) -> int:
        return len(self.answer)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "answer": self.answer,
            "emoji": self.emoji,
            "category": self.category,
            "difficulty": self.difficulty,
            "image": self.image,
        }


# ── 預設題庫 (僅在 backend/data/questions.json 不存在時 seed) ──────────
# 正常狀況題庫的真實來源是 backend/data/questions.json,
# 由 admin 介面 (/admin) 或 scripts/ 工具維護。新裝環境保持空,讓使用者自建。
SEED: list[dict] = []


# ── JSON 持久化 ──────────────────────────────────────────────────────────

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
DATA_PATH = DATA_DIR / "questions.json"
_lock = threading.Lock()
_cache: list[dict] | None = None


def _load_from_disk() -> list[dict]:
    if not DATA_PATH.exists():
        DATA_DIR.mkdir(exist_ok=True, parents=True)
        DATA_PATH.write_text(
            json.dumps(SEED, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        return [dict(q) for q in SEED]
    with open(DATA_PATH, encoding="utf-8") as f:
        return json.load(f)


def _save_to_disk(bank: list[dict]) -> None:
    DATA_DIR.mkdir(exist_ok=True, parents=True)
    DATA_PATH.write_text(
        json.dumps(bank, ensure_ascii=False, indent=2), encoding="utf-8"
    )


def _get_cache() -> list[dict]:
    global _cache
    if _cache is None:
        _cache = _load_from_disk()
    return _cache


def reload_from_disk() -> int:
    """強制重讀 JSON 檔 (給外部腳本改檔後同步)。"""
    global _cache
    with _lock:
        _cache = _load_from_disk()
        return len(_cache)


def _normalize(q: dict) -> dict:
    """確保所有欄位存在 (給老資料補預設值)。"""
    return {
        "id": q.get("id", ""),
        "answer": q.get("answer", ""),
        "emoji": q.get("emoji", "❓"),
        "category": q.get("category", "未分類"),
        "difficulty": q.get("difficulty", "normal"),
        "image": q.get("image", ""),
    }


def all_questions() -> list[dict]:
    """回傳一份 copy。"""
    with _lock:
        return [_normalize(q) for q in _get_cache()]


def get_question(qid: str) -> dict | None:
    with _lock:
        for q in _get_cache():
            if q["id"] == qid:
                return dict(q)
    return None


def add_question(
    answer: str,
    emoji: str = "❓",
    category: str = "未分類",
    difficulty: str = "normal",
    image: str = "",
) -> dict:
    with _lock:
        bank = _get_cache()
        max_n = 0
        for q in bank:
            try:
                n = int(q["id"].lstrip("m"))
                max_n = max(max_n, n)
            except (ValueError, KeyError):
                pass
        new_q = {
            "id": f"m{max_n + 1:03d}",
            "answer": answer,
            "emoji": emoji or "❓",
            "category": category or "未分類",
            "difficulty": difficulty or "normal",
            "image": image or "",
        }
        bank.append(new_q)
        _save_to_disk(bank)
        return dict(new_q)


def update_question(qid: str, patch: dict) -> dict | None:
    with _lock:
        bank = _get_cache()
        for q in bank:
            if q["id"] == qid:
                for k in ("answer", "emoji", "category", "difficulty", "image"):
                    if k in patch and patch[k] is not None:
                        q[k] = patch[k]
                # 確保所有欄位都存在 (老資料可能沒 image)
                q.setdefault("image", "")
                _save_to_disk(bank)
                return dict(q)
    return None


def delete_question(qid: str) -> bool:
    with _lock:
        bank = _get_cache()
        before = len(bank)
        bank[:] = [q for q in bank if q["id"] != qid]
        if len(bank) != before:
            _save_to_disk(bank)
            return True
    return False


# ── 給遊戲用 ──────────────────────────────────────────────────────────────

def pick_questions(
    n: int,
    categories: list[str] | None = None,
    difficulty: str | None = None,
    seed: int | None = None,
) -> list[Question]:
    """從題庫挑 n 題,可選類別/難度過濾。"""
    bank = all_questions()
    pool = bank
    if categories:
        pool = [q for q in pool if q["category"] in categories]
    if difficulty and difficulty != "mixed":
        pool = [q for q in pool if q["difficulty"] == difficulty]
    if not pool:
        pool = bank
    rng = random.Random(seed)
    if len(pool) >= n:
        picked = rng.sample(pool, n)
    else:
        picked = rng.choices(pool, k=n)
    return [Question(**_normalize(q)) for q in picked]


def get_categories() -> list[str]:
    """動態回傳目前題庫的所有類別。"""
    return sorted({q["category"] for q in all_questions()})
