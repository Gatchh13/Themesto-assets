import { isHubMode } from "../hub/hubSync";

// ============================================================
// 🔌 useApiConfig
// Where the app sends sensor/control requests.
//
// With the hub (Raspberry Pi): requests go to the hub at
//   /api/t/<terrariumId>/...
// and the hub relays them to that terrarium's ESP32 with its
// API key. Same address for every device, no mixed-content
// problems, and the key never sits in the browser.
//
// Without the hub (laptop dev, mock server): requests go straight
// to the IP saved in App Preferences, as before. Falls back to the
// mock server at localhost:3001.
//
// Settings are read on every call, so changes take effect at once.
// ============================================================

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch { return fallback; }
}

function activeTerrariumId() {
  return readJSON("themestosActiveT", "default") || "default";
}

/** Base URL for the ESP32 API. Pass a terrarium ID to target a specific one (the kiosk does). */
export function getApiBase(terrariumId) {
  const id = terrariumId || activeTerrariumId();
  if (isHubMode()) return `/api/t/${encodeURIComponent(id)}`;

  const prefs = readJSON("themestosPrefs", {});
  const active = readJSON("themestosTermariums", []).find(t => t.id === id);
  const ip = (active && active.ip) || prefs.espIp;
  if (ip) return `http://${ip.replace(/^https?:\/\//, "")}/api`;
  return "http://localhost:3001/api";
}

export function getApiHeaders(terrariumId) {
  if (isHubMode()) return { "Content-Type": "application/json" };

  const id = terrariumId || activeTerrariumId();
  const prefs = readJSON("themestosPrefs", {});
  const active = readJSON("themestosTermariums", []).find(t => t.id === id);
  return {
    "Content-Type": "application/json",
    "x-api-key": (active && active.apiKey) || prefs.espKey || "geckones-secret-key-change-me",
  };
}
