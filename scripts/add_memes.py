"""補充 2023-2026 + 經典政治流行語,塞進 questions.json。"""
import json
from pathlib import Path

P = Path("/Users/morris/Desktop/Repo/network/backend/data/questions.json")
bank = json.loads(P.read_text(encoding="utf-8"))
existing = {q["answer"].strip() for q in bank}
max_n = max(int(q["id"].lstrip("m")) for q in bank)

NEW = [
    # 2023 年
    ("超派",          2023),
    ("山道猴子",      2023),
    ("莫忘初衷",      2023),
    ("茶碗蒸",        2023),
    ("涎鎮啊",        2023),
    ("狒狒揚揚",      2023),
    ("瑪卡巴卡",      2023),
    ("人礦",          2023),
    ("桶箍",          2023),

    # 2024 年
    ("哥布林",        2024),
    ("破防",          2024),
    ("呀咧呀咧",      2024),
    ("M3",            2024),
    ("硬控",          2024),
    ("蛋雕",          2024),
    ("活網仔",        2024),
    ("已購買小孩愛吃", 2024),
    ("尊嘟假嘟",      2024),
    ("卡皮巴拉",      2024),
    ("切爾西",        2024),
    ("麥當勞獵人",    2024),
    ("蘑菇燈",        2024),
    ("高麗菜煮蛋那桌", 2024),
    ("16蹲",          2024),
    ("上班噁心穿搭",  2024),
    ("時間差不多咯",  2024),
    ("Threads",       2024),
    ("奶龍",          2024),

    # 2025 年
    ("來都來了",      2025),
    ("大展鴻圖",      2025),
    ("真冰涼",        2025),
    ("露比醬",        2025),
    ("回答我",        2025),
    ("我是秦始皇",    2025),
    ("義大利山海經",  2025),
    ("你後面有車",    2025),
    ("誰敢想",        2025),
    ("從從容容游刃有餘", 2025),
    ("肯恰拿",        2025),
    ("67",            2025),
    ("PDF",           2025),
    ("龐奇",          2025),
    ("我ven一下",     2025),
    ("ㄅ級分",        2025),

    # 2026 年
    ("朋朋",          2026),
    ("接住",          2026),
    ("I人E人",        2026),
    ("暈爛",          2026),
    ("嘻嘻",          2026),
    ("留友看",        2026),

    # 經典 / 政治流行語
    ("可憐哪",        2020),
    ("發大財",        2018),
    ("凍蒜",          2018),
    ("1450",          2019),
    ("撿到槍",        2019),
    ("真香",          2018),
    ("涼涼",          2018),
    ("雨女無瓜",      2019),
    ("芒果乾",        2019),
    ("校正回歸",      2021),
    ("微解封",        2021),
    ("同島一命",      2021),
    ("蕾神之鎚",      2021),
    ("啥款",          2021),
    ("Duck不必",      2021),
    ("最頂",          2021),
    ("九天玄女",      2022),
    ("降肉",          2022),
    ("歸剛欸",        2022),
    ("芭比Q",         2022),
    ("無敵星星",      2022),
    ("挖苦挖苦",      2022),
    ("yyds",          2021),
    ("絕絕子",        2022),
    ("躺平",          2021),
    ("內卷",          2021),
    ("人民的法槌",    2020),

    # 反正我很閒系列
    ("浪漫突進",      2020),
    ("構造改革",      2020),
    ("量子糾纏",      2020),
]

added = 0
skipped = []
for ans, year in NEW:
    if ans in existing:
        skipped.append(ans)
        continue
    max_n += 1
    bank.append({
        "id": f"m{max_n:03d}",
        "answer": ans,
        "emoji": "🖼️",
        "category": f"{year} 年",
        "difficulty": "normal",
        "image": "",
    })
    existing.add(ans)
    added += 1

P.write_text(json.dumps(bank, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"新增 {added} 題,跳過 {len(skipped)}: {skipped}")
print(f"總計: {len(bank)} 題")
from collections import Counter
print("\n按年份:")
for c, n in sorted(Counter(q["category"] for q in bank).items(), reverse=True):
    print(f"  {c}: {n}")
