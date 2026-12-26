import { useHydrated } from "@tanstack/react-router";
import { z } from "zod";
import { createLocalPreference } from "@/lib/local-preference";
import { usePreference } from "@/lib/use-preference";
import { getLocale } from "@/paraglide/runtime.js";
import { serverIds, suggestedServer } from "./servers";

const storageKey = "loomix:game-server";
const version = 1;
export const gameServerPreference = createLocalPreference({
  key: storageKey,
  version,
  schema: z.enum(serverIds).nullable(),
  defaultValue: null,
});

// 在首屏时间和外链出现前核对本机选择，避免慢网下展示默认区服的内容。
export function initialGameServerScript() {
  return `(() => {
    const container = document.currentScript.parentElement;
    let selected;
    try {
      const saved = JSON.parse(localStorage.getItem(${JSON.stringify(storageKey)}));
      if (saved?.version === ${version} && ${JSON.stringify(serverIds)}.includes(saved.value))
        selected = saved.value;
    } catch {}
    const suggest = ${suggestedServer.toString()};
    const server = selected ?? suggest(document.documentElement.lang, Intl.DateTimeFormat().resolvedOptions().timeZone);
    if (server !== container.dataset.initialServer) container.dataset.initialServer = "pending";
  })()`;
}

export function useGameServer() {
  const [selected] = usePreference(gameServerPreference);
  const hydrated = useHydrated();
  if (selected) return selected;
  const timeZone = hydrated ? Intl.DateTimeFormat().resolvedOptions().timeZone : undefined;
  return suggestedServer(getLocale(), timeZone);
}
