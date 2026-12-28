import { createContext, useContext, useMemo } from "react";
import { BaseEdge, type EdgeProps } from "@xyflow/react";
import type { bounds } from "../lib/nodePlacement";
import { roundedPath, routeEdge } from "../lib/edgeRouting";

export const Obstacles = createContext<ReturnType<typeof bounds>[]>([]);

export function GraphEdge({
  sourceX,
  sourceY,
  targetX,
  targetY,
  markerStart,
  markerEnd,
  interactionWidth,
  label,
  labelStyle,
  labelBgStyle,
  labelBgBorderRadius,
}: EdgeProps) {
  const boxes = useContext(Obstacles);
  const route = useMemo(
    () =>
      routeEdge({ x: sourceX, y: sourceY }, { x: targetX, y: targetY }, boxes),
    [sourceX, sourceY, targetX, targetY, boxes],
  );
  return (
    <BaseEdge
      path={roundedPath(route.points)}
      markerStart={markerStart}
      markerEnd={markerEnd}
      interactionWidth={interactionWidth}
      label={label}
      labelX={route.label.x}
      labelY={route.label.y}
      labelStyle={labelStyle}
      labelBgStyle={labelBgStyle}
      labelBgBorderRadius={labelBgBorderRadius}
    />
  );
}
