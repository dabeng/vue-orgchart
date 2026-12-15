import type { ChartOptions, Datasource, GraphData, GraphEdge, OrgNode } from '../components/types'
import type { Demo } from './demos'

export const additions: Demo[] = [
  ['multi-parent', 'One assistant, three managers', 'Graphs', 'Edit the graph in the datasource inspector. Collapsing one manager keeps reports reached through another manager.'],
  ['matrix-reporting', 'Matrix reporting', 'Graphs', 'Select a card to inspect functional and project responsibilities.'],
  ['layered-layout', 'Layered reporting lines', 'Graphs', 'Focus Z to trace its three managers. Long edges pass through the intermediate ranks without duplicating cards.'],
  ['global-reporting', 'Regional and functional reporting', 'Graphs', 'Switch from a regional hierarchy to a matrix with global research responsibilities.'],
  ['service-coverage', 'Service coverage', 'Graphs', 'Read the coverage matrix by team or service and include or exclude backups.'],
  ['reorg-timeline', 'Reorganization timeline', 'Graphs', 'Replay the Studio handover from Product to Design. Both manage Studio during the overlap.'],
  ['joint-ventures', 'Joint venture ownership', 'Graphs', 'Trace each ownership path to Delta and sum the indirect stakes.'],
  ['keyboard-navigation', 'Keyboard navigation', 'Navigation', 'Tab into the chart. Use arrows to visit managers, reports and peers; Enter or Space toggles reports.'],
  ['sort-siblings', 'Sort siblings', 'Editing', 'Drag a branch to a sibling edge or gap to reorder. Enable drag and drop to also allow manager changes.'],
  ['insert-siblings', 'Insert siblings', 'Editing', 'Insert two teams before or after Design and inspect the exported team order.'],
  ['update-node', 'Update a card in place', 'Editing', 'Edit the Engineering lead without disturbing the branch, focus or selection.'],
  ['bicycle-parts', 'Bicycle bill of materials', 'Data', 'Change the order size to aggregate identical parts across assemblies, even when a branch is collapsed.'],
].map(([id, name, category, subtitle]) => ({ id, name, category, subtitle, kind: 'v9' }))

const named = (ids: string[]) => ids.map(id => ({ id, name: id }))
const pairs = (rows: string[][]): GraphEdge[] => rows.map(([from, to, kind]) => kind ? { from, to, kind } : { from, to })
const graph = (nodes: GraphData['nodes'], edges: GraphEdge[]): GraphData => ({ nodes, edges })

export function scenario(id: string, options: ChartOptions): Datasource {
  switch (id) {
    case 'keyboard-navigation':
      Object.assign(options, { keyboardNavigation: true, visibleLevel: 1 })
      return { id: 'engineering', name: 'Engineering', children: named(['Platform', 'Product']) }
    case 'sort-siblings':
    case 'insert-siblings': {
      options.sortableSiblings = id === 'sort-siblings'
      const children: OrgNode[] = [{ id: 'platform', name: 'Platform' }, { id: 'design', name: 'Design' }, { id: 'ops', name: 'Operations' }]
      if (options.sortableSiblings) children[0]!.children = [{ id: 'api', name: 'API' }]
      return { id: 'director', name: 'Director', children }
    }
    case 'update-node': return { id: 'director', name: 'Jordan', title: 'Director', children: [{ id: 'lead', name: 'Taylor', title: 'Engineering lead', note: '', children: [{ id: 'engineer', name: 'Sam', title: 'Engineer' }] }, { id: 'operations', name: 'Morgan', title: 'Operations lead' }] }
    case 'bicycle-parts':
      options.nodeContent = 'quantity'
      return { id: 'bike', name: 'Bicycle', qty: 1, children: [
        { id: 'brakes', name: 'Brake set', qty: 1, children: [{ id: 'caliper', name: 'Brake caliper', qty: 2, children: [
          { id: 'brake-bolt', sku: 'M5', name: 'M5 bolt', qty: 2 }, { id: 'pads', sku: 'PAD', name: 'Brake pad pair', qty: 1 }] }] },
        { id: 'cage', name: 'Bottle cage', qty: 1, children: [{ id: 'cage-bolt', sku: 'M5', name: 'M5 bolt', qty: 2 }, { id: 'washer', sku: 'W5', name: 'Washer', qty: 2 }] },
      ] }
    case 'global-reporting':
      options.edgeTypes = { regional: { label: 'Line management' }, functional: { label: 'Functional reporting', lineStyle: 'dashed' } }
      return [['ceo','CEO',null],['apac','APAC president','ceo'],['china','China GM','apac'],['shanghai','Shanghai R&D','china','research'],['lab','Shanghai lab','shanghai'],['europe','Europe GM','ceo'],['berlin','Berlin R&D','europe','research'],['prototype','Prototype lab','berlin'],['research','Global R&D VP','ceo']]
        .map(([id,name,parent_id,functional]) => ({ id: id!, name: name!, parent_id, functional }))
    case 'multi-parent':
      return graph([['ceo','CEO'],['sponsor','Sponsor'],['cfo','Finance director'],['finance','Finance lead'],['vp','Operations VP'],['region','Regional manager'],['ops','Operations lead'],['assistant','Shared assistant'],['specialist','Specialist']].map(([id,name]) => ({ id, name })), pairs([['ceo','sponsor'],['ceo','cfo'],['ceo','vp'],['cfo','finance'],['vp','region'],['region','ops'],['sponsor','assistant'],['finance','assistant'],['ops','assistant'],['assistant','specialist'],['finance','specialist']]))
    case 'layered-layout': return graph(named(['A','B','C','X','Y','Z']), pairs([['A','X'],['B','X'],['B','Y'],['C','Y'],['X','Z'],['Y','Z'],['A','Z']]))
    case 'matrix-reporting':
      options.edgeTypes = { functional: { label: 'Professional development', lineStyle: 'solid' }, project: { label: 'Project delivery', lineStyle: 'dashed' } }
      return graph([{ id: 'eng', name: 'Engineering manager' }, { id: 'project', name: 'Project lead' }, { id: 'lin', name: 'Lin' }, { id: 'sam', name: 'Sam' }], pairs([['eng','lin','functional'],['project','lin','project'],['eng','sam','functional']]))
    case 'reorg-timeline': return graph(named(['Board','Product','Design','Studio','Research']), pairs([['Board','Product'],['Board','Design'],['Product','Studio'],['Studio','Research']]))
    case 'joint-ventures': return graph(named(['Atlas','Beacon','Harbor','Foundry','Delta']),
      pairs([['Atlas','Harbor'],['Beacon','Harbor'],['Atlas','Foundry'],['Harbor','Foundry'],['Beacon','Foundry'],['Harbor','Delta'],['Foundry','Delta']]).map((edge, i) => ({ ...edge, percent: [60,40,20,50,30,25,75][i] })))
    case 'service-coverage':
      options.nodeContent = 'category'
      options.edgeTypes = { Owner: { label: 'Service owner' }, Backup: { label: 'Backup team', lineStyle: 'dashed' } }
      return graph(named(['Onboarding','Access','Expenses','People','IT','Payroll']).map((node,i) => ({ ...node, category: i < 3 ? 'Service' : 'Team' })),
        pairs([['Onboarding','People','Owner'],['Onboarding','IT','Backup'],['Access','People','Backup'],['Access','IT','Owner'],['Expenses','IT','Backup'],['Expenses','Payroll','Owner']]))
    default: throw new Error(`Unknown scenario: ${id}`)
  }
}
