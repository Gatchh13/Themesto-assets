import React, { useState, useEffect, useCallback, useRef } from "react";
import { THEMES } from "../context/AppContext";
import { getApiBase, getApiHeaders } from "../hooks/useApiConfig";
import { is3DModel, isImageUrl } from "../utils";
import Icon from "../components/Icon";

// ============================================================
// 🖥️  KioskScreen — landscape display + touch controller
//
// Reads terrarium / animal data from localStorage (written by
// the phone dashboard). Polls ESP32 every 3 s for live sensors.
// All device toggles POST to /api/control — same as the phone.
//
// Pi setup (add to autostart):
//   chromium-browser --kiosk http://localhost:3000/kiosk
// ============================================================

// ── Helpers ─────────────────────────────────────────────────

function fmtTemp(c, unit) {
  if (unit === "F") return `${((c * 9 / 5) + 32).toFixed(1)}°F`;
  return `${typeof c === "number" ? c.toFixed(1) : c}°C`;
}

function readLS(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch { return fallback; }
}

function useNow() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

// ── Avatar ───────────────────────────────────────────────────

function AvatarDisplay({ avatar, name, size }) {
  if (is3DModel(avatar)) {
    return (
      <model-viewer
        src={avatar} auto-rotate disable-zoom
        environment-image="neutral" exposure="1"
        style={{ width: size, height: size, backgroundColor: "transparent" }}
      />
    );
  }
  if (isImageUrl(avatar)) {
    return (
      <img src={avatar} alt={name}
        style={{ width: size, height: size, objectFit: "cover", borderRadius: "0.75rem" }} />
    );
  }
  return <span style={{ fontSize: size * 0.55, lineHeight: 1 }}>{avatar || "🦎"}</span>;
}

// ── Sensor tile (read-only) ──────────────────────────────────

function SensorTile({ icon, label, value, sub, accent, alert }) {
  return (
    <div className="flex flex-col justify-between rounded-2xl p-4 border"
      style={{
        background: alert ? "rgba(239,68,68,0.13)" : "rgba(255,255,255,0.05)",
        borderColor: alert ? "rgba(239,68,68,0.45)" : "rgba(255,255,255,0.10)",
        minHeight: 95,
      }}>
      <div className="flex items-center justify-between mb-1">
        <Icon name={icon} className="w-4 h-4 opacity-50" style={{ color: accent }} />
        {alert && (
          <span className="text-red-400 text-[9px] font-black uppercase tracking-widest">!</span>
        )}
      </div>
      <p className="text-2xl font-light tabular-nums leading-none"
        style={{ color: alert ? "#f87171" : accent }}>
        {value}
      </p>
      <p className="text-[9px] font-bold uppercase tracking-widest opacity-40 mt-1"
        style={{ color: accent }}>{label}</p>
      {sub && (
        <p className="text-[9px] opacity-30 mt-0.5" style={{ color: accent }}>{sub}</p>
      )}
    </div>
  );
}

// ── Device tile (tappable toggle) ────────────────────────────

function DeviceTile({ label, icon, on, disabled, sending, onToggle, accent }) {
  return (
    <button
      onClick={onToggle}
      disabled={disabled || sending}
      className="flex flex-col items-center justify-center gap-2 rounded-2xl border
                 transition-all duration-300 active:scale-95"
      style={{
        background:   on ? "rgba(255,255,255,0.13)" : "rgba(255,255,255,0.04)",
        borderColor:  on ? "rgba(255,255,255,0.28)" : "rgba(255,255,255,0.09)",
        opacity:      disabled ? 0.35 : sending ? 0.6 : 1,
        minHeight:    90,
        padding:      "12px 8px",
        cursor:       disabled ? "not-allowed" : "pointer",
      }}
    >
      <Icon name={icon} className="w-6 h-6"
        style={{ color: on ? accent : "rgba(255,255,255,0.30)" }} />
      <span className="text-[10px] font-bold uppercase tracking-wider leading-tight text-center"
        style={{ color: on ? accent : "rgba(255,255,255,0.30)" }}>
        {label}
      </span>
      <span className="w-1.5 h-1.5 rounded-full"
        style={{ background: on ? "#4ade80" : "rgba(255,255,255,0.15)" }} />
    </button>
  );
}

// ── Preset button ────────────────────────────────────────────

