
import asyncio
import logging
import math
import time

from datetime import datetime, timezone
from typing import List, Optional

from app.schemas.eta import ETARequest

from app.schemas.distance_matrix import (
    MatrixOrigin,
    MatrixDestination,
    MatrixCell,
    MatrixCellStatus,
    DistanceMatrixRequest,
    DistanceMatrixResponse,
)

from app.services.eta_engine import (
    ETAEngine,
    ETAUnavailableError,
)

from app.services.distance_engine import (
    RoutingUnavailableError,
)


logger = logging.getLogger(__name__)


# ==========================================================
# Distance Matrix Engine
# ==========================================================

class DistanceMatrixEngine:

    def __init__(
        self,
        eta_engine: Optional[ETAEngine] = None,
        max_concurrency: int = 10,
        pair_timeout_seconds: float = 15.0,
    ):

        if (
            isinstance(max_concurrency, bool)
            or not isinstance(max_concurrency, int)
            or max_concurrency < 1
            or max_concurrency > 50
        ):

            raise ValueError(
                "Concurrency must be between 1 and 50"
            )

        if (
            not math.isfinite(pair_timeout_seconds)
            or pair_timeout_seconds <= 0
        ):

            raise ValueError(
                "Pair timeout must be positive and finite"
            )

        self.eta_engine = (
            eta_engine
            if eta_engine is not None
            else ETAEngine()
        )

        self.max_concurrency = max_concurrency

        self.pair_timeout_seconds = (
            pair_timeout_seconds
        )

        # Shared by calculations using this engine instance.
        self._semaphore = asyncio.Semaphore(
            max_concurrency
        )

    # ------------------------------------------------------
    # Calculate Individual Matrix Cell
    # ------------------------------------------------------

    async def _calculate_pair(
        self,
        origin: MatrixOrigin,
        destination: MatrixDestination,
        departure_time: datetime,
    ) -> MatrixCell:

        async with self._semaphore:

            try:

                eta_request = ETARequest(
                    origin=origin.location,
                    destination=destination.location,
                    vehicle_type=origin.vehicle_type,
                    traffic_level=origin.traffic_level,
                    departure_time=departure_time,
                )

                result = await asyncio.wait_for(
                    self.eta_engine.calculate(
                        eta_request
                    ),
                    timeout=self.pair_timeout_seconds,
                )

                return MatrixCell(
                    origin_id=origin.origin_id,
                    destination_id=(
                        destination.destination_id
                    ),
                    status=MatrixCellStatus.SUCCESS,
                    eta=result,
                )

            except asyncio.TimeoutError:

                error_code = "ETA_TIMEOUT"

            except (
                ETAUnavailableError,
                RoutingUnavailableError,
            ):

                error_code = "ETA_UNAVAILABLE"

            logger.warning(
                "Matrix pair failed: code=%s",
                error_code,
            )

            return MatrixCell(
                origin_id=origin.origin_id,
                destination_id=(
                    destination.destination_id
                ),
                status=MatrixCellStatus.FAILED,
                error_code=error_code,
            )

    # ------------------------------------------------------
    # Calculate Complete Distance Matrix
    # ------------------------------------------------------

    async def calculate(
        self,
        request: DistanceMatrixRequest,
    ) -> DistanceMatrixResponse:

        start_time = time.perf_counter()

        departure_time = (
            request.departure_time
            or datetime.now(timezone.utc)
        ).astimezone(timezone.utc)

        # Generate pairs in row-major order.
        tasks = [
            asyncio.create_task(
                self._calculate_pair(
                    origin=origin,
                    destination=destination,
                    departure_time=departure_time,
                )
            )

            for origin in request.origins
            for destination in request.destinations
        ]

        # gather preserves input ordering.
        try:

            results = await asyncio.gather(*tasks)

        except BaseException:

            # Cancel unfinished tasks on unexpected failure
            # or cancellation of the matrix request.
            for task in tasks:

                if not task.done():

                    task.cancel()

            await asyncio.gather(
                *tasks,
                return_exceptions=True,
            )

            raise

        destination_count = len(
            request.destinations
        )

        matrix: List[List[MatrixCell]] = []

        for index in range(
            0,
            len(results),
            destination_count,
        ):

            row = results[
                index:index + destination_count
            ]

            matrix.append(row)

        successful_pairs = sum(
            cell.status == MatrixCellStatus.SUCCESS
            for cell in results
        )

        failed_pairs = (
            len(results) - successful_pairs
        )

        estimated_pairs = sum(
            cell.eta is not None
            and cell.eta.is_estimated
            for cell in results
        )

        cached_pairs = sum(
            cell.eta is not None
            and cell.eta.cached
            for cell in results
        )

        processing_time_ms = (
            time.perf_counter() - start_time
        ) * 1000

        response = DistanceMatrixResponse(
            origin_ids=[
                origin.origin_id
                for origin in request.origins
            ],
            destination_ids=[
                destination.destination_id
                for destination in request.destinations
            ],
            matrix=matrix,
            total_pairs=len(results),
            successful_pairs=successful_pairs,
            failed_pairs=failed_pairs,
            estimated_pairs=estimated_pairs,
            cached_pairs=cached_pairs,
            processing_time_ms=processing_time_ms,
            departure_time=departure_time,
        )

        logger.info(
            "Distance matrix completed: "
            "origins=%d destinations=%d "
            "successful=%d failed=%d "
            "estimated=%d cached=%d "
            "processing_ms=%.2f",
            len(request.origins),
            len(request.destinations),
            successful_pairs,
            failed_pairs,
            estimated_pairs,
            cached_pairs,
            processing_time_ms,
        )

        return response
