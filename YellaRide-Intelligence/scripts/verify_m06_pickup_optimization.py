"""Local checks. The optional --redis switch requires a reachable Redis instance."""
import argparse
import asyncio
import os
from secrets import token_hex
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.cache.redis_client import redis_client
from app.main import app
from app.pickup_optimization.api_schemas import EXAMPLE
from app.pickup_optimization.config import PickupOptimizationConfig
from app.pickup_optimization.dependencies import install_pickup


async def probe():
    try:
        return await asyncio.wait_for(redis_client.ping(), 2)
    finally:
        await redis_client.aclose()


def verify():
    parser = argparse.ArgumentParser()
    parser.add_argument("--redis", action="store_true")
    args = parser.parse_args()
    root = "/api/v1/pickup/"
    config = PickupOptimizationConfig.from_environment()
    print("PASS imports and configuration")
    assert app.state.pickup_service.routing.route_service is app.state.route_optimization_service
    token = token_hex(32)
    with patch.dict(os.environ, {"ETA_METRICS_TOKEN": token}):
        install_pickup(app, PickupOptimizationConfig(demo_enabled=True))
        with TestClient(app) as client:
            paths = app.openapi()["paths"]
            assert len([p for p in paths if p.startswith(root)]) == 8
            print("PASS startup and OpenAPI registration")
            assert client.get(root + "health").json()["enabled"]
            assert "Pickup explorer" in client.get(root + "visualization").text
            print("PASS health and visualization")
            for op in ("validate", "candidates", "optimize", "compare", "geojson"):
                response = client.post(root + op, json=dict(EXAMPLE, mode="demo"))
                assert response.status_code == 200
                data = response.json()
                if op == "validate":
                    assert data["optimization_allowed"]
                elif op == "candidates":
                    assert len(data["alternative_candidates"]) == 4
                else:
                    if op == "geojson":
                        assert data["type"] == "FeatureCollection" and data["features"]
                        data = data["result"]
                    assert data["requires_passenger_confirmation"] and data["status"] == "optimized"
                    assert data["effective_savings_seconds"] == 170
                print("PASS", op)
            path = root + "monitoring/summary"
            assert client.get(path).status_code == 401
            summary = client.get(path, headers={"X-Metrics-Token": token})
            assert summary.json()["demo"]["counters"]["optimized"] == 3
            print("PASS protected monitoring")
    if args.redis or config.enable_caching:
        try:
            available = asyncio.run(probe())
        except Exception:
            available = False
        if not available and args.redis:
            raise RuntimeError("Redis unavailable")
        print("PASS Redis" if available else "SKIP Redis unavailable")
    else:
        print("SKIP Redis disabled")
    print("SKIP external providers here. Run scripts.verify_m06_providers separately.")


if __name__ == "__main__":
    try:
        verify()
    except Exception as exc:
        print("FAIL", type(exc).__name__)
        raise SystemExit(1) from None
