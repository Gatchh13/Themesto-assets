import React, { useState } from "react";
import { useApp, THEMES } from "../context/AppContext";
import Icon from "../components/Icon";
import { GlassCard, TInput } from "../components/ui";

function AppPrefsTab({ t, espIp, setEspIp, espKey, setEspKey, tempUnit, setTempUnit, weightUnit, setWeightUnit, notifThresh, setNotifThresh, notifOffline, setNotifOffline, autoTheme, setAutoTheme, darkThemeIdx, setDarkThemeIdx, lightThemeIdx, setLightThemeIdx, terrariums, activeTerrariumId, setActiveTerrariumId, addTerrarium, updateTerrarium, savePrefs, prefsSavedMsg }) {
  const { theme } = useApp();
  const [notifStatus, setNotifStatus] = useState(Notification?.permission || "default");
  const [newTName, setNewTName] = useState("");
  const [showAddT, setShowAddT] = useState(false);
  const [expandedT, setExpandedT] = useState(null); // id of terrarium whose IP fields are expanded

  const requestNotifications = async () => {
    if (!("Notification" in window)) return;
    const result = await Notification.requestPermission();
    setNotifStatus(result);
  };

  return (
    <div className="flex flex-col gap-4">
      <h2 className={`${theme.textMain} font-semibold text-2xl mb-2 tracking-tight`}>{t("appPrefsTitle")}</h2>

      {/* Connection — global fallback */}
      <p className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest ml-1`}>{t("connectionSettings")}</p>
      <GlassCard theme={theme} className="flex flex-col gap-5">
        <div>
          <label className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest block mb-1`}>{t("espIpAddress")}</label>
          <p className={`${theme.textSub} text-[10px] mb-2`}>{t("espIpSub")}</p>
          <input type="text" value={espIp} onChange={e => setEspIp(e.target.value)} placeholder="192.168.1.100"
            className={`w-full ${theme.inputBg} ${theme.textMain} rounded-xl p-4 outline-none text-sm font-mono border border-transparent focus:border-white/30 transition-colors`} />
        </div>
        <div>
          <label className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest block mb-1`}>{t("apiKeyLabel")}</label>
          <p className={`${theme.textSub} text-[10px] mb-2`}>{t("apiKeySub")}</p>
          <input type="password" value={espKey} onChange={e => setEspKey(e.target.value)}
            className={`w-full ${theme.inputBg} ${theme.textMain} rounded-xl p-4 outline-none text-sm font-mono border border-transparent focus:border-white/30 transition-colors`} />
        </div>
      </GlassCard>

      {/* Terrariums — each has its own IP/key */}
      <p className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest ml-1 mt-2`}>{t("terrariums")}</p>
      <GlassCard theme={theme} className="flex flex-col gap-3">
        {terrariums.map(ter => (
          <div key={ter.id} className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Icon name="home" className={`w-4 h-4 ${theme.textMain}`} />
                <span className={`${theme.textMain} text-sm font-medium`}>{ter.name}</span>
                {ter.id === activeTerrariumId && (
                  <span className="text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full"
                    style={{ backgroundColor: theme.accent, color: theme.bg }}>{t("activeTerrarium")}</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {ter.id !== activeTerrariumId && (
                  <button onClick={() => setActiveTerrariumId(ter.id)}
                    className={`text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-lg ${theme.glass} ${theme.textMain}`}>
                    {t("switchTerrarium")}
                  </button>
                )}
                <button onClick={() => setExpandedT(expandedT === ter.id ? null : ter.id)}
                  className={`${theme.textSub} p-1`}>
                  <Icon name={expandedT === ter.id ? "chevronLeft" : "settings"} className="w-4 h-4" />
                </button>
              </div>
            </div>
            {expandedT === ter.id && (
              <div className={`flex flex-col gap-2 pl-7 pt-2 border-t border-white/10`}>
                <div>
                  <label className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest block mb-1`}>{t("espIpAddress")}</label>
                  <input type="text" value={ter.ip || ""} placeholder="192.168.1.100"
                    onChange={e => updateTerrarium(ter.id, { ip: e.target.value })}
                    className={`w-full ${theme.inputBg} ${theme.textMain} rounded-xl p-3 outline-none text-xs font-mono`} />
                </div>
                <div>
                  <label className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest block mb-1`}>{t("apiKeyLabel")}</label>
                  <input type="password" value={ter.apiKey || ""} placeholder="API key"
                    onChange={e => updateTerrarium(ter.id, { apiKey: e.target.value })}
                    className={`w-full ${theme.inputBg} ${theme.textMain} rounded-xl p-3 outline-none text-xs font-mono`} />
                </div>
              </div>
            )}
          </div>
        ))}
        {showAddT ? (
          <div className="flex gap-2 pt-2 border-t border-white/10">
            <input type="text" placeholder={t("terrariumName")} value={newTName} onChange={e => setNewTName(e.target.value)}
              className={`flex-1 ${theme.inputBg} ${theme.textMain} rounded-xl p-3 outline-none text-sm`} />
            <button onClick={() => { if (newTName.trim()) { addTerrarium(newTName.trim()); setNewTName(""); setShowAddT(false); } }}
              className="px-3 py-2 rounded-xl font-bold text-sm" style={{ backgroundColor: theme.accent, color: theme.bg }}>{t("save")}</button>
          </div>
        ) : (
          <button onClick={() => setShowAddT(true)} className={`text-[10px] font-bold uppercase tracking-widest pt-2 border-t border-white/10 ${theme.textSub} text-left`}>
            + {t("addTerrarium")}
          </button>
        )}
      </GlassCard>

      {/* Display */}
      <p className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest ml-1 mt-2`}>{t("displaySettings")}</p>
      <GlassCard theme={theme} className="flex flex-col gap-4">
        {/* Temperature unit */}
        <div className="flex items-center justify-between">
          <p className={`${theme.textMain} font-semibold text-sm`}>{t("temperatureUnit")}</p>
          <div className="flex bg-black/20 rounded-full p-1">
            {["C","F"].map(u => (
              <button key={u} onClick={() => setTempUnit(u)}
                className="px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-widest transition-all"
                style={tempUnit === u ? { backgroundColor: theme.accent, color: theme.bg } : {}}>
                °{u}
              </button>
            ))}
          </div>
        </div>
        {/* Weight unit */}
        <div className="flex items-center justify-between">
          <p className={`${theme.textMain} font-semibold text-sm`}>{t("weightUnit")}</p>
          <div className="flex bg-black/20 rounded-full p-1">
            {["g","kg","oz","lb"].map(u => (
              <button key={u} onClick={() => setWeightUnit(u)}
                className="px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-widest transition-all"
                style={weightUnit === u ? { backgroundColor: theme.accent, color: theme.bg } : {}}>
                {u}
              </button>
            ))}
          </div>
        </div>
        {/* Auto theme */}
        <div className="flex items-center justify-between">
          <div>
            <p className={`${theme.textMain} font-semibold text-sm`}>{t("autoTheme")}</p>
            <p className={`${theme.textSub} text-[10px] mt-0.5`}>{t("autoThemeSub")}</p>
          </div>
          <button onClick={() => setAutoTheme(v => !v)}
            className="relative w-10 h-5 rounded-full transition-colors duration-300 border border-white/20 flex-shrink-0"
            style={{ backgroundColor: autoTheme ? theme.accent : "#334155" }}>
            <span className={`absolute top-[1.5px] w-4 h-4 bg-white rounded-full transition-all duration-300 shadow-sm ${autoTheme ? "left-5" : "left-1"}`} />
          </button>
        </div>
        {autoTheme && (
          <div className="flex flex-col gap-3 pl-2 border-l-2 border-white/10">
            {[{ label: t("autoThemeLight"), val: lightThemeIdx, set: setLightThemeIdx }, { label: t("autoThemeDark"), val: darkThemeIdx, set: setDarkThemeIdx }].map(({ label, val, set }) => (
              <div key={label} className="flex items-center justify-between">
                <p className={`${theme.textSub} text-xs`}>{label}</p>
                <div className="flex bg-black/20 rounded-full p-0.5">
                  {THEMES.map((th, i) => (
                    <button key={th.id} onClick={() => set(i)}
                      className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all"
                      style={val === i ? { backgroundColor: theme.accent, color: theme.bg } : {}}>
                      {th.name}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </GlassCard>

      {/* Notifications */}
      <p className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest ml-1 mt-2`}>{t("notificationsLabel")}</p>
      <GlassCard theme={theme} className="flex flex-col gap-4">
        {/* Browser notification permission */}
        <div className="flex items-center justify-between">
          <div>
            <p className={`${theme.textMain} text-sm font-medium`}>{t("notifEnable")}</p>
            {notifStatus === "denied" && <p className="text-red-400 text-[10px] mt-0.5">{t("notifDenied")}</p>}
            {notifStatus === "granted" && <p className="text-green-400 text-[10px] mt-0.5">{t("notifGranted")}</p>}
          </div>
          {notifStatus !== "granted" && notifStatus !== "denied" && (
            <button onClick={requestNotifications}
              className="text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-lg"
              style={{ backgroundColor: theme.accent, color: theme.bg }}>
              Enable
            </button>
          )}
        </div>
        {[{ label: t("notifThresholds"), val: notifThresh, set: setNotifThresh }, { label: t("notifOffline"), val: notifOffline, set: setNotifOffline }].map(({ label, val, set }) => (
          <div key={label} className="flex items-center justify-between">
            <p className={`${theme.textMain} text-sm font-medium flex-1 pr-4`}>{label}</p>
            <button onClick={() => set(v => !v)}
              className="relative w-10 h-5 rounded-full transition-colors duration-300 border border-white/20"
              style={{ backgroundColor: val ? theme.accent : "#334155" }}>
              <span className={`absolute top-[1.5px] w-4 h-4 bg-white rounded-full transition-all duration-300 shadow-sm ${val ? "left-5" : "left-1"}`} />
            </button>
          </div>
        ))}
      </GlassCard>

      <button onClick={savePrefs} className="w-full mt-2 py-4 rounded-2xl font-bold text-sm active:scale-95 transition-transform"
        style={{ backgroundColor: theme.accent, color: theme.bg }}>
        {prefsSavedMsg ? `✓ ${t("prefsSaved")}` : t("savePrefs")}
      </button>
    </div>
  );
}
export default AppPrefsTab;
