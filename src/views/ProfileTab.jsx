import React from "react";
import { useApp } from "../context/AppContext";
import Icon from "../components/Icon";
import { GlassCard } from "../components/ui";

function ProfileTab({ t, user, setTab, setShowLogoutConfirm }) {
  const { theme } = useApp();
  return (
    <div className="flex flex-col gap-4">
      <h2 className={`${theme.textMain} font-semibold text-2xl mb-2 tracking-tight`}>{t("settingsProfile")}</h2>
      <div className={`${theme.glass} rounded-[32px] overflow-hidden`}>
        {[
          { label: t("myAccount"),      sub: user.name,                         icon:"user",     target:"EditAccount"     },
          { label: t("hardwareCatalog"), sub: "ESP32, sensors & wiring reference", icon:"chip",     target:"HardwareCatalog" },
          { label: t("speciesBrowser"), sub: t("speciesBrowserSub"),             icon:"leaf",     target:"SpeciesProfiles" },
          { label: t("appPrefs"),       sub: "Connection, units, notifications", icon:"settings", target:"AppPrefs"        },
        ].map(({ label, sub, icon, target }, i, arr) => (
          <div key={label} onClick={() => setTab(target)}
            className={`flex items-center gap-4 p-6 ${i < arr.length - 1 ? "border-b border-white/10" : ""} cursor-pointer hover:bg-white/5 transition-colors`}>
            <div className="p-4 rounded-full bg-white/10"><Icon name={icon} className={`w-6 h-6 ${theme.textMain}`} /></div>
            <div className="flex-1">
              <h3 className={`${theme.textMain} font-semibold text-lg tracking-tight`}>{label}</h3>
              <p className={`${theme.textSub} text-xs mt-0.5`}>{sub}</p>
            </div>
            <Icon name="chevronRight" className={`w-5 h-5 ${theme.textSub}`} />
          </div>
        ))}
      </div>
      <button onClick={() => setShowLogoutConfirm(true)}
        className="w-full mt-2 py-4 rounded-2xl font-bold text-sm bg-red-500/80 text-white active:scale-95 transition-transform border border-red-400/50">
        {t("secureLogOut")}
      </button>
    </div>
  );
}

export default ProfileTab;
