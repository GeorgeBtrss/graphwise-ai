import { expect, it } from "vitest";
import { displayNodes, nextPosition, dragContacts } from "./nodePlacement";

function card(x: number, y: number, height = 120) {
  return {
    id: x + ":" + y,
    position: { x, y },
    measured: { width: 284, height },
    data: {},
  };
}

it("uses the selected card's bottom and skips occupied slots after deletion", () => {
  const anchor = { ...card(0, 0, 300), selected: true };
  expect(nextPosition([anchor, card(0, 348)])).toEqual({ x: 324, y: 348 });
  expect(nextPosition([anchor, card(0, 516)])).toEqual({ x: 0, y: 348 });
});
it("finds room even when all three columns are occupied", () => {
  const row = [card(-324, 168), card(0, 168), card(324, 168)];
  expect(nextPosition([...row, card(0, 0)])).toEqual({ x: 0, y: 336 });
});
it("reserves space before measurement", () => {
  expect(
    nextPosition([{ id: "a", position: { x: 0, y: 0 }, data: {} }]),
  ).toEqual({ x: 0, y: 168 });
});

it("keeps routing space when a collapsed card just touches its neighbor", () => {
  const saved = [card(0, 0, 94), card(0, 94)];
  expect(displayNodes(saved)[1]?.position.y).toBe(142);
  expect(saved[1]?.position.y).toBe(94);
});

it("recomputes clearance from saved positions without accumulating offsets", () => {
  const below = card(0, 168);
  for (const height of [121, 300, 121, 120]) {
    const nodes = [card(0, 0, height), below];
    expect(displayNodes(nodes)[1]?.position.y).toBe(height + 48);
    expect(below.position.y).toBe(168);
  }
});

it("keeps a displaced card's original spot free on collapse", () => {
  const nodes = [
    card(0, 0, 400),
    card(250, 168),
    { ...card(500, 0), selected: true },
  ];
  expect(displayNodes(nodes)[1]?.position.y).toBe(448);
  expect(nextPosition(nodes)).toEqual({ x: 824, y: 168 });
});

it("moves a collision chain without changing saved coordinates or array order", () => {
  const nodes = [card(40, 160), card(0, 0, 260), card(40, 80), card(500, 80)];
  const displayed = displayNodes(nodes);
  expect(displayed.map((n) => n.position.y)).toEqual([476, 0, 308, 80]);
  expect(displayed[3]).toBe(nodes[3]);
  expect(nodes.map((n) => n.position.y)).toEqual([160, 0, 80, 80]);
  expect(displayNodes(nodes)).toEqual(displayed);
});
it("keeps deliberate stacks and leaves the dragged node under the pointer", () => {
  const stack = [card(0, 0), card(5, 5)];
  expect(displayNodes(stack)).toBe(stack);
  const dragged = { ...card(0, 80), dragging: true };
  expect(displayNodes([card(0, 0), dragged])[1]).toBe(dragged);
});
it.each([
  [-300, 0, -250, 0, "x", 74],
  [300, 0, 250, 0, "x", -74],
  [0, -150, 0, -100, "y", 68],
  [0, 150, 0, 100, "y", -68],
] as const)(
  "pushes away from a drag entering from %i,%i",
  (x, y, dx, dy, axis, offset) => {
    const still = card(0, 0);
    const moving = { ...card(dx, dy), id: "drag", dragging: true };
    const view = displayNodes([moving, still]);
    expect(view[1]?.position[axis]).toBe(offset);
    expect(view[0]).toBe(moving);
    expect(still.position).toEqual({ x: 0, y: 0 });
    const contacts = dragContacts([moving, still]);
    const across = { ...moving, position: { x: -dx, y: -dy } };
    const halfway = displayNodes(
      [across, still],
      dragContacts([across, still], contacts),
    );
    expect(Math.sign(halfway[1]!.position[axis])).toBe(Math.sign(offset));
    const past = { ...moving, position: { x: -x, y: -y } };
    expect(
      displayNodes([past, still], dragContacts([past, still], contacts))[1],
    ).toBe(still);
  },
);

it("resolves 500 cards in a single ordered pass", () => {
  const nodes = Array.from({ length: 500 }, (_, i) => card(0, i * 80));
  expect(displayNodes(nodes).at(-1)?.position.y).toBe(499 * 168);
});
