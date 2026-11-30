import { createContext, use, useEffect, useSyncExternalStore } from "react";

export const themeModes = ["light", "dark", "system"] as const;
export type ThemeMode = (typeof themeModes)[number];

const defaultMode = "system";
const storageKey = "loomix:theme-mode:v1";
const systemDarkQuery = "(prefers-color-scheme: dark)";
const modeChangeEvent = "loomix:theme-mode-change";

export const themeModeScript = `
(() => {
  let mode = ${JSON.stringify(defaultMode)};
  try {
    const saved = localStorage.getItem(${JSON.stringify(storageKey)});
    if (${JSON.stringify(themeModes)}.includes(saved)) mode = saved;
  } catch {}
  const root = document.documentElement;
  root.dataset.themeMode = mode;
  root.classList.toggle(
    "dark",
    mode === "dark" || (mode === "system" && matchMedia(${JSON.stringify(systemDarkQuery)}).matches)
  );
})();
`;

export function isThemeMode(value: unknown): value is ThemeMode {
  return themeModes.some((mode) => mode === value);
}

function readThemeMode(): ThemeMode {
  const mode = document.documentElement.dataset.themeMode;
  return isThemeMode(mode) ? mode : defaultMode;
}

function applyThemeMode(mode: ThemeMode, systemIsDark: boolean) {
  document.documentElement.classList.toggle(
    "dark",
    mode === "dark" || (mode === "system" && systemIsDark),
  );
}

function setThemeMode(mode: ThemeMode) {
  document.documentElement.dataset.themeMode = mode;
  applyThemeMode(mode, window.matchMedia(systemDarkQuery).matches);
  window.dispatchEvent(new Event(modeChangeEvent));

  try {
    window.localStorage.setItem(storageKey, mode);
  } catch {
    return;
  }
}

function subscribe(listener: () => void) {
  window.addEventListener(modeChangeEvent, listener);
  return () => window.removeEventListener(modeChangeEvent, listener);
}

function getServerMode(): ThemeMode {
  return defaultMode;
}

export function useRootThemeMode() {
  const mode = useSyncExternalStore(subscribe, readThemeMode, getServerMode);

  useEffect(() => {
    const systemScheme = window.matchMedia(systemDarkQuery);
    const syncSystemScheme = () => applyThemeMode(readThemeMode(), systemScheme.matches);
    syncSystemScheme();
    systemScheme.addEventListener("change", syncSystemScheme);
    return () => systemScheme.removeEventListener("change", syncSystemScheme);
  }, []);

  return { mode, setThemeMode };
}

export const ThemeModeContext = createContext<ReturnType<typeof useRootThemeMode> | null>(null);

export function useThemeMode() {
  const themeMode = use(ThemeModeContext);
  if (!themeMode) throw new Error("ThemeModeContext is missing");
  return themeMode;
}
