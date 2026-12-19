import React from "react";
import { useApp } from "../context/AppContext";
import Icon from "../components/Icon";
import { GlassCard, TInput } from "../components/ui";
import ConsumablesSection from "./ConsumablesSection";

function EcosystemTab({ t, plants, deletePlant, isAddingPlant, setIsAddingPlant, newPlant, setNewPlant, handleAddPlant, colonies, deleteColony, isAddingColony, setIsAddingColony, newColony, setNewColony, handleAddColony, substrateLayers, deleteLayer, isAddingLayer, setIsAddingLayer, newLayer, setNewLayer, handleAddLayer, todayStr, enclosureType, consumables, setConsumables }) {
  const { theme } = useApp();
  const isAquarium    = enclosureType === "aquarium";
  const isHydroponics = enclosureType === "hydroponics";

  // Dynamic section labels
  const floraLabel     = isAquarium ? t("aquaticPlants") : isHydroponics ? t("cropCycle") : t("floraCatalog");
  const cleanersLabel  = isAquarium ? t("tankCleaners")  : t("microfauna");
  const substrateLabel = isAquarium ? t("bottomSubstrate") : t("substrate");

  return (
    <div className="flex flex-col gap-4">
      <h2 className={`${theme.textMain} font-semibold text-xl tracking-tight mb-2`}>{t("ecosystem-tab")}</h2>

      {/* Flora / Aquatic Plants / Crop Cycle */}
      <h3 className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest flex items-center gap-2`}>
        <Icon name="leaf" className="w-4 h-4" /> {floraLabel}
      </h3>
      {plants.map(p => (
        <GlassCard key={p.id} theme={theme} className="flex justify-between items-center p-5">
          <div className="flex gap-4 items-center">
            <div className="p-3 rounded-full bg-white/10"><Icon name="leaf" className={`w-5 h-5 ${theme.textMain}`} /></div>
            <div>
              <h4 className={`${theme.textMain} font-bold`}>{p.name}</h4>
              <p className={`${theme.textSub} text-xs italic`}>{p.species}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className={`${theme.textSub} text-[9px] uppercase tracking-widest`}>{t("plantedOn")}</p>
              <p className={`${theme.textMain} text-xs`}>{p.date}</p>
            </div>
            <button onClick={() => deletePlant(p.id)} className={`${theme.textSub} hover:text-red-400 transition-colors p-1`}>
              <Icon name="trash" className="w-4 h-4" />
            </button>
          </div>
        </GlassCard>
      ))}
      {isAddingPlant ? (
        <GlassCard theme={theme} className="flex flex-col gap-4">
          <h4 className={`${theme.textMain} font-semibold text-sm`}>{t("addPlant")}</h4>
          <TInput ph={t("plantName")}    val={newPlant.name}    set={v => setNewPlant({ ...newPlant, name: v })} />
          <TInput ph={t("botanicalName")} val={newPlant.species} set={v => setNewPlant({ ...newPlant, species: v })} />
          <TInput ph="" val={newPlant.date} set={v => setNewPlant({ ...newPlant, date: v })} type="date" />
          <div className="flex gap-2">
            <button onClick={() => setIsAddingPlant(false)} className={`flex-1 py-3 rounded-xl font-bold text-sm bg-black/20 ${theme.textMain}`}>{t("back")}</button>
            <button onClick={handleAddPlant} className="flex-1 py-3 rounded-xl font-bold text-sm" style={{ backgroundColor: theme.accent, color: theme.bg }}>{t("save")}</button>
          </div>
        </GlassCard>
      ) : (
        <button onClick={() => setIsAddingPlant(true)} className={`w-full py-3 rounded-xl font-bold text-xs border border-white/20 ${theme.textMain} hover:bg-white/10 transition-colors`}>
          + {t("addPlant")}
        </button>
      )}

      {/* Microfauna / Tank Cleaners */}
      <h3 className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest mt-4 flex items-center gap-2`}>
        <Icon name="bug" className="w-4 h-4" /> {cleanersLabel}
      </h3>
      {colonies.length === 0 && (
        <GlassCard theme={theme} className="p-5 text-center">
          <p className={`${theme.textSub} text-xs italic`}>{t("noColonies")}</p>
        </GlassCard>
      )}
      {colonies.map(c => (
        <GlassCard key={c.id} theme={theme} className="flex justify-between items-center p-5">
          <div className="flex gap-4 items-center">
            <div className="p-3 rounded-full bg-white/10"><Icon name="bug" className={`w-5 h-5 ${theme.textMain}`} /></div>
            <div>
              <h4 className={`${theme.textMain} font-bold text-sm`}>{c.name}</h4>
              <p className={`${theme.textSub} text-xs`}>{c.count} individuals</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <p className={`${theme.textMain} text-xs`}>{c.date}</p>
            <button onClick={() => deleteColony(c.id)} className={`${theme.textSub} hover:text-red-400 transition-colors p-1`}>
              <Icon name="trash" className="w-4 h-4" />
            </button>
          </div>
        </GlassCard>
      ))}
      {isAddingColony ? (
        <GlassCard theme={theme} className="flex flex-col gap-4">
          <TInput ph={t("colonyName")}  val={newColony.name}  set={v => setNewColony({ ...newColony, name: v })} />
          <TInput ph={t("colonyCount")} val={newColony.count} set={v => setNewColony({ ...newColony, count: v })} />
          <TInput ph="" val={newColony.date} set={v => setNewColony({ ...newColony, date: v })} type="date" />
          <div className="flex gap-2">
            <button onClick={() => setIsAddingColony(false)} className={`flex-1 py-3 rounded-xl font-bold text-sm bg-black/20 ${theme.textMain}`}>{t("back")}</button>
            <button onClick={handleAddColony} className="flex-1 py-3 rounded-xl font-bold text-sm" style={{ backgroundColor: theme.accent, color: theme.bg }}>{t("save")}</button>
          </div>
        </GlassCard>
      ) : (
        <button onClick={() => setIsAddingColony(true)} className={`w-full py-3 rounded-xl font-bold text-xs border border-white/20 ${theme.textMain} hover:bg-white/10 transition-colors`}>
          + {t("addColony")}
        </button>
      )}

      {/* Substrate / Bottom Sand/Gravel */}
      <h3 className={`${theme.textSub} font-bold text-[10px] uppercase tracking-widest mt-4 flex items-center gap-2`}>
        <Icon name="layers" className="w-4 h-4" /> {substrateLabel}
      </h3>
      {substrateLayers.length === 0 && (
        <GlassCard theme={theme} className="p-5 text-center">
          <p className={`${theme.textSub} text-xs italic`}>{t("noLayers")}</p>
        </GlassCard>
      )}
      {substrateLayers.map((layer, i) => (
        <GlassCard key={layer.id} theme={theme} className="flex items-center gap-4 p-5">
          <div className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs flex-shrink-0"
            style={{ backgroundColor: theme.accent, color: theme.bg }}>{i + 1}</div>
          <div className="flex-1">
            <h4 className={`${theme.textMain} font-bold text-sm`}>{layer.name}</h4>
            <p className={`${theme.textSub} text-xs`}>{layer.depth}cm{layer.pct ? ` · ${layer.pct}% of mix` : ""}</p>
          </div>
          <button onClick={() => deleteLayer(layer.id)} className={`${theme.textSub} hover:text-red-400 transition-colors p-1 flex-shrink-0`}>
            <Icon name="trash" className="w-4 h-4" />
          </button>
        </GlassCard>
      ))}
      {isAddingLayer ? (
        <GlassCard theme={theme} className="flex flex-col gap-4">
          <TInput ph={t("layerName")} val={newLayer.name} set={v => setNewLayer({ ...newLayer, name: v })} />
          <div className="flex gap-3">
            <TInput ph={t("layerDepth")} val={newLayer.depth} set={v => setNewLayer({ ...newLayer, depth: v })} type="number" />
            <TInput ph={t("layerPct")}   val={newLayer.pct}   set={v => setNewLayer({ ...newLayer, pct: v })}   type="number" />
          </div>
          <div className="flex gap-2">
            <button onClick={() => setIsAddingLayer(false)} className={`flex-1 py-3 rounded-xl font-bold text-sm bg-black/20 ${theme.textMain}`}>{t("back")}</button>
            <button onClick={handleAddLayer} className="flex-1 py-3 rounded-xl font-bold text-sm" style={{ backgroundColor: theme.accent, color: theme.bg }}>{t("save")}</button>
          </div>
        </GlassCard>
      ) : (
        <button onClick={() => setIsAddingLayer(true)} className={`w-full py-3 rounded-xl font-bold text-xs border border-white/20 ${theme.textMain} hover:bg-white/10 transition-colors`}>
          + {t("addLayer")}
        </button>
      )}

      {/* ── Consumables & Lifespan ── */}
      <ConsumablesSection t={t} theme={theme} consumables={consumables} setConsumables={setConsumables} todayStr={todayStr} />
    </div>
  );
}
export default EcosystemTab;
