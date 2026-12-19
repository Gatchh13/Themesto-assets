/*
 * ============================================================
 *  Themesto — ESP32 firmware v2
 *  One ESP32 per enclosure. Default limits are for Gaspar
 *  (crested gecko, Correlophus ciliatus).
 *
 *  What this does
 *   - Reads the sensors and serves them at /api/state
 *   - Switches 4 relays (mister, heat mat, UV, LED)
 *   - Runs the daily schedules itself, on Brussels time (NTP)
 *   - Enforces the safety rules in themesto_logic.h, whatever
 *     the app, the hub or a schedule asks for:
 *       heat off at 28 °C (back on at 26.5 °C)
 *       heat off if the temperature sensor stops responding
 *       mister max 60 s per run, 5 min between runs
 *       everything off at power-up until clock + reading are OK
 *
 *  Board:     "ESP32 Dev Module" (Arduino IDE, esp32 core 2.x or 3.x)
 *  Libraries: ArduinoJson (v7, Benoit Blanchon)
 *             DHT sensor library + Adafruit Unified Sensor (Adafruit)
 *             OneWire (Paul Stoffregen), DallasTemperature (Miles Burton)
 *             Adafruit VEML6075 (Adafruit)
 *
 *  Keep themesto_logic.h in the same folder as this file, and copy
 *  secrets.example.h to secrets.h with your Wi-Fi details.
 *
 *  WIRING (see HARDWARE_DAY.md)
 *   DHT22 data ......... GPIO 4
 *   DS18B20 data ....... GPIO 18  (+ 4.7 kΩ resistor to 3.3 V)
 *   VEML6075 SDA/SCL ... GPIO 21 / 22
 *   Soil sensor AOUT ... GPIO 34
 *   Relay IN1 mister ... GPIO 26
 *   Relay IN2 heat ..... GPIO 27
 *   Relay IN3 UV ....... GPIO 25
 *   Relay IN4 LED ...... GPIO 33
 *  (Pins 12 and 14 from v1 are gone: 12 can stop the ESP32 from
 *   booting and 14 pulses at boot, so a relay could click.)
 * ============================================================
 */

#include <WiFi.h>
#include <WebServer.h>
#include <ESPmDNS.h>
#include <Preferences.h>
#include <ArduinoJson.h>
#include <DHT.h>
#include <OneWire.h>
#include <DallasTemperature.h>
#include <Adafruit_VEML6075.h>
#include <esp_task_wdt.h>
#include <time.h>
#include "themesto_logic.h"

using namespace themesto;

// ════════════════════════════════════════════════════════════
//  YOUR SETTINGS
// ════════════════════════════════════════════════════════════
// Wi-Fi name, password and API key live in secrets.h (copy secrets.example.h).
#if __has_include("secrets.h")
#include "secrets.h"
#else
#include "secrets.example.h"
#endif
const char* WIFI_SSID = SECRET_WIFI_SSID;
const char* WIFI_PASS = SECRET_WIFI_PASS;
const char* API_KEY   = SECRET_API_KEY;

// Network name: the hub can reach this ESP32 at  themesto-gaspar.local
const char* HOSTNAME = "themesto-gaspar";

// Brussels time with automatic summer/winter switch
const char* TIMEZONE = "CET-1CEST,M3.5.0,M10.5.0/3";

// Which optional sensors are actually fitted (false = reported as "--" in the app)
#define HAS_DS18B20    true
#define HAS_VEML6075   true
#define HAS_SOIL       true

// Soil sensor calibration: read the raw value in dry air and in a glass of water
// (it is printed in the Serial Monitor) and put the numbers here.
const int SOIL_DRY_RAW = 3200;
const int SOIL_WET_RAW = 1400;

// Most cheap relay boards switch ON when the input is LOW
const bool RELAY_ACTIVE_LOW = true;

// Species limits (crested gecko defaults; see themesto_logic.h)
static void configureLimits(Limits& l) {
  l.heatCutoffC     = 28.0f;
  l.heatResumeC     = 26.5f;
  l.thermostatBand  = 0.5f;
  l.misterMaxOnS    = 60;
  l.misterCooldownS = 300;
  l.sensorStaleS    = 30;
}