function PresetBtn({ label, icon, onClick, accent, active, disabled }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="flex items-center gap-2 px-4 py-3 rounded-2xl border
                 transition-all duration-200 active:scale-95"
      style={{
        background:  active ? "rgba(255,255,255,0.14)" : "rgba(255,255,255,0.05)",
        borderColor: active ? "rgba(255,255,255,0.28)" : "rgba(255,255,255,0.10)",
        opacity:     disabled ? 0.4 : 1,
        cursor:      disabled ? "not-allowed" : "pointer",
      }}
    >
      <Icon name={icon} className="w-4 h-4" style={{ color: accent }} />
      <span className="text-xs font-bold uppercase tracking-widest"
        style={{ color: accent }}>{label}</span>
    </button>
  );
}

// ── Main ─────────────────────────────────────────────────────

export default function KioskScreen() {
  // ── Read app state from localStorage ──────────────────────
  const themeIndex    = readLS("themestosThemeIdx", 1);
  const theme         = THEMES[themeIndex] ?? THEMES[1];
  const prefs         = readLS("themestosPrefs", {});
  const tempUnit      = prefs.tempUnit   || "C";
  const weightUnit    = prefs.weightUnit || "g";

  const terrariums    = readLS("themestosTermariums", []);
  // Which terrarium this screen shows: ?t=<id> in the URL (one kiosk per tank),
  // otherwise the first terrarium.
  const urlTer        = new URLSearchParams(window.location.search).get("t");
  const activeTer     = terrariums.find(t => t.id === urlTer) || terrariums[0] || {};
  const activeId      = activeTer.id || urlTer || "default";
  const enclosureName = activeTer.name || "Enclosure";

  const animal     = readLS(`themestosAnimal-${activeId}`,
    { name: "", species: "", avatar: "🦎", weight: "", hatchDate: "" });
  const thresholds = readLS(`themestosThresholds-${activeId}`,
    { tempHigh: 28, tempLow: 20, humHigh: 90, humLow: 55 });

  const DEFAULT_DEVICES  = { mister:true, heat:true, uv:true, led:true, waterPump:false, airPump:false };
  const connectedDevices = { ...DEFAULT_DEVICES, ...(activeTer.connectedDevices || {}) };
  const accent = theme.accent;

  // ── Sensor + control state ─────────────────────────────────
  const [sensors, setSensors] = useState({
    tempWarm:null, tempCool:null, humidity:null,
    uvIndex:null, soilMoisture:null, waterLevel:null, pH:null,
  });
  const [controls, setControls] = useState({
    misterOn:false, heatOn:false, uvOn:false,
    ledOn:false, waterPumpOn:false, airPumpOn:false,
  });
  const [isStale,   setIsStale]   = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [sending,   setSending]   = useState({});

  // Quick-mist countdown
  const [mistCountdown, setMistCountdown] = useState(null);
  const mistRef = useRef(null);

  // ── Poll ESP32 every 3 s ───────────────────────────────────
  const fetchState = useCallback(async () => {
    try {
      const res = await fetch(`${getApiBase(activeId)}/state`, { headers: getApiHeaders(activeId) });
      if (!res.ok) throw new Error();
      const data = await res.json();
      const s = data.sensors;
      setSensors({
        tempWarm:     s.temperature     ?? s.tempWarm         ?? null,
        tempCool:     s.tempCool        ?? s.temperatureCool  ?? null,
        humidity:     s.humidity        ?? null,
        uvIndex:      s.uvIndex         ?? null,
        soilMoisture: s.soilMoisture    ?? null,
        waterLevel:   s.waterLevel      ?? null,
        pH:           s.pH              ?? null,
      });
      setControls(c => ({ ...c, ...(data.controls || {}) }));
      setIsStale(data.sensorHealth?.isStale || false);
      setIsLoading(false);
    } catch {
      setIsLoading(false);
      setIsStale(true);
    }
  }, []);

  useEffect(() => {
    fetchState();
    const id = setInterval(fetchState, 3000);
    return () => clearInterval(id);
  }, [fetchState]);

  // ── Send command to ESP32 ──────────────────────────────────
  const sendCommand = useCallback(async (device, state) => {
    try {
      const res = await fetch(`${getApiBase(activeId)}/control`, {
        method: "POST",
        headers: getApiHeaders(activeId),
        body: JSON.stringify({ device, state }),
      });
      if (!res.ok) throw new Error();
    } catch {
      fetchState(); // revert optimistic update on failure
    }
  }, [fetchState]);

  // ── Toggle a device ────────────────────────────────────────
  const toggleDevice = useCallback(async (ctrlKey) => {
    if (isStale) return;
    const next = !controls[ctrlKey];
    setControls(c => ({ ...c, [ctrlKey]: next }));         // optimistic
    setSending(s => ({ ...s, [ctrlKey]: true }));
    await sendCommand(ctrlKey, next);
    setSending(s => ({ ...s, [ctrlKey]: false }));
  }, [controls, isStale, sendCommand]);

  // ── Presets ────────────────────────────────────────────────
  const applyPreset = useCallback(async (preset) => {
    if (isStale) return;
    const MAP = {
      day:   { uvOn:true,  misterOn:false, heatOn:true,  ledOn:true  },
      night: { uvOn:false, misterOn:false, heatOn:false, ledOn:false },
    };
    const patch = MAP[preset];
    if (!patch) return;
    setControls(c => ({ ...c, ...patch }));
    await Promise.all(Object.entries(patch).map(([d, s]) => sendCommand(d, s)));
  }, [isStale, sendCommand]);

  // ── Quick mist (5 s pulse) ─────────────────────────────────
  const quickMist = useCallback(async () => {
    if (isStale || mistCountdown !== null) return;
    setControls(c => ({ ...c, misterOn: true }));
    await sendCommand("misterOn", true);
    let remaining = 5;
    setMistCountdown(remaining);
    clearInterval(mistRef.current);
    mistRef.current = setInterval(async () => {
      remaining -= 1;
      setMistCountdown(remaining > 0 ? remaining : null);
      if (remaining <= 0) {
        clearInterval(mistRef.current);
        setControls(c => ({ ...c, misterOn: false }));
        await sendCommand("misterOn", false);
      }
    }, 1000);
  }, [isStale, mistCountdown, sendCommand]);

  useEffect(() => () => clearInterval(mistRef.current), []);

  // ── Clock ──────────────────────────────────────────────────
  const now     = useNow();
  const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const dateStr = now.toLocaleDateString([],
    { weekday: "long", month: "long", day: "numeric" });

  // ── Age label ──────────────────────────────────────────────
  const ageLabel = (() => {
    if (!animal.hatchDate) return null;
    const birth = new Date(animal.hatchDate);
    if (isNaN(birth)) return null;
    const n = new Date();
    let y = n.getFullYear() - birth.getFullYear();
    let m = n.getMonth()    - birth.getMonth();
    if (m < 0) { y--; m += 12; }
    return y > 0 ? `${y}y ${m}m` : `${m}mo`;
  })();

  // ── Alert flags ────────────────────────────────────────────
  const tw = sensors.tempWarm;
  const hm = sensors.humidity;
  const tempAlert = tw !== null && (tw > thresholds.tempHigh || tw < thresholds.tempLow);
  const humAlert  = hm !== null && (hm > thresholds.humHigh  || hm < thresholds.humLow);

  // ── Device definitions (filtered by connectedDevices) ──────
  const DEVICES = [
    { key:"mister",    ctrlKey:"misterOn",    label:"Mister",  icon:"droplet"   },
    { key:"heat",      ctrlKey:"heatOn",      label:"Heat",    icon:"flame"     },
    { key:"uv",        ctrlKey:"uvOn",        label:"UV",      icon:"sun"       },
    { key:"led",       ctrlKey:"ledOn",       label:"LED",     icon:"lightbulb" },
    { key:"waterPump", ctrlKey:"waterPumpOn", label:"Pump",    icon:"waves"     },
    { key:"airPump",   ctrlKey:"airPumpOn",   label:"Air",     icon:"wind"      },
  ].filter(d => connectedDevices[d.key]);

  // Preset active state
  const isDayMode   =  controls.uvOn && controls.heatOn  && controls.ledOn;
  const isNightMode = !controls.uvOn && !controls.heatOn && !controls.ledOn;

  // Sensor display shorthand
  const sv = (val, suffix = "") => val !== null ? `${val}${suffix}` : "--";
  const gradient = tw !== null && sensors.tempCool !== null
    ? `${(tw - sensors.tempCool).toFixed(1)}°` : "--";

  // ── Render ─────────────────────────────────────────────────
  return (
    <div
      className={`${theme.bg} min-h-screen w-screen overflow-hidden relative`}
      style={{ fontFamily: "'Inter', sans-serif" }}
    >
      {/* Ambient glow */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-40 -left-40 w-[500px] h-[500px] rounded-full blur-3xl opacity-[0.07]"
          style={{ background: accent }} />
        <div className="absolute -bottom-40 -right-40 w-[500px] h-[500px] rounded-full blur-3xl opacity-[0.07]"
          style={{ background: accent }} />
      </div>

      {/* Offline banner */}
      {isStale && !isLoading && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-50
          flex items-center gap-2 px-4 py-2 rounded-full
          bg-red-900/70 border border-red-500/60 backdrop-blur-md">
          <Icon name="alert" className="w-4 h-4 text-red-300" />
          <span className="text-red-200 text-[11px] font-bold uppercase tracking-widest">
            Sensor Offline — Fail-Safe Active
          </span>
        </div>
      )}

      {/* ════════════════════════════════════════════════════
          3-COLUMN LAYOUT
          Left  : animal identity + clock
          Centre: big readings + device controls + presets
          Right : secondary sensor grid
          ════════════════════════════════════════════════════ */}
      <div
        className="relative z-10 h-screen grid gap-5 p-6"
        style={{ gridTemplateColumns: "250px 1fr 240px" }}
      >

        {/* ══ LEFT COLUMN ══ */}
        <div className="flex flex-col gap-4 min-h-0">

          {/* Clock + enclosure name */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest opacity-35 mb-0.5"
              style={{ color: accent }}>{dateStr}</p>
            <p className="font-light tabular-nums leading-none"
              style={{ fontSize: "2.8rem", color: accent, letterSpacing: "-0.03em" }}>
              {timeStr}
            </p>
            <p className="font-bold mt-1 truncate"
              style={{ fontSize: "1.05rem", color: accent }}>{enclosureName}</p>
          </div>

          {/* Animal card — NO overflow-hidden so model-viewer renders freely */}
          <div
            className="flex-1 flex flex-col items-center justify-center rounded-3xl border gap-3"
            style={{
              background:   "rgba(255,255,255,0.04)",
              borderColor:  "rgba(255,255,255,0.09)",
              minHeight: 0,
            }}
          >
            <div style={{ width: 150, height: 150, display: "flex",
              alignItems: "center", justifyContent: "center" }}>
              <AvatarDisplay avatar={animal.avatar} name={animal.name} size={140} />
            </div>
            <div className="text-center px-3 pb-3">
              <h2 className="font-bold text-xl leading-tight"
                style={{ color: accent }}>{animal.name || "—"}</h2>
              {animal.species && (
                <p className="text-[10px] italic opacity-40 mt-0.5 leading-snug"
                  style={{ color: accent }}>{animal.species}</p>
              )}
              <div className="flex flex-wrap justify-center gap-1.5 mt-2">
                {animal.weight && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full border border-white/10"
                    style={{ background: "rgba(255,255,255,0.07)", color: accent }}>
                    ⚖ {animal.weight}{weightUnit}
                  </span>
                )}
                {ageLabel && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full border border-white/10"
                    style={{ background: "rgba(255,255,255,0.07)", color: accent }}>
                    🎂 {ageLabel}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Live status */}
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full flex-shrink-0"
              style={{ background: isStale ? "#f87171" : "#4ade80" }} />
            <p className="text-[9px] font-bold uppercase tracking-widest opacity-35"
              style={{ color: accent }}>
              {isLoading ? "Connecting…" : isStale ? "Sensor offline" : `Live · ${timeStr}`}
            </p>
          </div>
        </div>

        {/* ══ CENTRE COLUMN ══ */}
        <div className="flex flex-col gap-4 min-h-0">

          {/* Hero readings */}
          <div className="grid grid-cols-3 gap-3">
            <div className="flex flex-col justify-center rounded-3xl border px-5 py-4"
              style={{
                background:  tempAlert ? "rgba(239,68,68,0.13)" : "rgba(255,255,255,0.06)",
                borderColor: tempAlert ? "rgba(239,68,68,0.45)" : "rgba(255,255,255,0.11)",
              }}>
              <p className="font-light tabular-nums leading-none"
                style={{ fontSize: "3rem", letterSpacing: "-0.04em",
                  color: tempAlert ? "#f87171" : accent }}>
                {tw !== null ? fmtTemp(tw, tempUnit) : "--"}
              </p>
              <p className="text-[9px] font-bold uppercase tracking-widest opacity-40 mt-1"
                style={{ color: accent }}>Warm Side</p>
            </div>

            <div className="flex flex-col justify-center rounded-3xl border px-5 py-4"
              style={{
                background:  humAlert ? "rgba(239,68,68,0.13)" : "rgba(255,255,255,0.06)",
                borderColor: humAlert ? "rgba(239,68,68,0.45)" : "rgba(255,255,255,0.11)",
              }}>
              <p className="font-light tabular-nums leading-none"
                style={{ fontSize: "3rem", letterSpacing: "-0.04em",
                  color: humAlert ? "#f87171" : accent }}>
                {hm !== null ? `${hm}%` : "--"}
              </p>
              <p className="text-[9px] font-bold uppercase tracking-widest opacity-40 mt-1"
                style={{ color: accent }}>Humidity</p>
            </div>

            <div className="flex flex-col justify-center rounded-3xl border px-5 py-4"
              style={{ background: "rgba(255,255,255,0.05)", borderColor: "rgba(255,255,255,0.10)" }}>
              <p className="font-light tabular-nums leading-none"
                style={{ fontSize: "3rem", letterSpacing: "-0.04em", color: accent }}>
                {sensors.tempCool !== null ? fmtTemp(sensors.tempCool, tempUnit) : "--"}
              </p>
              <p className="text-[9px] font-bold uppercase tracking-widest opacity-40 mt-1"
                style={{ color: accent }}>Cool Side</p>
            </div>
          </div>

          {/* Device control tiles */}
          <div>
            <p className="text-[9px] font-bold uppercase tracking-widest opacity-35 mb-2"
              style={{ color: accent }}>Device Control</p>
            <div className="grid gap-2"
              style={{ gridTemplateColumns: `repeat(${Math.min(DEVICES.length, 4)}, 1fr)` }}>
              {DEVICES.map(d => (
                <DeviceTile
                  key={d.key}
                  label={d.key === "mister" && mistCountdown !== null
                    ? `${mistCountdown}s` : d.label}
                  icon={d.icon}
                  on={!!controls[d.ctrlKey]}
                  disabled={isStale}
                  sending={!!sending[d.ctrlKey]}
                  onToggle={() => toggleDevice(d.ctrlKey)}
                  accent={accent}
                />
              ))}
            </div>
          </div>

          {/* Preset + quick-mist */}
          <div>
            <p className="text-[9px] font-bold uppercase tracking-widest opacity-35 mb-2"
              style={{ color: accent }}>Quick Actions</p>
            <div className="flex gap-2 flex-wrap">
              <PresetBtn label="Day Mode"   icon="sun"     active={isDayMode}
                onClick={() => applyPreset("day")}   accent={accent} disabled={isStale} />
              <PresetBtn label="Night Mode" icon="moon"    active={isNightMode}
                onClick={() => applyPreset("night")} accent={accent} disabled={isStale} />
              {connectedDevices.mister && (
                <PresetBtn
                  label={mistCountdown !== null ? `Misting… ${mistCountdown}s` : "Quick Mist"}
                  icon="droplet"
                  active={mistCountdown !== null}
                  onClick={quickMist}
                  accent={accent}
                  disabled={isStale}
                />
              )}
            </div>
          </div>
        </div>

        {/* ══ RIGHT COLUMN: secondary sensors ══ */}
        <div className="flex flex-col gap-3 min-h-0">
          <p className="text-[9px] font-bold uppercase tracking-widest opacity-35"
            style={{ color: accent }}>Sensors</p>
          <div className="grid grid-cols-2 gap-2">
            <SensorTile icon="sun"         label="UV Index"
              value={sv(sensors.uvIndex)}  sub="0–2 ideal"
              accent={accent} />
            <SensorTile icon="leaf"        label="Soil"
              value={sv(sensors.soilMoisture, "%")}
              accent={accent} />
            <SensorTile icon="waves"       label="Water"
              value={sv(sensors.waterLevel, "%")}
              accent={accent} />
            <SensorTile icon="flask"       label="pH"
              value={sv(sensors.pH)}  sub="6.5–7.5"
              accent={accent} />
            <SensorTile icon="thermometer" label="Gradient"
              value={gradient}  sub="warm–cool Δ"
              accent={accent} />
            <SensorTile icon="trendUp"     label="UV Trend"
              value={sv(sensors.uvIndex)}
              accent={accent} />
          </div>
        </div>

      </div>
    </div>
  );
}
