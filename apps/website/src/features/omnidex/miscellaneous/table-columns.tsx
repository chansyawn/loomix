import type { MiscellaneousItem } from "./model";
import { recordColumns } from "../table-columns";
import type { ListColumn } from "@/features/wiki-pages/list-page/table-columns";

export type MiscellaneousRow = MiscellaneousItem;

export function miscellaneousTableColumns(): ListColumn<MiscellaneousRow>[] {
  return recordColumns<MiscellaneousRow>();
}
