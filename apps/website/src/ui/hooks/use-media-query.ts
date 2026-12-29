import { useCallback, useSyncExternalStore } from "react";

// matchMedia 和 meta 的 media 属性共用 Tailwind 的视口档位。
const md = "48rem";
export const belowMd = `(width < ${md})`;
export const fromMd = `(width >= ${md})`;
export const below2xl = "(width < 96rem)";

export function useMediaQuery(query: string) {
  const subscribe = useCallback(
    (update: () => void) => {
      const media = matchMedia(query);
      media.addEventListener("change", update);
      return () => media.removeEventListener("change", update);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => matchMedia(query).matches,
    () => false,
  );
}
