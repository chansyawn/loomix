import { useState } from "react";
import { m } from "@/paraglide/messages.js";
import { GuideDialog } from "@/features/handbook/guide-dialog";
import { PageFrame } from "@/features/wiki-pages/page-frame";
import { PageEmpty } from "@/features/wiki-pages/page-states";
import { TabsContent } from "@/ui/components/tabs";
import { ColorLookup } from "./color-lookup";
import { dyeingGuide } from "./dyeing-guide";
import { FlowerLookup } from "./flower-lookup";
import { DyeingLayout } from "./layout";
import type { HairDyeingData } from "./model";
import { dyeingSearchFor, type DyeingSearch } from "./search";
import {
  defaultDyeSelection,
  restoreDyeSelection,
  type DyePreferences,
  type DyeSelection,
} from "./selection";

export function DyeingPage({
  data,
  search,
  onChange,
}: {
  data: HairDyeingData;
  search: DyeingSearch;
  onChange: (search: DyeingSearch) => void;
}) {
  const [preferences, setPreferences] = useState<DyePreferences>();
  const initial = defaultDyeSelection(data);
  if (!initial)
    return (
      <PageFrame title={m.nav_hair_dyeing()}>
        <PageEmpty title={m.list_empty({ title: m.nav_hair_dyeing() })} />
      </PageFrame>
    );
  const selection = restoreDyeSelection(data, search.flowers, initial, preferences);
  const select = (next: DyeSelection) => {
    setPreferences({ preferred: next.preferred, recipes: next.recipes });
    onChange(dyeingSearchFor(search.view, next, initial));
  };
  return (
    <DyeingLayout
      view={search.view}
      onViewChange={(view) => onChange(dyeingSearchFor(view, selection, initial))}
    >
      <GuideDialog header local={dyeingGuide(data, selection)} />
      <TabsContent value="color" className="min-h-0">
        <ColorLookup data={data} selection={selection} onChange={select} />
      </TabsContent>
      <TabsContent value="flower" className="min-h-0">
        <FlowerLookup data={data} selection={selection} onChange={select} />
      </TabsContent>
    </DyeingLayout>
  );
}
