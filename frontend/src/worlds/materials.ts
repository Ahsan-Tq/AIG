import type {Pen} from '../sandbox/pixel.ts'
import type {Item} from './model.ts'

// Cap, sunlit face, shaded face, trim and panel height.
export const finishes:Record<string,[string,string,string,string,number]>={
  Laboratory:['#e2f5fa','#80b6c5','#497387','#24687a',47],
  House:['#fff1d4','#efd8b4','#c39a77','#835443',42],
  Forest:['#d2bd89','#855839','#573c30','#476843',38],
  Mountain:['#dce2e1','#989593','#595c69','#524d54',51],
  Archipelago:['#ffe49a','#c48550','#875639','#408481',35],
  Desert:['#ffdfa3','#d88e4e','#a76236','#9a4933',44],
  Market:['#ffe3a0','#bd6950','#9b453c','#208478',41],
  Depot:['#fbf3d9','#bdcdd0','#798e98','#cb3e32',38],
  City:['#d9e6eb','#6995ac','#476780','#253e58',49],
  Warehouse:['#a4b4ba','#667788','#414957','#ffaa21',52],
  Space:['#b3dafa','#677495','#31425a','#75ecff',46],
  School:['#ffdfaf','#bf694c','#88423b','#447574',43],
}
export function detail(p:Pen,o:Item,theme:string,v:number,power:boolean){
  const {line,box,oval,poly}=p
  const k=o.type,n=o.name,ink='#233448',white='#f5f0dc'
  if(k==='door'&&['Laboratory','Warehouse','Space'].includes(theme)){
    for(const x of [-19,17])box('#304157',x,-48,5,50)
    box('#95afbf',-19,-53,41,8)
    if(o.state!=='Open'){
      box('#527086',-14,-45,31,48)
      for(let y=-41;y<1;y+=6)box('#7f99aa',-14,y,31,2)
      if(theme!=='Warehouse')box('#142d48',-10,-38,23,12)
    }
    box(o.state==='Locked'?'#fa573e':'#94fff4',-9,-51,19,3)
    return true
  }
  if(theme==='School'&&k==='locker'){
    const c=['#26617a','#397f89','#42758c','#326676'][v]
    poly(ink,-18,-48,3,-58,18,-51,18,-1,0,8,-18,0)
    poly(c,-17,-47,0,-39,0,6,-17,-1)
    poly('#89b7bb',-17,-48,2,-57,17,-50,0,-41)
    poly(o.state==='Open'?ink:'#447787',2,-39,16,-47,16,-2,2,6)
    for(let y=-39;y<-32;y+=3)line(ink,-14,y,-4,y+5)
    box(white,-12,-26,7,4);box(o.state==='Locked'?'#f77550':'#fbc45a',-5,-17,3,6)
    if(o.state==='Open')poly(c,16,-47,32,-39,32,5,16,-2)
    return true
  }
  if(theme==='Laboratory'){
    if(n==='Manipulator'){
      oval(ink,0,0,19,9);oval('#95afbb',0,-5,17,8)
      for(const [x,y,a,b] of [[0,-8,-9,-40],[-9,-40,15,-55],[15,-55,22,-36]]){
        line(ink,x,y,a,b,11);line('#ffae3a',x,y,a,b,7);oval(ink,x,y,6,6);oval(white,x,y,3,3)
      }
      for(const d of [-1,1])line(ink,22,-37,22+d*5,-28,3)
      box(o.state==='Broken'?'#f55':'#94ffbd',-4,-9,9,3)
      return true
    }
    if(n==='Culture tank'){
      oval(ink,0,0,16,7);box('#22647c',-15,-42,30,42)
      box('#58cbd0',-11,-41,19,41);oval('#2e786c',0,-21,7,12)
      for(let j=0;j<7;j++)oval('#a9ff99',j%3*4-5,-10-j*3,3,3)
      box('#ddffff',-11,-38,2,31);oval(ink,0,-43,15,7);oval('#bcced6',0,-46,13,5)
      return true
    }
  }
  if(theme==='House'){
    if(k==='sofa'){
      poly('#3e373a',-22,-10,0,-21,22,-10,22,0,0,11,-22,0)
      poly('#964d3c',-22,-13,0,-2,0,9,-22,-2)
      poly('#b95e40',0,-2,22,-13,22,-2,0,9)
      poly('#ee9769',-22,-13,0,-24,22,-13,0,-2)
      poly('#cf734f',0,-24,0,-38,22,-27,22,-13)
      line('#ffbd81',0,-38,21,-28,3)
      if(v===1)oval('#ffe79e',9,-18,7,7)
      return true
    }
    if(k==='lamp'){
      oval(ink,0,0,10,5);box('#987449',-2,-47,4,46)
      poly('#e8a765',-14,-34,-9,-53,9,-53,14,-34)
      oval('#fff4bb',0,-34,14,5);oval('#ffdd94',0,-53,9,4)
      return true
    }
  }
  if(theme==='Forest'){
    if(k==='bush'&&v<3){
      for(const d of [-1,0,1]){
        const x=d*11,y=d*3
        if(v===0){
          box(white,x-2,y-13,5,15);oval('#923b28',x,y-14,9,5)
          oval('#f76738',x-2,y-16,6,3);box(white,x-4,y-18,3,3)
        }else if(v===1){
          for(let j=-2;j<=2;j++)line(j%2?'#84b83d':'#326845',x,y,x+j*6,y-21+j*j*3,4)
        }else{
          box('#694732',x-7,y-15,15,17);oval('#cc9756',x,y-14,7,4)
          oval('#f7d790',x,y-15,4,2)
        }
      }
      return true
    }
    if(k==='tree'&&v!==3){
      const c=[['#193f35','#246447','#4b9153','#94be54'],['#384c32','#778336','#b79c35','#edbf56'],['#1c3537','#23584d','#387868','#649968']][v]
      oval('#213a3244',6,2,32,12)
      box('#503732',-5,-60,10,62);box('#aa6a40',-4,-52,3,52)
      for(const x of [-21,21])line('#5f4030',0,-19,x,-44,5)
      for(const [x,y,r] of [[0,-43,26],[-17,-45,18],[14,-53,21],[-4,-70,20]]){
        for(let j=0;j<4;j++)oval(c[j],x-j*2,y-j*4,r-j*4,r-6-j*3)
      }
      return true
    }
  }
  if(theme==='Mountain'){
    if(n==='Stalagmite'){
      for(const d of [-1,1,0]){
        const x=d*11,h=d?25:53
        poly('#474960',x-11,1,x,-h,x+11,4)
        poly('#9198b0',x-11,1,x,-h,x+1,3)
      }
      return true
    }
    if(n==='Crag'){
      const h=65+v*8
      poly('#424858',-34,-4,-7,-h,13,-h+15,34,-3,0,14)
      poly('#9b9694',-34,-4,-7,-h,3,-12,-15,7)
      poly('#716f7b',-7,-h,21,-15,3,11)
      poly('#f8faff',-19,30-h,-7,-h,13,15-h,19,34-h,2,22-h,-5,34-h,-11,24-h)
      line('#d1ccc4',-20,-13,-11,-43,3)
      return true
    }
  }
  if(theme==='Archipelago'){
    if(k==='palm'){
      const h=55+v*7
      line('#623d28',0,0,9,-h,8)
      for(let j=2;j<h;j+=6)line('#d9a15a',j*9/h-2,-j,j*9/h+2,-j-1,3)
      for(const d of [-1,1])for(let j=-1;j<=1;j++){
        const x=9+d*(32-Math.abs(j)*7),y=-h+j*17
        poly(j===1?'#156349':'#358346',9,-h,x-d*11,y-12,x,y+5,x-d*11,y-3)
        line('#a6cf44',9,-h,x-d*10,y-11,2)
      }
      oval('#774529',7,6-h,5,5);oval('#956038',14,5-h,4,5)
      return true
    }
    if(k==='wreck'){
      poly('#472f2b',-44,-21,38,-9,25,12,-23,6)
      for(let x=-32;x<29;x+=9)line('#a76739',x,-15+v,x+5,4,6)
      line('#582f21',-8,-9,9,-63,6);line('#efbc79',-7,-9,10,-63,2)
      poly('#e4cd98',10,-59,26,-35,19,-39,23,-26,5,-36)
      line('#ad7741',-36,-22,2,-14,5)
      return true
    }
  }
  if(theme==='Desert'){
    if(k==='door'){
      oval('#ffdb95',0,-32,20,20);box('#ffdb95',-20,-33,40,36)
      oval(ink,0,-31,14,15);box(ink,-14,-31,28,35)
      if(o.state!=='Open'){
        oval('#854629',0,-30,12,13);box('#884d2a',-12,-30,24,33)
        for(let x=-9;x<12;x+=6)box('#69371e',x,-30,2,33)
        box('#efc36a',6,-17,4,4)
      }
      return true
    }
    if(k==='counter'){
      for(const x of [-24,22])box('#72432b',x,-50,4,52)
      box('#9d532c',-25,-21,50,23);box('#eab36a',-28,-25,56,6)
      for(let j=-3;j<4;j++){
        oval(j%2?'#98ad45':'#c44025',j*7,-29,4,5)
        const x=j*9
        poly(j%2?'#c43e32':white,x-5,-63,x+4,-63,x+7,-42,x-2,-42)
        oval(j%2?'#ac2a1c':'#efd2ab',x+2,-42,4,4)
      }
      return true
    }
  }
  if(theme==='City'){
    if(n==='Service canopy'){
      for(const x of [-28,26])box(ink,x,-69,5,70)
      poly('#ac3228',-50,-65,0,-40,50,-65,50,-76,-50,-76)
      poly(white,-50,-76,0,-100,50,-76,0,-51)
      line('#f8c747',-49,-68,0,-44,3);line('#f8c747',49,-68,0,-44,3)
      return true
    }
    if(n==='Traffic signal'){
      box(ink,-2,-65,5,66);box(ink,-8,-79,16,38)
      for(let j=0;j<3;j++)oval(['#ee6346','#edb541','#51b36c'][j],0,-72+12*j,4,4)
      return true
    }
  }
  if(theme==='Warehouse'){
    if(n==='Lift'||n==='Scanner'){
      box('#323e49',-22,-32,44,34);box('#e7aa43',-21,-29,42,9)
      for(const d of [-1,1])box('#606e80',d*19-3,-63,6,63)
      box('#efb330',-22,-66,44,6)
      box(o.state==='Running'?'#5ddff3':'#ed6657',-13,-47,26,3)
      return true
    }
    if(n==='Forklift'){
      box('#ee9826',-28,-28,45,28);box(ink,-20,-51,5,25)
      box(ink,6,-56,5,38);box('#ffc84f',-24,-56,36,6)
      box(ink,16,-59,6,63);box('#7b8791',20,-4,29,5)
      for(const x of [-18,11]){oval(ink,x,0,10,10);oval('#a3b7bc',x,0,5,5)}
      return true
    }
    if(n==='Conveyor'){
      box(ink,-38,-18,76,17);box('#eca338',-38,-7,76,4)
      for(let x=-34;x<38;x+=8)box('#a5b4c0',x,-21,6,9)
      box(o.state==='Running'?'#5eff88':'#e65e37',27,-8,6,6)
      return true
    }
    if(k==='shelf'||n==='Pallets'){
      for(let j=0;j<3;j++){
        const y=-j*(k==='shelf'?23:9)
        box('#633b27',-21,y-7,42,9);box('#edb672',-21,y-6,42,3)
        if(k==='shelf'){
          for(const x of [-21,1]){
            box('#b4733d',x,y-20,19,16);box('#f1ca85',x+7,y-20,5,16)
          }
          box('#ed6e29',-25,y-3,50,4)
        }
      }
      if(k==='shelf')for(const x of [-25,21])box('#294762',x,-69,5,72)
      return true
    }
  }
  if(theme==='Space'||n==='Oscilloscope'){
    if(n==='Module 4'||n==='Module 5'||n==='Oscilloscope'){
      const glow=o.state==='Broken'?'#fc6652':power?'#91fff4':ink
      oval(ink,0,0,21,10)
      box('#364b65',-19,-45,38,46)
      if(n==='Module 4'){
        for(let j=0;j<5;j++){oval('#61768c',0,-j*11,19,8);oval(glow,0,-j*11-3,16,5)}
      }else{
        box(ink,-15,-39,30,22)
        for(let x=-13;x<14;x++)box(glow,x,-29+Math.sin(x*.55)*6,2,2)
        for(const x of [-12,-3,6])box(white,x,-10,5,3)
      }
      oval('#9db3c6',0,-49,19,7)
      return true
    }
    if(n==='Telescope'){
      for(const x of [-16,0,16])line('#92b3c7',0,-34,x,3,4)
      line(ink,-19,-37,23,-61,23);line(white,-18,-37,20,-59,17)
      oval('#37455d',23,-60,9,12);oval('#79e4ff',24,-61,6,8)
      line('#e89943',-6,-51,2,-37,4)
      return true
    }
    if(k==='lamp'){
      oval(ink,0,0,12,5);box('#50718d',-6,-29,12,31)
      box(power?'#94ffff':ink,-4,-25,8,17)
      return true
    }
  }
  return false
}
