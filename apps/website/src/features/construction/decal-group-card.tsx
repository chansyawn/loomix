import { ResourceImage } from "@/features/resources/resource-image";
import { cardLift } from "@/features/wiki-pages/list-page/card-styles";
import { WideCard } from "@/features/wiki-pages/list-page/wide-card";
import { m } from "@/paraglide/messages.js";
import type { Pattern } from "./data";
import { constructionLocation } from "./location";

export function DecalGroupCard({
  group,
  match,
}: {
  group: Pattern;
  match?: Pattern["decals"][number];
}) {
  return (
    <WideCard
      destination={constructionLocation(group, match?.id)}
      name={group.name}
      subtitle={[m.variety_count({ count: group.decals.length }), match?.name]}
    >
      <ResourceImage
        image={group.image}
        alt=""
        variant="card"
        className={`aspect-auto size-full ${cardLift}`}
      />
    </WideCard>
  );
}