// ════════════════════════════════════════════════════════════
//  Pins
// ════════════════════════════════════════════════════════════
const int PIN_DHT     = 4;
const int PIN_DS18B20 = 18;
const int PIN_SOIL    = 34;
const int RELAY_PIN[DEVICE_COUNT] = { 26, 27, 25, 33, -1, -1 };  // mister, heat, UV, LED, (pump), (air)

#define FIRMWARE_VERSION "2.0.0"

// ════════════════════════════════════════════════════════════
//  State
// ════════════════════════════════════════════════════════════
Controller        ctrl;
WebServer         server(80);
Preferences       prefs;
DHT               dht(PIN_DHT, DHT22);
OneWire           oneWire(PIN_DS18B20);
DallasTemperature ds18b20(&oneWire);
Adafruit_VEML6075 veml;

bool  vemlOk = false;
float humidity = NAN, tempCool = NAN, uvIndex = NAN, soilPct = NAN;
int   soilRaw = -1;

uint32_t lastDhtMs = 0, lastUvMs = 0, lastSoilMs = 0, lastWifiCheckMs = 0, lastLogMs = 0;
uint32_t dsRequestedMs = 0;
bool     dsPending = false;

static uint32_t nowS() { return millis() / 1000; }

static bool clockSet() { return time(nullptr) > 1700000000; }   // after Nov 2023 = NTP has answered

static int minutesSinceMidnight() {
  if (!clockSet()) return -1;
  struct tm t;
  if (!getLocalTime(&t, 0)) return -1;   // 0 ms: never block the loop
  return t.tm_hour * 60 + t.tm_min;
}

static String hhmm(int minutes) {
  if (minutes < 0) return "";
  char buf[6];
  snprintf(buf, sizeof(buf), "%02d:%02d", minutes / 60, minutes % 60);
  return String(buf);
}

static void writeRelays() {
  for (int d = 0; d < DEVICE_COUNT; d++) {
    if (RELAY_PIN[d] < 0) continue;
    bool on = ctrl.relay[d];
    digitalWrite(RELAY_PIN[d], (on ^ RELAY_ACTIVE_LOW) ? HIGH : LOW);
  }
}

// ════════════════════════════════════════════════════════════
//  Settings stored in flash
// ════════════════════════════════════════════════════════════
static void loadSettings() {
  prefs.begin("themesto", true);
  ctrl.setTarget(prefs.getFloat("target", 24.0f));
  // Default schedules on first boot
  const char* defOn[DEVICE_COUNT]  = { "08:00", "06:30", "07:00", "07:00", "", "" };
  const char* defOff[DEVICE_COUNT] = { "08:01", "20:00", "19:00", "20:00", "", "" };
  for (int d = 0; d < DEVICE_COUNT; d++) {
    String k = SCHEDULE_KEYS[d];
    Window w;
    w.onMin  = prefs.getShort((k + "On").c_str(),  defOn[d][0]  ? parseHHMM(defOn[d])  : -1);
    w.offMin = prefs.getShort((k + "Off").c_str(), defOff[d][0] ? parseHHMM(defOff[d]) : -1);
    ctrl.setSchedule((Device)d, w);
  }
  prefs.end();
}

static void saveSchedule(int d) {
  prefs.begin("themesto", false);
  String k = SCHEDULE_KEYS[d];
  prefs.putShort((k + "On").c_str(),  ctrl.schedule[d].onMin);
  prefs.putShort((k + "Off").c_str(), ctrl.schedule[d].offMin);
  prefs.end();
}

// ════════════════════════════════════════════════════════════
//  HTTP helpers
// ════════════════════════════════════════════════════════════
static void cors() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  server.sendHeader("Access-Control-Allow-Headers", "Content-Type, x-api-key");
}

static void sendJson(int code, JsonDocument& doc) {
  String body;
  serializeJson(doc, body);
  cors();
  server.send(code, "application/json", body);
}

static void sendError(int code, const String& msg) {
  JsonDocument doc;
  doc["error"] = msg;
  sendJson(code, doc);
}

static bool authorised() {
  if (server.header("x-api-key") == API_KEY) return true;
  sendError(401, "Unauthorized");
  return false;
}

