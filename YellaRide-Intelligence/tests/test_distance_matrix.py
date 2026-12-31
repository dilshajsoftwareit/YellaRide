
import asyncio
import pytest

from datetime import datetime, timezone

from pydantic import ValidationError

from app.schemas.eta import (
    ETACoordinate,
    ETAProvider,
    TrafficLevel,
    VehicleType,
)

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
    RouteETAResult,
    ETAUnavailableError,
)

from app.services.distance_engine import (
    RoutingUnavailableError,
)

from app.services.distance_matrix import (
    DistanceMatrixEngine,
)


# ==========================================================
# Fixtures
# ==========================================================

@pytest.fixture
def origins():

    return [
        MatrixOrigin(
            origin_id="DRV001",
            location=ETACoordinate(
                latitude=17.6868,
                longitude=83.2185,
            ),
            vehicle_type=VehicleType.CAR,
        ),
        MatrixOrigin(
            origin_id="DRV002",
            location=ETACoordinate(
                latitude=17.7000,
                longitude=83.2400,
            ),
            vehicle_type=VehicleType.BIKE,
        ),
    ]


@pytest.fixture
def destinations():

    return [
        MatrixDestination(
            destination_id="PICKUP001",
            location=ETACoordinate(
                latitude=17.7200,
                longitude=83.3100,
            ),
        ),
        MatrixDestination(
            destination_id="PICKUP002",
            location=ETACoordinate(
                latitude=17.7500,
                longitude=83.3500,
            ),
        ),
    ]


@pytest.fixture
def matrix_request(origins, destinations):

    return DistanceMatrixRequest(
        origins=origins,
        destinations=destinations,
        departure_time=datetime(
            2026, 12, 16, 10, 0,
            tzinfo=timezone.utc,
        ),
    )


# ==========================================================
# Schema Validation Tests
# ==========================================================

def test_valid_matrix_request(matrix_request):

    assert matrix_request.total_pairs == 4


def test_empty_origins(destinations):

    with pytest.raises(ValidationError):

        DistanceMatrixRequest(
            origins=[],
            destinations=destinations,
        )


def test_empty_destinations(origins):

    with pytest.raises(ValidationError):

        DistanceMatrixRequest(
            origins=origins,
            destinations=[],
        )


def test_duplicate_origin_ids(
    origins,
    destinations,
):

    with pytest.raises(ValidationError):

        DistanceMatrixRequest(
            origins=[origins[0], origins[0]],
            destinations=destinations,
        )


def test_duplicate_destination_ids(
    origins,
    destinations,
):

    with pytest.raises(ValidationError):

        DistanceMatrixRequest(
            origins=origins,
            destinations=[
                destinations[0],
                destinations[0],
            ],
        )


def test_matrix_pair_limit(
    origins,
    destinations,
):

    large_origins = [
        origins[0].model_copy(
            update={"origin_id": f"O{i}"}
        )
        for i in range(21)
    ]

    large_destinations = [
        destinations[0].model_copy(
            update={"destination_id": f"D{i}"}
        )
        for i in range(20)
    ]

    with pytest.raises(ValidationError):

        DistanceMatrixRequest(
            origins=large_origins,
            destinations=large_destinations,
        )


def test_naive_departure_time(
    origins,
    destinations,
):

    with pytest.raises(ValidationError):

        DistanceMatrixRequest(
            origins=origins,
            destinations=destinations,
            departure_time=datetime(
                2026, 12, 16, 10, 0
            ),
        )


def test_success_cell_requires_eta():

    with pytest.raises(ValidationError):

        MatrixCell(
            origin_id="O1",
            destination_id="D1",
            status=MatrixCellStatus.SUCCESS,
        )


def test_failed_cell_requires_error():

    with pytest.raises(ValidationError):

        MatrixCell(
            origin_id="O1",
            destination_id="D1",
            status=MatrixCellStatus.FAILED,
        )


# ==========================================================
# Engine Configuration Tests
# ==========================================================

@pytest.mark.parametrize(
    "concurrency",
    [0, -1, 51, 1.5, True],
)
def test_invalid_concurrency(concurrency):

    with pytest.raises(ValueError):

        DistanceMatrixEngine(
            max_concurrency=concurrency
        )


@pytest.mark.parametrize(
    "timeout",
    [0, -1, float("inf"), float("nan")],
)
def test_invalid_timeout(timeout):

    with pytest.raises(ValueError):

        DistanceMatrixEngine(
            pair_timeout_seconds=timeout
        )


# ==========================================================
# Matrix Calculation Tests
# ==========================================================

