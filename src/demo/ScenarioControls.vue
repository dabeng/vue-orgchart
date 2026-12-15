<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Datasource, GraphData, GraphEdge, OrgChartInstance, OrgNode, SiblingPosition } from '../components/public-api'

const props = defineProps<{ id: string; chart: OrgChartInstance | null; initial: Datasource; selected?: OrgNode | null; snapshot?: unknown }>()
const emit = defineEmits<{ replace: [data: Datasource] }>()
const batch = ref(1), lens = ref('service'), backups = ref(true), date = ref('2025-01-01'), matrix = ref(false), investor = ref('Atlas')
const name = ref('Taylor'), title = ref('Engineering lead'), note = ref(''), parts = ref(''), order = ref('')
let sequence = 0
const initialGraph = computed(() => props.initial as GraphData)
function project() {
  if (props.id === 'global-reporting') {
    const roster = props.initial as OrgNode[]
    const edges: GraphEdge[] = []
    for (const n of roster) {
      if (n.parent_id != null) edges.push({ from: n.parent_id, to: n.id!, kind: 'regional' })
      if (n.functional) edges.push({ from: String(n.functional), to: n.id!, kind: 'functional' })
    }
    emit('replace', matrix.value ? { nodes: roster.map(({ id, name }) => ({ id, name })), edges } : roster)
  } else {
    const { nodes, edges } = initialGraph.value
    if (props.id === 'service-coverage') emit('replace', { nodes, edges: edges.filter(e => backups.value || e.kind !== 'Backup').map(e => lens.value === 'service' ? e : { ...e, from: e.to, to: e.from }) })
    if (props.id === 'reorg-timeline') emit('replace', { nodes, edges: [...edges.filter(e => e.to !== 'Studio' || date.value < '2025-07-01'), ...(date.value >= '2025-04-01' ? [{ from: 'Design', to: 'Studio' }] : [])] })
  }
}
const ownership = computed(() => {
  if (props.id !== 'joint-ventures') return ''
  const paths: string[] = []
  let total = 0
  function visit(id: string, route: string[], percent: number) {
    if (id === 'Delta') { total += percent; paths.push(`${route.join(' → ')}: ${percent}%`); return }
    for (const edge of initialGraph.value.edges.filter(e => e.from === id)) visit(String(edge.to), [...route, String(edge.to)], percent * Number(edge.percent) / 100)
  }
  visit(investor.value, [investor.value], 100)
  return [...paths, `Total: ${total}%`].join('; ')
})
const responsibilities = computed(() => {
  props.snapshot
  const id = props.id === 'global-reporting' ? 'shanghai' : props.id === 'reorg-timeline' ? 'Studio' : props.selected?.id ?? 'lin'
  if (!props.chart || !['global-reporting','reorg-timeline','matrix-reporting'].includes(props.id)) return ''
  if (!props.chart.chart?.querySelector(`[data-node-key="${CSS.escape(String(id))}"]`)) return ''
  if (props.id === 'matrix-reporting') return props.chart.getEdges({ to: id }).map(e => `${props.chart!.getNode(e.from)?.getAttribute('aria-label')}: ${e.kind === 'project' ? 'Project delivery' : 'Professional development'}`).join('; ') || 'No incoming assignments'
  return props.chart.getParents(id).map(el => el.getAttribute('aria-label')).join(' and ')
})
function countParts() {
  if (!props.chart || props.id !== 'bicycle-parts') return
  const totals = new Map<string, number>()
  function visit(node: OrgNode, multiplier: number) {
    const total = Number(node.qty) * multiplier
    props.chart!.updateNode(node.id!, { quantity: `${total} total` })
    if (node.children) (node.children as OrgNode[]).forEach(n => visit(n, total))
    else totals.set(String(node.sku), (totals.get(String(node.sku)) ?? 0) + total)
  }
  visit(props.initial as OrgNode, batch.value)
  parts.value = [...totals].map(([sku, total]) => `${sku}: ${total}`).join(' · ')
}
watch([() => props.chart, batch], countParts, { immediate: true, flush: 'post' })
function readOrder() { const rows = props.chart?.getFlatDatasource(); order.value = Array.isArray(rows) ? rows.map(row => row.name).join(' → ') : '' }
function insert(position: SiblingPosition) {
  const nodes = [++sequence, ++sequence].map(n => ({ id: `team-${n}`, name: `Team ${n}` }))
  props.chart?.addSiblings('design', nodes, position)
  // The model snapshot is synchronous; newly inserted elements mount on the next tick.
  order.value = ((props.chart?.getHierarchy(true) as OrgNode)?.children as OrgNode[]).map(n => n.name).join(' → ')
}
function save() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(props.chart?.getHierarchy(true), null, 2)], { type: 'application/json' }))
  const link = document.createElement('a'); link.href = url; link.download = 'organization.json'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 0)
}
</script>
<template>
  <div class="scenario-controls">
    <template v-if="id === 'bicycle-parts'"><label>Batch <select v-model.number="batch"><option v-for="n in [1,5,20]" :key="n" :value="n">{{ n }} bicycles</option></select></label><output>{{ parts }}</output></template>
    <template v-if="id === 'service-coverage'"><label>View <select v-model="lens" @change="project"><option value="service">Service → teams</option><option value="team">Team → services</option></select></label><label><input v-model="backups" type="checkbox" @change="project" />Include backup assignments</label></template>
    <template v-if="id === 'global-reporting'"><label><input v-model="matrix" type="checkbox" @change="project" />Include functional reporting</label><output>Shanghai R&amp;D: {{ responsibilities }}</output></template>
    <template v-if="id === 'reorg-timeline'"><label>As of <select v-model="date" @change="project"><option v-for="d in ['2025-01-01','2025-04-01','2025-07-01']" :key="d">{{ d }}</option></select></label><output>Studio reports to {{ responsibilities }}</output></template>
    <template v-if="id === 'matrix-reporting'"><output>{{ selected?.name ?? 'Lin' }}: {{ responsibilities }}</output></template>
    <template v-if="id === 'joint-ventures'"><label>Investor <select v-model="investor"><option v-for="n in ['Atlas','Beacon','Harbor','Foundry']" :key="n">{{ n }}</option></select></label><output>{{ ownership }}</output></template>
    <template v-if="id === 'insert-siblings'"><button @click="insert('before')">Insert before Design</button><button @click="insert('after')">Insert after Design</button><output>{{ order }}</output></template>
    <template v-if="id === 'sort-siblings'"><button @click="readOrder">Show current export order</button><output>{{ order }}</output></template>
    <form v-if="id === 'update-node'" @submit.prevent="chart?.updateNode('lead', { name, title, note })"><label>Name <input v-model="name" required /></label><label>Job title <input v-model="title" /></label><label>Note <input v-model="note" /></label><button>Apply changes</button><button type="button" @click="save">Download JSON</button></form>
  </div>
</template>
