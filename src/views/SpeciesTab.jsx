import React, { useState } from "react";
import { useApp } from "../context/AppContext";
import Icon from "../components/Icon";
import { GlassCard } from "../components/ui";
import { SPECIES_PROFILES } from "../constants/speciesProfiles";

function SpeciesTab({ t, fmtTemp }) {
  const { theme } = useApp();
  const [selected, setSelected] = useState(null); // key into SPECIES_PROFILES or null
  const profiles = Object.entries(SPECIES_PROFILES);

  if (selected) {
    const p = SPECIES_PROFILES[selected];
    const ranges = [
      { label: t("tempDay"),   val: `${fmtTemp(p.tempDayMin)} – ${fmtTemp(p.tempDayMax)}` },
      { label: t("tempNight"), val: `${fmtTemp(p.tempNightMin)} – ${fmtTemp(p.tempNightMax)}` },
      { label: t("humidity"),  val: `${p.humidityMin}% – ${p.humidityMax}%` },
      { label: t("uvIndex"),   val: `${p.uvIndexMin} – ${p.uvIndexMax}` },
    ];
    return (
      <div className="flex flex-col gap-4">
        {/* Back button */}
        <button onClick={() => setSelected(null)}
          className={`flex items-center gap-2 font-bold text-sm ${theme.textSub} self-start`}>
          <Icon name="chevronLeft" className="w-5 h-5" /> {t("allSpecies")}
        </button>

        {/* Header card */}
        <GlassCard theme={theme} className="flex flex-col gap-1">
          <h2 className={`${theme.textMain} font-bold text-2xl tracking-tight`}>{p.displayName}</h2>
          <p className={`${theme.textSub} text-xs italic`}>{selected}</p>
        </GlassCard>

        {/* Ranges */}
        <GlassCard theme={theme} className="flex flex-col gap-3">
          <p className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest`}>{t("careProfile")}</p>
          {ranges.map(({ label, val }) => (
            <div key={label} className="flex items-center justify-between py-1 border-b border-current opacity-70 last:border-0">
              <span className={`${theme.textSub} text-sm`}>{label}</span>
              <span className={`${theme.textMain} text-sm font-bold font-mono`}>{val}</span>
            </div>
          ))}
        </GlassCard>

        {/* Aliases */}
        <GlassCard theme={theme} className="flex flex-col gap-2">
          <p className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest`}>{t("aliases")}</p>
          <div className="flex flex-wrap gap-2 pt-1">
            {p.aliases.map(a => (
              <span key={a} className={`text-[11px] font-medium px-3 py-1 rounded-full ${theme.inputBg} ${theme.textSub}`}>{a}</span>
            ))}
          </div>
        </GlassCard>

        {/* Care notes */}
        <GlassCard theme={theme} className="flex flex-col gap-2">
          <p className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest`}>{t("careNotes")}</p>
          <p className={`${theme.textSub} text-sm leading-relaxed pt-1`}>{p.notes}</p>
        </GlassCard>

        {/* Sources */}
        <GlassCard theme={theme} className="flex flex-col gap-2">
          <p className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest`}>{t("careSources")}</p>
          <p className={`${theme.textSub} text-xs leading-relaxed pt-1 italic`}>{p.sources}</p>
        </GlassCard>
      </div>
    );
  }

  // List view — grouped by category
  // Category order and icon mapping
  const CATEGORY_META = {
    Reptiles:     { icon: "leaf",        tKey: "catReptiles"     },
    Amphibians:   { icon: "leaf",        tKey: "catAmphibians"   },
    Invertebrates:{ icon: "bug",         tKey: "catInvertebrates"},
    Aquatic:      { icon: "waves",       tKey: "catAquatic"      },
    Hydroponics:  { icon: "leaf",        tKey: "catHydroponics"  },
    Agriculture:  { icon: "sun",         tKey: "catAgriculture"  },
  };

  // Group profiles by category preserving definition order
  const grouped = profiles.reduce((acc, [key, p]) => {
    const cat = p.category || "Other";
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push([key, p]);
    return acc;
  }, {});

  return (
    <div className="flex flex-col gap-2">
      <div className="mb-2">
        <h2 className={`${theme.textMain} font-semibold text-2xl tracking-tight`}>{t("speciesBrowser")}</h2>
        <p className={`${theme.textSub} text-xs mt-1`}>{profiles.length} {t("speciesBrowserSub")}</p>
      </div>

      {Object.entries(grouped).map(([cat, entries]) => {
        const meta = CATEGORY_META[cat] || { icon: "leaf", tKey: null };
        const catLabel = meta.tKey ? t(meta.tKey) : cat;
        return (
          <div key={cat} className="flex flex-col gap-3 mb-2">
            {/* Frosted category sub-header */}
            <div className={`flex items-center gap-2 px-1 pt-3`}>
              <Icon name={meta.icon} className={`w-4 h-4 ${theme.textSub} opacity-70`} />
              <h3 className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest`}>{catLabel}</h3>
              <div className="flex-1 h-px bg-current opacity-10 ml-1" />
            </div>

            {entries.map(([key, p]) => {
              const ranges = [
                { icon: "thermometer", val: `${fmtTemp(p.tempDayMin)}–${fmtTemp(p.tempDayMax)}` },
                { icon: "droplet",     val: p.humidityMin === 100 ? "Aquatic" : `${p.humidityMin}–${p.humidityMax}%` },
                { icon: "sun",         val: `UV ${p.uvIndexMin}–${p.uvIndexMax}` },
              ];
              return (
                <GlassCard key={key} theme={theme} className="flex flex-col gap-3 cursor-pointer" onClick={() => setSelected(key)}>
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className={`${theme.textMain} font-bold text-lg tracking-tight`}>{p.displayName}</h3>
                      <p className={`${theme.textSub} text-xs italic mt-0.5`}>{key}</p>
                    </div>
                    <Icon name="chevronRight" className={`w-5 h-5 ${theme.textSub} flex-shrink-0 mt-1`} />
                  </div>
                  <div className="flex gap-2 flex-wrap pt-1 border-t border-current opacity-70">
                    {ranges.map(({ icon, val }) => (
                      <div key={val} className={`flex items-center gap-1.5 ${theme.inputBg} rounded-xl px-3 py-1.5`}>
                        <Icon name={icon} className={`w-3.5 h-3.5 ${theme.textSub}`} />
                        <span className={`${theme.textSub} text-[11px] font-bold`}>{val}</span>
                      </div>
                    ))}
                  </div>
                </GlassCard>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

export default SpeciesTab;
