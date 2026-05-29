"""通用工具: 房間碼產生、答案正規化、ID 產生。"""

from __future__ import annotations

import random
import string
import unicodedata
import uuid

# 避免 I / O / Q 視覺混淆
_CODE_LETTERS = "ABCDEFGHJKLMNPRSTUVWXYZ"


def gen_room_code(taken: set[str] | None = None) -> str:
    """產生 4 字母房間碼,避開已用碼。"""
    taken = taken or set()
    for _ in range(200):
        code = "".join(random.choices(_CODE_LETTERS, k=4))
        if code not in taken:
            return code
    raise RuntimeError("無法產生唯一房間碼 (房間太多?)")


def gen_id(prefix: str = "") -> str:
    return f"{prefix}{uuid.uuid4().hex[:10]}"


def normalize_answer(s: str) -> str:
    """正規化答案: 去空白、轉小寫、半形/全形對齊。"""
    s = unicodedata.normalize("NFKC", s).strip().lower()
    # 把所有空白/標點性質的常見字元去掉,讓「我裂開了」與「我裂開 了」算同
    return "".join(ch for ch in s if not ch.isspace())


def is_correct(guess: str, answer: str) -> bool:
    return normalize_answer(guess) == normalize_answer(answer)


def score_for(time_left: float, round_length: float) -> int:
    """贏家得分 = 剩下的秒數 (向上取整),至少 1 分。"""
    import math
    return max(1, math.ceil(time_left))
