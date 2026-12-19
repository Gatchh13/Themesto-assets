# Themesto Hub (Raspberry Pi)

The hub is the centre of the setup:

```
 phone ─┐
        ├──>  Raspberry Pi hub (port 8080) ──>  ESP32 (one per terrarium)
 kiosk ─┘     app + shared data + rules
```

- Serves the Themesto app to every device on your home network.
- Keeps one shared copy of all data (profiles, Gaspar's logs, settings) in `data/store.json`.
- Relays app requests to each terrarium's ESP32 and adds the API key.
- Runs the sensor-trigger rules from the Automations tab, even with no phone open.

Login state and which terrarium a screen is showing stay per device.

---

## Try it on your laptop first (no hardware)

From your Themesto project folder:

```bash
npm run build                    # builds the app into ./build
cd hub && npm install && npm start
```

In a second terminal, start the mock ESP32:

```bash
node mock-esp32-server.js
```

Open `http://localhost:8080` and log in. In App Preferences, tap the cog next to the terrarium and set its ESP32 address to `localhost:3001`. Open `http://localhost:8080/kiosk` in another browser: it shows the same terrarium.

**Important:** if your `package.json` has a `"homepage"` line pointing at GitHub Pages, delete it (or set it to `"."`). Otherwise the built app looks for its files in the wrong place.

---

## Set up the Raspberry Pi

1. Flash **Raspberry Pi OS (64-bit, with desktop)** with Raspberry Pi Imager. In the imager settings set:
   - hostname `themesto`
   - your Wi-Fi
   - enable SSH
2. SSH in: `ssh pi@themesto.local`
3. Install Node.js:
   ```bash
   sudo apt update && sudo apt install -y nodejs npm
   node -v        # needs 18 or newer
   ```
4. Copy your project's `build` folder and the `hub` folder to `/home/pi/themesto/` (same layout as on your laptop), then:
   ```bash
   cd ~/themesto/hub && npm install
   ```
5. Start the hub automatically on boot:
   ```bash
   sudo tee /etc/systemd/system/themesto-hub.service > /dev/null << 'EOF'
   [Unit]
   Description=Themesto hub
   After=network-online.target
   Wants=network-online.target

   [Service]
   WorkingDirectory=/home/pi/themesto/hub
   ExecStart=/usr/bin/node server.js
   Restart=always
   User=pi

   [Install]
   WantedBy=multi-user.target
   EOF
   sudo systemctl enable --now themesto-hub
   ```
6. Check it: open `http://themesto.local:8080` on your phone (same Wi-Fi).

### Phone

Open `http://themesto.local:8080` and use **Add to Home Screen**. It runs over plain HTTP on your own network, so it opens as a home-screen shortcut rather than an offline-capable app. That's fine, since it needs the Pi to do anything anyway.

### Kiosk screen on the Pi

Find the terrarium's id with `curl -s localhost:8080/hub/kv | grep -o '"id":"[^"]*"'`. The first one is `default`. Then:

```bash
mkdir -p ~/.config/autostart
cat > ~/.config/autostart/themesto-kiosk.desktop << 'EOF'
[Desktop Entry]
Type=Application
Name=Themesto Kiosk
Exec=chromium-browser --kiosk --noerrdialogs --disable-infobars http://localhost:8080/kiosk?t=default
EOF
```

With more tanks, each kiosk uses its own `?t=<id>`.

---

## Back up Gaspar's data

Everything lives in `~/themesto/hub/data/store.json`, and the previous run is kept as `store.backup.json`. Copy it off the Pi now and then:

```bash
scp pi@themesto.local:themesto/hub/data/store.json ~/themesto-backup.json
```

## Safety note

The hub has no login. Keep it on your home network and never port-forward it to the internet. For access away from home, use something like Tailscale, which we can set up later.

The hub runs your sensor rules, but the **safety limits live in the ESP32 firmware** (heat cut-off, maximum mister time, sensor-failure fail-safe). That way Gaspar stays safe even if the Pi is off. That's the next step.
