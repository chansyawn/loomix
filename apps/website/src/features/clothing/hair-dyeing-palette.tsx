import { m } from "@/paraglide/messages.js";
import { Table, TableBody, TableCell, TableHead } from "@/ui/components/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/components/tabs";
import type { HairDyeingRegion, HairDyeingSwatch } from "./hair-dyeing";
import { SwatchFace } from "./swatch-face";
import {
  GameplayRelationItem,
  RelationQuantity,
} from "@/features/entry-relations/gameplay-relation-item";
import { omnidexEntryLocation } from "@/features/omnidex/entry-location";

export const hairDyeingSectionId = "hair-dyeing";

const swatchTypeNames = {
  get tint() {
    return m.solid_color();
  },
  get texture() {
    return m.texture();
  },
  get materialReplacement() {
    return m.material_swap();
  },
};

export function HairDyeingPalette({ regions }: { regions: HairDyeingRegion[] }) {
  const firstRegion = regions[0];
  if (!firstRegion) return null;

  return (
    <Tabs defaultValue={firstRegion.id} className="min-w-0">
      <TabsList
        aria-label={m.dye_region()}
        className="max-w-full flex-wrap group-data-horizontal/tabs:h-auto"
      >
        {regions.map(({ id, name }) => (
          <TabsTrigger key={id} value={id}>
            {name}
          </TabsTrigger>
        ))}
      </TabsList>
      {regions.map((region) => (
        <TabsContent key={region.id} value={region.id} className="min-w-0">
          {region.defaultSwatch && (
            <div className="mb-3 flex items-center gap-2 text-sm">
              {m.default_color()}
              <SwatchFace
                shape="color"
                color={region.defaultSwatch.color}
                image={region.defaultSwatch.image}
                material={region.defaultSwatch.kind !== "tint"}
              />
              <span className="text-muted-foreground">
                {swatchDescription(region.defaultSwatch)}
              </span>
            </div>
          )}
          {region.groups.length > 0 && <HairDyeingRegionTable region={region} />}
        </TabsContent>
      ))}
    </Tabs>
  );
}

function HairDyeingRegionTable({ region }: { region: HairDyeingRegion }) {
  const columns = Math.max(...region.groups.map(({ swatches }) => swatches.length));
  return (
    <Table aria-label={m.region_palette({ name: region.name })}>
      <thead className="bg-muted/50">
        <tr className="border-b">
          <TableHead scope="col" className="min-w-28">
            <span className="pl-1">{m.color_group()}</span>
          </TableHead>
          <TableHead colSpan={columns}>{m.color()}</TableHead>
          <TableHead>{m.unlock_cost()}</TableHead>
          <TableHead>{m.dye_cost()}</TableHead>
        </tr>
      </thead>
      <TableBody>
        {region.groups.map((group) => (
          <tr key={group.id} className="border-b">
            <th scope="row" className="px-3 text-left font-medium whitespace-nowrap">
              <span className="inline-flex items-center gap-2 align-middle">
                <SwatchFace shape="group" color={group.color} image={group.image} />
                {group.name}
              </span>
            </th>
            {group.swatches.map((swatch, index) => (
              <TableCell key={swatch.id}>
                <SwatchFace
                  shape="color"
                  color={swatch.color}
                  image={swatch.kind === "tint" ? null : swatch.image}
                  material={swatch.kind !== "tint"}
                />
                <span className="sr-only">
                  {m.group_swatch({
                    name: group.name,
                    index: index + 1,
                    color: swatchDescription(swatch),
                  })}
                </span>
              </TableCell>
            ))}
            {Array.from({ length: columns - group.swatches.length }, (_, index) => (
              <TableCell key={`empty-${index}`} />
            ))}
            {[group.unlockCost, group.dyeCost].map((cost, index) => (
              <TableCell key={index}>
                {cost === "unlisted" ? (
                  m.materials_incomplete()
                ) : cost ? (
                  <GameplayRelationItem
                    name={cost.name}
                    media={cost.image}
                    trailing={<RelationQuantity value={cost.quantity} />}
                    variant="inline"
                    destination={cost.browsable === false ? undefined : omnidexEntryLocation(cost)}
                  />
                ) : (
                  m.not_configured()
                )}
              </TableCell>
            ))}
          </tr>
        ))}
      </TableBody>
    </Table>
  );
}

function swatchDescription(swatch: HairDyeingSwatch) {
  return swatch.kind === "tint" ? swatch.color : swatchTypeNames[swatch.kind];
}
