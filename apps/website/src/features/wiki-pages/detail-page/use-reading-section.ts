import { useElementScrollRestoration } from "@tanstack/react-router";
import { useEffect, useEffectEvent, useLayoutEffect, useState, type RefObject } from "react";
import { anchorScrollTop, findPageScroll, pageScrollId } from "@/features/site-shell/page-scroll";

function anchorOffset(target: HTMLElement) {
  return Number.parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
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
    scrollport.scrollTop = anchorScrollTop(scrollport, target);
    if (
      target.hasAttribute("data-detail-section") ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const animation = target.animate([{ opacity: 1 }, { opacity: 0.5 }], {
      duration: 400,
      easing: "ease-in-out",
      direction: "alternate",
      iterations: 2,
    });
    return () => animation.cancel();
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
    let landing = hashTarget ? anchorScrollTop(scrollport, hashTarget) : undefined;
    let pinHash = Boolean(hashSection);
    let frame: number | undefined;
    const measure = () => {
      frame = undefined;
      const { scrollTop, scrollHeight, clientHeight, clientTop } = scrollport;
      const maxScroll = Math.max(0, scrollHeight - clientHeight);
      const top = scrollport.getBoundingClientRect().top + clientTop;
      if (pinHash && hashTarget && hashSection) {
        const nextLanding = anchorScrollTop(scrollport, hashTarget);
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
