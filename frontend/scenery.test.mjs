import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {frames} from './src/worlds/frames.ts'
import {installSheet,crop,objectFrame} from './src/worlds/sheet.ts'
import {worlds} from './src/worlds/catalog.ts'

test('PNG matches manifest and every world resolves real prop and ground crops',()=>{
  const png=readFileSync(new URL('./src/worlds/scenery.png',import.meta.url))
  assert.equal(png.toString('ascii',1,4),'PNG')
  assert.equal(png.readUInt32BE(16),144*16)
  assert.equal(png.readUInt32BE(20),192*Math.ceil(frames.length/16))
  assert.equal(new Set(frames).size,frames.length)
  const sheet={}
  globalThis.document={createElement:()=>{
    const canvas={}
    canvas.getContext=()=>({canvas,drawImage:(img,x,y)=>{
      assert.equal(img,sheet)
      canvas.key=frames[y/192*16+x/144]
    }})
    return canvas
  }}
  installSheet(sheet)
  for(const w of worlds){
    const map=w.create(),theme=map.theme??'School'
    assert.equal(theme,w.title)
    const assets=[...map.objects.values()].map(o=>objectFrame(theme,o,0)).filter(Boolean)
    assert.ok(assets.length>0,w.title)
    assert.ok(map.tiles.some(t=>crop(theme,t.floor)),w.title)
    if(map.vehicle)assert.ok(crop(theme,map.vehicle.kind))
    if(theme==='Warehouse'){
      for(const name of ['wall','deck','dock','stone','shelf','crate','Pallets','Conveyor','Forklift']){
        assert.ok(crop(theme,name).key.startsWith(theme+'/'+name))
      }
      const crate=[...map.objects.values()].find(o=>o.type==='crate')
      assert.equal(objectFrame(theme,{...crate,state:'Open'},0).key,'Warehouse/crateOpen')
    }
  }
})
