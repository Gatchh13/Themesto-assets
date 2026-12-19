/*
 * ============================================================
 *  themesto_logic.h — decision logic for the Themesto ESP32
 *
 *  Plain C++ with no Arduino dependencies, so every rule in here
 *  can be unit-tested on a computer (see test/test_logic.cpp).
 *  The .ino only reads sensors, feeds them in, and copies
 *  relay[] onto the pins.
 *
 *  Rules, in order of priority:
 *   1. SAFETY (always wins)
 *      - Heat is locked off when the air temperature reaches the
 *        cut-off, and stays locked until it falls to the resume
 *        temperature.
 *      - Heat is locked off when there is no fresh temperature
 *        reading (sensor unplugged, failing, or not read yet).
 *      - The mister switches itself off after a maximum run time,
 *        and can't restart until a cooldown has passed.
 *      - At boot everything is off until the clock is set and a
 *        temperature has been read.
 *   2. SCHEDULES apply only at the moment a window starts or ends.
 *      A manual command therefore lasts until the next edge,
 *      e.g. turning UV off at 15:00 keeps it off until the next
 *      scheduled start, not just for one loop.
 *   3. THERMOSTAT: when heat is wanted and not locked, the heat
 *      relay cycles around the target temperature.
 * ============================================================
 */
#pragma once
#include <stdint.h>

namespace themesto {

enum Device : uint8_t { MISTER = 0, HEAT, UV, LED, WATER_PUMP, AIR_PUMP, DEVICE_COUNT };

// Names used by the app and the API (`{"device":"misterOn","state":true}`)
static const char* const DEVICE_KEYS[DEVICE_COUNT] = {
  "misterOn", "heatOn", "uvOn", "ledOn", "waterPumpOn", "airPumpOn"
};
static const char* const SCHEDULE_KEYS[DEVICE_COUNT] = {
  "mister", "heat", "uv", "led", "waterPump", "airPump"
};

inline int deviceFromKey(const char* key, const char* const* table) {
  if (!key) return -1;
  for (int i = 0; i < DEVICE_COUNT; i++) {
    const char* a = key; const char* b = table[i];
    while (*a && *a == *b) { a++; b++; }
    if (*a == 0 && *b == 0) return i;
  }
  return -1;
}

// Species limits. Defaults are for a crested gecko (Correlophus ciliatus):
// temperatures above about 29 °C are dangerous, so heat is cut at 28 °C.
struct Limits {
  float    heatCutoffC     = 28.0f;  // lock heat off at or above this
  float    heatResumeC     = 26.5f;  // unlock again at or below this
  float    thermostatBand  = 0.5f;   // heat on below target-band, off above target+band
  uint32_t misterMaxOnS    = 60;     // mister never runs longer than this
  uint32_t misterCooldownS = 300;    // minimum time between mister starts
  uint32_t sensorStaleS    = 30;     // no good reading for this long = sensor failed
};

// A daily on/off window in minutes since midnight. on > off means overnight.
struct Window {
  int16_t onMin  = -1;
  int16_t offMin = -1;
  bool valid() const { return onMin >= 0 && offMin >= 0 && onMin < 1440 && offMin < 1440 && onMin != offMin; }
};

inline bool inWindow(const Window& w, int nowMin) {
  if (!w.valid() || nowMin < 0) return false;
  if (w.onMin < w.offMin) return nowMin >= w.onMin && nowMin < w.offMin;
  return nowMin >= w.onMin || nowMin < w.offMin;   // window crosses midnight
}

// "07:30" -> 450. Returns -1 for anything malformed.
inline int parseHHMM(const char* s) {
  if (!s) return -1;
  int h = 0, m = 0, i = 0;
  if (s[i] < '0' || s[i] > '9') return -1;
  while (s[i] >= '0' && s[i] <= '9') { h = h * 10 + (s[i] - '0'); i++; if (i > 2) return -1; }
  if (s[i] != ':') return -1;
  i++;
  int digits = 0;
  while (s[i] >= '0' && s[i] <= '9') { m = m * 10 + (s[i] - '0'); i++; digits++; }
  if (digits != 2 || s[i] != 0 || h > 23 || m > 59) return -1;
  return h * 60 + m;
}

enum class HeatLock : uint8_t { NONE, NO_READING_YET, SENSOR_STALE, OVER_TEMPERATURE };

inline const char* heatLockText(HeatLock l) {
  switch (l) {
    case HeatLock::NONE:             return "";
    case HeatLock::NO_READING_YET:   return "waiting for first temperature reading";
    case HeatLock::SENSOR_STALE:     return "temperature sensor not responding";
    case HeatLock::OVER_TEMPERATURE: return "over-temperature cut-off";
  }
  return "";
}

enum class CommandResult : uint8_t { OK, HEAT_LOCKED, MISTER_COOLDOWN, UNKNOWN_DEVICE };

class Controller {
public:
  Limits  limits;
  float   targetTempC = 24.0f;
  Window  schedule[DEVICE_COUNT];
  bool    intent[DEVICE_COUNT] = {};   // what the user / schedule wants
  bool    relay[DEVICE_COUNT]  = {};   // what is actually switched on

