import { expect, it } from "vitest";
import { nextPosition } from "./nodePlacement";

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
