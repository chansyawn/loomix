import { ArrowRightIcon } from "lucide-react";
import { EntryLink } from "@/features/entry-relations/links";
import { RelationIconGroup } from "@/features/entry-relations/relation-icon-group";
import { relatedItemLocation } from "@/features/omnidex/entry-location";
import { ResourceImage } from "@/features/resources/resource-image";
import { m } from "@/paraglide/messages.js";
import { PopoverContent, PopoverTitle } from "@/ui/components/popover";
import type { StarseaIslet } from "./view";

export function IsletPreview({ islet }: { islet: StarseaIslet }) {
  return (
    <PopoverContent className="max-h-(--available-height) max-w-[90vw] overflow-y-auto overscroll-contain">
      {islet.illustrated && (
        <ResourceImage
          image={islet.image}
          alt=""
          variant="cover"
          className="aspect-30/13 w-full shrink-0 rounded-xl"
        />
      )}
      <PopoverTitle className="wrap-anywhere">{islet.name}</PopoverTitle>
      {islet.requiredDistinctVisits && (
        <p className="text-muted-foreground">
          {m.islet_visits({ count: islet.requiredDistinctVisits })}
        </p>
      )}
      {[
        { id: "specialties", label: m.islet_specialty_heading(), items: islet.specialties },
        { id: "creatures", label: m.nav_creatures(), items: islet.creatures },
      ].map(
        ({ id, label, items }) =>
          items.length > 0 && (
            <div key={id} className="flex flex-wrap items-center justify-between gap-1">
              <span className="text-muted-foreground">{label}</span>
              <RelationIconGroup items={items} label={label} destination={relatedItemLocation} />
            </div>
          ),
      )}
      <EntryLink
        to="/islets/$id"
        params={{ id: String(islet.id) }}
        className="flex items-center justify-between rounded-lg bg-secondary px-3 py-2 font-medium hover:underline"
      >
        {m.detail()} <ArrowRightIcon aria-hidden className="size-4" />
      </EntryLink>
    </PopoverContent>
  );
}
