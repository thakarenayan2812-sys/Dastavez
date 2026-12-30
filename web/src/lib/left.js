// Time left, by the server's clock. A phone with a wrong clock still shows the right minutes.
import { useEffect, useState } from 'react';
import { serverNow } from './api.js';

export function useLeft(until) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!until) return undefined;
    const i = setInterval(() => tick((x) => x + 1), 1000);
    return () => clearInterval(i);
  }, [until]);
  return until ? Math.max(0, Math.round((Date.parse(until) - serverNow()) / 1000)) : 0;
}
export const clock = (n) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
