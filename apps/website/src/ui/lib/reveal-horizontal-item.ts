export function revealHorizontalItem(item: HTMLElement) {
  const list = item.parentElement;
  if (!list || list.hasAttribute("data-vertical")) return;
  const width = list.clientWidth;
  if (!width || list.scrollWidth <= width) return;
  const left = item.offsetLeft;
  const right = left + item.offsetWidth;
  const inset = Math.min(
    Number.parseFloat(getComputedStyle(list).scrollPaddingLeft) || 0,
    Math.max(0, (width - item.offsetWidth) / 2),
  );
  if (item.offsetWidth > width || left < list.scrollLeft + inset) list.scrollLeft = left - inset;
  else if (right > list.scrollLeft + width - inset) list.scrollLeft = right - width + inset;
}
