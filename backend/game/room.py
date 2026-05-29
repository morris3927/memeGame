"""房間 + 狀態機。

phase: lobby → round_start → playing → round_end → (loop) → game_over

每個 Room 用一個 asyncio.Lock 保護 mutable state, broadcast 推播給所有
連線中的 player. 計時用 asyncio.create_task + cancel。
"""

from __future__ import annotations

import asyncio
import time
from dataclasses import dataclass, field
from typing import Any, Awaitable, Callable

from .questions import Question, pick_questions, get_categories
from .utils import gen_id, is_correct, score_for

Sender = Callable[[dict], Awaitable[None]]


MAX_PLAYERS_HARD = 40  # 系統絕對上限


@dataclass
class Player:
    pid: str
    name: str
    emoji: str
    score: int = 0
    connected: bool = True
    muted_until: float = 0.0
    send: Sender | None = None
    session_id: str = ""  # client-side UUID,用來辨識重連

    def to_public(self) -> dict:
        return {
            "pid": self.pid,
            "name": self.name,
            "emoji": self.emoji,
            "score": self.score,
            "connected": self.connected,
        }


@dataclass
class Settings:
    round_seconds: int = 15  # 固定 15 秒
    total_rounds: int = 5
    max_players: int = 5  # 1-40,主持人可調
    hint_reveal: str = "off"  # 'off' | '50%' | '30%' (10 秒太短,預設關閉)
    wrong_penalty: str = "none"  # 'none' | 'minus5' | 'mute3'
    difficulty: str = "mixed"  # 'easy' | 'normal' | 'hard' | 'mixed'
    categories: list[str] = field(default_factory=lambda: get_categories())

    def to_dict(self) -> dict:
        return {
            "round_seconds": self.round_seconds,
            "total_rounds": self.total_rounds,
            "max_players": self.max_players,
            "hint_reveal": self.hint_reveal,
            "wrong_penalty": self.wrong_penalty,
            "difficulty": self.difficulty,
            "categories": self.categories,
        }


@dataclass
class RoundState:
    index: int  # 0-based
    question: Question
    revealed: list[bool]
    started_at: float  # epoch seconds when phase='playing'
    ends_at: float
    winner_pid: str | None = None
    win_time: float | None = None
    hint_done: bool = False
    guesses: list[dict] = field(default_factory=list)  # for timeout summary


