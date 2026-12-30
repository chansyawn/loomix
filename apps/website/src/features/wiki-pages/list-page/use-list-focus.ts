import { useRouterState } from "@tanstack/react-router";
import { useEffectEvent, useLayoutEffect, useRef, type MouseEvent } from "react";
import { pageLocation } from "@/features/site-shell/page-location";
import { createPageHistory } from "../page-history";
import type { ListLayout } from "./layout";

const returnLinks = createPageHistory<{ row: string; href: string }>();

function usePageKey() {
  return useRouterState({ select: (state) => pageLocation(state).state.__TSR_key });
}

export function useReturningGridRow(reveal: (key: string) => void) {
  const id = usePageKey();
  const revealRow = useEffectEvent(reveal);
  useLayoutEffect(() => {
    const saved = returnLinks.get(id);
    if (!saved) return;
    const frame = requestAnimationFrame(() => {
      if (document.activeElement === document.body) revealRow(saved.row);
    });
    return () => cancelAnimationFrame(frame);
  }, [id]);
}

export function useListFocus(layout: ListLayout, loading = false) {
  const ref = useRef<HTMLDivElement>(null);
  const id = usePageKey();

  function onClickCapture(event: MouseEvent<HTMLDivElement>) {
    if (
      event.detail !== 0 ||
      event.button !== 0 ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      !(event.target instanceof HTMLAnchorElement)
    )
      return;
    const link = event.target;
    const row = link.closest<HTMLElement>("[data-list-row]")?.dataset.listRow;
    if (!row || link.target || !link.href || link.origin !== location.origin) return;
    // 链接会立即导航，只记录这次键盘激活的入口，不让新查询继承焦点。
    returnLinks.set(id, { row, href: link.href });
  }

  useLayoutEffect(() => {
    if (loading) return;
    const saved = returnLinks.get(id);
    if (!saved) return;
    const restore = () => {
      returnLinks.delete(id);
      const list = ref.current;
      if (!list || document.activeElement !== document.body) return;
      const row = list.querySelector(`[data-list-row="${CSS.escape(saved.row)}"]`);
      const link = Array.from(row?.querySelectorAll<HTMLAnchorElement>("a[href]") ?? []).find(
        (candidate) => candidate.href === saved.href,
      );
      // 表格通过自身的焦点处理避开固定列。网格换宽后，同一张卡可能已不在视野内。
      if (layout === "grid") link?.scrollIntoView({ block: "nearest", inline: "nearest" });
      const target =
        link ??
        list.querySelector<HTMLElement>('[role="region"][tabindex="0"]') ??
        list.querySelector<HTMLElement>('[data-list-toolbar] [role="status"]');
      target?.focus({ preventScroll: true });
    };
    // 第一帧由路由恢复滚动位置，网格还需等列数变化后的虚拟行挂载。
    let frame = requestAnimationFrame(() => {
      if (layout === "grid") frame = requestAnimationFrame(restore);
      else restore();
    });
    return () => cancelAnimationFrame(frame);
  }, [id, layout, loading]);

  return { ref, onClickCapture };
}
