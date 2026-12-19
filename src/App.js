import React from "react";
import { useLocalStorage } from "./hooks/useLocalStorage";
import { THEMES } from "./context/AppContext";
import AuthScreen from "./screens/AuthScreen";
import Dashboard from "./screens/Dashboard";
import KioskScreen from "./screens/KioskScreen";

export default function App() {
  // Kiosk route: no auth, no nav, just the terrarium display.
  // Works on localhost (/kiosk) and under a subpath (/themesto/kiosk).
  if (window.location.pathname.endsWith("/kiosk")) return <KioskScreen />;
  return <PhoneApp />;
}

// Phone / browser app. Kept as its own component so its hooks always
// run in the same order (React's rules of hooks).
function PhoneApp() {
  const [themeIndexRaw,   setThemeIndex]      = useLocalStorage("themestosThemeIdx",   1);
  const [langRaw,         setLang]            = useLocalStorage("themestosLang",        "en");
  const [isAuthenticated, setIsAuthenticated] = useLocalStorage("themestosAuth",       false);
  const [users,           setUsers]           = useLocalStorage("themestosUsers",       []);
  // Which user is currently authenticated
  const [activeUserId,    setActiveUserId]    = useLocalStorage("themestosActiveUser",  null);

  const themeIndex = (typeof themeIndexRaw === "number" && themeIndexRaw >= 0 && themeIndexRaw < THEMES.length)
    ? themeIndexRaw : 1;
  const lang = (langRaw === "en" || langRaw === "es") ? langRaw : "en";

  // Derive the active user object from the array
  const activeUser = users.find(u => u.id === activeUserId) || null;

  // Called by AuthScreen when a new profile is created — add to array and log in
  const handleAddUser = newUser => {
    setUsers(p => [...p, newUser]);
    setActiveUserId(newUser.id);
    setIsAuthenticated(true);
  };

  // Called by AuthScreen PIN view when PIN matches
  const handleLogin = id => {
    setActiveUserId(id);
    setIsAuthenticated(true);
  };

  // Log out — preserve profile, just drop back to the grid
  const handleLogout = () => {
    setIsAuthenticated(false);
    setActiveUserId(null);
  };

  // setUser: patches the active user's data within the array (used by Dashboard/EditAccountTab)
  const setUser = patch => {
    setUsers(p => p.map(u => u.id === activeUserId ? { ...u, ...(typeof patch === "function" ? patch(u) : patch) } : u));
  };

  if (!isAuthenticated || !activeUser) return (
    <AuthScreen
      users={users}
      onLogin={handleLogin}
      onAddUser={handleAddUser}
      themeIndex={themeIndex}
      setThemeIndex={setThemeIndex}
      lang={lang}
      setLang={setLang}
    />
  );

  return (
    <Dashboard
      themeIndex={themeIndex} setThemeIndex={setThemeIndex}
      lang={lang} setLang={setLang}
      onLogout={handleLogout}
      user={activeUser}
      setUser={setUser}
    />
  );
}