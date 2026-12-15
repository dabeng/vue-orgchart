import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, shallowRef, toRaw, watch } from 'vue'
import { ChartModel, cloneData } from './tree'
import { layoutChart, type Layout } from './layout'
import { layoutGraph } from './graph-layout'
import { validateGraphOptions } from './graph'
import { resolveOptions, visibleDepth } from './options'
import { captureChart, exportPDF, exportPNG } from './export'
import type { ChartEvent, ChartOptions, Datasource, GraphEdge, NodeId, NodePatch, NodeRef, NormalizedNode, OrgNode, Relation, SiblingPosition } from './types'

export function useChart(props: ChartOptions, emit: (event: ChartEvent, ...args: unknown[]) => void) {
  const overrides = shallowRef<ChartOptions>({})
  const options = computed(() => resolveOptions({ ...props, ...overrides.value, icons: { ...props.icons, ...overrides.value.icons } }))
  function makeModel(source: Datasource, settings = options.value) {
    const m = new ChartModel(source, settings.nodeId, settings.dataFormat)
    if (m.graph) validateGraphOptions(settings)
    return m
  }
  const model = shallowRef(makeModel(props.data ?? props.datasource ?? null))
  const revision = ref(0)
  const host = ref<HTMLElement | null>(null); const chart = ref<HTMLElement | null>(null)
  const disposed = ref(false); const selected = ref<string | null>(null)
  const graphActive = ref<string | null>(null), keyboardActive = ref<string | null>(null)
  const legendHeight = ref(28)
  const collapsed = reactive(new Set<string>()); const hiddenBranches = reactive(new Set<string>()); const hiddenNodes = reactive(new Set<string>())
  const zeroHidden = ref(false); const keyword = ref('')
  const sizes = shallowRef(new Map<string, { width: number; height: number }>())
  const elements = new Map<string, HTMLElement>()
  const viewport = reactive({ x: 0, y: 0, scale: 1 })
  const dimensions = reactive({ width: 0, height: 0, scrollLeft: 0, scrollTop: 0 })
  const exporting = ref(false); const loading = reactive(new Set<string>()); const requests = new Map<string, AbortController>()
  let lastPublished: Datasource = null
  let initialPosition = true
  const dragging = ref<string | null>(null); const dropTarget = ref<string | null>(null); const panning = ref(false)
  const dropMarker = ref<string>(), dropPosition = ref<SiblingPosition>()
  const relating = ref(false)
  const instantCompact = ref(false)
  let compactFrame: number | undefined
  type RelationMotion = 'children' | 'parent' | 'left' | 'right'
  const relationMotions = shallowRef(new Map<string, RelationMotion>())
  const leavingRelations = shallowRef<{ layout: Layout; anchor: string; keys: Set<string>; preserveAnchor: boolean } | null>(null)
  let relationRevision = 0
  const allNodes = computed(() => {
    revision.value
    if (model.value.graph) return model.value.graph.order
    const ordered: NormalizedNode[] = []
    for (const root of model.value.roots.flat()) visitBranch(root, n => ordered.push(n))
    return ordered
  })
  const graphVisible = computed(() => model.value.graph?.visible(collapsed))
  const graphKinds = computed(() => [...new Set(model.value.graph?.edges.flatMap(edge => edge.kind === undefined ? [] : [edge.kind]))])
  const graphNeighborhood = computed(() => {
    const active = model.value.nodes.get(graphActive.value ?? '')
    return model.value.graph && active && nodeVisible(active) ? new Set([active, ...model.value.related(active, 'parent'), ...model.value.children(active)].map(n => n.key)) : null
  })
  const retained = computed(() => {
    const result = new Set<string>()
    if (keyword.value) for (const node of allNodes.value) if (Object.values(node.data).some(value => typeof value === 'string' && value.toLowerCase().includes(keyword.value.toLowerCase()))) {
      result.add(node.key)
      for (const ancestor of model.value.ancestors(node)) result.add(ancestor.key)
      if (!model.value.graph) for (const member of model.value.groups(node).find(group => group.includes(node)) ?? []) result.add(member.key)
    }
    return result
  })
  function branchVisible(node: NormalizedNode): boolean {
    if (disposed.value || zeroHidden.value) return false
    if (keyword.value) return retained.value.has(node.key)
    if (graphVisible.value) return graphVisible.value.has(node.key)
    return !hiddenBranches.has(node.key) && model.value.ancestors(node).every(parent => !hiddenBranches.has(parent.key) && !collapsed.has(parent.key))
  }
  function nodeVisible(node: NormalizedNode) { return branchVisible(node) && (!!keyword.value || !hiddenNodes.has(node.key)) }
  function expanded(node: NormalizedNode) { return branchVisible(node) && (!!keyword.value || !collapsed.has(node.key)) }
  const targetLayout = computed(() => {
    revision.value
    if (!model.value.graph) return layoutChart(model.value, options.value, nodeVisible, expanded, sizes.value)
    validateGraphOptions(options.value)
    const layout = layoutGraph(model.value.graph, nodeVisible, expanded, sizes.value)
    if (graphKinds.value.length) layout.height += legendHeight.value
    return layout
  })
  const tabStop = computed(() => keyboardActive.value && targetLayout.value.boxes.has(keyboardActive.value) ? keyboardActive.value : targetLayout.value.boxes.keys().next().value)
  const renderedNodes = computed(() => {
    if (!model.value.graph) return allNodes.value
    const keys = new Set([...targetLayout.value.boxes.keys(), ...model.value.nodes.keys()])
    return [...keys].map(key => model.value.nodes.get(key)!)
  })
  const layout = computed(() => {
    const target = targetLayout.value; const leaving = leavingRelations.value
    if (!leaving) return target
    const links = new Set(target.links.map(link => link.key))
    return { ...leaving.layout, boxes: new Map([...leaving.layout.boxes].filter(([key]) => target.boxes.has(key))), links: leaving.layout.links.filter(link => links.has(link.key)) }
  })
  const horizontalOffset = computed(() => Math.max(0, (dimensions.width - layout.value.width * viewport.scale) / 2))
  const transform = computed(() => `translate(${horizontalOffset.value + viewport.x}px, ${viewport.y}px) scale(${viewport.scale})`)
  const minimapViewport = computed(() => ({ x: Math.max(0, (dimensions.scrollLeft - horizontalOffset.value - viewport.x) / viewport.scale), y: Math.max(0, (dimensions.scrollTop - viewport.y) / viewport.scale), width: Math.min(layout.value.width, dimensions.width / viewport.scale), height: Math.min(layout.value.height, dimensions.height / viewport.scale) }))
  let observer: ResizeObserver | undefined; let frame: number | undefined; let touchTimer: ReturnType<typeof setTimeout> | undefined
  const pointers = new Map<number, { x: number; y: number }>()
  let gesture: { x: number; y: number; originX: number; originY: number } | null = null
  let pinchDistance = 0
  let suppressBackgroundClick = false
  let mapGesture: { x: number; y: number; originX: number; originY: number; ratio: number } | null = null
  function clearCompactUpdate() {
    if (compactFrame != null) cancelAnimationFrame(compactFrame)
    compactFrame = undefined; instantCompact.value = false
  }
  function cancelRelationTransition() { clearCompactUpdate(); relationRevision++; leavingRelations.value = null; relationMotions.value = new Map(); relating.value = false }
  function initializeVisibility() {
    cancelRelationTransition()
    collapsed.clear(); hiddenBranches.clear(); hiddenNodes.clear(); keyword.value = ''
    const depth = visibleDepth(options.value.visibleLevel); zeroHidden.value = depth === 0
    for (const node of allNodes.value) if (node.data.collapsed || node.depth >= depth || node.children.some(group => group.some(child => child.data.className?.split(' ').includes('slide-up')))) collapsed.add(node.key)
  }
  initializeVisibility()
  function element(reference: NodeRef) { return elements.get(model.value.resolve(reference).key) ?? null }
  function foreign(reference: NodeRef) { return typeof HTMLElement !== 'undefined' && reference instanceof HTMLElement && elements.get(reference.dataset.nodeKey ?? '') !== reference }
  function relatedElements(reference: NodeRef, relation: Relation) { return foreign(reference) ? [] : model.value.related(model.value.resolve(reference), relation).map(node => element(node.key)).filter((node): node is HTMLElement => !!node) }
  function getParents(reference: NodeRef) { return relatedElements(reference, 'parent') }
  function getParent(reference: NodeRef) { const parents = getParents(reference); return parents.length === 1 ? parents[0]! : null }
  function getChildren(reference: NodeRef) { return relatedElements(reference, 'children') }
  function getSiblings(reference: NodeRef) { return relatedElements(reference, 'siblings') }
  function getRelatedNodes(reference: NodeRef, relation: Relation) { return relation === 'parent' ? getParent(reference) : relatedElements(reference, relation) }
  function getNodeState(reference: NodeRef, relation?: Relation | 'self') {
    if (foreign(reference)) return { exist: false, visible: false }
    const node = model.value.resolve(reference); const nodes = relation && relation !== 'self' ? model.value.related(node, relation) : [node]
    return { exist: nodes.length > 0, visible: nodes.some(nodeVisible) }
  }
  function owner(node: NormalizedNode) { return model.value.graph || node.children.length ? node : (model.value.groups(node).find(group => group.includes(node))?.find(member => member.children.length) ?? node) }
  function childrenExpanded(node: NormalizedNode) { return model.value.graph ? !collapsed.has(node.key) : getNodeState(node.key, 'children').visible }
  function visibilityEvent(node: NormalizedNode, relation: Relation, visible: boolean) {
    const detail = { node: cloneData(node.data), relation }; emit(visible ? 'show' : 'hide', detail)
    chart.value?.dispatchEvent(new CustomEvent(`${visible ? 'show' : 'hide'}-${relation}.orgchart`, { detail }))
  }
  function keepAnchorInView(container: HTMLElement, before: DOMRect, after: DOMRect) {
    const bounds = container.getBoundingClientRect()
    const left = bounds.left + container.clientLeft; const right = left + container.clientWidth
    const top = bounds.top + container.clientTop; const bottom = top + container.clientHeight
    if (before.right <= left || before.left >= right || before.bottom <= top || before.top >= bottom) return

    if (after.right <= left || after.left >= right) {
      const scrollLeft = container.scrollLeft
      const delta = (after.left + after.right - left - right) / 2
      container.scrollLeft += delta
      const moved = container.scrollLeft - scrollLeft
      if (after.right - moved <= left || after.left - moved >= right) viewport.x -= delta - moved
    }
    if (after.bottom <= top || after.top >= bottom) {
      const scrollTop = container.scrollTop
      const delta = (after.top + after.bottom - top - bottom) / 2
      container.scrollTop += delta
      const moved = container.scrollTop - scrollTop
      if (after.bottom - moved <= top || after.top - moved >= bottom) viewport.y -= delta - moved
    }
  }
  function reflowRelations(previous: Layout, anchor: string, preserveAnchor: boolean) {
    const before = model.value.nodes.has(anchor) ? element(anchor)?.getBoundingClientRect() : undefined; const previousBox = previous.boxes.get(anchor)
    const previousOffset = Math.max(0, (dimensions.width - previous.width * viewport.scale) / 2)
    leavingRelations.value = null
    const box = layout.value.boxes.get(anchor)
    if (preserveAnchor && previousBox && box) { viewport.x += previousOffset - horizontalOffset.value + (previousBox.x - box.x) * viewport.scale; viewport.y += (previousBox.y - box.y) * viewport.scale }
    const version = ++relationRevision
    nextTick(() => {
      if (version !== relationRevision || disposed.value) return
      const after = model.value.nodes.has(anchor) ? element(anchor)?.getBoundingClientRect() : undefined
      const container = host.value
      if (container?.clientWidth && before && after && box) {
        if (preserveAnchor) { viewport.x += before.x - after.x; viewport.y += before.y - after.y }
        else keepAnchorInView(container, before, after)
      }
      nextTick(() => { if (version === relationRevision) { relating.value = false; updateMinimap() } })
    })
  }
  function changeRelations(anchor: string, change: () => void, motions = new Map<string, RelationMotion>(), preserveAnchor = false) {
    clearCompactUpdate()
    const previous = leavingRelations.value?.layout ?? layout.value
    relationMotions.value = new Map([...relationMotions.value, ...motions])
    relating.value = true; relationRevision++
    leavingRelations.value = { layout: previous, anchor, keys: new Set(), preserveAnchor }
    change()
    const keys = new Set([...previous.boxes.keys()].filter(key => !targetLayout.value.boxes.has(key)))
    if (keys.size && host.value?.isConnected && host.value.clientWidth && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) leavingRelations.value = { layout: previous, anchor, keys, preserveAnchor }
    else reflowRelations(previous, anchor, preserveAnchor)
  }
  function relationTransitionEnd(key: string) {
    const leaving = leavingRelations.value
    if (leaving?.keys.delete(key) && !leaving.keys.size) reflowRelations(leaving.layout, leaving.anchor, leaving.preserveAnchor)
  }
  function visitBranch(node: NormalizedNode, visit: (member: NormalizedNode) => void) {
    visit(node)
    for (const group of node.children) for (const child of group) visitBranch(child, visit)
  }
  function childMotions(node: NormalizedNode) {
    const motions = new Map<string, RelationMotion>()
    for (const group of node.children) for (const child of group) visitBranch(child, member => motions.set(member.key, 'children'))
    return motions
  }
  function changeChildRelations(node: NormalizedNode, change: () => void) {
    if (targetLayout.value.modes.get(node.key) !== 'compact') {
      changeRelations(node.key, change, childMotions(node), true)
      return
    }
    cancelRelationTransition()
    instantCompact.value = true
    change()
    compactFrame = requestAnimationFrame(() => { compactFrame = requestAnimationFrame(clearCompactUpdate) })
  }
  function siblingMotions(node: NormalizedNode, direction?: 'left' | 'right') {
    const motions = new Map<string, RelationMotion>()
    for (const side of ['left', 'right'] as const) if (!direction || side === direction) for (const member of siblingGroups(node, side).flat()) visitBranch(member, descendant => motions.set(descendant.key, side))
    return motions
  }
  function hideChildren(reference: NodeRef) {
    if (model.value.graph) {
      if (foreign(reference)) return
      const n = model.value.resolve(reference); collapsed.add(n.key)
      if (selected.value && !graphVisible.value?.has(selected.value)) selected.value = n.key
      visibilityEvent(n, 'children', false); return
    }
    const node = owner(model.value.resolve(reference)); changeChildRelations(node, () => {
      visitBranch(node, descendant => { if (descendant.children.length) collapsed.add(descendant.key) })
      collapsed.add(node.key)
    })
    if (selected.value && model.value.ancestors(model.value.resolve(selected.value)).includes(node)) { selected.value = node.key; element(node.key)?.focus() }
    visibilityEvent(node, 'children', false)
  }
  function showChildren(reference: NodeRef) {
    if (model.value.graph && foreign(reference)) return
    const node = owner(model.value.resolve(reference))
    if (model.value.graph) collapsed.delete(node.key)
    else changeChildRelations(node, () => {
      collapsed.delete(node.key); zeroHidden.value = false
      model.value.children(node).forEach(child => hiddenBranches.delete(child.key))
    })
    visibilityEvent(node, 'children', true)
  }
  function siblingGroups(node: NormalizedNode, direction?: 'left' | 'right') {
    if (model.value.graph) return []
    const groups = model.value.groups(node); const index = groups.findIndex(group => group.includes(node))
    return groups.filter((_, groupIndex) => direction === 'left' ? groupIndex < index : direction === 'right' ? groupIndex > index : groupIndex !== index)
  }
  function collapseSibling(member: NormalizedNode) {
    hiddenBranches.add(member.key)
    visitBranch(member, descendant => { if (descendant.children.length) collapsed.add(descendant.key) })
  }
  function hideSiblings(reference: NodeRef, direction?: 'left' | 'right') { model.value.requireTree(); const node = model.value.resolve(reference); changeRelations(node.key, () => siblingGroups(node, direction).flat().forEach(collapseSibling), siblingMotions(node, direction)); visibilityEvent(node, 'siblings', false) }
  function showSiblings(reference: NodeRef, direction?: 'left' | 'right') {
    model.value.requireTree()
    const node = model.value.resolve(reference)
    const parent = model.value.parent(node)
    const motions = siblingMotions(node, direction)
    const parents = parent ? model.value.groups(parent).find(group => group.includes(parent)) ?? [parent] : []
    parents.forEach(member => motions.set(member.key, 'parent'))
    changeRelations(node.key, () => {
      siblingGroups(node, direction).flat().forEach(member => hiddenBranches.delete(member.key))
      parents.forEach(member => hiddenNodes.delete(member.key))
    }, motions)
    visibilityEvent(node, 'siblings', true)
  }
  function hideParent(reference: NodeRef) {
    model.value.requireTree()
    const selectedNode = model.value.resolve(reference)
    const motions = new Map<string, RelationMotion>()
    let node = selectedNode
    while (node.parentKey != null) {
      for (const [key, motion] of siblingMotions(node)) motions.set(key, motion)
      node = model.value.parent(node)!
      for (const member of model.value.groups(node).find(group => group.includes(node)) ?? [node]) motions.set(member.key, 'parent')
    }
    changeRelations(selectedNode.key, () => {
      node = selectedNode
      while (node.parentKey != null) {
        siblingGroups(node).flat().forEach(collapseSibling); node = model.value.parent(node)!
        for (const member of model.value.groups(node).find(group => group.includes(node)) ?? [node]) hiddenNodes.add(member.key)
        collapsed.delete(node.key)
      }
    }, motions)
    visibilityEvent(selectedNode, 'parent', false)
  }
  function showParent(reference: NodeRef) {
    model.value.requireTree()
    const node = model.value.resolve(reference); const parent = model.value.parent(node)
    const parents = parent ? model.value.groups(parent).find(group => group.includes(parent)) ?? [parent] : []
    changeRelations(node.key, () => parents.forEach(member => hiddenNodes.delete(member.key)), new Map(parents.map(member => [member.key, 'parent'])))
    visibilityEvent(node, 'parent', true)
  }
  function toggleChildren(reference: NodeRef) { const node = owner(model.value.resolve(reference)); if (childrenExpanded(node)) hideChildren(node.key); else showChildren(node.key) }
  function toggleParent(reference: NodeRef) { if (getNodeState(reference, 'parent').visible) hideParent(reference); else showParent(reference) }
  function toggleSiblings(reference: NodeRef, direction?: 'left' | 'right') { const node = model.value.resolve(reference); const side = options.value.toggleSiblingsResp ? direction : undefined; if (siblingGroups(node, side).flat().some(nodeVisible)) hideSiblings(reference, side); else showSiblings(reference, side) }
  function select(node: NormalizedNode) { selected.value = node.key; keyboardActive.value = node.key; graphActive.value = node.key; emit('node-click', cloneData(node.data)); emit('select', cloneData(node.data)) }
  function focusCard(key: string, focused: boolean) {
    if (focused) { keyboardActive.value = key; graphActive.value = key }
    else if (graphActive.value === key) graphActive.value = null
  }
  function deselect() {
    graphActive.value = null
    if (selected.value == null) return
    selected.value = null
    emit('deselect')
  }
  function backgroundClick(event: MouseEvent) {
    if (suppressBackgroundClick && event.detail > 0) { suppressBackgroundClick = false; return }
    if (event.target instanceof Element && event.target.closest('.node')) return
    const activeElement = host.value?.ownerDocument.activeElement
    if (activeElement instanceof HTMLElement && host.value?.contains(activeElement) && activeElement.closest('.node')) activeElement.blur()
    deselect()
  }
  function publish() {
    cancelRelationTransition()
    revision.value++
    for (const key of [...collapsed, ...hiddenBranches, ...hiddenNodes]) if (!model.value.nodes.has(key)) { collapsed.delete(key); hiddenBranches.delete(key); hiddenNodes.delete(key) }
    const snapshot = model.value.snapshot(); lastPublished = snapshot; emit('update:data', snapshot); emit('update:datasource', snapshot); emit('change', snapshot); queueMinimap()
  }
  function addChildren(reference: NodeRef, data: OrgNode[] | OrgNode[][]) { model.value.addChildren(reference, data); collapsed.delete(model.value.resolve(reference).key); publish() }
  function addSiblings(reference: NodeRef, data: OrgNode[] | OrgNode[][], position?: SiblingPosition) {
    if (foreign(reference)) throw new RangeError('Sibling anchor is no longer rendered in this chart')
    model.value.addSiblings(reference, data, position); publish()
  }
  function getGraph() { if (!model.value.graph) throw new Error('getGraph() requires a graph datasource'); return model.value.graph.snapshot() }
  function getEdges(filter: Partial<GraphEdge> = {}) {
    if (!model.value.graph) throw new Error('getEdges() requires a graph datasource')
    return cloneData(model.value.graph.edges.filter(edge => (filter.from === undefined || String(filter.from) === String(edge.from)) && (filter.to === undefined || String(filter.to) === String(edge.to)) && (filter.kind === undefined || filter.kind === edge.kind)))
  }
  function updateNode(id: NodeId, patch: NodePatch) {
    if (!(typeof id === 'string' && id.length || Number.isFinite(id))) throw new TypeError('Expected a node ID')
    if (Object.prototype.toString.call(patch) !== '[object Object]') throw new TypeError('Expected a node patch object')
    const reserved = [model.value.nodeId, 'id', 'children', 'parent_id', 'parentId', 'family_id', 'level', 'relationship', 'className', 'collapsed', 'compact', 'hybrid', 'vertical', 'levelOffset', 'associatedCompact', 'outsider', '__proto__', 'constructor', 'prototype']
    for (const key of Object.keys(patch)) if (reserved.includes(key)) throw new TypeError(`updateNode cannot change "${key}"`)
    const n = model.value.nodes.get(String(id))
    if (!n || n.data[model.value.nodeId] == null) return null
    const card = element(n.key)
    if (!card || !Object.keys(patch).length) return card
    const data = { ...n.data, ...cloneData(patch) }
    n.data = data
    publish()
    // Let listeners see the patched slot DOM, but never notify a replacement chart.
    nextTick(() => {
      if (model.value.nodes.get(n.key) === n && elements.get(n.key) === card)
        card.dispatchEvent(new CustomEvent('update.orgchart', { bubbles: true, detail: { node: card, data } }))
    })
    return card
  }
  function addParent(reference: NodeRef, data: OrgNode) { model.value.addParent(reference, data); publish() }
  function addAncestors(data: Datasource, parentId: NodeId) { model.value.addAncestors(data, parentId); publish() }
  function abortRequests() { requests.forEach(controller => controller.abort()); requests.clear(); loading.clear() }
  function removeNodes(reference: NodeRef) {
    model.value.requireTree()
    const node = model.value.resolve(reference); const parent = node.parentKey
    const removed = [node, ...allNodes.value.filter(member => model.value.ancestors(member).includes(node))]
    for (const member of removed) { requests.get(member.key)?.abort(); requests.delete(member.key); loading.delete(member.key) }
    model.value.remove(reference)
    if (!model.value.nodes.size) { destroy(); emit('change', null); emit('update:data', null); emit('update:datasource', null); return }
    if (selected.value && removed.some(member => member.key === selected.value)) { selected.value = parent; nextTick(() => { if (parent) element(parent)?.focus() }) }
    publish()
  }
  function canDrop(reference: NodeRef, target: NodeRef) { if (!model.value.canMove(reference, target)) return false; const dragged = element(reference); const destination = element(target); return !!dragged && !!destination && (!options.value.dropCriteria || options.value.dropCriteria(dragged, getParent(reference), destination)) }
  function moveNode(reference: NodeRef, target: NodeRef) {
    if (!canDrop(reference, target)) throw new Error('Drop rejected')
    const detail = { draggedNode: cloneData(model.value.resolve(reference).data), dropZone: cloneData(model.value.resolve(target).data) }
    if (chart.value && !chart.value.dispatchEvent(new CustomEvent('nodedrop.orgchart', { detail, cancelable: true }))) return
    model.value.move(reference, target); collapsed.delete(model.value.resolve(target).key); publish(); emit('node-drop', detail)
  }
  function dragStart(node: NormalizedNode, event: DragEvent) {
    if (!((options.value.draggable ?? options.value.drag) || options.value.sortableSiblings) || (!node.parentKey && !model.value.family)) { event.preventDefault(); return }
    dragging.value = node.key; selected.value = node.key; event.dataTransfer?.setData('text/plain', node.key); if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
  }
  function dragLeave() { dropTarget.value = null; dropMarker.value = undefined; dropPosition.value = undefined }
  function dragEnd() { dragging.value = null; dragLeave(); if (touchTimer) clearTimeout(touchTimer); touchTimer = undefined }
  function sortAxis(target: NormalizedNode) {
    // Measure intent along the sibling list, not the diagonal between cards of different heights/offsets.
    const { direction, verticalLevel } = options.value
    const stacked = target.parentKey !== null && (layout.value.modes.get(target.parentKey) === 'vertical' || (verticalLevel !== undefined && target.depth >= verticalLevel))
    return { vertical: stacked !== (direction === 'l2r' || direction === 'r2l'), reverse: stacked && (direction === 'b2t' || direction === 'r2l') }
  }
  function aim(node: NormalizedNode, point: { clientX: number; clientY: number }) {
    dragLeave()
    const source = model.value.nodes.get(dragging.value ?? '')
    if (!source || !canDrop(source.key, node.key)) return
    const reparent = options.value.draggable ?? options.value.drag
    if (options.value.sortableSiblings && model.value.canSort(source, node)) {
      const { vertical, reverse } = sortAxis(node), r = element(node.key)!.getBoundingClientRect()
      const fraction = vertical ? (point.clientY - r.top) / r.height : (point.clientX - r.left) / r.width
      if (!reparent || fraction <= .25 || fraction >= .75) {
        const low = fraction < .5
        dropPosition.value = low !== reverse ? 'before' : 'after'
        dropMarker.value = vertical ? low ? 'top' : 'bottom' : low ? 'left' : 'right'
        dropTarget.value = node.key; return
      }
    } else if (options.value.sortableSiblings && reparent) {
      const r = element(node.key)!.getBoundingClientRect()
      const fraction = sortAxis(node).vertical ? (point.clientY - r.top) / r.height : (point.clientX - r.left) / r.width
      if (fraction <= .25 || fraction >= .75) return
    }
    if (reparent) { dropTarget.value = node.key; dropMarker.value = 'inside' }
  }
  function dragOver(node: NormalizedNode, event: DragEvent) { aim(node, event); if (dropTarget.value) event.preventDefault() }
  function finishDrop() {
    const source = model.value.nodes.get(dragging.value ?? ''), target = model.value.nodes.get(dropTarget.value ?? '')
    const position = dropPosition.value
    dragEnd()
    if (!source || !target) return
    if (!position) { moveNode(source.key, target.key); return }
    const detail = { draggedNode: cloneData(source.data), dropZone: cloneData(target.data), position }
    if (chart.value && !chart.value.dispatchEvent(new CustomEvent('nodedrop.orgchart', { detail, cancelable: true }))) return
    model.value.sort(source, target, position); publish(); emit('node-drop', detail)
  }
  function drop(node: NormalizedNode, event?: DragEvent) { if (event) { event.preventDefault(); aim(node, event) } finishDrop() }
  function aimGap(event: { clientX: number; clientY: number }) {
    dragLeave()
    const source = model.value.nodes.get(dragging.value ?? '')
    if (!source || !options.value.sortableSiblings) return
    const peers = model.value.groups(source).flat().filter(nodeVisible)
    for (let i = 1; i < peers.length; i++) {
      const a = peers[i - 1]!, b = peers[i]!
      const { vertical, reverse } = sortAxis(b)
      const lo = reverse ? b : a, hi = reverse ? a : b
      const r = element(lo.key)!.getBoundingClientRect(), s = element(hi.key)!.getBoundingClientRect()
      const along = vertical ? event.clientY : event.clientX, across = vertical ? event.clientX : event.clientY
      const left = vertical ? r.bottom : r.right, right = vertical ? s.top : s.left
      if (along < left || along > right || across < (vertical ? Math.max(r.left, s.left) : Math.max(r.top, s.top)) || across > (vertical ? Math.min(r.right, s.right) : Math.min(r.bottom, s.bottom))) continue
      aim(lo === source || (hi !== source && along - left > right - along) ? hi : lo, event); return
    }
  }
  function gapDrag(event: DragEvent) {
    if ((event.target as Element).closest('.node')) return
    aimGap(event)
    if (dropTarget.value) event.preventDefault()
    if (event.type === 'drop') finishDrop()
  }
  function touchStart(node: NormalizedNode, event: PointerEvent) { if (event.pointerType !== 'touch' || !((options.value.draggable ?? options.value.drag) || options.value.sortableSiblings) || (event.target as HTMLElement).closest('button, input, a')) return; if (touchTimer) clearTimeout(touchTimer); touchTimer = setTimeout(() => { dragging.value = node.key; selected.value = node.key; gesture = null; panning.value = false; host.value?.setPointerCapture?.(event.pointerId) }, 350) }
  async function loadChildren(reference: NodeRef, loader: (data: OrgNode, signal: AbortSignal) => Promise<OrgNode[] | OrgNode[][]>) {
    model.value.requireTree()
    const node = model.value.resolve(reference); if (loading.has(node.key)) return false
    const controller = new AbortController(); requests.set(node.key, controller); loading.add(node.key)
    try { const data = await loader(cloneData(node.data), controller.signal); if (controller.signal.aborted || disposed.value || !model.value.nodes.has(node.key)) return false; addChildren(node.key, data); emit('load', { node: cloneData(node.data), data }); return true }
    catch (error) { if (!controller.signal.aborted) { emit('load-error', { node: cloneData(node.data), error }); throw error } return false }
    finally { if (requests.get(node.key) === controller) { requests.delete(node.key); loading.delete(node.key) } }
  }
  function setOptions(input: ChartOptions | keyof ChartOptions, value?: unknown) {
    const patch = typeof input === 'string' ? { [input]: value } as ChartOptions : input
    const next = { ...overrides.value, ...patch, icons: { ...overrides.value.icons, ...patch.icons } }; const resolved = resolveOptions({ ...props, ...next })
    const replacing = 'data' in patch || 'datasource' in patch || 'dataFormat' in patch || ('nodeId' in patch && resolved.nodeId !== model.value.nodeId)
    const replacement = replacing ? makeModel('data' in patch ? patch.data ?? null : 'datasource' in patch ? patch.datasource ?? null : model.value.snapshot(), resolved) : null
    if (!replacement && model.value.graph) validateGraphOptions(resolved)
    overrides.value = next
    if (replacement) { abortRequests(); model.value = replacement; disposed.value = false; selected.value = null; sizes.value = new Map(); initialPosition = true; revision.value++; initializeVisibility() }
    else if ('visibleLevel' in patch) initializeVisibility()
    viewport.scale = Math.min(resolved.zoominLimit, Math.max(resolved.zoomoutLimit, viewport.scale)); if (!resolved.pan) { panning.value = false; gesture = null }
    nextTick(() => { observe(); updateMinimap() }); return api
  }
  function init(input: ChartOptions = {}) {
    setOptions(input)
    if (disposed.value) { disposed.value = false; model.value = makeModel(input.data ?? input.datasource ?? overrides.value.data ?? overrides.value.datasource ?? props.data ?? props.datasource ?? null); revision.value++ }
    initializeVisibility(); dragEnd(); pointers.clear(); selected.value = null; initialPosition = true
    nextTick(() => { observe(); emit('init', chart.value); if (chart.value) options.value.initCompleted?.(chart.value) }); return api
  }
  watch([() => props.data ?? props.datasource, () => props.nodeId, () => props.dataFormat], ([source, id, format], [, previousId, previousFormat]) => { if (source != null && toRaw(source) === lastPublished && id === previousId && format === previousFormat) return; const replacement = makeModel(source ?? null); abortRequests(); model.value = replacement; disposed.value = false; sizes.value = new Map(); initialPosition = true; revision.value++; initializeVisibility(); if (selected.value && !model.value.nodes.has(selected.value)) selected.value = null; nextTick(observe) }, { deep: true })
  watch(() => props.visibleLevel, () => { initializeVisibility(); revision.value++ })
  watch(() => [options.value.zoomoutLimit, options.value.zoominLimit], () => { viewport.scale = Math.min(options.value.zoominLimit, Math.max(options.value.zoomoutLimit, viewport.scale)) })
  function setChartScale(chartOrMultiplier: HTMLElement | number | null, multiplierOrAnchor?: number | { x: number; y: number }, anchor?: { x: number; y: number }) {
    const multiplier = typeof chartOrMultiplier === 'number' ? chartOrMultiplier : multiplierOrAnchor as number; const point = typeof multiplierOrAnchor === 'object' ? multiplierOrAnchor : anchor
    if (!Number.isFinite(multiplier) || multiplier <= 0) return
    const previous = viewport.scale; const scale = Math.min(options.value.zoominLimit, Math.max(options.value.zoomoutLimit, previous * multiplier))
    if (point) { viewport.x = point.x + dimensions.scrollLeft - (point.x + dimensions.scrollLeft - horizontalOffset.value - viewport.x) * scale / previous - Math.max(0, (dimensions.width - layout.value.width * scale) / 2); viewport.y = point.y + dimensions.scrollTop - (point.y + dimensions.scrollTop - viewport.y) * scale / previous }
    viewport.scale = scale; emit('zoom', { ...viewport }); queueMinimap()
  }
  function wheel(event: WheelEvent, minimap = false) { if (!options.value.zoom && !minimap) return; event.preventDefault(); const bounds = host.value?.getBoundingClientRect(); setChartScale(event.deltaY > 0 ? 0.8 : 1.2, minimap ? { x: dimensions.width / 2, y: dimensions.height / 2 } : { x: event.clientX - (bounds?.left ?? 0), y: event.clientY - (bounds?.top ?? 0) }) }
  function pointerDown(event: PointerEvent) {
    if (!pointers.size) suppressBackgroundClick = false
    if (event.button > 0 || (!(options.value.pan || options.value.zoom) && !dragging.value && !touchTimer)) return
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pointers.size === 2 && options.value.zoom) { suppressBackgroundClick = true; if (touchTimer) clearTimeout(touchTimer); touchTimer = undefined; const points = [...pointers.values()]; pinchDistance = Math.hypot(points[0]!.x - points[1]!.x, points[0]!.y - points[1]!.y); gesture = null; panning.value = false }
    else if (options.value.pan && !(event.target as HTMLElement).closest('.node,button,a,input')) { gesture = { x: event.clientX, y: event.clientY, originX: viewport.x, originY: viewport.y }; panning.value = true }
    if (gesture || pointers.size === 2) host.value?.setPointerCapture?.(event.pointerId)
  }
  function pointerMove(event: PointerEvent) {
    if (dragging.value && event.pointerType === 'touch') { event.preventDefault(); const hit = document.elementFromPoint(event.clientX, event.clientY); const target = hit?.closest<HTMLElement>('.node'); if (target && chart.value?.contains(target)) aim(model.value.resolve(target), event); else if (hit && chart.value?.contains(hit)) aimGap(event); else dragLeave(); return }
    const previous = pointers.get(event.pointerId); if (!previous) return
    if (touchTimer && Math.hypot(previous.x - event.clientX, previous.y - event.clientY) > 8) { clearTimeout(touchTimer); touchTimer = undefined }
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pointers.size === 2 && options.value.zoom) { const points = [...pointers.values()]; const distance = Math.hypot(points[0]!.x - points[1]!.x, points[0]!.y - points[1]!.y); const bounds = host.value?.getBoundingClientRect(); if (pinchDistance > 0 && distance > 0) setChartScale(distance / pinchDistance, { x: (points[0]!.x + points[1]!.x) / 2 - (bounds?.left ?? 0), y: (points[0]!.y + points[1]!.y) / 2 - (bounds?.top ?? 0) }); pinchDistance = distance }
    else if (gesture) { if (Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) > 4) suppressBackgroundClick = true; viewport.x = gesture.originX + event.clientX - gesture.x; viewport.y = gesture.originY + event.clientY - gesture.y; emit('pan', { ...viewport }); queueMinimap() }
  }
  function pointerUp(event: PointerEvent) { if (dragging.value && event.pointerType === 'touch' && dropTarget.value && event.type === 'pointerup') finishDrop(); if (event.pointerType === 'touch') dragEnd(); pointers.delete(event.pointerId); pinchDistance = 0; gesture = null; panning.value = false; if (host.value?.hasPointerCapture?.(event.pointerId)) host.value.releasePointerCapture(event.pointerId) }
  function resetView() { viewport.x = 0; viewport.y = 0; viewport.scale = Math.min(options.value.zoominLimit, Math.max(options.value.zoomoutLimit, 1)); if (host.value) { host.value.scrollLeft = 0; host.value.scrollTop = 0 } updateMinimap() }
  function centerOnNode(reference: NodeRef) {
    const node = model.value.resolve(reference); for (const ancestor of model.value.ancestors(node)) { collapsed.delete(ancestor.key); hiddenNodes.delete(ancestor.key); hiddenBranches.delete(ancestor.key) } hiddenBranches.delete(node.key); hiddenNodes.delete(node.key); zeroHidden.value = false
    nextTick(() => { const box = layout.value.boxes.get(node.key); if (box) { viewport.x = dimensions.width / 2 - horizontalOffset.value - (box.x + box.width / 2) * viewport.scale + dimensions.scrollLeft; viewport.y = dimensions.height / 2 - (box.y + box.height / 2) * viewport.scale + dimensions.scrollTop; queueMinimap() } })
  }
  function expandAll(depth = 999) { if (!Number.isInteger(depth) || depth < 0) throw new RangeError('Invalid expansion depth'); const root = model.value.roots[0]?.[0]; changeRelations(root?.key ?? '', () => { zeroHidden.value = depth === 0; collapsed.clear(); hiddenBranches.clear(); hiddenNodes.clear(); for (const node of allNodes.value) if (node.depth >= depth) collapsed.add(node.key) }, new Map(allNodes.value.map(node => [node.key, 'children'])), true) }
  function collapseAll() { expandAll(1) }
  function filterNodes(value: string) { keyword.value = value.trim() }
  function clearFilter() { keyword.value = '' }
  function getPath(reference: NodeRef) { model.value.requireTree(); const node = model.value.resolve(reference); return [...model.value.ancestors(node).reverse(), node].map(member => cloneData(member.data)) }
  function updateMinimap(_forceRefresh = false) { if (host.value) { dimensions.width = host.value.clientWidth; dimensions.height = host.value.clientHeight; dimensions.scrollLeft = host.value.scrollLeft; dimensions.scrollTop = host.value.scrollTop } }
  function queueMinimap() { if (frame == null && typeof requestAnimationFrame !== 'undefined') frame = requestAnimationFrame(() => { frame = undefined; if (!disposed.value) updateMinimap() }) }
  function minimapDown(event: PointerEvent) {
    event.preventDefault(); const map = event.currentTarget as SVGSVGElement; const bounds = map.getBoundingClientRect(); const ratio = Math.min(bounds.width / layout.value.width, bounds.height / layout.value.height)
    const insetX = (bounds.width - layout.value.width * ratio) / 2; const insetY = (bounds.height - layout.value.height * ratio) / 2
    if (!(event.target as Element).classList.contains('oc-minimap-viewport') && ratio > 0) { viewport.x = dimensions.width / 2 - horizontalOffset.value - (event.clientX - bounds.left - insetX) / ratio * viewport.scale + dimensions.scrollLeft; viewport.y = dimensions.height / 2 - (event.clientY - bounds.top - insetY) / ratio * viewport.scale + dimensions.scrollTop }
    mapGesture = { x: event.clientX, y: event.clientY, originX: viewport.x, originY: viewport.y, ratio }; map.setPointerCapture?.(event.pointerId)
  }
  function minimapMove(event: PointerEvent) { if (mapGesture && mapGesture.ratio > 0) { viewport.x = mapGesture.originX - (event.clientX - mapGesture.x) / mapGesture.ratio * viewport.scale; viewport.y = mapGesture.originY - (event.clientY - mapGesture.y) / mapGesture.ratio * viewport.scale; queueMinimap() } }
  function minimapUp(event: PointerEvent) { mapGesture = null; const target = event.currentTarget as Element; if (target.hasPointerCapture?.(event.pointerId)) target.releasePointerCapture(event.pointerId) }
  function register(key: string, node: HTMLElement | null) { if (node) { elements.set(key, node); observer?.observe(node) } else { const previous = elements.get(key); if (previous) observer?.unobserve(previous); elements.delete(key) } }
  function observe() {
    if (disposed.value) return
    if (typeof ResizeObserver !== 'undefined' && !observer) observer = new ResizeObserver(entries => {
      const measurements = new Map(sizes.value); let changed = false
      for (const entry of entries) { const node = entry.target as HTMLElement; if (node.classList.contains('graph-legend')) legendHeight.value = node.offsetHeight; const key = node.dataset.nodeKey; if (key && node.offsetWidth && node.offsetHeight) { const previous = measurements.get(key); if (previous?.width !== node.offsetWidth || previous?.height !== node.offsetHeight) { measurements.set(key, { width: node.offsetWidth, height: node.offsetHeight }); changed = true } } }
      if (changed) sizes.value = measurements; queueMinimap()
      if (initialPosition) nextTick(() => {
        const container = host.value; const root = model.value.roots[0]?.[0]; const box = root && layout.value.boxes.get(root.key)
        if (!initialPosition || disposed.value || !container?.clientWidth || !box) return
        initialPosition = false
        container.scrollLeft = Math.max(0, (box.x + box.width / 2) * viewport.scale + horizontalOffset.value + viewport.x - container.clientWidth / 2)
        container.scrollTop = Math.max(0, (box.y + box.height / 2) * viewport.scale + viewport.y - container.clientHeight / 2)
        updateMinimap()
      })
    })
    if (host.value) observer?.observe(host.value); const legend = chart.value?.querySelector('.graph-legend'); if (legend) observer?.observe(legend); elements.forEach(node => observer?.observe(node)); updateMinimap()
  }
  async function exportChart(filename = options.value.exportFilename, extension: 'png' | 'pdf' = options.value.exportFileextension) {
    if (disposed.value || !chart.value || !model.value.nodes.size || exporting.value) return false
    if (!['png', 'pdf'].includes(extension)) throw new RangeError('Export extension must be png or pdf')
    exporting.value = true; const currentChart = chart.value
    try { await nextTick(); const canvas = await captureChart(currentChart, options.value, layout.value); if (disposed.value || chart.value !== currentChart) return false; if (extension === 'pdf') await exportPDF(canvas, filename, options.value.exportScale); else await exportPNG(canvas, filename); emit('export', { canvas, filename, extension }); return canvas }
    catch (error) { emit('export-error', { error }); currentChart.dispatchEvent(new CustomEvent('export-error.orgchart', { detail: { error } })); throw error }
    finally { exporting.value = false }
  }
  function destroy() { disposed.value = true; cancelRelationTransition(); abortRequests(); dragEnd(); pointers.clear(); gesture = null; mapGesture = null; panning.value = false; observer?.disconnect(); observer = undefined; if (frame != null) cancelAnimationFrame(frame); frame = undefined; model.value = new ChartModel(null, options.value.nodeId); selected.value = null; sizes.value = new Map(); revision.value++; return api }
  const api = {
    get chart() { return disposed.value ? null : chart.value }, get chartContainer() { return host.value }, init, destroy, setOptions,
    attachMinimap: () => setOptions('minimap', true), detachMinimap: () => setOptions('minimap', false), updateMinimap,
    addAncestors, addDescendants: (data: OrgNode[] | OrgNode[][], parent: NodeRef) => addChildren(parent, data), addParent, addSiblings, addChildren, removeNodes,
    getHierarchy: (includeNodeData = false) => model.value.hierarchy(includeNodeData), getFlatDatasource: () => model.value.flat(), getNodeState, getParent, getChildren, getSiblings, getRelatedNodes,
    getGraph, getEdges, getParents, updateNode,
    hideParent, showParent, hideChildren, showChildren, hideSiblings, showSiblings, setChartScale, export: exportChart, exportPNG, exportPDF,
    moveNode, loadChildren, expandAll, collapseAll, centerOnNode, resetView, filterNodes, clearFilter, getPath, getViewport: () => ({ ...viewport }), getNode: element,
  }
  onMounted(() => { viewport.scale = Math.min(options.value.zoominLimit, Math.max(options.value.zoomoutLimit, 1)); observe(); emit('init', chart.value); if (chart.value) options.value.initCompleted?.(chart.value) })
  onBeforeUnmount(destroy); watch(layout, () => nextTick(observe))
  return { api, options, model, revision, host, chart, disposed, selected, allNodes: renderedNodes, graphActive, graphNeighborhood, graphKinds, tabStop, focusCard, childrenExpanded, layout, transform, viewport, dimensions, minimapViewport, exporting, loading, dragging, dropTarget, dropMarker, gapDrag, panning, relating, instantCompact, relationMotions, relationTransitionEnd, keyword, nodeVisible, owner, getNodeState, toggleChildren, toggleParent, toggleSiblings, siblingGroups, select, deselect, backgroundClick, dragStart, dragOver, dragLeave, dragEnd, drop, touchStart, wheel, pointerDown, pointerMove, pointerUp, minimapDown, minimapMove, minimapUp, updateMinimap, register }
}
export type ChartContext = ReturnType<typeof useChart>
export type OrgChartInstance = ChartContext['api']