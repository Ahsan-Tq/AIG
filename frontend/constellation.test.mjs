import test from 'node:test'
import assert from 'node:assert/strict'
import { constellation } from './src/constellation.ts'

function branch(id, direct = [], children = []) {
  return { id, name: String(id), direct, children,
    concepts: [...new Set([...direct, ...children.flatMap(child => child.concepts)])] }
}
const empty = () => Array.from({length:8}, (_,i) => branch(i+1))

test('eight empty roots produce no knowledge particles', () => {
  const result = constellation(empty(), {nodes:[],edges:[]}, 1.5)
  assert.equal(result.zones.length,8)
  assert.deepEqual(result.nodes,[])
})

test('cross-domain membership offers two locations for one canonical node', () => {
  const roots = empty()
  roots[0] = branch(1,[42,43])
  roots[1] = branch(2,[],[branch(9,[],[branch(10,[42])])])
  const graph = {nodes:[{id:42},{id:43}], edges:[{subject:42,object:43}]}
  const {nodes} = constellation(roots, graph, 2)
  assert.equal(nodes.length,2)
  assert.deepEqual(nodes[0].sites.map(s=>s.zone.branch.id),[10,1])
  assert.equal(nodes[0].sites[0].zone.depth,2)
  assert.equal(nodes[1].sites.length,1)
  assert.equal(graph.edges.length,1)
})

for (const aspect of [.45,1,2.6]) {
  test('deterministic placement without coincident points at aspect '+aspect, () => {
    const roots = empty()
    const nodes = Array.from({length:128},(_,i)=>({id:i+1}))
    roots[0] = branch(1,nodes.map(n=>n.id))
    const positions = () => constellation(roots,{nodes,edges:[]},aspect).nodes.map(n=>n.sites[0].center.toArray())
    const first = positions()
    assert.ok(first.flat().every(Number.isFinite))
    assert.equal(new Set(first.map(p=>p.join(','))).size,128)
    assert.deepEqual(first,positions())
  })
}
