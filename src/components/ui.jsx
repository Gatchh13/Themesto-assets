import React, { useState } from "react";
import { useApp } from "../context/AppContext";
import Icon from "./Icon";

// ============================================================
// GlassCard — base frosted-glass container
// ============================================================
export function GlassCard({ children, theme, className = "", onClick }) {
  return (
    <div onClick={onClick}
      className={`${theme.glass} rounded-[32px] p-6 transition-all duration-500 ${className} ${onClick ? "cursor-pointer hover:bg-white/10" : ""}`}>
      {children}
    </div>
  );
}

// ============================================================
// DeviceCard — toggle card used in ControlsTab
// ============================================================
export function DeviceCard({ label, on, mode, onToggle, onModeToggle, iconName, disabled, theme }) {
  return (
    <div className={`${on ? theme.glassActive : theme.glass} rounded-[28px] p-5 flex flex-col justify-between h-44 transition-all duration-500 ${disabled ? "opacity-50" : ""}`}>
      <div className="flex justify-between items-start">
        <div className={`${theme.textMain} ${on ? "opacity-100" : "opacity-60"} transition-opacity`}>
          <Icon name={iconName} className="w-7 h-7" />
        </div>
        <button onClick={onToggle} disabled={disabled}
          className="relative w-10 h-5 rounded-full border border-white/20 transition-colors duration-500"
          style={{ backgroundColor: on ? theme.accent : "#334155" }}>
          <span className={`absolute top-[1.5px] w-4 h-4 bg-white rounded-full shadow-sm transition-all duration-500 ${on ? "left-5" : "left-1"}`} />
        </button>
      </div>
      <div>
        <h3 className={`${theme.textMain} font-semibold text-lg leading-tight tracking-tight mb-2`}>{label}</h3>
        <button onClick={onModeToggle}
          className={`text-[9px] px-2.5 py-1 rounded-lg border border-current opacity-80 uppercase font-bold tracking-widest hover:bg-white/10 ${theme.textSub}`}>
          {mode}
        </button>
      </div>
    </div>
  );
}