  HeatLock heatLock = HeatLock::NO_READING_YET;

  Controller() { for (int i = 0; i < DEVICE_COUNT; i++) lastWindowState[i] = -1; }

  // ── Inputs ───────────────────────────────────────────────
  void reportTemperature(bool valid, float c, uint32_t nowS) {
    if (!valid || c < -20.0f || c > 70.0f) return;   // ignore impossible values
    lastTemp = c;
    lastGoodTempS = nowS;
    haveTemp = true;
  }

  bool  temperatureFresh(uint32_t nowS) const { return haveTemp && (nowS - lastGoodTempS) <= limits.sensorStaleS; }
  float temperature() const { return lastTemp; }

  void setTarget(float c) { targetTempC = c; }
  float effectiveTarget() const {
    float maxTarget = limits.heatCutoffC - limits.thermostatBand - 0.5f;
    return targetTempC > maxTarget ? maxTarget : targetTempC;
  }

  // New schedule for a device: re-apply it at the next update(),
  // so a change made in the app takes effect straight away.
  void setSchedule(Device d, Window w) {
    if (d >= DEVICE_COUNT) return;
    schedule[d] = w;
    lastWindowState[d] = -1;
  }

  // ── Commands from the app / hub ──────────────────────────
  CommandResult command(int d, bool on, uint32_t nowS) {
    if (d < 0 || d >= DEVICE_COUNT) return CommandResult::UNKNOWN_DEVICE;
    updateHeatLock(nowS);   // judge the command on the current state, not the last loop's
    if (on && d == HEAT && heatLock != HeatLock::NONE) return CommandResult::HEAT_LOCKED;
    if (on && d == MISTER && !intent[MISTER] && misterInCooldown(nowS)) return CommandResult::MISTER_COOLDOWN;
    setIntent((Device)d, on, nowS);
    applyRelays(nowS);
    return CommandResult::OK;
  }

  uint32_t misterCooldownLeft(uint32_t nowS) const {
    if (!misterEverStarted) return 0;
    uint32_t since = nowS - lastMisterStartS;
    return since >= limits.misterCooldownS ? 0 : limits.misterCooldownS - since;
  }

  // ── Main step: call every loop. nowMin = minutes since local midnight, -1 if the clock isn't set.
  void update(uint32_t nowS, int nowMin) {
    // 1. Schedules, on edges only
    if (nowMin >= 0) {
      for (int d = 0; d < DEVICE_COUNT; d++) {
        if (!schedule[d].valid()) continue;
        int8_t state = inWindow(schedule[d], nowMin) ? 1 : 0;
        if (state == lastWindowState[d]) continue;
        lastWindowState[d] = state;
        if (d == MISTER && state == 1 && misterInCooldown(nowS)) continue;  // safety beats schedule
        setIntent((Device)d, state == 1, nowS);
      }
    }
    applyRelays(nowS);
  }

private:
  int8_t   lastWindowState[DEVICE_COUNT];
  bool     haveTemp = false;
  float    lastTemp = 0;
  uint32_t lastGoodTempS = 0;
  bool     misterEverStarted = false;
  uint32_t lastMisterStartS = 0;

  bool misterInCooldown(uint32_t nowS) const { return misterCooldownLeft(nowS) > 0; }

  void setIntent(Device d, bool on, uint32_t nowS) {
    if (d == MISTER && on && !intent[MISTER]) {
      lastMisterStartS = nowS;
      misterEverStarted = true;
    }
    intent[d] = on;
  }

  void updateHeatLock(uint32_t nowS) {
    if (!temperatureFresh(nowS)) {
      heatLock = haveTemp ? HeatLock::SENSOR_STALE : HeatLock::NO_READING_YET;
    } else if (lastTemp >= limits.heatCutoffC) {
      heatLock = HeatLock::OVER_TEMPERATURE;
    } else if (heatLock == HeatLock::OVER_TEMPERATURE) {
      if (lastTemp <= limits.heatResumeC) heatLock = HeatLock::NONE;
    } else {
      heatLock = HeatLock::NONE;   // sensor back and below cut-off
    }
  }

  void applyRelays(uint32_t nowS) {
    updateHeatLock(nowS);

    // Mister maximum run time
    if (intent[MISTER] && (nowS - lastMisterStartS) >= limits.misterMaxOnS) intent[MISTER] = false;

    // Heat: lock, then thermostat
    if (!intent[HEAT] || heatLock != HeatLock::NONE) {
      relay[HEAT] = false;
    } else {
      float t = effectiveTarget();
      if (lastTemp < t - limits.thermostatBand)      relay[HEAT] = true;
      else if (lastTemp > t + limits.thermostatBand) relay[HEAT] = false;
      // in between: keep the current state (hysteresis)
    }

    for (int d = 0; d < DEVICE_COUNT; d++) if (d != HEAT) relay[d] = intent[d];
  }
};

}  // namespace themesto
