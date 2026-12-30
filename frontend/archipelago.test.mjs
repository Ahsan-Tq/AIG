import test from 'node:test'
import assert from 'node:assert/strict'
import grid from './src/archipelago/water.json' with {type:'json'}
import {sail,docks,distance} from './src/archipelago/routes.ts'
test('all eight docks connect over authored water cells with no corner cutting',()=>{
 const spawn=[756,470]
 const ports=Object.values(docks)
 assert.equal(ports.length,8)
 for(const a of [spawn,...ports.map(p=>sail(spawn,p,22).at(-1))])for(const b of ports){
  const route=sail(a,b,22)
  assert.ok(route.length&&distance(route.at(-1),b)<22)
  for(const [i,[x,y]] of route.entries()){
   assert.equal(grid[y>>3][x>>3],'1')
   if(i){const [u,v]=route[i-1];assert.ok(Math.abs(x-u)<=8&&Math.abs(y-v)<=8)
    assert.equal(grid[v>>3][x>>3],'1');assert.equal(grid[y>>3][u>>3],'1')}
  }
 }
 assert.deepEqual(sail(spawn,[768,75]),[])
})
