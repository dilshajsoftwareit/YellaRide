// src/pages/admin/usePersistedStatus.js
import { useEffect, useRef, useState } from 'react';

// Keeps each item's status in the browser so it survives a refresh
export default function usePersistedStatus(items, setItems, storageKey) {
  const [ready, setReady] = useState(false);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (saved) {
        setItems((previous) =>
          previous.map((item) => (saved[item.id] ? { ...item, status: saved[item.id] } : item))
        );
      }
    } catch {
      // ignore unreadable saved data
    }
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      const map = Object.fromEntries(itemsRef.current.map((item) => [item.id, item.status]));
      localStorage.setItem(storageKey, JSON.stringify(map));
    } catch {
      // ignore
    }
  }, [items, ready, storageKey]);
}
