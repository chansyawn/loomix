import { createContext, use, type ReactNode } from "react";
import { websiteResourceBinding } from "@/features/resources/views";

const GameVersionContext = createContext<string | undefined>(undefined);

export function DataSourceVersionProvider({ children }: { children: ReactNode }) {
  return (
    <GameVersionContext value={websiteResourceBinding().gameVersion}>{children}</GameVersionContext>
  );
}

export function useDataSourceVersion() {
  return use(GameVersionContext);
}
