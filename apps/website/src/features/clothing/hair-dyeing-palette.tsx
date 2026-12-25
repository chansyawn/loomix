import { m } from "@/paraglide/messages.js";
import { DetailComparison } from "@/features/wiki-pages/detail-page/comparison";
import { useReadingState } from "@/features/wiki-pages/detail-page/reading-state";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/components/tabs";
import type { HairDyeingRegion, HairDyeingSwatch } from "./hair-dyeing";
import { SwatchFace } from "./swatch-face";
import { ShadeSample, ShadeSamples } from "@/features/hair-dyeing/palette";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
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
  const [selected, setSelected] = useReadingState("dyeRegion", regions[0]?.id);
  const firstRegion = regions[0];
  if (!firstRegion) return null;

  return (
    <Tabs
      value={selected ?? firstRegion.id}
      onValueChange={(value) => {
        if (typeof value === "number") setSelected(value);
      }}
      className="min-w-0"
    >
      <TabsList aria-label={m.dye_region()}>
        {regions.map(({ id, name }) => (
          <TabsTrigger key={id} value={id}>
            {name}
          </TabsTrigger>
        ))}
      </TabsList>
      {regions.map((region) => (
        <TabsContent key={region.id} value={region.id} className="min-w-0">
          {region.defaultSwatch && (
            <div className="mb-3 flex flex-wrap items-center gap-2 type-body wrap-anywhere">
              {m.default_color()}
              <ColorPreview swatch={region.defaultSwatch} />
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

type DyeGroup = HairDyeingRegion["groups"][number];

function ColorPreview({ swatch }: { swatch: HairDyeingSwatch }) {
  return swatch.kind === "tint" ? (
    <ShadeSample color={swatch.color} />
  ) : (
    <SwatchFace
      shape="color"
      className="size-8"
      color={swatch.color}
      image={swatch.image}
      material
    />
  );
}

function DyeCost({ cost }: { cost: DyeGroup["unlockCost"] }) {
  if (cost === "unlisted") return m.materials_incomplete();
  if (!cost) return <span className="text-muted-foreground">{m.not_configured()}</span>;
  return (
    <GameplayRelationItem
      itemId={cost.id}
      name={cost.name}
      rarity={cost.rarity}
      media={cost.image}
      quantity={cost.quantity}
      layout="inline"
      destination={cost.browsable === false ? undefined : omnidexEntryLocation(cost)}
    />
  );
}

function HairDyeingRegionTable({ region }: { region: HairDyeingRegion }) {
  return (
    <DetailComparison
      label={m.region_palette({ name: region.name })}
      rows={region.groups}
      getKey={(group) => group.id}
      identity={{
        label: m.color_group(),
        width: "17%",
        render: (group) => (
          <>
            <SwatchFace shape="group" color={group.color} image={group.image} />
            {group.name}
          </>
        ),
      }}
      columns={[
        {
          label: m.color(),
          width: "32%",
          render: (group) =>
            group.swatches.every((swatch) => swatch.kind === "tint") ? (
              <ShadeSamples group={group} detailed />
            ) : (
              <ul className="flex flex-wrap gap-1">
                {group.swatches.map((swatch, index) => (
                  <li key={swatch.id} className="flex size-8 items-center justify-center">
                    <ColorPreview swatch={swatch} />
                    <span className="sr-only">
                      {m.group_swatch({
                        name: group.name,
                        index: index + 1,
                        color: swatchDescription(swatch),
                      })}
                    </span>
                  </li>
                ))}
              </ul>
            ),
        },
        { label: m.unlock_cost(), render: (group) => <DyeCost cost={group.unlockCost} /> },
        { label: m.dye_cost(), render: (group) => <DyeCost cost={group.dyeCost} /> },
      ]}
    />
  );
}

function swatchDescription(swatch: HairDyeingSwatch) {
  return swatch.kind === "tint" ? swatch.color : swatchTypeNames[swatch.kind];
}
