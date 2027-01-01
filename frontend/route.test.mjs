import test from 'node:test'
import assert from 'node:assert/strict'
import { parseRoute, toHash } from './src/route.ts'

test('hashes round-trip and unknown addresses fall back to Research',()=>{
  for (const [page,id] of [['Research'],['Research',4],['Knowledge'],['Knowledge',12],['Sandbox']])
    assert.deepEqual(parseRoute(toHash(page,id)),id?{page,id}:{page})
  for (const hash of ['','#','#nope','#/research','#nope/3/4']) assert.equal(parseRoute(hash).page,'Research')
  for (const hash of ['#knowledge/0','#knowledge/-1','#knowledge/x','#knowledge/'+'9'.repeat(20),'#sandbox/2'])
    assert.equal(parseRoute(hash).id,undefined)
})
