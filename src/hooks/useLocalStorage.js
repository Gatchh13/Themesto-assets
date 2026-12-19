import { useState, useEffect } from "react";
import { readStored } from "./storageRead";

// ============================================================
// useLocalStorage
// State that lives in localStorage. Reads once on mount, writes
// on every change, and re-reads when another device changes the
// same key through the hub ("themestos-storage" event).
// ============================================================
export function useLocalStorage(key, defaultValue) {
  const [value, setValue] = useState(() => readStored(key, defaultValue));

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Quota exceeded or private mode: fail silently
    }
  }, [key, value]);

  useEffect(() => {
    const onRemote = e => {
      if (e.detail && e.detail.key === key) setValue(readStored(key, defaultValue));
    };
    window.addEventListener("themestos-storage", onRemote);
    return () => window.removeEventListener("themestos-storage", onRemote);
  }, [key]); // defaultValue intentionally left out: callers pass new literals each render

  return [value, setValue];
}
