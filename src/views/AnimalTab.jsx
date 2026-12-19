import React, { useState } from "react";
import { useApp } from "../context/AppContext";
import { T } from "../i18n/translations";
import Icon from "../components/Icon";
import { GlassCard } from "../components/ui";
import { lookupSpeciesProfile } from "../constants/speciesProfiles";
import { is3DModel, isImageUrl } from "../utils";
import AnimalEditForm from "./AnimalEditForm";

function AnimalTab({ t, lang, animal, setAnimal, isEditingAnimal, setIsEditingAnimal, feedings, setFeedings, selectedDate, setSelectedDate, calendarMonth, prevMonth, nextMonth, checklist, setChecklist, newTaskText, setNewTaskText, weightHistory, addWeightEntry, weightUnit, sensors, setThresholds, fmtTemp, sheddingLog, addShed, deleteShed, healthNotes, addHealthNote, deleteHealthNote, enclosureType }) {
  const { theme } = useApp();
  const [newMealMode, setNewMealMode] = useState(false);
  const [newMealText, setNewMealText] = useState("");
  const [newWeightInput, setNewWeightInput] = useState("");
  const [showWeightInput, setShowWeightInput] = useState(false);
  const [thresholdsAppliedMsg, setThresholdsAppliedMsg] = useState(false);
  const [showShedForm, setShowShedForm] = useState(false);
  const [shedDateInput, setShedDateInput] = useState(new Date().toISOString().split("T")[0]);
  const [shedNotesInput, setShedNotesInput] = useState("");
  const [newHealthText, setNewHealthText] = useState("");
  const { year, month } = calendarMonth;
  const calDays = Array(new Date(year, month, 1).getDay()).fill(null)
    .concat(Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, i) => i + 1));

  const addMeal    = e => { e.preventDefault(); if (newMealText.trim()) { setFeedings(p => [{ date: selectedDate, food: newMealText }, ...p]); setNewMealText(""); setNewMealMode(false); } };
  const toggleTask = id => setChecklist(p => p.map(item => item.id === id ? { ...item, done: !item.done } : item));
  const deleteTask = id => setChecklist(p => p.filter(item => item.id !== id));
  const addTask    = e => { e.preventDefault(); if (newTaskText.trim()) { setChecklist(p => [...p, { id: Date.now(), text: newTaskText, done: false, isCustom: true }]); setNewTaskText(""); } };

  const handleAddShed = e => {
    e.preventDefault();
    addShed(shedDateInput, shedNotesInput.trim());
    setShedNotesInput("");
    setShowShedForm(false);
  };

  const handleAddHealthNote = e => {
    e.preventDefault();
    if (newHealthText.trim()) {
      addHealthNote(newHealthText.trim());
      setNewHealthText("");
    }
  };

  const handleAddWeight = e => {
    e.preventDefault();
    const val = parseFloat(newWeightInput);
    if (!isNaN(val) && val > 0) {
      addWeightEntry(val);
      setAnimal(prev => ({ ...prev, weight: String(val) }));
      setNewWeightInput("");
      setShowWeightInput(false);
    }
  };

  // Weight normalisation on profile save: strip any trailing unit chars ("42g" → "42")
  const handleSaveProfile = (draft) => {
    const cleanWeight = draft.weight.toString().replace(/[^\d.]/g, "");
    setAnimal({ ...draft, weight: cleanWeight || draft.weight });
    setIsEditingAnimal(false);
  };

  // CSV export for feeding log
  const exportFeedingCSV = () => {
    const rows = [["Date","Food"], ...feedings.map(f => [f.date, f.food])];
    const csv = rows.map(r => r.map(c => `"${c}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `${animal.name}-feeding-log.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  // Build weight chart data from history
  const weightChartData = weightHistory.slice(-12).map(entry => ({
    label: new Date(entry.ts).toLocaleDateString(lang === "es" ? "es-ES" : "en-US", { month: "short", day: "numeric" }),
    value: entry.grams,
  }));

  // Look up care profile for the current species
  const careProfile = lookupSpeciesProfile(animal.species);

  const applyProfileThresholds = () => {
    if (!careProfile) return;
    setThresholds({
      tempHigh: careProfile.tempDayMax,
      tempLow:  careProfile.tempNightMin,
      humHigh:  careProfile.humidityMax,
      humLow:   careProfile.humidityMin,
    });
    setThresholdsAppliedMsg(true);
    setTimeout(() => setThresholdsAppliedMsg(false), 2500);
  };

  // Live comparison: is the current reading within the care profile's day range?
  const liveCheck = careProfile && sensors ? [
    { label: t("tempDay"),   current: sensors.tempWarm, min: careProfile.tempDayMin,    max: careProfile.tempDayMax,    unit: "°C", fmt: v => fmtTemp(v) },
    { label: t("tempNight"), current: sensors.tempCool, min: careProfile.tempNightMin,  max: careProfile.tempNightMax,  unit: "°C", fmt: v => fmtTemp(v) },
    { label: t("humidity"),  current: sensors.humidity, min: careProfile.humidityMin,   max: careProfile.humidityMax,   unit: "%",  fmt: v => `${v}%` },
    { label: t("uvIndex"),   current: sensors.uvIndex,  min: careProfile.uvIndexMin,    max: careProfile.uvIndexMax,    unit: "",   fmt: v => v?.toFixed(1) ?? "—" },
  ] : [];

  // ── Age calculation ──────────────────────────────────────────
  const ageLabel = (() => {
    if (!animal.hatchDate) return null;
    const birth = new Date(animal.hatchDate);
    if (isNaN(birth)) return null;
    const now = new Date();
    let years  = now.getFullYear() - birth.getFullYear();
    let months = now.getMonth()    - birth.getMonth();
    if (months < 0) { years--; months += 12; }
    if (years > 0) return `${years}y ${months}m`;
    return `${months} ${lang === "es" ? "meses" : "mo"}`;
  })();

  return (
    <div className="flex flex-col gap-4">
      {/* Profile view / edit */}
      {!isEditingAnimal ? (
        <>
          {/* ══════════════════════════════════════════════════════
               ANIMAL HERO — two-zone layout
               Left : name · species · edit · stat pills
               Right: large floating 3D / image / emoji avatar
          ══════════════════════════════════════════════════════ */}
          <div
            className="rounded-2xl border border-white/15 backdrop-blur-md relative"
            style={{ background: "rgba(255,255,255,0.06)" }}
          >
            <div className="flex items-stretch gap-0 min-h-[192px]">

              {/* ── LEFT: identity ──────────────────────────────── */}
              <div className="flex-1 flex flex-col justify-between p-5 min-w-0">
                <div>
                  {/* Edit button top-right of this pane */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2
                        className={`${theme.textMain} font-bold leading-tight`}
                        style={{ fontSize: "clamp(1.3rem, 5vw, 1.75rem)" }}
                      >
                        {animal.name || "—"}
                      </h2>
                      {animal.species ? (
                        <p className={`${theme.textSub} text-xs mt-1 italic leading-snug`}>
                          {animal.species}
                        </p>
                      ) : null}
                    </div>
                    <button
                      onClick={() => setIsEditingAnimal(true)}
                      className={`${theme.textSub} p-1.5 flex-shrink-0 opacity-60 hover:opacity-100 transition-opacity`}
                    >
                      <Icon name="edit" className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Stat pills — anchored to bottom of left pane */}
                <div className="flex flex-wrap gap-1.5 mt-4">
                  {animal.weight ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full border border-white/15"
                      style={{ background: "rgba(255,255,255,0.08)" }}>
                      <span className={theme.textSub}>⚖</span>
                      <span className={theme.textMain}>{animal.weight} {weightUnit}</span>
                    </span>
                  ) : null}
                  {ageLabel ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full border border-white/15"
                      style={{ background: "rgba(255,255,255,0.08)" }}>
                      <span className={theme.textSub}>🎂</span>
                      <span className={theme.textMain}>{ageLabel}</span>
                    </span>
                  ) : null}
                  {animal.hatchDate ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full border border-white/15"
                      style={{ background: "rgba(255,255,255,0.08)" }}>
                      <span className={theme.textSub}>🥚</span>
                      <span className={theme.textMain}>{animal.hatchDate}</span>
                    </span>
                  ) : null}
                </div>
              </div>

              {/* ── RIGHT: avatar — NO overflow-hidden ──────────── */}
              <div
                className="flex-shrink-0 flex items-center justify-center rounded-r-2xl border-l border-white/10"
                style={{
                  width: 192, minHeight: 192,
                  background: "rgba(255,255,255,0.04)",
                  /* subtle inner radial glow so the model looks "floating" */
                  boxShadow: "inset 0 0 40px rgba(255,255,255,0.04)",
                }}
              >
                {is3DModel(animal.avatar) ? (
                  <model-viewer
                    src={animal.avatar}
                    auto-rotate
                    camera-controls
                    disable-zoom
                    environment-image="neutral"
                    exposure="1"
                    style={{
                      width: "192px", height: "192px",
                      backgroundColor: "transparent",
                      borderRadius: "0 1rem 1rem 0",
                    }}
                  ></model-viewer>
                ) : isImageUrl(animal.avatar) ? (
                  <img
                    src={animal.avatar}
                    alt={animal.name}
                    style={{ width: 160, height: 160, objectFit: "cover", borderRadius: "0.75rem" }}
                  />
                ) : (
                  <span style={{ fontSize: 80, lineHeight: 1 }}>{animal.avatar || "🦎"}</span>
                )}
              </div>
            </div>
          </div>

          {/* ══════════════════════════════════════════════════════
               SPECS GRID — key stats at a glance
          ══════════════════════════════════════════════════════ */}
          {(() => {
            const specCards = [
              animal.weight && {
                icon: "⚖️", label: t("weight"),
                value: `${animal.weight} ${weightUnit}`,
              },
              ageLabel && {
                icon: "🎂", label: lang === "es" ? "Edad" : "Age",
                value: ageLabel,
              },
              animal.hatchDate && {
                icon: "🥚", label: t("hatchDate"),
                value: animal.hatchDate,
              },
              careProfile && {
                icon: "🌡️", label: t("tempDay"),
                value: `${fmtTemp(careProfile.tempDayMin)}–${fmtTemp(careProfile.tempDayMax)}`,
              },
              careProfile && {
                icon: "💧", label: t("humidity"),
                value: `${careProfile.humidityMin}–${careProfile.humidityMax}%`,
              },
              careProfile && careProfile.uvIndexMax > 0 && {
                icon: "☀️", label: t("uvIndex"),
                value: `${careProfile.uvIndexMin}–${careProfile.uvIndexMax}`,
              },
            ].filter(Boolean);

            if (!specCards.length) return null;
            return (
              <div className="grid grid-cols-3 gap-2">
                {specCards.map(({ icon, label, value }) => (
                  <div
                    key={label}
                    className="flex flex-col gap-1 rounded-xl px-3 py-3 border border-white/10"
                    style={{ background: "rgba(255,255,255,0.05)" }}
                  >
                    <span className="text-base leading-none">{icon}</span>
                    <span className={`${theme.textSub} text-[9px] font-bold uppercase tracking-widest mt-1`}>
                      {label}
                    </span>
                    <span className={`${theme.textMain} text-sm font-bold font-mono leading-tight`}>
                      {value}
                    </span>
                  </div>
                ))}
              </div>
            );
          })()}

          {/* ── Species care profile ── */}
          <h3 className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest mt-2 ml-1 flex items-center gap-2`}>
            <Icon name="info" className="w-4 h-4" /> {t("careProfile")}
          </h3>
          {careProfile ? (
            <GlassCard theme={theme} className="flex flex-col gap-4">
              {/* Header */}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className={`${theme.textMain} font-bold text-base`}>{careProfile.displayName}</p>
                  <p className={`${theme.textSub} text-[10px] mt-0.5`}>{t("careProfileFor")} {animal.species}</p>
                </div>
                <button onClick={applyProfileThresholds}
                  className="text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-xl flex-shrink-0 transition-all"
                  style={{ backgroundColor: thresholdsAppliedMsg ? "#4ade80" : theme.accent, color: theme.bg }}>
                  {thresholdsAppliedMsg ? `✓ ${t("thresholdsApplied")}` : t("applyThresholds")}
                </button>
              </div>

              {/* Recommended ranges table */}
              <div className="flex flex-col gap-2 pt-3 border-t border-current opacity-80">
                {[
                  { label: t("tempDay"),   range: `${fmtTemp(careProfile.tempDayMin)} – ${fmtTemp(careProfile.tempDayMax)}` },
                  { label: t("tempNight"), range: `${fmtTemp(careProfile.tempNightMin)} – ${fmtTemp(careProfile.tempNightMax)}` },
                  { label: t("humidity"),  range: `${careProfile.humidityMin}% – ${careProfile.humidityMax}%` },
                  { label: t("uvIndex"),   range: `${careProfile.uvIndexMin} – ${careProfile.uvIndexMax}` },
                ].map(({ label, range }) => (
                  <div key={label} className="flex items-center justify-between">
                    <span className={`${theme.textSub} text-xs`}>{label}</span>
                    <span className={`${theme.textMain} text-xs font-bold font-mono`}>{range}</span>
                  </div>
                ))}
              </div>

              {/* Live current vs ideal comparison */}
              {liveCheck.length > 0 && (
                <div className="pt-3 border-t border-current opacity-80">
                  <p className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest mb-3`}>{t("currentVsIdeal")}</p>
                  <div className="flex flex-col gap-2">
                    {liveCheck.map(({ label, current, min, max, fmt }) => {
                      const inRange = current !== undefined && current >= min && current <= max;
                      const statusColor = current === undefined ? "#A1A896" : inRange ? "#4ade80" : "#f87171";
                      return (
                        <div key={label} className="flex items-center justify-between">
                          <span className={`${theme.textSub} text-xs`}>{label}</span>
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: statusColor }} />
                            <span className="text-xs font-bold font-mono" style={{ color: statusColor }}>
                              {current !== undefined ? fmt(current) : "—"}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Care notes */}
              <div className="pt-3 border-t border-current opacity-80">
                <p className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest mb-1`}>{t("careNotes")}</p>
                <p className={`${theme.textSub} text-xs leading-relaxed`}>{careProfile.notes}</p>
              </div>
            </GlassCard>
          ) : (
            <GlassCard theme={theme} className="p-5 flex flex-col gap-1">
              <p className={`${theme.textSub} text-xs`}>{t("careProfileNone")}</p>
              <p className={`${theme.textSub} text-[10px] opacity-70 italic`}>{t("careProfileNoneHint")}</p>
            </GlassCard>
          )}

          {/* Weight history chart */}
          <h3 className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest mt-2 ml-1 flex items-center gap-2`}>
            <Icon name="trendUp" className="w-4 h-4" /> {t("weightHistory")}
          </h3>
          {weightChartData.length >= 2 ? (
            <GlassCard theme={theme} className="flex flex-col gap-4">
              <div className="flex items-end justify-between gap-1 h-20">
                {(() => {
                  const vals = weightChartData.map(d => d.value);
                  const min = Math.min(...vals), max = Math.max(...vals);
                  const range = max - min || 1;
                  return weightChartData.map((d, i) => (
                    <div key={i} className="flex flex-col items-center flex-1 gap-1 h-full justify-end">
                      <div className="w-full rounded-t-md transition-all duration-700"
                        style={{ height: `${((d.value - min) / range) * 80 + 20}%`, backgroundColor: theme.chartAccent, opacity: 0.85 }} />
                      {i === 0 || i === weightChartData.length - 1
                        ? <span className={`${theme.textSub} text-[8px] font-bold`}>{d.label}</span>
                        : <span className="text-[8px] opacity-0">·</span>}
                    </div>
                  ));
                })()}
              </div>
              <div className="flex justify-between items-center pt-2 border-t border-current opacity-80">
                <div>
                  <p className={`${theme.textSub} text-[9px] uppercase tracking-widest`}>Latest</p>
                  <p className={`${theme.textMain} font-bold text-sm`}>{weightChartData[weightChartData.length - 1].value} {weightUnit}</p>
                </div>
                <div className="text-right">
                  <p className={`${theme.textSub} text-[9px] uppercase tracking-widest`}>First logged</p>
                  <p className={`${theme.textMain} font-bold text-sm`}>{weightChartData[0].value} {weightUnit}</p>
                </div>
              </div>
            </GlassCard>
          ) : (
            <GlassCard theme={theme} className="p-5 text-center">
              <p className={`${theme.textSub} text-xs italic`}>{t("noWeightHistory")}</p>
            </GlassCard>
          )}

          {/* Log weight form */}
          {showWeightInput ? (
            <form onSubmit={handleAddWeight} className="flex gap-2">
              <input autoFocus type="number" step="0.1" min="0" placeholder={`${t("logWeight")} (${weightUnit})`} value={newWeightInput}
                onChange={e => setNewWeightInput(e.target.value)}
                className={`flex-1 ${theme.inputBg} ${theme.textMain} rounded-xl p-3 outline-none text-sm`} />
              <button type="submit" className="px-4 py-3 rounded-xl font-bold text-sm" style={{ backgroundColor: theme.accent, color: theme.bg }}>{t("save")}</button>
              <button type="button" onClick={() => setShowWeightInput(false)} className={`px-4 py-3 rounded-xl font-bold text-sm bg-black/20 ${theme.textMain}`}>{t("back")}</button>
            </form>
          ) : (
            <button onClick={() => setShowWeightInput(true)}
              className={`w-full py-3 rounded-xl font-bold text-xs border border-white/20 ${theme.textMain} hover:bg-white/10 transition-colors`}>
              + {t("logWeight")}
            </button>
          )}
        </>
      ) : (
        <AnimalEditForm t={t} animal={animal} weightUnit={weightUnit} onSave={handleSaveProfile} theme={theme} fmtTemp={fmtTemp} />
      )}

      {/* Feeding calendar */}
      <h3 className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest mt-4 ml-1 flex items-center justify-between`}>
        <span className="flex items-center gap-2"><Icon name="calendar" className="w-4 h-4" /> {enclosureType === "agriculture" ? t("fertilizerLog") : t("feedingLog")}</span>
        {feedings.length > 0 && (
          <button onClick={exportFeedingCSV} className={`flex items-center gap-1 ${theme.textSub} hover:${theme.textMain} transition-colors`}>
            <Icon name="download" className="w-3.5 h-3.5" />
            <span className="text-[9px] font-bold uppercase tracking-widest">{t("exportCSV")}</span>
          </button>
        )}
      </h3>
      <GlassCard theme={theme} className="flex flex-col gap-2">
        {/* Month nav */}
        <div className="flex items-center justify-between mb-2">
          <button onClick={prevMonth} className={`p-2 rounded-xl ${theme.glass} ${theme.textMain}`}><Icon name="chevronLeft" className="w-4 h-4" /></button>
          <span className={`${theme.textMain} font-semibold text-lg capitalize`}>
            {new Date(year, month).toLocaleString(lang === "es" ? "es-ES" : "en-US", { month: "long", year: "numeric" })}
          </span>
          <button onClick={nextMonth} className={`p-2 rounded-xl ${theme.glass} ${theme.textMain}`}><Icon name="chevronRight" className="w-4 h-4" /></button>
        </div>
        {/* Day grid */}
        <div className="grid grid-cols-7 gap-1 text-center mb-4">
          {T[lang].daysOfWeek.map((d, i) => <div key={i} className={`${theme.textSub} text-[9px] font-bold`}>{d}</div>)}
          {calDays.map((d, i) => {
            if (!d) return <div key={i} />;
            const ds = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
            const hasFeed = feedings.some(f => f.date === ds);
            const isSel = selectedDate === ds;
            return (
              <div key={i} onClick={() => setSelectedDate(ds)}
                className={`p-2 rounded-xl cursor-pointer relative flex justify-center items-center ${isSel ? "font-bold" : `hover:bg-white/10 ${theme.textMain}`}`}
                style={isSel ? { backgroundColor: theme.accent, color: theme.bg } : {}}>
                <span className="text-sm">{d}</span>
                {hasFeed && <div className="absolute bottom-1 w-1 h-1 rounded-full" style={{ backgroundColor: isSel ? theme.bg : theme.accent }} />}
              </div>
            );
          })}
        </div>
        {/* Selected day meals */}
        <div className={`p-4 rounded-2xl ${theme.inputBg}`}>
          <h4 className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest mb-3`}>
            {new Date(selectedDate + "T12:00:00").toLocaleDateString()}
          </h4>
          {feedings.filter(f => f.date === selectedDate).length > 0
            ? <ul className="flex flex-col gap-2">{feedings.filter(f => f.date === selectedDate).map((f, i) => (
                <li key={i} className={`flex items-center gap-2 ${theme.textMain} text-sm`}>
                  <Icon name="clipboard" className="w-4 h-4 opacity-50" />{f.food}
                </li>))}</ul>
            : <p className={`${theme.textSub} text-xs italic`}>{t("noMeals")}</p>}
          {newMealMode
            ? <form onSubmit={addMeal} className="mt-4 flex gap-2">
                <input autoFocus type="text" placeholder={t("whatEaten")} value={newMealText} onChange={e => setNewMealText(e.target.value)}
                  className={`flex-1 bg-black/20 ${theme.textMain} rounded-lg p-2 outline-none text-xs`} />
                <button type="submit" className="px-3 py-2 rounded-lg font-bold text-xs"
                  style={{ backgroundColor: theme.accent, color: theme.bg }}>{t("save")}</button>
              </form>
            : <button onClick={() => setNewMealMode(true)}
                className={`w-full mt-4 py-2 rounded-lg font-bold text-xs border border-white/20 ${theme.textMain} hover:bg-white/10 transition-colors`}>
                {t("logMeal")}
              </button>}
        </div>
      </GlassCard>

      {/* Maintenance checklist */}
      <h3 className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest mt-4 ml-1 flex items-center gap-2`}>
        <Icon name="info" className="w-4 h-4" /> {t("maintenance")}
      </h3>
      <GlassCard theme={theme} className="flex flex-col gap-4">
        {checklist.map(task => (
          <div key={task.id} className="flex items-center gap-3 group">
            <label className="flex items-center gap-3 flex-1 cursor-pointer">
              <div className={`w-5 h-5 flex-shrink-0 rounded-md flex items-center justify-center border transition-colors ${task.done ? "bg-green-500 border-green-500" : "border-white/30 bg-white/5"}`}>
                {task.done && <Icon name="sun" className="w-3 h-3 text-white" />}
              </div>
              <input type="checkbox" className="hidden" checked={task.done} onChange={() => toggleTask(task.id)} />
              <span className={`${theme.textMain} text-sm font-medium ${task.done ? "line-through opacity-50" : ""}`}>
                {task.isCustom ? task.text : t(task.text)}
              </span>
            </label>
            <button onClick={() => deleteTask(task.id)}
              className={`${theme.textSub} opacity-0 group-hover:opacity-60 hover:!opacity-100 transition-opacity flex-shrink-0 p-1`}>
              <Icon name="trash" className="w-4 h-4" />
            </button>
          </div>
        ))}
        <form onSubmit={addTask} className="mt-2 flex gap-2 border-t border-current opacity-80 pt-4">
          <input type="text" placeholder={t("addTask")} value={newTaskText} onChange={e => setNewTaskText(e.target.value)}
            className={`flex-1 bg-transparent ${theme.textMain} placeholder:opacity-50 outline-none text-sm`} />
          <button type="submit" disabled={!newTaskText.trim()}
            className={`p-1.5 rounded-md ${theme.textMain} opacity-50 hover:opacity-100 disabled:opacity-20`}>
            <Icon name="plus" className="w-5 h-5" />
          </button>
        </form>
      </GlassCard>

      {/* ── Shedding Log ── */}
      <h3 className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest mt-4 ml-1 flex items-center gap-2`}>
        <Icon name="refresh" className="w-4 h-4" /> {t("sheddingLog")}
      </h3>
      <GlassCard theme={theme} className="flex flex-col gap-3">
        {sheddingLog.length === 0 && !showShedForm && (
          <p className={`${theme.textSub} text-xs italic`}>{t("noSheds")}</p>
        )}
        {sheddingLog.map(s => (
          <div key={s.id} className="flex items-start justify-between gap-3 group py-1 border-b border-current opacity-80 last:border-0">
            <div className="flex-1">
              <p className={`${theme.textMain} text-sm font-semibold`}>{s.date}</p>
              {s.notes && <p className={`${theme.textSub} text-xs mt-0.5 leading-relaxed`}>{s.notes}</p>}
            </div>
            <button onClick={() => deleteShed(s.id)}
              className={`${theme.textSub} opacity-0 group-hover:opacity-60 hover:!opacity-100 transition-opacity flex-shrink-0 p-1`}>
              <Icon name="trash" className="w-4 h-4" />
            </button>
          </div>
        ))}
        {showShedForm ? (
          <form onSubmit={handleAddShed} className="flex flex-col gap-3 pt-2 border-t border-current opacity-80">
            <div>
              <label className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest block mb-1`}>{t("hatchDate").replace("Hatch", "Shed")}</label>
              <input type="date" value={shedDateInput} onChange={e => setShedDateInput(e.target.value)}
                className={`w-full ${theme.inputBg} ${theme.textMain} rounded-xl p-3 outline-none text-sm`}
                style={{ colorScheme: theme.id === "birch" ? "light" : "dark" }} />
            </div>
            <div>
              <label className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest block mb-1`}>{t("shedNotes")}</label>
              <input type="text" value={shedNotesInput} onChange={e => setShedNotesInput(e.target.value)}
                placeholder={t("shedNotes")}
                className={`w-full ${theme.inputBg} ${theme.textMain} rounded-xl p-3 outline-none text-sm`} />
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setShowShedForm(false)}
                className={`flex-1 py-3 rounded-xl font-bold text-sm bg-black/20 ${theme.textMain}`}>{t("back")}</button>
              <button type="submit"
                className="flex-1 py-3 rounded-xl font-bold text-sm"
                style={{ backgroundColor: theme.accent, color: theme.bg }}>{t("save")}</button>
            </div>
          </form>
        ) : (
          <button onClick={() => setShowShedForm(true)}
            className={`w-full py-2 rounded-xl font-bold text-xs border border-white/20 ${theme.textMain} hover:bg-white/10 transition-colors mt-1`}>
            {t("logShed")}
          </button>
        )}
      </GlassCard>

      {/* ── Health & Vet Notes ── */}
      <h3 className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest mt-4 ml-1 flex items-center gap-2`}>
        <Icon name="heart" className="w-4 h-4" /> {t("healthNotes")}
      </h3>
      <GlassCard theme={theme} className="flex flex-col gap-3">
        {healthNotes.length === 0 && (
          <p className={`${theme.textSub} text-xs italic`}>{t("noHealthNotes")}</p>
        )}
        {healthNotes.map(n => (
          <div key={n.id} className="flex items-start justify-between gap-3 group py-1 border-b border-current opacity-80 last:border-0">
            <div className="flex-1">
              <p className={`${theme.textSub} text-[9px] font-bold uppercase tracking-widest mb-1`}>
                {new Date(n.ts).toLocaleDateString(lang === "es" ? "es-ES" : "en-US", { day: "numeric", month: "short", year: "numeric" })}
              </p>
              <p className={`${theme.textMain} text-sm leading-relaxed`}>{n.text}</p>
            </div>
            <button onClick={() => deleteHealthNote(n.id)}
              className={`${theme.textSub} opacity-0 group-hover:opacity-60 hover:!opacity-100 transition-opacity flex-shrink-0 p-1 mt-1`}>
              <Icon name="trash" className="w-4 h-4" />
            </button>
          </div>
        ))}
        <form onSubmit={handleAddHealthNote} className="flex gap-2 pt-2 border-t border-current opacity-80">
          <input type="text" placeholder={t("healthNotePlaceholder")} value={newHealthText}
            onChange={e => setNewHealthText(e.target.value)}
            className={`flex-1 bg-transparent ${theme.textMain} placeholder:opacity-40 outline-none text-sm`} />
          <button type="submit" disabled={!newHealthText.trim()}
            className={`p-1.5 rounded-md ${theme.textMain} opacity-50 hover:opacity-100 disabled:opacity-20 flex-shrink-0`}>
            <Icon name="plus" className="w-5 h-5" />
          </button>
        </form>
      </GlassCard>
    </div>
  );
}

export default AnimalTab;
