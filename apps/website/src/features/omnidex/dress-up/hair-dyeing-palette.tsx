import { Button } from "@/ui/components/button";
import { Skeleton } from "@/ui/components/skeleton";
import { Table, TableBody, TableCell, TableHead } from "@/ui/components/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/components/tabs";
import type { HairDyeingRegion, HairDyeingSwatch } from "./hair-dyeing";
import { SwatchFace } from "./swatch-face";
import type { ResourceState } from "@/features/resources/use-resource";
import {
  GameplayRelationItem,
  RelationQuantity,
} from "@/features/entry-relations/gameplay-relation-item";
import { catalogEntryLocation } from "../entry-location";

export const hairDyeingSectionId = "hair-dyeing";

const swatchTypeNames = {
  tint: "纯色",
  texture: "贴图",
  materialReplacement: "材质替换",
};

export function HairDyeingPalette({ state }: { state: ResourceState<HairDyeingRegion[]> }) {
  if (state.status === "loading")
    return (
      <div role="status" className="grid min-w-0 gap-3">
        <span className="sr-only">正在加载染发数据</span>
        <Skeleton aria-hidden="true" className="h-8 w-28" />
        <Skeleton aria-hidden="true" className="h-6 w-36" />
        <Table aria-hidden="true">
          <thead className="bg-muted/50">
            <tr className="border-b">
              {["色系", "颜色", "解锁费用", "染发费用"].map((label) => (
                <TableHead key={label}>{label}</TableHead>
              ))}
            </tr>
          </thead>
          <TableBody>
            {[0, 1, 2].map((row) => (
              <tr key={row} className="border-b">
                {[0, 1, 2, 3].map((column) => (
                  <TableCell key={column}>
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                ))}
              </tr>
            ))}
          </TableBody>
        </Table>
      </div>
    );
  if (state.status === "error")
    return (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="text-sm text-muted-foreground">
          染发数据暂时无法加载
        </p>
        <Button variant="secondary" size="sm" onClick={state.retry}>
          重新加载
        </Button>
      </div>
    );
  return <HairDyeingRegions regions={state.value} />;
}

function HairDyeingRegions({ regions }: { regions: HairDyeingRegion[] }) {
  const firstRegion = regions[0];
  if (!firstRegion) return null;

  return (
    <Tabs defaultValue={firstRegion.id} className="min-w-0">
      <TabsList
        aria-label="染色区域"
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
              默认色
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
    <Table aria-label={`${region.name}的色系与颜色`}>
      <thead className="bg-muted/50">
        <tr className="border-b">
          <TableHead scope="col" className="min-w-28">
            <span className="pl-1">色系</span>
          </TableHead>
          <TableHead colSpan={columns}>颜色</TableHead>
          <TableHead>解锁费用</TableHead>
          <TableHead>染发费用</TableHead>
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
                  {`${group.name}第 ${index + 1} 色，${swatchDescription(swatch)}`}
                </span>
              </TableCell>
            ))}
            {Array.from({ length: columns - group.swatches.length }, (_, index) => (
              <TableCell key={`empty-${index}`} />
            ))}
            {[group.unlockCost, group.dyeCost].map((cost, index) => (
              <TableCell key={index}>
                {cost === "unlisted" ? (
                  "材料未完整收录"
                ) : cost ? (
                  <GameplayRelationItem
                    name={cost.name}
                    media={cost.image}
                    trailing={<RelationQuantity value={cost.quantity} />}
                    variant="inline"
                    destination={cost.browsable === false ? undefined : catalogEntryLocation(cost)}
                  />
                ) : (
                  "未配置"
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
