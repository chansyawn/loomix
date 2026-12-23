import { useState } from "react";
import { m } from "@/paraglide/messages.js";
import { PageFrame } from "@/features/wiki-pages/page-frame";
import { PageEmpty } from "@/features/wiki-pages/page-states";
import { TabsContent } from "@/ui/components/tabs";
import { ColorLookup } from "./color-lookup";
import { DyeingGuide } from "./dyeing-guide";
import { FlowerLookup } from "./flower-lookup";
import { DyeingLayout } from "./layout";
import type { HairDyeingData } from "./model";
import { chooseRecipe } from "./selection";

export function DyeingPage({ data }: { data: HairDyeingData }) {
  const [selection, setSelection] = useState(() => {
    const initial =
      data.availableRecipes.find((recipe) => recipe.kind === "pair") ?? data.availableRecipes[0];
    return initial && chooseRecipe(data, initial);
  });
  if (!selection)
    return (
      <PageFrame title={m.nav_hair_dyeing()}>
        <PageEmpty title={m.list_empty({ title: m.nav_hair_dyeing() })} />
      </PageFrame>
    );
  return (
    <DyeingLayout guide={<DyeingGuide data={data} selection={selection} />}>
      <TabsContent value="color" className="min-h-0">
        <ColorLookup data={data} selection={selection} onChange={setSelection} />
      </TabsContent>
      <TabsContent value="flower" className="min-h-0">
        <FlowerLookup data={data} selection={selection} onChange={setSelection} />
      </TabsContent>
    </DyeingLayout>
  );
}
