import type { HistoryState } from "@tanstack/react-router";
import { createContext } from "react";

export const RelationLinkState = createContext<Partial<HistoryState> | undefined>(undefined);
