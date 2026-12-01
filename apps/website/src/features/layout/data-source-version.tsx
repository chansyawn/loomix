import { createContext, use, type ReactNode } from "react";
import { loadResourceManifest } from "@/infrastructure/resources";
import { useDetailResource } from "../detail-page/use-detail-resource";

const GameVersionContext = createContext<string | undefined>(undefined);

export function DataSourceVersionProvider({ children }: { children: ReactNode }) {
  const manifest = useDetailResource(loadResourceManifest);
  const gameVersion = manifest?.status === "ready" ? manifest.value.source.gameVersion : undefined;
  return <GameVersionContext value={gameVersion}>{children}</GameVersionContext>;
}

export function DataSourceVersion() {
  const gameVersion = use(GameVersionContext);
  return gameVersion ? `客户端 ${gameVersion}` : "客户端版本";
}
