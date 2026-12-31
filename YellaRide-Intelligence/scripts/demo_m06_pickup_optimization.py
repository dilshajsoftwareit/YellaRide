"""Offline demonstration with fictional routes and access information."""
import asyncio
import json

from app.pickup_optimization.api_schemas import EXAMPLE, PickupInput
from app.pickup_optimization.config import PickupOptimizationConfig
from app.pickup_optimization.demo import create_demo


async def main():
    service = create_demo(PickupOptimizationConfig(demo_enabled=True))
    result = await service.optimize(PickupInput(**EXAMPLE).domain())
    print(json.dumps(dict(mode="synthetic", decision=result.status, reason=result.decision_reasons,
                          effective_savings_seconds=result.effective_savings_seconds,
                          confirmation=result.requires_passenger_confirmation,
                          warnings=result.warnings), indent=2))


if __name__ == "__main__":
    asyncio.run(main())
