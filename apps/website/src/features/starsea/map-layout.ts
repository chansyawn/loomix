type Point = { x: number; y: number };
type Box = Point & { width: number; height: number };

export function placeMapLabels(
  markers: (Point & { labelWidth: number; size: number; priority?: number })[],
  station: Point & { size: number },
  width: number,
  height: number,
) {
  const occupied: Box[] = [...markers, station].map(({ x, y, size }) => ({
    x: x * width,
    y: y * height,
    width: size,
    height: size,
  }));
  function overlaps(box: Box, other: Box) {
    return (
      Math.abs(other.x - box.x) < (other.width + box.width) / 2 + 1 &&
      Math.abs(other.y - box.y) < (other.height + box.height) / 2 + 1
    );
  }
  const candidates = markers.map(({ x, y, size, labelWidth, priority = 0 }, index) => {
    const center = { x: x * width, y: y * height };
    const options: Box[] = [];
    if (!labelWidth) return { index, center, options, priority };
    for (const length of new Set([Math.min(168, labelWidth), Math.min(72, labelWidth)])) {
      const vertical = size / 2 + 11;
      const horizontal = (size + length) / 2 + 2;
      for (const [left, top] of [
        [0, vertical],
        [0, -vertical],
        [horizontal, 0],
        [-horizontal, 0],
        [-length / 3, vertical],
        [length / 3, vertical],
        [-length / 3, -vertical],
        [length / 3, -vertical],
        [-length / 2, vertical],
        [length / 2, vertical],
        [-length / 2, -vertical],
        [length / 2, -vertical],
        [horizontal, 10],
        [-horizontal, 10],
        [horizontal, -10],
        [-horizontal, -10],
        [horizontal, vertical],
        [-horizontal, vertical],
        [horizontal, -vertical],
        [-horizontal, -vertical],
      ]) {
        const box = { x: center.x + left, y: center.y + top, width: length, height: 18 };
        if (
          box.x < length / 2 - 10 ||
          box.x + length / 2 > width + 10 ||
          box.y < -9 ||
          box.y > height + 9
        )
          continue;
        if (!occupied.some((other) => overlaps(box, other))) options.push(box);
      }
    }
    return { index, center, options, priority };
  });
  candidates.sort(
    (first, second) =>
      second.priority - first.priority || first.options.length - second.options.length,
  );
  const labels: Box[] = [];
  const offsets = markers.map<{ left: number; top: number; maxWidth: number } | null>(() => null);
  for (const { index, center, options } of candidates) {
    const box = options.find((option) => !labels.some((label) => overlaps(option, label)));
    if (!box) continue;
    labels.push(box);
    offsets[index] = { left: box.x - center.x, top: box.y - center.y, maxWidth: box.width };
  }
  return offsets;
}
