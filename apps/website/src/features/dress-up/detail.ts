import { notFound } from "@tanstack/react-router";
import { loadDressUp } from "./data";
import type { DressUpData } from "./data";
import type { NeighborOutfitDetail } from "../neighbor-outfit/detail";

type PlayerDressUpData = Pick<DressUpData, "items" | "outfits" | "appearances" | "toolSkins">;
type PlayerDressUpView = keyof PlayerDressUpData;

export function parseDressUpId(value: string): number {
  const id = Number(value);
  if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(id)) throw notFound();
  return id;
}
export function dressUpDetail(data: PlayerDressUpData, view: PlayerDressUpView, id: number) {
  if (view === "items" || view === "toolSkins") {
    const record = data[view].find((row) => row.id === id);
    if (!record) throw notFound();
    return { kind: "item" as const, record };
  }
  if (view === "appearances") {
    const record = data.appearances.find((row) => row.id === id);
    if (!record) throw notFound();
    return { kind: "appearance" as const, record };
  }
  const record = data.outfits.find((row) => row.id === id);
  if (!record) throw notFound();
  const items = new Map([...data.items, ...data.toolSkins].map((item) => [item.id, item]));
  return {
    kind: "set" as const,
    record,
    items: record.componentIds === null ? null : record.componentIds.map((id) => items.get(id)!),
  };
}
export type DressUpDetail = ReturnType<typeof dressUpDetail>;
export type DressUpPageDetail = DressUpDetail | NeighborOutfitDetail;

export async function loadDressUpDetail(
  view: PlayerDressUpView,
  value: string,
): Promise<DressUpDetail> {
  const id = parseDressUpId(value);
  return dressUpDetail(await loadDressUp(), view, id);
}
