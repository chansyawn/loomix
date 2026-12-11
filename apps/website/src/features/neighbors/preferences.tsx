import { m } from "@/paraglide/messages.js";
import { catalogItem } from "@/features/omnidex/list-navigation";
import { ConceptIcon } from "@/features/omnidex/concept-icon";
import { Badge } from "@/ui/components/badge";
import { Card, CardContent, CardHeader } from "@/ui/components/card";
import type { NeighborDetail } from "./data";
import { Link } from "@tanstack/react-router";
import { catalogSearchForTag } from "../omnidex/browse/search";
import { relatedItemLocation } from "../omnidex/entry-location";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { cardFaceMedia } from "@/features/resources/card-face-image";

export function NeighborPreferences({
  preferences,
}: {
  preferences: NeighborDetail["preferences"];
}) {
  return (
    <div className="grid gap-4 @min-[30rem]/detail-content:grid-cols-2 @min-[42rem]/detail-content:grid-cols-3">
      {preferences.map((group) => (
        <Card
          key={group.level}
          size="sm"
          role="region"
          aria-labelledby={`preference-${group.level}`}
          className="min-w-0"
        >
          <CardHeader>
            <h3
              id={`preference-${group.level}`}
              className="flex items-center gap-1.5 text-sm font-medium"
            >
              <ConceptIcon icon={group.icon} />
              {group.name}
            </h3>
          </CardHeader>
          <CardContent>
            <dl className="flex flex-col gap-3">
              {group.items.length > 0 && (
                <div className="flex flex-col gap-2">
                  <dt className="text-xs text-muted-foreground">{m.specific_items()}</dt>
                  <dd>
                    <ul className="flex flex-wrap gap-x-3 gap-y-2">
                      {group.items.map((item) => (
                        <li key={item.id} className="flex max-w-full min-w-0">
                          <GameplayRelationItem
                            name={item.name}
                            media={cardFaceMedia(item.image, item.card?.face)}
                            variant="inline"
                            destination={relatedItemLocation({
                              ...item,
                              browsable: item.recordId !== null,
                            })}
                          />
                        </li>
                      ))}
                    </ul>
                  </dd>
                </div>
              )}
              {group.tags.length > 0 && (
                <div className="flex flex-col gap-2">
                  <dt className="text-xs text-muted-foreground">{m.tag()}</dt>
                  <dd className="flex flex-wrap gap-2">
                    {group.tags.map((tag) => (
                      <Badge
                        key={tag.id}
                        variant="secondary"
                        className="max-w-full wrap-anywhere whitespace-normal"
                        render={
                          tag.filterable ? (
                            <Link to={catalogItem.to} search={catalogSearchForTag(tag.id)} />
                          ) : undefined
                        }
                      >
                        {tag.name}
                      </Badge>
                    ))}
                  </dd>
                </div>
              )}
            </dl>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
