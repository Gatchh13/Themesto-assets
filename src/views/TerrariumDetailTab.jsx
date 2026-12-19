import React, { useState } from "react";
import { useApp } from "../context/AppContext";
import Icon from "../components/Icon";
import { GlassCard, TInput } from "../components/ui";
import HardwareSection from "./HardwareSection";
import AnimalTab from "./AnimalTab";
import AnimalEditForm from "./AnimalEditForm";

function TerrariumDetailTab({ t, lang, terrariums, activeTerrariumId, updateTerrarium, animal, setAnimal, isEditingAnimal, setIsEditingAnimal, feedings, setFeedings, selectedDate, setSelectedDate, calendarMonth, prevMonth, nextMonth, checklist, setChecklist, newTaskText, setNewTaskText, weightHistory, addWeightEntry, weightUnit, sensors, setThresholds, fmtTemp, sheddingLog, addShed, deleteShed, healthNotes, addHealthNote, deleteHealthNote, deleteAnimalProfile, hardware, setHardware, enclosureType }) {
  const { theme } = useApp();
  const ter = terrariums.find(t => t.id === activeTerrariumId) || { name: "Terrarium", ip: "" };
  const [editingTer,    setEditingTer]    = useState(false);
  const [terNameDraft,  setTerNameDraft]  = useState(ter.name);
  const [terIpDraft,    setTerIpDraft]    = useState(ter.ip || "");
  const [terKeyDraft,   setTerKeyDraft]   = useState(ter.apiKey || "");
  const [terLenDraft,   setTerLenDraft]   = useState(ter.length || "");
  const [terWidDraft,   setTerWidDraft]   = useState(ter.width  || "");
  const [terHgtDraft,   setTerHgtDraft]   = useState(ter.height || "");
  const [terTypeDraft,    setTerTypeDraft]    = useState(ter.enclosureType || "terrarium");
  const DEFAULT_DEVICES_DRAFT = { mister: true, heat: true, uv: true, led: true, waterPump: false, airPump: false };
  const [terDevicesDraft, setTerDevicesDraft] = useState({ ...DEFAULT_DEVICES_DRAFT, ...(ter.connectedDevices || {}) });
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const saveTer = () => {
    updateTerrarium(activeTerrariumId, { name: terNameDraft, ip: terIpDraft, apiKey: terKeyDraft, length: terLenDraft, width: terWidDraft, height: terHgtDraft, enclosureType: terTypeDraft, connectedDevices: terDevicesDraft });
    setEditingTer(false);
  };

  // Export all animal data as a single JSON file before deletion
  const exportAnimalData = () => {
    const data = {
      profile:     animal,
      feedings,
      weightHistory,
      sheddingLog,
      healthNotes,
      exportedAt:  new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href = url;
    a.download = `${animal.name || "animal"}-data.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const confirmDelete = () => {
    deleteAnimalProfile();
    setShowDeleteModal(false);
  };

  // hasAnimal: a profile exists if the name field is non-empty
  const hasAnimal = !!(animal?.name?.trim());

  return (
    <div className="flex flex-col gap-4">

      {/* Delete confirmation modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-6">
          <div className={`${theme.glass} rounded-[32px] p-8 max-w-sm w-full flex flex-col gap-4`}>
            <h3 className={`${theme.textMain} font-bold text-xl`}>{t("deleteAnimalConfirmTitle")}</h3>
            <p className={`${theme.textSub} text-sm leading-relaxed`}>{t("deleteAnimalConfirmMsg")}</p>
            {/* Download first */}
            <button onClick={exportAnimalData}
              className={`w-full py-3 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 ${theme.glass} ${theme.textMain}`}>
              <Icon name="download" className="w-4 h-4" />
              {t("deleteAnimalDownload")}
            </button>
            {/* Confirm delete */}
            <button onClick={confirmDelete}
              className="w-full py-3 rounded-2xl font-bold text-sm bg-red-500/80 text-white border border-red-400/50">
              {t("deleteAnimalConfirm")}
            </button>
            {/* Cancel */}
            <button onClick={() => setShowDeleteModal(false)}
              className={`w-full py-3 rounded-2xl font-bold text-sm ${theme.glass} ${theme.textMain}`}>
              {t("cancel")}
            </button>
          </div>
        </div>
      )}

      {/* Terrarium header card */}
      {editingTer ? (
        <GlassCard theme={theme} className="flex flex-col gap-4">
          <h3 className={`${theme.textMain} font-bold text-lg`}>{t("editTerrarium")}</h3>
          {[
            { lbl: t("terrariumName"), val: terNameDraft, set: setTerNameDraft, type: "text" },
            { lbl: t("espIpAddress"),  val: terIpDraft,   set: setTerIpDraft,   type: "text",     mono: true },
            { lbl: t("apiKeyLabel"),   val: terKeyDraft,  set: setTerKeyDraft,  type: "password", mono: true },
          ].map(({ lbl, val, set, type, mono }) => (
            <div key={lbl}>
              <label className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest block mb-1`}>{lbl}</label>
              <input type={type} value={val} onChange={e => set(e.target.value)}
                className={`w-full ${theme.inputBg} ${theme.textMain} rounded-xl p-3 outline-none text-sm ${mono ? "font-mono" : ""}`} />
            </div>
          ))}
          {/* Dimensions */}
          <p className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest`}>{t("dimensions")} (cm)</p>
          <div className="grid grid-cols-3 gap-2">
            {[{ ph: t("dimLength"), val: terLenDraft, set: setTerLenDraft },
              { ph: t("dimWidth"),  val: terWidDraft, set: setTerWidDraft },
              { ph: t("dimHeight"), val: terHgtDraft, set: setTerHgtDraft }].map(({ ph, val, set }) => (
              <div key={ph}>
                <label className={`${theme.textSub} text-[9px] font-bold uppercase tracking-widest block mb-1`}>{ph}</label>
                <input type="number" value={val} onChange={e => set(e.target.value)}
                  className={`w-full ${theme.inputBg} ${theme.textMain} rounded-xl p-3 outline-none text-sm text-center`} />
              </div>
            ))}
          </div>
          {/* Enclosure type */}
          <p className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest`}>{t("enclosureType")}</p>
          <div className={`flex ${theme.inputBg} rounded-2xl p-1`}>
            {[{ key:"terrarium",   label: t("typeTerrarium"),   icon:"home"  },
              { key:"aquarium",    label: t("typeAquarium"),    icon:"waves" },
              { key:"hydroponics", label: t("typeHydroponics"), icon:"leaf"  },
              { key:"agriculture", label: t("typeAgriculture"), icon:"sun"   }].map(({ key, label, icon }) => (
              <button key={key} type="button" onClick={() => setTerTypeDraft(key)}
                className={`flex-1 flex items-center justify-center gap-1 py-2 rounded-xl text-[9px] font-bold uppercase tracking-widest transition-all duration-300 ${terTypeDraft === key ? "shadow-md" : `${theme.textSub} opacity-70`}`}
                style={terTypeDraft === key ? { backgroundColor: theme.accent, color: theme.bg } : {}}>
                <Icon name={icon} className="w-3 h-3" /> {label}
              </button>
            ))}
          </div>
          {/* Connected Hardware Relays */}
          <p className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest`}>{t("connectedRelays")}</p>
          <div className={`${theme.inputBg} rounded-2xl p-4 flex flex-col gap-3`}>
            {[
              { key:"mister",    label:"Water Mister" },
              { key:"heat",      label:"Heat Mat"     },
              { key:"uv",        label:"UV Light"     },
              { key:"led",       label:"LED Light"    },
              { key:"waterPump", label:t("waterPump") },
              { key:"airPump",   label:t("airPump")   },
            ].map(({ key, label }) => (
              <label key={key} className="flex items-center justify-between cursor-pointer">
                <span className={`${theme.textMain} text-sm font-medium`}>{label}</span>
                <button type="button"
                  onClick={() => setTerDevicesDraft(p => ({ ...p, [key]: !p[key] }))}
                  className="relative w-9 h-5 rounded-full border border-white/20 transition-colors duration-300 flex-shrink-0"
                  style={{ backgroundColor: terDevicesDraft[key] ? theme.accent : "#334155" }}>
                  <span className={`absolute top-[2px] w-4 h-4 bg-white rounded-full shadow-sm transition-all duration-300 ${terDevicesDraft[key] ? "left-4" : "left-0.5"}`} />
                </button>
              </label>
            ))}
          </div>
          <div className="flex gap-2">
            <button onClick={() => setEditingTer(false)}
              className={`flex-1 py-3 rounded-xl font-bold text-sm bg-black/20 ${theme.textMain}`}>{t("back")}</button>
            <button onClick={saveTer} className="flex-1 py-3 rounded-xl font-bold text-sm"
              style={{ backgroundColor: theme.accent, color: theme.bg }}>{t("save")}</button>
          </div>
        </GlassCard>
      ) : (
        <GlassCard theme={theme} className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="p-4 rounded-2xl bg-white/10">
              <Icon name={ter.enclosureType === "aquarium" ? "waves" : ter.enclosureType === "hydroponics" ? "leaf" : ter.enclosureType === "agriculture" ? "sun" : "home"} className={`w-7 h-7 ${theme.textMain}`} />
            </div>
            <div>
              <h2 className={`${theme.textMain} font-bold text-2xl tracking-tight`}>{ter.name}</h2>
              <div className="flex items-center gap-1.5 mt-0.5">
                <div className={`w-1.5 h-1.5 rounded-full ${ter.ip ? "bg-green-400" : "bg-white/20"}`} />
                <span className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest`}>
                  {ter.ip ? `${t("connected")} · ${ter.ip}` : t("notConfigured")}
                </span>
                <span className={`${theme.textSub} text-[9px] opacity-60`}>·</span>
                <span className={`${theme.textSub} text-[9px] font-bold uppercase tracking-widest`}>
                  {ter.enclosureType === "aquarium" ? t("typeAquarium") : ter.enclosureType === "hydroponics" ? t("typeHydroponics") : ter.enclosureType === "agriculture" ? t("typeAgriculture") : t("typeTerrarium")}
                </span>
              </div>
              {(ter.length || ter.width || ter.height) && (
                <p className={`${theme.textSub} text-[10px] mt-0.5`}>
                  {[ter.length, ter.width, ter.height].filter(Boolean).join(" × ")} cm
                </p>
              )}
            </div>
          </div>
          <button onClick={() => { setTerNameDraft(ter.name); setTerIpDraft(ter.ip||""); setTerKeyDraft(ter.apiKey||""); setTerLenDraft(ter.length||""); setTerWidDraft(ter.width||""); setTerHgtDraft(ter.height||""); setTerTypeDraft(ter.enclosureType||"terrarium"); setTerDevicesDraft({ ...DEFAULT_DEVICES_DRAFT, ...(ter.connectedDevices||{}) }); setEditingTer(true); }}
            className={`${theme.textSub} p-2`}>
            <Icon name="edit" className="w-5 h-5" />
          </button>
        </GlassCard>
      )}

      {/* Animal / Primary Crop section header */}
      <div className="flex items-center justify-between ml-1 mt-1">
        <p className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest flex items-center gap-2`}>
          <Icon name={enclosureType === "agriculture" ? "leaf" : "heart"} className="w-4 h-4" />
          {enclosureType === "agriculture" ? t("primaryCrop") : t("terrariumAnimal")}
        </p>
        {hasAnimal && !isEditingAnimal && (
          <button onClick={() => setShowDeleteModal(true)}
            className={`${theme.textSub} hover:text-red-400 transition-colors flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest`}>
            <Icon name="trash" className="w-3.5 h-3.5" />
            {t("deleteAnimal")}
          </button>
        )}
      </div>

      {/* Bug fix: show edit form even when no animal exists yet (adding a new profile) */}
      {isEditingAnimal && !hasAnimal ? (
        <AnimalEditForm t={t} animal={{ name:"", species:"", weight:"", hatchDate:"" }}
          weightUnit={weightUnit} theme={theme} fmtTemp={fmtTemp}
          onSave={draft => {
            const cleanWeight = draft.weight.toString().replace(/[^\d.]/g, "");
            setAnimal({ ...draft, weight: cleanWeight || draft.weight });
            setIsEditingAnimal(false);
          }} />
      ) : hasAnimal ? (
        <AnimalTab t={t} lang={lang} animal={animal} setAnimal={setAnimal}
          isEditingAnimal={isEditingAnimal} setIsEditingAnimal={setIsEditingAnimal}
          feedings={feedings} setFeedings={setFeedings}
          selectedDate={selectedDate} setSelectedDate={setSelectedDate}
          calendarMonth={calendarMonth} prevMonth={prevMonth} nextMonth={nextMonth}
          checklist={checklist} setChecklist={setChecklist}
          newTaskText={newTaskText} setNewTaskText={setNewTaskText}
          weightHistory={weightHistory} addWeightEntry={addWeightEntry}
          weightUnit={weightUnit} sensors={sensors} setThresholds={setThresholds}
          fmtTemp={fmtTemp} sheddingLog={sheddingLog} addShed={addShed} deleteShed={deleteShed}
          healthNotes={healthNotes} addHealthNote={addHealthNote} deleteHealthNote={deleteHealthNote}
          enclosureType={enclosureType} />
      ) : (
        <GlassCard theme={theme} className="flex flex-col items-center gap-4 py-10">
          <div className="w-20 h-20 rounded-full bg-white/10 flex items-center justify-center border border-white/20">
            <span className="text-4xl">🦎</span>
          </div>
          <div className="text-center">
            <p className={`${theme.textMain} font-semibold text-lg`}>{t("noAnimal")}</p>
            <p className={`${theme.textSub} text-sm mt-1`}>Add an animal profile to start tracking.</p>
          </div>
          <button onClick={() => setIsEditingAnimal(true)}
            className="px-6 py-3 rounded-2xl font-bold text-sm"
            style={{ backgroundColor: theme.accent, color: theme.bg }}>
            {t("addAnimal")}
          </button>
        </GlassCard>
      )}

      {/* ── Hardware Setup ── */}
      <HardwareSection t={t} hardware={hardware} setHardware={setHardware} theme={theme} />
    </div>
  );
} // TerrariumDetailTab

// Edit form lives outside AnimalTab so useState is a proper top-level hook call

const AVATAR_OPTIONS = ['🦎','🐸','🐢','🐍','🦐','🐌','🐟','🌱','🦔','🐛','🦋','🐠','🌵','🍄'];
export default TerrariumDetailTab;
