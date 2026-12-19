import React from "react";
import { useApp } from "../context/AppContext";
import Icon from "../components/Icon";
import { GlassCard } from "../components/ui";

function AlertsTab({ t, alerts, dismissAlert, thresholds, editingThresholds, setEditingThresholds, thresholdDraft, setThresholdDraft, saveThresholds, fmtTemp, tempUnit }) {
  const { theme } = useApp();

  return (
    <div className="flex flex-col gap-4">
      {alerts.length === 0 ? (
        <GlassCard theme={theme} className="flex flex-col items-center gap-4 py-12">
          <svg viewBox="0 0 64 64" fill="none" className="w-16 h-16 opacity-40" stroke="currentColor" strokeWidth="1.5">
            <circle cx="32" cy="32" r="28"/>
            <path d="M22 34s2 4 10 4 10-4 10-4" strokeLinecap="round"/>
            <circle cx="24" cy="26" r="2" fill="currentColor" stroke="none"/>
            <circle cx="40" cy="26" r="2" fill="currentColor" stroke="none"/>
          </svg>
          <div className="text-center">
            <p className={`${theme.textMain} font-semibold text-lg`}>{t("noAlerts")}</p>
            <p className={`${theme.textSub} text-sm mt-1`}>{t("noAlertsSub")}</p>
          </div>
        </GlassCard>
      ) : alerts.map(({ id, type, msg, time }) => (
        <GlassCard key={id} theme={theme} className="flex items-start gap-4">
          <div className="mt-1"><Icon name={type === "warning" ? "alert" : "info"} className={`w-6 h-6 ${theme.textMain}`} /></div>
          <div className="flex-1">
            <p className={`${theme.textMain} font-semibold text-sm leading-snug`}>{msg}</p>
            <p className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest mt-2`}>{time}</p>
          </div>
          {/* Fix 3: dismiss button per alert */}
          <button onClick={() => dismissAlert(id)} className={`${theme.textSub} hover:text-red-400 transition-colors p-1 flex-shrink-0 mt-0.5`}>
            <Icon name="xCircle" className="w-4 h-4" />
          </button>
        </GlassCard>
      ))}

      {/* Editable thresholds */}
      <GlassCard theme={theme} className="mt-4">
        <div className="flex items-center justify-between mb-5">
          <p className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest`}>{t("sysThresholds")}</p>
          {!editingThresholds
            ? <button onClick={() => { setThresholdDraft({ ...thresholds }); setEditingThresholds(true); }} className={theme.textSub}><Icon name="edit" className="w-4 h-4" /></button>
            : <button onClick={saveThresholds} className="text-[10px] font-bold px-3 py-1 rounded-lg" style={{ backgroundColor: theme.accent, color: theme.bg }}>{t("saveThresholds")}</button>}
        </div>
        <div className="flex flex-col gap-4">
          {[
            { label:"Temp too high", key:"tempHigh", unit: tempUnit === "F" ? "°F" : "°C", color:"#ef4444" },
            { label:"Temp too low",  key:"tempLow",  unit: tempUnit === "F" ? "°F" : "°C", color:"#ef4444" },
            { label:"Humidity high", key:"humHigh",  unit:"%",  color:"#f59e0b" },
            { label:"Humidity low",  key:"humLow",   unit:"%",  color:"#f59e0b" },
          ].map(({ label, key, unit, color }) => {
            const rawVal = thresholds[key];
            const displayVal = key.startsWith("temp") && tempUnit === "F"
              ? ((rawVal * 9/5) + 32).toFixed(1)
              : rawVal;
            const draftDisplayVal = key.startsWith("temp") && tempUnit === "F"
              ? ((thresholdDraft[key] * 9/5) + 32).toFixed(1)
              : thresholdDraft[key];
            return (
              <div key={key} className="flex justify-between items-center py-2 border-b border-current opacity-80 last:border-0">
                <span className={`${theme.textMain} font-medium text-sm`}>{label}</span>
                {editingThresholds
                  ? <div className="flex items-center gap-2">
                      <input type="number" value={thresholdDraft[key]}
                        onChange={e => setThresholdDraft(p => ({ ...p, [key]: Number(e.target.value) }))}
                        className={`w-20 text-right ${theme.inputBg} ${theme.textMain} rounded-lg px-2 py-1 outline-none text-sm font-bold border border-white/20`} />
                      <span className={`${theme.textSub} text-xs`}>°C</span>
                    </div>
                  : <span className="font-mono text-xs px-2 py-1 rounded-lg font-bold" style={{ backgroundColor: `${color}22`, color }}>
                      {key.includes("High") ? ">" : "<"}{displayVal}{unit}
                    </span>}
              </div>
            );
          })}
        </div>
      </GlassCard>
    </div>
  );
}

export default AlertsTab;
