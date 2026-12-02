import { loadOmnidexView } from "../omnidex-loader.ts";
import type { OmnidexView } from "../omnidex-view.ts";
import type { View } from "./search";

export type DressUpData = OmnidexView["dressUp"];
export type DressUpRow = DressUpData[View][number];

export async function loadDressUp() {
  const view = await loadOmnidexView();
  return view.dressUp;
}
