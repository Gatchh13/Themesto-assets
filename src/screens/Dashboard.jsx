import React, { useState, useEffect, useCallback, useRef } from "react";
import { AppContext, useApp, THEMES } from "../context/AppContext";
import { T } from "../i18n/translations";
import { useLocalStorage } from "../hooks/useLocalStorage";
import { useTerrariumStorage } from "../hooks/useTerrariumStorage";
import { getApiBase, getApiHeaders } from "../hooks/useApiConfig";
import Icon from "../components/Icon";
import { GlassCard, ErrorToast } from "../components/ui";
import HomeTab from "../views/HomeTab";
import EcosystemTab from "../views/EcosystemTab";
import TerrariumsTab from "../views/TerrariumsTab";
import TerrariumDetailTab from "../views/TerrariumDetailTab";
import PlaytimeTab from "../views/PlaytimeTab";
import ControlsTab from "../views/ControlsTab";
import MeasurementsTab from "../views/MeasurementsTab";
import AutomationsTab from "../views/AutomationsTab";
import AlertsTab from "../views/AlertsTab";
import SpeciesTab from "../views/SpeciesTab";
import HardwareBrowserTab from "../views/HardwareBrowserTab";
import ProfileTab from "../views/ProfileTab";
import EditAccountTab from "../views/EditAccountTab";
import AppPrefsTab from "../views/AppPrefsTab";

// Tab IDs shown in the enclosure pill bar (order matters)
const ENCLOSURE_TABS = ["Home", "Terrarium", "Playtime", "Ecosystem", "Controls", "Measurements", "Automations", "Alerts"];

// ── Per-terrarium seed data (defined outside Dashboard so they're stable references) ──
const DEFAULT_CHECKLIST = [
  { id:1, text:"cleanGlass",   done:false, isCustom:false },
  { id:2, text:"refillMister", done:false, isCustom:false },
  { id:3, text:"checkIsopods", done:true,  isCustom:false },
];
const DEFAULT_PLANTS = [
  { id:1, name:"Golden Pothos", species:"Epipremnum aureum", date:"2023-09-01" },
  { id:2, name:"Bromeliad",     species:"Neoregelia",        date:"2023-09-15" },
];
const DEFAULT_COLONIES = [
  { id:1, name:"Springtails (Collembola)", count:"~200", date:"2023-09-01" },
  { id:2, name:"Dwarf White Isopods",      count:"~50",  date:"2023-09-15" },
];
const DEFAULT_SUBSTRATE = [
  { id:1, name:"Drainage (Leca/Gravel)", depth:"5",  pct:"" },
  { id:2, name:"ABG Mix",                depth:"10", pct:"60" },
  { id:3, name:"Sphagnum Moss (top)",    depth:"2",  pct:"20" },
];
const DEFAULT_HARDWARE = [
  { id:1, title:"ESP32 DevKit C",        desc:"Logic brain. Low-power SoC with integrated Wi-Fi and Bluetooth.",              tags:"3.3V Logic, 2.4GHz WLAN, 38-pin" },
  { id:2, title:"DHT22 (AM2302)",         desc:"High-accuracy digital temperature and humidity sensor.",                        tags:"-40–80°C, 0–100% RH, ±0.5°C" },
  { id:3, title:"DS18B20 Probe",          desc:"Waterproof substrate temperature probe using the 1-Wire protocol.",             tags:"Waterproof, 1-Wire, ±0.5°C" },
  { id:4, title:"VEML6075 UV Sensor",     desc:"Measures UVA and UVB independently. Useful for tracking bulb degradation.",    tags:"UVA + UVB, I2C, UV Index" },
  { id:5, title:"4-Ch Relay Module",      desc:"Opto-isolated switches for mains-voltage appliances.",                         tags:"10A 250VAC, Opto-isolated, Active LOW" },
  { id:6, title:"ILI9341 2.8\" TFT",     desc:"Touchscreen display for standalone local control without WiFi.",               tags:"320×240px, SPI, XPT2046 touch" },
  { id:7, title:"Capacitive Soil Sensor", desc:"Measures substrate moisture without corrosion. Use the v1.2 version.",         tags:"Analog out, Anti-corrosion, v1.2" },
];
const DEFAULT_ANIMAL_EMPTY = { name:"", species:"", weight:"", hatchDate:"", avatar:"🦎" };
const DEFAULT_ANIMAL_GASPAR = { name:"Gaspar", species:"Crested Gecko (Correlophus ciliatus)", weight:"42", hatchDate:"2022-08-15", avatar:"🦎" };

