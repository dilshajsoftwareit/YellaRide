def collect_infrastructure_metrics(service):

    provider = service.route_engine.provider

    cache = getattr(
        provider,
        "cache",
        None,
    )

    fallback_provider = getattr(
        provider,
        "provider",
        provider,
    )

    primary = getattr(
        fallback_provider,
        "primary",
        None,
    )

    secondary = getattr(
        fallback_provider,
        "secondary",
        None,
    )
    provider_metrics = getattr(
        fallback_provider,
        "provider_metrics",
        None,
    )

    return {
        "cache": {
            "enabled": cache is not None,

            "type": (
                type(cache).__name__
                if cache is not None
                else None
            ),

            "statistics": (
                cache.stats()
                if cache is not None
                else {}
            ),
        },

        "routing": {
            "configured_provider": provider.name,

            "primary_provider": (
                primary.name
                if primary is not None
                else None
            ),

            "secondary_provider": (
                secondary.name
                if secondary is not None
                else None
            ),

            "provider_attempts": (
                provider_metrics.snapshot()
                if provider_metrics is not None
                else {}
            ),

            "fallback_enabled": (
                service.config.enable_provider_fallback
                and secondary is not None
            ),

            "fallback_count": getattr(
                fallback_provider,
                "fallback_count",
                0,
            ),
        },

        "eta": {
            "enabled": (
                service.config.enable_eta_integration
            ),

            "provider_configured": (
                service.eta_engine.provider
                is not None
            ),
        },
    }