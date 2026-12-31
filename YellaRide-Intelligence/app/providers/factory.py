from app.providers.osrm import OSRMProvider
from app.providers.ors import ORSProvider

from app.core.exceptions import (
    ProviderConfigurationError
)


class ProviderFactory:

    @staticmethod
    def get_provider(name: str):

        providers = {
            "osrm": OSRMProvider,
            "ors": ORSProvider
        }

        name = name.lower()

        if name not in providers:

            raise ProviderConfigurationError(
                f"Unsupported provider: {name}"
            )

        return providers[name]()
