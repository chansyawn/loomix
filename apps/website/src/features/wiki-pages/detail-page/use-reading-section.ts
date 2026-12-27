import { useElementScrollRestoration, useHydrated, useRouterState } from "@tanstack/react-router";
import { useEffect, useEffectEvent, useLayoutEffect, useState, type RefObject } from "react";
import { anchorScrollTop, findPageScroll, pageScrollId } from "@/features/site-shell/page-scroll";
import styles from "../anchor.module.css";

function anchorContext(target: HTMLElement) {
  return target.closest<HTMLElement>("[data-anchor-context]") ?? target;
}

function scrollToAnchor(scrollport: HTMLElement, target: HTMLElement) {
  const context = anchorContext(target);
  function align() {
    scrollport.scrollTop = anchorScrollTop(scrollport, context);
  }
  if (context === target) {
    align();
    return;
  }
  // 浏览器和路由在片段变化时会先滚到单件奖励。等默认定位结束，再对齐所在行。
  const frame = requestAnimationFrame(align);
  return () => cancelAnimationFrame(frame);
}

function anchorOffset(target: HTMLElement) {
  return Number.parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
}

// URL 片段只在浏览器可见，首屏渲染的内容需与服务端一致。
export function useAnchorHash() {
  const hydrated = useHydrated();
  const hash = useRouterState({ select: (state) => state.location.hash });
  return hydrated ? hash : "";
}

export function useReadingSection({
  contentRef,
  sectionsKey,
  hash,
  historyKey,
  revisit,
}: {
  contentRef: RefObject<HTMLDivElement | null>;
  sectionsKey: string;
  hash: string;
  historyKey?: string;
  revisit: number;
}) {
  const [activeId, setActiveId] = useState<string>();
  const restore = useElementScrollRestoration({ id: pageScrollId });
  const savedScrollTop = useEffectEvent(() => restore?.scrollY);

  useLayoutEffect(() => {
    const content = contentRef.current;
    const scrollport = findPageScroll(content);
    if (!content || !scrollport || !hash) return;
    const saved = savedScrollTop();
    if (saved !== undefined) {
      const frame = requestAnimationFrame(() => {
        scrollport.scrollTop = saved;
      });
      return () => cancelAnimationFrame(frame);
    }
    const target = content.querySelector<HTMLElement>(`#${CSS.escape(hash)}`);
    if (!target) return;
    const cancelScroll = scrollToAnchor(scrollport, target);
    // 整章按容器定位，只在标题上显示焦点和高亮。
    const heading = target.dataset.detailSection && target.getAttribute("aria-labelledby");
    const focusTarget = heading
      ? target.querySelector<HTMLElement>(`#${CSS.escape(heading)}`)
      : target;
    if (!focusTarget?.hasAttribute("data-anchor-highlight")) return cancelScroll;
    if (focusTarget.tabIndex >= 0 || focusTarget.hasAttribute("tabindex"))
      focusTarget.focus({ preventScroll: true });
    focusTarget.classList.add(styles.anchorHighlight);
    return () => {
      cancelScroll?.();
      focusTarget.classList.remove(styles.anchorHighlight);
    };
  }, [contentRef, hash, historyKey]);

  useEffect(() => {
    const content = contentRef.current;
    const scrollport = findPageScroll(content);
    if (!content || !scrollport) return;

    const sections = sectionsKey.split(" ").flatMap((id) => {
      if (!id) return [];
      const target = content.querySelector<HTMLElement>(`#${CSS.escape(id)}`);
      const container = target?.closest<HTMLElement>("[data-detail-section]");
      return target && container ? [{ id, target, container }] : [];
    });
    const first = sections[0];
    const last = sections.at(-1);
    if (!first || !last) return;

    const hashTarget = hash ? content.querySelector<HTMLElement>(`#${CSS.escape(hash)}`) : null;
    const hashSection =
      hashTarget?.closest<HTMLElement>("[data-detail-section]")?.dataset.detailSection;
    const context = hashTarget && anchorContext(hashTarget);
    let landing = context ? anchorScrollTop(scrollport, context) : undefined;
    let pinHash = Boolean(hashSection);
    let frame: number | undefined;
    const measure = () => {
      frame = undefined;
      const { scrollTop, scrollHeight, clientHeight, clientTop } = scrollport;
      const maxScroll = Math.max(0, scrollHeight - clientHeight);
      const top = scrollport.getBoundingClientRect().top + clientTop;
      if (pinHash && context && hashSection) {
        const nextLanding = anchorScrollTop(scrollport, context);
        if (
          Math.abs(scrollTop - (landing ?? nextLanding)) <= 1 ||
          Math.abs(scrollTop - nextLanding) <= 1
        ) {
          // 关联资料展开后，保持仍停在章节落点的阅读位置。
          if (Math.abs(scrollTop - nextLanding) > 1) scrollport.scrollTop = nextLanding;
          landing = nextLanding;
          setActiveId(hashSection);
          return;
        }
        pinHash = false;
      }
      if (scrollTop > 1 && maxScroll - scrollTop <= 1) {
        setActiveId(last.id);
        return;
      }

      let current = first.id;
      for (const { id, target } of sections) {
        if (target.getBoundingClientRect().top <= top + anchorOffset(target) + 1) current = id;
      }
      setActiveId(current);
    };
    const schedule = () => {
      frame ??= requestAnimationFrame(measure);
    };

    const observer = new ResizeObserver(schedule);
    observer.observe(scrollport);
    observer.observe(content);
    for (const { container } of sections) observer.observe(container);
    scrollport.addEventListener("scroll", schedule, { passive: true });
    schedule();

    return () => {
      scrollport.removeEventListener("scroll", schedule);
      observer.disconnect();
      if (frame !== undefined) cancelAnimationFrame(frame);
    };
  }, [contentRef, sectionsKey, hash, historyKey, revisit]);

  return activeId;
}
