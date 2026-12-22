import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
type NeighborAvatar = { id: number; name: string; avatar: string | null };

export function NeighborAvatars({
  neighbors,
  hash,
}: {
  neighbors: readonly (NeighborAvatar & { caption?: string })[];
  hash?: string;
}) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1">
      {neighbors.map((neighbor) => (
        <li key={neighbor.id} className="flex max-w-full min-w-0 flex-wrap items-center gap-x-1.5">
          <GameplayRelationItem
            variant="inline"
            name={neighbor.name}
            media={neighbor.avatar}
            destination={{ to: "/neighbors/$id", params: { id: String(neighbor.id) }, hash }}
          />
          {neighbor.caption && (
            <span className="type-caption wrap-anywhere text-muted-foreground">
              {neighbor.caption}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
