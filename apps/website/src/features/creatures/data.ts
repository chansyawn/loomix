import { loadOmnidexView } from "../omnidex-loader.ts";
import type { OmnidexView } from "../omnidex-view.ts";

export type CreaturesData = OmnidexView["creatures"];

export async function loadCreatures() {
  const view = await loadOmnidexView();
  return { ...view.creatures, conceptIcons: view.conceptIcons };
}