function Dashboard({ themeIndex, setThemeIndex, lang, setLang, onLogout, user, setUser }) {
  // ── Two-layer routing ──
  const [layer,        setLayer]        = useState("hub");       // "hub" | "enclosure"
  const [enclosureTab, setEnclosureTab] = useState("Home");      // active pill tab inside enclosure

  // Compatibility shim — components call setTab(name); route to the right layer
  const setTab = (name) => {
    if (name === "Hub") { setLayer("hub"); return; }
    // Sub-menu screens that live inside the enclosure layer
    const enclosureScreens = ["Home","Playtime","Ecosystem","Controls","Measurements","Automations","Alerts","TerrariumDetail","Profile","EditAccount","AppPrefs","SpeciesProfiles","HardwareCatalog"];
    if (enclosureScreens.includes(name)) { setEnclosureTab(name); setLayer("enclosure"); return; }
    setEnclosureTab(name);
  };

  // Guard: clamp to valid index in case localStorage has a stale/invalid value
  const theme = THEMES[themeIndex] ?? THEMES[1];
  const t  = k => T[lang][k] || k;
  const tT = id => T[lang][`${id.toLowerCase()}-tab`] || id;

  // ── Sensor readings ── all fields start at sensible defaults, get overwritten by API
  const [isStale,   setIsStale]   = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [sensors, setSensors] = useState({
    tempWarm:     null,   // null = no reading (shown as "--"), never a made-up number
    tempCool:     null,
    humidity:     null,
    uvIndex:      null,
    soilMoisture: null,
    waterLevel:   null,
    pH:           null,
  });

  // ── Controls ──
  const [controls,  setControls]  = useState({ uvOn: true, misterOn: false, heatOn: true, ledOn: true, waterPumpOn: false, airPumpOn: false });
  const [modes,     setModes]     = useState({ mister:"Auto", heat:"Auto", uv:"Scheduled", led:"Scheduled", waterPump:"Manual", airPump:"Manual" });
  const [targetTemp,         setTargetTemp]         = useState(24.0);
  const [targetHumidity,     setTargetHumidity]     = useState(75);
  const [targetSoilMoisture, setTargetSoilMoisture] = useState(60);
  const [uvIntensity,        setUvIntensity]        = useState(60);
  const [ledBrightness,      setLedBrightness]      = useState(75);

  // ── Schedules — loaded from backend on mount, saved on every change ──
  const [sunriseTime, setSunriseTime]     = useState("06:30");
  const [sunsetTime,  setSunsetTime]      = useState("19:00");
  const [uvOnTime,    setUvOnTime]        = useState("07:00");
  const [uvOffTime,   setUvOffTime]       = useState("19:00");
  const [misterOnTime,  setMisterOnTime]  = useState("08:00");
  const [misterOffTime, setMisterOffTime] = useState("08:05");
  const [heatOnTime,  setHeatOnTime]      = useState("06:30");
  const [heatOffTime, setHeatOffTime]     = useState("20:00");
  const [scheduleLoaded, setScheduleLoaded] = useState(false);

  // Persist any schedule change back to the backend (debounced 800ms)
  const schedSaveRef = useRef(null);
  const pushSchedule = useCallback((patch) => {
    clearTimeout(schedSaveRef.current);
    schedSaveRef.current = setTimeout(() => {
      fetch(`${getApiBase()}/schedule`, {
        method: "POST", headers: getApiHeaders(), body: JSON.stringify(patch),
      }).catch(() => {}); // best-effort — no visible error for schedule saves
    }, 800);
  }, []);

  // ── Multiple terrariums — must be declared first so activeTerrariumId is available ──
  const DEFAULT_DEVICES = { mister: true, heat: true, uv: true, led: true, waterPump: false, airPump: false };

  const [terrariums, setTerrariums] = useLocalStorage("themestosTermariums", [
    { id: "default", name: "Crestie Haven", ip: "", apiKey: "", length: "", width: "", height: "", enclosureType: "terrarium", connectedDevices: { ...DEFAULT_DEVICES } },
  ]);
  const [activeTerrariumId, setActiveTerrariumId] = useLocalStorage("themestosActiveT", "default");

  // Fetch saved schedule from backend — re-runs whenever the active terrarium changes
  useEffect(() => {
    // Reset to defaults immediately so we don't show stale times from the old terrarium
    setSunriseTime("06:30"); setSunsetTime("19:00");
    setUvOnTime("07:00");    setUvOffTime("19:00");
    setMisterOnTime("08:00"); setMisterOffTime("08:05");
    setHeatOnTime("06:30");  setHeatOffTime("20:00");
    setScheduleLoaded(false);

    fetch(`${getApiBase()}/schedule`, { headers: getApiHeaders() })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (!data) return;
        if (data.uv)     { setUvOnTime(data.uv.on);         setUvOffTime(data.uv.off); }
        if (data.mister) { setMisterOnTime(data.mister.on); setMisterOffTime(data.mister.off); }
        if (data.heat)   { setHeatOnTime(data.heat.on);     setHeatOffTime(data.heat.off); }
        setScheduleLoaded(true);
      })
      .catch(() => setScheduleLoaded(true)); // offline fallback — use defaults
  }, [activeTerrariumId]); // re-fetch when switching terrariums

  const addTerrarium = (name, dims = {}) => {
    const id = `t-${Date.now()}`;
    setTerrariums(p => [...p, { id, name, ip: "", apiKey: "", length: dims.length || "", width: dims.width || "", height: dims.height || "", enclosureType: dims.enclosureType || "terrarium", connectedDevices: { ...DEFAULT_DEVICES } }]);
    setActiveTerrariumId(id);
  };
  const updateTerrarium = (id, patch) => {
    setTerrariums(p => p.map(t => t.id === id ? { ...t, ...patch } : t));
  };
  const deleteTerrarium = useCallback((id) => {
    // Clear all per-terrarium localStorage keys for this ID
    const perTerrariumKeys = ["themestosAnimal","themestosFeedings","themestosChecklist","themestosPlants","themestosColonies","themestosSubstrate","themestosWeights","themestosShedding","themestosHealth","themestosHistory","themestosThresholds","themestosHardware","themestosAutomations","themestosConsumables"];
    perTerrariumKeys.forEach(k => { try { localStorage.removeItem(`${k}-${id}`); } catch {} });
    setTerrariums(p => {
      const next = p.filter(t => t.id !== id);
      // If we deleted the active one, switch to the first remaining
      if (activeTerrariumId === id && next.length > 0) setActiveTerrariumId(next[0].id);
      return next;
    });
  }, [activeTerrariumId, setActiveTerrariumId, setTerrariums]);

  // ── Per-terrarium animal / care data ──
  const todayStr = new Date().toISOString().split("T")[0];
  const isDefaultTer = activeTerrariumId === "default";

  const [hardware,        setHardware]       = useTerrariumStorage("themestosHardware",   isDefaultTer ? DEFAULT_HARDWARE         : [], activeTerrariumId);
  const [animal,          setAnimal]         = useTerrariumStorage("themestosAnimal",      isDefaultTer ? DEFAULT_ANIMAL_GASPAR    : DEFAULT_ANIMAL_EMPTY, activeTerrariumId);
  const [feedings,        setFeedings]       = useTerrariumStorage("themestosFeedings",    isDefaultTer ? [{ date: todayStr, food:"Pangea Fig & Insect" }] : [], activeTerrariumId);
  const [checklist,       setChecklist]      = useTerrariumStorage("themestosChecklist",   isDefaultTer ? DEFAULT_CHECKLIST        : [], activeTerrariumId);
  const [plants,          setPlants]         = useTerrariumStorage("themestosPlants",      isDefaultTer ? DEFAULT_PLANTS           : [], activeTerrariumId);
  const [colonies,        setColonies]       = useTerrariumStorage("themestosColonies",    isDefaultTer ? DEFAULT_COLONIES         : [], activeTerrariumId);
  const [substrateLayers, setSubstrateLayers]= useTerrariumStorage("themestosSubstrate",   isDefaultTer ? DEFAULT_SUBSTRATE        : [], activeTerrariumId);
  const [weightHistory,   setWeightHistory]  = useTerrariumStorage("themestosWeights",   [], activeTerrariumId);
  const [sheddingLog,     setSheddingLog]    = useTerrariumStorage("themestosShedding",  [], activeTerrariumId);
  const [healthNotes,     setHealthNotes]    = useTerrariumStorage("themestosHealth",    [], activeTerrariumId);
  const [sensorHistory,   setSensorHistory]  = useTerrariumStorage("themestosHistory",     [], activeTerrariumId);
  const [thresholds,      setThresholds]     = useTerrariumStorage("themestosThresholds",  { tempHigh:28, tempLow:20, humHigh:90, humLow:55 }, activeTerrariumId);
  const [automations,     setAutomations]    = useTerrariumStorage("themestosAutomations",  [], activeTerrariumId);
  const [consumables,     setConsumables]    = useTerrariumStorage("themestosConsumables",  [], activeTerrariumId);

  const [isEditingAnimal, setIsEditingAnimal] = useState(false);
  const [selectedDate,    setSelectedDate]    = useState(todayStr);
  const [newTaskText,     setNewTaskText]     = useState("");
  const [calendarMonth,   setCalendarMonth]   = useState(() => { const d = new Date(); return { year:d.getFullYear(), month:d.getMonth() }; });
  const prevMonth = () => setCalendarMonth(({ year, month }) => month === 0  ? { year:year-1, month:11 } : { year, month:month-1 });
  const nextMonth = () => setCalendarMonth(({ year, month }) => month === 11 ? { year:year+1, month:0  } : { year, month:month+1 });

  const [isAddingPlant,   setIsAddingPlant]   = useState(false);
  const [newPlant,        setNewPlant]        = useState({ name:"", species:"", date:todayStr });
  const [isAddingColony,  setIsAddingColony]  = useState(false);
  const [newColony,       setNewColony]       = useState({ name:"", count:"", date:todayStr });
  const [isAddingLayer,   setIsAddingLayer]   = useState(false);
  const [newLayer,        setNewLayer]        = useState({ name:"", depth:"", pct:"" });

  const deletePlant    = id => setPlants(p => p.filter(x => x.id !== id));
  const deleteColony   = id => setColonies(p => p.filter(x => x.id !== id));
  const deleteLayer    = id => setSubstrateLayers(p => p.filter(x => x.id !== id));
  const handleAddPlant = e  => { e.preventDefault(); if (newPlant.name)        { setPlants(p => [...p, { id:Date.now(), ...newPlant }]);          setNewPlant({ name:"", species:"", date:todayStr }); setIsAddingPlant(false); } };
  const handleAddColony= e  => { e.preventDefault(); if (newColony.name.trim()){ setColonies(p => [...p, { id:Date.now(), ...newColony }]);       setNewColony({ name:"", count:"", date:todayStr }); setIsAddingColony(false); } };
  const handleAddLayer = e  => { e.preventDefault(); if (newLayer.name.trim()) { setSubstrateLayers(p => [...p, { id:Date.now(), ...newLayer }]); setNewLayer({ name:"", depth:"", pct:"" });         setIsAddingLayer(false); } };

  const addWeightEntry = useCallback(grams => {
    setWeightHistory(p => [...p, { ts: Date.now(), grams }]);
  }, [setWeightHistory]);
  const addShed = useCallback((date, notes) => {
    setSheddingLog(p => [{ id: Date.now(), date, notes }, ...p]);
  }, [setSheddingLog]);
  const deleteShed = useCallback(id => {
    setSheddingLog(p => p.filter(s => s.id !== id));
  }, [setSheddingLog]);
  const addHealthNote = useCallback(text => {
    setHealthNotes(p => [{ id: Date.now(), ts: Date.now(), text }, ...p]);
  }, [setHealthNotes]);
  const deleteHealthNote = useCallback(id => {
    setHealthNotes(p => p.filter(n => n.id !== id));
  }, [setHealthNotes]);

  // Wipe the animal profile and all its associated data for this terrarium
  const deleteAnimalProfile = useCallback(() => {
    setAnimal({ name: "", species: "", weight: "", hatchDate: "" });
    setFeedings([]);
    setWeightHistory([]);
    setSheddingLog([]);
    setHealthNotes([]);
    setChecklist(DEFAULT_CHECKLIST);
  }, [setAnimal, setFeedings, setWeightHistory, setSheddingLog, setHealthNotes, setChecklist]);

  // ── Auto theme (day/night) ──
  const [autoTheme,      setAutoTheme]      = useLocalStorage("themestosAutoTheme",   false);
  const [lightThemeIdx,  setLightThemeIdx]  = useLocalStorage("themestosLightTheme",  2); // birch
  const [darkThemeIdx,   setDarkThemeIdx]   = useLocalStorage("themestosNightTheme",  0); // charcoal

  // Apply auto-theme: check every minute, switch at 7am / 7pm
  useEffect(() => {
    if (!autoTheme) return;
    const apply = () => {
      const h = new Date().getHours();
      setThemeIndex(h >= 7 && h < 19 ? lightThemeIdx : darkThemeIdx);
    };
    apply();
    const id = setInterval(apply, 60000);
    return () => clearInterval(id);
  }, [autoTheme, lightThemeIdx, darkThemeIdx, setThemeIndex]);

  const [chartTimeRange, setChartTimeRange] = useState("Week");

  const appendHistory = useCallback((temp, hum, soil) => {
    setSensorHistory(prev => {
      const now = new Date();
      const entry = { ts:now.getTime(), label:`${now.getHours()}:${String(now.getMinutes()).padStart(2,"0")}`, temp:parseFloat(temp.toFixed(1)), hum:Math.round(hum), soil: soil == null ? null : Math.round(soil) };
      return [...prev, entry].slice(-168); // 7-day ring-buffer
    });
  }, [setSensorHistory]);

  const buildChartData = useCallback((field, range) => {
    if (sensorHistory.length < 2) return [];
    const cutoffs = { Day:86400000, Week:604800000, Month:2592000000 };
    const filtered = sensorHistory.filter(e => Date.now() - e.ts <= cutoffs[range] && e[field] != null);
    if (!filtered.length) return [];
    const buckets = range === "Day" ? 6 : range === "Week" ? 7 : 4;
    const size = Math.ceil(filtered.length / buckets);
    return Array.from({ length: buckets }, (_, i) => {
      const slice = filtered.slice(i * size, (i + 1) * size);
      if (!slice.length) return null;
      return { label: slice[0].label, value: parseFloat((slice.reduce((s, e) => s + (e[field] || 0), 0) / slice.length).toFixed(1)) };
    }).filter(Boolean);
  }, [sensorHistory]);

  const stabilityScore = useCallback(() => {
    const recent = sensorHistory.filter(e => Date.now() - e.ts <= 86400000);
    if (recent.length < 4) return { score:null, tempVar:null, humAdh:null };
    const temps = recent.map(e => e.temp), hums = recent.map(e => e.hum);
    const tv = parseFloat((Math.max(...temps) - Math.min(...temps)).toFixed(1));
    const ha = Math.round((hums.filter(h => h >= 55 && h <= 90).length / hums.length) * 100);
    return { score:Math.round((Math.max(0, 100 - tv * 25) * 0.5) + (ha * 0.5)), tempVar:tv, humAdh:ha };
  }, [sensorHistory]);

  // ── Alerts / thresholds ──
  const [editingThresholds, setEditingThresholds] = useState(false);
  const [thresholdDraft,    setThresholdDraft]    = useState({ ...thresholds });
  // Keep draft in sync when thresholds reload after a terrarium switch
  useEffect(() => { setThresholdDraft({ ...thresholds }); }, [thresholds]);
  const saveThresholds = () => { setThresholds(thresholdDraft); setEditingThresholds(false); };

  // Alerts are now state so individual ones can be dismissed
  const [alerts, setAlerts] = useState([]);
  const dismissAlert = id => setAlerts(p => p.filter(a => a.id !== id));

  // ── App Preferences  (useLocalStorage) ──
  const [prefs, setPrefs] = useLocalStorage("themestosPrefs", {});
  const [prefsSavedMsg, setPrefsSavedMsg] = useState(false);
  const [espIp,      setEspIp]      = useState(() => prefs.espIp      || "192.168.1.100");
  const [espKey,     setEspKey]     = useState(() => prefs.espKey     || "geckones-secret-key-change-me");
  const [tempUnit,   setTempUnit]   = useState(() => prefs.tempUnit   || "C");
  const [weightUnit, setWeightUnit] = useState(() => prefs.weightUnit || "g");
  const [notifThresh,  setNotifThresh]  = useState(() => prefs.notifThresh  !== false);
  const [notifOffline, setNotifOffline] = useState(() => prefs.notifOffline !== false);
  const savePrefs = () => {
    setPrefs({ espIp, espKey, tempUnit, weightUnit, notifThresh, notifOffline });
    setPrefsSavedMsg(true);
    setTimeout(() => setPrefsSavedMsg(false), 2500);
  };

  // Temperature display helper — converts °C to °F when user preference is set
  const fmtTemp = useCallback((c) => {
    if (c === null || c === undefined || Number.isNaN(c)) return "--";
    if (tempUnit === "F") return `${((c * 9/5) + 32).toFixed(1)}°F`;
    return `${c}°C`;
  }, [tempUnit]);

  // ── UX state ──
  const [apiError, setApiError]                 = useState(null);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const showError = useCallback(msg => { setApiError(msg); setTimeout(() => setApiError(null), 5000); }, []);

  // ── Slider debounce → backend ──
  const debRef = useRef({});
  const sendSliderValue = useCallback((key, value) => {
    clearTimeout(debRef.current[key]);
    debRef.current[key] = setTimeout(() => {
      fetch(`${getApiBase()}/settings`, { method:"POST", headers:getApiHeaders(), body:JSON.stringify({ [key]:value }) })
        .catch(() => showError(t("errCommand")));
    }, 400);
  }, [showError]);

  // ── Push notifications: fire when threshold is breached ──
  const lastNotifRef = useRef({});
  const fireNotif = useCallback((key, title, body) => {
    if (Notification?.permission !== "granted") return;
    const now = Date.now();
    // Throttle: don't repeat the same alert more than once per 10 minutes
    if (now - (lastNotifRef.current[key] || 0) < 600000) return;
    lastNotifRef.current[key] = now;
    new Notification(title, { body, icon: "/favicon.ico" });
    // Also add to the in-app alerts list
    setAlerts(p => [...p, { id: Date.now(), type: "warning", msg: body, time: "Just now" }]);
  }, []);

  // ── API: poll state ──
  const fetchState = useCallback(async () => {
    try {
      const res = await fetch(`${getApiBase()}/state`, { headers: getApiHeaders() });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const s = data.sensors;
      // A key the device sends as null means "no reading"; a key it doesn't send keeps the last value
      const pick = (v, prev) => (v === undefined ? prev : v);
      const temp = pick(s.temperature ?? s.tempWarm, null);
      const hum  = pick(s.humidity, null);
      setSensors(prev => ({
        tempWarm:     temp,
        tempCool:     pick(s.tempCool ?? s.temperatureCool, prev.tempCool),
        humidity:     hum,
        uvIndex:      pick(s.uvIndex,      prev.uvIndex),
        soilMoisture: pick(s.soilMoisture, prev.soilMoisture),
        waterLevel:   pick(s.waterLevel,   prev.waterLevel),
        pH:           pick(s.pH,           prev.pH),
      }));
      setControls(data.controls);
      const stale = data.sensorHealth?.isStale || false;
      setIsStale(stale);
      setIsLoading(false);
      if (temp != null && hum != null) appendHistory(temp, hum, s.soilMoisture ?? null);

      // Threshold breach notifications
      if (notifThresh) {
        if (temp > thresholds.tempHigh) fireNotif("tempHigh", "🌡️ Temperature High", `Enclosure temp ${temp}°C exceeds ${thresholds.tempHigh}°C`);
        if (temp < thresholds.tempLow)  fireNotif("tempLow",  "🌡️ Temperature Low",  `Enclosure temp ${temp}°C below ${thresholds.tempLow}°C`);
        if (hum  > thresholds.humHigh)  fireNotif("humHigh",  "💧 Humidity High",     `Humidity ${hum}% exceeds ${thresholds.humHigh}%`);
        if (hum  < thresholds.humLow)   fireNotif("humLow",   "💧 Humidity Low",      `Humidity ${hum}% below ${thresholds.humLow}%`);
      }
      // Offline notification
      if (notifOffline && stale) {
        fireNotif("offline", "⚠️ Sensor Offline", "No sensor data received. Fail-safe engaged.");
      }
    } catch {
      setIsLoading(false);
      setIsStale(true);
    }
  }, [appendHistory, notifThresh, notifOffline, thresholds, fireNotif]);

  useEffect(() => {
    fetchState();
    const id = setInterval(fetchState, 2000);
    return () => clearInterval(id);
  }, [fetchState]);

  // ── API: send device command, with visible error on failure ──
  const sendCommand = useCallback(async (device, state) => {
    try {
      const res = await fetch(`${getApiBase()}/control`, { method:"POST", headers:getApiHeaders(), body:JSON.stringify({ device, state }) });
      if (!res.ok) {
        // e.g. 409 "Heat is locked: over-temperature cut-off" or "Mister is resting, try again in 200 s"
        let reason = "";
        try { reason = (await res.json()).error || ""; } catch {}
        throw new Error(reason);
      }
    } catch (e) {
      showError((e && e.message) || t("errCommand"));
      fetchState(); // revert optimistic UI to true server state
    }
  }, [fetchState, showError]);

  const toggleDevice = useCallback(async (deviceName, deviceKey) => {
    const newState = !controls[deviceName];
    setControls(p => ({ ...p, [deviceName]: newState }));
    setModes(p => ({ ...p, [deviceKey]: "Manual" }));
    await sendCommand(deviceName, newState);
  }, [controls, sendCommand]);

  const applyPreset = useCallback(async preset => {
    const map = { day:{ uvOn:true, misterOn:false, heatOn:true, ledOn:true }, night:{ uvOn:false, misterOn:false, heatOn:false, ledOn:false } };
    const nc = map[preset]; if (!nc) return;
    setControls(p => ({ ...p, ...nc }));
    await Promise.all(Object.entries(nc).map(([d, s]) => sendCommand(d, s)));
  }, [sendCommand]);

  const quickMist = useCallback(async () => {
    setControls(p => ({ ...p, misterOn: true }));
    setModes(p => ({ ...p, mister: "Manual" }));
    await sendCommand("misterOn", true);
    setTimeout(async () => { setControls(p => ({ ...p, misterOn: false })); await sendCommand("misterOn", false); }, 5000);
  }, [sendCommand]);

  const cycleMode = useCallback(key => {
    const cycle = { Manual:"Scheduled", Scheduled:"Auto", Auto:"Manual" };
    setModes(p => ({ ...p, [key]: cycle[p[key]] }));
  }, []);

  // ── Navigation helpers (enclosure layer) ──
  const tab = enclosureTab; // alias so existing references below still work
  const isSubMenu = ["Profile","EditAccount","AppPrefs","SpeciesProfiles","HardwareCatalog"].includes(enclosureTab);
  const backTarget = ["EditAccount","AppPrefs","SpeciesProfiles","HardwareCatalog"].includes(enclosureTab) ? "Profile" : "Home";
  const activeTerrariumName = terrariums.find(t => t.id === activeTerrariumId)?.name || user.enclosureName;
  const activeTer           = terrariums.find(t => t.id === activeTerrariumId) || {};
  const enclosureType       = activeTer.enclosureType || "terrarium";
  const connectedDevices    = { mister: true, heat: true, uv: true, led: true, waterPump: false, airPump: false, ...(activeTer.connectedDevices || {}) };
  const isAquarium          = enclosureType === "aquarium";
  const isHydroponics       = enclosureType === "hydroponics";
  const isAgriculture       = enclosureType === "agriculture";

  // ── Shared chrome (modals, toasts) visible in both layers ──
  const sharedChrome = (
    <>
      {showLogoutConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-6">
          <div className={`${theme.glass} rounded-[32px] p-8 max-w-sm w-full`}>
            <h3 className={`${theme.textMain} font-bold text-xl mb-2`}>{t("logoutConfirmTitle")}</h3>
            <p className={`${theme.textSub} text-sm mb-6`}>{t("logoutConfirmMsg")}</p>
            <div className="flex gap-3">
              <button onClick={() => setShowLogoutConfirm(false)} className={`flex-1 py-3 rounded-2xl font-bold text-sm ${theme.glass} ${theme.textMain}`}>{t("cancel")}</button>
              <button onClick={() => { setShowLogoutConfirm(false); onLogout(); }} className="flex-1 py-3 rounded-2xl font-bold text-sm bg-red-500/80 text-white border border-red-400/50">{t("logoutConfirm")}</button>
            </div>
          </div>
        </div>
      )}
      {apiError && <ErrorToast message={apiError} onDismiss={() => setApiError(null)} t={t} />}
    </>
  );

  return (
    <AppContext.Provider value={{ theme, user: { ...user, enclosureName: activeTerrariumName } }}>
      <div className={`min-h-screen ${theme.bg} transition-colors duration-700 pb-12`} style={{ fontFamily:"'Inter', sans-serif" }}>

        {/* ══════════════════════════════════════════
            HUB LAYER — standalone, no pill bar
            ══════════════════════════════════════════ */}
        {layer === "hub" && (
          <>
            {/* Hub header */}
            <div className="px-6 pt-14 pb-4 flex items-center justify-between">
              <h1 className={`font-light text-3xl tracking-tight ${theme.textMain}`}>
                {t("greeting")}, <span className="font-bold">{user.name}</span>
              </h1>
              <div className="flex items-center gap-3">
                <button onClick={() => setLang(lang === "en" ? "es" : "en")}
                  className={`p-3 rounded-full ${theme.glass} font-bold text-xs ${theme.textMain}`}>{lang.toUpperCase()}</button>
                <button onClick={() => setThemeIndex((themeIndex + 1) % THEMES.length)}
                  className={`p-3 rounded-full ${theme.glass}`}>
                  <Icon name="palette" className={`w-5 h-5 ${theme.textMain}`} />
                </button>
                <button onClick={() => { setLayer("enclosure"); setEnclosureTab("Profile"); }}
                  className={`p-3 rounded-full ${theme.glass}`}>
                  <Icon name="user" className={`w-5 h-5 ${theme.textMain}`} />
                </button>
              </div>
            </div>

            {sharedChrome}

            {/* Hub content — full-screen terrarium list */}
            <div className="px-6 max-w-lg mx-auto">
              <TerrariumsTab
                t={t}
                terrariums={terrariums}
                activeTerrariumId={activeTerrariumId}
                setActiveTerrariumId={setActiveTerrariumId}
                addTerrarium={addTerrarium}
                updateTerrarium={updateTerrarium}
                deleteTerrarium={deleteTerrarium}
                setTab={name => { setActiveTerrariumId(activeTerrariumId); setLayer("enclosure"); setEnclosureTab(name === "TerrariumDetail" ? "TerrariumDetail" : "Home"); }}
                onEnterTerrarium={id => { setActiveTerrariumId(id); setLayer("enclosure"); setEnclosureTab("Home"); }}
                animal={animal}
                fmtTemp={fmtTemp}
                sensors={sensors}
              />
            </div>
          </>
        )}

        {/* ══════════════════════════════════════════
            ENCLOSURE LAYER — pill bar visible
            ══════════════════════════════════════════ */}
        {layer === "enclosure" && (
          <>
            {/* Enclosure header */}
            <div className="px-6 pt-14 pb-4 flex items-center justify-between">
              {!isSubMenu ? (
                <button onClick={() => setLayer("hub")}
                  className={`flex items-center gap-2 font-semibold text-sm ${theme.textSub}`}>
                  <Icon name="chevronLeft" className="w-5 h-5" />
                  <span>{activeTerrariumName}</span>
                </button>
              ) : (
                <button onClick={() => { setEnclosureTab(backTarget); }}
                  className={`flex items-center gap-2 font-bold text-sm ${theme.textSub}`}>
                  <Icon name="chevronLeft" className="w-5 h-5" />
                  {backTarget === "Profile" ? t("settingsProfile") : t("backHome")}
                </button>
              )}
              <div className="flex items-center gap-3">
                <button onClick={() => setLang(lang === "en" ? "es" : "en")}
                  className={`p-3 rounded-full ${theme.glass} font-bold text-xs ${theme.textMain}`}>{lang.toUpperCase()}</button>
                <button onClick={() => setThemeIndex((themeIndex + 1) % THEMES.length)}
                  className={`p-3 rounded-full ${theme.glass}`}>
                  <Icon name="palette" className={`w-5 h-5 ${theme.textMain}`} />
                </button>
                <button onClick={() => setEnclosureTab("Profile")}
                  className={`p-3 rounded-full ${enclosureTab === "Profile" ? theme.glassActive : theme.glass}`}>
                  <Icon name="user" className={`w-5 h-5 ${theme.textMain}`} />
                </button>
              </div>
            </div>

            {/* Stale sensor warning */}
            {isStale && !isSubMenu && (
              <div className="mx-6 mb-4 bg-red-900/40 border border-red-500/50 rounded-2xl p-4 text-center backdrop-blur-md">
                <span className="text-red-200 font-bold text-[10px] uppercase tracking-widest flex items-center justify-center gap-2">
                  <Icon name="alert" className="w-4 h-4" /> System Offline — Fail-Safe Active
                </span>
              </div>
            )}

            {sharedChrome}

            {/* Loading skeleton */}
            {isLoading && enclosureTab === "Home" && (
              <div className="px-6 max-w-lg mx-auto">
                <div className={`${theme.glass} rounded-[32px] h-48 mb-4 animate-pulse`} />
                <div className="grid grid-cols-3 gap-3 mb-4">{[0,1,2].map(i => <div key={i} className={`${theme.glass} rounded-[24px] h-24 animate-pulse`} />)}</div>
                <div className={`${theme.glass} rounded-[32px] h-16 animate-pulse`} />
                <p className={`${theme.textSub} text-[10px] text-center mt-4 font-medium`}>{t("loading")}</p>
              </div>
            )}

            {/* Pill tab bar — only when not in a sub-menu */}
            {!isSubMenu && (
              <div className="px-6 pb-2 mb-6 flex gap-3 overflow-x-auto">
                {ENCLOSURE_TABS.map(id => {
                  // "Terrarium" pill maps to TerrariumDetail screen
                  const targetTab = id === "Terrarium" ? "TerrariumDetail" : id;
                  const isActive  = id === "Terrarium"
                    ? enclosureTab === "TerrariumDetail"
                    : enclosureTab === id;
                  return (
                    <button key={id} onClick={() => setEnclosureTab(targetTab)}
                      className={`px-6 py-3 rounded-full text-sm font-semibold transition-all duration-500 shadow-sm whitespace-nowrap ${isActive ? "" : theme.glass}`}
                      style={isActive ? { backgroundColor: theme.accent, color: theme.bg } : {}}>
                      {tT(id)}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Enclosure tab content */}
            <div className={`px-6 max-w-lg mx-auto ${isLoading && enclosureTab === "Home" ? "hidden" : ""}`}>
              {enclosureTab === "Home"            && <HomeTab            t={t} sensors={sensors} soilMoisture={sensors.soilMoisture} waterLevel={sensors.waterLevel} pH={sensors.pH} targetSoilMoisture={targetSoilMoisture} applyPreset={applyPreset} quickMist={quickMist} fmtTemp={fmtTemp} enclosureType={enclosureType} />}
              {enclosureTab === "Ecosystem"       && <EcosystemTab       t={t} plants={plants} deletePlant={deletePlant} isAddingPlant={isAddingPlant} setIsAddingPlant={setIsAddingPlant} newPlant={newPlant} setNewPlant={setNewPlant} handleAddPlant={handleAddPlant} colonies={colonies} deleteColony={deleteColony} isAddingColony={isAddingColony} setIsAddingColony={setIsAddingColony} newColony={newColony} setNewColony={setNewColony} handleAddColony={handleAddColony} substrateLayers={substrateLayers} deleteLayer={deleteLayer} isAddingLayer={isAddingLayer} setIsAddingLayer={setIsAddingLayer} newLayer={newLayer} setNewLayer={setNewLayer} handleAddLayer={handleAddLayer} todayStr={todayStr} enclosureType={enclosureType} consumables={consumables} setConsumables={setConsumables} />}
              {enclosureTab === "Controls"        && <ControlsTab        t={t} controls={controls} modes={modes} toggleDevice={toggleDevice} cycleMode={cycleMode} isStale={isStale} targetTemp={targetTemp} setTargetTemp={setTargetTemp} targetHumidity={targetHumidity} setTargetHumidity={setTargetHumidity} targetSoilMoisture={targetSoilMoisture} setTargetSoilMoisture={setTargetSoilMoisture} uvIntensity={uvIntensity} setUvIntensity={setUvIntensity} ledBrightness={ledBrightness} setLedBrightness={setLedBrightness} sendSliderValue={sendSliderValue} fmtTemp={fmtTemp} tempUnit={tempUnit} connectedDevices={connectedDevices} />}
              {enclosureTab === "Measurements"    && <MeasurementsTab    t={t} sensorHistory={sensorHistory} chartTimeRange={chartTimeRange} setChartTimeRange={setChartTimeRange} buildChartData={buildChartData} stabilityScore={stabilityScore} fmtTemp={fmtTemp} enclosureType={enclosureType} />}
              {enclosureTab === "Automations"     && <AutomationsTab     t={t} sunriseTime={sunriseTime} setSunriseTime={setSunriseTime} sunsetTime={sunsetTime} setSunsetTime={setSunsetTime} misterOnTime={misterOnTime} setMisterOnTime={setMisterOnTime} misterOffTime={misterOffTime} setMisterOffTime={setMisterOffTime} heatOnTime={heatOnTime} setHeatOnTime={setHeatOnTime} heatOffTime={heatOffTime} setHeatOffTime={setHeatOffTime} uvOnTime={uvOnTime} setUvOnTime={setUvOnTime} uvOffTime={uvOffTime} setUvOffTime={setUvOffTime} pushSchedule={pushSchedule} scheduleLoaded={scheduleLoaded} automations={automations} setAutomations={setAutomations} sensors={sensors} fmtTemp={fmtTemp} connectedDevices={connectedDevices} />}
              {enclosureTab === "Alerts"          && <AlertsTab          t={t} alerts={alerts} dismissAlert={dismissAlert} thresholds={thresholds} editingThresholds={editingThresholds} setEditingThresholds={setEditingThresholds} thresholdDraft={thresholdDraft} setThresholdDraft={setThresholdDraft} saveThresholds={saveThresholds} fmtTemp={fmtTemp} tempUnit={tempUnit} />}
              {enclosureTab === "TerrariumDetail" && <TerrariumDetailTab t={t} lang={lang} terrariums={terrariums} activeTerrariumId={activeTerrariumId} updateTerrarium={updateTerrarium} animal={animal} setAnimal={setAnimal} isEditingAnimal={isEditingAnimal} setIsEditingAnimal={setIsEditingAnimal} feedings={feedings} setFeedings={setFeedings} selectedDate={selectedDate} setSelectedDate={setSelectedDate} calendarMonth={calendarMonth} prevMonth={prevMonth} nextMonth={nextMonth} checklist={checklist} setChecklist={setChecklist} newTaskText={newTaskText} setNewTaskText={setNewTaskText} weightHistory={weightHistory} addWeightEntry={addWeightEntry} weightUnit={weightUnit} sensors={sensors} setThresholds={setThresholds} fmtTemp={fmtTemp} sheddingLog={sheddingLog} addShed={addShed} deleteShed={deleteShed} healthNotes={healthNotes} addHealthNote={addHealthNote} deleteHealthNote={deleteHealthNote} deleteAnimalProfile={deleteAnimalProfile} hardware={hardware} setHardware={setHardware} enclosureType={enclosureType} />}
              {enclosureTab === "Playtime"         && <PlaytimeTab         t={t} animal={animal} activeTerrariumId={activeTerrariumId} />}
              {enclosureTab === "Profile"         && <ProfileTab         t={t} user={user} setTab={setEnclosureTab} setShowLogoutConfirm={setShowLogoutConfirm} />}
              {enclosureTab === "EditAccount"     && <EditAccountTab     t={t} user={user} setUser={setUser} setTab={setEnclosureTab} />}
              {enclosureTab === "AppPrefs"        && <AppPrefsTab        t={t} espIp={espIp} setEspIp={setEspIp} espKey={espKey} setEspKey={setEspKey} tempUnit={tempUnit} setTempUnit={setTempUnit} weightUnit={weightUnit} setWeightUnit={setWeightUnit} notifThresh={notifThresh} setNotifThresh={setNotifThresh} notifOffline={notifOffline} setNotifOffline={setNotifOffline} autoTheme={autoTheme} setAutoTheme={setAutoTheme} darkThemeIdx={darkThemeIdx} setDarkThemeIdx={setDarkThemeIdx} lightThemeIdx={lightThemeIdx} setLightThemeIdx={setLightThemeIdx} terrariums={terrariums} activeTerrariumId={activeTerrariumId} setActiveTerrariumId={setActiveTerrariumId} addTerrarium={addTerrarium} updateTerrarium={updateTerrarium} savePrefs={savePrefs} prefsSavedMsg={prefsSavedMsg} />}
              {enclosureTab === "SpeciesProfiles" && <SpeciesTab         t={t} fmtTemp={fmtTemp} />}
              {enclosureTab === "HardwareCatalog" && <HardwareBrowserTab t={t} fmtTemp={fmtTemp} />}
            </div>
          </>
        )}

      </div>
    </AppContext.Provider>
  );
}

// ============================================================
// 🚀 ROOT
// ============================================================
export default Dashboard;
