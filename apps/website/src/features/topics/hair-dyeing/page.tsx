import { useState } from "react";
import { ListEmpty } from "@/features/list-page/states";
import { DyeingMatrix, FlowerMatrix } from "./matrices";
import type { DyeingTopic } from "./model";
import { sameSelection, type MatrixSelection } from "./query";
import styles from "./topic.module.css";

export function DyeingPage({ data }: { data: DyeingTopic }) {
  const [selection, setSelection] = useState<MatrixSelection | null>(null);
  if (!data.colors.length) return <ListEmpty title="染发" />;

  function select(next: MatrixSelection) {
    setSelection((current) => (sameSelection(current, next) ? null : next));
  }

  return (
    <article className={styles["dye-topic"]} aria-label="染发">
      <div className={styles["dye-matrices"]}>
        <DyeingMatrix data={data} selection={selection} onPick={select} />
        <FlowerMatrix data={data} selection={selection} onPick={select} />
      </div>
    </article>
  );
}
