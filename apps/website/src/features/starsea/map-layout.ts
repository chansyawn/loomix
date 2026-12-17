type Point = { x: number; y: number };
type Box = Point & { width: number; height: number };

export function placeMapLabels(
  markers: (Point & { name: string })[],
  obstacles: Point[],
  width: number,
  height: number,
  size: number,
) {
  const occupied: Box[] = [...markers, ...obstacles].map(({ x, y }) => ({
    x: x * width,
    y: y * height,
    width: size * 0.9,
    height: size * 0.9,
  }));
  return markers.map(({ x, y, name }) => {
    const textWidth = Array.from(name).reduce(
      (sum, char) => sum + (char.charCodeAt(0) < 128 ? 7 : 12),
      12,
    );
    const center = { x: x * width, y: y * height };
    for (const length of [Math.min(142, textWidth), Math.min(48, textWidth)]) {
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
      ]) {
        const box = { x: center.x + left, y: center.y + top, width: length, height: 18 };
        if (box.x < length / 2 || box.x + length / 2 > width || box.y < 9 || box.y + 9 > height)
          continue;
        if (
          occupied.some(
            (other) =>
              Math.abs(other.x - box.x) < (other.width + length) / 2 + 1 &&
              Math.abs(other.y - box.y) < (other.height + box.height) / 2 + 1,
          )
        )
          continue;
        occupied.push(box);
        return { left, top, maxWidth: length };
      }
    }
    return null;
  });
}
