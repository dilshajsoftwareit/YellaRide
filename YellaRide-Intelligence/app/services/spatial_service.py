import h3

class SpatialService:

    def get_cell(
        self,
        latitude: float,
        longitude: float,
        resolution: int = 9
    ):

        cell = h3.latlng_to_cell(
            latitude,
            longitude,
            resolution
        )

        center_lat, center_lon = (
            h3.cell_to_latlng(cell)
        )

        return {
            "h3_index": cell,
            "resolution": resolution,
            "center": {
                "latitude": center_lat,
                "longitude": center_lon
            },
            "area_km2": round(
                h3.cell_area(
                    cell,
                    unit="km^2"
                ),
                6
            )
        }

    def get_nearby_cells(
        self,
        latitude: float,
        longitude: float,
        resolution: int = 9,
        radius: int = 1
    ):

        cell = h3.latlng_to_cell(
            latitude,
            longitude,
            resolution
        )

        nearby = h3.grid_disk(
            cell,
            radius
        )

        return {
            "center_cell": cell,
            "grid_radius": radius,
            "total_cells": len(nearby),
            "nearby_cells": sorted(nearby)
        }

spatial_service = SpatialService()
