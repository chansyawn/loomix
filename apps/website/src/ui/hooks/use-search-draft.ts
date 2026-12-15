import { useEffect, useRef, useState, type CompositionEvent } from "react";
import { prepareQuerySearch } from "@/features/name-search/matcher";

export function useSearchDraft(value: string, commit?: (value: string, replace: boolean) => void) {
  const [draft, setDraft] = useState(value);
  const composing = useRef(false);
  const revision = useRef(0);
  useEffect(() => {
    if (!composing.current) setDraft(value);
    return () => {
      revision.current++;
    };
  }, [value]);

  async function change(next: string, replace: boolean) {
    setDraft(next);
    const current = ++revision.current;
    if (composing.current) return;
    const pending = prepareQuerySearch(next);
    if (pending) await pending;
    if (current === revision.current) commit?.(next, replace);
  }
  return {
    value: draft,
    clear: () => change("", false),
    onValueChange: (next: string) => change(next, true),
    onCompositionStart: () => {
      revision.current++;
      composing.current = true;
    },
    onCompositionEnd: (event: CompositionEvent<HTMLInputElement>) => {
      composing.current = false;
      void change(event.currentTarget.value, true);
    },
  };
}
