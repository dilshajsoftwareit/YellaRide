"""Exact-coordinate operator evidence. Never derive permission from a road name."""
from datetime import datetime, timezone
from hashlib import sha256
from pathlib import Path

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, StrictBool, TypeAdapter

from app.route_optimization.models import Coordinate
from .accessibility import RoadAccessInformation


class RegistryEntry(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    latitude: float = Field(strict=True, ge=-90, le=90)
    longitude: float = Field(strict=True, ge=-180, le=180)
    source: str = Field(min_length=1, max_length=100)
    verified_at: AwareDatetime
    expires_at: AwareDatetime
    road_type: str
    vehicle_access: StrictBool | None = None
    stopping_allowed: StrictBool | None = None
    is_private: StrictBool | None = None
    pedestrian_access: StrictBool | None = None
    is_designated_pickup: StrictBool = False


class PickupRegistry:
    def __init__(self, path=""):
        self.entries = {}
        self.error = False
        self.revision = "empty"
        if not path:
            return
        try:
            raw = Path(path).read_bytes()
            entries = TypeAdapter(list[RegistryEntry]).validate_json(raw)
            self.revision = sha256(raw).hexdigest()
            for entry in entries:
                location = Coordinate(entry.latitude, entry.longitude)
                if location in self.entries or entry.source.lower() in {"unknown", "synthetic", "demo"}:
                    raise ValueError("Ambiguous registry")
                self.entries[location] = entry
        except (ValueError, OSError):
            self.entries.clear()
            self.revision = "invalid"
            self.error = True

    def current(self, location):
        entry = self.entries.get(location)
        now = datetime.now(timezone.utc)
        if not entry or not entry.verified_at <= now < entry.expires_at:
            return None
        return RoadAccessInformation(**entry.model_dump(mode="json", exclude={"latitude", "longitude"}))

    async def get_road_information(self, location):
        if self.error:
            raise ValueError("Registry unavailable")
        return self.current(location)
