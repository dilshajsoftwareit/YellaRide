import pytest

from app.route_optimization.models import Coordinate

from app.pickup_optimization.models import (
    PickupOptimizationRequest,
)

from app.pickup_optimization.config import (
    PickupOptimizationConfig,
)

from app.pickup_optimization.exceptions import (
    InvalidPickupLocationError,
)

from app.pickup_optimization.validation import (
    GPSAccuracyLevel,
    PickupLocationValidator,
)


DRIVER = Coordinate(17.6868, 83.2185)
PASSENGER = Coordinate(17.7200, 83.3000)


@pytest.fixture
def validator():

    return PickupLocationValidator()


def create_request(**kwargs):

    data = {
        "driver_id": "driver-001",
        "driver_location": DRIVER,
        "passenger_location": PASSENGER,
        "gps_accuracy_meters": 15,
    }

    data.update(kwargs)

    return PickupOptimizationRequest(**data)


@pytest.mark.parametrize(
    "accuracy, expected",
    [
        (0, GPSAccuracyLevel.EXCELLENT),
        (10, GPSAccuracyLevel.EXCELLENT),
        (11, GPSAccuracyLevel.GOOD),
        (30, GPSAccuracyLevel.GOOD),
        (31, GPSAccuracyLevel.MODERATE),
        (50, GPSAccuracyLevel.MODERATE),
        (51, GPSAccuracyLevel.POOR),
        (100, GPSAccuracyLevel.POOR),
        (101, GPSAccuracyLevel.UNRELIABLE),
        (None, GPSAccuracyLevel.UNKNOWN),
    ],
)
def test_gps_accuracy_classification(
    validator,
    accuracy,
    expected,
):

    assert (
        validator.classify_gps_accuracy(accuracy)
        == expected
    )


@pytest.mark.parametrize(
    "accuracy",
    [
        -1,
        float("nan"),
        float("inf"),
        True,
        "invalid",
    ],
)
def test_invalid_gps_accuracy(
    validator,
    accuracy,
):

    with pytest.raises(InvalidPickupLocationError):

        validator.classify_gps_accuracy(
            accuracy
        )


def test_valid_coordinate(validator):

    validator.validate_coordinate(DRIVER)


def test_invalid_coordinate_object(validator):

    with pytest.raises(InvalidPickupLocationError):

        validator.validate_coordinate(
            {"latitude": 17.68, "longitude": 83.21}
        )


def test_zero_distance(validator):

    distance = validator.calculate_direct_distance(
        DRIVER,
        DRIVER,
    )

    assert distance == 0


def test_positive_distance(validator):

    distance = validator.calculate_direct_distance(
        DRIVER,
        PASSENGER,
    )

    assert distance > 0


def test_known_distance(validator):

    origin = Coordinate(0, 0)
    destination = Coordinate(0, 1)

    distance = validator.calculate_direct_distance(
        origin,
        destination,
    )

    assert distance == pytest.approx(
        111194.93,
        abs=1,
    )


def test_distance_symmetry(validator):

    forward = validator.calculate_direct_distance(
        DRIVER,
        PASSENGER,
    )

    backward = validator.calculate_direct_distance(
        PASSENGER,
        DRIVER,
    )

    assert forward == pytest.approx(backward)


def test_valid_pickup_request(validator):

    result = validator.validate(
        create_request()
    )

    assert result.is_valid
    assert result.optimization_allowed

    assert (
        result.gps_accuracy_level
        == GPSAccuracyLevel.GOOD
    )

    assert result.direct_distance_meters > 0
    assert result.warnings == ()


def test_moderate_gps_accuracy(validator):

    result = validator.validate(
        create_request(
            gps_accuracy_meters=40
        )
    )

    assert result.optimization_allowed
    assert len(result.warnings) == 1


@pytest.mark.parametrize(
    "accuracy",
    [60, 100, 150, None],
)
def test_restricted_gps_accuracy(
    validator,
    accuracy,
):

    result = validator.validate(
        create_request(
            gps_accuracy_meters=accuracy
        )
    )

    assert result.is_valid
    assert not result.optimization_allowed
    assert result.warnings


def test_passenger_disabled_alternatives(
    validator,
):

    result = validator.validate(
        create_request(
            allow_alternative_pickup=False
        )
    )

    assert not result.optimization_allowed


def test_zero_walking_limit(validator):

    result = validator.validate(
        create_request(
            max_walking_distance_meters=0
        )
    )

    assert not result.optimization_allowed


def test_passenger_walking_preference(
    validator,
):

    result = validator.validate(
        create_request(
            max_walking_distance_meters=75
        )
    )

    assert (
        result.effective_walking_limit_meters
        == 75
    )


def test_system_walking_limit(validator):

    result = validator.validate(
        create_request(
            max_walking_distance_meters=500
        )
    )

    assert (
        result.effective_walking_limit_meters
        == 200
    )

    assert result.warnings


def test_custom_configuration():

    config = PickupOptimizationConfig(
        max_walking_distance_meters=100,
        max_gps_accuracy_meters=30,
    )

    validator = PickupLocationValidator(config)

    result = validator.validate(
        create_request(
            gps_accuracy_meters=40,
            max_walking_distance_meters=150,
        )
    )

    assert not result.optimization_allowed

    assert (
        result.gps_accuracy_level
        == GPSAccuracyLevel.UNRELIABLE
    )

    assert (
        result.effective_walking_limit_meters
        == 100
    )


def test_invalid_request(validator):

    with pytest.raises(InvalidPickupLocationError):

        validator.validate(None)

        