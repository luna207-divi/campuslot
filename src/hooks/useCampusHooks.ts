import { useEffect, useState } from 'react';
import { getISTNow } from '@/utils/time';

/**
 * Live Indian Standard Time (Asia/Kolkata) hook that refreshes every 30 seconds.
 */
export function useISTClock() {
  const [ist, setIst] = useState(() => getISTNow());

  useEffect(() => {
    const timer = setInterval(() => {
      setIst(getISTNow());
    }, 30_000);
    return () => clearInterval(timer);
  }, []);

  return ist;
}

/**
 * Debounced value hook for smooth search & filtering.
 */
export function useDebouncedValue<T>(value: T, delayMs = 200): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
