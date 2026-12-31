/** Local miniature silhouettes in a common 48-unit display case. */
export function Miniature({name,t}:{name:string;t:number}){
 switch(name){
 case 'Pendulum':return <g><path d="M3 46h41l-3-4H6zM8 42V3h28v3H12v36" fill="#686b69"/><g transform={`rotate(${t?18*Math.sin(t*4):8} 31 6)`}><path d="M31 5v27" stroke="#ccc"/><circle cx="31" cy="35" r="6" fill="url(#metal)"/></g></g>
 case 'Potted plant':case 'Flower':return <g><path d="M14 31h20l-3 15H17z" fill="#76736e"/><ellipse cx="24" cy="31" rx="11" ry="3" fill="#343531"/><path d="M24 32Q22 21 29 6M24 28L12 14" stroke="#989c8f" fill="none"/>{[[13,16,-46],[29,12,32],[21,22,-53],[31,22,58]].map(([x,y,a])=><ellipse key={x} cx={x} cy={y} rx="3.6" ry="9" transform={`rotate(${a} ${x} ${y})`} fill="#858b7e"/>)}{name==='Flower'&&<circle cx="29" cy="7" r="5" fill="#c9c7bd"/>}</g>
 case 'Chair':return <g fill="#626460" stroke="#a2a39c" strokeWidth=".8"><path d="M8 4l23 3v21L8 24z"/><path d="M8 25l23 3 9 5-24-3z" fill="#85857e"/><path d="M8 25v16h3V27m18 1v15h3V29m6 4v14h3V32M15 30v15h3V30"/></g>
 case 'Table':return <g><path d="M3 17l24-9 19 9-24 10z" fill="#999990"/><path d="M3 17l19 10 24-10v4l-24 10L3 21z" fill="#555853"/><path d="M6 21v17m16-8v16m20-25v17" stroke="#797c77" strokeWidth="3"/></g>
 case 'Ball':case 'Earth model':case 'Moon model':case 'Sun model':case 'Saturn model':return <g><circle cx="24" cy="24" r={name==='Saturn model'?14:19} fill="url(#metal)"/>{name==='Earth model'?<path d="M10 12l11-5 5 6-4 5-6-1-3 6-5-3zm11 12 7 1 3 5-7 12-4-8zm11-14 8 6 2 13-7-3-3-7z" fill="#585d58"/>:name==='Moon model'?<g fill="#858681"><circle cx="18" cy="16" r="4"/><circle cx="31" cy="25" r="6"/><circle cx="16" cy="32" r="3"/></g>:name==='Saturn model'?<ellipse cx="24" cy="25" rx="23" ry="6" transform="rotate(-22 24 25)" fill="none" stroke="#b9b7ab" strokeWidth="3"/>:null}</g>
 case 'Ice cube':case 'Glass prism':return <g fill="#b7c0bf" stroke="#d0d5ce" strokeWidth=".8" opacity=".82">{name==='Ice cube'?<><path d="M5 16l21-8 17 8-20 9z"/><path d="M5 16v20l18 8V25z" fill="#858d8c"/><path d="M23 25l20-9v19l-20 9z" fill="#697272"/></>:<><path d="M5 37l15-30 24 25-15 10z"/><path d="M20 7l9 35 15-10z" fill="#777f7d"/></>}</g>
 case 'Magnet':return <g transform="rotate(-25 24 24)"><path d="M11 8v19a13 13 0 0026 0V8" fill="none" stroke="#93958f" strokeWidth="8"/><path d="M11 8v8m26-8v8" stroke="#dadbd4" strokeWidth="8"/></g>
 case 'Cushion':return <path d="M4 13q7 2 15-3l22-3q-3 8 3 24l-1 9q-13-4-28 2l-9 1q3-14-2-30z" fill="#99978c" stroke="#5a5b57"/>
 case 'Butterfly':return <g fill="#a8aaa1" stroke="#535551"><path d="M24 23Q0-4 4 20q1 9 15 9Q6 40 16 41q7-1 8-14Q39 48 42 33l-12-7Q49 16 44 4q-12 0-20 19z"/><path d="M24 17v18" strokeWidth="2"/></g>
 case 'Comet model':return <g><path d="M6 33Q16 18 44 6L24 30z" fill="#afaea5"/><path d="M10 36l32-21-16 20z" fill="#777973"/><circle cx="13" cy="34" r="8" fill="url(#metal)"/></g>
 case 'Rock':case 'Asteroid':return <g><path d="M3 30l7-17 14-7 14 6 7 17-8 11-22 3z" fill="#7e807a"/><path d="M10 13l14-7 8 12-18 9z" fill="#999a92"/><path d="M14 27l18-9 13 11-8 11-22 3z" fill="#565955"/></g>
 default:return null
 }
}
export const miniatures=new Set(['Chair','Table','Pendulum','Potted plant','Flower','Ice cube','Glass prism','Magnet','Ball','Earth model','Moon model','Sun model','Saturn model','Cushion','Butterfly','Comet model','Rock','Asteroid'])
