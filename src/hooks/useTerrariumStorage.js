import { useState, useEffect, useCallback } from "react";
import { readStored } from "./storageRead";

// ============================================================
// useTerrariumStorage
// Like useLocalStorage, but the key is suffixed with the active
// terrarium ID, so each terrarium has its own data set.
//
// The state remembers which key it belongs to. When the active
// terrarium changes, the new terrarium's data is loaded during
// that same render, and a value is only ever written back to the
// key it was read from. (The previous version briefly wrote the
// old terrarium's data into the new one when switching.)
// ============================================================
export function useTerrariumStorage(baseKey, defaultValue, activeTerrariumId) {
  const fullKey = `${baseKey}-${activeTerrariumId}`;

  const [state, setState] = useState(() => ({ key: fullKey, value: readStored(fullKey, defaultValue) }));

  // Terrarium switched: load its data now, before anything is written
  let current = state;
  if (state.key !== fullKey) {
    current = { key: fullKey, value: readStored(fullKey, defaultValue) };
    setState(current);
  }

  const setValue = useCallback(update => {
    setState(s => ({ key: s.key, value: typeof update === "function" ? update(s.value) : update }));
  }, []);

  // Persist, only to the key this value belongs to
  useEffect(() => {
    if (state.key !== fullKey) return;
    try {
      localStorage.setItem(state.key, JSON.stringify(state.value));
    } catch {}
  }, [state, fullKey]);

  // Another device changed this key through the hub
  useEffect(() => {
    const onRemote = e => {
      if (e.detail && e.detail.key === fullKey) {
        setState({ key: fullKey, value: readStored(fullKey, defaultValue) });
      }
    };
    window.addEventListener("themestos-storage", onRemote);
    return () => window.removeEventListener("themestos-storage", onRemote);
  }, [fullKey]); // defaultValue intentionally left out: callers pass new literals each render

  return [current.value, setValue];
}
