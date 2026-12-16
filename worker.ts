import {World} from './core'
let w=new World(),running=true,speed=1,id=1
let goal=0
function send(verified=""){
 const c=w.cells.find(x=>x.id===id)??w.cells[0];id=c?.id??0
 postMessage({verified,tick:w.tick,fields:w.fields,cells:w.cells.map(x=>[x.x,x.y,x.a,x.root,x.id,x.m]),history:w.history,c,running,speed,cfg:w.cfg,births:w.next-500,deaths:w.deaths,roots:new Set(w.cells.map(x=>x.root)).size})
}
onmessage=({data:d})=>{
 if(d.verify){send(w.hash());return}
 if(d.run!==undefined||d.step)goal=d.replay??0
 if(d.cfg){w=new World(d.cfg);id=1}
 if(d.run!==undefined)running=d.run
 if(d.speed)speed=d.speed
 if(d.id)id=d.id
 if(d.step){running=false;w.step()}
 if(d.export)postMessage({file:{model:'genesis-1',config:w.cfg,ticks:w.tick,hash:w.hash()}})
 send()
}
send()
setInterval(()=>{if(goal>w.tick){for(let i=0;i<50&&goal>w.tick;i++)w.step();send()}else if(running){for(let i=0;i<speed;i++)w.step();send()}},50)

