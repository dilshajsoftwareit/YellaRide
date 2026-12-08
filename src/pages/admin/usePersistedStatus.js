
import { useEffect } from 'react';

// Saves driver and passenger statuses after changes
export default function usePersistedStatus(items, setItems, storageKey) {
  useEffect(() => {
    try {
      const statuses = Object.fromEntries(
        items.map((item) => [item.id, item.status])
      );

      localStorage.setItem(storageKey, JSON.stringify(statuses));
    } catch {
      // Ignore storage errors
    }
  }, [items, storageKey]);

  // Kept for compatibility with existing App.jsx calls
  void setItems;
}