static void putNumberOrNull(JsonObject o, const char* key, float v, int decimals) {
  if (isnan(v)) { o[key] = nullptr; return; }
  float p = decimals == 0 ? 1 : (decimals == 1 ? 10 : 100);
  o[key] = roundf(v * p) / p;
}

// ════════════════════════════════════════════════════════════
//  Endpoints
// ════════════════════════════════════════════════════════════

// GET /api/state
static void handleState() {
  if (!authorised()) return;
  uint32_t t = nowS();
  bool fresh = ctrl.temperatureFresh(t);
  JsonDocument doc;

  JsonObject s = doc["sensors"].to<JsonObject>();
  putNumberOrNull(s, "temperature",  fresh ? ctrl.temperature() : NAN, 1);
  putNumberOrNull(s, "tempCool",     tempCool, 1);
  putNumberOrNull(s, "humidity",     humidity, 0);
  putNumberOrNull(s, "uvIndex",      uvIndex, 2);
  putNumberOrNull(s, "soilMoisture", soilPct, 0);
  s["waterLevel"] = nullptr;   // no sensor fitted
  s["pH"]         = nullptr;   // no sensor fitted

  JsonObject c = doc["controls"].to<JsonObject>();   // what you asked for (app toggles)
  JsonObject r = doc["relays"].to<JsonObject>();     // what is actually switched on
  for (int d = 0; d < DEVICE_COUNT; d++) {
    c[DEVICE_KEYS[d]] = ctrl.intent[d];
    r[DEVICE_KEYS[d]] = ctrl.relay[d];
  }

  doc["sensorHealth"]["isStale"] = !fresh;

  JsonObject safety = doc["safety"].to<JsonObject>();
  safety["heatLocked"]      = ctrl.heatLock != HeatLock::NONE;
  safety["heatLockReason"]  = heatLockText(ctrl.heatLock);
  safety["heatCutoffC"]     = ctrl.limits.heatCutoffC;
  safety["targetTempC"]     = ctrl.effectiveTarget();
  safety["misterCooldownS"] = ctrl.misterCooldownLeft(t);
  safety["clockSet"]        = clockSet();
  safety["localTime"]       = hhmm(minutesSinceMidnight());

  JsonObject dev = doc["device"].to<JsonObject>();
  dev["firmware"] = FIRMWARE_VERSION;
  dev["uptimeS"]  = t;
  dev["rssi"]     = WiFi.RSSI();
  dev["soilRaw"]  = soilRaw;   // for calibration

  sendJson(200, doc);
}

// POST /api/control   {"device":"misterOn","state":true}
static void handleControl() {
  if (!authorised()) return;
  JsonDocument in;
  if (deserializeJson(in, server.arg("plain"))) { sendError(400, "Bad JSON"); return; }
  int d = deviceFromKey(in["device"] | "", DEVICE_KEYS);
  bool on = in["state"] | false;

  CommandResult res = ctrl.command(d, on, nowS());
  writeRelays();
  switch (res) {
    case CommandResult::OK: {
      JsonDocument out; out["ok"] = true; out["relay"] = ctrl.relay[d];
      sendJson(200, out); return;
    }
    case CommandResult::HEAT_LOCKED:
      sendError(409, String("Heat is locked: ") + heatLockText(ctrl.heatLock)); return;
    case CommandResult::MISTER_COOLDOWN:
      sendError(409, String("Mister is resting, try again in ") + ctrl.misterCooldownLeft(nowS()) + " s"); return;
    default:
      sendError(400, "Unknown device"); return;
  }
}

// GET /api/schedule
static void handleGetSchedule() {
  if (!authorised()) return;
  JsonDocument doc;
  for (int d = 0; d < DEVICE_COUNT; d++) {
    if (!ctrl.schedule[d].valid()) continue;
    doc[SCHEDULE_KEYS[d]]["on"]  = hhmm(ctrl.schedule[d].onMin);
    doc[SCHEDULE_KEYS[d]]["off"] = hhmm(ctrl.schedule[d].offMin);
  }
  sendJson(200, doc);
}

