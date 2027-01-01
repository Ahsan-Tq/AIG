export type Concept = { id: number; name: string; kind: 'entity' | 'concept' | 'property' | 'event' }
export type Relation = {
  id: number; subject: number; predicate: string; object: number
  negated: boolean; conflicts: number[]
}
export type GraphData = { nodes: Concept[]; edges: Relation[]; pending: number }
export type Point = { x: number; y: number }

// Put each component in its own block, then stack the blocks in as many columns
// as keep the labels largest. Breadth-first layers keep adjacent vertices at most
// one column apart, even for cycles and reverse edges.
export function layout(data: GraphData) {
  const adjacent = new Map(data.nodes.map(n => [n.id, new Set<number>()]))
  const outgoing = new Map<number, number>()
  for (const { subject, object } of data.edges) {
    adjacent.get(subject)!.add(object)
    adjacent.get(object)!.add(subject)
    outgoing.set(subject, (outgoing.get(subject) ?? 0) + 1)
  }
  const roots = [...data.nodes].sort((a, b) =>
    adjacent.get(b.id)!.size - adjacent.get(a.id)!.size ||
    (outgoing.get(b.id) ?? 0) - (outgoing.get(a.id) ?? 0))
  const seen = new Set<number>()
  const points = new Map<number, Point>()
  const blocks: {ids: number[]; width: number; height: number}[] = []
  for (const root of roots) {
    if (seen.has(root.id)) continue
    seen.add(root.id)
    const layers = [[root.id]]
    for (const layer of layers) {
      const next: number[] = []
      for (const id of layer) {
        for (const neighbor of adjacent.get(id)!) {
          if (seen.has(neighbor)) continue
          seen.add(neighbor)
          next.push(neighbor)
        }
      }
      if (next.length) layers.push(next)
    }
    const rows = Math.max(...layers.map(l => l.length))
    const band = rows * 90
    const span = (layers.length - 1) * 454
    const column = new Map(layers.flatMap((layer, col) => layer.map(id => [id, col] as const)))
    // An edge inside one layer bends outside the block and needs room for its label.
    const bends = data.edges.some(e => column.has(e.subject) && column.get(e.subject) === column.get(e.object))
    layers.forEach((layer, col) => layer.forEach((id, i) => points.set(id, {
      x: col * 454 - span / 2, y: band * (i + .5) / layer.length,
    })))
    blocks.push({ids: layers.flat(), width: span + (bends ? 674 : 254), height: band + 10})
  }
  const across = Math.max(0, ...blocks.map(b => b.width))
  const stack = (count: number) => {
    const heights = Array<number>(count).fill(0)
    const places = blocks.map(block => {
      const col = heights.indexOf(Math.min(...heights))
      heights[col] += block.height
      return {col, top: heights[col] - block.height}
    })
    return {count, places, height: Math.max(0, ...heights)}
  }
  // The map is roughly twice as wide as it is tall.
  const size = (s: ReturnType<typeof stack>) => Math.max(s.count * across / 2, s.height)
  const best = [1, 2, 3, 4, 5, 6].map(stack).reduce((a, b) => size(b) < size(a) ? b : a)
  let width = best.count * across, height = best.height
  blocks.forEach((block, i) => {
    const {col, top} = best.places[i]
    for (const id of block.ids) {
      const p = points.get(id)!
      p.x += (col - (best.count - 1) / 2) * across
      p.y += top - (height - 10) / 2
    }
  })

  // Allocate distinct label positions for parallel and crossing edges.
  const labels = new Map<number, number[]>()
  const paths = data.edges.map(edge => {
    const a = points.get(edge.subject)!, b = points.get(edge.object)!
    const same = a.x === b.x
    const dir = b.x >= a.x ? 1 : -1
    const from = a.x + dir * 105, to = b.x + (same ? 109 : -dir * 109)
    const x = same ? a.x + 220 : (a.x + b.x) / 2
    if (same) width = Math.max(width, 2 * (x + 115))
    const used = labels.get(x) ?? []
    const mid = (a.y + b.y) / 2
    let y = mid
    for (let i = 1; used.some(other => Math.abs(other - y) < 32); i++) {
      y = mid + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 34
    }
    used.push(y)
    labels.set(x, used)
    height = Math.max(height, Math.abs(y) * 2 + 56)
    const path = same
      ? `M${from} ${a.y} Q${x} ${a.y} ${x} ${y} Q${x} ${b.y} ${to} ${b.y}`
      : `M${from} ${a.y} C${from+dir*52} ${a.y} ${x-dir*65} ${y} ${x} ${y}
         S${to-dir*52} ${b.y} ${to} ${b.y}`
    return { edge, x, y, path }
  })
  return { points, paths, width, height, adjacent, hub: roots[0]?.id }
}
