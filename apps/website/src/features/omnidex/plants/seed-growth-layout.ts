import type { PlantGrowth } from "@loomix/schema/website-views/omnidex/plants/model";

type Stage = PlantGrowth["stages"][number];
type GrowthNode =
  | { kind: "stage" | "mature"; stage: Stage }
  | { kind: "withered"; stage: Stage | null };
type GrowthDiagram = { nodes: GrowthNode[]; regrowth: { stages: Stage[]; target: number } | null };

type Point = { x: number; y: number };
export type GrowthNodeSize = { width: number; height: number };
type Node = Point & GrowthNodeSize & { value: GrowthNode; top: number; bottom: number };
type Edge = { path: string; regrowth?: boolean };

const clearance = 14;
const bend = 16;
const minimumStem = 8;

function place(value: GrowthNode, x: number, y: number, size: GrowthNodeSize): Node {
  return { value, x, y, ...size, top: y - size.height / 2, bottom: y + size.height / 2 };
}

function connect(from: Node, to: Node): Edge {
  if (from.x === to.x)
    return { path: `M ${from.x} ${from.bottom + clearance} V ${to.top - clearance}` };
  const sign = Math.sign(to.x - from.x);
  const start = from.x + sign * (from.width / 2 + clearance);
  const end = to.x - sign * (to.width / 2 + clearance);
  return { path: `M ${start} ${from.y} H ${end}` };
}

export function seedGrowthLayout(
  { nodes, regrowth }: GrowthDiagram,
  availableWidth: number,
  sizes: GrowthNodeSize[],
) {
  const matureIndex = nodes.findIndex(({ kind }) => kind === "mature");
  const returnsToMature = regrowth?.target === matureIndex;
  const extraColumns = regrowth
    ? Math.max(0, regrowth.stages.length + 1 - (matureIndex - regrowth.target))
    : 0;
  const hasWithered = nodes.at(-1)?.kind === "withered";
  const witheredUnderLoop = returnsToMature && hasWithered;
  const fullColumns = nodes.length + extraColumns - Number(witheredUnderLoop);
  const compact = availableWidth > 0 && availableWidth < fullColumns * 105;
  const wrapWithered = compact && regrowth?.stages.length === 0 && hasWithered;
  const columns = wrapWithered
    ? matureIndex + 1
    : compact && !regrowth
      ? Math.min(nodes.length, nodes.length === 4 ? 2 : 3)
      : fullColumns;
  const pitch = Math.min(128, Math.max(86, (availableWidth || fullColumns * 128) / columns));
  const width = columns * pitch;
  const nodeWidth = pitch - 2 * clearance - 6;
  function sizeOf(value: GrowthNode, index: number): GrowthNodeSize {
    if (sizes[index]) return sizes[index];
    if (value.kind === "withered" && !value.stage) return { width: 48, height: 24 };
    return {
      width: Math.min(64, nodeWidth),
      height: 72,
    };
  }

  const rowHeights: number[] = [];
  const cells = nodes.map((value, index) => {
    const slot = index + (!returnsToMature && index >= matureIndex ? extraColumns : 0);
    const belowMature = witheredUnderLoop && value.kind === "withered";
    const row = belowMature ? 1 : Math.floor(slot / columns);
    const column = belowMature
      ? matureIndex
      : row % 2 === 0
        ? slot % columns
        : columns - 1 - (slot % columns);
    const size = sizeOf(value, index);
    rowHeights[row] = Math.max(rowHeights[row] ?? 0, size.height);
    return { value, size, x: (column + 0.5) * pitch, row };
  });
  const stages = (regrowth?.stages ?? []).map((stage, index) => {
    const value: GrowthNode = { kind: "stage", stage };
    return { value, size: sizeOf(value, nodes.length + index) };
  });
  const stageHalfHeight = Math.max(0, ...stages.map(({ size }) => size.height / 2));
  const level = 20 + stageHalfHeight;
  let rowTop = regrowth
    ? level + Math.max(stageHalfHeight + 2 * clearance, clearance + bend + minimumStem)
    : 20;
  const centers = rowHeights.map((height) => {
    const center = rowTop + height / 2;
    rowTop += height + 2 * clearance + 32;
    return center;
  });
  const placed = cells.map(({ value, x, row, size }) => place(value, x, centers[row], size));
  const mainEdges = placed.slice(1).map((node, index) => connect(placed[index], node));
  const returnEdges: Edge[] = [];
  const bottom = Math.max(...placed.map((node) => node.bottom));

  if (regrowth) {
    const mature = placed[matureIndex];
    const target = placed[regrowth.target];
    const endX = returnsToMature ? mature.x + extraColumns * pitch : target.x;
    const direction = Math.sign(endX - mature.x);
    let path = `M ${mature.x} ${mature.top - clearance} V ${level + bend} Q ${mature.x} ${level} ${mature.x + direction * bend} ${level}`;
    for (const [index, { value, size }] of stages.entries()) {
      const fraction = (index + 1) / (stages.length + 1);
      const node = place(value, mature.x + (endX - mature.x) * fraction, level, size);
      placed.push(node);
      const port = direction * (node.width / 2 + clearance);
      returnEdges.push({
        regrowth: true,
        path: `${path} H ${node.x - port}`,
      });
      path = `M ${node.x + port} ${level}`;
    }
    path += ` H ${endX - direction * bend} Q ${endX} ${level} ${endX} ${level + bend}`;
    returnEdges.push({
      regrowth: true,
      path: returnsToMature
        ? `${path} V ${mature.y - bend} Q ${endX} ${mature.y} ${endX - bend} ${mature.y} H ${mature.x + mature.width / 2 + clearance}`
        : `${path} V ${target.top - clearance}`,
    });
  }
  return {
    width,
    height: bottom + 18,
    nodeWidth,
    nodes: placed,
    edges: [...returnEdges, ...mainEdges],
  };
}
