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
  const chars = typeof label === "string" ? Array.from(label) : [];
  const caption = chars.length > 16 ? chars.slice(0, 15).join("") + "…" : label;
  const width = chars.length ? Math.min(chars.length, 16) * 9 + 18 : 0;
  const route = useMemo(
    () =>
      routeEdge(
        { x: sourceX, y: sourceY },
        { x: targetX, y: targetY },
        boxes,
        width,
      ),
    [sourceX, sourceY, targetX, targetY, boxes, width],
  );
  return (
    <BaseEdge
      path={roundedPath(route.points)}
      markerStart={markerStart}
      markerEnd={markerEnd}
      interactionWidth={interactionWidth}
      label={caption}
      labelBgPadding={[8, 7]}
      labelX={route.label.x}
      labelY={route.label.y}
      labelStyle={labelStyle}
      labelBgStyle={labelBgStyle}
      labelBgBorderRadius={labelBgBorderRadius}
    />
  );
}
