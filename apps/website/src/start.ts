import { createStart } from "@tanstack/react-start";
import { pageViewAdapter } from "./features/resources/page-view";

export const startInstance = createStart(() => ({
  serializationAdapters: [pageViewAdapter],
}));