// POST /api/schedule   {"uv":{"on":"07:00","off":"19:00"}, ...}  (partial updates fine)
static void handlePostSchedule() {
  if (!authorised()) return;
  JsonDocument in;
  if (deserializeJson(in, server.arg("plain"))) { sendError(400, "Bad JSON"); return; }
  for (JsonPair kv : in.as<JsonObject>()) {
    int d = deviceFromKey(kv.key().c_str(), SCHEDULE_KEYS);
    if (d < 0) continue;
    Window w = ctrl.schedule[d];
    int on  = parseHHMM(kv.value()["on"]  | "");
    int off = parseHHMM(kv.value()["off"] | "");
    if (on  >= 0) w.onMin  = on;
    if (off >= 0) w.offMin = off;
    ctrl.setSchedule((Device)d, w);
    saveSchedule(d);
  }
  ctrl.update(nowS(), minutesSinceMidnight());
  writeRelays();
  JsonDocument out; out["ok"] = true;
  sendJson(200, out);
}

// POST /api/settings   {"targetDayTemp":24}
// (uvIntensity / ledBrightness are accepted but need dimmable hardware to do anything)
static void handleSettings() {
  if (!authorised()) return;
  JsonDocument in;
  if (deserializeJson(in, server.arg("plain"))) { sendError(400, "Bad JSON"); return; }
  if (in["targetDayTemp"].is<float>()) {
    ctrl.setTarget(in["targetDayTemp"].as<float>());
    prefs.begin("themesto", false);
    prefs.putFloat("target", ctrl.targetTempC);
    prefs.end();
  }
  JsonDocument out; out["ok"] = true; out["targetTempC"] = ctrl.effectiveTarget();
  sendJson(200, out);
}

static void handleOptions() { cors(); server.send(204); }

// ════════════════════════════════════════════════════════════
//  Sensors
// ════════════════════════════════════════════════════════════
static void readSensors(uint32_t ms) {
  // DHT22: air temperature + humidity (needs >= 2 s between reads)
  if (ms - lastDhtMs >= 2500) {
    lastDhtMs = ms;
    float t = dht.readTemperature();
    float h = dht.readHumidity();
    ctrl.reportTemperature(!isnan(t), t, nowS());
    if (!isnan(h)) humidity = h;
    if (!ctrl.temperatureFresh(nowS())) humidity = NAN;
  }

  // DS18B20: started, then collected 800 ms later so the web server never waits
  if (HAS_DS18B20) {
    if (!dsPending && ms - dsRequestedMs >= 5000) {
      ds18b20.requestTemperatures();
      dsRequestedMs = ms; dsPending = true;
    } else if (dsPending && ms - dsRequestedMs >= 800) {
      float c = ds18b20.getTempCByIndex(0);
      tempCool = (c == DEVICE_DISCONNECTED_C || c < -20 || c > 70) ? NAN : c;
      dsPending = false;
    }
  }

  if (HAS_VEML6075 && vemlOk && ms - lastUvMs >= 5000) {
    lastUvMs = ms;
    float u = veml.readUVI();
    uvIndex = (isnan(u) || u < 0) ? 0 : u;
  }

  if (HAS_SOIL && ms - lastSoilMs >= 5000) {
    lastSoilMs = ms;
    soilRaw = analogRead(PIN_SOIL);
    long pct = map(constrain(soilRaw, SOIL_WET_RAW, SOIL_DRY_RAW), SOIL_DRY_RAW, SOIL_WET_RAW, 0, 100);
    soilPct = (float)pct;
  }
}

// ════════════════════════════════════════════════════════════
//  Setup / loop
// ════════════════════════════════════════════════════════════
static void startWatchdog() {
  // If the loop ever hangs for 10 s, the ESP32 restarts, which turns every relay off.
#if defined(ESP_ARDUINO_VERSION_MAJOR) && ESP_ARDUINO_VERSION_MAJOR >= 3
  esp_task_wdt_config_t cfg = { .timeout_ms = 10000, .idle_core_mask = 0, .trigger_panic = true };
  if (esp_task_wdt_reconfigure(&cfg) != ESP_OK) esp_task_wdt_init(&cfg);
#else
  esp_task_wdt_init(10, true);
#endif
  esp_task_wdt_add(NULL);
}

