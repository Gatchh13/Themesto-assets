# Themesto

A personal environmental controller for living enclosures. It runs Gaspar's terrarium (crested gecko) and is built to grow into aquariums, hydroponics and plant setups.

```
 phone ─┐
        ├── Raspberry Pi hub ── ESP32 ── sensors + relays ── mister / heat mat / UV / LED
 kiosk ─┘   app, shared data, rules       schedules + safety limits
```

| Part | Folder | What it does |
|---|---|---|
| App | `src/`, `public/` | React dashboard for the phone, plus a touchscreen kiosk view at `/kiosk` |
| Hub | `hub/` | Runs on the Raspberry Pi: serves the app, keeps one shared copy of all data, relays to the ESP32s, runs sensor rules |
| Firmware | `firmware/` | ESP32 sketch: reads sensors, switches relays, runs schedules, enforces the safety limits by itself |
| Mock ESP32 | `mock-esp32-server.js` | Pretends to be the ESP32 (same API and safety rules) for testing without hardware |

## Try it without hardware

```bash
npm install
npm run mock            # terminal 1: fake ESP32 on localhost:3001
npm run hub             # terminal 2: builds the app and serves it on localhost:8080
```

Open `http://localhost:8080` and create a profile. In **App Preferences**, tap the cog next to the terrarium and set its ESP32 address to `localhost:3001`. Open `http://localhost:8080/kiosk` in another browser to see the terrarium screen.

For app development with hot reload, use `npm start`. It talks to the ESP32 (or mock) directly, without the hub.

## Setting up the real thing

1. **Firmware:** follow `firmware/HARDWARE_DAY.md`. It covers wiring, flashing, calibration, and a safety checklist to run before an animal moves in.
2. **Raspberry Pi hub:** follow `hub/README.md`.

## Safety design

The ESP32 enforces these limits whatever the app, the hub or a schedule asks for:

- Heat is cut at 28 °C and only restored at 26.5 °C. These are crested gecko defaults; set them in `configureLimits()`.
- Heat is cut if the temperature sensor gives no good reading for 30 s.
- The mister runs at most 60 s, with at least 5 min between runs.
- Everything is off at power-up until the clock is set and a reading exists.
- A watchdog restarts the board (relays off) if the firmware ever hangs.

Also use a plug-in reptile thermostat on the heat mat as an independent hardware backup.

The logic lives in `firmware/themesto_firmware/themesto_logic.h` and is unit-tested on a computer:

```bash
cd firmware/test && g++ -std=c++17 -I../themesto_firmware test_logic.cpp -o test_logic && ./test_logic
```

## Secrets

Wi-Fi details and the ESP32 API key go in `firmware/themesto_firmware/secrets.h` (copy `secrets.example.h`). That file is git-ignored. The hub's live data (`hub/data/`) is ignored too.
