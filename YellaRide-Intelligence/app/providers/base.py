from abc import ABC, abstractmethod

from app.schemas.route import (
    RouteRequest,
    RouteResponse
)


class MapProvider(ABC):

    name: str

    @abstractmethod
    async def calculate_route(
        self,
        request: RouteRequest
    ) -> RouteResponse:

        pass
