import type { DressUpData } from "./data.ts";
import type { NeighborOutfitDetail } from "../neighbor-outfit/detail.ts";

type PlayerDressUpData = Pick<DressUpData, "items" | "outfits" | "appearances" | "toolSkins">;
type PlayerDressUpView = keyof PlayerDressUpData;

export function dressUpDetail(data: PlayerDressUpData, view: PlayerDressUpView, id: number) {
  if (view === "items" || view === "toolSkins") {
    const record = data[view].find((row) => row.id === id);
    if (!record) throw new Error(`Missing detail record ${id}`);
    return { kind: "item" as const, record };
  }
  if (view === "appearances") {
    const record = data.appearances.find((row) => row.id === id);
    if (!record) throw new Error(`Missing detail record ${id}`);
    return { kind: "appearance" as const, record };
  }
  const record = data.outfits.find((row) => row.id === id);
  if (!record) throw new Error(`Missing detail record ${id}`);
  const items = new Map([...data.items, ...data.toolSkins].map((item) => [item.id, item]));
  return {
    kind: "set" as const,
    record,
    items: record.componentIds === null ? null : record.componentIds.map((id) => items.get(id)!),
  };
}
export type DressUpDetail = ReturnType<typeof dressUpDetail>;
export type DressUpPageDetail = DressUpDetail | NeighborOutfitDetail;
