import React, { useState } from "react";
import { useApp } from "../context/AppContext";
import Icon from "../components/Icon";
import { GlassCard } from "../components/ui";
import { is3DModel, isImageUrl } from "../utils";

function TerrariumsTab({ t, terrariums, activeTerrariumId, setActiveTerrariumId, addTerrarium, updateTerrarium, deleteTerrarium, setTab, onEnterTerrarium, animal, fmtTemp, sensors }) {
  const { theme } = useApp();
  const [showAddForm,     setShowAddForm]     = useState(false);
  const [newName,         setNewName]         = useState("");
  const [newLength,       setNewLength]       = useState("");
  const [newWidth,        setNewWidth]        = useState("");
  const [newHeight,       setNewHeight]       = useState("");
  const [newType,         setNewType]         = useState("terrarium");
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const handleAdd = e => {
    e.preventDefault();
    if (!newName.trim()) return;
    addTerrarium(newName.trim(), { length: newLength, width: newWidth, height: newHeight, enclosureType: newType });
    setNewName(""); setNewLength(""); setNewWidth(""); setNewHeight(""); setNewType("terrarium");
    setShowAddForm(false);
  };

  const handleOpen = (id) => {
    if (onEnterTerrarium) { onEnterTerrarium(id); return; }
    setActiveTerrariumId(id);
    setTab("TerrariumDetail");
  };

  return (
    <div className="flex flex-col gap-4">
      <h2 className={`${theme.textMain} font-semibold text-2xl tracking-tight`}>{t("terrariums")}</h2>

      {/* Delete confirmation modal */}
      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-6">
          <div className={`${theme.glass} rounded-[32px] p-8 max-w-sm w-full flex flex-col gap-4`}>
            <h3 className={`${theme.textMain} font-bold text-xl`}>{t("deleteTerrarium")}?</h3>
            <p className={`${theme.textSub} text-sm leading-relaxed`}>{t("deleteTerrariumMsg")}</p>
            <button onClick={() => { deleteTerrarium(confirmDeleteId); setConfirmDeleteId(null); }}
              className="w-full py-3 rounded-2xl font-bold text-sm bg-red-500/80 text-white border border-red-400/50">
              {t("deleteTerrariumConfirm")}
            </button>
            <button onClick={() => setConfirmDeleteId(null)}
              className={`w-full py-3 rounded-2xl font-bold text-sm ${theme.glass} ${theme.textMain}`}>
              {t("cancel")}
            </button>
          </div>
        </div>
      )}

      {terrariums.map(ter => {
        const isActive = ter.id === activeTerrariumId;
        const hasIp    = !!ter.ip;
        let terAnimal = null;
        try {
          const raw = localStorage.getItem(`themestosAnimal-${ter.id}`);
          terAnimal = raw ? JSON.parse(raw) : null;
        } catch {}
        if (isActive) terAnimal = terAnimal || animal;
        const animalHasName = !!(terAnimal?.name?.trim());

        return (
          <GlassCard key={ter.id} theme={theme}
            className={`flex flex-col gap-4 transition-all ${isActive ? "ring-2" : ""}`}
            style={isActive ? { boxShadow: `0 0 0 2px ${theme.accent}` } : {}}>

            {/* Header row */}
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3 cursor-pointer flex-1 min-w-0" onClick={() => handleOpen(ter.id)}>
                <div className="p-3 rounded-2xl bg-white/10 flex-shrink-0">
                  <Icon name="home" className={`w-6 h-6 ${theme.textMain}`} />
                </div>
                <div className="min-w-0">
                  <h3 className={`${theme.textMain} font-bold text-lg tracking-tight truncate`}>{ter.name}</h3>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${hasIp ? "bg-green-400" : "bg-white/20"}`} />
                    <span className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest truncate`}>
                      {hasIp ? (isActive ? t("connected") : ter.ip) : t("notConfigured")}
                    </span>
                    <span className={`${theme.textSub} text-[9px] opacity-60`}>·</span>
                    <span className={`${theme.textSub} text-[9px] font-bold uppercase tracking-widest`}>
                      {ter.enclosureType === "aquarium" ? t("typeAquarium") : ter.enclosureType === "hydroponics" ? t("typeHydroponics") : ter.enclosureType === "agriculture" ? t("typeAgriculture") : t("typeTerrarium")}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0 ml-2">
                {isActive && (
                  <span className="text-[9px] font-bold uppercase tracking-widest px-2 py-1 rounded-full"
                    style={{ backgroundColor: theme.accent, color: theme.bg }}>{t("activeTerrarium")}</span>
                )}
                {/* Delete button — disabled if only one terrarium */}
                {terrariums.length > 1 && (
                  <button onClick={e => { e.stopPropagation(); setConfirmDeleteId(ter.id); }}
                    className={`${theme.textSub} hover:text-red-400 transition-colors p-2 ml-1`}>
                    <Icon name="trash" className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

{/* Animal row */}
<div className="flex items-center gap-3 pt-3 border-t border-current opacity-70 cursor-pointer"
              onClick={() => handleOpen(ter.id)}>
              {animalHasName ? (
                <>
                  <div className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center flex-shrink-0 overflow-hidden border border-white/20">
                    {is3DModel(terAnimal.avatar) ? (
                      <model-viewer
                        src={terAnimal.avatar}
                        auto-rotate
                        disable-zoom
                        environment-image="neutral"
                        exposure="1"
                        style={{ width: '100%', height: '100%', backgroundColor: 'transparent' }}>
                      </model-viewer>
                    ) : isImageUrl(terAnimal.avatar) ? (
                      <img src={terAnimal.avatar} alt="" className="w-full h-full object-cover rounded-full" />
                    ) : (
                      <span className="text-sm leading-none">{terAnimal.avatar || "🦎"}</span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`${theme.textMain} text-sm font-semibold truncate`}>{terAnimal.name}</p>
                    <p className={`${theme.textSub} text-[10px] truncate`}>{terAnimal.species}</p>
                  </div>
                  {isActive && terAnimal.weight && (
                    <span className={`${theme.textSub} text-xs font-mono flex-shrink-0`}>{terAnimal.weight}</span>
                  )}
                </>
              ) : (
                <>
                  <Icon name="plus" className={`w-4 h-4 ${theme.textSub} flex-shrink-0`} />
                  <p className={`${theme.textSub} text-xs italic`}>{t("noAnimal")}</p>
                </>
              )}
              <Icon name="chevronRight" className={`w-4 h-4 ${theme.textSub} flex-shrink-0 ml-auto`} />
            </div>
          </GlassCard>
        );
      })}

      {/* Add terrarium */}
      {showAddForm ? (
        <form onSubmit={handleAdd} className="flex flex-col gap-3">
          <input autoFocus type="text" placeholder={t("terrariumName")} value={newName}
            onChange={e => setNewName(e.target.value)}
            className={`w-full ${theme.inputBg} ${theme.textMain} rounded-xl p-3 outline-none text-sm`} />
          {/* Enclosure type toggle */}
          <div>
            <p className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest ml-1 mb-2`}>{t("enclosureType")}</p>
            <div className={`flex ${theme.glass} rounded-2xl p-1`}>
              {[{ key:"terrarium",   label: t("typeTerrarium"),   icon:"home"  },
                { key:"aquarium",    label: t("typeAquarium"),    icon:"waves" },
                { key:"hydroponics", label: t("typeHydroponics"), icon:"leaf"  },
                { key:"agriculture", label: t("typeAgriculture"), icon:"sun"   }].map(({ key, label, icon }) => (
                <button key={key} type="button" onClick={() => setNewType(key)}
                  className={`flex-1 flex items-center justify-center gap-1 py-2 rounded-xl text-[9px] font-bold uppercase tracking-widest transition-all duration-300 ${newType === key ? "shadow-md" : `${theme.textSub} opacity-70`}`}
                  style={newType === key ? { backgroundColor: theme.accent, color: theme.bg } : {}}>
                  <Icon name={icon} className="w-3 h-3" /> {label}
                </button>
              ))}
            </div>
          </div>
          <p className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest ml-1`}>{t("dimensions")} ({t("optional") || "optional"})</p>
          <div className="grid grid-cols-3 gap-2">
            {[{ ph: t("dimLength"), val: newLength, set: setNewLength },
              { ph: t("dimWidth"),  val: newWidth,  set: setNewWidth  },
              { ph: t("dimHeight"), val: newHeight, set: setNewHeight }].map(({ ph, val, set }) => (
              <input key={ph} type="number" placeholder={ph} value={val} onChange={e => set(e.target.value)}
                className={`${theme.inputBg} ${theme.textMain} rounded-xl p-3 outline-none text-sm text-center`} />
            ))}
          </div>
          <div className="flex gap-2">
            <button type="submit" className="flex-1 py-3 rounded-xl font-bold text-sm"
              style={{ backgroundColor: theme.accent, color: theme.bg }}>{t("save")}</button>
            <button type="button" onClick={() => setShowAddForm(false)}
              className={`flex-1 py-3 rounded-xl font-bold text-sm bg-black/20 ${theme.textMain}`}>{t("back")}</button>
          </div>
        </form>
      ) : (
        <button onClick={() => setShowAddForm(true)}
          className={`w-full py-4 rounded-[28px] font-bold text-sm border border-white/20 ${theme.textMain} hover:bg-white/10 transition-colors flex items-center justify-center gap-2`}>
          <Icon name="plus" className="w-5 h-5" /> {t("addTerrarium")}
        </button>
      )}
    </div>
  );
}

export default TerrariumsTab;
