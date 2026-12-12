import {
  Background,
  ReactFlow,
  addEdge,
  type Node,
  type OnEdgesChange,
  type OnNodesChange,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useGraphStore } from "../stores/graphStore";

export function GraphCanvas() {
  const nodes = useGraphStore((state) => state.nodes);
  const edges = useGraphStore((state) => state.edges);

  const onNodesChange: OnNodesChange<Node<{ label: string }>> = (changes) => {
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
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={(connection) => {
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
        <Background />
      </ReactFlow>
    </div>
  );
}
