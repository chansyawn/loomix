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

// 在市集链接出现前核对本机选择，防止慢网下先跳到服务端默认的发行区域。
export function initialGameServerScript() {
  return `(() => {
    const home = document.currentScript.parentElement;
    let selected;
    try {
      const saved = JSON.parse(localStorage.getItem(${JSON.stringify(storageKey)}));
      if (saved?.version === ${version} && ${JSON.stringify(serverIds)}.includes(saved.value))
        selected = saved.value;
    } catch {}
    const suggest = ${suggestedServer.toString()};
    const server = selected ?? suggest(document.documentElement.lang, Intl.DateTimeFormat().resolvedOptions().timeZone);
    if (server !== home.dataset.initialServer) home.dataset.initialServer = "pending";
  })()`;
}

export function useGameServer() {
  const [selected] = usePreference(gameServerPreference);
  const hydrated = useHydrated();
  if (selected) return selected;
  const timeZone = hydrated ? Intl.DateTimeFormat().resolvedOptions().timeZone : undefined;
  return suggestedServer(getLocale(), timeZone);
}
