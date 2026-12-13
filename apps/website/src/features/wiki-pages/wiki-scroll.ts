export const wikiScrollId = "wiki-content";
export const tableScrollId = "wiki-table";
export const tableScrollSelector = `[data-scroll-restoration-id="${tableScrollId}"]`;
export const wikiScrollSelector = `[data-scroll-restoration-id="${wikiScrollId}"]`;

export function findWikiScroll(element: Element | null) {
  return element?.closest<HTMLElement>(wikiScrollSelector) ?? null;
}

export function anchorScrollTop(scrollport: HTMLElement, target: HTMLElement): number {
  const top = scrollport.getBoundingClientRect().top + scrollport.clientTop;
  const margin = Number.parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
  const offset = target.getBoundingClientRect().top - top + scrollport.scrollTop - margin;
  return Math.max(0, Math.min(scrollport.scrollHeight - scrollport.clientHeight, offset));
}
