import { useEffect } from "react";
import { z } from "zod";
import { createLocalPreference } from "@/lib/local-preference";

export const themeModes = ["light", "dark", "system"] as const;
const storageKey = "loomix:theme-mode";
const version = 1;
export const themeMode = createLocalPreference({
  key: storageKey,
  version,
  schema: z.enum(themeModes),
  defaultValue: "system",
});
const systemDarkQuery = "(prefers-color-scheme: dark)";
const themeColorSelector = 'meta[name="theme-color"][data-theme-color]';

export const themeModeScript = `
(() => {
  let mode = ${JSON.stringify(themeMode.getServerSnapshot())};
  try {
    const key = ${JSON.stringify(storageKey)};
    const modes = ${JSON.stringify(themeModes)};
    const raw = localStorage.getItem(key);
    if (raw === null) {
      const legacyKey = "loomix:theme-mode:v1";
      const legacy = localStorage.getItem(legacyKey);
      if (modes.includes(legacy)) {
        localStorage.setItem(key, JSON.stringify({ version: ${version}, value: legacy }));
        mode = legacy;
        localStorage.removeItem(legacyKey);
      }
    } else {
      const saved = JSON.parse(raw);
      if (saved?.version === ${version} && modes.includes(saved.value)) mode = saved.value;
    }
  } catch {}
  const root = document.documentElement;
  root.dataset.themeMode = mode;
  root.classList.toggle(
    "dark",
    mode === "dark" || (mode === "system" && matchMedia(${JSON.stringify(systemDarkQuery)}).matches)
  );
  const styles = getComputedStyle(root);
  for (const meta of document.querySelectorAll(${JSON.stringify(themeColorSelector)})) {
    const color = styles.getPropertyValue(meta.dataset.themeColor).trim();
    if (color) meta.content = color;
  }
})();
`;

export function isThemeMode(value: unknown): value is (typeof themeModes)[number] {
  return themeModes.some((mode) => mode === value);
}

function applyThemeMode(systemIsDark: boolean) {
  const mode = themeMode.getSnapshot();
  const root = document.documentElement;
  root.dataset.themeMode = mode;
  root.classList.toggle("dark", mode === "dark" || (mode === "system" && systemIsDark));
  const styles = getComputedStyle(root);
  for (const meta of document.querySelectorAll<HTMLMetaElement>(themeColorSelector)) {
    const color = styles.getPropertyValue(meta.dataset.themeColor ?? "").trim();
    if (color) meta.content = color;
  }
}

export function useThemeSync() {
  useEffect(() => {
    const systemScheme = window.matchMedia(systemDarkQuery);
    const sync = () => applyThemeMode(systemScheme.matches);
    const unsubscribe = themeMode.subscribe(sync);
    systemScheme.addEventListener("change", sync);
    sync();
    return () => {
      unsubscribe();
      systemScheme.removeEventListener("change", sync);
    };
  }, []);
}
