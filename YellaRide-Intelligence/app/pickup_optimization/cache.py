"""Cache only reusable pickup provider data. Redis uses the project's shared pool."""
import asyncio
from collections import OrderedDict
from contextvars import ContextVar
from hashlib import sha256
import json
from time import monotonic

from pydantic import TypeAdapter
from redis.exceptions import RedisError

from app.cache.redis_client import redis_client
from .accessibility import RoadAccessInformation
from .exceptions import PickupOptimizationError, PickupProviderError, PickupTimeoutError
from .road_snapping import SnappedRoadPoint
from .walking import WalkingRoute, validate_path

trace = ContextVar("pickup_cache_trace", default=None)
CACHE_ERRORS = (RedisError, OSError, asyncio.TimeoutError, RuntimeError, UnicodeError)
TYPES = {
    "roads": TypeAdapter(list[SnappedRoadPoint]),
    "access": TypeAdapter(RoadAccessInformation),
    "walk": TypeAdapter(WalkingRoute),
}


class PickupCache:
    def __init__(self, config, metrics, redis=redis_client, clock=monotonic):
        self.config = config
        self.metrics = metrics
        self.redis = redis
        self.clock = clock
        self.local = OrderedDict()

    def key(self, operation, identity):
        digest = sha256(repr(identity).encode()).hexdigest()
        return f"yellaride:m06:pickup:{self.config.cache_version}:{operation}:{digest}"

    def event(self, operation, status):
        self.metrics.count(status)
        events = trace.get()
        if events is not None:
            events.setdefault(operation, []).append(status)

    async def invalidate(self, operation, identity):
        key = self.key(operation, identity)
        self.local.pop(key, None)
        if self.redis is not None and self.config.enable_caching:
            await asyncio.wait_for(self.redis.delete(key), .5)

    async def fetch(self, operation, identity, load, check):
        if not self.config.enable_caching:
            self.event(operation, "bypass")
            return check(await load())
        key = self.key(operation, identity)
        adapter = TYPES[operation]
        raw = None
        offline = self.redis is None
        if not offline:
            try:
                raw = await asyncio.wait_for(self.redis.get(key), .5)
                self.event(operation, "redis_hits" if raw is not None else "redis_misses")
            except CACHE_ERRORS:
                offline = True
                self.event(operation, "redis_failures")
        if offline and key in self.local:
            expiry, value = self.local[key]
            if expiry > self.clock():
                raw = value
                self.local.move_to_end(key)
            else:
                self.local.pop(key)
                self.event(operation, "expirations")
        if raw is not None:
            try:
                payload = json.loads(raw)
                if payload["key"] != key:
                    raise ValueError("Cache identity mismatch")
                value = check(adapter.validate_python(payload["data"]))
                self.event(operation, "local_hit" if offline else "hit")
                return value
            except (ValueError, TypeError, KeyError, AttributeError, PickupOptimizationError):
                self.event(operation, "corrupt")
                self.local.pop(key, None)
        self.event(operation, "miss")
        value = check(await load())
        if value is None or value == []:
            return value
        ttl = self.config.cache_ttl_seconds
        raw = json.dumps({"key": key, "data": adapter.dump_python(value, mode="json")},
                         allow_nan=False)
        self.local[key] = self.clock() + ttl, raw
        self.local.move_to_end(key)
        if len(self.local) > 512:
            self.local.popitem(last=False)
        if self.redis is not None and not offline:
            try:
                written = await asyncio.wait_for(self.redis.set(key, raw, ex=ttl), .5)
                if written is False:
                    self.event(operation, "redis_failures")
            except CACHE_ERRORS:
                self.event(operation, "redis_failures")
        return value


class CachedProviders:
    """Implement the existing three provider protocols with shared limits."""

    def __init__(self, config, cache, roads, access, walking, identity):
        self.config, self.cache = config, cache
        self.roads, self.access, self.walking = roads, access, walking
        self.identity = identity
        self.slots = asyncio.Semaphore(config.concurrency)

    async def call(self, name, method, *args):
        if method is None:
            raise PickupProviderError("Provider disabled")
        self.cache.metrics.count(name + "_calls")
        try:
            async with self.slots:
                return await asyncio.wait_for(method(*args), self.config.request_timeout_seconds)
        except (asyncio.TimeoutError, PickupTimeoutError):
            self.cache.metrics.count("provider_timeouts")
            raise PickupTimeoutError("Pickup provider timed out") from None
        except Exception:
            raise PickupProviderError("Pickup provider unavailable") from None

    async def find_nearest_roads(self, location, number, radius_meters):
        def validate(points):
            if not isinstance(points, list) or not all(isinstance(p, SnappedRoadPoint) for p in points):
                raise PickupProviderError("Malformed road candidates")
            if len(points) > number:
                raise PickupProviderError("Excess road candidates")
            return points

        return await self.cache.fetch(
            "roads", (self.identity, "nearest/driving", location, number, radius_meters),
            lambda: self.call("roads", getattr(self.roads, "find_nearest_roads", None),
                              location, number, radius_meters), validate,
        )

    async def get_road_information(self, location):
        def validate(info):
            if info is not None and not isinstance(info, RoadAccessInformation):
                raise PickupProviderError("Malformed access data")
            return info

        # Only a versioned, operator-controlled registry may supply cached permission.
        if not hasattr(self.access, "revision"):
            return validate(await self.call("access", self.access.get_road_information, location))
        if not self.access.error and self.access.current(location) is None:
            return None
        info = await self.cache.fetch(
            "access", (self.identity, self.access.revision, location),
            lambda: self.call("access", self.access.get_road_information, location), validate,
        )
        return info if self.access.current(location) == info else None

    async def get_walking_route(self, origin, destination):
        tolerance = self.config.endpoint_tolerance_meters
        return await self.cache.fetch(
            "walk", (self.identity, "foot-walking", origin, destination, tolerance),
            lambda: self.call("walk", getattr(self.walking, "get_walking_route", None),
                              origin, destination),
            lambda route: validate_path(route, origin, destination, tolerance),
        )
