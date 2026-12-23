import { m } from "@/paraglide/messages.js";
import { useState } from "react";
import { PageFrame } from "@/features/wiki-pages/page-frame";
import { PageEmpty } from "@/features/wiki-pages/page-states";
import { TabsContent } from "@/ui/components/tabs";
import { DyeingLayout } from "./layout";
import { ColorLookup } from "./color-lookup";
import { RarityFilter, TargetFilter } from "./filters";
import { FlowerLookup } from "./flower-lookup";
import { DyeingMatrix } from "./matrices";
import type { HairDyeingData } from "./model";
import { allColors, canPickRecipe, pickMatrixItem, type MatrixPick } from "./query";
import { RecipeWorkspace } from "./recipe-materials";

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
      <TabsContent value="color" className="min-h-0" keepMounted>
        <ColorLookup data={data} />
      </TabsContent>
      <TabsContent value="flower" className="min-h-0" keepMounted={openedFlower}>
        <FlowerLookup data={data} />
      </TabsContent>
      <TabsContent value="overview" className="min-h-0">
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

  const active =
    selection.choice ?? data.availableRecipes.find((recipe) => canPickRecipe(recipe, selection));
  const group = active?.group ?? data.targets.find(({ id }) => id === selection.targetId);
  return (
    <RecipeWorkspace data={data} group={group} recipe={active} rarity={selection.rarity}>
      {(showResult) => (
        <>
          <div className="flex shrink-0 items-center justify-between gap-2">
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
          </div>
          <DyeingMatrix
            data={data}
            selection={selection}
            preview={active}
            onPick={(pick) => {
              select(pick);
              if (pick.kind === "recipe" && selection.choice !== pick.recipe) showResult();
            }}
          />
        </>
      )}
    </RecipeWorkspace>
  );
}
