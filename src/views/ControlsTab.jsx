import React from "react";
import { useApp } from "../context/AppContext";
import Icon from "../components/Icon";
import { GlassCard, DeviceCard, SliderWidget } from "../components/ui";

function ControlsTab({ t, controls, modes, toggleDevice, cycleMode, isStale, targetTemp, setTargetTemp, targetHumidity, setTargetHumidity, targetSoilMoisture, setTargetSoilMoisture, uvIntensity, setUvIntensity, ledBrightness, setLedBrightness, sendSliderValue, fmtTemp, tempUnit, connectedDevices }) {
  const { theme } = useApp();

  // Full device registry — render only what connectedDevices says is connected
  const ALL_DEVICES = [
    { devKey: "mister",    ctrlKey: "misterOn",    label: "Water Mister", icon: "wind"      },
    { devKey: "heat",      ctrlKey: "heatOn",      label: "Heat Mat",     icon: "flame"     },
    { devKey: "uv",        ctrlKey: "uvOn",        label: "UV Light",     icon: "sun"       },
    { devKey: "led",       ctrlKey: "ledOn",       label: "LED Light",    icon: "lightbulb" },
    { devKey: "waterPump", ctrlKey: "waterPumpOn", label: t("waterPump"), icon: "waves"     },
    { devKey: "airPump",   ctrlKey: "airPumpOn",   label: t("airPump"),   icon: "wind"      },
  ];

  const activeDevices = ALL_DEVICES.filter(d => connectedDevices[d.devKey]);
  const activeCount   = activeDevices.filter(d => controls[d.ctrlKey]).length;

  // Slider works in °C internally; display label follows user preference
  const tempSliderUnit  = tempUnit === "F" ? "°F" : "°C";
  const tempSliderValue = tempUnit === "F" ? Math.round((targetTemp * 9/5) + 32) : targetTemp;
  const tempSliderMin   = tempUnit === "F" ? 64 : 18;
  const tempSliderMax   = tempUnit === "F" ? 90 : 32;
  const handleTempChange = v => {
    const celsius = tempUnit === "F" ? Math.round((v - 32) * 5/9) : v;
    setTargetTemp(celsius);
    sendSliderValue("targetDayTemp", celsius);
  };

  if (activeDevices.length === 0) {
    return (
      <GlassCard theme={theme} className="flex flex-col items-center gap-4 py-12 text-center">
        <Icon name="settings" className={`w-10 h-10 ${theme.textSub} opacity-30`} />
        <div>
          <p className={`${theme.textMain} font-semibold`}>No devices connected</p>
          <p className={`${theme.textSub} text-xs mt-1`}>Enable relays in the Terrarium edit form to control devices here.</p>
        </div>
      </GlassCard>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <h2 className={`${theme.textMain} font-semibold text-xl tracking-tight`}>{t("deviceControl")}</h2>
        <span className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest`}>{activeCount} {t("active")}</span>
      </div>
      <div className="grid grid-cols-2 gap-4">
        {activeDevices.map(({ devKey, ctrlKey, label, icon }) => (
          <DeviceCard key={devKey} label={label} mode={modes[devKey]} on={controls[ctrlKey]}
            onToggle={() => toggleDevice(ctrlKey, devKey)} onModeToggle={() => cycleMode(devKey)}
            iconName={icon} disabled={isStale} theme={theme} />
        ))}

        <div className="col-span-2 mt-4 mb-2">
          <h2 className={`${theme.textMain} font-semibold text-xl tracking-tight`}>{t("envTargets")}</h2>
        </div>

        {connectedDevices.heat      && controls.heatOn      && <SliderWidget label={`${t("target")} Temp`}             value={tempSliderValue}    min={tempSliderMin} max={tempSliderMax} unit={tempSliderUnit} onChange={handleTempChange}                                                                          iconName="thermometer" theme={theme} />}
        {connectedDevices.mister    && controls.misterOn    && <SliderWidget label={`${t("target")} ${t("humidity")}`} value={targetHumidity}     min={40}  max={100} unit="%"  onChange={v => { setTargetHumidity(v);     sendSliderValue("targetHumidityHi", v); }} iconName="droplet"     theme={theme} />}
        {connectedDevices.mister    && controls.misterOn    && <SliderWidget label={`${t("target")} Moisture`}         value={targetSoilMoisture} min={30}  max={90}  unit="%"  onChange={v => { setTargetSoilMoisture(v); sendSliderValue("targetSoil",       v); }} iconName="leaf"        theme={theme} />}
        {connectedDevices.uv        && controls.uvOn        && <SliderWidget label="UV Intensity"                       value={uvIntensity}        min={0}   max={100} unit="%"  onChange={v => { setUvIntensity(v);        sendSliderValue("uvIntensity",       v); }} iconName="sun"         theme={theme} />}
        {connectedDevices.led       && controls.ledOn       && <SliderWidget label="LED Brightness"                     value={ledBrightness}      min={0}   max={100} unit="%"  onChange={v => { setLedBrightness(v);      sendSliderValue("ledBrightness",     v); }} iconName="lightbulb"   theme={theme} />}
      </div>
    </div>
  );
}

export default ControlsTab;
