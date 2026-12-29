import asyncio

import httpx
from app.core.config import settings


async def main():

    url = (
        f"{settings.OSRM_BASE_URL.rstrip('/')}"
        "/route/v1/driving/"
        "83.2185,17.6868;83.3500,17.7750"
    )

    params = {
        "overview": "full",
        "geometries": "geojson",
        "alternatives": "true",
        "steps": "false",
    }

    try:

        async with httpx.AsyncClient(
            timeout=30.0
        ) as client:

            response = await client.get(
                url,
                params=params,
            )

            print("HTTP status:", response.status_code)

            response.raise_for_status()

            data = response.json()

            print("OSRM response:", data.get("code"))

            routes = data.get("routes", [])

            print("Available routes:", len(routes))

            for index, route in enumerate(routes, 1):

                coordinates = route["geometry"]["coordinates"]

                print(f"\nRoute {index}")
                print("-" * 40)

                print(
                    "Distance:",
                    round(route["distance"] / 1000, 2),
                    "km",
                )

                print(
                    "Duration:",
                    round(route["duration"] / 60, 2),
                    "minutes",
                )

                print(
                    "Geometry points:",
                    len(coordinates),
                )

                print("First 5 coordinates:")

                for point in coordinates[:5]:
                    print(point)

    except httpx.HTTPError as exc:

        print("Connection failed:", type(exc).__name__)
        print(str(exc))


if __name__ == "__main__":
    asyncio.run(main())
    