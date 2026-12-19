/*
 * ============================================================
 *  Themesto Hub — runs on the Raspberry Pi
 *
 *  1. Serves the built Themesto app on your home network
 *     (phone: http://<pi-address>:8080, kiosk: .../kiosk)
 *  2. Shared data store: every phone and kiosk reads and writes
 *     the same profiles, animal data, logs and settings.
 *     Saved to data/store.json on the Pi's SD card.
 *  3. Relays app requests to each terrarium's ESP32, adding the
 *     API key, so browsers never talk to the ESP32 directly.
 *  4. Runs the sensor-trigger rules from the Automations tab,
 *     so they work even when no phone is open.
 *
 *  Run:   npm install && npm start
 *  Env:   PORT (default 8080)
 *         THEMESTO_APP_DIR  folder with the built app (default ../build)
 *         THEMESTO_DATA     path of the data file (default ./data/store.json)
 *
 *  Security: no login on the hub itself. Keep it on your home
 *  network; never port-forward it to the internet.
 * ============================================================
 */

const express = require("express");
const fs = require("fs");
const path = require("path");

const PORT      = Number(process.env.PORT) || 8080;
const APP_DIR   = path.resolve(process.env.THEMESTO_APP_DIR || path.join(__dirname, "..", "build"));
const DATA_FILE = path.resolve(process.env.THEMESTO_DATA    || path.join(__dirname, "data", "store.json"));
const DEFAULT_ESP_KEY = "geckones-secret-key-change-me";
const ESP_TIMEOUT_MS  = 4000;
const RULE_INTERVAL_MS = 5000;
const RULE_COOLDOWN_MS = 60000;

// ── Shared key-value store ──────────────────────────────────
// Values are stored exactly as the browser keeps them in
// localStorage (JSON strings), so syncing is a straight copy.

function loadStore() {
  try { return JSON.parse(fs.readFileSync(DATA_FILE, "utf8")); }
  catch { return {}; }
}

let store = loadStore();

// Keep one backup of the previous run's data, in case of corruption
try {
  if (fs.existsSync(DATA_FILE)) fs.copyFileSync(DATA_FILE, DATA_FILE.replace(/\.json$/, ".backup.json"));
} catch (e) { console.warn("[hub] Could not write backup:", e.message); }

let saveTimer = null;
function saveStore() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
      const tmp = DATA_FILE + ".tmp";
      fs.writeFileSync(tmp, JSON.stringify(store));
      fs.renameSync(tmp, DATA_FILE);   // atomic replace: no half-written file on power loss
    } catch (e) { console.error("[hub] Save failed:", e.message); }
  }, 300);
}

function readJSON(key, fallback) {
  try { return store[key] == null ? fallback : JSON.parse(store[key]); }
  catch { return fallback; }
}

const isValidKey = k => typeof k === "string" && k.startsWith("themestos") && k.length < 200;

// ── Live updates (Server-Sent Events) ───────────────────────
const clients = new Set();

function broadcast(msg) {
  const line = `data: ${JSON.stringify(msg)}\n\n`;
  for (const res of clients) res.write(line);
}

// ── ESP32 lookup + requests ─────────────────────────────────
function terrariums() { return readJSON("themestosTermariums", []); }

