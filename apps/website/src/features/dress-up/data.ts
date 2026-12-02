import { loadOmnidexView } from "../omnidex-loader.ts";
import type { OmnidexView } from "../omnidex-view.ts";

export type DressUpData = OmnidexView["dressUp"];
export type DressUpRow = DressUpData[
  | "items"
  | "outfits"
  | "appearances"
  | "neighborOutfit"][number];

export async function loadDressUp() {
  const view = await loadOmnidexView();
  return view.dressUp;
}
