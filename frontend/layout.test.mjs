import test from 'node:test'
import assert from 'node:assert/strict'
import { layout } from './src/graphLayout.ts'

const node = id => ({id, name: 'n' + id, kind: 'concept'})
const edge = (id, subject, object) => ({id, subject, object, predicate: 'is', negated: false, conflicts: []})

test('the 2D map keeps nodes apart, inside the view and close to its shape',()=>{
  const nodes = Array.from({length: 40}, (_, i) => node(i + 1))
  const edges = [edge(1,1,2), edge(2,1,3), edge(3,2,3), edge(4,4,5), edge(5,6,5), edge(6,7,8)]
  const {points, width, height} = layout({nodes, edges, pending: 0})
  const all = [...points.values()]
  assert.equal(all.length, 40)
  for (const [i, a] of all.entries()) {
    assert(Math.abs(a.x) + 105 <= width / 2 && Math.abs(a.y) + 27 <= height / 2)
    for (const b of all.slice(i + 1)) assert(Math.abs(a.x - b.x) >= 210 || Math.abs(a.y - b.y) >= 54)
  }
  assert(width / height > 1 && width / height < 4)
  assert.equal(layout({nodes: [], edges: [], pending: 0}).points.size, 0)
})
