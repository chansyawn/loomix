import { createContext, use, type ReactNode } from "react";
import { websiteViewBinding } from "@/features/resources/views";

const GameVersionContext = createContext<string | undefined>(undefined);

export function DataSourceVersionProvider({ children }: { children: ReactNode }) {
  return (
    <GameVersionContext value={websiteViewBinding().gameVersion}>{children}</GameVersionContext>
  );
}

export function useDataSourceVersion() {
  return use(GameVersionContext);
}
