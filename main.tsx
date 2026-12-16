import {useState,useEffect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import Engine from './worker?worker&inline'
import {W,H,defaults,type Cell,type Config} from './core'
import './style.css'
const worker=new Engine()
const post=(d:object)=>worker.postMessage(d)
type Frame={tick:number,cells:number[][],fields:Float64Array[],history:number[][],c?:Cell,running:boolean,speed:number,cfg:Config,births:number,deaths:number,roots:number}
const colors=['#6de9c4','#91bcff','#e9b374','#bb9af9','#75d6ef','#e997ad']
const layers=['Nutrients','Toxins','Signals']
const bg=document.createElement('canvas');bg.width=W;bg.height=H
const ctx=bg.getContext('2d')!
function draw(canvas:HTMLCanvasElement,f:Frame,on:boolean[]){
 const g=canvas.getContext('2d')!,im=ctx.createImageData(W,H)
 for(let i=0;i<W*H;i++){
 const [n,t,s]=f.fields.map((a,j)=>on[j]?Math.tanh(a[i]*[.18,.6,15][j]):0)
 im.data.set([6+10*n+86*t+37*s,14+54*n+10*t+34*s,23+42*n+24*t+88*s,255],4*i)
 }
 ctx.putImageData(im,0,0);g.drawImage(bg,0,0,1600,1120)
 g.fillStyle='#b9e5ff35'
 for(let i=0;i<1600;i+=40)for(let j=0;j<1120;j+=40)g.fillRect(i,j,2,2)
 for(const [x,y,a,root,id,m] of f.cells){
 g.save();g.translate(x*16,y*16);g.rotate(a)
 const color=colors[root%6],r=3+Math.sqrt(m)
 g.strokeStyle=color;g.lineWidth=1.6;g.beginPath();g.moveTo(-8,0);g.bezierCurveTo(-14,-7,-15,7,-21,0);g.stroke()
 g.beginPath();g.roundRect(-r*1.85,-r,r*3.7,2*r,r);g.fillStyle=color+'88';g.fill();g.stroke()
 g.fillStyle=color;g.beginPath();g.arc(r*.72,0,2.6,0,7);g.fill()
 g.restore()
 }
 if(f.c){let x=f.c.x*16,y=f.c.y*16;g.strokeStyle='white';g.lineWidth=2.5;g.beginPath();g.arc(x,y,27,0,7);g.stroke();g.fillStyle='white';g.font='bold 21px monospace';g.fillText('#'+f.c.id,Math.min(x+29,1510),Math.max(25,y-24))}
}
function Graph({f,j}:{f:Frame,j:number}){
 const v=f.history.map(r=>r[j]),max=Math.max(1,...v)*1.1
 const points=v.map((n,i)=>i*300/Math.max(1,v.length-1)+','+(52-50*n/max)).join(' ')
 return <div className="graph"><span>{j===1?'Population':'Diversity · surviving lineages'}</span><strong>{j===1?f.cells.length:f.roots}</strong>
 <svg viewBox="0 0 300 54" preserveAspectRatio="none"><polygon points={'0,54 '+points+' 300,54'} fill="currentColor" opacity=".09"/><polyline points={points} fill="none" stroke="currentColor" strokeWidth="2"/></svg></div>
}
const senses=['Energy','Mass','Food L','Food R','Toxin L','Toxin R','Signal L','Signal R'],actions=['Drive','Turn','Uptake','Signal','Toxin','Divide']
function Network({c}:{c:Cell}){
 const y=(j:number,i:number)=>19+ i*(j===2?29:21)
 return <svg viewBox="0 0 300 184">
 {[c.input,c.h,c.out].map((arr,j)=>arr.map((v,i)=><g key={j+'-'+i}>
 {j<2&&Array.from({length:j?6:8},(_,k)=>{
 const w=c.g[(j?136:0)+k*(j?9:17)+1+i]
 return <line key={k} x1={62+j*86} x2={148+j*86} y1={y(j,i)} y2={y(j+1,k)} stroke={v*w<0?'#ff829a':'#69ebcf'} opacity={.09+Math.abs(v*w)*.64}/>})}
 </g>))}
 {[c.input,c.h,c.out].map((arr,j)=>arr.map((v,i)=><g key={j+'-'+i}><title>{(j===0?senses[i]:j===1?'Memory '+(i+1):actions[i])+' '+v.toFixed(4)}</title>
 <circle cx={62+j*86} cy={y(j,i)} r="6" fill="#101922" stroke="#486073"/><circle cx={62+j*86} cy={y(j,i)} r="5.5" fill={v<0?'#ff829a':'#64efd2'} opacity={.15+.85*Math.abs(v)}/>
 {j!==1&&<text x={j?248:0} y={y(j,i)+4}>{j?actions[i]:senses[i]}</text>}</g>))}
 </svg>
}
function App(){
 const [f,set]=useState<Frame>(),[on,toggle]=useState([true,true,false]),[edit,change]=useState<Config>(),[msg,show]=useState('')
 const canvas=useRef<HTMLCanvasElement>(null),target=useRef<any>(null)
 useEffect(()=>{worker.onmessage=({data:d})=>{
 if(d.file){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(d.file,null,2)],{type:'application/json'}));a.download='Genesis-'+d.file.ticks+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);return}
 set(d)
 if(!d.verified&&target.current&&d.tick===target.current.ticks&&!d.running){show('Checking replay…');worker.postMessage({verify:true});}
 if(d.verified){show(d.verified===target.current?.hash?'Replay verified · '+d.verified:'Replay hash mismatch');target.current=null}
 };post({})},[])
 useEffect(()=>{if(f&&canvas.current)draw(canvas.current,f,on)},[f,on])
 if(!f)return <main>Initializing Microcosm…</main>
 const c=f.c
 function reset(cfg:Config){target.current=null;show('');post({cfg,run:false});change(undefined)}
 return <main>
 <header><b className="logo">✺</b><b>GENESIS</b><em>/</em> Microcosm <small>ARTIFICIAL LIFE</small><i/>
 <button onClick={()=>change(f.cfg)}>⚙　Experiment</button><button onClick={()=>post({export:true})}>↓　Export replay</button></header>
 <div className="bar"><button className="primary" onClick={()=>post({run:!f.running})}>{f.running?'Ⅱ　Pause':'▶　Play'}</button>
 <button onClick={()=>post({step:true})}>▷|　Step</button><button onClick={()=>reset(f.cfg)}>↺　Reset</button>
 <div className="speeds">{[1,2,4,8].map(speed=><button key={speed} className={speed===f.speed?'active':''} onClick={()=>post({speed})}>{speed}×</button>)}</div>
 <i/><span>SEED　{f.cfg.seed}</span><span>TICK　{String(f.tick).padStart(7,'0')}</span></div>
 {msg&&<button onClick={()=>show('')}>{msg}　×</button>}
 <article><section><div className="panel"><div className="row"><label>Culture chamber</label><i/>{layers.map((name,j)=><button key={j} className={on[j]?'field':''} onClick={()=>toggle(on.map((v,k)=>k===j?!v:v))}><b style={{color:['#69ebbf','#ff8396','#af98ff'][j]}}>● </b>{name}</button>)}</div>
 <canvas ref={canvas} width="1600" height="1120" onClick={e=>{
 const r=e.currentTarget.getBoundingClientRect(),x=(e.clientX-r.left)*W/r.width,y=(e.clientY-r.top)*H/r.height
 let best=Infinity,id=0
 for(const a of f.cells){const d=(x-a[0])**2+(y-a[1])**2;if(d<best){id=a[4];best=d}}
 post({id})
 }}/>
 <footer><b style={{color:'#70dfc3'}}>● {f.running?'Running':'Paused'}</b><i/>Click a cell to inspect　 ·　 100 × 70 units</footer></div>
 <div className="charts"><Graph f={f} j={1}/><Graph f={f} j={2}/></div></section>
 <aside className="panel"><label>Organism inspector</label>
 {c?<><h2><b style={{color:colors[c.root%6]}}>◉</b> Cell #{c.id}</h2>
 <p>Lineage #{c.root}　 ·　 Gen {c.gen}　 ·　 Age {c.age}</p>
 {['Energy','Biomass'].map((name,j)=><div key={name} className="meter">{name}<strong>{(j?c.m:c.e).toFixed(2)} / {j?6:10}</strong><progress max={j?6:10} value={j?c.m:c.e}/></div>)}
 <hr/><label>Neural activity</label><p>8 inputs　 →　 8 recurrent　 →　 6 outputs</p>
 <Network c={c}/><div className="legend"> <b>● Positive</b>　 <b style={{color:'#ff829a'}}>● Negative</b></div>
 <hr/><label>Action requests</label>
 {actions.map((a,j)=><div key={a} className="action">{a}<strong>{c.out[j].toFixed(3)}</strong></div>)}</>:<p>Population extinct. Reset to restart.</p>}
 <hr/><div>Births <strong>{f.births}</strong></div><p>Deaths <strong>{f.deaths}</strong></p></aside></article>
 <p>Artificial-life model · Real bacteria lack neurons. Behavior emerges only if the evolving controllers produce it.</p>
 {edit&&<div className="shade"><form onSubmit={e=>{e.preventDefault();reset(edit)}}><h2>Experiment settings</h2>
 {(Object.keys(defaults) as (keyof Config)[]).map((k,j)=><p key={k}>{['Seed','Mutation probability','Nutrient abundance','Diffusion per neighbor'][j]}<input required type="number" min="0" max={[4294967295,1,4,.25][j]} step={j?'any':1} value={edit[k]} onChange={e=>change({...edit,[k]:Number(e.target.value)})}/></p>)}
 <button className="primary">Apply & reset</button> <button type="button" onClick={()=>change(undefined)}>Cancel</button><hr/>Load replay JSON
 <input type="file" accept=".json" onChange={async e=>{
 const file=e.target.files?.[0];if(!file)return
 try{const d=JSON.parse(await file.text())
 if(d.model!=='genesis-1'||!Number.isSafeInteger(d.ticks)||d.ticks<0||!Number.isInteger(d.config.seed)||!Object.keys(defaults).every((k,i)=>Number.isFinite(d.config[k])&&d.config[k]>=0&&d.config[k]<=[4294967295,1,4,.25][i]))throw Error()
 target.current=d;change(undefined);show('Replaying to tick '+d.ticks);post({cfg:d.config,run:false,replay:d.ticks})
 }catch{alert('Invalid Genesis replay')}}}/></form></div>}
 </main>
}
createRoot(document.getElementById('root')!).render(<App/>)

