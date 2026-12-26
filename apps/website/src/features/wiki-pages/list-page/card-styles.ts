export const cardLink = "group focus-visible:control-focus";
export const cornerLink = `pointer-events-auto relative grid shrink-0 place-items-center rounded-full ${cardLink}`;
export function artworkGroup(compact: boolean) {
  return compact
    ? "group/artwork relative min-w-0 [--artwork-rise:0.125rem]"
    : "group/artwork relative min-w-0 [--artwork-rise:0.25rem]";
}

export const captionedCardGrid = "row-span-3 grid min-w-0 grid-cols-1 grid-rows-subgrid gap-y-0";
export const captionedCard = `${captionedCardGrid} items-start justify-items-center rounded-xl text-center ${cardLink}`;
