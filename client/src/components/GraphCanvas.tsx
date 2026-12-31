import {
  Background,
  Controls,
  ControlButton,
  ReactFlow,
  MarkerType,
  type IsValidConnection,
  type Node,
  type OnEdgesChange,
  type OnNodesChange,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { canConnect, useGraphStore } from "../stores/graphStore";
import type { GraphNodeData } from "@graphwise/shared";
import { GraphNode } from "./GraphNode";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { ReactFlowInstance } from "@xyflow/react";
import { bounds, displayNodes, dragContacts } from "../lib/nodePlacement";
import { GraphEdge, Obstacles } from "./GraphEdge";
import { useDiagramFit } from "./useDiagramFit";

const nodeTypes = { default: GraphNode };
const edgeTypes = { routed: GraphEdge };
const arrow = { type: MarkerType.ArrowClosed, color: "#7e9ebb" };
const edgeOptions = {
  type: "routed",
  interactionWidth: 28,
};

export function GraphCanvas({
  matches,
  destination,
  inspect,
  inspectEdge,
  pendingNode,
}: {
  matches: ReadonlySet<string> | null;
  destination: { id: string } | null;
  inspect: (id: string | null) => void;
  inspectEdge: (id: string) => void;
  pendingNode: RefObject<string | null>;
}) {
  const nodes = useGraphStore((state) => state.nodes);
  const [contacts, setContacts] = useState<ReturnType<typeof dragContacts>>();
  const visibleNodes = useMemo(
    () => displayNodes(nodes, contacts),
    [nodes, contacts],
  );
  const obstacles = useMemo(() => visibleNodes.map(bounds), [visibleNodes]);
  const styledNodes = useMemo(
    () =>
      matches
        ? visibleNodes.map((node) => ({
            ...node,
            className: matches.has(node.id) ? "search-match" : "search-muted",
          }))
        : visibleNodes,
    [matches, visibleNodes],
  );
  const canvas = useRef<HTMLDivElement>(null);
  const flow = useRef<ReactFlowInstance<Node<GraphNodeData>> | null>(null);
  const edges = useGraphStore((state) => state.edges);
  const { manual, fitAll } = useDiagramFit(canvas, flow, visibleNodes, edges);
  useEffect(() => {
    if (!destination) return;
    // Closing the inspector changes the available canvas width.
    manual();
    const frame = requestAnimationFrame(() => {
      const api = flow.current;
      const container = canvas.current;
      const node = api?.getNode(destination.id);
      if (!api || !container || !node) return;
      const box = bounds(node);
      const zoom = Math.min(
        1.3,
        (container.clientWidth - 40) / (box.right - box.x),
        (container.clientHeight - 48) / (box.bottom - box.y),
      );
      // React Flow may still have the inspector-open width until ResizeObserver runs.
      void api.setViewport({
        x: (container.clientWidth - (box.x + box.right) * zoom) / 2,
        y: (container.clientHeight - (box.y + box.bottom) * zoom) / 2,
        zoom,
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [destination, manual]);
  useEffect(() => {
    const node = visibleNodes.find((n) => n.id === pendingNode.current);
    const api = flow.current;
    const container = canvas.current;
    if (!node?.measured?.width || !node.measured.height || !api || !container)
      return;
    pendingNode.current = null;
    const { x, y, zoom } = api.getViewport();
    const left = x + node.position.x * zoom;
    const top = y + node.position.y * zoom;
    const right = left + node.measured.width * zoom;
    const bottom = top + node.measured.height * zoom;
    const { clientWidth: width, clientHeight: height } = container;
    if (left >= 0 && top >= 0 && right <= width && bottom <= height) return;
    // Pan only as far as necessary. Fit small graphs so undo leaves the
    // previous nodes accessible without zooming out large diagrams.
    const bounds = api.getNodesBounds(visibleNodes);
    if (
      bounds.width * zoom <= width * 1.5 &&
      bounds.height * zoom <= height * 1.5
    ) {
      void api.fitView({ maxZoom: zoom });
    } else {
      void api.setViewport({
        x: x + Math.max(16 - left, Math.min(0, width - right - 16)),
        y: y + Math.max(16 - top, Math.min(0, height - bottom - 16)),
        zoom,
      });
    }
  }, [visibleNodes, pendingNode]);
  const visibleEdges = useMemo(() => {
    const byId = new Map(visibleNodes.map((n) => [n.id, n]));
    return edges.map((stored) => {
      const edge =
        matches && !matches.has(stored.source) && !matches.has(stored.target)
          ? { ...stored, className: "search-muted", data: { muted: true } }
          : stored;
      const from = byId.get(edge.source);
      const to = byId.get(edge.target);
      if (!from || !to) return edge;
      const ariaLabel =
        from.data.label +
        " to " +
        to.data.label +
        (typeof edge.label === "string" && edge.label ? ": " + edge.label : "");
      // Handles are fixed bottom-to-top. Draw upward connections along the
      // same path with a start marker, retaining logical direction in history.
      return from.position.y > to.position.y
        ? {
            ...edge,
            ariaLabel,
            source: edge.target,
            target: edge.source,
            markerStart: arrow,
          }
        : { ...edge, ariaLabel, markerEnd: arrow };
    });
  }, [edges, visibleNodes, matches]);

  const isValidConnection: IsValidConnection = ({ source, target }) =>
    canConnect(useGraphStore.getState(), source, target);

  const onNodesChange: OnNodesChange<Node<GraphNodeData>> = (changes) => {
    const state = useGraphStore.getState();
    const nodes = changes.applyTo(state.nodes);
    if (nodes.some((n) => n.dragging))
      setContacts((previous) => dragContacts(nodes, previous));
    else setContacts(undefined);
    const edges = state.edges.filter(
      (edge) =>
        nodes.some((node) => node.id === edge.source) &&
        nodes.some((node) => node.id === edge.target),
    );
    if (
      changes
        .toArray()
        .some(
          (change) => change.type !== "select" && change.type !== "dimensions",
        )
    )
      state.edit({ nodes, edges });
    else useGraphStore.setState({ nodes });
  };

  const onEdgesChange: OnEdgesChange = (changes) => {
    const state = useGraphStore.getState();
    const edges = changes.applyTo(state.edges);
    if (changes.toArray().some((change) => change.type !== "select"))
      state.edit({ edges });
    else useGraphStore.setState({ edges });
  };

  return (
    <div ref={canvas} className="h-full w-full">
      <Obstacles value={obstacles}>
        <ReactFlow
          edgeTypes={edgeTypes}
          elevateEdgesOnSelect={false}
          onInit={(api) => {
            flow.current = api;
          }}
          nodeTypes={nodeTypes}
          defaultEdgeOptions={edgeOptions}
          onEdgeClick={(_, edge) => inspectEdge(edge.id)}
          onNodeClick={(_, node) => inspect(node.id)}
          onPaneClick={() => inspect(null)}
          nodes={styledNodes}
          edges={visibleEdges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onNodeDragStart={() => useGraphStore.getState().beginGroup()}
          onNodeDragStop={() => useGraphStore.getState().endGroup()}
          onSelectionDragStart={() => useGraphStore.getState().beginGroup()}
          onSelectionDragStop={() => useGraphStore.getState().endGroup()}
          onBeforeDelete={() => {
            useGraphStore.getState().beginGroup();
            return Promise.resolve(true);
          }}
          onDelete={() => useGraphStore.getState().endGroup()}
          isValidConnection={isValidConnection}
          onConnect={({ source, target }) => {
            useGraphStore.getState().connect(source, target);
          }}
          forceColorMode="dark"
          fitView
          minZoom={0.05}
          onMoveStart={(event) => {
            if (event) manual();
          }}
        >
          <Background gap={22} size={1.3} color="#30425a" />
          <Controls
            showInteractive={false}
            showFitView={false}
            onZoomIn={manual}
            onZoomOut={manual}
          >
            <ControlButton
              aria-label="Fit View"
              title="Fit View"
              onClick={fitAll}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M3 9V3H9 M15 3H21V9 M21 15V21H15 M9 21H3V15"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                />
              </svg>
            </ControlButton>
          </Controls>
        </ReactFlow>
      </Obstacles>
    </div>
  );
}
