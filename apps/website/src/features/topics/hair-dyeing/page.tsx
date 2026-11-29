import { useState } from "react";
import { ListEmpty } from "@/features/list-page/states";
import { DyeingFilters } from "./filters";
import { DyeingMatrix, FlowerMatrix } from "./matrices";
import type { DyeingTopic } from "./model";
import { allColors, pickMatrixItem, type MatrixPick } from "./query";
import styles from "./topic.module.css";

export function DyeingPage({ data }: { data: DyeingTopic }) {
  const [selection, setSelection] = useState(allColors);
  if (!data.colors.length) return <ListEmpty title="染发" />;

  function select(next: MatrixPick) {
    setSelection((current) => pickMatrixItem(data, current, next));
  }

  return (
    <article className={styles["dye-topic"]} aria-label="染发">
      <DyeingFilters data={data} selection={selection} onPick={select} />
      <div className={styles["dye-matrices"]}>
        <DyeingMatrix data={data} selection={selection} onPick={select} />
        <FlowerMatrix data={data} selection={selection} onPick={select} />
      </div>
    </article>
  );
}
