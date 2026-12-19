import React, { useState } from "react";
import Icon from "../components/Icon";
import { GlassCard } from "../components/ui";

function ConsumablesSection({ t, theme, consumables, setConsumables, todayStr }) {
  const [showForm,   setShowForm]   = useState(false);
  const [draft,      setDraft]      = useState({ name:"", installDate: todayStr, lifespanMonths:"" });

  const deleteConsumable = id => setConsumables(p => p.filter(c => c.id !== id));

  const handleAdd = e => {
    e.preventDefault();
    if (!draft.name.trim() || !draft.installDate || !draft.lifespanMonths) return;
    setConsumables(p => [...p, { id: Date.now(), name: draft.name.trim(), installDate: draft.installDate, lifespanMonths: parseFloat(draft.lifespanMonths) }]);
    setDraft({ name:"", installDate: todayStr, lifespanMonths:"" });
    setShowForm(false);
  };

  // Calculate lifespan stats for one consumable
  const calcStats = ({ installDate, lifespanMonths }) => {
    const installed   = new Date(installDate);
    const totalDays   = Math.round(lifespanMonths * 30.44);
    const elapsed     = Math.floor((Date.now() - installed.getTime()) / 86400000);
    const remaining   = Math.max(totalDays - elapsed, 0);
    const pctUsed     = Math.min((elapsed / totalDays) * 100, 100);
    const isCritical  = pctUsed >= 90;
    const isExpired   = elapsed >= totalDays;
    return { totalDays, elapsed, remaining, pctUsed, isCritical, isExpired };
  };

  return (
    <>
      <h3 className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest mt-6 flex items-center gap-2`}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4 flex-shrink-0">
          <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
        </svg>
        {t("consumables")}
      </h3>

      {consumables.length === 0 && !showForm && (
        <GlassCard theme={theme} className="p-5 text-center">
          <p className={`${theme.textSub} text-xs italic`}>{t("noConsumables")}</p>
        </GlassCard>
      )}

      {consumables.map(c => {
        const { remaining, pctUsed, isCritical, isExpired } = calcStats(c);
        const barColor   = isCritical ? "#f87171" : theme.accent;
        const labelColor = isCritical ? "text-red-400" : theme.textMain;
        const statusText = isExpired
          ? t("expired")
          : isCritical
            ? t("replaceSoon")
            : `${remaining} ${t("daysRemaining")}`;

        return (
          <GlassCard key={c.id} theme={theme} className={`flex flex-col gap-3 ${isCritical ? "ring-1 ring-red-400/40" : ""}`}>
            {/* Header row */}
            <div className="flex items-start justify-between">
              <div className="flex-1 min-w-0">
                <h4 className={`${theme.textMain} font-bold text-base truncate`}>{c.name}</h4>
                <p className={`${theme.textSub} text-[10px] mt-0.5`}>
                  {t("installedOn")}: {c.installDate} · {c.lifespanMonths}mo
                </p>
              </div>
              <button onClick={() => deleteConsumable(c.id)}
                className={`${theme.textSub} hover:text-red-400 transition-colors p-1 flex-shrink-0 ml-2`}>
                <Icon name="trash" className="w-4 h-4" />
              </button>
            </div>

            {/* Progress bar */}
            <div>
              <div className="w-full h-2.5 rounded-full bg-black/20 overflow-hidden">
                <div className="h-full rounded-full transition-all duration-700"
                  style={{ width: `${pctUsed}%`, backgroundColor: barColor }} />
              </div>
              <div className="flex justify-between items-center mt-1.5">
                <span className={`text-[10px] font-bold ${labelColor}`}>{statusText}</span>
                <span className={`text-[10px] font-mono ${isCritical ? "text-red-400" : theme.textSub}`}>
                  {Math.round(pctUsed)}% {t("used")}
                </span>
              </div>
            </div>
          </GlassCard>
        );
      })}

      {/* Add form */}
      {showForm ? (
        <GlassCard theme={theme} className="flex flex-col gap-4">
          <p className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest`}>{t("addConsumable").replace("+ ","")}</p>
          <div>
            <label className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest block mb-1`}>{t("itemName")}</label>
            <input type="text" autoFocus value={draft.name} onChange={e => setDraft(p => ({ ...p, name: e.target.value }))}
              placeholder="e.g. Arcadia T5 UVB 6%"
              className={`w-full ${theme.inputBg} ${theme.textMain} rounded-xl p-3 outline-none text-sm`} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest block mb-1`}>{t("installedOn")}</label>
              <input type="date" value={draft.installDate} onChange={e => setDraft(p => ({ ...p, installDate: e.target.value }))}
                className={`w-full ${theme.inputBg} ${theme.textMain} rounded-xl p-3 outline-none text-sm`}
                style={{ colorScheme: theme.id === "birch" ? "light" : "dark" }} />
            </div>
            <div>
              <label className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest block mb-1`}>{t("lifespanMonths")}</label>
              <input type="number" min="1" max="120" value={draft.lifespanMonths} onChange={e => setDraft(p => ({ ...p, lifespanMonths: e.target.value }))}
                placeholder="6"
                className={`w-full ${theme.inputBg} ${theme.textMain} rounded-xl p-3 outline-none text-sm`} />
            </div>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setShowForm(false)}
              className={`flex-1 py-3 rounded-xl font-bold text-sm bg-black/20 ${theme.textMain}`}>{t("back")}</button>
            <button type="button" onClick={handleAdd}
              disabled={!draft.name.trim() || !draft.lifespanMonths}
              className="flex-1 py-3 rounded-xl font-bold text-sm disabled:opacity-40"
              style={{ backgroundColor: theme.accent, color: theme.bg }}>{t("save")}</button>
          </div>
        </GlassCard>
      ) : (
        <button onClick={() => setShowForm(true)}
          className={`w-full py-3 rounded-xl font-bold text-xs border border-white/20 ${theme.textMain} hover:bg-white/10 transition-colors`}>
          {t("addConsumable")}
        </button>
      )}
    </>
  );
}
export default ConsumablesSection;
