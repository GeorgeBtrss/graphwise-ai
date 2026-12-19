import {
  Background,
  Controls,
  ReactFlow,
  addEdge,
  type IsValidConnection,
  type Node,
  type OnEdgesChange,
  type OnNodesChange,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useGraphStore } from "../stores/graphStore";
import type { GraphNodeData } from "@graphwise/shared";
import { GraphNode } from "./GraphNode";

const nodeTypes = { default: GraphNode };

export function GraphCanvas({
  inspect,
}: {
  inspect: (id: string | null) => void;
}) {
  const nodes = useGraphStore((state) => state.nodes);
  const edges = useGraphStore((state) => state.edges);

  const isValidConnection: IsValidConnection = (connection) =>
    connection.source !== connection.target &&
    !useGraphStore
      .getState()
      .edges.some(
        (edge) =>
          (edge.source === connection.source &&
            edge.target === connection.target) ||
          (edge.source === connection.target &&
            edge.target === connection.source),
      );

  const onNodesChange: OnNodesChange<Node<GraphNodeData>> = (changes) => {
    const state = useGraphStore.getState();
    const nodes = changes.applyTo(state.nodes);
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
    <div className="h-full w-full">
      <ReactFlow
        nodeTypes={nodeTypes}
        onNodeClick={(_, node) => inspect(node.id)}
        onPaneClick={() => inspect(null)}
        nodes={nodes}
        edges={edges}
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
        onConnect={(connection) => {
          if (!isValidConnection(connection)) return;
          const state = useGraphStore.getState();
          state.edit({
            edges: addEdge(
              {
                id: crypto.randomUUID(),
                source: connection.source,
                target: connection.target,
              },
              state.edges,
            ),
          });
        }}
        forceColorMode="dark"
        fitView
      >
        <Background gap={22} size={1.3} color="#30425a" />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
