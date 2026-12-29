from collections import OrderedDict
from copy import deepcopy
from dataclasses import dataclass
from math import isfinite
from threading import RLock
from time import monotonic
from typing import Callable, List, Optional

from .models import (
    RouteCandidate,
    RouteOptimizationRequest,
)


@dataclass
class CacheEntry:

    routes: List[RouteCandidate]
    expires_at: float


class RouteCache:

    def __init__(
        self,
        ttl_seconds: float = 300,
        max_entries: int = 1000,
        clock: Callable[[], float] = monotonic,
    ):

        if not isfinite(ttl_seconds) or ttl_seconds <= 0:
            raise ValueError("Invalid cache TTL")

        if type(max_entries) is not int or max_entries <= 0:
            raise ValueError("Invalid cache capacity")

        self.ttl_seconds = ttl_seconds
        self.max_entries = max_entries
        self.clock = clock

        self._entries = OrderedDict()
        self._lock = RLock()

        self.hits = 0
        self.misses = 0
        self.evictions = 0
        self.expirations = 0

    @staticmethod
    def build_key(
        request: RouteOptimizationRequest,
        provider: str,
    ) -> tuple:

        return (
            provider,
            request.origin.latitude,
            request.origin.longitude,
            request.destination.latitude,
            request.destination.longitude,
            request.alternatives,
            request.preference.value,
        )

    def get(
        self,
        key: tuple,
    ) -> Optional[List[RouteCandidate]]:

        with self._lock:

            entry = self._entries.get(key)

            if entry is None:

                self.misses += 1
                return None

            if self.clock() >= entry.expires_at:

                del self._entries[key]

                self.misses += 1
                self.expirations += 1

                return None

            self._entries.move_to_end(key)

            self.hits += 1

            return deepcopy(entry.routes)

    def set(
        self,
        key: tuple,
        routes: List[RouteCandidate],
    ) -> None:

        if not routes:
            return

        with self._lock:

            self._remove_expired()

            self._entries[key] = CacheEntry(
                routes=deepcopy(routes),
                expires_at=(
                    self.clock() + self.ttl_seconds
                ),
            )

            self._entries.move_to_end(key)

            while len(self._entries) > self.max_entries:

                self._entries.popitem(last=False)
                self.evictions += 1

    def _remove_expired(self):

        now = self.clock()

        expired = [
            key
            for key, entry in self._entries.items()
            if now >= entry.expires_at
        ]

        for key in expired:

            del self._entries[key]
            self.expirations += 1

    def clear(self):

        with self._lock:
            self._entries.clear()

    def stats(self) -> dict:

        with self._lock:

            self._remove_expired()

            total_requests = self.hits + self.misses

            hit_rate = (
                self.hits / total_requests * 100
                if total_requests
                else 0.0
            )

            return {
                "entries": len(self._entries),
                "hits": self.hits,
                "misses": self.misses,
                "evictions": self.evictions,
                "expirations": self.expirations,
                "hit_rate_percent": round(
                    hit_rate, 2
                ),
            }
            