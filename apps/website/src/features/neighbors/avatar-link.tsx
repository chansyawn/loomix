import { Link } from "@tanstack/react-router";
import { use, useState } from "react";
import { resourceUrl } from "@/features/resources/reader";
import { RelationLinkState } from "@/features/entry-relations/relation-link-state";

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
        <li key={neighbor.id} className="flex min-w-0 items-center gap-1.5">
          <NeighborAvatarLink neighbor={neighbor} hash={hash} />
          {neighbor.caption && (
            <span className="text-xs/5 wrap-anywhere text-muted-foreground">
              {neighbor.caption}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

export function NeighborAvatarLink({
  neighbor,
  hash,
}: {
  neighbor: NeighborAvatar;
  hash?: string;
}) {
  const state = use(RelationLinkState);
  const [failed, setFailed] = useState<string | null>(null);
  const image = neighbor.avatar;
  return (
    <Link
      to="/neighbors/$id"
      params={{ id: String(neighbor.id) }}
      hash={hash}
      state={state}
      aria-label={neighbor.name}
      className="inline-flex min-h-8 min-w-0 items-center gap-1 rounded-sm underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring"
    >
      {image && failed !== image && (
        <img
          src={resourceUrl(image)}
          alt=""
          width={32}
          height={32}
          className="size-8 shrink-0 object-contain"
          onError={() => setFailed(image)}
        />
      )}
      <span className="wrap-anywhere">{neighbor.name}</span>
    </Link>
  );
}
