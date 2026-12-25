import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { CameraTrail, duration, pathTo, phase, poseAt } from './src/navigation.ts'

const leaf={id:3,children:[]}
const parent={id:2,children:[leaf]}
const root={id:1,children:[parent]}
const home={position:new Vector3(0,0,10),target:new Vector3()}
const panned={position:new Vector3(2,5,-3),target:new Vector3(2,5,0)}
const closer={position:new Vector3(1,0,1),target:new Vector3(1,0,0)}

test('breadcrumbs and Escape follow ancestors, including deep links',()=>{
  const path=pathTo([root],3)
  assert.deepEqual(path,[root,parent,leaf])
  assert.equal(path.at(-2),parent)
  assert.equal(pathTo([root],1).at(-2),undefined)
  assert.deepEqual(pathTo([root],99),[])
})

test('Back restores each panned, rotated and zoomed pose, reset clears history',()=>{
  const history=new CameraTrail()
  history.visit(undefined,{branch:root},home,closer)
  history.visit(root,{branch:parent},panned,closer)
  history.visit(parent,{branch:leaf},closer,home)
  assert.equal(history.visit(leaf,{branch:parent,restore:true},home,home),closer)
  assert.equal(history.visit(parent,{branch:root,restore:true},closer,home),panned)
  assert.equal(history.visit(root,{restore:true},closer,closer),home)
  history.visit(root,{},closer,home)
  assert.equal(history.visit(parent,{branch:root,restore:true},closer,home),home)
})

test('focus and return share 700ms smoothstep with reduced-motion override',()=>{
  assert.equal(duration,700)
  assert.deepEqual([-1,0,175,350,525,700,701].map(x=>phase(x)),[0,0,.15625,.5,.84375,1,1])
  assert.equal(phase(0,true),1)
})

test('opposite orbits keep distance, interpolate target and redirect without jumping',()=>{
  const middle=poseAt(home,panned,phase(350))
  assert.ok(Math.abs(middle.position.distanceTo(middle.target)-6.5)<1e-9)
  assert.deepEqual(middle.target.toArray(),[1,2.5,0])
  assert.equal(poseAt(middle,closer,0),middle)
  assert.ok(poseAt(middle,closer,phase(1)).position.distanceTo(middle.position)<.001)
  assert.equal(poseAt(middle,closer,1),closer)
})