void setup() {
  // Relays OFF before anything else
  for (int d = 0; d < DEVICE_COUNT; d++) {
    if (RELAY_PIN[d] < 0) continue;
    pinMode(RELAY_PIN[d], OUTPUT);
    digitalWrite(RELAY_PIN[d], RELAY_ACTIVE_LOW ? HIGH : LOW);
  }

  Serial.begin(115200);
  delay(200);
  Serial.printf("\n[Themesto] firmware %s booting\n", FIRMWARE_VERSION);

  configureLimits(ctrl.limits);
  loadSettings();

  dht.begin();
  if (HAS_DS18B20) { ds18b20.begin(); ds18b20.setWaitForConversion(false); }
  if (HAS_VEML6075) {
    vemlOk = veml.begin();
    if (!vemlOk) Serial.println("[warn] VEML6075 not found: UV will show as --");
  }
  if (HAS_SOIL) analogReadResolution(12);

  WiFi.mode(WIFI_STA);
  WiFi.setHostname(HOSTNAME);
  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  Serial.printf("[wifi] connecting to %s", WIFI_SSID);
  uint32_t start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 20000) { delay(500); Serial.print("."); }
  Serial.println();
  if (WiFi.status() == WL_CONNECTED) {
    Serial.printf("[wifi] connected, IP %s\n", WiFi.localIP().toString().c_str());
  } else {
    Serial.println("[wifi] not connected yet; safety rules run anyway, will keep retrying");
  }

  configTzTime(TIMEZONE, "pool.ntp.org", "time.google.com");

  if (MDNS.begin(HOSTNAME)) {
    MDNS.addService("http", "tcp", 80);
    Serial.printf("[mdns] reachable as http://%s.local\n", HOSTNAME);
  }

  // The ESP32 web server ignores custom headers unless told to keep them.
  // (v1 forgot this, so it would have rejected every request from the app.)
  static const char* headerKeys[] = { "x-api-key" };
  server.collectHeaders(headerKeys, 1);

  server.on("/api/state",    HTTP_GET,     handleState);
  server.on("/api/control",  HTTP_POST,    handleControl);
  server.on("/api/schedule", HTTP_GET,     handleGetSchedule);
  server.on("/api/schedule", HTTP_POST,    handlePostSchedule);
  server.on("/api/settings", HTTP_POST,    handleSettings);
  server.on("/api/state",    HTTP_OPTIONS, handleOptions);
  server.on("/api/control",  HTTP_OPTIONS, handleOptions);
  server.on("/api/schedule", HTTP_OPTIONS, handleOptions);
  server.on("/api/settings", HTTP_OPTIONS, handleOptions);
  server.onNotFound([]() { sendError(404, "Not found"); });
  server.begin();

  startWatchdog();
  Serial.println("[http] ready");
}

void loop() {
  esp_task_wdt_reset();
  server.handleClient();

  uint32_t ms = millis();
  readSensors(ms);
  ctrl.update(nowS(), minutesSinceMidnight());
  writeRelays();

  if (ms - lastWifiCheckMs >= 15000) {
    lastWifiCheckMs = ms;
    if (WiFi.status() != WL_CONNECTED) { Serial.println("[wifi] reconnecting"); WiFi.reconnect(); }
  }

  if (ms - lastLogMs >= 10000) {
    lastLogMs = ms;
    Serial.printf("[%s] air %.1fC hum %.0f%% cool %.1fC uv %.2f soil %d raw | heat %s%s | mister %s | uv %s | led %s\n",
      clockSet() ? hhmm(minutesSinceMidnight()).c_str() : "--:--",
      ctrl.temperature(), humidity, tempCool, uvIndex, soilRaw,
      ctrl.relay[HEAT] ? "ON" : "off",
      ctrl.heatLock != HeatLock::NONE ? (String(" (locked: ") + heatLockText(ctrl.heatLock) + ")").c_str() : "",
      ctrl.relay[MISTER] ? "ON" : "off", ctrl.relay[UV] ? "ON" : "off", ctrl.relay[LED] ? "ON" : "off");
  }
}