function espFor(terrariumId) {
  const prefs = readJSON("themestosPrefs", {});
  const t = terrariums().find(x => x.id === terrariumId);
  const host = (t && t.ip) || prefs.espIp || "";
  const key  = (t && t.apiKey) || prefs.espKey || DEFAULT_ESP_KEY;
  return { host: host.trim().replace(/^https?:\/\//, "").replace(/\/+$/, ""), key };
}

async function espRequest(host, key, apiPath, method = "GET", body) {
  const res = await fetch(`http://${host}/api/${apiPath}`, {
    method,
    headers: { "Content-Type": "application/json", "x-api-key": key },
    body: method === "GET" || method === "HEAD" ? undefined : body,
    signal: AbortSignal.timeout(ESP_TIMEOUT_MS),
  });
  return res;
}

// ── App ─────────────────────────────────────────────────────
const app = express();

app.get("/hub/health", (req, res) => {
  res.json({ ok: true, keys: Object.keys(store).length, clients: clients.size, uptime: process.uptime() });
});

app.get("/hub/kv", (req, res) => res.json(store));

app.put("/hub/kv/:key", express.text({ type: "*/*", limit: "8mb" }), (req, res) => {
  const { key } = req.params;
  if (!isValidKey(key) || typeof req.body !== "string") return res.status(400).json({ error: "Bad key or body" });
  store[key] = req.body;
  saveStore();
  broadcast({ key, value: req.body, from: req.get("x-client-id") || null });
  res.json({ ok: true });
});

app.delete("/hub/kv/:key", (req, res) => {
  const { key } = req.params;
  if (!isValidKey(key)) return res.status(400).json({ error: "Bad key" });
  delete store[key];
  saveStore();
  broadcast({ key, value: null, from: req.get("x-client-id") || null });
  res.json({ ok: true });
});

app.get("/hub/events", (req, res) => {
  res.set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
  res.flushHeaders();
  res.write(": connected\n\n");
  clients.add(res);
  const ping = setInterval(() => res.write(": ping\n\n"), 25000);
  req.on("close", () => { clearInterval(ping); clients.delete(res); });
});

// Relay: /api/t/<terrariumId>/<path>  →  http://<that ESP32>/api/<path>
app.all(/^\/api\/t\/([^/]+)\/(.+)$/, express.text({ type: "*/*", limit: "1mb" }), async (req, res) => {
  const terrariumId = decodeURIComponent(req.params[0]);
  const apiPath = req.params[1];
  const { host, key } = espFor(terrariumId);
  if (!host) return res.status(503).json({ error: "No ESP32 address set for this terrarium" });
  try {
    const body = typeof req.body === "string" && req.body.length ? req.body : undefined;
    const r = await espRequest(host, key, apiPath, req.method, body);
    res.status(r.status).type(r.headers.get("content-type") || "application/json").send(await r.text());
  } catch (e) {
    res.status(502).json({ error: `ESP32 at ${host} unreachable`, detail: e.message });
  }
});

// The built app, with every other path (e.g. /kiosk) falling back to index.html
app.use(express.static(APP_DIR));
app.get("*", (req, res, next) => {
  if (req.path.startsWith("/api/") || req.path.startsWith("/hub/")) return next();
  res.sendFile(path.join(APP_DIR, "index.html"), err => err && res.status(404).send("App not built yet: run `npm run build` in the app folder"));
});

// ── Sensor-trigger rules (Automations tab) ───────────────────
// A rule fires once when its condition becomes true, then not
// again until the condition has cleared (plus a 60 s cooldown).
// Rules never fire on stale sensor data.
const lastCondition = {};
const lastFired = {};
let rulesRunning = false;

function ruleLog(terrariumId, msg) {
  const key = `themestosAutomationLog-${terrariumId}`;
  const log = readJSON(key, []);
  log.unshift({ ts: Date.now(), msg });
  store[key] = JSON.stringify(log.slice(0, 50));
  saveStore();
  broadcast({ key, value: store[key], from: "hub" });
  console.log(`[rules] ${terrariumId}: ${msg}`);
}

async function runRules() {
  if (rulesRunning) return;
  rulesRunning = true;
  try {
    for (const t of terrariums()) {
      const rules = readJSON(`themestosAutomations-${t.id}`, []).filter(r => r && r.enabled);
      if (!rules.length) continue;
      const { host, key } = espFor(t.id);
      if (!host) continue;

      let state;
      try {
        const r = await espRequest(host, key, "state");
        if (!r.ok) continue;
        state = await r.json();
      } catch { continue; }
      if (!state || !state.sensors || (state.sensorHealth && state.sensorHealth.isStale)) continue;

      const s = state.sensors;
      const values = { temp: s.temperature ?? s.tempWarm, hum: s.humidity, soil: s.soilMoisture };

      for (const rule of rules) {
        const v = values[rule.sensor];
        const threshold = Number(rule.value);
        if (v == null || Number.isNaN(threshold)) continue;
        const met = rule.operator === ">" ? v > threshold : v < threshold;
        const id = `${t.id}:${rule.id}`;
        const wasMet = lastCondition[id];
        lastCondition[id] = met;
        if (!met || wasMet === true) continue;
        if (Date.now() - (lastFired[id] || 0) < RULE_COOLDOWN_MS) continue;

        const turnOn = /On$/.test(rule.action);
        const device = turnOn ? rule.action : String(rule.action).replace(/Off$/, "On");
        try {
          const r = await espRequest(host, key, "control", "POST", JSON.stringify({ device, state: turnOn }));
          if (r.ok) {
            lastFired[id] = Date.now();
            ruleLog(t.id, `${rule.sensor} ${rule.operator} ${threshold} (now ${v}) → ${device} ${turnOn ? "on" : "off"}`);
          }
        } catch { /* ESP32 offline: try again next round */ }
      }
    }
  } finally {
    rulesRunning = false;
  }
}
setInterval(runRules, RULE_INTERVAL_MS);

app.listen(PORT, "0.0.0.0", () => {
  console.log(`[hub] Themesto hub on port ${PORT}`);
  console.log(`[hub] App folder: ${APP_DIR}`);
  console.log(`[hub] Data file:  ${DATA_FILE} (${Object.keys(store).length} keys)`);
});
