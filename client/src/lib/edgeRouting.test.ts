import { expect, it } from "vitest";
import { roundedPath, routeEdge } from "./edgeRouting";

const start = { x: 100, y: 60 },
  end = { x: 100, y: 400 };
const box = { x: 0, right: 200, y: 130, bottom: 210 };

it("returns to a straight line when an obstacle moves away", () => {
  expect(
    routeEdge(start, end, [{ ...box, x: 220, right: 420 }]).points,
  ).toEqual([start, end]);
});

it("clears multiple cards and leaves room for a wide label", () => {
  const boxes = [box, { ...box, y: 240, bottom: 320, right: 260 }];
  const route = routeEdge(start, end, boxes, 120);
  expect(route.label.x + 60 < 0 || route.label.x - 60 > 260).toBe(true);
  expect(roundedPath(route.points)).toContain(" Q ");
  expect(routeEdge(start, end, [...boxes].reverse(), 120)).toEqual(route);
});

it("uses the opposite lane when another card blocks the right", () => {
  expect(
    routeEdge(start, end, [box, { x: 215, right: 350, y: 120, bottom: 320 }])
      .label.x,
  ).toBe(-24);
});

it("routes around side-by-side endpoints with fixed vertical handles", () => {
  const boxes = [
    { ...box, y: 0, bottom: 60 },
    { x: 250, right: 450, y: 0, bottom: 60 },
  ];
  const route = routeEdge(start, { x: 350, y: 0 }, boxes);
  expect(route.points[1].y).toBeGreaterThan(60);
  expect(route.points.at(-2)?.y).toBeLessThan(0);
  expect(route.points).toHaveLength(6);
});

it("keeps finite geometry for a buried handle", () => {
  expect(roundedPath(routeEdge(start, end, [{ ...box, y: 0 }]).points)).toBe(
    "M 100 60 L 100 400",
  );
});

it("clears a dense row at the graph node limit", () => {
  const row = Array.from({ length: 500 }, (_, i) => ({
    ...box,
    x: (i - 250) * 200,
    right: (i - 249) * 200,
  }));
  const route = routeEdge(start, end, row);
  expect(Math.abs(route.label.x)).toBeGreaterThan(50000);
});
