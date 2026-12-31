import type { Node } from "@xyflow/react";

const horizontalGap = 40;
const verticalGap = 48;
const fallback = { width: 284, height: 120 };

// Only the canvas receives these offsets. Start from saved positions on every
// pass so repeated expansion, undo and reopening cannot accumulate movement.
export function displayNodes<T extends Node>(nodes: T[]): T[] {
  const placed: { node: T; box: ReturnType<typeof bounds> }[] = [];
  const shifted = new Map<string, T>();
  for (const node of [...nodes].sort((a, b) => a.position.y - b.position.y)) {
    if (!node.measured?.height || !node.measured.width) continue;
    const box = bounds(node);
    let y = box.y;
    if (!node.dragging) {
      for (const prior of placed) {
        const other = prior.box;
        if (
          box.x >= other.right ||
          box.right <= other.x ||
          y >= other.bottom + verticalGap
        )
          continue;
        // Preserve deliberate stacks where even compact title cards overlap.
        if (
          other.y === prior.node.position.y &&
          Math.abs(box.x - other.x) < 150 &&
          box.y - other.y < 46
        )
          continue;
        y = other.bottom + verticalGap;
      }
    }
    if (y !== box.y)
      shifted.set(node.id, { ...node, position: { x: box.x, y } });
    placed.push({ node, box: { ...box, y, bottom: box.bottom + y - box.y } });
  }
  return shifted.size ? nodes.map((n) => shifted.get(n.id) ?? n) : nodes;
}

export function bounds(node: Node) {
  const { x, y } = node.position;
  return {
    x,
    y,
    right: x + (node.measured?.width || fallback.width),
    bottom: y + (node.measured?.height || fallback.height),
  };
}

export function nextPosition(saved: Node[]) {
  const nodes = displayNodes(saved);
  const anchor = nodes.find((n) => n.selected) ?? nodes.at(-1);
  if (!anchor) return { x: 80, y: 100 };
  const { x, bottom, right } = bounds(anchor);
  const y = bottom + verticalGap;
  const boxes = nodes.map(bounds);
  // Also reserve the space displaced neighbours return to on collapse.
  saved.forEach((node, index) => {
    if (node !== nodes[index]) boxes.push(bounds(node));
  });
  // Try adjacent columns before walking down past occupied slots.
  for (const left of [
    x,
    right + horizontalGap,
    x - fallback.width - horizontalGap,
  ]) {
    if (
      boxes.every(
        (b) =>
          left >= b.right + horizontalGap ||
          left + fallback.width + horizontalGap <= b.x ||
          y >= b.bottom + verticalGap ||
          y + fallback.height + verticalGap <= b.y,
      )
    )
      return { x: left, y };
  }
  let top = y;
  for (const b of boxes.sort((a, b) => a.y - b.y)) {
    if (top + fallback.height + verticalGap <= b.y) break;
    if (x < b.right + horizontalGap && x + fallback.width + horizontalGap > b.x)
      top = Math.max(top, b.bottom + verticalGap);
  }
  return { x, y: top };
}