@pytest.mark.asyncio
@pytest.mark.parametrize(
    "origin_count, destination_count",
    [(1, 1), (1, 2), (2, 1), (2, 2)],
)
async def test_matrix_dimensions(
    origins,
    destinations,
    origin_count,
    destination_count,
):

    request = DistanceMatrixRequest(
        origins=origins[:origin_count],
        destinations=destinations[
            :destination_count
        ],
    )

    result = await DistanceMatrixEngine().calculate(
        request
    )

    assert isinstance(
        result,
        DistanceMatrixResponse,
    )

    assert len(result.matrix) == origin_count

    assert all(
        len(row) == destination_count
        for row in result.matrix
    )

    assert result.total_pairs == (
        origin_count * destination_count
    )

    assert result.failed_pairs == 0


@pytest.mark.asyncio
async def test_matrix_ordering(matrix_request):

    result = await DistanceMatrixEngine().calculate(
        matrix_request
    )

    for i, origin in enumerate(
        matrix_request.origins
    ):

        for j, destination in enumerate(
            matrix_request.destinations
        ):

            cell = result.matrix[i][j]

            assert cell.origin_id == origin.origin_id

            assert (
                cell.destination_id
                == destination.destination_id
            )


@pytest.mark.asyncio
async def test_distance_matrix_values(
    matrix_request,
):

    result = await DistanceMatrixEngine().calculate(
        matrix_request
    )

    values = result.distance_matrix_meters

    assert len(values) == 2

    assert all(
        value is not None and value > 0
        for row in values
        for value in row
    )


@pytest.mark.asyncio
async def test_duration_matrix_values(
    matrix_request,
):

    result = await DistanceMatrixEngine().calculate(
        matrix_request
    )

    values = result.duration_matrix_seconds

    assert all(
        value is not None and value > 0
        for row in values
        for value in row
    )


@pytest.mark.asyncio
async def test_matrix_statistics(matrix_request):

    result = await DistanceMatrixEngine().calculate(
        matrix_request
    )

    assert result.total_pairs == 4
    assert result.successful_pairs == 4
    assert result.failed_pairs == 0
    assert result.estimated_pairs == 4
    assert result.cached_pairs == 0
    assert result.success_rate == 100
    assert result.processing_time_ms >= 0


# ==========================================================
# Vehicle and Traffic Integration Tests
# ==========================================================

@pytest.mark.asyncio
async def test_vehicle_configuration(
    matrix_request,
):

    result = await DistanceMatrixEngine().calculate(
        matrix_request
    )

    assert (
        result.matrix[0][0].eta.vehicle_type
        == VehicleType.CAR
    )

    assert (
        result.matrix[1][0].eta.vehicle_type
        == VehicleType.BIKE
    )


@pytest.mark.asyncio
async def test_traffic_configuration(
    origins,
    destinations,
):

    origin = origins[0].model_copy(
        update={
            "traffic_level": TrafficLevel.HEAVY
        }
    )

    request = DistanceMatrixRequest(
        origins=[origin],
        destinations=destinations,
    )

    result = await DistanceMatrixEngine().calculate(
        request
    )

    for cell in result.matrix[0]:

        assert (
            cell.eta.traffic_level
            == TrafficLevel.HEAVY
        )

        assert cell.eta.traffic_factor == 1.5


# ==========================================================
# Provider Integration Tests
# ==========================================================

@pytest.mark.asyncio
async def test_provider_metadata(matrix_request):

    async def mock_resolver(request):

        return RouteETAResult(
            distance_meters=5000,
            duration_seconds=600,
            provider=ETAProvider.OSRM,
            cached=True,
        )

    engine = DistanceMatrixEngine(
        eta_engine=ETAEngine(
            route_resolver=mock_resolver
        )
    )

    result = await engine.calculate(
        matrix_request
    )

    assert result.cached_pairs == 4

    for row in result.matrix:

        for cell in row:

            assert (
                cell.eta.provider
                == ETAProvider.OSRM
            )

            assert cell.eta.cached is True


@pytest.mark.asyncio
async def test_shared_departure_time(
    matrix_request,
):

    departure_times = []

    async def mock_resolver(request):

        departure_times.append(
            request.departure_time
        )

        return RouteETAResult(
            distance_meters=5000,
            duration_seconds=600,
            provider=ETAProvider.OSRM,
        )

    engine = DistanceMatrixEngine(
        eta_engine=ETAEngine(
            route_resolver=mock_resolver
        )
    )

    result = await engine.calculate(
        matrix_request
    )

    assert len(departure_times) == 4

    assert all(
        departure == result.departure_time
        for departure in departure_times
    )


# ==========================================================
# Concurrency Tests
# ==========================================================

