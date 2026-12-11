import { m } from "@/paraglide/messages.js";
import { useState } from "react";
import { Skeleton } from "@/ui/components/skeleton";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/components/tabs";
import { ColorLookup } from "./color-lookup";
import { LookupFilters, QualityFilter, TargetFilter } from "./filters";
import { FlowerLookup } from "./flower-lookup";
import { DyeingMatrix } from "./matrices";
import { MaterialPanel } from "./recipe-materials";
import type { HairDyeingData } from "./model";
import { allColors, pickMatrixItem, type MatrixPick } from "./query";

export function DyeingPage({ data }: { data?: HairDyeingData }) {
  const [openedFlower, setOpenedFlower] = useState(false);
  if (data && !data.colors.length) return <ListEmpty title={m.nav_hair_dyeing()} />;
  return (
    <article
      className="@container/dyeing pt-2 pb-8"
      aria-label={m.nav_hair_dyeing()}
      aria-busy={!data}
    >
      <h1 className="mb-4 text-3xl font-semibold tracking-tight">{m.nav_hair_dyeing()}</h1>
      <Tabs
        defaultValue="color"
        onValueChange={(value) => {
          if (value === "flower") setOpenedFlower(true);
        }}
      >
        <TabsList aria-label={m.hair_recipe_lookup_method()} className="mb-3">
          <TabsTrigger value="color" disabled={!data}>
            {m.lookup_by_hair()}
          </TabsTrigger>
          <TabsTrigger value="flower" disabled={!data}>
            {m.lookup_by_flower()}
          </TabsTrigger>
          <TabsTrigger value="overview" disabled={!data}>
            {m.color_overview()}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="color" keepMounted>
          {data ? <ColorLookup data={data} /> : <ColorLookupLoading />}
        </TabsContent>
        <TabsContent value="flower" keepMounted={openedFlower}>
          {data && <FlowerLookup data={data} />}
        </TabsContent>
        <TabsContent value="overview">{data && <Overview data={data} />}</TabsContent>
      </Tabs>
    </article>
  );
}

function ColorLookupLoading() {
  return (
    <>
      <span role="status" className="sr-only">
        {m.dyeing_recipes_loading()}
      </span>
      <div aria-hidden="true">
        <LookupFilters>
          <Skeleton className="h-8 w-full max-w-96" />
          <Skeleton className="h-8 w-full max-w-64" />
        </LookupFilters>
        <div className="mb-5 flex items-center gap-3">
          <Skeleton className="size-14 shrink-0" />
          <div className="grid gap-1">
            <Skeleton className="h-7 w-24" />
            <Skeleton className="h-5 w-36" />
          </div>
        </div>
        <Skeleton className="mb-3 h-8 w-full max-w-64" />
        <MaterialPanel label={m.available_flowers()}>
          {[0, 1].map((index) => (
            <div key={index} className="grid gap-2">
              <Skeleton className="h-6 w-2/3" />
              <Skeleton className="h-12 w-full" />
            </div>
          ))}
        </MaterialPanel>
      </div>
    </>
  );
}

function Overview({ data }: { data: HairDyeingData }) {
  const [selection, setSelection] = useState(allColors);
  function select(next: MatrixPick) {
    setSelection((current) => pickMatrixItem(data, current, next));
  }

  return (
    <>
      <LookupFilters>
        <TargetFilter
          data={data}
          value={selection.targetId}
          onChange={(groupId) => select({ kind: "target", groupId })}
        />
        <QualityFilter
          data={data}
          value={selection.quality}
          onChange={(quality) => select({ kind: "quality", quality })}
        />
      </LookupFilters>
      <DyeingMatrix data={data} selection={selection} onPick={select} />
    </>
  );
}
