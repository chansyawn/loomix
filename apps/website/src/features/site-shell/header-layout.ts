import { createContext, useLayoutEffect, useRef, useState } from "react";

type HeaderLayout = "initial" | "full" | "labels" | "icons" | "collapsed";

export const HeaderLayoutContext = createContext<HeaderLayout>("full");

export const initialHeaderScript = `
(() => {
  const path = document.querySelector('[data-slot="breadcrumb-list"]');
  if (!path) return;
  const root = document.documentElement;
  const panel = document.querySelector("[data-detail-navigation]");
  if (panel && getComputedStyle(panel).display === "none") root.dataset.initialDetailMenu = "";
  for (const layout of ["labels", "icons", "collapsed"]) {
    if (path.getBoundingClientRect().width <= path.parentElement.getBoundingClientRect().width) break;
    root.dataset.headerLayout = layout;
  }
})();
`;

function measureLayout(header: HTMLElement, breadcrumb: Element, path: Element): HeaderLayout {
  let available = breadcrumb.getBoundingClientRect().width - path.getBoundingClientRect().width;
  let labelWidth = 0;
  let shortcutWidth = 0;
  for (const part of header.querySelectorAll<HTMLElement>("[data-header-part]")) {
    available += part.getBoundingClientRect().width;
    const width = part.firstElementChild?.getBoundingClientRect().width ?? 0;
    if (part.dataset.headerPart === "shortcut") shortcutWidth += width;
    else labelWidth += width;
  }
  if (available < 0) return "collapsed";
  if (available < labelWidth) return "icons";
  if (available < labelWidth + shortcutWidth) return "labels";
  return "full";
}

export function useHeaderLayout() {
  const headerRef = useRef<HTMLElement>(null);
  const [layout, setLayout] = useState<HeaderLayout>("initial");

  useLayoutEffect(() => {
    const header = headerRef.current;
    const breadcrumb = header?.querySelector('[data-slot="breadcrumb"]');
    const path = breadcrumb?.querySelector('[data-slot="breadcrumb-list"]');
    if (!header || !breadcrumb || !path) return;

    const measure = () => setLayout(measureLayout(header, breadcrumb, path));
    const observer = new ResizeObserver(measure);
    observer.observe(breadcrumb);
    observer.observe(path);
    measure();
    delete document.documentElement.dataset.headerLayout;
    delete document.documentElement.dataset.initialDetailMenu;
    return () => observer.disconnect();
  }, []);

  return { headerRef, layout };
}
