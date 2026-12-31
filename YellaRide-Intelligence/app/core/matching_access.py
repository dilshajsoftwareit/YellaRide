from collections import deque
from secrets import compare_digest
from threading import Lock
from time import monotonic

from functools import lru_cache
from uuid import uuid4

from fastapi import HTTPException, Request
from redis import Redis
from redis.backoff import NoBackoff
from redis.retry import Retry
from redis.exceptions import RedisError

from app.core.config import settings

_calls = deque()
_location_calls = deque()
_lock = Lock()


def authorize(request: Request):
    _check(request, _calls, settings.MATCHING_RPM)


def authorize_location(request: Request):
    """GPS has its own budget so telemetry bursts cannot block matching."""
    _check(request, _location_calls, settings.LOCATION_RPM)


def _check(request, calls, limit):
    token = settings.MATCHING_TOKEN.get_secret_value()
    if not token or not compare_digest(
        request.headers.get("authorization", "").encode(), ("Bearer " + token).encode()
    ):
        raise HTTPException(401, "internal_service_required")
    if settings.MATCH_SHARED_LIMITS:
        return _shared_check('gps' if calls is _location_calls else 'matching', limit)
    with _lock:
        t = monotonic()
        while calls and calls[0] <= t - 60:
            calls.popleft()
        if len(calls) >= limit:
            raise HTTPException(429, "rate_limited")
        calls.append(t)

# Redis server time keeps a single rolling minute across worker clocks.
_WINDOW = """
local t = redis.call('TIME')
local ms = tonumber(t[1])*1000 + math.floor(tonumber(t[2])/1000)
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', ms-60000)
if redis.call('ZCARD', KEYS[1]) >= tonumber(ARGV[1]) then return 0 end
redis.call('ZADD', KEYS[1], ms, ARGV[2])
redis.call('PEXPIRE', KEYS[1], 60000)
return 1
"""


@lru_cache(maxsize=8)
def _shared_client(host, port, database):
    return Redis(host=host, port=port, db=database,
                 socket_connect_timeout=0.3, socket_timeout=0.3, retry=Retry(NoBackoff(), 0))


def _shared_check(bucket, limit):
    key = f"yr:limits:{settings.DB_NAME}:{bucket}"
    try:
        allowed = _shared_client(
            settings.REDIS_HOST, settings.REDIS_PORT, settings.REDIS_DB
        ).eval(_WINDOW, 1, key, limit, uuid4().hex)
    except RedisError as error:
        raise HTTPException(503, "rate_limiter_unavailable", headers={"Retry-After": "1"}) from error
    if not allowed:
        raise HTTPException(429, "rate_limited")


