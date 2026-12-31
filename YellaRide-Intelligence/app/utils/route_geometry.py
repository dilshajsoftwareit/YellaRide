from app.schemas.route_request import (
    Coordinate,
    GeometryFormat
)

from app.schemas.route_response import (
    GeoJSONLineString,
    RouteGeometry
)


MAX_GEOMETRY_POINTS = 100_000
MAX_ENCODED_LENGTH = 2_000_000


def validate_precision(precision: int) -> None:

    if precision not in (5, 6):
        raise ValueError(
            "Polyline precision must be 5 or 6"
        )


def validate_coordinates(
    coordinates: list[Coordinate]
) -> None:

    if len(coordinates) < 2:
        raise ValueError(
            "Route geometry requires at least two points"
        )

    if len(coordinates) > MAX_GEOMETRY_POINTS:
        raise ValueError(
            "Route geometry exceeds the point limit"
        )

    for point in coordinates:
        Coordinate(
            latitude=point.latitude,
            longitude=point.longitude
        )


def _encode_value(value: int) -> str:

    value = (
        ~(value << 1)
        if value < 0
        else value << 1
    )

    result = []

    while value >= 0x20:

        result.append(
            chr((0x20 | (value & 0x1F)) + 63)
        )

        value >>= 5

    result.append(chr(value + 63))

    return "".join(result)


def encode_polyline(
    coordinates: list[Coordinate],
    precision: int = 5
) -> str:

    validate_precision(precision)
    validate_coordinates(coordinates)

    factor = 10 ** precision

    previous_latitude = 0
    previous_longitude = 0

    encoded = []

    for point in coordinates:

        latitude = round(
            point.latitude * factor
        )

        longitude = round(
            point.longitude * factor
        )

        latitude_difference = (
            latitude - previous_latitude
        )

        longitude_difference = (
            longitude - previous_longitude
        )

        encoded.append(
            _encode_value(latitude_difference)
        )

        encoded.append(
            _encode_value(longitude_difference)
        )

        previous_latitude = latitude
        previous_longitude = longitude

    return "".join(encoded)


def _decode_value(
    encoded: str,
    index: int
) -> tuple[int, int]:

    result = 0
    shift = 0

    while True:

        if index >= len(encoded):
            raise ValueError(
                "Incomplete encoded polyline"
            )

        value = ord(encoded[index]) - 63
        index += 1

        if value < 0 or value > 63:
            raise ValueError(
                "Invalid polyline character"
            )

        result |= (value & 0x1F) << shift

        if value < 0x20:
            break

        shift += 5

        if shift > 30:
            raise ValueError(
                "Invalid polyline coordinate value"
            )

    decoded = (
        ~(result >> 1)
        if result & 1
        else result >> 1
    )

    return decoded, index


def decode_polyline(
    encoded: str,
    precision: int = 5
) -> list[Coordinate]:

    validate_precision(precision)

    if not encoded:
        raise ValueError(
            "Encoded polyline cannot be empty"
        )

    if len(encoded) > MAX_ENCODED_LENGTH:
        raise ValueError(
            "Encoded polyline exceeds the size limit"
        )

    factor = 10 ** precision

    coordinates = []

    latitude = 0
    longitude = 0
    index = 0

    while index < len(encoded):

        latitude_difference, index = _decode_value(
            encoded,
            index
        )

        longitude_difference, index = _decode_value(
            encoded,
            index
        )

        latitude += latitude_difference
        longitude += longitude_difference

        coordinates.append(
            Coordinate(
                latitude=latitude / factor,
                longitude=longitude / factor
            )
        )

        if len(coordinates) > MAX_GEOMETRY_POINTS:
            raise ValueError(
                "Route geometry exceeds the point limit"
            )

    validate_coordinates(coordinates)

    return coordinates


def to_geojson(
    coordinates: list[Coordinate]
) -> GeoJSONLineString:

    validate_coordinates(coordinates)

    return GeoJSONLineString(
        coordinates=[
            (
                point.longitude,
                point.latitude
            )
            for point in coordinates
        ]
    )


def from_geojson(
    geometry: GeoJSONLineString
) -> list[Coordinate]:

    coordinates = [
        Coordinate(
            latitude=latitude,
            longitude=longitude
        )
        for longitude, latitude
        in geometry.coordinates
    ]

    validate_coordinates(coordinates)

    return coordinates


def geometry_to_coordinates(
    geometry: RouteGeometry
) -> list[Coordinate]:

    if geometry.format == GeometryFormat.GEOJSON:

        if not isinstance(
            geometry.data,
            GeoJSONLineString
        ):
            raise ValueError(
                "Invalid GeoJSON geometry"
            )

        return from_geojson(geometry.data)

    if not isinstance(geometry.data, str):
        raise ValueError(
            "Invalid encoded geometry"
        )

    precision = (
        6
        if geometry.format == GeometryFormat.POLYLINE6
        else 5
    )

    return decode_polyline(
        geometry.data,
        precision
    )


def convert_geometry(
    geometry: RouteGeometry,
    target_format: GeometryFormat
) -> RouteGeometry:

    target_format = GeometryFormat(target_format)

    coordinates = geometry_to_coordinates(
        geometry
    )

    if target_format == GeometryFormat.GEOJSON:

        return RouteGeometry(
            format=target_format,
            data=to_geojson(coordinates)
        )

    precision = (
        6
        if target_format == GeometryFormat.POLYLINE6
        else 5
    )

    return RouteGeometry(
        format=target_format,
        data=encode_polyline(
            coordinates,
            precision
        )
    )


def calculate_bounding_box(
    coordinates: list[Coordinate]
) -> dict[str, float]:

    validate_coordinates(coordinates)

    latitudes = [
        point.latitude
        for point in coordinates
    ]

    longitudes = [
        point.longitude
        for point in coordinates
    ]

    return {
        "min_latitude": min(latitudes),
        "max_latitude": max(latitudes),
        "min_longitude": min(longitudes),
        "max_longitude": max(longitudes)
    }
