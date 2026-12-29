import type { GuideInput } from "@loomix/schema/life-guide";
import { useMediaQuery } from "@/ui/hooks/use-media-query";

export function useGuideInput(preferred?: GuideInput | null): GuideInput {
  const touch = useMediaQuery("(pointer: coarse)");
  return preferred ?? (touch ? "touch" : "keyboard");
}
