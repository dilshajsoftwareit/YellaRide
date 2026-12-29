class RouteOptimizationError(Exception):
    """Base route optimization exception."""

class RouteNotFoundError(RouteOptimizationError):
    """No valid routes were found."""

class RouteProviderError(RouteOptimizationError):
    """Routing provider request failed."""

class InvalidRouteError(RouteOptimizationError):
    """Route contains invalid information."""

class RouteScoringError(RouteOptimizationError):
    """Route scoring failed."""

class RouteTimeoutError(RouteProviderError):
    """Routing provider request timed out."""