// ============================================================
// SliderWidget — range slider with label + live value
// ============================================================
export function SliderWidget({ label, value, min, max, unit, onChange, iconName, theme }) {
  return (
    <div className={`${theme.glass} rounded-[24px] p-5 flex flex-col gap-3 col-span-2`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className={`${theme.textMain} opacity-70`}><Icon name={iconName} className="w-5 h-5" /></div>
          <span className={`${theme.textMain} font-semibold text-sm`}>{label}</span>
        </div>
        <span className={`font-light text-lg ${theme.textMain}`}>{value}<span className="text-sm">{unit}</span></span>
      </div>
      <input type="range" min={min} max={max} value={value}
        onChange={e => onChange(Number(e.target.value))}
        className="w-full h-1.5 rounded-full appearance-none cursor-pointer bg-black/20"
        style={{ accentColor: theme.accent }} />
    </div>
  );
}

// ============================================================
// MiniWidget — compact stat tile (soil moisture, water level…)
// ============================================================
export function MiniWidget({ label, value, subValue, iconName, theme }) {
  return (
    <div className={`${theme.glass} rounded-[24px] p-5 flex flex-col justify-between`}>
      <div className="flex items-center justify-between mb-3">
        <span className={`${theme.textMain} opacity-70`}><Icon name={iconName} className="w-5 h-5" /></span>
        <span className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest`}>{label}</span>
      </div>
      <span className={`${theme.textMain} text-2xl font-light tracking-tight`}>{value}</span>
      <p className={`${theme.textSub} text-[10px] font-medium mt-1`}>{subValue}</p>
    </div>
  );
}

// ============================================================
// BarChart — simple bar chart used in MeasurementsTab
// ============================================================
export function BarChart({ title, data, theme, iconName, unit }) {
  const isEmpty = data.length === 0;
  const maxVal = !isEmpty ? Math.max(...data.map(d => d.value)) : 100;
  const yTicks = [maxVal, maxVal * 0.66, maxVal * 0.33, 0].map(v => Math.round(v));

  return (
    <GlassCard theme={theme} className="mb-5">
      <div className="flex items-center gap-3 mb-6">
        <Icon name={iconName} className={`w-5 h-5 ${theme.textMain} opacity-80`} />
        <h3 className={`${theme.textMain} font-semibold text-lg tracking-tight`}>{title}</h3>
      </div>
      {isEmpty ? (
        <div className="flex items-center justify-center h-40">
          <p className={`${theme.textSub} text-xs italic`}>No data yet — connect your ESP32 to start recording</p>
        </div>
      ) : (
        <div className="flex h-40 gap-3">
          <div className="flex flex-col justify-between text-[9px] opacity-60 font-bold h-full pb-5 text-current">
            {yTicks.map((v, i) => <span key={i}>{v}{unit}</span>)}
          </div>
          <div className="flex items-end justify-between flex-1 gap-2 h-full">
            {data.map((d, i) => (
              <div key={i} className="flex flex-col items-center flex-1 gap-2 h-full justify-end">
                <div className="w-full rounded-t-md bg-black/10 flex items-end" style={{ height: "100%" }}>
                  <div className="w-full rounded-t-md transition-all duration-1000 ease-out"
                    style={{ height: `${Math.max((d.value / maxVal) * 100, 10)}%`, backgroundColor: theme.chartAccent }} />
                </div>
                <span className={`${theme.textSub} text-[9px] font-bold uppercase`}>{d.label}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </GlassCard>
  );
}

// ============================================================
// ScheduleWidget — time-on / time-off picker for AutomationsTab
// ============================================================
export function ScheduleWidget({ label, on, off, onChangeOn, onChangeOff, iconName, theme, t }) {
  return (
    <div className={`${theme.glass} rounded-[28px] p-6 flex flex-col gap-5`}>
      <div className={`flex items-center gap-3 border-b border-current opacity-80 pb-4`}>
        <div className={theme.textMain}><Icon name={iconName} className="w-5 h-5" /></div>
        <span className={`${theme.textMain} font-semibold text-sm tracking-tight`}>{label}</span>
      </div>
      <div className="flex gap-4">
        {[{ lbl: t("turnOn"), val: on, fn: onChangeOn }, { lbl: t("turnOff"), val: off, fn: onChangeOff }].map(({ lbl, val, fn }) => (
          <div key={lbl} className={`flex-1 ${theme.inputBg} rounded-2xl p-4`}>
            <label className={`${theme.textSub} font-bold text-[10px] mb-2 block uppercase tracking-widest`}>{lbl}</label>
            <input type="time" value={val} onChange={e => fn(e.target.value)}
              className={`w-full bg-transparent ${theme.textMain} text-lg font-light outline-none`}
              style={{ colorScheme: theme.id === "birch" ? "light" : "dark" }} />
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================
// ClimateOverview — hero card on HomeTab, adapts per enclosureType
// ============================================================
export function ClimateOverview({ tempWarm, tempCool, humidity, t, fmtTemp, enclosureType }) {
  const { theme, user } = useApp();
  const isAquarium    = enclosureType === "aquarium";
  const isHydroponics = enclosureType === "hydroponics";
  const gradientC = tempWarm != null && tempCool != null ? (tempWarm - tempCool).toFixed(1) : "--";

  const mainTempLabel = (isAquarium || isHydroponics) ? t("waterTemp") : t("warmSide");
  const hideAirMetrics = isAquarium;

  return (
    <GlassCard theme={theme} className="mb-6 relative overflow-hidden">
      <div className="absolute -right-10 -top-10 w-40 h-40 bg-white opacity-20 rounded-full blur-2xl" />
      <div className="flex justify-between items-start mb-6 relative z-10">
        <div className="flex items-center gap-4">
          <div className={`${theme.textMain} opacity-80`}>
            <Icon name={isAquarium ? "waves" : isHydroponics ? "leaf" : "cloudSun"} className="w-10 h-10" />
          </div>
          <div>
            <h2 className={`${theme.textMain} font-bold text-xl tracking-tight`}>{user.enclosureName}</h2>
            <p className={`${theme.textSub} font-medium text-xs uppercase tracking-widest mt-0.5`}>{user.hubName}</p>
          </div>
        </div>
        <div className="text-right">
          <span className={`text-5xl font-light ${theme.textMain} tracking-tighter leading-none`}>{fmtTemp(tempWarm)}</span>
          <p className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest mt-1`}>{mainTempLabel}</p>
        </div>
      </div>
      {!hideAirMetrics && (
        <div className="flex justify-between mt-4 pt-5 border-t border-current opacity-80 relative z-10">
          {isHydroponics ? (
            <>
              <div className="text-center">
                <p className={`${theme.textMain} font-semibold text-lg`}>1.4 mS</p>
                <p className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest mt-1`}>{t("ecNutrients")}</p>
              </div>
              <div className="text-center">
                <p className={`${theme.textMain} font-semibold text-lg`}>6.1</p>
                <p className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest mt-1`}>{t("phLevel")}</p>
              </div>
              <div className="text-center">
                <p className={`${theme.textMain} font-semibold text-lg`}>{humidity != null ? `${humidity}%` : "--"}</p>
                <p className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest mt-1`}>{t("humidity")}</p>
              </div>
            </>
          ) : (
            [
              { val: fmtTemp(tempCool), lbl: t("coolSide") },
              { val: `${gradientC}°`,   lbl: t("gradient")  },
              { val: humidity != null ? `${humidity}%` : "--", lbl: t("humidity") },
            ].map(({ val, lbl }) => (
              <div key={lbl} className="text-center">
                <p className={`${theme.textMain} font-semibold text-lg`}>{val}</p>
                <p className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest mt-1`}>{lbl}</p>
              </div>
            ))
          )}
        </div>
      )}
    </GlassCard>
  );
}

// ============================================================
// ErrorToast — visible error banner (replaces silent catch blocks)
// ============================================================
export function ErrorToast({ message, onDismiss, t }) {
  const { theme } = useApp();
  return (
    <div className="mx-6 mb-4 bg-red-900/60 border border-red-500/60 rounded-2xl p-4 flex items-center justify-between gap-3 backdrop-blur-md">
      <div className="flex items-center gap-2">
        <Icon name="xCircle" className="w-4 h-4 text-red-300 flex-shrink-0" />
        <span className="text-red-200 font-medium text-xs">{message}</span>
      </div>
      <button onClick={onDismiss}
        className="text-red-300 hover:text-red-100 text-[10px] font-bold uppercase tracking-widest flex-shrink-0">
        {t("errDismiss")}
      </button>
    </div>
  );
}

// ============================================================
// TInput — themed text/date input
// Must be defined OUTSIDE any rendering component so React never
// treats it as a new component type on re-render (kills focus).
// ============================================================
export function TInput({ ph, val, set, type = "text" }) {
  const { theme } = useApp();
  return (
    <input type={type} placeholder={ph} value={val} onChange={e => set(e.target.value)}
      className={`w-full ${theme.inputBg} ${theme.textMain} rounded-xl p-3 outline-none text-sm`}
      style={type === "date" ? { colorScheme: theme.id === "birch" ? "light" : "dark" } : {}} />
  );
}
