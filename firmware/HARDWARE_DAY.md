# Themesto — Hardware Day Guide (firmware v2)

From parts on the desk to Gaspar's tank running itself. Follow the sections in order.

```
 phone ─┐
        ├── Raspberry Pi hub ── ESP32 ── sensors + 4 relays ── mister / heat mat / UV / LED
 kiosk ─┘   (app + shared data + rules)   (schedules + safety limits)
```

The ESP32 enforces the safety limits by itself, so Gaspar stays safe even if the Pi, the Wi-Fi or your phone is off.

---

## 1. Parts that matter (details in the shopping list)

- **ESP32 DevKit (38-pin, ESP32-WROOM-32).**
- **DHT22 / AM2302 module.** Air temperature and humidity. This is the safety sensor.
- **DS18B20 waterproof probe** plus a **4.7 kΩ resistor**.
- **VEML6075** UV sensor (optional).
- **Capacitive soil sensor v1.2** (optional).
- **4-channel relay module that works with 3.3 V logic.** Either a module with a `JD-VCC` jumper (see the wiring below), or one sold as "3.3 V trigger" / "high/low level trigger". A plain 5 V module may never switch fully off from a 3.3 V ESP32.
- **A plug-in reptile thermostat for the heat mat** (Habistat, Microclimate or similar). This is a hardware backup that limits the mat even if every piece of software fails. Keepers treat it as non-negotiable for heat mats, and so should we.

---

## 2. Wiring

```
ESP32                         Part
─────────────────────────────────────────────────────────────
3.3V, GND  ─────────────────  DHT22 VCC, GND
GPIO 4     ─────────────────  DHT22 DATA

3.3V, GND  ─────────────────  DS18B20 red, black
GPIO 18    ─────────────────  DS18B20 yellow
           4.7 kΩ between GPIO 18 and 3.3V

3.3V, GND  ─────────────────  VEML6075 VIN, GND
GPIO 21    ─────────────────  VEML6075 SDA
GPIO 22    ─────────────────  VEML6075 SCL

3.3V, GND  ─────────────────  Soil sensor VCC, GND
GPIO 34    ─────────────────  Soil sensor AOUT

Relay module (logic side)
GPIO 26    ─────────────────  IN1  mister
GPIO 27    ─────────────────  IN2  heat mat
GPIO 25    ─────────────────  IN3  UV lamp
GPIO 33    ─────────────────  IN4  LED
GND        ─────────────────  GND
3.3V       ─────────────────  VCC      (module with JD-VCC jumper: remove the jumper,
5V (VIN)   ─────────────────  JD-VCC    coils get 5V, inputs see clean 3.3V logic)
```

**Changed from v1:** DS18B20 moved from GPIO 5 to 18, UV from 14 to 25, LED from 12 to 33. GPIO 12 can stop the ESP32 from booting when a relay board is attached, and GPIO 14 pulses at power-up.

### Mains side (230 V), please read

- Use only the **COM** and **NO** (normally open) terminals, so everything is off when unpowered.
- Switch only the **live** wire, put a **5 A fuse** in it, and keep all mains wiring inside a closed project box away from mist and water.
- Plug the heat mat into the **reptile thermostat**, and the thermostat into the relay output.
- If you're not comfortable with mains wiring, use relays that switch a plug for you (e.g. a relay box with sockets), or ask someone qualified. The ESP32 side is all low voltage and safe to experiment with.

---

## 3. Flash the firmware

1. Install **Arduino IDE 2**.
2. Add ESP32 support:
   - In **File > Preferences > Additional boards manager URLs**, paste:
     `https://raw.githubusercontent.com/espressif/arduino-esp32/gh-pages/package_esp32_index.json`
   - Then **Boards Manager**, search `esp32`, and install **esp32 by Espressif Systems**. Versions 2.x through 4.0 are all tested.
3. In the **Library Manager**, install:
   - **ArduinoJson** (version 7)
   - **DHT sensor library**
   - **Adafruit Unified Sensor**
   - **OneWire**
   - **DallasTemperature**
   - **Adafruit VEML6075**
4. Open `themesto_firmware/themesto_firmware.ino`. `themesto_logic.h` must stay in the same folder and opens as a second tab.
5. Edit the **YOUR SETTINGS** block:
   - Wi-Fi name and password.
   - `API_KEY`: anything you like. Type the same key in Themesto under App Preferences, then the terrarium's cog, then API key.
   - `HAS_...` lines: set any sensor you didn't fit to `false`.
6. Select **Tools > Board > ESP32 Dev Module** and the right port, then **Upload**.
7. Open **Serial Monitor** at 115200 baud. You should see:
   ```
   [wifi] connected, IP 192.168.1.57
   [mdns] reachable as http://themesto-gaspar.local
   [http] ready
   [19:42] air 22.8C hum 71% cool 21.3C uv 0.00 soil 2890 raw | heat ON | mister off | uv off | led ON
   ```

## 4. Connect it to Themesto

In the app: **App Preferences**, then the cog next to the terrarium.
- **ESP32 address:** `themesto-gaspar.local`, or the IP from the Serial Monitor.
- **API key:** the key from the sketch.

Tip: also give the ESP32 a fixed IP in your router (DHCP reservation), in case `.local` names don't work on your network.

## 5. Calibrate the soil sensor

The Serial Monitor prints the raw soil value. Note the number with the sensor in dry air, and again with its tip in a glass of water. Put them in `SOIL_DRY_RAW` and `SOIL_WET_RAW` and upload again.

## 6. Safety checks before Gaspar moves in

Do these with the tank empty. They take about ten minutes and prove the safety rules work on the real hardware.

- [ ] **Power-up is safe:** unplug and replug the ESP32. All relays stay off until the clock and first reading arrive (a few seconds).
- [ ] **Overheat cut-off:** with heat on, warm the DHT22 in your hand or with a hair dryer on low until the log shows 28 °C. The heat relay clicks off and the app says "Heat is locked: over-temperature cut-off". It comes back on below 26.5 °C.
- [ ] **Dead sensor:** unplug the DHT22's data wire. Within 30 seconds heat switches off and the app shows the offline banner. Plug it back in and heat resumes.
- [ ] **Mister limit:** turn the mister on and leave it. It stops by itself after 60 seconds. Turning it on again within 5 minutes is refused with a message.
- [ ] **Schedules:** in Automations, set UV to turn on two minutes from now. It does, even with the app closed.
- [ ] **The hardware thermostat** is set to about 28 °C and its probe is on the warm side.

The firmware's defaults are for crested geckos: cut-off 28 °C, resume 26.5 °C. For another species, change `configureLimits()` in the sketch.

## 7. Sensor placement for Gaspar

| Sensor | Where |
|---|---|
| DHT22 | Warm side, mid height, out of direct mist and away from the lamp's hot spot |
| DS18B20 | Cool side. Use it for air, or 2–3 cm into the substrate |
| VEML6075 | Near the basking branch, facing the UV lamp |
| Soil sensor | Upright in the substrate on the cool side, above the drainage layer |

## API reference (for debugging)

```bash
K="x-api-key: YOUR_KEY"; E=themesto-gaspar.local
curl -H "$K" http://$E/api/state
curl -H "$K" -H "Content-Type: application/json" -d '{"device":"ledOn","state":false}' http://$E/api/control
curl -H "$K" http://$E/api/schedule
```

`/api/state` reports what you asked for (`controls`), what is actually switched (`relays`), and why if they differ (`safety`).
