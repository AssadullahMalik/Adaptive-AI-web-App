import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Preferences = {
  mode: "automatic" | "text" | "voice" | "camera";
  textSize: "normal" | "large";
  highContrast: boolean;
  autoRead: boolean;
  reminders: boolean;
};
const defaults: Preferences = { mode: "automatic", textSize: "normal", highContrast: false, autoRead: false, reminders: false };
const Ctx = createContext<{ prefs: Preferences; update: (p: Partial<Preferences>) => void }>({ prefs: defaults, update: () => {} });

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState(defaults);
  useEffect(() => {
    try {
      const raw = localStorage.getItem("adaptive-prefs");
      if (raw) setPrefs({ ...defaults, ...(JSON.parse(raw) as Partial<Preferences>) });
    } catch {
      /* ignore */
    }
  }, []);
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("text-large", prefs.textSize === "large");
    root.classList.toggle("high-contrast", prefs.highContrast);
  }, [prefs]);
  const update = (p: Partial<Preferences>) =>
    setPrefs((prev) => {
      const next = { ...prev, ...p };
      localStorage.setItem("adaptive-prefs", JSON.stringify(next));
      return next;
    });
  return <Ctx.Provider value={{ prefs, update }}>{children}</Ctx.Provider>;
}
export const usePreferences = () => useContext(Ctx);
