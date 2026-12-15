import { toRaw } from 'vue'
import type { ChartOptions, Datasource, GraphData, GraphEdge, NormalizedNode } from './types'

const record = (value: unknown): value is Record<string, unknown> =>
  Object.prototype.toString.call(value) === '[object Object]'
const validId = (id: unknown) => typeof id === 'string' ? id.length > 0 : Number.isFinite(id)

export function graphSource(source: Datasource, nodeId: string, format: ChartOptions['dataFormat']) {
  if (format === 'tree') return
  if (format !== 'graph' && (!record(source) || !('nodes' in source && 'edges' in source) || 'children' in source ||
    (nodeId !== 'nodes' && nodeId !== 'edges' && nodeId in source))) return
  if (!record(source) || !Array.isArray(source.nodes) || !Array.isArray(source.edges)) throw new TypeError('Graph data requires nodes and edges arrays')
  return new GraphIndex(source as GraphData, nodeId)
}

/** Adjacency and topological order are independent of input order and of the visible subgraph. */
export class GraphIndex {
  readonly nodes = new Map<string, NormalizedNode>()
  readonly parents = new Map<string, NormalizedNode[]>()
  readonly edges: GraphEdge[]
  readonly order: NormalizedNode[] = []
  constructor(source: GraphData, nodeId: string) {
    const data = structuredClone(toRaw(source))
    for (const item of data.nodes) {
      if (!record(item) || !validId(item[nodeId])) throw new TypeError('Graph nodes require a nonempty string or finite numeric ID')
      if ('children' in item || 'parent_id' in item) throw new Error('Graph nodes use edges, not children or parent_id')
      const key = String(item[nodeId])
      if (this.nodes.has(key)) throw new Error(`Duplicate graph node ID: ${key}`)
      this.nodes.set(key, { key, data: item, parentKey: null, depth: 1, children: [] })
      this.parents.set(key, [])
    }
    this.edges = data.edges
    const pairs = new Set<string>()
    for (const edge of this.edges) {
      if (!record(edge) || !validId(edge.from) || !validId(edge.to) || (edge.kind !== undefined && typeof edge.kind !== 'string')) throw new TypeError('Invalid graph edge')
      const from = this.nodes.get(String(edge.from)), to = this.nodes.get(String(edge.to))
      if (!from || !to) throw new Error(`Unknown graph edge endpoint: ${edge.from} -> ${edge.to}`)
      const pair = JSON.stringify([from.key, to.key])
      if (pairs.has(pair)) throw new Error(`Duplicate graph edge: ${edge.from} -> ${edge.to}`)
      pairs.add(pair); from.children.push([to]); this.parents.get(to.key)!.push(from)
    }
    const remaining = new Map<string, number>()
    for (const node of this.nodes.values()) {
      const parents = this.parents.get(node.key)!
      if (!parents.length) this.order.push(node)
      if (parents.length === 1) node.parentKey = parents[0]!.key
      remaining.set(node.key, parents.length)
    }
    for (const parent of this.order) for (const [child] of parent.children) {
      const n = remaining.get(child!.key)! - 1
      remaining.set(child!.key, n)
      child!.depth = Math.max(child!.depth, parent.depth + 1)
      if (!n) this.order.push(child!)
    }
    if (this.order.length !== this.nodes.size) throw new Error('Graph contains a reporting cycle')
  }
  snapshot(): GraphData {
    return structuredClone({ nodes: [...this.nodes.values()].map(n => n.data as GraphData['nodes'][number]), edges: this.edges })
  }
  visible(collapsed: Set<string>) {
    const visible = new Set<string>()
    for (const node of this.order) if (!this.parents.get(node.key)!.length || this.parents.get(node.key)!.some(p => visible.has(p.key) && !collapsed.has(p.key))) visible.add(node.key)
    return visible
  }
}

export function validateGraphOptions(options: ChartOptions) {
  if ((options.direction && options.direction !== 't2b') || options.compact || options.verticalLevel || (options.draggable ?? options.drag) || options.sortableSiblings)
    throw new Error('Graph mode uses a top-down layout without tree drag or sibling sorting')
  if (options.edgeTypes !== undefined && (!record(options.edgeTypes) || Object.values(options.edgeTypes).some(style =>
    !record(style) || (style.label !== undefined && typeof style.label !== 'string') ||
    (style.lineStyle !== undefined && style.lineStyle !== 'solid' && style.lineStyle !== 'dashed'))))
    throw new TypeError('edgeTypes must map kinds to labels and/or solid or dashed line styles')
}
