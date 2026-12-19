import React, { useState } from "react";
import { useApp } from "../context/AppContext";
import Icon from "../components/Icon";
import { GlassCard, ScheduleWidget, TInput } from "../components/ui";

function AutomationsTab({ t, sunriseTime, setSunriseTime, sunsetTime, setSunsetTime, misterOnTime, setMisterOnTime, misterOffTime, setMisterOffTime, heatOnTime, setHeatOnTime, heatOffTime, setHeatOffTime, uvOnTime, setUvOnTime, uvOffTime, setUvOffTime, pushSchedule, scheduleLoaded, automations, setAutomations, sensors, fmtTemp, connectedDevices }) {
  const { theme } = useApp();
  const [view,       setView]       = useState("schedules");
  const [showForm,   setShowForm]   = useState(false);

  // Full action catalogue — each entry knows which device key guards it
  const ALL_ACTIONS = [
    { key:"misterOn",     devKey:"mister",    label: t("actionMisterOn"),  icon:"wind"      },
    { key:"misterOff",    devKey:"mister",    label: t("actionMisterOff"), icon:"wind"      },
    { key:"heatOn",       devKey:"heat",      label: t("actionHeatOn"),    icon:"flame"     },
    { key:"heatOff",      devKey:"heat",      label: t("actionHeatOff"),   icon:"flame"     },
    { key:"uvOn",         devKey:"uv",        label: t("actionUvOn"),      icon:"sun"       },
    { key:"uvOff",        devKey:"uv",        label: t("actionUvOff"),     icon:"sun"       },
    { key:"ledOn",        devKey:"led",       label: t("actionLedOn"),     icon:"lightbulb" },
    { key:"ledOff",       devKey:"led",       label: t("actionLedOff"),    icon:"lightbulb" },
    { key:"waterPumpOn",  devKey:"waterPump", label: t("waterPump") + " ON",  icon:"waves" },
    { key:"waterPumpOff", devKey:"waterPump", label: t("waterPump") + " OFF", icon:"waves" },
    { key:"airPumpOn",    devKey:"airPump",   label: t("airPump") + " ON",    icon:"wind"  },
    { key:"airPumpOff",   devKey:"airPump",   label: t("airPump") + " OFF",   icon:"wind"  },
  ];

  // Only show actions for devices that are actually connected to this enclosure
  const ACTIONS = ALL_ACTIONS.filter(a => connectedDevices[a.devKey]);

  const [draft, setDraft] = useState({ sensor:"temp", operator:">", value:"", action: ACTIONS[0]?.key || "misterOn" });

  // Wrap each schedule setter so changes push to backend
  const setAndPush = (localSetter, buildPatch) => v => {
    localSetter(v);
    pushSchedule(buildPatch(v));
  };

  // ── Sensor Triggers helpers ──
  const SENSORS = [
    { key:"temp",  label: t("sensorTemp"),  unit: "°C", icon:"thermometer" },
    { key:"hum",   label: t("sensorHum"),   unit: "%",  icon:"droplet"     },
    { key:"soil",  label: t("sensorSoil"),  unit: "%",  icon:"leaf"        },
  ];

  const sensorLabel  = key => SENSORS.find(s => s.key === key)?.label  ?? key;
  const sensorUnit   = key => SENSORS.find(s => s.key === key)?.unit   ?? "";
  const sensorIcon   = key => SENSORS.find(s => s.key === key)?.icon   ?? "thermometer";
  const actionLabel  = key => ACTIONS.find(a => a.key === key)?.label  ?? key;
  const actionIcon   = key => ACTIONS.find(a => a.key === key)?.icon   ?? "settings";

  const addTrigger = () => {
    if (!draft.value) return;
    setAutomations(p => [...p, { id: Date.now(), enabled: true, ...draft, value: parseFloat(draft.value) }]);
    setDraft({ sensor:"temp", operator:">", value:"", action:"misterOn" });
    setShowForm(false);
  };

  const deleteTrigger = id => setAutomations(p => p.filter(a => a.id !== id));
  const toggleTrigger = id => setAutomations(p => p.map(a => a.id === id ? { ...a, enabled: !a.enabled } : a));

  // Live sensor value for the current sensor key
  const liveVal = key => {
    if (!sensors) return null;
    if (key === "temp") return sensors.tempWarm;
    if (key === "hum")  return sensors.humidity;
    if (key === "soil") return sensors.soilMoisture;
    return null;
  };

  // Would this trigger currently fire given live sensor data?
  const isTriggering = rule => {
    const val = liveVal(rule.sensor);
    if (val === undefined || val === null) return false;
    return rule.operator === ">" ? val > rule.value : val < rule.value;
  };

  return (
    <div className="flex flex-col gap-5">

      {/* ── Segmented control ── */}
      <div className={`flex ${theme.glass} rounded-2xl p-1`}>
        {[{ key:"schedules", label: t("timeSchedules") }, { key:"triggers", label: t("sensorTriggers") }].map(({ key, label }) => (
          <button key={key} onClick={() => setView(key)}
            className={`flex-1 py-2.5 rounded-xl text-xs font-bold uppercase tracking-widest transition-all duration-300 ${view === key ? "shadow-md" : `${theme.textSub} opacity-70`}`}
            style={view === key ? { backgroundColor: theme.accent, color: theme.bg } : {}}>
            {label}
          </button>
        ))}
      </div>

      {/* ════════════════════════════════
          VIEW 1 — TIME SCHEDULES
          ════════════════════════════════ */}
      {view === "schedules" && (
        <>
          {!scheduleLoaded && (
            <div className={`${theme.glass} rounded-2xl px-4 py-3 flex items-center gap-2`}>
              <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              <span className={`${theme.textSub} text-xs`}>Loading schedule from device…</span>
            </div>
          )}
          <h3 className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest ml-1 mb-1`}>{t("sunCycle")}</h3>
          <div className="grid grid-cols-2 gap-4 mb-2">
            {[{ icon:"sunrise", lbl: t("sunriseSim"), val: sunriseTime, set: setSunriseTime },
              { icon:"sunset",  lbl: t("sunsetSim"),  val: sunsetTime,  set: setSunsetTime  }].map(({ icon, lbl, val, set }) => (
              <div key={lbl} className={`${theme.glass} rounded-[28px] p-5 flex flex-col items-center gap-3`}>
                <Icon name={icon} className={`w-8 h-8 ${theme.textMain}`} />
                <span className={`${theme.textMain} font-semibold text-sm`}>{lbl}</span>
                <input type="time" value={val} onChange={e => set(e.target.value)}
                  className={`bg-black/20 text-center rounded-xl p-2 w-full ${theme.textMain} font-light outline-none`}
                  style={{ colorScheme: theme.id === "birch" ? "light" : "dark" }} />
              </div>
            ))}
          </div>
          <h3 className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest ml-1 mb-1 mt-2`}>{t("deviceTimers")}</h3>
          <ScheduleWidget label="Water Mister" on={misterOnTime} off={misterOffTime}
            onChangeOn={setAndPush(setMisterOnTime,  v => ({ mister: { on: v, off: misterOffTime } }))}
            onChangeOff={setAndPush(setMisterOffTime, v => ({ mister: { on: misterOnTime, off: v } }))}
            iconName="wind"  theme={theme} t={t} />
          <ScheduleWidget label="Heat Mat" on={heatOnTime} off={heatOffTime}
            onChangeOn={setAndPush(setHeatOnTime,  v => ({ heat: { on: v, off: heatOffTime } }))}
            onChangeOff={setAndPush(setHeatOffTime, v => ({ heat: { on: heatOnTime, off: v } }))}
            iconName="flame" theme={theme} t={t} />
          <ScheduleWidget label="UV Light" on={uvOnTime} off={uvOffTime}
            onChangeOn={setAndPush(setUvOnTime,  v => ({ uv: { on: v, off: uvOffTime } }))}
            onChangeOff={setAndPush(setUvOffTime, v => ({ uv: { on: uvOnTime, off: v } }))}
            iconName="sun"   theme={theme} t={t} />
        </>
      )}

      {/* ════════════════════════════════
          VIEW 2 — SENSOR TRIGGERS
          ════════════════════════════════ */}
      {view === "triggers" && (
        <>
          {/* Existing trigger rules */}
          {automations.length === 0 && !showForm && (
            <GlassCard theme={theme} className="flex flex-col items-center gap-3 py-10 text-center">
              <Icon name="settings" className={`w-10 h-10 ${theme.textSub} opacity-40`} />
              <p className={`${theme.textSub} text-sm italic`}>{t("noTriggers")}</p>
            </GlassCard>
          )}

          {automations.map(rule => {
            const firing = rule.enabled && isTriggering(rule);
            const live   = liveVal(rule.sensor);
            return (
              <GlassCard key={rule.id} theme={theme} className={`flex flex-col gap-3 transition-all ${firing ? "ring-1" : ""}`}
                style={firing ? { boxShadow: `0 0 0 1.5px ${theme.accent}` } : {}}>

                {/* Rule header */}
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`p-2.5 rounded-xl bg-white/10`}>
                      <Icon name={sensorIcon(rule.sensor)} className={`w-5 h-5 ${firing ? "" : theme.textSub}`}
                        style={firing ? { color: theme.accent } : {}} />
                    </div>
                    <div>
                      {/* IF clause */}
                      <p className={`${theme.textMain} text-sm font-bold`}>
                        <span className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest mr-1`}>{t("triggerIf")}</span>
                        {sensorLabel(rule.sensor)} {rule.operator} {rule.value}{sensorUnit(rule.sensor)}
                      </p>
                      {/* THEN clause */}
                      <p className={`${theme.textSub} text-xs mt-0.5 flex items-center gap-1`}>
                        <span className="font-bold uppercase tracking-widest text-[9px]">{t("triggerThen")}</span>
                        <Icon name={actionIcon(rule.action)} className="w-3 h-3" />
                        {actionLabel(rule.action)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {/* Live value badge */}
                    {live !== null && live !== undefined && (
                      <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-lg`}
                        style={{ backgroundColor: firing ? `${theme.accent}33` : "rgba(255,255,255,0.06)", color: firing ? theme.accent : undefined }}>
                        {live}{sensorUnit(rule.sensor)}
                      </span>
                    )}
                    {/* Enable/disable toggle */}
                    <button onClick={() => toggleTrigger(rule.id)}
                      className="relative w-9 h-5 rounded-full border border-white/20 transition-colors duration-300 flex-shrink-0"
                      style={{ backgroundColor: rule.enabled ? theme.accent : "#334155" }}>
                      <span className={`absolute top-[2px] w-4 h-4 bg-white rounded-full shadow-sm transition-all duration-300 ${rule.enabled ? "left-4" : "left-0.5"}`} />
                    </button>
                    {/* Delete */}
                    <button onClick={() => deleteTrigger(rule.id)}
                      className={`${theme.textSub} hover:text-red-400 transition-colors p-1`}>
                      <Icon name="trash" className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Firing indicator */}
                {firing && (
                  <div className="flex items-center gap-2 pt-2 border-t border-current opacity-80">
                    <div className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: theme.accent }} />
                    <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: theme.accent }}>
                      Condition met — rule active
                    </span>
                  </div>
                )}
              </GlassCard>
            );
          })}

          {/* Add trigger form */}
          {showForm ? (
            <GlassCard theme={theme} className="flex flex-col gap-4">
              <p className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest`}>{t("addTrigger").replace("+ ","")}</p>

              {/* IF row */}
              <div className={`flex items-center gap-2 p-3 rounded-2xl ${theme.inputBg}`}>
                <span className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest w-10 flex-shrink-0`}>{t("triggerIf")}</span>
                {/* Sensor selector */}
                <select value={draft.sensor} onChange={e => setDraft(p => ({ ...p, sensor: e.target.value }))}
                  className={`flex-1 bg-transparent ${theme.textMain} outline-none text-sm font-semibold`}
                  style={{ colorScheme: theme.id === "birch" ? "light" : "dark" }}>
                  {SENSORS.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
                </select>
                {/* Operator selector */}
                <select value={draft.operator} onChange={e => setDraft(p => ({ ...p, operator: e.target.value }))}
                  className={`bg-transparent ${theme.textMain} outline-none text-sm font-bold`}
                  style={{ colorScheme: theme.id === "birch" ? "light" : "dark" }}>
                  <option value=">">&gt;</option>
                  <option value="<">&lt;</option>
                </select>
                {/* Value input */}
                <input type="number" placeholder="0" value={draft.value}
                  onChange={e => setDraft(p => ({ ...p, value: e.target.value }))}
                  className={`w-16 text-right bg-transparent ${theme.textMain} outline-none text-sm font-bold`} />
                <span className={`${theme.textSub} text-xs flex-shrink-0`}>{sensorUnit(draft.sensor)}</span>
              </div>

              {/* THEN row */}
              <div className={`flex items-center gap-2 p-3 rounded-2xl ${theme.inputBg}`}>
                <span className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest w-10 flex-shrink-0`}>{t("triggerThen")}</span>
                <select value={draft.action} onChange={e => setDraft(p => ({ ...p, action: e.target.value }))}
                  className={`flex-1 bg-transparent ${theme.textMain} outline-none text-sm font-semibold`}
                  style={{ colorScheme: theme.id === "birch" ? "light" : "dark" }}>
                  {ACTIONS.map(a => <option key={a.key} value={a.key}>{a.label}</option>)}
                </select>
              </div>

              <div className="flex gap-2">
                <button onClick={() => setShowForm(false)}
                  className={`flex-1 py-3 rounded-xl font-bold text-sm bg-black/20 ${theme.textMain}`}>{t("back")}</button>
                <button onClick={addTrigger} disabled={!draft.value}
                  className="flex-1 py-3 rounded-xl font-bold text-sm disabled:opacity-40"
                  style={{ backgroundColor: theme.accent, color: theme.bg }}>{t("save")}</button>
              </div>
            </GlassCard>
          ) : (
            <button onClick={() => setShowForm(true)}
              className={`w-full py-4 rounded-[28px] font-bold text-sm border border-white/20 ${theme.textMain} hover:bg-white/10 transition-colors flex items-center justify-center gap-2`}>
              <Icon name="plus" className="w-5 h-5" /> {t("addTrigger")}
            </button>
          )}
        </>
      )}
    </div>
  );
}

export default AutomationsTab;
