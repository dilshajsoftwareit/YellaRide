class PickupOptimizationError(Exception):
    """Base exception for pickup optimization."""


class InvalidPickupLocationError(PickupOptimizationError):
    """The supplied pickup location is invalid."""


class PickupCandidateNotFoundError(PickupOptimizationError):
    """No suitable pickup candidates were found."""


class PickupAccessibilityError(PickupOptimizationError):
    """Pickup accessibility could not be established."""


class PickupRoutingError(PickupOptimizationError):
    """Driver-to-pickup routing failed."""


class PickupScoringError(PickupOptimizationError):
    """Pickup candidate scoring failed."""


class PickupProviderError(PickupOptimizationError):
    """An external map or routing provider failed."""


class PickupTimeoutError(PickupProviderError):
    """A pickup provider request timed out."""