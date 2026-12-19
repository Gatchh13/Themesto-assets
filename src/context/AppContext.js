import { createContext, useContext } from "react";

// ============================================================
// 🎨 THEMES
// Each theme exposes Tailwind class strings so any component
// can style itself consistently without knowing which theme
// is active. Add new themes here — the selector in AppPrefsTab
// will pick them up automatically.
// ============================================================
export const THEMES = [
  {
    id: "charcoal", name: "Charcoal",
    bg: "bg-[#161716]",
    textMain: "text-[#ECE8E0]",
    textSub: "text-[#A1A896]",
    glass: "bg-white/5 border border-white/10 backdrop-blur-xl shadow-lg",
    glassActive: "bg-white/15 border-white/30 backdrop-blur-xl shadow-xl",
    inputBg: "bg-white/5",
    accent: "#ECE8E0",
    chartAccent: "#A1A896",
  },
  {
    id: "forest", name: "Forest",
    bg: "bg-[#3C4A33]",
    textMain: "text-[#ECE8E0]",
    textSub: "text-[#A1A896]",
    glass: "bg-black/20 border border-white/10 backdrop-blur-xl shadow-xl",
    glassActive: "bg-black/40 border-white/30 backdrop-blur-xl shadow-2xl",
    inputBg: "bg-black/20",
    accent: "#ECE8E0",
    chartAccent: "#A1A896",
  },
  {
    id: "birch", name: "Birch",
    bg: "bg-[#ECE8E0]",
    textMain: "text-[#161716]",
    textSub: "text-[#3C4A33]",
    glass: "bg-white/40 border border-white/60 backdrop-blur-xl shadow-sm",
    glassActive: "bg-white/70 border-white/80 backdrop-blur-xl shadow-md",
    inputBg: "bg-white/50",
    accent: "#3C4A33",
    chartAccent: "#657059",
  },
];

// ============================================================
// 🌐 AppContext
// Passes theme + active user to any component without prop-drilling.
// Provided at the Dashboard level; consumed via useApp().
// ============================================================
export const AppContext = createContext(null);

/** Hook — call inside any component that needs theme or user. */
export const useApp = () => useContext(AppContext);
