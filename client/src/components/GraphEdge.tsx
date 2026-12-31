import { createContext, useContext, useMemo, useState } from "react";
import { BaseEdge, EdgeLabelRenderer, type EdgeProps } from "@xyflow/react";
import type { bounds } from "../lib/nodePlacement";
import { roundedPath, routeEdge } from "../lib/edgeRouting";

export const Obstacles = createContext<ReturnType<typeof bounds>[]>([]);

export function GraphEdge({
  data,
  sourceX,
  sourceY,
  targetX,
  targetY,
  markerStart,
  markerEnd,
  interactionWidth,
  label,
  selected,
}: EdgeProps) {
  const [hovered, setHovered] = useState(false);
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
    <>
      <BaseEdge
        className={hovered ? "caption-hovered" : undefined}
        path={roundedPath(route.points)}
        markerStart={markerStart}
        markerEnd={markerEnd}
        interactionWidth={interactionWidth}
      />
      {/* Portal clicks still bubble through the owning React Flow edge, which
        handles selection and opens the inspector for that edge's ID. */}
      {typeof label === "string" && label && (
        <EdgeLabelRenderer>
          <button
            type="button"
            className={
              "edge-caption nodrag nopan" + (data?.muted ? " search-muted" : "")
            }
            aria-label={label}
            title={label}
            aria-pressed={!!selected}
            style={{
              transform: `translate(${route.label.x}px, ${route.label.y}px) translate(-50%, -50%)`,
            }}
            onPointerEnter={() => setHovered(true)}
            onPointerLeave={() => setHovered(false)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ")
                event.stopPropagation();
            }}
          >
            {caption}
          </button>
        </EdgeLabelRenderer>
      )}
    </>
  );
}
