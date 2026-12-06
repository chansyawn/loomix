import type { ResourceState } from "@/features/resources/use-resource";
import type { ItemRelationReaders } from "./item-relations";
import { Button } from "@/ui/components/button";
import type { DetailField, DetailFieldGroup } from "@/features/wiki-pages/detail-page/field-model";
import type { readOutfitNeighbor } from "../neighbor-outfit/detail";
import { NeighborAvatars } from "@/features/neighbors/avatar-link";

type RelationState<Key extends keyof ItemRelationReaders> =
  | ResourceState<Awaited<ReturnType<NonNullable<ItemRelationReaders[Key]>>>>
  | undefined;

export function RelationLoadError({ label, retry }: { label: string; retry: () => void }) {
  return (
    <div role="status" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      {label}暂时无法加载
      <Button variant="link" size="sm" onClick={retry}>
        重试
      </Button>
    </div>
  );
}

function loadErrorField(label: string, retry: () => void): DetailField {
  return { kind: "hint", label, value: "暂时无法加载", retry };
}

export function outfitOwnerFields(
  state: ResourceState<Awaited<ReturnType<typeof readOutfitNeighbor>>> | undefined,
): DetailField[] {
  if (!state) return [];
  const label = "所属友邻";
  if (state.status === "error") return [loadErrorField(label, state.retry)];
  if (state.status === "loading")
    return [{ kind: "hint", label, value: "正在加载友邻", live: true }];
  return state.value
    ? [{ kind: "content", label, value: <NeighborAvatars neighbors={[state.value]} /> }]
    : [{ kind: "hint", label, value: "友邻资料暂未收录" }];
}

export function giftPreferenceGroup(state: RelationState<"gifts">): DetailFieldGroup | undefined {
  const heading = { anchor: "gift-preferences", title: "友邻喜好" };
  if (state?.status === "error")
    return { ...heading, fields: [loadErrorField(heading.title, state.retry)] };
  if (state?.status !== "ready" || !state.value.length) return;
  const ids = state.value.flatMap(({ neighbors }) => neighbors.map(({ id }) => id));
  return {
    ...heading,
    titleHint:
      new Set(ids).size < ids.length
        ? "同一位友邻可能出现在多栏。比如，一件家具既有木头又有玻璃，友邻可能对木头有好感、对玻璃反感。头像旁会标出各自的原因。"
        : undefined,
    fields: state.value.map(({ level, name, neighbors }) => ({
      kind: "content",
      label: name,
      anchor: `gift-${level}`,
      fullWidth: neighbors.length > 2,
      value: neighbors.length ? (
        <NeighborAvatars
          hash={`preference-${level}`}
          neighbors={neighbors.map(({ specified, tags, ...neighbor }) => ({
            ...neighbor,
            caption: [...(specified ? ["指定物品"] : []), ...tags].join("、"),
          }))}
        />
      ) : null,
    })),
  };
}

export function isletRelationFields(state: RelationState<"islets">) {
  const sourceFields: DetailField[] = [];
  const encounterFields: DetailField[] = [];
  if (state?.status === "error") sourceFields.push(loadErrorField("关联星屿", state.retry));
  if (state?.status === "ready") {
    for (const [role, label, hash, fields] of [
      ["creature", "出没星屿", "creatures", encounterFields],
      ["specialty", "特产来源", "specialties", sourceFields],
    ] as const) {
      const matches = state.value.filter((islet) => islet[role]);
      if (!matches.length) continue;
      fields.push({
        kind: "inlineEntries",
        label,
        fullWidth: matches.length > 1,
        value: matches.map(({ id, name, image, regions }) => ({
          key: id,
          name,
          image,
          note: regions
            .map(({ name, encounter }) => (encounter ? `${name} · 邂逅候选` : name))
            .join("、"),
          destination: { to: "/starsea/islets/$id", params: { id: String(id) }, hash },
        })),
      });
    }
  }
  return { sourceFields, encounterFields };
}

export function relatedVignetteFields(state: RelationState<"vignettes">): DetailField[] {
  const label = "关联小栖地";
  if (state?.status === "error") return [loadErrorField(label, state.retry)];
  if (state?.status !== "ready") return [];
  return [
    {
      kind: "entries",
      label,
      value: state.value.related.map((template) => ({
        key: template.id,
        name: template.name,
        image: template.image,
        destination: {
          to: "/vignettes/$id",
          params: { id: String(template.id) },
          hash: "related-creatures",
        },
      })),
    },
  ];
}
