"""從 TWmeme repo 的 history.html 抽出 年份→迷因列表 (含圖)。"""
import re
import shutil
import json
from pathlib import Path

SRC = Path("/tmp/TWmeme")
HTML = (SRC / "history.html").read_text(encoding="utf-8")

# 抓每個 <div class="timeline-item" id="2022">...直到下一個 timeline-item 或結束
sections = re.findall(
    r'<div\s+class="timeline-item"\s+id="(\d{4})">(.*?)(?=<div\s+class="timeline-item"|</section>)',
    HTML, re.DOTALL,
)

year_memes = {}
for year_s, chunk in sections:
    year = int(year_s)
    # 每行: <p>YYYY.MM 名稱</p><a ...><img src="X" alt="Y"></a>
    items = re.findall(
        r'<p>\d{4}\.\d{2}\s+([^<]+?)</p>.*?<img\s+src="([^"]+)"\s+alt="([^"]*)"',
        chunk, re.DOTALL,
    )
    year_memes[year] = items

print("年份分布:")
for y in sorted(year_memes.keys(), reverse=True):
    print(f"  {y}: {len(year_memes[y])} 個")
print(f"總數: {sum(len(v) for v in year_memes.values())}")
print()

# 輸出到 backend/data
DEST = Path("/Users/morris/Desktop/Repo/network/backend/data")
IMG_DEST = DEST / "images"
IMG_DEST.mkdir(parents=True, exist_ok=True)
existing_path = DEST / "questions.json"
existing = json.loads(existing_path.read_text(encoding="utf-8")) if existing_path.exists() else []
existing_answers = {q["answer"].strip() for q in existing}

added = []
skipped = []
max_n = max([int(q["id"].lstrip("m")) for q in existing], default=0)

for year in sorted(year_memes.keys(), reverse=True):
    for caption, src, alt in year_memes[year]:
        # 用 caption (從 <p>) 作為答案,因為它通常比 alt 完整
        answer = caption.strip()
        if not answer:
            answer = alt.strip()
        if not answer:
            continue
        if answer in existing_answers:
            skipped.append(answer)
            continue
        src_path = SRC / src.lstrip("./").lstrip("/")
        if not src_path.exists():
            continue
        max_n += 1
        new_id = f"m{max_n:03d}"
        ext = src_path.suffix.lower()
        dest_img = IMG_DEST / f"{new_id}{ext}"
        shutil.copy(src_path, dest_img)
        existing_answers.add(answer)
        added.append({
            "id": new_id,
            "answer": answer,
            "emoji": "🖼️",
            "category": f"{year} 年",
            "difficulty": "normal",
            "image": f"/data/images/{dest_img.name}",
        })

print(f"新增 {len(added)} 題,跳過已存在 {len(skipped)} 題")
existing_path.write_text(json.dumps(existing + added, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"questions.json 現有 {len(existing) + len(added)} 題")
print(f"圖檔: {IMG_DEST}")
