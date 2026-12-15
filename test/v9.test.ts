import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import OrgChart from '../src/components/ChartContainer.vue'
import { ChartModel } from '../src/components/tree'
import type { ChartOptions, GraphData } from '../src/components/types'
import type { OrgChartInstance } from '../src/components/useChart'

const matrix: GraphData = {
  nodes: ['report', 'line', 'project', 'intern'].map(id => ({ id, name: id })),
  edges: [{ from: 'line', to: 'report' }, { from: 'project', to: 'report', kind: 'dotted' }, { from: 'report', to: 'intern' }, { from: 'project', to: 'intern' }],
}
const wrappers: ReturnType<typeof mount>[] = []
function render(props: ChartOptions = {}, slots = {}) {
  const wrapper = mount(OrgChart, { props: { data: matrix, ...props }, slots, attachTo: document.body })
  wrappers.push(wrapper)
  return { wrapper, api: wrapper.vm as unknown as OrgChartInstance }
}
afterEach(() => { wrappers.splice(0).forEach(w => w.unmount()); vi.restoreAllMocks() })
describe('multi-parent chart', () => {
  it('distinguishes graph envelopes from records and validates all nodes and edges before replacement', () => {
    const { api } = render({ nodeId: 'key', data: { nodes: [{ key: 0 }, { key: 'r' }], edges: [{ from: '0', to: 'r' }] } })
    const previous = api.getGraph()
    for (const data of [
      { nodes: [{ key: 1 }, { key: '1' }], edges: [] },
      { nodes: [{ key: 1, children: [] }], edges: [] },
      { nodes: [{ key: 1, parent_id: null }], edges: [] },
      { nodes: [{ key: 1 }], edges: [{ from: 1, to: 2 }] },
      { ...previous, edges: [...previous.edges, ...previous.edges] },
      { ...previous, edges: [...previous.edges, { from: 'r', to: 0 }] },
    ]) expect(() => api.init({ data })).toThrow()
    expect(api.getGraph()).toEqual(previous)
    for (const options of [{ direction: 'r2l' as const }, { compact: true }, { draggable: true }, { sortableSiblings: true }, { verticalLevel: 3 }]) expect(() => api.setOptions(options)).toThrow('Graph mode')
    expect(() => api.setOptions({ edgeTypes: { x: { lineStyle: 'round' as never } } })).toThrow('edgeTypes')
    expect(new ChartModel({ id: 1, ...matrix }).graph).toBeUndefined()
    expect(new ChartModel(matrix, 'id', 'tree').graph).toBeUndefined()
  })
  it('keeps alternate routes open, renders one card per ID and orders by longest path', async () => {
    const { wrapper, api } = render({ edgeTypes: { dotted: { label: 'Project delivery', lineStyle: 'dashed' } } })
    expect(wrapper.findAll('.node')).toHaveLength(4)
    expect(wrapper.get('#intern').attributes('data-level')).toBe('3')
    expect(wrapper.get('.graph-legend').text()).toBe('Project delivery')
    expect(wrapper.get('[data-kind=dotted]').attributes('stroke-dasharray')).toBe('6 4')
    expect(api.getParent('report')).toBeNull()
    expect(api.getParents('report').map(el => el.id)).toEqual(['line','project'])
    expect(api.getParent('line')).toBeNull()
    expect(api.getSiblings('report').map(el => el.id)).toEqual(['intern'])
    await wrapper.get('#project .graph-toggle').trigger('click')
    expect(wrapper.find('[data-from=project]').exists()).toBe(false)
    expect(wrapper.get('#report').isVisible()).toBe(true)
    expect(wrapper.get('#project').attributes('aria-expanded')).toBe('false')
    api.hideChildren('line'); await nextTick()
    expect(wrapper.get('#report').isVisible()).toBe(false)
    expect(wrapper.get('#intern').isVisible()).toBe(false)
    api.showChildren('project'); await nextTick()
    expect(wrapper.get('#report').isVisible()).toBe(true)
    const filtered = api.getEdges({ to: 'report', kind: 'dotted' })
    filtered[0]!.kind = 'changed'
    expect(api.getGraph()).toEqual(matrix)
    expect(api.getHierarchy()).toMatch(/getGraph/)
    expect(api.getFlatDatasource()).toBe(api.getHierarchy())
    expect(() => api.addSiblings('report', [])).toThrow('tree operation')
    expect(() => api.hideParent('report')).toThrow('tree operation')
    const foreign = render().api.getNode('report')!
    expect(api.getParents(foreign)).toEqual([])
  })
  it('updates slot content on the same live card without changing visibility or caller data', async () => {
    const hook = vi.fn()
    const { wrapper, api } = render({ createNode: hook }, { node: ({ nodeData }: { nodeData: { name: string } }) => h('b', nodeData.name) })
    const el = api.getNode('line')
    const updated = vi.fn()
    wrapper.element.addEventListener('update.orgchart', updated)
    api.hideChildren('line'); await wrapper.get('#line').trigger('click')
    expect(api.updateNode('line', { name: 'Updated', custom: 1 })).toBe(el)
    await nextTick()
    expect(wrapper.get('#line b').text()).toBe('Updated')
    expect(updated).toHaveBeenCalledTimes(1)
    const event = updated.mock.calls[0]![0] as CustomEvent
    expect(event.target).toBe(el)
    expect(event.detail.node).toBe(el)
    expect(event.detail.data.name).toBe('Updated')
    expect(wrapper.get('#line').attributes()).toMatchObject({ 'aria-expanded': 'false', 'aria-selected': 'true' })
    expect(api.updateNode('missing', {})).toBeNull()
    expect(() => api.updateNode('line', { name: 'partial', children: [] } as never)).toThrow('children')
    expect(api.getGraph().nodes.find(n => n.id === 'line')).toMatchObject({ name: 'Updated', custom: 1 })
    expect(hook).toHaveBeenCalledTimes(4)
    expect(matrix.nodes[1]!.name).toBe('line')
  })
  it('keeps graph roots hidden at depth zero even if a branch is opened', async () => {
    const { api, wrapper } = render({ visibleLevel: 0 })
    api.showChildren('line')
    await nextTick()
    expect(wrapper.get('#line').isVisible()).toBe(false)
    expect(wrapper.get('#report').isVisible()).toBe(false)
    expect(api.getGraph()).toEqual(matrix)
  })
})
describe('tree editing and keyboard navigation', () => {
  const data = { id: 'manager', children: [{ id: 'a', children: [{ id: 'child' }] }, { id: 'b' }, { id: 'c' }] }
  it('inserts ordered batches, sorts branches without reopening, and offers a cancelable drop', async () => {
    const { wrapper, api } = render({ data, sortableSiblings: true })
    const rect = { x: 0, left: 0, top: 0, width: 100, height: 40 } as DOMRect
    const target = wrapper.get('#c')
    vi.spyOn(target.element, 'getBoundingClientRect').mockReturnValue(rect)
    api.hideChildren('a')
    const drop = async () => {
      await wrapper.get('#a').trigger('dragstart')
      await target.trigger('dragover', { clientX: 98, clientY: 20 })
      expect(target.attributes('data-oc-drop')).toBe('right')
      await target.trigger('drop', { clientX: 98, clientY: 20 })
    }
    api.chart!.addEventListener('nodedrop.orgchart', e => e.preventDefault(), { once: true })
    await drop()
    expect(api.getChildren('manager')[0]?.id).toBe('a')
    await drop()
    api.addSiblings('b', [{ id: '1' }, { id: '2' }], 'after')
    api.addSiblings('b', [{ id: '3' }], 'before')
    await nextTick()
    expect(wrapper.findAll('.node').map(n => n.attributes('id'))).toEqual(['manager','3','b','1','2','c','a','child'])
    expect(wrapper.get('#child').isVisible()).toBe(false)
    expect(wrapper.emitted('node-drop')?.[0]?.[0]).toMatchObject({ position: 'after' })
    expect(() => api.addSiblings('manager', [], 'before')).toThrow()
  })
  it('moves a single tab stop among visible relatives and ignores repeated toggle keys', async () => {
    const { wrapper } = render({ data, keyboardNavigation: true, visibleLevel: 1 })
    const root = wrapper.get('#manager')
    ;(root.element as HTMLElement).focus(); await nextTick()
    expect(wrapper.findAll('.node[tabindex="0"]')).toHaveLength(1)
    await root.trigger('keydown', { key: 'Enter' }); await root.trigger('keydown', { key: 'Enter', repeat: true })
    expect(root.attributes('aria-expanded')).toBe('true')
    await root.trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement?.id).toBe('a')
    await wrapper.get('#a').trigger('keydown', { key: 'ArrowRight' })
    expect(document.activeElement?.id).toBe('b')
    expect(wrapper.get('#b').attributes('tabindex')).toBe('0')
    await wrapper.get('#b').trigger('keydown', { key: 'ArrowUp' })
    expect(document.activeElement?.id).toBe('manager')
    expect(wrapper.findAll('.oc-control:not([tabindex="-1"])')).toHaveLength(0)
  })
})