class Room:
    def __init__(self, code: str):
        self.code = code
        self.players: dict[str, Player] = {}
        self.host_pid: str | None = None
        self.settings = Settings()
        self.phase: str = "lobby"  # lobby | round_start | playing | round_end | game_over
        self.round: RoundState | None = None
        self.questions: list[Question] = []
        self._task: asyncio.Task | None = None
        self._lock = asyncio.Lock()

    # ── lifecycle ────────────────────────────────────────────────────────────

    def join_or_reconnect(
        self, name: str, emoji: str, send: Sender, session_id: str = "",
    ) -> tuple[Player, bool]:
        """
        嘗試重連:若 session_id 對應到已存在玩家就接管那位 (保留分數)。
        否則新增玩家 (受 MAX_PLAYERS 限制)。
        回傳 (player, is_reconnect)。
        放不下時 raise ValueError。
        """
        if session_id:
            for p in self.players.values():
                if p.session_id == session_id:
                    p.name = (name or p.name).strip()[:12] or p.name
                    p.emoji = emoji or p.emoji
                    p.send = send
                    p.connected = True
                    return p, True

        connected_count = sum(1 for p in self.players.values() if p.connected)
        if connected_count >= self.settings.max_players:
            raise ValueError(f"房間已滿 ({self.settings.max_players} 人上限)")

        pid = gen_id("p_")
        p = Player(pid=pid, name=name, emoji=emoji, send=send, session_id=session_id)
        self.players[pid] = p
        if self.host_pid is None:
            self.host_pid = pid
        return p, False

    def remove_player(self, pid: str) -> tuple[Player | None, Player | None]:
        """標記離線。回傳 (離開的 player, 新主持人 或 None)。"""
        p = self.players.get(pid)
        if not p:
            return None, None
        p.connected = False
        new_host = None
        if self.host_pid == pid:
            for other in self.players.values():
                if other.connected and other.pid != pid:
                    self.host_pid = other.pid
                    new_host = other
                    break
            else:
                self.host_pid = None
        return p, new_host

    def is_empty(self) -> bool:
        return not any(p.connected for p in self.players.values())

    # ── public snapshot ──────────────────────────────────────────────────────

    def snapshot(self, for_pid: str | None = None) -> dict:
        round_info = None
        if self.round:
            q = self.round.question
            # revealed_chars: 每個位置的字元 (沒揭就是 None) — 讓 client 顯示
            revealed_chars = [
                (q.answer[i] if self.round.revealed[i] else None)
                for i in range(q.answer_length)
            ]
            round_info = {
                "index": self.round.index,
                "total": self.settings.total_rounds,
                "emoji": q.emoji,
                "image": q.image,
                "category": q.category,
                "answer_length": q.answer_length,
                "revealed": self.round.revealed,
                "revealed_chars": revealed_chars,
                # answer 只在 round_end / game_over 揭曉
                "answer": q.answer if self.phase in ("round_end", "game_over") else None,
                "ends_at": self.round.ends_at,
                "round_seconds": self.settings.round_seconds,
                "winner_pid": self.round.winner_pid,
                "win_time": self.round.win_time,
                "guesses": self.round.guesses if self.phase == "round_end" else [],
            }
        return {
            "code": self.code,
            "phase": self.phase,
            "host_pid": self.host_pid,
            "settings": self.settings.to_dict(),
            "players": [p.to_public() for p in self.players.values() if p.connected or self.phase != "lobby"],
            "you_pid": for_pid,
            "round": round_info,
        }

    # ── broadcast ────────────────────────────────────────────────────────────

    async def broadcast(self, event: dict) -> None:
        for p in list(self.players.values()):
            if p.connected and p.send:
                try:
                    await p.send(event)
                except Exception:
                    p.connected = False

    async def push_state(self) -> None:
        for p in list(self.players.values()):
            if p.connected and p.send:
                try:
                    await p.send({"type": "state", "state": self.snapshot(for_pid=p.pid)})
                except Exception:
                    p.connected = False

    async def push_chat(self, entry: dict) -> None:
        await self.broadcast({"type": "chat", "entry": entry})

    # ── settings ─────────────────────────────────────────────────────────────

    def update_settings(self, patch: dict, by_pid: str) -> None:
        if by_pid != self.host_pid:
            return
        if self.phase != "lobby":
            return
        s = self.settings
        # round_seconds 固定 10,忽略外部修改
        if (v := patch.get("total_rounds")) is not None:
            try:
                n = int(v)
                if 1 <= n <= 20:
                    s.total_rounds = n
            except (ValueError, TypeError):
                pass
        if (v := patch.get("max_players")) is not None:
            try:
                n = int(v)
                if 1 <= n <= MAX_PLAYERS_HARD:
                    s.max_players = n
            except (ValueError, TypeError):
                pass
        if (v := patch.get("hint_reveal")) in ("off", "50%", "30%"):
            s.hint_reveal = v
        if (v := patch.get("wrong_penalty")) in ("none", "minus5", "mute3"):
            s.wrong_penalty = v
        if (v := patch.get("difficulty")) in ("easy", "normal", "hard", "mixed"):
            s.difficulty = v
        if (v := patch.get("categories")) is not None and isinstance(v, list):
            cats = get_categories()
            s.categories = [c for c in v if c in cats] or list(cats)

    # ── game flow ────────────────────────────────────────────────────────────

    async def start_game(self, by_pid: str) -> None:
        if by_pid != self.host_pid or self.phase != "lobby":
            return
        if sum(1 for p in self.players.values() if p.connected) < 1:
            await self._send_to(by_pid, {"type": "error", "msg": "至少需要 1 位玩家"})
            return
        self.questions = pick_questions(
            self.settings.total_rounds,
            categories=self.settings.categories,
            difficulty=self.settings.difficulty,
        )
        for p in self.players.values():
            p.score = 0
        self._cancel_task()
        self._task = asyncio.create_task(self._run_game())

    async def _run_game(self) -> None:
        try:
            for i, q in enumerate(self.questions):
                await self._run_round(i, q)
                if self.is_empty():
                    return
            await self._finish_game()
        except asyncio.CancelledError:
            raise
        except Exception as e:
            print(f"[room {self.code}] _run_game error: {e}")

    async def _run_round(self, idx: int, q: Question) -> None:
        # ── round_start countdown (3s) ──────────────────────────────────────
        self.phase = "round_start"
        self.round = RoundState(
            index=idx,
            question=q,
            revealed=[False] * q.answer_length,
            started_at=0.0,
            ends_at=0.0,
        )
        await self.push_state()
        await asyncio.sleep(3.0)
        if self.is_empty():
            return

        # ── playing ─────────────────────────────────────────────────────────
        now = time.time()
        rs = self.settings.round_seconds
        self.round.started_at = now
        self.round.ends_at = now + rs
        self.phase = "playing"
        await self.push_state()
        await self.push_chat({"system": True, "text": f"第 {idx + 1} 回合 · 開始"})

        # hint reveal trigger
        hint_at: float | None = None
        if self.settings.hint_reveal == "50%":
            hint_at = now + rs * 0.5
        elif self.settings.hint_reveal == "30%":
            hint_at = now + rs * 0.7

        # 等待: 時間到 / 有人答對
        while time.time() < self.round.ends_at and self.round.winner_pid is None:
            if hint_at and not self.round.hint_done and time.time() >= hint_at:
                self.round.hint_done = True
                # 揭一個還沒揭的隨機字
                import random
                hidden = [i for i, r in enumerate(self.round.revealed) if not r]
                if hidden:
                    pick = random.choice(hidden)
                    self.round.revealed[pick] = True
                    await self.push_state()
                    await self.push_chat({
                        "system": True,
                        "text": f"提示揭露 · 第 {pick + 1} 字 = {q.answer[pick]}",
                    })
            await asyncio.sleep(0.2)
            if self.is_empty():
                return

        # ── round_end ───────────────────────────────────────────────────────
        self.phase = "round_end"
        if self.round.winner_pid:
            winner = self.players[self.round.winner_pid]
            time_left = max(0.0, self.round.ends_at - (self.round.win_time or time.time()))
            pts = score_for(time_left, rs)
            winner.score += pts
            await self.push_chat({
                "system": True,
                "text": f"🎉 {winner.name} 搶到了!答案是「{q.answer}」",
            })
        else:
            await self.push_chat({"system": True, "text": f"⏰ 時間到!答案是「{q.answer}」"})
        await self.push_state()
        # 有人答對 → 快點進下一題 (3 秒);沒人答對 → 久一點讓大家看答案 (5 秒)
        await asyncio.sleep(3.0 if self.round.winner_pid else 5.0)

    async def _finish_game(self) -> None:
        self.phase = "game_over"
        self.round = None
        await self.push_state()

    async def next_or_finish(self, by_pid: str) -> None:
        """目前由 server tick 自動處理,host 點下一回合則直接縮短等待。"""
        # 簡化版: 不另外處理,由 _run_round 的 6s 自動推進
        pass

    async def play_again(self, by_pid: str) -> None:
        if by_pid != self.host_pid or self.phase != "game_over":
            return
        self.phase = "lobby"
        self.round = None
        self.questions = []
        for p in self.players.values():
            p.score = 0
        await self.push_state()

    # ── guess ────────────────────────────────────────────────────────────────

    async def submit_guess(self, pid: str, text: str) -> None:
        player = self.players.get(pid)
        if not player or not player.connected:
            return
        text = text.strip()
        if not text:
            return
        # mute check
        if time.time() < player.muted_until:
            await self._send_to(pid, {
                "type": "chat",
                "entry": {"system": True, "text": "你被禁言中,稍後再試"},
            })
            return

        if self.phase != "playing" or not self.round:
            # 大廳或結算階段就當聊天訊息
            await self.push_chat({
                "pid": pid, "name": player.name, "emoji": player.emoji,
                "text": text, "kind": "chat",
            })
            return

        if is_correct(text, self.round.question.answer):
            # 第一個答對的人贏
            if self.round.winner_pid is None:
                self.round.winner_pid = pid
                self.round.win_time = time.time()
                await self.push_chat({
                    "pid": pid, "name": player.name, "emoji": player.emoji,
                    "text": text, "kind": "correct",
                })
            else:
                # 已經有人贏了,當聊天
                await self.push_chat({
                    "pid": pid, "name": player.name, "emoji": player.emoji,
                    "text": text, "kind": "chat",
                })
        else:
            # 錯誤搶答
            self.round.guesses.append({
                "pid": pid, "name": player.name, "emoji": player.emoji, "text": text,
            })
            # 限制保留最近 8 筆給 timeout summary
            self.round.guesses = self.round.guesses[-8:]
            await self.push_chat({
                "pid": pid, "name": player.name, "emoji": player.emoji,
                "text": text, "kind": "wrong",
            })
            # 處罰
            if self.settings.wrong_penalty == "minus5":
                player.score = max(0, player.score - 5)
                await self.push_state()
            elif self.settings.wrong_penalty == "mute3":
                player.muted_until = time.time() + 3.0

    # ── helpers ──────────────────────────────────────────────────────────────

    async def _send_to(self, pid: str, event: dict) -> None:
        p = self.players.get(pid)
        if p and p.connected and p.send:
            try:
                await p.send(event)
            except Exception:
                p.connected = False

    def _cancel_task(self) -> None:
        if self._task and not self._task.done():
            self._task.cancel()
        self._task = None

    async def shutdown(self) -> None:
        self._cancel_task()
