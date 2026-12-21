import { useCallback, useRef } from 'react';

export function useDebouncePress<T extends (...args: never[]) => void | Promise<void>>(
  callback: T,
  cooldownMs = 700,
) {
  const lockRef = useRef(0);
  const pendingRef = useRef(false);

  return useCallback(
    async (...args: Parameters<T>) => {
      const now = Date.now();
      if (pendingRef.current || now < lockRef.current) return;
      lockRef.current = now + cooldownMs;
      pendingRef.current = true;
      try {
        await callback(...args);
      } finally {
        pendingRef.current = false;
      }
    },
    [callback, cooldownMs],
  );
}
