import { m } from "@/paraglide/messages.js";
import type { MiscellaneousItem } from "./model";
import { omnidexNameColumn } from "@/features/omnidex/table-columns";
import { textColumn } from "@/features/wiki-pages/list-page/table-columns";
import type { ListColumn } from "@/features/wiki-pages/list-page/table-columns";

export type MiscellaneousRow = MiscellaneousItem;

export function miscellaneousTableColumns(): ListColumn<MiscellaneousRow>[] {
  return [
    omnidexNameColumn<MiscellaneousRow>(),
    textColumn("description", m.label_description(), "long", (record) => record.description),
  ];
}
