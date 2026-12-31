import { useCallback, useEffect, useRef, type RefObject } from "react";
import type { Edge, Node, ReactFlowInstance } from "@xyflow/react";

// Measure the painted diagram, including portals and zero-width vertical paths.
// Exclude the wider invisible pointer targets and the viewport itself.
function diagramBounds(container: HTMLElement, zoom: number) {
  const origin = container
    .querySelector(".react-flow__viewport")
    ?.getBoundingClientRect();
  if (!origin) return;
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity;
  for (const item of container.querySelectorAll(
    ".react-flow__node, .react-flow__edge-path, .edge-caption",
  )) {
    const rect = item.getBoundingClientRect();
    if (!rect.width && !rect.height) continue;
    left = Math.min(left, rect.left);
    top = Math.min(top, rect.top);
    right = Math.max(right, rect.right);
    bottom = Math.max(bottom, rect.bottom);
  }
  if (!Number.isFinite(left)) return;
  // Leave space for arrowheads and handles in graph coordinates.
  return {
    x: (left - origin.left) / zoom - 10,
    y: (top - origin.top) / zoom - 10,
    width: (right - left) / zoom + 20,
    height: (bottom - top) / zoom + 20,
  };
}

export function useDiagramFit<N extends Node>(
  canvas: RefObject<HTMLDivElement | null>,
  flow: RefObject<ReactFlowInstance<N> | null>,
  nodes: N[],
  edges: Edge[],
) {
  const automatic = useRef(true);
  const manual = useCallback(() => {
    automatic.current = false;
  }, []);
  const fit = useCallback(() => {
    const api = flow.current,
      container = canvas.current;
    if (!api || !container) return;
    const bounds = diagramBounds(container, api.getZoom());
    if (bounds) void api.fitBounds(bounds, { padding: 16 });
  }, [canvas, flow]);

  useEffect(() => {
    const container = canvas.current;
    if (
      !container ||
      !edges.length ||
      nodes.some((n) => n.dragging || !n.measured?.width || !n.measured.height)
    )
      return;
    // Wait for React Flow to update handles and the caption portal after layout.
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      if (automatic.current)
        frame = requestAnimationFrame(() => {
          if (automatic.current) fit();
        });
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(container);
    schedule();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [canvas, nodes, edges, fit]);

  return {
    manual,
    fitAll: () => {
      automatic.current = true;
      fit();
    },
  };
}
