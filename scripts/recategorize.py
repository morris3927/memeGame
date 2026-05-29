"""把舊題目重新按年份分類。"""
import json
from pathlib import Path

P = Path("/Users/morris/Desktop/Repo/network/backend/data/questions.json")
bank = json.loads(P.read_text(encoding="utf-8"))

# 已知的 年份對應 — 根據前面的研究結果
YEAR_MAP = {
    # m101-m109 影片片段
    "我的豆花": 2014, "出事了阿伯": 2014, "在大聲什麼": 2012,
    "哈味": 2018, "巴嘎NONO": 2018, "噴火龍": 2016,
    "大拇指": 2018, "頭好痛": 2020, "淡定紅茶": 2012,

    # m201-m208 反正我很閒
    "人民的法槌": 2020, "卑鄙": 2020, "抽菸bad": 2020,
    "浪漫突進": 2020, "構造改革": 2020, "量子糾纏": 2020,
    "大開殺戒": 2020, "話語霸權": 2020,

    # m301-m310 政治
    "發大財": 2018, "可憐哪": 2020, "撿到槍": 2019,
    "1450": 2019, "芒果乾": 2019, "校正回歸": 2021,
    "微解封": 2021, "同島一命": 2021, "桶箍": 2023, "人礦": 2023,

    # m401-m423 經典流行語
    "真香": 2018, "涼涼": 2018, "skr": 2018, "辣個男人": 2019,
    "雨女無瓜": 2019, "是在哈囉": 2019, "當我塑膠": 2019, "PUI PUI": 2021,
    "最頂": 2021, "啥款": 2021, "Duck不必": 2021, "蕾神之鎚": 2021,
    "九天玄女": 2022, "降肉": 2022, "歸剛欸": 2022, "芭比Q": 2022,
    "無敵星星": 2022, "腦霧": 2022, "挖苦挖苦": 2022, "種草": 2022,
    "姨母笑": 2022, "走心": 2022, "普信男": 2022,

    # m501-m508 2023
    "超派": 2023, "不敢相信": 2023, "山道猴": 2023, "莫忘初衷": 2023,
    "茶碗蒸": 2023, "涎鎮啊": 2023, "狒狒揚揚": 2023, "瑪卡巴卡": 2023,

    # m601-m609 2024
    "哥布林": 2024, "呀咧呀咧": 2024, "M3": 2024, "硬控": 2024,
    "蛋雕": 2024, "活網仔": 2024, "尊嘟假嘟": 2024, "卡皮巴拉": 2024,
    "切爾西": 2024,

    # m701-m706 2025
    "來都來了": 2025, "大展鴻圖": 2025, "真冰涼": 2025,
    "回答我": 2025, "我是秦始皇": 2025, "誰敢想": 2025,

    # m801-m804 2026
    "朋朋": 2026, "接住": 2026, "暈爛": 2026, "嘻嘻": 2026,

    # 通用 emoji 系 (m001-m030,沒法明確分年) → 留空,設為「經典」
}

# 抖音/中國梗的對應年份 (簡化)
EVERGREEN_YEAR = {
    "我裂開了": 2020, "笑死": None, "好家在": None, "崩潰中": None, "我就爛": 2020,
    "傻眼貓咪": 2017, "黑人問號": None, "森七七": None, "厲害了我的哥": 2018,
    "尷尬": None, "傻眼": None, "驚呆了": None, "已哭": None, "笑爛": None,
    "母湯": 2018, "凍蒜": None, "你各位": 2019, "我酸了": None, "在嗎": None,
    "我蕉了": None, "心累": None, "幹話王": None, "認真的嗎": None,
    "你是不是傻": None, "鴿王": None, "躺平": 2021, "內卷": 2021,
    "破防了": 2021, "yyds": 2021, "絕絕子": 2022,
}

updated = 0
for q in bank:
    answer = q["answer"]
    # 已經是 "YYYY 年" 格式的不動
    if q["category"].endswith(" 年"):
        continue
    year = YEAR_MAP.get(answer) or EVERGREEN_YEAR.get(answer)
    if year:
        q["category"] = f"{year} 年"
        updated += 1
    else:
        q["category"] = "經典"

# 按年份排序 (新到舊),經典放最後
def sort_key(q):
    c = q["category"]
    if c == "經典":
        return (1, q["id"])
    if c.endswith(" 年"):
        try: return (0, -int(c.split()[0]), q["id"])
        except: return (1, q["id"])
    return (2, q["id"])

bank.sort(key=sort_key)
P.write_text(json.dumps(bank, ensure_ascii=False, indent=2), encoding="utf-8")

# 統計
from collections import Counter
cats = Counter(q["category"] for q in bank)
print("分布:")
for c, n in sorted(cats.items(), key=lambda x: x[0], reverse=True):
    print(f"  {c}: {n}")
print(f"\n總共 {len(bank)} 題,更新了 {updated} 題的年份")
