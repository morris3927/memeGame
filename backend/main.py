"""FastAPI 入口: HTTP 靜態檔 + /ws WebSocket + /api/admin CRUD。

啟動:
    uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000

預設 frontend/ 為靜態檔目錄。Admin token 由 MG_ADMIN_TOKEN 環境變數設定,
預設 'admin' (開發用)。
"""

from __future__ import annotations

import asyncio
import logging
import os
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, File, Header, HTTPException, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .game import questions as Q
from .game.manager import manager


ROOT = Path(__file__).resolve().parent.parent
FRONTEND = ROOT / "frontend"
DESIGN = ROOT / "design"
DATA = ROOT / "backend" / "data"
IMAGES = DATA / "images"
IMAGES.mkdir(parents=True, exist_ok=True)

ADMIN_TOKEN = os.environ.get("MG_ADMIN_TOKEN", "admin")

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
log = logging.getLogger("memeguess")
if ADMIN_TOKEN == "admin":
    log.warning("MG_ADMIN_TOKEN 未設,使用預設 'admin' (開發用,請正式環境改掉)")

app = FastAPI(title="迷因猜猜")


# ── 公開 API ──────────────────────────────────────────────────────────────

@app.get("/")
async def index():
    return FileResponse(FRONTEND / "index.html")


@app.get("/admin")
async def admin_page():
    return FileResponse(FRONTEND / "admin.html")


@app.get("/api/meta")
async def meta():
    return {"categories": Q.get_categories()}


@app.post("/api/rooms")
async def create_room():
    room = await manager.create()
    log.info(f"+ room {room.code}")
    return {"code": room.code}


@app.get("/api/rooms/{code}")
async def get_room(code: str):
    room = manager.get(code)
    if not room:
        raise HTTPException(404, "找不到房間")
    return {
        "code": room.code,
        "phase": room.phase,
        "player_count": sum(1 for p in room.players.values() if p.connected),
    }


# ── Admin API (token 驗證) ─────────────────────────────────────────────────

def _check_admin(x_admin_token: Optional[str]) -> None:
    if not x_admin_token or x_admin_token != ADMIN_TOKEN:
        raise HTTPException(401, "Unauthorized")


class QuestionIn(BaseModel):
    answer: str = Field(min_length=1, max_length=20)
    emoji: Optional[str] = Field(default="❓", max_length=8)
    category: Optional[str] = Field(default="未分類", max_length=20)
    difficulty: Optional[str] = Field(default="normal", pattern="^(easy|normal|hard)$")
    image: Optional[str] = Field(default="", max_length=500)


class QuestionPatch(BaseModel):
    answer: Optional[str] = Field(default=None, min_length=1, max_length=20)
    emoji: Optional[str] = Field(default=None, max_length=8)
    category: Optional[str] = Field(default=None, max_length=20)
    difficulty: Optional[str] = Field(default=None, pattern="^(easy|normal|hard)$")
    image: Optional[str] = Field(default=None, max_length=500)


@app.post("/api/admin/reload")
async def admin_reload(x_admin_token: Optional[str] = Header(default=None)):
    _check_admin(x_admin_token)
    n = Q.reload_from_disk()
    log.info(f"admin reload: {n} 題")
    return {"total": n}


@app.get("/api/admin/questions")
async def admin_list(x_admin_token: Optional[str] = Header(default=None)):
    _check_admin(x_admin_token)
    bank = Q.all_questions()
    return {
        "questions": bank,
        "categories": sorted({q["category"] for q in bank}),
        "total": len(bank),
    }


@app.post("/api/admin/questions")
async def admin_add(q: QuestionIn, x_admin_token: Optional[str] = Header(default=None)):
    _check_admin(x_admin_token)
    added = Q.add_question(
        answer=q.answer.strip(), emoji=q.emoji,
        category=q.category.strip(), difficulty=q.difficulty,
    )
    log.info(f"admin + {added['id']} {added['answer']}")
    return added


@app.patch("/api/admin/questions/{qid}")
async def admin_update(
    qid: str, patch: QuestionPatch,
    x_admin_token: Optional[str] = Header(default=None),
):
    _check_admin(x_admin_token)
    updated = Q.update_question(qid, patch.model_dump(exclude_none=True))
    if not updated:
        raise HTTPException(404, "題目不存在")
    log.info(f"admin ~ {qid}")
    return updated


@app.delete("/api/admin/questions/{qid}")
async def admin_delete(qid: str, x_admin_token: Optional[str] = Header(default=None)):
    _check_admin(x_admin_token)
    if not Q.delete_question(qid):
        raise HTTPException(404, "題目不存在")
    # 刪題目時同時把圖檔清掉
    for old in IMAGES.glob(f"{qid}.*"):
        old.unlink(missing_ok=True)
    log.info(f"admin - {qid}")
    return {"ok": True}


