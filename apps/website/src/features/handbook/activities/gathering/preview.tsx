import type { GatheringGroup } from "@loomix/schema/website-resources";
import { useState } from "react";
import { EntryLink } from "@/features/entry-relations/links";
import { useResource } from "@/features/resources/use-resource";
import { readWebsiteView } from "@/features/resources/views";
import { m } from "@/paraglide/messages.js";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/ui/components/select";
import { ToggleGroup, ToggleGroupItem } from "@/ui/components/toggle-group";
import { PreviewStatus } from "../../preview-status";
import { gatheringCondition, gatheringTitle } from "./labels";
import { groupLocation } from "./location";
import { GatheringRewards } from "./rewards";
import { previewGroups, previewRewards, type GatheringPreviewTarget } from "./search";

function loadGathering() {
  return readWebsiteView<GatheringGroup[]>("handbook/gathering");
}

export function GatheringPreview(target: GatheringPreviewTarget) {
  const data = useResource(loadGathering);
  const [selection, setSelection] = useState<string>();
  if (data?.status !== "ready") return <PreviewStatus resource={data} />;
  const choices = previewGroups(data.value, target).map((group) => ({
    value: `${group.activity}-${group.id}`,
    label: gatheringTitle(group),
    group,
  }));
  const selected = choices.find(({ value }) => value === selection) ?? choices[0];
  if (!selected) return <PreviewStatus resource={data} />;
  const { group } = selected;
  const rewards = previewRewards(group, target.item);
  return (
    <div className="@container grid min-w-0 gap-2">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1">
        {choices.length === 1 ? (
          <h3 className="type-name">
            {target.tree !== undefined ? m.tree_drops() : selected.label}
          </h3>
        ) : choices.length <= 3 ? (
          <ToggleGroup
            size="sm"
            className="max-w-full flex-wrap"
            aria-label={m.handbook_gathering()}
            value={[selected.value]}
            onValueChange={([next]) => {
              if (next) setSelection(next);
            }}
          >
            {choices.map(({ label, value }) => (
              <ToggleGroupItem
                key={value}
                value={value}
                className="h-auto min-h-7 max-w-full whitespace-normal"
              >
                {label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        ) : (
          <Select
            items={choices}
            value={selected.value}
            onValueChange={(next) => {
              if (next) setSelection(next);
            }}
          >
            <SelectTrigger aria-label={m.handbook_gathering()} className="max-w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {choices.map(({ label, value }) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        )}
        <EntryLink {...groupLocation(group)} className="inline-link py-1 type-caption">
          {rewards.length < group.rewards.length
            ? m.entry_more({ label: m.reward_label(), count: group.rewards.length })
            : m.handbook_open()}
        </EntryLink>
      </div>
      <p className="type-body">{gatheringCondition(group)}</p>
      <GatheringRewards group={group} preview={{ rewards, item: target.item }} explainChance />
    </div>
  );
}
