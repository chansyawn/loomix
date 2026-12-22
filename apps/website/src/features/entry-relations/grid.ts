export const relationGrid = {
  compact:
    "grid grid-cols-1 gap-x-2 gap-y-1 @min-[20.5rem]:grid-cols-2 @min-[31rem]:grid-cols-3 @min-[41.5rem]:grid-cols-4",
  standard: "grid grid-cols-[repeat(auto-fill,minmax(min(100%,11rem),1fr))] gap-2",
  wide: "grid grid-cols-[repeat(auto-fill,minmax(min(100%,14rem),1fr))] gap-x-2 gap-y-1",
  members:
    "grid grid-cols-[repeat(auto-fill,minmax(min(100%,6rem),1fr))] gap-x-3 gap-y-4 *:w-full *:max-w-32 *:min-w-0 *:justify-self-center",
} as const;
