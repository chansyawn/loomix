import { createContext, use, type ReactNode } from "react";
import { loadResourceManifest } from "@/features/resources/reader";
import { useResource } from "@/features/resources/use-resource";

import { websiteViews } from "@/features/resources/views";

const GameVersionContext = createContext<string | undefined>(undefined);

export function DataSourceVersionProvider({ children }: { children: ReactNode }) {
  const manifest = useResource(websiteViews ? undefined : loadResourceManifest);
  const gameVersion =
    websiteViews?.gameVersion ??
    (manifest?.status === "ready" ? manifest.value.source.gameVersion : undefined);
  return <GameVersionContext value={gameVersion}>{children}</GameVersionContext>;
}

export function useDataSourceVersion() {
  return use(GameVersionContext);
}
