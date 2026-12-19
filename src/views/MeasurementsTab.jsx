import React from "react";
import { useApp } from "../context/AppContext";
import Icon from "../components/Icon";
import { BarChart, GlassCard } from "../components/ui";

function MeasurementsTab({ t, sensorHistory, chartTimeRange, setChartTimeRange, buildChartData, stabilityScore, fmtTemp, enclosureType }) {
  const { theme } = useApp();
  const isAquarium    = enclosureType === "aquarium";
  const isHydroponics = enclosureType === "hydroponics";
  const hideHumidity  = isAquarium; // aquariums have no air humidity reading
  const s = stabilityScore();
  const scoreColor = s.score === null ? "#A1A896" : s.score >= 90 ? "#4ade80" : s.score >= 75 ? "#a3e635" : s.score >= 55 ? "#facc15" : "#f87171";
  const isLive = sensorHistory.length >= 2;
  return (
    <div className="flex flex-col gap-4">
      {/* Stability score card */}
      <GlassCard theme={theme} className="flex flex-col gap-4 mb-2">
        <div className="flex justify-between items-center">
          <div>
            <h2 className={`${theme.textMain} font-bold text-2xl tracking-tight`}>{t("stabilityScore")}</h2>
            <p className={`${theme.textSub} font-medium text-xs mt-0.5`}>{isLive ? t("stabilitySub") : "Accumulating data…"}</p>
          </div>
          <div className="w-16 h-16 rounded-full border-4 flex items-center justify-center bg-black/20" style={{ borderColor: scoreColor }}>
            <span className={`${theme.textMain} font-bold text-lg`} style={{ color: scoreColor }}>
              {s.score !== null ? `${s.score}%` : "—"}
            </span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 pt-4 border-t border-current opacity-80">
          <div><p className={`${theme.textSub} text-[9px] uppercase tracking-widest`}>{t("tempVar")}</p><p className={`${theme.textMain} font-bold text-sm`}>{s.tempVar !== null ? `±${s.tempVar}°C` : "—"}</p></div>
          {!hideHumidity && <div><p className={`${theme.textSub} text-[9px] uppercase tracking-widest`}>{t("humAdherence")}</p><p className={`${theme.textMain} font-bold text-sm`}>{s.humAdh !== null ? `${s.humAdh}%` : "—"}</p></div>}
        </div>
        {!isLive && <p className={`${theme.textSub} text-[10px] italic text-center pt-2 border-t border-current opacity-60`}>Connect to your ESP32 to start recording live data</p>}
      </GlassCard>

      {/* Chart controls + charts */}
      <div className="flex items-center justify-between mb-2 mt-4">
        <div>
          <h2 className={`${theme.textMain} font-semibold text-xl tracking-tight`}>{t("dataAnalytics")}</h2>
          <p className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest mt-1`}>
            {isLive ? `${sensorHistory.length} readings recorded` : new Date().toLocaleDateString()}
          </p>
        </div>
        <div className="flex bg-black/10 rounded-full p-1 border border-white/10">
          {["Day","Week","Month"].map(r => (
            <button key={r} onClick={() => setChartTimeRange(r)}
              className={`px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all ${chartTimeRange === r ? "shadow-md" : `${theme.textMain} opacity-60`}`}
              style={chartTimeRange === r ? { backgroundColor: theme.accent, color: theme.bg } : {}}>
              {r}
            </button>
          ))}
        </div>
      </div>
      <h3 className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest mt-2 ml-1`}>
        {isAquarium || isHydroponics ? t("waterTemp") : t("atmospheric")}
      </h3>
      <BarChart title={isAquarium || isHydroponics ? t("waterTemp") : t("temp")} data={buildChartData("temp", chartTimeRange)} theme={theme} iconName="thermometer" unit="°C" />
      {!hideHumidity && (
        <BarChart title={t("humidity")} data={buildChartData("hum", chartTimeRange)} theme={theme} iconName="droplet" unit="%" />
      )}
      <h3 className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest mt-4 ml-1`}>
        {isAquarium ? t("bottomSubstrate") : isHydroponics ? t("phLevel") : t("subAndWater")}
      </h3>
      <BarChart title={isAquarium ? t("bottomSubstrate") : isHydroponics ? t("phLevel") : t("soilMoisture")} data={buildChartData("soil", chartTimeRange)} theme={theme} iconName="leaf" unit={isHydroponics ? "" : "%"} />
    </div>
  );
}

export default MeasurementsTab;
