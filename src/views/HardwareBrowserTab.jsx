import React, { useState } from "react";
import { useApp } from "../context/AppContext";
import Icon from "../components/Icon";
import { GlassCard } from "../components/ui";
import { HARDWARE_CATALOG } from "../constants/hardwareCatalog";

const HW_CATEGORY_META = {
  "Microcontrollers":   { icon: "chip",        tKey: "catMicrocontrollers" },
  "Sensors":            { icon: "thermometer", tKey: "catSensors"          },
  "Actuators / Relays": { icon: "settings",    tKey: "catActuators"        },
  "Power & Displays":   { icon: "lightbulb",   tKey: "catPowerDisplays"    },
};

function HardwareBrowserTab({ t, fmtTemp }) {
  const { theme } = useApp();
  const [selected, setSelected] = useState(null);
  const entries = Object.entries(HARDWARE_CATALOG);

  // ── Detail view ──
  if (selected) {
    const h = HARDWARE_CATALOG[selected];
    return (
      <div className="flex flex-col gap-4">
        <button onClick={() => setSelected(null)}
          className={`flex items-center gap-2 font-bold text-sm ${theme.textSub} self-start`}>
          <Icon name="chevronLeft" className="w-5 h-5" /> {t("hardwareCatalog")}
        </button>

        {/* Hero card */}
        <GlassCard theme={theme} className="flex items-center gap-4">
          <div className="p-4 rounded-2xl bg-white/10 flex-shrink-0">
            <Icon name={h.icon} className={`w-8 h-8 ${theme.textMain}`} />
          </div>
          <div>
            <h2 className={`${theme.textMain} font-bold text-2xl tracking-tight leading-tight`}>{h.displayName}</h2>
            <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full mt-1 inline-block`}
              style={{ backgroundColor: `${theme.accent}33`, color: theme.accent }}>
              {h.category}
            </span>
          </div>
        </GlassCard>

        {/* Description */}
        <GlassCard theme={theme} className="flex flex-col gap-2">
          <p className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest`}>{t("componentDesc")}</p>
          <p className={`${theme.textMain} text-sm leading-relaxed`}>{h.desc}</p>
        </GlassCard>

        {/* Tech specs */}
        <GlassCard theme={theme} className="flex flex-col gap-3">
          <p className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest`}>{t("techSpecs")}</p>
          {[
            { label: t("voltage"),  val: h.voltage  },
            { label: t("protocol"), val: h.protocol },
          ].map(({ label, val }) => (
            <div key={label} className="flex items-start justify-between gap-4 py-1.5 border-b border-current opacity-70 last:border-0">
              <span className={`${theme.textSub} text-xs flex-shrink-0`}>{label}</span>
              <span className={`${theme.textMain} text-xs font-bold font-mono text-right`}>{val}</span>
            </div>
          ))}
          <div className="flex flex-wrap gap-1.5 pt-1">
            {h.tags.map(tag => (
              <span key={tag} className={`${theme.inputBg} px-2.5 py-1 rounded-xl text-[10px] font-bold ${theme.textSub}`}>{tag}</span>
            ))}
          </div>
        </GlassCard>

        {/* Wiring notes */}
        <GlassCard theme={theme} className="flex flex-col gap-3"
          style={{ borderLeft: `3px solid ${theme.accent}` }}>
          <div className="flex items-center gap-2">
            <Icon name="alert" className="w-4 h-4 flex-shrink-0" style={{ color: theme.accent }} />
            <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: theme.accent }}>{t("wiringNotes")}</p>
          </div>
          <p className={`${theme.textSub} text-sm leading-relaxed`}>{h.wiring}</p>
        </GlassCard>
      </div>
    );
  }

  // ── List view — grouped by category ──
  const grouped = entries.reduce((acc, [key, h]) => {
    if (!acc[h.category]) acc[h.category] = [];
    acc[h.category].push([key, h]);
    return acc;
  }, {});

  return (
    <div className="flex flex-col gap-2">
      <div className="mb-2">
        <h2 className={`${theme.textMain} font-semibold text-2xl tracking-tight`}>{t("hardwareCatalog")}</h2>
        <p className={`${theme.textSub} text-xs mt-1`}>{entries.length} components documented</p>
      </div>

      {Object.entries(grouped).map(([cat, items]) => {
        const meta = HW_CATEGORY_META[cat] || { icon: "chip", tKey: null };
        const catLabel = meta.tKey ? t(meta.tKey) : cat;
        return (
          <div key={cat} className="flex flex-col gap-3 mb-2">
            {/* Frosted category sub-header */}
            <div className="flex items-center gap-2 px-1 pt-3">
              <Icon name={meta.icon} className={`w-4 h-4 ${theme.textSub} opacity-70`} />
              <h3 className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest`}>{catLabel}</h3>
              <div className="flex-1 h-px bg-current opacity-10 ml-1" />
            </div>

            {items.map(([key, h]) => (
              <GlassCard key={key} theme={theme} className="flex flex-col gap-3 cursor-pointer" onClick={() => setSelected(key)}>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-3 rounded-2xl bg-white/10 flex-shrink-0">
                      <Icon name={h.icon} className={`w-5 h-5 ${theme.textMain}`} />
                    </div>
                    <div>
                      <h4 className={`${theme.textMain} font-bold tracking-tight`}>{h.displayName}</h4>
                      <p className={`${theme.textSub} text-[10px] mt-0.5`}>{h.voltage} · {h.protocol}</p>
                    </div>
                  </div>
                  <Icon name="chevronRight" className={`w-5 h-5 ${theme.textSub} flex-shrink-0 mt-1`} />
                </div>
                <div className="flex flex-wrap gap-1.5 pt-2 border-t border-current opacity-60">
                  {h.tags.slice(0, 3).map(tag => (
                    <span key={tag} className={`${theme.inputBg} px-2 py-0.5 rounded-lg text-[10px] font-bold ${theme.textSub}`}>{tag}</span>
                  ))}
                </div>
              </GlassCard>
            ))}
          </div>
        );
      })}
    </div>
  );
}

// ============================================================
// 🔐 AUTH SCREEN
// ============================================================
export default HardwareBrowserTab;