@app.post("/api/admin/questions/{qid}/image")
async def admin_upload_image(
    qid: str,
    file: UploadFile = File(...),
    x_admin_token: Optional[str] = Header(default=None),
):
    _check_admin(x_admin_token)
    if not Q.get_question(qid):
        raise HTTPException(404, "題目不存在")
    ext = ".jpg"
    if file.filename and "." in file.filename:
        ext = "." + file.filename.rsplit(".", 1)[-1].lower()
        if ext not in (".jpg", ".jpeg", ".png", ".gif", ".webp"):
            raise HTTPException(400, "不支援的圖片格式")
    dest = IMAGES / f"{qid}{ext}"
    for old in IMAGES.glob(f"{qid}.*"):
        if old != dest:
            old.unlink(missing_ok=True)
    content = await file.read()
    if len(content) > 5 * 1024 * 1024:
        raise HTTPException(400, "圖片過大 (上限 5MB)")
    dest.write_bytes(content)
    rel_path = f"/data/images/{dest.name}?v={dest.stat().st_mtime_ns}"
    Q.update_question(qid, {"image": rel_path})
    log.info(f"admin img {qid} <- {file.filename} ({len(content)} bytes)")
    return Q.get_question(qid)


@app.delete("/api/admin/questions/{qid}/image")
async def admin_delete_image(qid: str, x_admin_token: Optional[str] = Header(default=None)):
    _check_admin(x_admin_token)
    q = Q.get_question(qid)
    if not q:
        raise HTTPException(404, "題目不存在")
    for old in IMAGES.glob(f"{qid}.*"):
        old.unlink(missing_ok=True)
    Q.update_question(qid, {"image": ""})
    return Q.get_question(qid)


# ── 圖片靜態 serve ─────────────────────────────────────────────────────────

app.mount("/data/images", StaticFiles(directory=str(IMAGES), html=False), name="images")


# ── design canvas (參考用) ─────────────────────────────────────────────────

app.mount("/design", StaticFiles(directory=str(DESIGN), html=False), name="design")
app.mount("/static", StaticFiles(directory=str(FRONTEND), html=False), name="static")


# ── 把 frontend/ 個別檔案掛到 / 之下 ───────────────────────────────────────

@app.get("/styles.css")
async def styles():
    return FileResponse(FRONTEND / "styles.css")


@app.get("/components.jsx")
async def components():
    return FileResponse(FRONTEND / "components.jsx", media_type="text/babel")


@app.get("/api.js")
async def api_js():
    return FileResponse(FRONTEND / "api.js", media_type="application/javascript")


@app.get("/app.jsx")
async def app_jsx():
    return FileResponse(FRONTEND / "app.jsx", media_type="text/babel")


@app.get("/admin.jsx")
async def admin_jsx():
    return FileResponse(FRONTEND / "admin.jsx", media_type="text/babel")


@app.get("/screens/{name}")
async def screen_file(name: str):
    f = FRONTEND / "screens" / name
    if not f.exists():
        raise HTTPException(404)
    return FileResponse(f, media_type="text/babel")


# ── WebSocket ──────────────────────────────────────────────────────────────


@app.websocket("/ws/{code}")
async def ws_endpoint(ws: WebSocket, code: str):
    await ws.accept()
    code = code.upper()
    room = manager.get(code)
    if not room:
        await ws.send_json({"type": "error", "msg": "找不到房間"})
        await ws.close()
        return

    try:
        first = await ws.receive_json()
    except WebSocketDisconnect:
        return
    if first.get("type") != "join":
        await ws.send_json({"type": "error", "msg": "請先送 join"})
        await ws.close()
        return

    name = (first.get("name") or "玩家").strip()[:12] or "玩家"
    emoji = first.get("emoji") or "😀"
    session_id = (first.get("session_id") or "").strip()[:64]

    async def sender(event: dict):
        await ws.send_json(event)

    try:
        player, is_reconnect = room.join_or_reconnect(
            name=name, emoji=emoji, send=sender, session_id=session_id,
        )
    except ValueError as e:
        await ws.send_json({"type": "error", "msg": str(e)})
        await ws.close()
        return

    await ws.send_json({"type": "joined", "pid": player.pid, "reconnected": is_reconnect})
    await room.push_state()
    if is_reconnect:
        await room.push_chat({"system": True, "text": f"🔄 {player.name} 重新連線"})
        log.info(f"[{room.code}] ↻ {player.name} ({player.pid})")
    else:
        log.info(f"[{room.code}] + {player.name} ({player.pid})")

    try:
        while True:
            data = await ws.receive_json()
            await _handle(room, player.pid, data)
    except WebSocketDisconnect:
        pass
    except Exception as e:
        log.exception(f"ws error: {e}")
    finally:
        gone, new_host = room.remove_player(player.pid)
        log.info(f"[{room.code}] - {player.name}")
        if gone and new_host:
            await room.push_chat({"system": True, "text": f"👑 主持人離開,{new_host.name} 接手"})
        elif gone and gone.pid == room.host_pid:
            pass  # 已經是 host 自己離開且沒人接手
        elif gone:
            await room.push_chat({"system": True, "text": f"👋 {gone.name} 離開了"})
        await room.push_state()
        if room.is_empty():
            await asyncio.sleep(60)
            if room.is_empty() and manager.get(room.code) is room:
                await room.shutdown()
                manager.rooms.pop(room.code, None)
                log.info(f"- room {room.code}")


async def _handle(room, pid: str, data: dict) -> None:
    t = data.get("type")
    if t == "guess":
        await room.submit_guess(pid, str(data.get("text", "")))
    elif t == "update_settings":
        room.update_settings(data.get("patch", {}), by_pid=pid)
        await room.push_state()
    elif t == "start_game":
        await room.start_game(by_pid=pid)
    elif t == "play_again":
        await room.play_again(by_pid=pid)
    elif t == "ping":
        pass
