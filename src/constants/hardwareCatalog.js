// ============================================================
// 🔧 HARDWARE_CATALOG
// Static data for the HardwareBrowserTab.
// ============================================================
export const HARDWARE_CATALOG = {
  "ESP32 DevKit C": {
    category: "Microcontrollers", icon: "chip",
    displayName: "ESP32 DevKit C (38-pin)",
    desc: "The logic brain of Themestos. A low-power SoC with integrated 2.4 GHz Wi-Fi and Bluetooth 4.2. The 38-pin variant provides the most GPIO headroom for sensors and relays.",
    voltage: "3.3V logic / 5V VIN (USB)",
    protocol: "Wi-Fi 802.11 b/g/n · BLE 4.2",
    tags: ["38-pin", "SoC", "2.4 GHz WLAN", "Dual-core"],
    wiring: "Power the board via USB or the 5V VIN pin. ALL GPIO logic pins operate at 3.3V — connecting 5V signals directly will permanently damage the chip. Use a level shifter if interfacing with 5V peripherals.",
  },
  "DHT22 (AM2302)": {
    category: "Sensors", icon: "thermometer",
    displayName: "DHT22 / AM2302",
    desc: "High-accuracy capacitive humidity and thermistor-based temperature sensor. Better accuracy and range than the DHT11, with single-wire digital output.",
    voltage: "3.3V – 5V",
    protocol: "Single-wire digital",
    tags: ["-40–80 °C", "0–100% RH", "±0.5 °C", "±2–5% RH"],
    wiring: "Connect DATA to any digital GPIO. Requires a 10 kΩ pull-up resistor between DATA and VCC if using the bare sensor. Most pre-mounted PCB breakout boards include this resistor. Do not poll faster than once every 2 seconds.",
  },
  "DS18B20 Probe": {
    category: "Sensors", icon: "thermometer",
    displayName: "DS18B20 Waterproof Probe",
    desc: "Waterproof substrate temperature probe using the Dallas 1-Wire protocol. Multiple sensors can share a single GPIO pin with unique 64-bit addresses.",
    voltage: "3.3V – 5V",
    protocol: "1-Wire (Dallas)",
    tags: ["Waterproof", "1-Wire", "±0.5 °C", "Multi-drop"],
    wiring: "Requires a 4.7 kΩ resistor between the DATA line and VCC (3.3V). In parasitic power mode (2-wire), a 2.2 kΩ or lower resistor is recommended. Identify individual sensors by their unique ROM address using the DallasTemperature library.",
  },
  "VEML6075 UV Sensor": {
    category: "Sensors", icon: "sun",
    displayName: "VEML6075 UVA/UVB Sensor",
    desc: "Measures UVA (365 nm) and UVB (305 nm) independently over I2C. Ideal for monitoring reptile UVB enclosure bulb degradation over time.",
    voltage: "3.3V",
    protocol: "I2C (address 0x10)",
    tags: ["UVA + UVB", "I2C", "UV Index", "SMD"],
    wiring: "Standard I2C: SDA → GPIO 21, SCL → GPIO 22 (default ESP32 I2C pins). Pull-ups (4.7 kΩ) are usually included on breakout boards. Address is fixed at 0x10 — only one VEML6075 per I2C bus.",
  },
  "Capacitive Soil Moisture v1.2": {
    category: "Sensors", icon: "leaf",
    displayName: "Capacitive Soil Moisture Sensor v1.2",
    desc: "Measures substrate volumetric water content via capacitance — no exposed metal contacts means zero corrosion. Always use v1.2 or later; v1.0 corrodes rapidly.",
    voltage: "3.3V – 5V",
    protocol: "Analog (0–3.3V)",
    tags: ["Analog out", "Anti-corrosion", "v1.2+", "ADC"],
    wiring: "Connect AOUT to an ADC-capable GPIO (e.g., GPIO 34, 35, 36, 39 — input-only pins on ESP32). Calibrate by reading the value in air (dry) and submerged in water (wet) to map the 0–4095 ADC range to 0–100% moisture.",
  },
  "4-Channel Relay Module": {
    category: "Actuators / Relays", icon: "settings",
    displayName: "4-Channel Opto-Isolated Relay",
    desc: "Opto-isolated relay board for switching mains-voltage appliances (heat mat, mister pump, UV bulb, LED driver). The optocoupler isolation protects the ESP32 from mains spikes.",
    voltage: "VCC: 5V · IN: 3.3V compatible",
    protocol: "Digital (Active LOW)",
    tags: ["10A 250VAC", "Opto-isolated", "Active LOW", "4-ch"],
    wiring: "Power VCC with 5V and GND. The IN trigger pins accept 3.3V logic from the ESP32 directly — no level shifter needed. Active LOW means setting a pin LOW turns the relay ON. Never exceed the rated 10A/250VAC per channel.",
  },
  "ILI9341 2.8\" TFT": {
    category: "Power & Displays", icon: "chip",
    displayName: "ILI9341 2.8\" TFT Touchscreen",
    desc: "320×240 SPI color display with an integrated XPT2046 resistive touch controller for local, standalone enclosure control without requiring Wi-Fi.",
    voltage: "3.3V",
    protocol: "SPI (4-wire) + Touch SPI",
    tags: ["320×240 px", "SPI", "XPT2046 touch", "2.8\""],
    wiring: "Uses two SPI busses on ESP32 or shares MISO/MOSI/CLK with separate CS pins. Connect MOSI→GPIO23, MISO→GPIO19, CLK→GPIO18. Assign separate CS and DC pins for display and touch. Use the TFT_eSPI or Adafruit_ILI9341 library.",
  },
  "LM2596 Buck Converter": {
    category: "Power & Displays", icon: "settings",
    displayName: "LM2596 Step-Down Buck Converter",
    desc: "Adjustable DC-DC step-down regulator for powering the ESP32 and sensors from a 12V or 24V supply. More efficient than a linear regulator.",
    voltage: "Input: 4V–40V · Output: 1.5V–37V",
    protocol: "DC Power (adjust via trimmer)",
    tags: ["Step-down", "3A max", "Adjustable", "Efficient"],
    wiring: "Adjust the output voltage using the trimmer potentiometer while measuring with a multimeter before connecting. Set to 5V for the relay board and ESP32 VIN. Maximum continuous current is 3A — use a heat sink for loads above 1.5A.",
  },
};

// Category display metadata
const HW_CATEGORY_META = {
  "Microcontrollers": { icon: "chip",        tKey: "catMicrocontrollers" },
  "Sensors":          { icon: "thermometer", tKey: "catSensors"          },
  "Actuators / Relays":{ icon: "settings",   tKey: "catActuators"        },
  "Power & Displays": { icon: "lightbulb",   tKey: "catPowerDisplays"    },
};

// ── Hardware Browser Tab ──
