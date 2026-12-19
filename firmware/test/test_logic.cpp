// Unit tests for themesto_logic.h. Build and run on a computer:
//   g++ -std=c++17 -Wall -Wextra -I../themesto_firmware test_logic.cpp -o test_logic && ./test_logic
#include "themesto_logic.h"
#include <cstdio>
#include <cstring>

using namespace themesto;
static int failures = 0, checks = 0;
#define CHECK(cond, msg) do { checks++; if (!(cond)) { failures++; std::printf("FAIL: %s  (line %d)\n", msg, __LINE__); } } while (0)

static Window W(const char* on, const char* off) { Window w; w.onMin = parseHHMM(on); w.offMin = parseHHMM(off); return w; }
static int M(const char* hhmm) { return parseHHMM(hhmm); }

int main() {
  // ── Time parsing and windows ──────────────────────────────
  CHECK(parseHHMM("07:30") == 450, "parse 07:30");
  CHECK(parseHHMM("00:00") == 0, "parse midnight");
  CHECK(parseHHMM("23:59") == 1439, "parse 23:59");
  CHECK(parseHHMM("24:00") == -1 && parseHHMM("7:3") == -1 && parseHHMM("ab") == -1 && parseHHMM("") == -1, "reject malformed");
  CHECK(parseHHMM("7:30") == 450, "single-digit hour accepted");
  CHECK(inWindow(W("07:00", "19:00"), M("12:00")) && !inWindow(W("07:00", "19:00"), M("19:00")), "day window, off minute exclusive");
  CHECK(inWindow(W("20:00", "06:00"), M("23:00")) && inWindow(W("20:00", "06:00"), M("05:59")) && !inWindow(W("20:00", "06:00"), M("12:00")), "overnight window");
  CHECK(!inWindow(W("07:00", "07:00"), M("07:00")), "zero-length window never on");
  CHECK(deviceFromKey("uvOn", DEVICE_KEYS) == UV && deviceFromKey("uv", DEVICE_KEYS) == -1 && deviceFromKey("mister", SCHEDULE_KEYS) == MISTER, "device key lookup");

  // ── Boot: everything off until time and a reading exist ───
  {
    Controller c;
    c.setSchedule(HEAT, W("06:30", "20:00"));
    c.setSchedule(UV, W("07:00", "19:00"));
    c.update(0, -1);                       // no clock yet
    bool anyOn = false; for (int d = 0; d < DEVICE_COUNT; d++) anyOn |= c.relay[d];
    CHECK(!anyOn, "all relays off at boot without clock");
    c.update(1, M("10:00"));               // clock set, still no temperature
    CHECK(c.relay[UV], "UV follows schedule once clock is set");
    CHECK(!c.relay[HEAT] && c.heatLock == HeatLock::NO_READING_YET, "heat stays off until first temperature reading");
    c.reportTemperature(true, 22.0f, 2); c.update(2, M("10:00"));
    CHECK(c.relay[HEAT], "heat on once a cool reading arrives");
  }

  // ── Schedules apply on edges; manual overrides last ───────
  {
    Controller c; c.reportTemperature(true, 23, 0);
    c.setSchedule(UV, W("07:00", "19:00"));
    c.update(0, M("12:00"));                CHECK(c.relay[UV], "UV on mid-window");
    c.command(UV, false, 1);                CHECK(!c.relay[UV], "manual UV off applies at once");
    c.update(60, M("12:01"));               CHECK(!c.relay[UV], "manual UV off survives later updates");
    c.update(120, M("19:00"));              CHECK(!c.relay[UV], "window end keeps it off");
    c.update(200, M("07:00"));              CHECK(c.relay[UV], "next window start turns it on again");
    c.setSchedule(UV, W("05:00", "06:00")); c.update(201, M("07:00"));
    CHECK(!c.relay[UV], "changing the schedule re-applies it immediately");
  }

  // ── Heat: over-temperature cut-off with resume ────────────
  {
    Controller c; c.setTarget(24);
    c.reportTemperature(true, 22, 0); c.command(HEAT, true, 0);
    CHECK(c.relay[HEAT], "heat on below target");
    c.reportTemperature(true, 28.0f, 5); c.update(5, -1);
    CHECK(!c.relay[HEAT] && c.heatLock == HeatLock::OVER_TEMPERATURE, "heat cut at 28 C");
    CHECK(c.command(HEAT, true, 6) == CommandResult::HEAT_LOCKED, "manual heat refused while locked");
    CHECK(c.intent[HEAT], "user's wish for heat is kept while locked");
    c.reportTemperature(true, 27.0f, 10); c.update(10, -1);
    CHECK(!c.relay[HEAT] && c.heatLock == HeatLock::OVER_TEMPERATURE, "still locked between resume and cut-off");
    c.reportTemperature(true, 23.0f, 20); c.update(20, -1);
    CHECK(c.heatLock == HeatLock::NONE && c.relay[HEAT], "unlocks and resumes at or below 26.5 C");
  }

  // ── Heat: sensor failure locks heat ───────────────────────
  {
    Controller c; c.reportTemperature(true, 22, 0); c.command(HEAT, true, 0);
    CHECK(c.relay[HEAT], "heat running");
    c.reportTemperature(false, 0, 10); c.update(10, -1);
    CHECK(c.relay[HEAT], "one failed read is tolerated");
    c.update(31, -1);
    CHECK(!c.relay[HEAT] && c.heatLock == HeatLock::SENSOR_STALE, "heat off after 30 s without a good reading");
    c.reportTemperature(true, 900, 32); c.update(32, -1);
    CHECK(c.heatLock == HeatLock::SENSOR_STALE, "impossible reading ignored");
    c.reportTemperature(true, 22.5f, 40); c.update(40, -1);
    CHECK(c.heatLock == HeatLock::NONE && c.relay[HEAT], "heat resumes when sensor recovers");
  }

  // ── Heat: thermostat hysteresis and target clamp ──────────
  {
    Controller c; c.setTarget(24); c.reportTemperature(true, 23.4f, 0); c.command(HEAT, true, 0);
    CHECK(c.relay[HEAT], "on below 23.5");
    c.reportTemperature(true, 24.2f, 5); c.update(5, -1);   CHECK(c.relay[HEAT], "stays on inside band");
    c.reportTemperature(true, 24.6f, 10); c.update(10, -1); CHECK(!c.relay[HEAT], "off above 24.5");
    c.reportTemperature(true, 23.8f, 15); c.update(15, -1); CHECK(!c.relay[HEAT], "stays off inside band");
    c.setTarget(35);
    CHECK(c.effectiveTarget() <= 27.0f, "target can't be set near the cut-off");
  }

  // ── Mister: max run time and cooldown ─────────────────────
  {
    Controller c;
    CHECK(c.command(MISTER, true, 0) == CommandResult::OK && c.relay[MISTER], "mister starts");
    c.update(59, -1);  CHECK(c.relay[MISTER], "still on at 59 s");
    c.update(60, -1);  CHECK(!c.relay[MISTER], "auto-off at 60 s even if nobody sends off");
    CHECK(c.command(MISTER, true, 100) == CommandResult::MISTER_COOLDOWN, "restart refused during cooldown");
    CHECK(c.misterCooldownLeft(100) == 200, "cooldown remaining reported");
    CHECK(c.command(MISTER, false, 100) == CommandResult::OK, "off is always allowed");
    CHECK(c.command(MISTER, true, 300) == CommandResult::OK, "restart allowed after cooldown");
    c.command(MISTER, false, 305);
    CHECK(!c.relay[MISTER], "quick-mist style off works");
  }
  {
    Controller c; c.setSchedule(MISTER, W("08:00", "08:05"));
    c.update(0, M("08:00"));    CHECK(c.relay[MISTER], "scheduled mist starts");
    c.update(60, M("08:01"));   CHECK(!c.relay[MISTER], "scheduled mist capped at 60 s inside a 5 min window");
    c.update(240, M("08:04"));  CHECK(!c.relay[MISTER], "does not restart within the same window");
  }

  // ── millis() wrap-around (~49 days) ───────────────────────
  {
    Controller c; uint32_t t0 = 0xFFFFFFF0u;
    c.command(MISTER, true, t0);
    c.update(t0 + 30, -1); CHECK(c.relay[MISTER], "on across counter wrap");
    c.update(t0 + 61, -1); CHECK(!c.relay[MISTER], "auto-off across counter wrap");
  }

  std::printf("%d/%d checks passed\n", checks - failures, checks);
  return failures ? 1 : 0;
}
