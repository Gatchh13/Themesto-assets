// Shared read helper for the storage hooks.
// Returns the stored value, or defaultValue if missing, unreadable,
// or of a different type than the default (guards against stale
// values from older app versions). A null/undefined default
// accepts any stored value.
export function readStored(key, defaultValue) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return defaultValue;
    const parsed = JSON.parse(raw);
    if (defaultValue == null) return parsed;
    if (Array.isArray(defaultValue) !== Array.isArray(parsed)) return defaultValue;
    if (typeof parsed !== typeof defaultValue) return defaultValue;
    return parsed;
  } catch {
    return defaultValue;
  }
}
