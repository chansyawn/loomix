import { loadOmnidexView } from "../omnidex-loader.ts";
import type { OmnidexView } from "../omnidex-view.ts";

export type ClothingData = OmnidexView["clothing"];
export type ClothingRow = ClothingData[
  | "items"
  | "outfits"
  | "appearances"
  | "neighborOutfit"][number];

export async function loadClothing() {
  const view = await loadOmnidexView();
  return view.clothing;
}
