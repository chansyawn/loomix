import { m } from "@/paraglide/messages.js";
import { DirectoryGroup, DirectoryItem, DirectoryItems } from "../directory-items";
import { activityLabels, type ActivityResult, type ActivitySelection } from "./model";

export function ActivityDirectory({
  results,
  selected,
  compact,
  onSelect,
}: {
  results: ActivityResult[] | null;
  selected?: ActivitySelection;
  compact: boolean;
  onSelect: (result: ActivitySelection) => void;
}) {
  function row(entry: ActivityResult) {
    const { activity, name, caption, drop, anchor } = entry;
    const current =
      selected?.activity === activity &&
      (!results || (selected.drop === drop && selected.anchor === anchor));
    // 普通目录项可恢复行定位，只有搜索结果会带入掉落物条件。
    const target = current && !results ? { activity, anchor: selected.anchor } : entry;
    return (
      <DirectoryItem
        key={`${activity}-${drop ?? anchor ?? ""}`}
        title={name}
        caption={caption}
        compact={compact}
        selected={current}
        onSelect={() => onSelect(target)}
      />
    );
  }

  if (results) return <DirectoryItems>{results.map(row)}</DirectoryItems>;
  const groups = [
    { title: m.handbook_gathering(), entries: ["mining", "felling", "digging"] },
    { title: m.handbook_interactions(), entries: ["hangouts", "abilities"] },
  ] as const;
  return (
    <div className="divide-y divide-dashed">
      {groups.map(({ title, entries }) => (
        <DirectoryGroup key={entries[0]} title={title}>
          {entries.map((activity) => row({ activity, name: activityLabels[activity]() }))}
        </DirectoryGroup>
      ))}
    </div>
  );
}
