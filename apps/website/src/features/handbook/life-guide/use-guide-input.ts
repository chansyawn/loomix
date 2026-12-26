import { useSyncExternalStore } from "react";
import type { GuideInput } from "@loomix/schema/life-guide";

const coarsePointer = "(pointer: coarse)";

function subscribePointer(update: () => void) {
  const pointer = matchMedia(coarsePointer);
  pointer.addEventListener("change", update);
  return () => pointer.removeEventListener("change", update);
}

export function useGuideInput(preferred?: GuideInput | null): GuideInput {
  const touch = useSyncExternalStore(
    subscribePointer,
    () => matchMedia(coarsePointer).matches,
    () => false,
  );
  return preferred ?? (touch ? "touch" : "keyboard");
}
