import json

from app.schemas.route_request import (
    Coordinate,
    GeometryFormat
)

from app.schemas.route_response import RouteGeometry

from app.utils.route_geometry import (
    encode_polyline,
    decode_polyline,
    to_geojson,
    convert_geometry,
    calculate_bounding_box
)


coordinates = [
    Coordinate(
        latitude=17.6868,
        longitude=83.2185
    ),
    Coordinate(
        latitude=17.7000,
        longitude=83.2500
    ),
    Coordinate(
        latitude=17.7215,
        longitude=83.3123
    )
]


print("=" * 60)
print("YellaRide Route Geometry Test")
print("=" * 60)


polyline5 = encode_polyline(
    coordinates,
    precision=5
)

polyline6 = encode_polyline(
    coordinates,
    precision=6
)

print("\nOriginal points:", len(coordinates))

print("\nPolyline5:", polyline5)
print("Polyline6:", polyline6)


decoded = decode_polyline(
    polyline5,
    precision=5
)

print("\nDecoded coordinates:")

for point in decoded:
    print(point.model_dump())


geojson = to_geojson(coordinates)

print("\nGeoJSON:")
print(geojson.model_dump_json(indent=4))


geometry = RouteGeometry(
    format=GeometryFormat.POLYLINE,
    data=polyline5
)

converted = convert_geometry(
    geometry,
    GeometryFormat.GEOJSON
)

print("\nConverted geometry:")
print(converted.model_dump_json(indent=4))


bounding_box = calculate_bounding_box(
    coordinates
)

print("\nBounding box:")
print(json.dumps(bounding_box, indent=4))


raw_json = json.dumps(
    [
        point.model_dump()
        for point in coordinates
    ],
    separators=(",", ":")
)

raw_size = len(raw_json.encode("utf-8"))
encoded_size = len(polyline5.encode("utf-8"))

reduction = (
    (raw_size - encoded_size)
    / raw_size
) * 100

print("\nPayload comparison")
print("Raw JSON:", raw_size, "bytes")
print("Polyline5:", encoded_size, "bytes")
print("Reduction:", round(reduction, 2), "%")

print("\nGeometry processing completed successfully")
print("=" * 60)