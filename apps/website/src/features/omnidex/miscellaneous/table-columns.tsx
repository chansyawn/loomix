import type { MiscellaneousItem } from "@loomix/schema/website-views/omnidex/miscellaneous/model";
import { recordColumns } from "../table-columns";
import { textColumn } from "@/features/wiki-pages/list-page/table-columns";
import type { ListColumn } from "@/features/wiki-pages/list-page/table-columns";

export type MiscellaneousRow = MiscellaneousItem;

export function miscellaneousTableColumns(): ListColumn<MiscellaneousRow>[] {
  return [
    ...recordColumns<MiscellaneousRow>(),
    textColumn("id", "编号", 112, (record) => record.id),
    textColumn("description", "描述", 320, (record) => record.description),
  ];
}
