import React, { useState } from "react";
import { useApp } from "../context/AppContext";
import Icon from "../components/Icon";
import { GlassCard, TInput } from "../components/ui";
import PinDots from "../components/auth/PinDots";
import PinKeypad from "../components/auth/PinKeypad";

function EditAccountTab({ t, user, setUser, setTab }) {
  const { theme } = useApp();
  const [newPin,     setNewPin]     = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [pinStep,    setPinStep]    = useState("idle"); // "idle" | "new" | "confirm"
  const [pinError,   setPinError]   = useState("");
  const [pinSaved,   setPinSaved]   = useState(false);

  const handlePinPress = digit => {
    if (pinStep === "new") {
      if (newPin.length >= 4) return;
      const next = newPin + digit;
      setNewPin(next);
      if (next.length === 4) setPinStep("confirm");
    } else if (pinStep === "confirm") {
      if (confirmPin.length >= 4) return;
      const next = confirmPin + digit;
      setConfirmPin(next);
      if (next.length === 4) {
        if (next === newPin) {
          setUser({ ...user, pin: next });
          setPinStep("idle"); setNewPin(""); setConfirmPin(""); setPinError(""); setPinSaved(true);
          setTimeout(() => setPinSaved(false), 2500);
        } else {
          setPinError(t("pinMismatch")); setConfirmPin(""); setPinStep("new"); setNewPin("");
        }
      }
    }
  };
  const handlePinDelete = () => {
    if (pinStep === "new")     setNewPin(p => p.slice(0, -1));
    if (pinStep === "confirm") setConfirmPin(p => p.slice(0, -1));
  };

  return (
    <div className="flex flex-col gap-4">
      <h2 className={`${theme.textMain} font-semibold text-2xl mb-2 tracking-tight`}>{t("myAccount")}</h2>
      <GlassCard theme={theme} className="flex flex-col gap-5">
        {[
          { label: t("displayName"),   key:"name",          type:"text" },
          { label: t("enclosureName"), key:"enclosureName", type:"text" },
          { label: t("hubDesig"),      key:"hubName",       type:"text" },
        ].map(({ label, key, type }) => (
          <div key={key}>
            <label className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest block mb-2`}>{label}</label>
            <input type={type} value={user[key] || ""} onChange={e => setUser({ ...user, [key]: e.target.value })}
              className={`w-full ${theme.inputBg} ${theme.textMain} rounded-xl p-4 outline-none text-sm font-semibold border border-transparent focus:border-white/30 transition-colors`} />
          </div>
        ))}
        <button onClick={() => setTab("Profile")} className="w-full mt-2 py-4 rounded-xl font-bold text-sm active:scale-95 transition-transform"
          style={{ backgroundColor: theme.accent, color: theme.bg }}>{t("saveConfigs")}</button>
      </GlassCard>

      {/* Change PIN */}
      <GlassCard theme={theme} className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <p className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest`}>{t("createPin")}</p>
          {pinSaved && <span className="text-green-400 text-[10px] font-bold uppercase tracking-widest">✓ Saved</span>}
        </div>
        {pinStep === "idle" ? (
          <button onClick={() => { setPinStep("new"); setPinError(""); }}
            className={`w-full py-3 rounded-xl font-bold text-sm ${theme.glass} ${theme.textMain}`}>
            Change PIN
          </button>
        ) : (
          <>
            <p className={`${theme.textMain} text-sm font-semibold text-center`}>
              {pinStep === "new" ? t("createPin") : t("confirmPin")}
            </p>
            {pinError && <p className="text-red-400 text-xs text-center font-bold">{pinError}</p>}
            <PinDots length={4} filled={pinStep === "new" ? newPin.length : confirmPin.length} theme={theme} error={!!pinError} />
            <PinKeypad onPress={handlePinPress} onDelete={handlePinDelete} theme={theme} />
            <button onClick={() => { setPinStep("idle"); setNewPin(""); setConfirmPin(""); setPinError(""); }}
              className={`w-full py-2 text-xs font-bold uppercase tracking-widest ${theme.textSub}`}>{t("back")}</button>
          </>
        )}
      </GlassCard>
    </div>
  );
}

export default EditAccountTab;
