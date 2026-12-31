import type { Node } from "@xyflow/react";

const horizontalGap = 40;
const verticalGap = 48;
const fallback = { width: 284, height: 120 };

// Only the canvas receives these offsets. Start from saved positions on every
// pass so repeated expansion, undo and reopening cannot accumulate movement.
export function displayNodes<T extends Node>(
  nodes: T[],
  contacts?: Contacts,
): T[] {
  if (nodes.some((n) => n.dragging)) return previewDrag(nodes, contacts);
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

type Box = ReturnType<typeof bounds>;
type Side = "left" | "right" | "up" | "down";
type Contacts = Map<string, { source: string; side: Side }>;

function overlaps(a: Box, b: Box) {
  return a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y;
}

function direction(a: Box, b: Box): Side {
  const depths = {
    right: a.right - b.x,
    left: b.right - a.x,
    down: a.bottom - b.y,
    up: b.bottom - a.y,
  };
  const min = Math.min(...Object.values(depths));
  if (min === depths.right) return "right";
  if (min === depths.left) return "left";
  return min === depths.down ? "down" : "up";
}

// Keep the entry side until the pointer-driven card clears the original
// footprint. Recomputing the nearest side mid-crossing would flip the push.
export function dragContacts(nodes: Node[], previous?: Contacts): Contacts {
  const next: Contacts = new Map();
  const moving = nodes.filter((n) => n.dragging);
  if (!moving.length) return next;
  const resting = displayNodes(nodes.filter((n) => !n.dragging));
  for (const source of moving) {
    const a = bounds(source);
    for (const node of resting) {
      const b = bounds(node);
      if (!overlaps(a, b)) continue;
      const old = previous?.get(node.id);
      next.set(
        node.id,
        old?.source === source.id
          ? old
          : { source: source.id, side: direction(a, b) },
      );
    }
  }
  return next;
}

function previewDrag<T extends Node>(
  nodes: T[],
  contacts = dragContacts(nodes),
) {
  const resting = displayNodes(nodes.filter((n) => !n.dragging));
  const visible = new Map(resting.map((n) => [n.id, n]));
  const sources = new Map(
    nodes.filter((n) => n.dragging).map((n) => [n.id, n]),
  );
  const queue = [...contacts].map(([id, { source, side }]) => ({
    id,
    side,
    source: sources.get(source),
  }));
  const moved = new Set<string>();
  for (const { id, side, source } of queue) {
    const node = visible.get(id);
    if (!node || !source || moved.has(id)) continue;
    const a = bounds(source),
      b = bounds(node);
    if (!overlaps(a, b)) continue;
    const position = { ...node.position };
    if (side === "right") position.x = a.right + horizontalGap;
    if (side === "left") position.x = a.x - horizontalGap - (b.right - b.x);
    if (side === "down") position.y = a.bottom + verticalGap;
    if (side === "up") position.y = a.y - verticalGap - (b.bottom - b.y);
    const pushed = { ...node, position };
    visible.set(id, pushed);
    moved.add(id);
    const box = bounds(pushed);
    for (const other of resting) {
      if (!moved.has(other.id) && overlaps(box, bounds(other)))
        queue.push({ id: other.id, side, source: pushed });
    }
  }
  return nodes.map((n) => visible.get(n.id) ?? n);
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
