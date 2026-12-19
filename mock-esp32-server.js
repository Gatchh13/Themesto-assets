/**
 * ============================================================
 *  Themesto — Mock ESP32 (matches firmware v2)
 *
 *  Pretends to be the ESP32 so you can test the app and the hub
 *  without hardware. Same endpoints, same JSON, same API key
 *  check and the same safety rules as the real firmware:
 *    - heat locked at 28 °C, unlocked at 26.5 °C
 *    - heat locked when the temperature sensor is "stale"
 *    - mister max 60 s per run, 5 min between runs
 *    - water level and pH reported as null (not fitted)
 *
 *  Usage:
 *    npm install express cors
 *    node mock-esp32-server.js
 *
 *  Address for the app or hub:  localhost:3001
 *  API key:                     geckones-secret-key-change-me
 *
 *  Debug routes (no key needed), for testing edge cases:
 *    POST /api/debug/set    {"tempWarm": 29}       force a reading
 *    POST /api/debug/stale  {"stale": true}        simulate a dead sensor
 *    POST /api/debug/reset-cooldown                skip the mister rest time
 * ============================================================
 */

const express = require("express");
const cors = require("cors");

const PORT = 3001;
const API_KEY = "geckones-secret-key-change-me";
const LIMITS = { heatCutoffC: 28, heatResumeC: 26.5, band: 0.5, misterMaxOnS: 60, misterCooldownS: 300 };

const app = express();
app.use(cors());
app.use(express.json());

// ── Debug routes (before the key check) ─────────────────────
let forcedStale = false;
app.post("/api/debug/set", (req, res) => { Object.assign(sensors, req.body); tick(); res.json({ ok: true, sensors }); });
app.post("/api/debug/stale", (req, res) => { forcedStale = !!req.body.stale; tick(); res.json({ ok: true, stale: forcedStale }); });
app.post("/api/debug/reset-cooldown", (req, res) => { lastMisterStart = 0; res.json({ ok: true }); });

app.use((req, res, next) => {
  if (req.headers["x-api-key"] !== API_KEY) return res.status(401).json({ error: "Unauthorized" });
  next();
});

// ── Simulated state ─────────────────────────────────────────
const sensors = { tempWarm: 24.5, tempCool: 21.0, humidity: 70, uvIndex: 0.4, soilMoisture: 62 };
const intent = { misterOn: false, heatOn: true, uvOn: true, ledOn: true, waterPumpOn: false, airPumpOn: false };
const relays = { ...intent };
let heatLock = "";            // "" = not locked
let lastMisterStart = 0;      // ms
let targetTempC = 24;
const schedule = { uv: { on: "07:00", off: "19:00" }, mister: { on: "08:00", off: "08:01" }, heat: { on: "06:30", off: "20:00" }, led: { on: "07:00", off: "20:00" } };

const now = () => Date.now();
const cooldownLeft = () => Math.max(0, Math.ceil((lastMisterStart + LIMITS.misterCooldownS * 1000 - now()) / 1000));

function tick() {
  // heat lock, same rules as themesto_logic.h
  if (forcedStale) heatLock = "temperature sensor not responding";
  else if (sensors.tempWarm >= LIMITS.heatCutoffC) heatLock = "over-temperature cut-off";
  else if (heatLock === "over-temperature cut-off") { if (sensors.tempWarm <= LIMITS.heatResumeC) heatLock = ""; }
  else heatLock = "";

  if (intent.misterOn && now() - lastMisterStart >= LIMITS.misterMaxOnS * 1000) intent.misterOn = false;

  if (!intent.heatOn || heatLock) relays.heatOn = false;
  else if (sensors.tempWarm < targetTempC - LIMITS.band) relays.heatOn = true;
  else if (sensors.tempWarm > targetTempC + LIMITS.band) relays.heatOn = false;
  for (const k of Object.keys(intent)) if (k !== "heatOn") relays[k] = intent[k];
}

// Readings drift a little every 5 s; the heat mat nudges the temperature up when on
setInterval(() => {
  const r = (a, b) => Math.random() * (b - a) + a;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  sensors.tempWarm     = Math.round(clamp(sensors.tempWarm + r(-0.25, 0.2) + (relays.heatOn ? 0.15 : -0.05), 18, 32) * 10) / 10;
  sensors.tempCool     = Math.round(clamp(sensors.tempCool + r(-0.2, 0.2), 17, 26) * 10) / 10;
  sensors.humidity     = Math.round(clamp(sensors.humidity + r(-2, 1.5) + (relays.misterOn ? 6 : 0), 40, 98));
  sensors.uvIndex      = Math.round(clamp(relays.uvOn ? sensors.uvIndex + r(-0.05, 0.05) : 0, 0, 3) * 100) / 100 || (relays.uvOn ? 0.3 : 0);
  sensors.soilMoisture = Math.round(clamp(sensors.soilMoisture + r(-1, 1) + (relays.misterOn ? 2 : 0), 20, 90));
  tick();
}, 5000);
setInterval(tick, 1000);

app.get("/api/state", (req, res) => {
  tick();
  res.json({
    sensors: {
      temperature: forcedStale ? null : sensors.tempWarm,
      tempCool: sensors.tempCool,
      humidity: forcedStale ? null : sensors.humidity,
      uvIndex: sensors.uvIndex,
      soilMoisture: sensors.soilMoisture,
      waterLevel: null,
      pH: null,
    },
    controls: intent,
    relays,
    sensorHealth: { isStale: forcedStale },
    safety: { heatLocked: !!heatLock, heatLockReason: heatLock, heatCutoffC: LIMITS.heatCutoffC, targetTempC, misterCooldownS: cooldownLeft(), clockSet: true },
    device: { firmware: "mock-2.0.0" },
  });
});

app.post("/api/control", (req, res) => {
  const { device, state } = req.body || {};
  if (!(device in intent)) return res.status(400).json({ error: "Unknown device" });
  tick();
  if (state && device === "heatOn" && heatLock) return res.status(409).json({ error: `Heat is locked: ${heatLock}` });
  if (state && device === "misterOn" && !intent.misterOn && cooldownLeft() > 0)
    return res.status(409).json({ error: `Mister is resting, try again in ${cooldownLeft()} s` });
  if (state && device === "misterOn" && !intent.misterOn) lastMisterStart = now();
  intent[device] = !!state;
  tick();
  console.log(`[Mock ESP32] ${device} → ${state}`);
  res.json({ ok: true, relay: relays[device] });
});

app.get("/api/schedule", (req, res) => res.json(schedule));
app.post("/api/schedule", (req, res) => {
  for (const [k, v] of Object.entries(req.body || {})) if (schedule[k] || ["uv", "mister", "heat", "led"].includes(k)) schedule[k] = { ...schedule[k], ...v };
  res.json({ ok: true });
});
app.post("/api/settings", (req, res) => {
  if (typeof req.body.targetDayTemp === "number") targetTempC = Math.min(req.body.targetDayTemp, LIMITS.heatCutoffC - 1);
  res.json({ ok: true, targetTempC });
});

app.listen(PORT, () => {
  console.log(`\n[Mock ESP32] http://localhost:${PORT}   API key: ${API_KEY}`);
  console.log(`[Mock ESP32] Debug: POST /api/debug/set {"tempWarm":29}  |  /api/debug/stale {"stale":true}  |  /api/debug/reset-cooldown\n`);
});
