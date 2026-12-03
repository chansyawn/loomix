import { resourceBinding } from "@/features/resources/reader";

export function useDataSourceVersion() {
  return resourceBinding.source.gameVersion;
}
