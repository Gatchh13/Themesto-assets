// ============================================================
// 🔗 Hub sync
//
// When the app is served by the Themesto hub (the Raspberry Pi),
// shared localStorage keys are mirrored to the hub, so the phone,
// the kiosk and any other device all see the same data.
//
// How it works:
//   - Before the app renders, initHubSync() asks the hub for its
//     data and copies it into localStorage (hub wins). Keys that
//     exist only on this device are uploaded, so data you already
//     had on your phone moves to the hub the first time.
//   - Every later localStorage write of a shared key is sent to
//     the hub. Hooks keep working with localStorage as before.
//   - Changes made on other devices arrive over Server-Sent Events
//     and fire a "themestos-storage" window event; the storage
//     hooks listen for it and re-read their key.
//
// Without a hub (npm start on the laptop, mock server, direct
// ESP32), nothing changes: initHubSync() returns false.
// ============================================================

// Per-device keys: who is logged in, which terrarium this screen
// is looking at, and the raw sensor history (the hub will own
// history later). Everything else starting with "themestos" syncs.
const LOCAL_ONLY_KEYS = new Set(["themestosAuth", "themestosActiveUser", "themestosActiveT"]);
const LOCAL_ONLY_PREFIXES = ["themestosHistory-"];

export function isSyncedKey(key) {
  return typeof key === "string"
    && key.startsWith("themestos")
    && !LOCAL_ONLY_KEYS.has(key)
    && !LOCAL_ONLY_PREFIXES.some(p => key.startsWith(p));
}

let hubMode = false;
export const isHubMode = () => hubMode;

const clientId = Math.random().toString(36).slice(2) + Date.now().toString(36);
const lastSynced = {};      // key -> raw string the hub is known to hold
const pending = {};         // key -> debounce timer

const origSet = Storage.prototype.setItem;
const origRemove = Storage.prototype.removeItem;

function notify(key) {
  window.dispatchEvent(new CustomEvent("themestos-storage", { detail: { key } }));
}

function pushToHub(key) {
  clearTimeout(pending[key]);
  pending[key] = setTimeout(() => {
    const raw = localStorage.getItem(key);
    const req = raw === null
      ? fetch(`/hub/kv/${encodeURIComponent(key)}`, { method: "DELETE", headers: { "x-client-id": clientId } })
      : fetch(`/hub/kv/${encodeURIComponent(key)}`, {
          method: "PUT",
          headers: { "Content-Type": "text/plain", "x-client-id": clientId },
          body: raw,
        });
    req.catch(() => { delete lastSynced[key]; }); // retry on the next write
  }, 250);
}

function patchStorage() {
  Storage.prototype.setItem = function (key, value) {
    origSet.call(this, key, value);
    if (this === window.localStorage && hubMode && isSyncedKey(key) && lastSynced[key] !== String(value)) {
      lastSynced[key] = String(value);
      pushToHub(key);
    }
  };
  Storage.prototype.removeItem = function (key) {
    origRemove.call(this, key);
    if (this === window.localStorage && hubMode && isSyncedKey(key) && key in lastSynced) {
      delete lastSynced[key];
      pushToHub(key);
    }
  };
}

function listen() {
  const es = new EventSource("/hub/events");
  es.onmessage = e => {
    let msg;
    try { msg = JSON.parse(e.data); } catch { return; }
    const { key, value, from } = msg;
    if (!isSyncedKey(key) || from === clientId) return;
    if (value === null) {
      delete lastSynced[key];
      origRemove.call(localStorage, key);
    } else {
      if (lastSynced[key] === value) return;
      lastSynced[key] = value;
      origSet.call(localStorage, key, value);
    }
    notify(key);
  };
  // EventSource reconnects by itself if the hub restarts
}

export async function initHubSync() {
  let data;
  try {
    const res = await fetch("/hub/kv", { cache: "no-store", signal: AbortSignal.timeout(1500) });
    const type = res.headers.get("content-type") || "";
    if (!res.ok || !type.includes("application/json")) return false; // dev server returns index.html here
    data = await res.json();
  } catch {
    return false;
  }

  hubMode = true;

  // Hub data wins for every key it has
  for (const [key, value] of Object.entries(data)) {
    if (!isSyncedKey(key) || typeof value !== "string") continue;
    lastSynced[key] = value;
    origSet.call(localStorage, key, value);
  }

  patchStorage();

  // Upload shared keys that so far exist only on this device
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (isSyncedKey(key) && !(key in data)) {
      lastSynced[key] = localStorage.getItem(key);
      pushToHub(key);
    }
  }

  listen();
  return true;
}
