import { createSerializationAdapter } from "@tanstack/react-router";
import { viewFile, type ViewPath } from "@loomix/schema/website-resources";
import { preload } from "react-dom";
import { markResourcePhase } from "@/features/monitoring/trace-resource";
import { resourceUrl } from "./reader";
import { currentResourceLocale, readWebsiteView } from "./views";

export class PageView<Data> {
  private result: { data: Data } | { error: unknown };

  constructor(
    readonly path: ViewPath,
    data: Data,
  ) {
    this.result = { data };
  }

  get data() {
    if ("error" in this.result) throw this.result.error;
    return this.result.data;
  }

  async hydrate() {
    try {
      this.result = { data: await readWebsiteView<Data>(this.path) };
    } catch (error) {
      markResourcePhase(error, "hydration");
      this.result = { error };
    }
  }
}

export async function loadPageView<Data>(path: ViewPath, request: typeof fetch = fetch) {
  return new PageView(path, await readWebsiteView<Data>(path, request));
}

// 反序列化仅在浏览器执行。水合前等到首屏资料就绪，避免加载占位替换用户已经操作的 DOM。
const hydration: Promise<void>[] = [];

export async function hydratePageViews() {
  await Promise.all(hydration.splice(0));
}

export const pageViewAdapter = createSerializationAdapter({
  key: "page-view",
  test: (value): value is PageView<unknown> => value instanceof PageView,
  toSerializable: (view) => view.path,
  fromSerializable: (path) => {
    const view = new PageView<unknown>(path, undefined);
    hydration.push(view.hydrate());
    return view;
  },
});

type LoadedView<Data> = Pick<PageView<Data>, "path" | "data">;

export function usePageView<Data>(view: LoadedView<Data>): Data;
export function usePageView<Data>(view: LoadedView<Data> | undefined): Data | undefined;
export function usePageView<Data>(view: LoadedView<Data> | undefined) {
  if (!view) return;
  if (import.meta.env.SSR) {
    preload(resourceUrl(viewFile(currentResourceLocale(), view.path)), {
      as: "fetch",
      crossOrigin: "anonymous",
    });
  }
  return view.data;
}
