import pytest

from app.schemas.route_request import (
    Coordinate,
    GeometryFormat
)

from app.schemas.route_response import (
    RouteGeometry
)

from app.utils.route_geometry import (
    encode_polyline,
    decode_polyline,
    to_geojson,
    from_geojson,
    convert_geometry,
    geometry_to_coordinates,
    calculate_bounding_box
)


@pytest.fixture
def coordinates():

    return [
        Coordinate(
            latitude=17.686812,
            longitude=83.218534
        ),
        Coordinate(
            latitude=17.700023,
            longitude=83.250045
        ),
        Coordinate(
            latitude=17.721567,
            longitude=83.312389
        )
    ]


def test_polyline_encoding(coordinates):

    encoded = encode_polyline(coordinates)

    assert isinstance(encoded, str)
    assert len(encoded) > 0


@pytest.mark.parametrize("precision", [5, 6])
def test_polyline_round_trip(
    coordinates,
    precision
):

    encoded = encode_polyline(
        coordinates,
        precision
    )

    decoded = decode_polyline(
        encoded,
        precision
    )

    tolerance = 0.5 / (10 ** precision) + 1e-10

    assert len(decoded) == len(coordinates)

    for original, restored in zip(
        coordinates,
        decoded
    ):

        assert restored.latitude == pytest.approx(
            original.latitude,
            abs=tolerance,
            rel=0
        )

        assert restored.longitude == pytest.approx(
            original.longitude,
            abs=tolerance,
            rel=0
        )


def test_standard_polyline_encoding():

    points = [
        Coordinate(
            latitude=38.5,
            longitude=-120.2
        ),
        Coordinate(
            latitude=40.7,
            longitude=-120.95
        ),
        Coordinate(
            latitude=43.252,
            longitude=-126.453
        )
    ]

    assert encode_polyline(points) == (
        "_p~iF~ps|U_ulLnnqC_mqNvxq`@"
    )


def test_standard_polyline_decoding():

    decoded = decode_polyline(
        "_p~iF~ps|U_ulLnnqC_mqNvxq`@"
    )

    assert len(decoded) == 3
    assert decoded[0].latitude == 38.5
    assert decoded[0].longitude == -120.2


@pytest.mark.parametrize("precision", [0, 4, 7])
def test_invalid_precision(
    coordinates,
    precision
):

    with pytest.raises(ValueError):
        encode_polyline(
            coordinates,
            precision
        )


def test_empty_polyline():

    with pytest.raises(ValueError):
        decode_polyline("")


def test_invalid_polyline_character():

    with pytest.raises(ValueError):
        decode_polyline("!")


def test_incomplete_polyline():

    with pytest.raises(ValueError):
        decode_polyline("_")


def test_insufficient_coordinates():

    with pytest.raises(ValueError):

        encode_polyline([
            Coordinate(
                latitude=17.6868,
                longitude=83.2185
            )
        ])


def test_geojson_coordinate_order(coordinates):

    geometry = to_geojson(coordinates)

    assert geometry.type == "LineString"

    assert geometry.coordinates[0] == (
        coordinates[0].longitude,
        coordinates[0].latitude
    )


def test_geojson_round_trip(coordinates):

    geometry = to_geojson(coordinates)

    restored = from_geojson(geometry)

    assert restored == coordinates


def test_polyline_to_geojson(coordinates):

    geometry = RouteGeometry(
        format=GeometryFormat.POLYLINE6,
        data=encode_polyline(
            coordinates,
            precision=6
        )
    )

    converted = convert_geometry(
        geometry,
        GeometryFormat.GEOJSON
    )

    assert converted.format == GeometryFormat.GEOJSON

    assert len(converted.data.coordinates) == 3


@pytest.mark.parametrize(
    "target_format",
    [
        GeometryFormat.POLYLINE,
        GeometryFormat.POLYLINE6
    ]
)
def test_geojson_to_polyline(
    coordinates,
    target_format
):

    geometry = RouteGeometry(
        format=GeometryFormat.GEOJSON,
        data=to_geojson(coordinates)
    )

    converted = convert_geometry(
        geometry,
        target_format
    )

    assert converted.format == target_format
    assert isinstance(converted.data, str)


def test_geometry_to_coordinates(coordinates):

    geometry = RouteGeometry(
        format=GeometryFormat.GEOJSON,
        data=to_geojson(coordinates)
    )

    restored = geometry_to_coordinates(
        geometry
    )

    assert restored == coordinates


def test_bounding_box(coordinates):

    bounding_box = calculate_bounding_box(
        coordinates
    )

    assert bounding_box["min_latitude"] == 17.686812
    assert bounding_box["max_latitude"] == 17.721567

    assert bounding_box["min_longitude"] == 83.218534
    assert bounding_box["max_longitude"] == 83.312389


def test_negative_coordinates():

    points = [
        Coordinate(
            latitude=-33.8688,
            longitude=151.2093
        ),
        Coordinate(
            latitude=-33.8500,
            longitude=151.2200
        )
    ]

    encoded = encode_polyline(points)

    decoded = decode_polyline(encoded)

    assert decoded == points


def test_same_format_conversion(coordinates):

    geometry = RouteGeometry(
        format=GeometryFormat.GEOJSON,
        data=to_geojson(coordinates)
    )

    converted = convert_geometry(
        geometry,
        GeometryFormat.GEOJSON
    )

    assert converted == geometry


def test_invalid_encoded_coordinate():

    with pytest.raises(ValueError):
        decode_polyline("~~~~~~~?")


def test_oversized_encoded_geometry():

    with pytest.raises(ValueError):
        decode_polyline("?" * 2_000_001)


def test_empty_coordinate_list():

    with pytest.raises(ValueError):
        to_geojson([])


def test_oversized_coordinate_list(coordinates):

    with pytest.raises(ValueError):
        encode_polyline(
            [coordinates[0]] * 100_001
        )