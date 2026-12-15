import type { GraphIndex } from './graph'
import type { Box, Layout } from './layout'
import type { NormalizedNode } from './types'

interface Slot { key?: string; rank: number; width: number; height: number; x: number; up: Slot[]; down: Slot[] }
interface Hop { a: Slot; b: Slot; start: number; end: number; track: number; shown: boolean }

/** Virtual slots route long edges through ranks without duplicating cards. */
export function layoutGraph(graph: GraphIndex, visible: (n: NormalizedNode) => boolean, expanded: (n: NormalizedNode) => boolean, sizes: Map<string, Pick<Box, 'width' | 'height'>>): Layout {
  const rows: Slot[][] = [], gaps: Hop[][] = [], slots = new Map<string, Slot>()
  const make = (rank: number, width: number, height: number, key?: string) => {
    const s: Slot = { key, rank, width, height, x: 0, up: [], down: [] }
    ;(rows[rank] ??= []).push(s)
    return s
  }
  for (const n of graph.order) {
    const size = sizes.get(n.key)
    slots.set(n.key, make(n.depth - 1, size?.width ?? (Number(n.data.width) || 140), size?.height ?? (Number(n.data.height) || 50), n.key))
  }
  const routes = graph.edges.map(edge => {
    const source = String(edge.from), target = String(edge.to)
    const shown = visible(graph.nodes.get(source)!) && visible(graph.nodes.get(target)!) && expanded(graph.nodes.get(source)!)
    const hops: Hop[] = []
    let a = slots.get(source)!
    const dest = slots.get(target)!
    while (a.rank < dest.rank) {
      const b = a.rank + 1 === dest.rank ? dest : make(a.rank + 1, 12, 0)
      const hop = { a, b, start: 0, end: 0, track: 0, shown }
      a.down.push(b); b.up.push(a); (gaps[a.rank] ??= []).push(hop); hops.push(hop); a = b
    }
    return { source, target, kind: edge.kind, shown, hops }
  })
  const sweep = (pass: number, f: (row: Slot[]) => void) => (pass % 2 ? [...rows].reverse() : rows).forEach(f)
  const mean = (neighbors: Slot[], fallback: number) => neighbors.length ? neighbors.reduce((sum, n) => sum + n.x, 0) / neighbors.length : fallback
  rows.forEach(row => row.forEach((s, j) => { s.x = (j + .5) / row.length }))
  for (let pass = 0; pass < 6; pass++) sweep(pass, row => {
    const score = (s: Slot) => mean(pass % 2 ? s.down : s.up, s.x)
    row.sort((a, b) => score(a) - score(b))
    row.forEach((s, j) => { s.x = (j + .5) / row.length })
  })
  const width = rows.reduce((w, row) => Math.max(w, row.reduce((sum, s) => sum + s.width + 24, -24)), 0)
  for (let pass = 0; pass < 6; pass++) sweep(pass, row => {
    let left = 0
    for (const s of row) { s.x = Math.max(left + s.width / 2, mean([...s.up, ...s.down], s.x)); left = s.x + s.width / 2 + 24 }
    let right = width
    for (const s of [...row].reverse()) { s.x = Math.min(s.x, right - s.width / 2); right = s.x - s.width / 2 - 24 }
  })
  const margin = 30, tops = [margin], laneY = (h: Hop) => tops[h.a.rank]! + heights[h.a.rank]! + 16 + h.track * 8
  const heights = rows.map(row => Math.max(...row.map(s => s.height)))
  for (const [rank, row] of rows.entries()) {
    for (const s of row) { s.down.sort((a, b) => a.x - b.x); s.up.sort((a, b) => a.x - b.x) }
    for (const s of rows[rank + 1] ?? []) s.up.sort((a, b) => a.x - b.x)
    const tracks: number[] = [], occupied = new Map<number, Hop>()
    const port = (h: Hop, s: Slot, peers: Slot[], other: Slot) => {
      const center = margin + s.x
      if (!s.key) return Math.round(center)
      const x = Math.round(center + (peers.indexOf(other) - (peers.length - 1) / 2) * Math.min(10, s.width / (peers.length + 1)))
      for (const dx of [0, -4, 4, -8, 8, -12, 12]) {
        const p = x + dx
        if (Math.abs(p - center) < s.width / 2 && [-2,-1,0,1,2].every(i => !occupied.has(p + i) || occupied.get(p + i) === h)) {
          occupied.set(p, h); return p
        }
      }
      return x
    }
    const hops = gaps[rank] ?? []
    for (const h of hops) for (const s of [h.a, h.b]) if (!s.key) occupied.set(Math.round(s.x + margin), h)
    for (const h of hops) { h.start = port(h, h.a, h.a.down, h.b); h.end = port(h, h.b, h.b.up, h.a) }
    for (const h of [...hops].sort((a, b) => Math.min(a.start, a.end) - Math.min(b.start, b.end))) {
      if (h.start === h.end) continue
      const free = tracks.findIndex(right => right + 5 < Math.min(h.start, h.end))
      h.track = free < 0 ? tracks.length : free; tracks[h.track] = Math.max(h.start, h.end)
    }
    tops.push(tops[rank]! + heights[rank]! + 32 + tracks.length * 8)
  }
  const boxes = new Map<string, Box>()
  let height = margin
  for (const row of rows) for (const s of row) if (s.key && visible(graph.nodes.get(s.key)!)) {
    boxes.set(s.key, { x: margin + Math.round(s.x - s.width / 2), y: tops[s.rank]!, width: s.width, height: s.height })
    height = Math.max(height, tops[s.rank]! + s.height)
  }
  const links = routes.filter(r => r.shown).map(({ source, target, kind, hops }) => {
    const first = hops[0]!
    let path = `M ${first.start} ${tops[first.a.rank]! + first.a.height}`
    for (const h of hops) {
      const y = laneY(h), sign = Math.sign(h.end - h.start)
      path += ` V ${y}`
      if (sign) {
        const cuts = new Set<number>()
        for (const other of gaps[h.a.rank]!) if (other !== h && other.shown) {
          const x = y < laneY(other) ? other.start : other.end
          if ((x - h.start) * sign > 4 && (h.end - x) * sign > 4) cuts.add(x)
        }
        let last = h.start
        for (const x of [...cuts].sort((a, b) => sign * (a - b))) {
          if ((x - last) * sign > 3) path += ` H ${x - sign * 3}`
          path += ` M ${x + sign * 3} ${y}`; last = x + sign * 3
        }
        path += ` H ${h.end}`
      }
      path += ` V ${tops[h.b.rank]}`
    }
    return { key: JSON.stringify([source, target]), source, target, kind, path, points: [] }
  })
  return { boxes, width: width + margin * 2, height: height + margin, links, modes: new Map(), compactGroups: new Map() }
}
