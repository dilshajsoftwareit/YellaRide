import asyncio

from threading import Lock
from weakref import WeakKeyDictionary, ref


# ==========================================================
# Routing Concurrency Configuration
# ==========================================================

MAX_PROVIDER_CONCURRENCY = 8


# One shared semaphore per active event loop.
_semaphores = WeakKeyDictionary()

_lock = Lock()


# ==========================================================
# Shared Provider Semaphore
# ==========================================================

def get_provider_semaphore() -> asyncio.Semaphore:

    loop = asyncio.get_running_loop()

    with _lock:

        reference = _semaphores.get(loop)

        semaphore = (
            reference()
            if reference is not None
            else None
        )

        if semaphore is None:

            semaphore = asyncio.Semaphore(
                MAX_PROVIDER_CONCURRENCY
            )

            _semaphores[loop] = ref(semaphore)

        return semaphore
