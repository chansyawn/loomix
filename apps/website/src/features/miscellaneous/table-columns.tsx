import type { MiscellaneousItem } from "../omnidex-view";
import { recordColumns } from "../omnidex/table-columns";
import { textColumn } from "../list-page/table-columns";
import type { ListColumn } from "../list-page/table-columns";

export type MiscellaneousRow = MiscellaneousItem;

export function miscellaneousTableColumns(): ListColumn<MiscellaneousRow>[] {
  return [
    ...recordColumns<MiscellaneousRow>(),
    textColumn("id", "编号", 112, (record) => record.id),
    textColumn("description", "描述", 320, (record) => record.description),
  ];
}
