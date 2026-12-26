import { neighborRewardLevels } from "@loomix/schema/neighbors";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import type { RewardRelations } from "@/features/entry-relations/reward-index";
import { exclusiveAnchor } from "@/features/neighbors/exclusive-link";
import type { DetailField } from "@/features/wiki-pages/detail-page/field-model";
import { m } from "@/paraglide/messages.js";

export function exclusiveSourceField(
  sources: RewardRelations["exclusive"],
  item: { id: number; acquisitionHints?: readonly string[] | null },
  label: string,
): DetailField | undefined {
  // 秘方关联的是菜谱卡。成品的获取方式仍由菜肴自身提供。
  const available = sources?.filter((source) => source.kind !== "recipe" || source.item.card);
  const matches = available?.filter((source) => source.item.id === item.id);
  if (!matches?.length) return;
  const hints = item.acquisitionHints ?? [];
  const anchor = available?.[0]?.item.id === item.id ? "exclusive-sources" : undefined;
  return {
    kind: "content",
    label: hints.length ? label : m.related_neighbor(),
    anchor,
    highlightAnchor: true,
    wide: true,
    value: (
      <div className="grid gap-1 py-1">
        {matches.map(({ neighbor, kind }) => {
          const names = hints.map((hint) => {
            if (hint === m.neighbor_event()) return `${neighbor.name} · ${hint}`;
            if (kind === "clothing" && hint === m.bond_tasks())
              return `${neighbor.name} · ${m.bond_task_level({ level: neighborRewardLevels.clothing })}`;
            return hint;
          });
          return (
            <GameplayRelationItem
              key={neighbor.id}
              layout="inline"
              media={neighbor.avatar}
              name={names.join(" · ") || neighbor.name}
              destination={{
                to: "/neighbors/$id",
                params: { id: String(neighbor.id) },
                hash: exclusiveAnchor(item.id),
              }}
            />
          );
        })}
      </div>
    ),
  };
}
