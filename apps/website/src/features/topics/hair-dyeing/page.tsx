import { useState } from "react";
import { ListEmpty } from "@/features/list-page/states";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/components/tabs";
import { ColorLookup } from "./color-lookup";
import { QualityFilter, TargetFilter } from "./filters";
import { FlowerLookup } from "./flower-lookup";
import { DyeingMatrix, FlowerMatrix } from "./matrices";
import type { DyeingTopic } from "./model";
import { allColors, pickMatrixItem, type MatrixPick } from "./query";
import styles from "./topic.module.css";

export function DyeingPage({ data }: { data: DyeingTopic }) {
  const [openedFlower, setOpenedFlower] = useState(false);
  if (!data.colors.length) return <ListEmpty title="染发" />;
  return (
    <article className={styles["dye-topic"]} aria-label="染发">
      <h1 className="mb-4 text-3xl font-semibold tracking-tight">染发</h1>
      <Tabs
        defaultValue="color"
        onValueChange={(value) => {
          if (value === "flower") setOpenedFlower(true);
        }}
      >
        <TabsList aria-label="染发查询方式" className="mb-3">
          <TabsTrigger value="color">按发色查</TabsTrigger>
          <TabsTrigger value="flower">按花材查</TabsTrigger>
          <TabsTrigger value="overview">配色总览</TabsTrigger>
        </TabsList>
        <TabsContent value="color" keepMounted>
          <ColorLookup data={data} />
        </TabsContent>
        <TabsContent value="flower" keepMounted={openedFlower}>
          <FlowerLookup data={data} />
        </TabsContent>
        <TabsContent value="overview">
          <Overview data={data} />
        </TabsContent>
      </Tabs>
    </article>
  );
}

function Overview({ data }: { data: DyeingTopic }) {
  const [selection, setSelection] = useState(allColors);
  function select(next: MatrixPick) {
    setSelection((current) => pickMatrixItem(data, current, next));
  }

  return (
    <>
      <div className={styles.filters}>
        <TargetFilter
          data={data}
          value={selection.targetId}
          onChange={(groupId) => select({ kind: "target", groupId })}
        />
        <QualityFilter
          showMarkers
          data={data}
          value={selection.quality}
          onChange={(quality) => select({ kind: "quality", quality })}
        />
      </div>
      <div className={styles["dye-matrices"]}>
        <DyeingMatrix data={data} selection={selection} onPick={select} />
        <FlowerMatrix data={data} selection={selection} onPick={select} />
      </div>
    </>
  );
}
