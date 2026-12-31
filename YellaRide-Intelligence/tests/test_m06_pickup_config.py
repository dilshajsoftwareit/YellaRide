import pytest

from app.pickup_optimization.config import (
    PickupOptimizationConfig,
    DEFAULT_PICKUP_CONFIG,
)


def test_default_configuration():

    config = DEFAULT_PICKUP_CONFIG

    assert config.max_candidates == 5
    assert config.search_radius_meters == 150
    assert config.cache_ttl_seconds == 120


def test_default_weights():

    config = DEFAULT_PICKUP_CONFIG

    total = (
        config.eta_weight
        + config.distance_weight
        + config.walking_weight
        + config.accessibility_weight
    )

    assert total == pytest.approx(1.0)


def test_invalid_weight_sum():

    with pytest.raises(ValueError):

        PickupOptimizationConfig(
            eta_weight=0.90
        )


def test_negative_weight():

    with pytest.raises(ValueError):

        PickupOptimizationConfig(
            eta_weight=-0.45
        )


@pytest.mark.parametrize("value", [0, -1, 11, 2.5])
def test_invalid_candidate_limit(value):

    with pytest.raises(ValueError):

        PickupOptimizationConfig(
            max_candidates=value
        )


def test_invalid_search_radius():

    with pytest.raises(ValueError):

        PickupOptimizationConfig(
            search_radius_meters=-100
        )


def test_invalid_walking_distance():

    with pytest.raises(ValueError):

        PickupOptimizationConfig(
            max_walking_distance_meters=-50
        )


def test_invalid_timeout():

    with pytest.raises(ValueError):

        PickupOptimizationConfig(
            request_timeout_seconds=0
        )


def test_invalid_cache_ttl():

    with pytest.raises(ValueError):

        PickupOptimizationConfig(
            cache_ttl_seconds=0
        )


def test_invalid_eta_savings():

    with pytest.raises(ValueError):

        PickupOptimizationConfig(
            min_eta_savings_seconds=-30
        )


def test_passenger_confirmation_default():

    assert (
        DEFAULT_PICKUP_CONFIG.require_passenger_confirmation
        is True
    )