class RoutingError(Exception):
    pass


class RouteNotFoundError(RoutingError):
    pass


class ProviderError(RoutingError):
    pass


class ProviderUnavailableError(ProviderError):
    pass


class ProviderConfigurationError(ProviderError):
    pass