@pytest.mark.asyncio
async def test_concurrency_limit(matrix_request):

    active = 0
    peak_active = 0

    async def mock_resolver(request):

        nonlocal active, peak_active

        active += 1

        peak_active = max(
            peak_active,
            active,
        )

        try:

            await asyncio.sleep(0.02)

            return RouteETAResult(
                distance_meters=5000,
                duration_seconds=600,
                provider=ETAProvider.OSRM,
            )

        finally:

            active -= 1

    engine = DistanceMatrixEngine(
        eta_engine=ETAEngine(
            route_resolver=mock_resolver
        ),
        max_concurrency=2,
    )

    result = await engine.calculate(
        matrix_request
    )

    assert peak_active == 2
    assert active == 0
    assert result.successful_pairs == 4


@pytest.mark.asyncio
async def test_shared_concurrency_limit(
    matrix_request,
):

    active = 0
    peak_active = 0

    async def mock_resolver(request):

        nonlocal active, peak_active

        active += 1
        peak_active = max(peak_active, active)

        try:

            await asyncio.sleep(0.02)

            return RouteETAResult(
                distance_meters=5000,
                duration_seconds=600,
                provider=ETAProvider.OSRM,
            )

        finally:

            active -= 1

    engine = DistanceMatrixEngine(
        eta_engine=ETAEngine(
            route_resolver=mock_resolver
        ),
        max_concurrency=2,
    )

    results = await asyncio.gather(
        engine.calculate(matrix_request),
        engine.calculate(matrix_request),
    )

    assert peak_active == 2

    assert all(
        result.successful_pairs == 4
        for result in results
    )


# ==========================================================
# Failure Handling Tests
# ==========================================================

@pytest.mark.asyncio
async def test_partial_failure(matrix_request):

    failed_origin = (
        matrix_request.origins[0].location
    )

    failed_destination = (
        matrix_request.destinations[0].location
    )

    async def mock_resolver(request):

        if (
            request.origin == failed_origin
            and request.destination
            == failed_destination
        ):

            raise RoutingUnavailableError(
                "Simulated unavailable route"
            )

        return RouteETAResult(
            distance_meters=5000,
            duration_seconds=600,
            provider=ETAProvider.OSRM,
        )

    engine = DistanceMatrixEngine(
        eta_engine=ETAEngine(
            route_resolver=mock_resolver,
            allow_fallback=False,
        )
    )

    result = await engine.calculate(
        matrix_request
    )

    assert result.successful_pairs == 3
    assert result.failed_pairs == 1
    assert result.success_rate == 75

    failed_cell = result.matrix[0][0]

    assert (
        failed_cell.status
        == MatrixCellStatus.FAILED
    )

    assert failed_cell.error_code == "ETA_UNAVAILABLE"

    assert result.distance_matrix_meters[0][0] is None


@pytest.mark.asyncio
async def test_complete_failure(matrix_request):

    async def mock_resolver(request):

        raise RoutingUnavailableError(
            "Provider unavailable"
        )

    engine = DistanceMatrixEngine(
        eta_engine=ETAEngine(
            route_resolver=mock_resolver,
            allow_fallback=False,
        )
    )

    result = await engine.calculate(
        matrix_request
    )

    assert result.successful_pairs == 0
    assert result.failed_pairs == 4
    assert result.success_rate == 0


@pytest.mark.asyncio
async def test_pair_timeout(matrix_request):

    class SlowETAEngine:

        async def calculate(self, request):

            await asyncio.sleep(1)

    engine = DistanceMatrixEngine(
        eta_engine=SlowETAEngine(),
        pair_timeout_seconds=0.01,
    )

    result = await engine.calculate(
        matrix_request
    )

    assert result.failed_pairs == 4

    assert all(
        cell.error_code == "ETA_TIMEOUT"
        for row in result.matrix
        for cell in row
    )


@pytest.mark.asyncio
async def test_unexpected_error_propagates(
    matrix_request,
):

    class BrokenETAEngine:

        async def calculate(self, request):

            raise RuntimeError(
                "Unexpected programming error"
            )

    engine = DistanceMatrixEngine(
        eta_engine=BrokenETAEngine()
    )

    with pytest.raises(RuntimeError):

        await engine.calculate(matrix_request)


# ==========================================================
# Edge Case Tests
# ==========================================================

@pytest.mark.asyncio
async def test_same_location(origins):

    request = DistanceMatrixRequest(
        origins=[origins[0]],
        destinations=[
            MatrixDestination(
                destination_id="D1",
                location=origins[0].location,
            )
        ],
    )

    result = await DistanceMatrixEngine().calculate(
        request
    )

    assert result.successful_pairs == 1

    assert result.distance_matrix_meters == [[0]]

    assert result.duration_matrix_seconds == [[0]]


@pytest.mark.asyncio
async def test_json_serialization(matrix_request):

    result = await DistanceMatrixEngine().calculate(
        matrix_request
    )

    data = result.model_dump(mode="json")

    assert data["total_pairs"] == 4

    assert data["matrix"][0][0]["status"] == "success"

    assert "eta" in data["matrix"][0][0]

    assert "processing_time_ms" in data
