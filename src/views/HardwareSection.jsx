import React, { useState } from "react";
import Icon from "../components/Icon";
import { GlassCard } from "../components/ui";

function HardwareSection({ t, hardware, setHardware, theme }) {
  const todayStr = new Date().toISOString().split("T")[0];
  const [editing, setEditing] = useState(null); // id or "new"
  const [draft,   setDraft]   = useState({ title:"", desc:"", tags:"", installDate:"", lifespanMonths:"" });

  const startNew  = () => { setDraft({ title:"", desc:"", tags:"", installDate:"", lifespanMonths:"" }); setEditing("new"); };
  const startEdit = c  => { setDraft({ title: c.title, desc: c.desc || "", tags: c.tags || "", installDate: c.installDate || "", lifespanMonths: c.lifespanMonths || "" }); setEditing(c.id); };
  const cancel    = () => setEditing(null);

  const save = () => {
    if (!draft.title.trim()) return;
    const entry = {
      title: draft.title.trim(),
      desc:  draft.desc.trim(),
      tags:  draft.tags.trim(),
      // Only persist lifespan fields if both are filled
      ...(draft.installDate && draft.lifespanMonths
        ? { installDate: draft.installDate, lifespanMonths: parseFloat(draft.lifespanMonths) }
        : { installDate: "", lifespanMonths: "" }),
    };
    if (editing === "new") {
      setHardware(p => [...p, { id: Date.now(), ...entry }]);
    } else {
      setHardware(p => p.map(c => c.id === editing ? { ...c, ...entry } : c));
    }
    setEditing(null);
  };

  const del          = id => setHardware(p => p.filter(c => c.id !== id));
  const resetLifespan = id => setHardware(p => p.map(c => c.id === id ? { ...c, installDate: todayStr } : c));

  // ── Lifespan calculation ──
  const calcLifespan = c => {
    if (!c.installDate || !c.lifespanMonths) return null;
    const totalDays  = Math.round(c.lifespanMonths * 30.4);
    const elapsed    = Math.floor((Date.now() - new Date(c.installDate).getTime()) / 86400000);
    const pctUsed    = Math.min((elapsed / totalDays) * 100, 100);
    const daysLeft   = Math.max(totalDays - elapsed, 0);
    const monthsLeft = (daysLeft / 30.4).toFixed(1);
    const isCritical = pctUsed >= 90;
    const isExpired  = elapsed >= totalDays;
    return { pctUsed, monthsLeft, isCritical, isExpired };
  };

  // ── Shared form fields renderer ──
  const renderFormFields = () => (
    <>
      {/* Core fields */}
      {[
        { lbl: t("componentTitle"), key:"title",  type:"text" },
        { lbl: t("componentDesc"),  key:"desc",   type:"text" },
        { lbl: t("componentTags"),  key:"tags",   type:"text" },
      ].map(({ lbl, key, type }) => (
        <div key={key}>
          <label className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest block mb-1`}>{lbl}</label>
          <input type={type} value={draft[key]} onChange={e => setDraft(p => ({ ...p, [key]: e.target.value }))}
            className={`w-full ${theme.inputBg} ${theme.textMain} rounded-xl p-3 outline-none text-sm`} />
        </div>
      ))}

      {/* Lifespan fields — optional */}
      <div className={`pt-2 border-t border-white/10`}>
        <p className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest mb-3`}>
          Lifespan Tracking <span className="opacity-50 normal-case font-normal">({t("optional")})</span>
        </p>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest block mb-1`}>{t("installDate")}</label>
            <input type="date" value={draft.installDate} onChange={e => setDraft(p => ({ ...p, installDate: e.target.value }))}
              className={`w-full ${theme.inputBg} ${theme.textMain} rounded-xl p-3 outline-none text-sm`}
              style={{ colorScheme: theme.id === "birch" ? "light" : "dark" }} />
          </div>
          <div>
            <label className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest block mb-1`}>{t("lifespanMonths")}</label>
            <input type="number" min="1" max="120" placeholder="e.g. 6" value={draft.lifespanMonths}
              onChange={e => setDraft(p => ({ ...p, lifespanMonths: e.target.value }))}
              className={`w-full ${theme.inputBg} ${theme.textMain} rounded-xl p-3 outline-none text-sm`} />
          </div>
        </div>
      </div>
    </>
  );

  return (
    <>
      <h3 className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest mt-4 ml-1 flex items-center gap-2`}>
        <Icon name="chip" className="w-4 h-4" /> {t("hardwareSection")}
      </h3>

      {hardware.length === 0 && !editing && (
        <GlassCard theme={theme} className="p-5 text-center">
          <p className={`${theme.textSub} text-xs italic`}>{t("noComponents")}</p>
        </GlassCard>
      )}

      {hardware.map(c => {
        if (editing === c.id) {
          return (
            <GlassCard key={c.id} theme={theme} className="flex flex-col gap-3">
              <p className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest`}>{t("editComponent")}</p>
              {renderFormFields()}
              <div className="flex gap-2 mt-1">
                <button onClick={cancel} className={`flex-1 py-2 rounded-xl font-bold text-sm bg-black/20 ${theme.textMain}`}>{t("back")}</button>
                <button onClick={save} className="flex-1 py-2 rounded-xl font-bold text-sm"
                  style={{ backgroundColor: theme.accent, color: theme.bg }}>{t("save")}</button>
              </div>
            </GlassCard>
          );
        }

        const ls = calcLifespan(c);
        const barColor  = ls?.isCritical ? "#ef4444" : theme.accent;
        const textColor = ls?.isCritical ? "text-red-400" : theme.textMain;
        const statusText = ls
          ? ls.isExpired
            ? t("expired")
            : ls.isCritical
              ? t("replaceSoon")
              : `${ls.monthsLeft} ${t("monthsRemaining")}`
          : null;

        return (
          <GlassCard key={c.id} theme={theme} className={`flex flex-col gap-3 group ${ls?.isCritical ? "ring-1 ring-red-400/30" : ""}`}>
            {/* Header */}
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-2xl bg-white/10 flex-shrink-0">
                  <Icon name="chip" className={`w-5 h-5 ${theme.textMain}`} />
                </div>
                <div>
                  <h4 className={`${theme.textMain} font-bold`}>{c.title}</h4>
                  {c.desc && <p className={`${theme.textSub} text-xs mt-0.5 leading-relaxed`}>{c.desc}</p>}
                </div>
              </div>
              <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0 ml-2">
                <button onClick={() => startEdit(c)} className={`${theme.textSub} p-1.5`}>
                  <Icon name="edit" className="w-4 h-4" />
                </button>
                <button onClick={() => del(c.id)} className={`${theme.textSub} hover:text-red-400 transition-colors p-1.5`}>
                  <Icon name="trash" className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Lifespan bar — only when both fields exist */}
            {ls && (
              <div className="flex flex-col gap-1.5 pt-2 border-t border-white/10">
                {/* Label row */}
                <div className="flex items-center justify-between">
                  <span className={`text-[10px] font-bold uppercase tracking-widest ${textColor}`}>
                    {statusText}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] font-mono ${ls.isCritical ? "text-red-400" : theme.textSub}`}>
                      {Math.round(ls.pctUsed)}%
                    </span>
                    {/* Reset button */}
                    <button onClick={() => resetLifespan(c.id)}
                      title={t("resetLifespan")}
                      className={`${theme.textSub} hover:${theme.textMain} transition-colors p-0.5 opacity-60 hover:opacity-100`}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="w-3.5 h-3.5">
                        <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
                        <path d="M3 3v5h5"/>
                      </svg>
                    </button>
                  </div>
                </div>

                {/* Progress track */}
                <div className="w-full h-2 rounded-full bg-black/20 overflow-hidden">
                  <div className="h-full rounded-full transition-all duration-700"
                    style={{
                      width: `${ls.pctUsed}%`,
                      backgroundColor: barColor,
                      boxShadow: ls.isCritical
                        ? "0 0 8px 1px rgba(239,68,68,0.5)"
                        : `0 0 8px 1px ${theme.accent}66`,
                    }} />
                </div>

                {/* Install date */}
                <p className={`${theme.textSub} text-[9px] opacity-50`}>
                  Installed: {c.installDate} · {c.lifespanMonths}mo lifespan
                </p>
              </div>
            )}

            {/* Tags */}
            {c.tags && (
              <div className={`flex flex-wrap gap-1.5 ${ls ? "" : "pt-2 border-t border-current opacity-70"}`}>
                {c.tags.split(",").map(tag => tag.trim()).filter(Boolean).map(tag => (
                  <span key={tag} className="bg-black/20 px-2 py-1 rounded-md text-[10px] font-bold text-[#A1A896]">{tag}</span>
                ))}
              </div>
            )}
          </GlassCard>
        );
      })}

      {/* Add new form */}
      {editing === "new" ? (
        <GlassCard theme={theme} className="flex flex-col gap-3">
          <p className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest`}>{t("addComponent")}</p>
          {renderFormFields()}
          <div className="flex gap-2 mt-1">
            <button onClick={cancel} className={`flex-1 py-2 rounded-xl font-bold text-sm bg-black/20 ${theme.textMain}`}>{t("back")}</button>
            <button onClick={save} className="flex-1 py-2 rounded-xl font-bold text-sm"
              style={{ backgroundColor: theme.accent, color: theme.bg }}>{t("save")}</button>
          </div>
        </GlassCard>
      ) : (
        <button onClick={startNew}
          className={`w-full py-3 rounded-xl font-bold text-xs border border-white/20 ${theme.textMain} hover:bg-white/10 transition-colors`}>
          + {t("addComponent")}
        </button>
      )}
    </>
  );
}
export default HardwareSection;
