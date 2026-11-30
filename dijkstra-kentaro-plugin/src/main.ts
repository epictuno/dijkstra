import { computed, defineComponent, h, type App, type CSSProperties } from 'vue';

export type KentaroPluginMetadata = {
  id: string;
  name: string;
  componentName: string;
  supportedOperations: string[];
};
type DijkstraOutput = {
  source: string;
  distances: Record<string, number | null>;
  paths: Record<string, string[] | null>;
};
type ParsedOutput =
  | { ok: true; value: DijkstraOutput }
  | { ok: false; error: string };
export const metadata: KentaroPluginMetadata = {
  id: 'dijkstra-visualizer',
  name: 'Dijkstra Visualizer',
  componentName: 'dijkstra-output-visualizer',
  supportedOperations: ['dijkstra'],
};

const cardStyle: CSSProperties = {
  border: '1px solid #d7dce2',
  borderRadius: '12px',
  padding: '16px',
  background: '#ffffff',
  color: '#1f2937',
  fontFamily: 'Arial, Helvetica, sans-serif',
};

const headerStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'baseline',
  justifyContent: 'space-between',
  gap: '12px',
  marginBottom: '16px',
  flexWrap: 'wrap',
};

const tableStyle: CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse',
};

const cellStyle: CSSProperties = {
  borderBottom: '1px solid #e5e7eb',
  padding: '10px 12px',
  textAlign: 'left',
  verticalAlign: 'top',
};

const mutedStyle: CSSProperties = {
  color: '#6b7280',
  fontSize: '0.875rem',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseDijkstraOutput(content: string): ParsedOutput {
  try {
    const parsed: unknown = JSON.parse(content);
    if (!isRecord(parsed)) {
      return { ok: false, error: 'The task output must be a JSON object.' };
    }

    const { source, distances, paths } = parsed;
    if (typeof source !== 'string' || !isRecord(distances) || !isRecord(paths)) {
      return {
        ok: false,
        error: 'Expected Dijkstra output with source, distances and paths fields.',
      };
    }

    const normalizedDistances: Record<string, number | null> = {};
    const normalizedPaths: Record<string, string[] | null> = {};

    for (const [node, distance] of Object.entries(distances)) {
      if (distance !== null && (typeof distance !== 'number' || !Number.isFinite(distance))) {
        return { ok: false, error: `Invalid distance for node '${node}'.` };
      }
      normalizedDistances[node] = distance;
    }

    for (const [node, path] of Object.entries(paths)) {
      if (path === null) {
        normalizedPaths[node] = null;
        continue;
      }
      if (!Array.isArray(path) || path.some(item => typeof item !== 'string')) {
        return { ok: false, error: `Invalid path for node '${node}'.` };
      }
      normalizedPaths[node] = path as string[];
    }

    return {
      ok: true,
      value: {
        source,
        distances: normalizedDistances,
        paths: normalizedPaths,
      },
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

const DijkstraOutputVisualizer = defineComponent({
  name: 'DijkstraOutputVisualizer',
  props: {
    content: {
      type: String,
      required: true,
    },
    taskId: {
      type: String,
      required: true,
    },
    operationName: {
      type: String,
      required: true,
    },
  },
  setup(props: { content: string; taskId: string; operationName: string }) {
    const parsed = computed(() => parseDijkstraOutput(props.content));

    return () => {
      const result = parsed.value;
      if (!result.ok) {
        return h('section', { style: cardStyle }, [
          h('h3', { style: { margin: '0 0 8px' } }, 'Dijkstra output'),
          h('p', { style: { ...mutedStyle, margin: '0 0 12px' } }, `Could not parse output: ${result.error}`),
          h('pre', {
            style: {
              margin: 0,
              padding: '12px',
              overflow: 'auto',
              borderRadius: '8px',
              background: '#f6f8fa',
              whiteSpace: 'pre-wrap',
            },
          }, props.content),
        ]);
      }

      const output = result.value;
      const nodes = Object.keys(output.distances).sort((left, right) => left.localeCompare(right));

      return h('section', { style: cardStyle }, [
        h('div', { style: headerStyle }, [
          h('div', [
            h('h3', { style: { margin: 0 } }, 'Dijkstra shortest paths'),
            h('div', { style: { ...mutedStyle, marginTop: '4px' } }, `Source node: ${output.source}`),
          ]),
          h('div', { style: mutedStyle }, `Task: ${props.taskId}`),
        ]),
        h('div', { style: { overflowX: 'auto' } }, [
          h('table', { style: tableStyle }, [
            h('thead', [
              h('tr', [
                h('th', { style: cellStyle }, 'Node'),
                h('th', { style: cellStyle }, 'Distance'),
                h('th', { style: cellStyle }, 'Shortest path'),
              ]),
            ]),
            h('tbody', nodes.map(node => {
              const distance = output.distances[node];
              const path = output.paths[node];
              return h('tr', { key: node }, [
                h('td', { style: { ...cellStyle, fontWeight: 600 } }, node),
                h('td', { style: cellStyle }, distance === null ? 'Unreachable' : String(distance)),
                h('td', { style: cellStyle }, path === null ? '—' : path.join(' → ')),
              ]);
            })),
          ]),
        ]),
        h('div', { style: { ...mutedStyle, marginTop: '12px' } }, `Operation: ${props.operationName}`),
      ]);
    };
  },
});

const plugin = {
  metadata,
  install(app: App) {
    app.component(metadata.componentName, DijkstraOutputVisualizer);
  },
};

export default plugin;
