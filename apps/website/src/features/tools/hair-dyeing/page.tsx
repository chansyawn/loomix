import { useState } from "react";
import { Skeleton } from "@/ui/components/skeleton";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/components/tabs";
import { ColorLookup } from "@/features/tools/hair-dyeing/color-lookup";
import { LookupFilters, QualityFilter, TargetFilter } from "@/features/tools/hair-dyeing/filters";
import { FlowerLookup } from "@/features/tools/hair-dyeing/flower-lookup";
import { DyeingMatrix } from "@/features/tools/hair-dyeing/matrices";
import { MaterialPanel } from "@/features/tools/hair-dyeing/recipe-materials";
import type { DyeingTool } from "@loomix/schema/website-views/tools/hair-dyeing/model";
import {
  allColors,
  pickMatrixItem,
  type MatrixPick,
} from "@loomix/schema/website-views/tools/hair-dyeing/query";

export function DyeingPage({ data }: { data?: DyeingTool }) {
  const [openedFlower, setOpenedFlower] = useState(false);
  if (data && !data.colors.length) return <ListEmpty title="染发配方" />;
  return (
    <article className="@container/dyeing pt-2 pb-8" aria-label="染发配方" aria-busy={!data}>
      <h1 className="mb-4 text-3xl font-semibold tracking-tight">染发配方</h1>
      <Tabs
        defaultValue="color"
        onValueChange={(value) => {
          if (value === "flower") setOpenedFlower(true);
        }}
      >
        <TabsList aria-label="染发配方查询方式" className="mb-3">
          <TabsTrigger value="color" disabled={!data}>
            按发色查
          </TabsTrigger>
          <TabsTrigger value="flower" disabled={!data}>
            按花材查
          </TabsTrigger>
          <TabsTrigger value="overview" disabled={!data}>
            配色总览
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
        正在加载染发配方和花材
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
        <MaterialPanel label="可用花材">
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

function Overview({ data }: { data: DyeingTool }) {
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
