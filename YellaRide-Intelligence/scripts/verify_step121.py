"""Exercise the main ASGI app using live providers and isolated Redis keys."""
import asyncio
from uuid import uuid4

from httpx import AsyncClient, ASGITransport

from app.cache.redis_client import redis_client
from app.main import app
from app.route_optimization.live import LiveCache, create_live_service


async def main():
    class TestCache(LiveCache):
        NAMESPACE = "yellaride:optimization:test:" + uuid4().hex

        def build_key(self, request, provider):
            key = super().build_key(request, provider)
            keys.add(key)
            return key

    previous = app.state.route_optimization_service
    keys = set()
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://local") as client:
            for lat, lon, target in [(17.775, 83.35, 3), (17.689, 83.22, 3), (17.72, 83.31, 1)]:
                for traffic in ("normal", "heavy"):
                    cache = TestCache()
                    app.state.route_optimization_service = create_live_service(cache)
                    body = dict(origin=dict(latitude=17.6868, longitude=83.2185),
                                destination=dict(latitude=lat, longitude=lon),
                                alternatives=target, traffic_level=traffic)
                    response = await client.post("/api/v1/routes/geojson", json=body)
                    if response.status_code != 200:
                        print(lat, response.status_code)
                        break
                    data = response.json()
                    meta = data["metadata"]
                    features = data["features"]
                    print(lat, traffic, meta, [len(f["geometry"]["coordinates"]) for f in features])
                    assert 0 < len(features) == meta["total_routes"] <= target
                    assert meta["duration_source"] == "m04_eta"
                    scores = [f["properties"]["score"] for f in features]
                    assert sorted(scores) == scores
                    assert all(len(f["geometry"]["coordinates"]) > 1 for f in features)
                    if traffic == "normal":
                        original = {f["properties"]["route_id"]: f for f in features}
                    elif meta["cache_status"] == "hit":
                        for feature in features:
                            props = feature["properties"]
                            prior = original[props["route_id"]]
                            assert prior["geometry"] == feature["geometry"]
                            assert props["eta_seconds"] > prior["properties"]["eta_seconds"]
    finally:
        app.state.route_optimization_service = previous
        if keys:
            from redis.exceptions import RedisError
            try:
                await redis_client.delete(*keys)
            except RedisError:
                print("Redis unavailable, test entries expire automatically")
        await redis_client.aclose()


if __name__ == "__main__":
    asyncio.run(main())
