import { useEffect, useRef, useState, type CompositionEvent } from "react";

export function useSearchDraft(value: string, commit?: (value: string, replace: boolean) => void) {
  const [draft, setDraft] = useState(value);
  const composing = useRef(false);
  useEffect(() => {
    if (!composing.current) setDraft(value);
  }, [value]);

  function change(next: string, replace: boolean) {
    setDraft(next);
    if (!composing.current) commit?.(next, replace);
  }
  return {
    value: draft,
    clear: () => change("", false),
    onValueChange: (next: string) => change(next, true),
    onCompositionStart: () => {
      composing.current = true;
    },
    onCompositionEnd: (event: CompositionEvent<HTMLInputElement>) => {
      composing.current = false;
      change(event.currentTarget.value, true);
    },
  };
}
