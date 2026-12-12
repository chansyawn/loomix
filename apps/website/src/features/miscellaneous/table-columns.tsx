import { m } from "@/paraglide/messages.js";
import type { MiscellaneousItem } from "./model";
import { recordColumns } from "@/features/omnidex/table-columns";
import { textColumn } from "@/features/wiki-pages/list-page/table-columns";
import type { ListColumn } from "@/features/wiki-pages/list-page/table-columns";

export type MiscellaneousRow = MiscellaneousItem;

export function miscellaneousTableColumns(): ListColumn<MiscellaneousRow>[] {
  return [
    ...recordColumns<MiscellaneousRow>(),
    textColumn("id", m.entry_number(), 112, (record) => record.id),
    textColumn("description", m.label_description(), 320, (record) => record.description),
  ];
}
