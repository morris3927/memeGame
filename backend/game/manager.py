"""全域房間管理。"""

from __future__ import annotations

import asyncio
from .room import Room
from .utils import gen_room_code


class RoomManager:
    def __init__(self):
        self.rooms: dict[str, Room] = {}
        self._lock = asyncio.Lock()

    async def create(self) -> Room:
        async with self._lock:
            code = gen_room_code(set(self.rooms.keys()))
            room = Room(code)
            self.rooms[code] = room
            return room

    def get(self, code: str) -> Room | None:
        return self.rooms.get(code.upper())

    async def gc(self) -> None:
        """清掉沒人的房間 (定期跑)。"""
        async with self._lock:
            dead = [code for code, r in self.rooms.items() if r.is_empty()]
            for code in dead:
                await self.rooms[code].shutdown()
                del self.rooms[code]


manager = RoomManager()
