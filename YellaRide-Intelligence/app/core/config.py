
from pathlib import Path
from app.core.matching_config import MatchingSettings

from pydantic_settings import (
    BaseSettings,
    SettingsConfigDict,
)


PROJECT_ROOT = Path(__file__).resolve().parents[2]




class Settings(MatchingSettings, BaseSettings):

    # Application Configuration

    APP_NAME: str = "YellaRide Intelligence"
    APP_VERSION: str = "0.5.0"

    # Routing Provider Configuration

    PRIMARY_PROVIDER: str = "osrm"
    FALLBACK_PROVIDER: str = "ors"

    OSRM_BASE_URL: str

    ORS_BASE_URL: str = (
        "https://api.heigit.org/openrouteservice"
    )

    ORS_API_KEY: str = ""

    # Request Configuration

    REQUEST_TIMEOUT: float = 10.0
    MAX_RETRIES: int = 1

    # Provider Cost Configuration

    OSRM_COST_PER_REQUEST: float = 0.0
    ORS_COST_PER_REQUEST: float = 0.0

    # Nominatim Geocoding Configuration

    NOMINATIM_BASE_URL: str = (
        "https://nominatim.openstreetmap.org"
    )

    NOMINATIM_USER_AGENT: str = (
        "YellaRide-Development/0.3"
    )

    # Database Configuration

    DB_HOST: str = "localhost"
    DB_PORT: int = 5432
    DB_NAME: str = "yellaride_intelligence"
    DB_USER: str = "postgres"
    DB_PASSWORD: str

    # Redis Configuration

    REDIS_HOST: str = "127.0.0.1"
    REDIS_PORT: int = 6379
    REDIS_DB: int = 0

    # Geocoding Cache Configuration

    GEOCODING_CACHE_TTL: int = 86400

    # Location History Configuration

    LOCATION_HISTORY_INTERVAL: int = 30
    LOCATION_HISTORY_RETENTION_DAYS: int = 30

    # Environment Configuration

    model_config = SettingsConfigDict(
        env_file=PROJECT_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="forbid",
    )


settings = Settings()
