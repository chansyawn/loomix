import { useElementScrollRestoration, useRouterState } from "@tanstack/react-router";
import { useEffectEvent, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { anchorScrollTop, findPageScroll, pageScrollId } from "@/features/site-shell/page-scroll";
import styles from "@/features/wiki-pages/anchor.module.css";
import type { Activity } from "./location";
import type { HandbookSearch } from "./search";

type ReadingPosition = { search: HandbookSearch; hash: string; top: number };
type TabPositions = { current: ReadingPosition; directory?: ReadingPosition };

export function useHandbookLayout() {
  const workspace = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState<boolean>();
  useLayoutEffect(() => {
    const panel = workspace.current;
    const page = findPageScroll(panel);
    if (!panel || !page) return;
    let start = 0;
    let available = 0;
    // 页签滚出视口时，目录逐渐占满可用高度。吸顶后滚动正文不再改变目录尺寸。
    const sync = () => {
      const height = page.clientHeight - Math.max(0, start - page.scrollTop);
      if (available === height) return;
      available = height;
      panel.style.setProperty("--directory-height", `${height}px`);
    };
    const measure = () => {
      setCompact(getComputedStyle(panel).display !== "grid");
      start = panel.getBoundingClientRect().top - page.getBoundingClientRect().top + page.scrollTop;
      panel.style.setProperty("--page-height", `${page.clientHeight}px`);
      sync();
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(page);
    observer.observe(panel);
    page.addEventListener("scroll", sync, { passive: true });
    return () => {
      observer.disconnect();
      page.removeEventListener("scroll", sync);
    };
  }, []);
  return { workspace, compact };
}

export function locateActivity(reader: HTMLElement, anchor: string) {
  const page = findPageScroll(reader);
  if (!page) return;
  const targets = reader.querySelectorAll<HTMLElement>(
    `[data-activity-anchor="${CSS.escape(anchor)}"]`,
  );
  const clear = () => {
    for (const target of targets) target.classList.remove(styles.anchorHighlight);
  };
  clear();
  // 目标在首屏内时保留篇首。其余行按表头和相邻行预留的滚动边距定位。
  const target = targets[0];
  const belowFold =
    target &&
    target.getBoundingClientRect().bottom + page.scrollTop > page.getBoundingClientRect().bottom;
  page.scrollTop = belowFold ? anchorScrollTop(page, target) : 0;
  for (const item of targets) item.classList.add(styles.anchorHighlight);
  return clear;
}

export function useHandbookScroll({
  workspace,
  compact,
  search,
  hash,
  reading,
  anchor,
  target,
}: {
  workspace: RefObject<HTMLDivElement | null>;
  compact?: boolean;
  search: HandbookSearch;
  hash: string;
  reading: boolean;
  anchor?: string;
  target?: number | Activity;
}) {
  const reader = useRef<HTMLElement>(null);
  const historyIndex = useRouterState({ select: ({ location }) => location.state.__TSR_index });
  const restored = useElementScrollRestoration({ id: pageScrollId });
  const historyOffset = useEffectEvent(() => restored?.scrollY);
  const tabs = useRef<Partial<Record<HandbookSearch["view"], TabPositions>>>({});
  const pending = useRef<number | undefined>(undefined);
  const ready = compact !== undefined;
  const directory = compact && !reading;
  const searching = !!search.q.trim();

  function restore(view: HandbookSearch["view"], position: keyof TabPositions) {
    const saved = tabs.current[view]?.[position];
    pending.current = saved?.top ?? 0;
    return saved;
  }

  useLayoutEffect(() => {
    const page = findPageScroll(workspace.current);
    if (!page) return;
    const current = { search, hash, top: page.scrollTop };
    tabs.current[search.view] = {
      current,
      directory: searching ? tabs.current[search.view]?.directory : current,
    };
    const remember = () => {
      current.top = page.scrollTop;
    };
    page.addEventListener("scroll", remember, { passive: true });
    return () => page.removeEventListener("scroll", remember);
  }, [workspace, search, hash, searching]);

  useLayoutEffect(() => {
    const panel = workspace.current;
    const page = findPageScroll(panel);
    if (!panel || !page || !ready) return;
    const article = reader.current;
    const offset = pending.current ?? historyOffset();
    pending.current = undefined;
    if (offset !== undefined) {
      page.scrollTop = offset;
      return;
    }
    // 切换章节时回到篇首，已经滚出视口的手册标题和页签保持收起。
    page.scrollTop = directory ? 0 : Math.min(page.scrollTop, anchorScrollTop(page, panel));
    if (directory || !article) return;
    const section =
      typeof target === "number" &&
      article.querySelector<HTMLElement>(`[data-guide-section="${target}"]`);
    if (!anchor && (!section || !section.previousElementSibling)) return;
    // 跨页链接会触发路由的滚动复位，待它完成后再定位。
    let clear: (() => void) | undefined;
    const frame = requestAnimationFrame(() => {
      if (anchor) clear = locateActivity(article, anchor);
      else if (section) page.scrollTop = anchorScrollTop(page, section);
    });
    return () => {
      cancelAnimationFrame(frame);
      clear?.();
    };
  }, [workspace, historyIndex, ready, directory, searching, anchor, target]);

  return { reader, restore };
}
