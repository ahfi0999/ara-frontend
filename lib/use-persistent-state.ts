import { useEffect, useState } from 'react';

/**
 * useState that survives leaving and returning to a page in the same tab.
 * Use it for list filters, tabs, search text and page numbers so "Back"
 * lands where the user left off.
 */
export default function usePersistentState<T>(key: string, initial: T) {
  const storageKey = `view:${key}`;
  const [value, setValue] = useState<T>(initial);
  const [ready, setReady] = useState(false);

  // Read after mount so server and first client render match.
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(storageKey);
      if (saved !== null) setValue(JSON.parse(saved));
    } catch {
      // Ignore unreadable saved values and keep the default.
    }
    setReady(true);
  }, [storageKey]);

  useEffect(() => {
    if (ready) sessionStorage.setItem(storageKey, JSON.stringify(value));
  }, [ready, storageKey, value]);

  return [value, setValue] as const;
}
