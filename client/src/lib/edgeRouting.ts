import type { bounds } from "./nodePlacement";

type Box = ReturnType<typeof bounds>;
type Point = { x: number; y: number };
const gap = 24;

function intersects(a: Point, b: Point, box: Box, padding: number) {
  return (
    Math.max(a.x, b.x) > box.x - padding &&
    Math.min(a.x, b.x) < box.right + padding &&
    Math.max(a.y, b.y) > box.y - padding &&
    Math.min(a.y, b.y) < box.bottom + padding
  );
}

function clear(points: Point[], boxes: Box[], padding: number) {
  return points.every(
    (point, i) =>
      !i ||
      !boxes.some((box) =>
        intersects(
          points[i - 1] ?? point,
          point,
          box,
          i === 1 || i === points.length - 1 ? 0 : padding,
        ),
      ),
  );
}

export function routeEdge(
  start: Point,
  end: Point,
  boxes: Box[],
  labelWidth = 0,
) {
  const mid = (start.y + end.y) / 2;
  const direct =
    start.x === end.x
      ? [start, end]
      : [start, { x: start.x, y: mid }, { x: end.x, y: mid }, end];
  const centre = { x: (start.x + end.x) / 2, y: mid };
  const space = (p: Point) =>
    !labelWidth ||
    !boxes.some((box) =>
      intersects(
        { x: p.x - labelWidth / 2, y: p.y - 13 },
        { x: p.x + labelWidth / 2, y: p.y + 13 },
        box,
        2,
      ),
    );
  if (end.y - start.y >= 32 && clear(direct, boxes, 8) && space(centre))
    return { points: direct, label: centre };

  // Try local lanes first, then the outside of the entire row of obstacles.
  // The number of trials stays bounded even on a large canvas.
  const near = boxes.filter((box) => intersects(start, end, box, gap));
  const row = boxes.filter(
    (box) =>
      box.bottom >= Math.min(start.y, end.y) - gap &&
      box.y <= Math.max(start.y, end.y) + gap,
  );
  const lanes = new Set<number>();
  for (const group of [near, row]) {
    if (!group.length) continue;
    const margin = Math.max(gap, labelWidth / 2 + 10);
    lanes.add(Math.max(...group.map((b) => b.right)) + margin);
    lanes.add(Math.min(...group.map((b) => b.x)) - margin);
  }
  const ordered = [...lanes].sort(
    (a, b) => Math.abs(a - centre.x) - Math.abs(b - centre.x),
  );
  for (const offset of [gap, 12]) {
    for (const x of ordered) {
      const top = start.y + offset,
        bottom = end.y - offset;
      const points = [
        start,
        { x: start.x, y: top },
        { x, y: top },
        { x, y: bottom },
        { x: end.x, y: bottom },
        end,
      ];
      const label = { x, y: mid };
      if (clear(points, boxes, 8) && space(label)) return { points, label };
    }
  }
  // Deliberately overlapping cards can cover a handle. Keep the edge editable.
  return { points: direct, label: centre };
}

export function roundedPath(points: Point[]) {
  const first = points[0],
    last = points[points.length - 1];
  if (!first || !last) return "";
  let path = "M " + first.x + " " + first.y;
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i],
      a = points[i - 1],
      b = points[i + 1];
    if (!a || !p || !b) continue;
    const radius = Math.min(
      8,
      Math.hypot(a.x - p.x, a.y - p.y) / 2,
      Math.hypot(b.x - p.x, b.y - p.y) / 2,
    );
    const toward = (q: Point) =>
      [
        p.x + Math.sign(q.x - p.x) * radius,
        p.y + Math.sign(q.y - p.y) * radius,
      ].join(" ");
    path += " L " + toward(a) + " Q " + p.x + " " + p.y + " " + toward(b);
  }
  return path + " L " + last.x + " " + last.y;
}
