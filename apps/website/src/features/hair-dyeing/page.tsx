import { m } from "@/paraglide/messages.js";
import { useState } from "react";
import { PageFrame } from "@/features/wiki-pages/page-frame";
import { PageEmpty } from "@/features/wiki-pages/page-states";
import { TabsContent } from "@/ui/components/tabs";
import { DyeingLayout, LookupFilters } from "./layout";
import { ColorLookup } from "./color-lookup";
import { RarityFilter, TargetFilter } from "./filters";
import { FlowerLookup } from "./flower-lookup";
import { DyeingMatrix } from "./matrices";
import type { HairDyeingData } from "./model";
import { allColors, pickMatrixItem, type MatrixPick } from "./query";

export function DyeingPage({ data }: { data: HairDyeingData }) {
  const [openedFlower, setOpenedFlower] = useState(false);
  if (!data.colors.length)
    return (
      <PageFrame title={m.nav_hair_dyeing()}>
        <PageEmpty title={m.list_empty({ title: m.nav_hair_dyeing() })} />
      </PageFrame>
    );
  return (
    <DyeingLayout onOpenFlower={() => setOpenedFlower(true)}>
      <TabsContent value="color" keepMounted>
        <ColorLookup data={data} />
      </TabsContent>
      <TabsContent value="flower" keepMounted={openedFlower}>
        <FlowerLookup data={data} />
      </TabsContent>
      <TabsContent value="overview">
        <Overview data={data} />
      </TabsContent>
    </DyeingLayout>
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
        <RarityFilter
          data={data}
          value={selection.rarity}
          onChange={(rarity) => select({ kind: "rarity", rarity })}
        />
      </LookupFilters>
      <DyeingMatrix data={data} selection={selection} onPick={select} />
    </>
  );
}
