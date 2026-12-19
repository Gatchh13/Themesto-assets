import React from "react";
import { useApp } from "../context/AppContext";
import Icon from "../components/Icon";
import { MiniWidget, ClimateOverview } from "../components/ui";

function HomeTab({ t, sensors, soilMoisture, waterLevel, pH, targetSoilMoisture, applyPreset, quickMist, fmtTemp, enclosureType }) {
  const { theme } = useApp();
  return (
    <div>
      <ClimateOverview tempWarm={sensors.tempWarm} tempCool={sensors.tempCool} humidity={sensors.humidity} t={t} fmtTemp={fmtTemp} enclosureType={enclosureType} />

      {/* Mini widgets */}
      <div className="flex gap-4 mb-8 overflow-x-auto pb-2">
        {/* Only sensors that are actually fitted (the ESP32 reports missing ones as null) */}
        {soilMoisture != null && <div className="min-w-[140px]"><MiniWidget label={t("soilMoisture")} value={`${soilMoisture}%`} subValue={`${t("target")}: ${targetSoilMoisture}%`} iconName="leaf"  theme={theme} /></div>}
        {waterLevel   != null && <div className="min-w-[140px]"><MiniWidget label={t("waterLevel")}   value={`${waterLevel}%`}   subValue={t("minMax")}                                iconName="waves" theme={theme} /></div>}
        {pH           != null && <div className="min-w-[140px]"><MiniWidget label={t("waterPH")}      value={pH}                 subValue="Optimal: 6.5–7.5"                           iconName="flask" theme={theme} /></div>}
      </div>

      {/* Quick actions */}
      <h2 className={`${theme.textMain} font-semibold text-xl tracking-tight mb-4`}>{t("quickActions")}</h2>
      <div className="flex gap-3 mb-8 overflow-x-auto pb-2">
        {[
          { label: t("dayMode"),   icon: "sun",     fn: () => applyPreset("day")   },
          { label: t("nightMode"), icon: "moon",    fn: () => applyPreset("night") },
          { label: t("quickMist"), icon: "droplet", fn: quickMist                  },
        ].map(({ label, icon, fn }) => (
          <button key={label} onClick={fn}
            className={`flex-1 min-w-[100px] py-4 rounded-2xl flex flex-col items-center gap-2 ${theme.glass} active:scale-95 transition-all`}>
            <Icon name={icon} className={`w-6 h-6 ${theme.textMain}`} />
            <span className={`${theme.textMain} text-xs font-bold`}>{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
export default HomeTab;
