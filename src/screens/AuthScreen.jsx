import React, { useState } from "react";
import { THEMES } from "../context/AppContext";
import { T } from "../i18n/translations";
import Icon from "../components/Icon";
import PinDots from "../components/auth/PinDots";
import PinKeypad from "../components/auth/PinKeypad";
import ProfileAvatar from "../components/auth/ProfileAvatar";

// Colour palette for generated profile avatars
const AVATAR_COLORS = [
  "#6EE7B7","#93C5FD","#FCA5A5","#FCD34D","#A78BFA",
  "#34D399","#60A5FA","#F87171","#FBBF24","#C084FC",
  "#2DD4BF","#818CF8","#FB923C","#4ADE80","#E879F9",
];
const pickColor = () => AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];

function AuthScreen({ users, onLogin, onAddUser, themeIndex, setThemeIndex, lang, setLang }) {
  const theme = THEMES[themeIndex] ?? THEMES[1];
  const t = k => T[lang][k] || k;

  // Three views: "grid" | "pin" | "create"
  const [view,         setView]         = useState(users.length === 0 ? "create" : "grid");
  const [selectedUser, setSelectedUser] = useState(null); // user object being PIN-authenticated

  // Create profile state
  const [setupStep,  setSetupStep]  = useState("name"); // "name" | "create" | "confirm"
  const [nameInput,  setNameInput]  = useState("");
  const [firstPin,   setFirstPin]   = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [setupError, setSetupError] = useState("");

  // PIN login state
  const [loginPin,   setLoginPin]   = useState("");
  const [loginError, setLoginError] = useState("");
  const [shake,      setShake]      = useState(false);

  // Derived for setup
  const activePin = setupStep === "create" ? firstPin : confirmPin;

  // ── Reset all state back to grid ──
  const goToGrid = () => {
    setView("grid");
    setSelectedUser(null);
    setLoginPin(""); setLoginError(""); setShake(false);
    setSetupStep("name"); setNameInput(""); setFirstPin(""); setConfirmPin(""); setSetupError("");
  };

  // ── Create profile handlers ──
  const handleSetupPress = digit => {
    if (activePin.length >= 4) return;
    const next = activePin + digit;
    if (setupStep === "create")  setFirstPin(next);
    if (setupStep === "confirm") setConfirmPin(next);
    setSetupError("");
    if (next.length === 4) {
      if (setupStep === "create") {
        setTimeout(() => setSetupStep("confirm"), 120);
      } else if (setupStep === "confirm") {
        if (next === firstPin) {
          const newUser = { id: `u-${Date.now()}`, name: nameInput.trim(), pin: next, color: pickColor(), enclosureName: "My Enclosure", hubName: "Zone 1 Hub" };
          onAddUser(newUser); // parent saves to array and logs in
        } else {
          setShake(true);
          setTimeout(() => { setShake(false); setConfirmPin(""); setSetupError(t("pinMismatch")); }, 500);
        }
      }
    }
  };
  const handleSetupDelete = () => {
    if (setupStep === "create")  setFirstPin(p  => p.slice(0, -1));
    if (setupStep === "confirm") setConfirmPin(p => p.slice(0, -1));
    setSetupError("");
  };

  // ── PIN login handlers ──
  const handleLoginPress = digit => {
    if (loginPin.length >= 4) return;
    const next = loginPin + digit;
    setLoginPin(next);
    setLoginError("");
    if (next.length === 4) {
      if (next === selectedUser.pin) {
        onLogin(selectedUser.id);
      } else {
        setShake(true);
        setTimeout(() => { setShake(false); setLoginPin(""); setLoginError(t("wrongPin")); }, 500);
      }
    }
  };
  const handleLoginDelete = () => { setLoginPin(p => p.slice(0, -1)); setLoginError(""); };

  // ── Shared chrome ──
  const controls = (
    <div className="absolute top-12 right-6 flex gap-3 z-10">
      <button onClick={() => setLang(lang === "en" ? "es" : "en")} className={`p-3 rounded-full ${theme.glass} font-bold text-xs ${theme.textMain}`}>{lang.toUpperCase()}</button>
      <button onClick={() => setThemeIndex((themeIndex + 1) % THEMES.length)} className={`p-3 rounded-full ${theme.glass}`}><Icon name="palette" className={`w-5 h-5 ${theme.textMain}`} /></button>
    </div>
  );
  const ambientBg = (
    <>
      <div className="absolute top-0 left-1/4 w-64 h-64 rounded-full blur-3xl opacity-20 pointer-events-none" style={{ backgroundColor: theme.accent }} />
      <div className="absolute bottom-0 right-1/4 w-48 h-48 rounded-full blur-3xl opacity-10 pointer-events-none" style={{ backgroundColor: theme.accent }} />
    </>
  );
  const wrap = children => (
    <div className={`min-h-screen flex flex-col justify-center items-center px-6 ${theme.bg} transition-colors duration-700 relative overflow-hidden`} style={{ fontFamily:"'Inter', sans-serif" }}>
      {ambientBg}{controls}{children}
    </div>
  );

  // ════════════════════
  // VIEW 1 — PROFILE GRID
  // ════════════════════
  if (view === "grid") return wrap(
    <div className="flex flex-col items-center gap-10 w-full max-w-sm z-10">
      <div className="text-center">
        <h1 className={`font-light tracking-tighter text-4xl ${theme.textMain} mb-2`}>Themestos</h1>
        <p className={`${theme.textSub} font-bold text-xs uppercase tracking-widest`}>{t("whoIsLoggingIn")}</p>
      </div>

      {/* Profile grid */}
      <div className="flex flex-wrap justify-center gap-8">
        {users.map(u => (
          <ProfileAvatar key={u.id} user={u} onClick={() => { setSelectedUser(u); setLoginPin(""); setLoginError(""); setView("pin"); }} />
        ))}

        {/* Add profile button */}
        <button onClick={() => { setSetupStep("name"); setNameInput(""); setFirstPin(""); setConfirmPin(""); setSetupError(""); setView("create"); }}
          className="flex flex-col items-center gap-3 group active:scale-95 transition-transform">
          <div className={`w-20 h-20 rounded-full flex items-center justify-center text-3xl font-light border-2 border-dashed border-white/30 ${theme.glass} group-hover:border-white/60 transition-colors`}>
            <span className={`${theme.textSub} text-4xl font-extralight leading-none`}>+</span>
          </div>
          <span className={`${theme.textSub} text-sm font-semibold tracking-tight`}>{t("addProfile")}</span>
        </button>
      </div>
    </div>
  );

  // ════════════════════
  // VIEW 2 — PIN ENTRY
  // ════════════════════
  if (view === "pin") return wrap(
    <div className="flex flex-col items-center w-full max-w-sm z-10">
      {/* Selected user avatar */}
      <div className="w-24 h-24 rounded-full flex items-center justify-center text-4xl font-bold mb-4 shadow-xl border-2 border-white/30"
        style={{ backgroundColor: selectedUser.color, color: "#1a1a2e" }}>
        {selectedUser.name.charAt(0).toUpperCase()}
      </div>
      <p className={`${theme.textSub} font-bold text-xs uppercase tracking-widest mb-1`}>{t("welcomeBack")}</p>
      <h2 className={`font-bold text-3xl tracking-tight ${theme.textMain} mb-6`}>{selectedUser.name}</h2>

      <p className={`${theme.textSub} text-xs font-bold uppercase tracking-widest mb-0`}>{t("enterPin")}</p>
      <div className={`transition-all duration-150 ${shake ? "translate-x-3" : ""}`}>
        <PinDots length={4} filled={loginPin.length} theme={theme} error={!!loginError} />
      </div>
      {loginError
        ? <p className="text-red-400 text-xs text-center font-bold mb-4 -mt-2">{loginError}</p>
        : <div className="mb-4" />}

      <PinKeypad onPress={handleLoginPress} onDelete={handleLoginDelete} theme={theme} />

      <button onClick={goToGrid} className={`mt-6 ${theme.textSub} text-[10px] font-bold uppercase tracking-widest opacity-60 hover:opacity-100 transition-opacity py-2`}>
        {t("backToProfiles")}
      </button>
    </div>
  );

  // ════════════════════
  // VIEW 3 — CREATE PROFILE
  // ════════════════════
  return wrap(
    <div className="flex flex-col items-center w-full z-10">
      <div className="text-center mb-8">
        <h1 className={`font-light tracking-tighter text-5xl ${theme.textMain} mb-2`}>Themestos</h1>
        <p className={`${theme.textSub} font-medium tracking-widest text-xs uppercase`}>Environmental Control Interface</p>
      </div>

      <div className={`${theme.glass} rounded-[40px] p-8 w-full max-w-sm`}>
        {setupStep === "name" && (
          <>
            <h2 className={`${theme.textMain} font-bold text-2xl tracking-tight mb-1`}>{t("getStarted")}</h2>
            <p className={`${theme.textSub} text-sm mb-8`}>Let's set up your profile.</p>
            <div className="mb-6">
              <label className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest block mb-2`}>{t("displayName")}</label>
              <input autoFocus type="text" value={nameInput} onChange={e => setNameInput(e.target.value)}
                placeholder="Your name"
                className={`w-full ${theme.inputBg} ${theme.textMain} rounded-2xl p-4 outline-none text-lg font-semibold border border-transparent focus:border-white/30 transition-colors`} />
            </div>
            <button onClick={() => { if (nameInput.trim()) setSetupStep("create"); }}
              disabled={!nameInput.trim()}
              className="w-full font-bold py-4 rounded-2xl transition-transform active:scale-95 shadow-lg disabled:opacity-40"
              style={{ backgroundColor: theme.accent, color: theme.bg }}>
              Continue →
            </button>
            {users.length > 0 && (
              <button onClick={goToGrid} className={`w-full mt-4 text-xs font-bold uppercase tracking-widest ${theme.textSub} py-2`}>
                {t("backToProfiles")}
              </button>
            )}
          </>
        )}

        {(setupStep === "create" || setupStep === "confirm") && (
          <>
            <h2 className={`${theme.textMain} font-bold text-2xl tracking-tight mb-1`}>
              {setupStep === "create" ? t("createPin") : t("confirmPin")}
            </h2>
            <p className={`${theme.textSub} text-sm mb-2`}>
              {setupStep === "create" ? "This PIN secures your profile." : "Re-enter to confirm."}
            </p>
            <div className={`transition-all duration-300 ${shake ? "translate-x-2" : ""}`}>
              <PinDots length={4} filled={activePin.length} theme={theme} error={!!setupError} />
            </div>
            {setupError && <p className="text-red-400 text-xs text-center font-bold mb-2 -mt-2">{setupError}</p>}
            <PinKeypad onPress={handleSetupPress} onDelete={handleSetupDelete} theme={theme} />
            <button onClick={() => { setSetupStep("create"); setFirstPin(""); setConfirmPin(""); setSetupError(""); }}
              className={`w-full mt-4 text-xs font-bold uppercase tracking-widest ${theme.textSub} py-2`}>
              ← {t("back")}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// ============================================================
// 🦎 DASHBOARD  — thin orchestrator
// Navigation has two layers:
//   layer = "hub"       → Terrarium Hub (landing screen, no pill bar)
//   layer = "enclosure" → Inside a specific terrarium (pill bar visible)
// ============================================================
const ENCLOSURE_TABS = ["Home", "Terrarium", "Ecosystem", "Controls", "Measurements", "Automations", "Alerts"];

export default AuthScreen;
