import { MaterialList } from "@/features/entry-relations/material-list";
import { m } from "@/paraglide/messages.js";
import { gameplayAnchor } from "@/features/omnidex/entry-location";
import type { FurnitureDetail } from "./detail";

type Recipe = Extract<FurnitureDetail, { kind: "item" }>["recipes"][number];

export function FurnitureRecipes({ recipes }: { recipes: Recipe[] }) {
  return (
    <ul className="grid min-w-0 gap-4">
      {recipes.map(({ id, name, craftingMaterials, craftingMaterialsIncomplete }) => (
        <li
          key={id}
          id={gameplayAnchor("recipe", id)}
          data-anchor-highlight=""
          className="grid min-w-0 gap-2"
        >
          {recipes.length > 1 && <h3 className="type-name">{name}</h3>}
          {craftingMaterials === null ? (
            <p className="type-body text-muted-foreground">{m.materials_unconfirmed()}</p>
          ) : craftingMaterials.length > 0 ? (
            <MaterialList label={m.crafting_materials()} materials={craftingMaterials} />
          ) : craftingMaterialsIncomplete ? null : (
            <p className="type-body text-muted-foreground">{m.no_materials()}</p>
          )}
          {craftingMaterialsIncomplete && (
            <p className="type-body text-muted-foreground">{m.materials_incomplete()}</p>
          )}
        </li>
      ))}
    </ul>
  );
}
