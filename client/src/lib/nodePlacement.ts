import type { Node } from "@xyflow/react";

const horizontalGap = 40;
const verticalGap = 48;
const fallback = { width: 284, height: 120 };

function bounds(node: Node) {
  const { x, y } = node.position;
  return {
    x,
    y,
    right: x + (node.measured?.width || fallback.width),
    bottom: y + (node.measured?.height || fallback.height),
  };
}

export function nextPosition(nodes: Node[]) {
  const anchor = nodes.find((n) => n.selected) ?? nodes.at(-1);
  if (!anchor) return { x: 80, y: 100 };
  const { x, bottom, right } = bounds(anchor);
  const y = bottom + verticalGap;
  const boxes = nodes.map(bounds);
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
