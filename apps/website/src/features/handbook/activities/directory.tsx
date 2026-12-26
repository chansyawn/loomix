import { AxeIcon, ChevronRightIcon, Gamepad2Icon, PickaxeIcon, ShovelIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { activityLabels, type ActivityResult, type ActivitySelection } from "./model";

const icons = {
  mining: PickaxeIcon,
  felling: AxeIcon,
  digging: ShovelIcon,
  hangouts: Gamepad2Icon,
};
const sections = [
  { label: m.handbook_gathering, activities: ["mining", "felling", "digging"] },
  { label: m.handbook_interactions, activities: ["hangouts"] },
] as const;

export function ActivityDirectory({
  results,
  selected,
  onSelect,
}: {
  results: ActivityResult[] | null;
  selected?: ActivitySelection;
  onSelect: (result: ActivityResult) => void;
}) {
  function row(entry: ActivityResult) {
    const { activity, name, item, source } = entry;
    const Icon = icons[activity];
    const caption = item || source ? activityLabels[activity]() : entry.caption;
    const current =
      selected?.activity === activity &&
      (!results ||
        (selected.item === item &&
          selected.source === source &&
          (!entry.anchor || entry.anchor === selected.anchor)));
    return (
      <button
        type="button"
        key={`${activity}-${source ?? ""}-${item ?? ""}`}
        className="control-row flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-start focus-visible:control-focus-inset"
        aria-pressed={current}
        onClick={() => onSelect(entry)}
      >
        <Icon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
        <span className="grid min-w-0 flex-1 gap-0.5 wrap-anywhere">
          <span className="type-body">{name}</span>
          {caption && <span className="type-caption text-muted-foreground">{caption}</span>}
        </span>
        {current && <ChevronRightIcon aria-hidden className="size-4 shrink-0" />}
      </button>
    );
  }
  if (results) return results.map(row);
  return sections.map(({ label, activities }) => (
    <section
      key={activities[0]}
      className="grid gap-1 pb-3 not-first:border-t not-first:border-dashed not-first:pt-3"
    >
      <h2 className="px-3 py-1 type-caption text-muted-foreground">{label()}</h2>
      {activities.map((activity) => row({ activity, name: activityLabels[activity]() }))}
    </section>
  ));
}
