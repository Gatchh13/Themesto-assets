import React, { useState } from "react";
import Icon from "../components/Icon";
import { GlassCard, TInput } from "../components/ui";
import { SPECIES_PROFILES } from "../constants/speciesProfiles";
import { is3DModel, isImageUrl } from "../utils";

const AVATAR_OPTIONS = ['🦎','🐸','🐢','🐍','🦐','🐌','🐟','🌱','🦔','🐛','🦋','🐠','🌵','🍄'];

function AnimalEditForm({ t, animal, weightUnit, onSave, theme, fmtTemp }) {
  const [draft, setDraft]           = useState({ avatar:"🦎", ...animal });
  const [showSpecies, setShowSpecies] = useState(false);
  const set = key => e => setDraft(p => ({ ...p, [key]: e.target.value }));

  const handleSelectSpecies = (scientificName, profile) => {
    setDraft(p => ({ ...p, species: `${profile.displayName} (${scientificName})` }));
    setShowSpecies(false);
  };

  return (
    <GlassCard theme={theme} className="flex flex-col gap-4 mb-2">
      <h2 className={`${theme.textMain} font-semibold text-lg`}>{t("editProfile")}</h2>

      {/* ── Avatar selector ── */}
      <div>
        <label className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest block mb-3`}>{t("chooseAvatar")}</label>

        {/* Preview + preset grid */}
        <div className="flex items-center gap-4 mb-3">
          {/* Live preview */}
          <div className="w-16 h-16 rounded-full flex items-center justify-center bg-white/10 border-2 border-white/20 flex-shrink-0 overflow-hidden">
            {is3DModel(draft.avatar) ? (
              <model-viewer src={draft.avatar} auto-rotate camera-controls disable-zoom environment-image="neutral" exposure="1" style={{ width: '100%', height: '100%', backgroundColor: 'transparent' }}></model-viewer>
            ) : isImageUrl(draft.avatar) ? (
              <img src={draft.avatar} alt="avatar" className="w-full h-full object-cover rounded-full" />
            ) : (
              <span className="text-3xl">{draft.avatar || "🦎"}</span>
            )}
          </div>

          {/* Scrollable emoji grid */}
          <div className="flex gap-2 overflow-x-auto pb-1 flex-1">
            {AVATAR_OPTIONS.map(em => (
              <button key={em} type="button"
                onClick={() => setDraft(p => ({ ...p, avatar: em }))}
                className={`w-11 h-11 rounded-full flex items-center justify-center text-xl flex-shrink-0 transition-all ${theme.glass}`}
                style={draft.avatar === em ? { boxShadow: `0 0 0 2px ${theme.accent}`, transform: "scale(1.1)" } : {}}>
                {em}
              </button>
            ))}
          </div>
        </div>

        {/* Custom URL input */}
        <div>
          <label className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest block mb-1`}>{t("customAvatarUrl")}</label>
          <input type="url" placeholder="https://.../image.png or model.glb" value={isImageUrl(draft.avatar) || is3DModel(draft.avatar) ? draft.avatar : ""}
            onChange={e => { if (e.target.value) setDraft(p => ({ ...p, avatar: e.target.value })); else setDraft(p => ({ ...p, avatar: "🦎" })); }}
            className={`w-full ${theme.inputBg} ${theme.textMain} rounded-xl p-3 outline-none text-sm font-mono`} />
        </div>
      </div>

      {/* Name */}
      <div>
        <label className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest block mb-1`}>{t("name")}</label>
        <input type="text" value={draft.name} onChange={set("name")}
          className={`w-full ${theme.inputBg} ${theme.textMain} rounded-xl p-3 outline-none text-sm`} />
      </div>

      {/* Species + browse button */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest`}>{t("species")}</label>
          <button type="button" onClick={() => setShowSpecies(v => !v)}
            className={`text-[10px] font-bold uppercase tracking-widest flex items-center gap-1 ${theme.textSub} hover:${theme.textMain} transition-colors`}>
            <Icon name="leaf" className="w-3 h-3" />
            {showSpecies ? t("back") : t("browseSpecies")}
          </button>
        </div>
        {showSpecies ? (
          <div className={`${theme.inputBg} rounded-2xl p-3 flex flex-col gap-2 max-h-64 overflow-y-auto`}>
            {Object.entries(SPECIES_PROFILES).map(([key, p]) => {
              const ranges = [
                `${fmtTemp ? fmtTemp(p.tempDayMin) : p.tempDayMin+'°C'}–${fmtTemp ? fmtTemp(p.tempDayMax) : p.tempDayMax+'°C'}`,
                `${p.humidityMin}–${p.humidityMax}%`,
              ];
              return (
                <button key={key} type="button" onClick={() => handleSelectSpecies(key, p)}
                  className={`text-left flex flex-col gap-0.5 p-3 rounded-xl hover:bg-white/10 transition-colors border border-transparent hover:border-white/20`}>
                  <span className={`${theme.textMain} text-sm font-bold`}>{p.displayName}</span>
                  <span className={`${theme.textSub} text-[10px] italic`}>{key}</span>
                  <span className={`${theme.textSub} text-[10px]`}>{ranges.join(" · ")}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <input type="text" value={draft.species} onChange={set("species")}
            className={`w-full ${theme.inputBg} ${theme.textMain} rounded-xl p-3 outline-none text-sm`} />
        )}
      </div>

      {/* Weight */}
      <div>
        <label className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest block mb-1`}>{t("weight")} ({weightUnit})</label>
        <input type="text" value={draft.weight} onChange={set("weight")}
          className={`w-full ${theme.inputBg} ${theme.textMain} rounded-xl p-3 outline-none text-sm`} />
      </div>

      {/* Hatch date */}
      <div>
        <label className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest block mb-1`}>{t("hatchDate")}</label>
        <input type="date" value={draft.hatchDate} onChange={set("hatchDate")}
          className={`w-full ${theme.inputBg} ${theme.textMain} rounded-xl p-3 outline-none text-sm`}
          style={{ colorScheme: theme.id === "birch" ? "light" : "dark" }} />
      </div>

      <button onClick={() => onSave(draft)} className="w-full mt-2 py-3 rounded-xl font-bold text-sm"
        style={{ backgroundColor: theme.accent, color: theme.bg }}>{t("saveProfile")}</button>
    </GlassCard>
  );
}

export default AnimalEditForm;
