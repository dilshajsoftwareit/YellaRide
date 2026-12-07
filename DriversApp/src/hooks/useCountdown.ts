import { useCallback, useEffect, useRef, useState } from 'react';

export function useCountdown(initialSeconds: number, autoStart = false, onExpire?: () => void) {
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);
  const [running, setRunning] = useState(autoStart);
  const onExpireRef = useRef(onExpire);

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    if (!running || secondsLeft <= 0) return;
    const timer = setTimeout(() => {
      const next = Math.max(0, secondsLeft - 1);
      setSecondsLeft(next);
      if (next === 0) {
        setRunning(false);
        onExpireRef.current?.();
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [running, secondsLeft]);

  const restart = useCallback(
    (nextSeconds = initialSeconds) => {
      setSecondsLeft(nextSeconds);
      setRunning(nextSeconds > 0);
    },
    [initialSeconds],
  );

  const stop = useCallback(() => {
    setRunning(false);
  }, []);

  return { secondsLeft, running, restart, stop };
}
