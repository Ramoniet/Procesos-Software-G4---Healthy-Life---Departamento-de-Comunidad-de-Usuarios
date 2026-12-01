import { useEffect, useState } from 'react';

export function readStoredState<T>(key: string): T | undefined {
  try {
    const stored = window.localStorage.getItem(key);
    return stored ? JSON.parse(stored) as T : undefined;
  } catch {
    return undefined;
  }
}

/** Almacenamiento temporal para la demo sin backend (por navegador y dispositivo). */
export function usePersistentState<T>(key: string, initialValue: T | (() => T)) {
  const [value, setValue] = useState<T>(() => {
    const stored = readStoredState<T>(key);
    if (stored !== undefined) return stored;
    return typeof initialValue === 'function' ? (initialValue as () => T)() : initialValue;
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Si el almacenamiento está bloqueado o lleno, la demo sigue en memoria.
    }
  }, [key, value]);

  return [value, setValue] as const;
}
