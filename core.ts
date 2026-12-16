export const W=100,H=70,N=W*H
export const defaults={seed:42817,mutation:0.04,richness:1,diffusion:0.12}
export type Config=typeof defaults
const wrap=(x:number,n:number)=>(x+n)%n
export const index=(x:number,y:number)=>wrap(Math.floor(y),H)*W+wrap(Math.floor(x),W)
export function diffuse(a:Float64Array,b:Float64Array,d:number){
 for(let i=0;i<N;i++){
 const x=i%W
 b[i]=(1-4*d)*a[i]+d*(a[x===0?i+W-1:i-1]+a[x===W-1?i-W+1:i+1]+a[(i+W)%N]+a[(i+N-W)%N])
 }
}
export function brain(g:number[],input:number[],old:number[]){
 let k=0
 function layer(n:number,v:number[]){
 return Array.from({length:n},()=>{let s=g[k++];for(const x of v)s+=x*g[k++];return Math.tanh(s)})
 }
 const h=layer(8,input.concat(old))
 return {h,out:layer(6,h).map((v,i)=>i<2?v:(v+1)/2)}
}
const zeros=(n:number)=>Array(n).fill(0) as number[]
function cell(id:number,x:number,y:number,a:number,g:number[]){
 return {id,x,y,a,g,root:id,parent:0,gen:0,e:6,m:2,age:0,h:zeros(8),out:zeros(6),input:zeros(8)}
}
export type Cell=ReturnType<typeof cell>
export class World{
 cfg:Config
 rng:number
 tick=0; next=0; heat=0; deaths=0
 cells:Cell[]=[]
 fields=[0,1,2].map(()=>new Float64Array(N))
 tmp=new Float64Array(N)
 history:number[][]=[]
 rand(){this.rng=(Math.imul(1664525,this.rng)+1013904223)>>>0;return this.rng/4294967296}
 constructor(cfg=defaults){
 this.cfg={...cfg};this.rng=cfg.seed>>>0
 for(let j=0;j<60;j++){
 const x=this.rand()*W,y=this.rand()*H,r=2+this.rand()*6
 for(let i=0;i<N;i++){
 let dx=Math.abs(i%W-x),dy=Math.abs(Math.floor(i/W)-y)
 this.fields[j%5===0?1:0][i]+=Math.exp(-(Math.min(dx,W-dx)**2+Math.min(dy,H-dy)**2)/(r*r))*(j%5===0?3:7*cfg.richness)
 }}
 for(let i=0;i<500;i++)this.cells.push(cell(++this.next,this.rand()*W,this.rand()*H,this.rand()*6.283,zeros(190).map(()=>this.rand()*1.4-.7)))
 this.sample()
 }
 sample(){this.history.push([this.tick,this.cells.length,new Set(this.cells.map(c=>c.root)).size]);if(this.history.length>240)this.history.shift()}
 split(c:Cell){
 const g=c.g.map(v=>this.rand()<this.cfg.mutation?v+(this.rand()-.5)*.5:v)
 const b=cell(++this.next,wrap(c.x+.5*Math.cos(c.a),W),wrap(c.y+.5*Math.sin(c.a),H),c.a+Math.PI,g)
 b.root=c.root;b.parent=c.id;b.gen=c.gen+1;b.e=c.e/=2;b.m=c.m/=2
 return b
 }
 step(){
 const f=this.fields
 for(let j=0;j<3;j++){
 diffuse(f[j],this.tmp,this.cfg.diffusion)
 const old=f[j];f[j]=this.tmp;this.tmp=old
 if(j)for(let i=0;i<N;i++){let loss=f[j][i]*(j===1?.002:.035);f[j][i]-=loss;this.heat+=loss}
 }
 const alive:Cell[]=[],kids:Cell[]=[]
 for(const c of this.cells){
 const i=index(c.x,c.y),l=index(c.x+Math.cos(c.a-.8),c.y+Math.sin(c.a-.8)),r=index(c.x+Math.cos(c.a+.8),c.y+Math.sin(c.a+.8))
 c.input=[c.e/10,c.m/4,...f.flatMap(a=>[Math.tanh(a[l]),Math.tanh(a[r])])]
 const {h,out}=brain(c.g,c.input,c.h);c.h=h;c.out=out;c.age++
 const [drive,turn,eat,emit,poison,divide]=out
 const take=Math.min(f[0][i],eat*.095,(10-c.e)/.7,(6-c.m)/.3)
 f[0][i]-=take;c.e+=take*.7;c.m+=take*.3
 const cost=Math.min(c.e,.014+.018*f[1][i]);c.e-=cost;this.heat+=cost
 const work=.01*Math.abs(drive)+.004*Math.abs(turn),budget=work+.006*(emit+poison)
 const scale=budget?Math.min(1,c.e/budget):1
 c.e=Math.max(0,c.e-budget*scale);this.heat+=work*scale
 f[1][i]+=.006*poison*scale;f[2][i]+=.006*emit*scale
 c.a=(c.a+.22*turn*scale)%(2*Math.PI)
 c.x=wrap(c.x+.23*drive*scale*Math.cos(c.a),W);c.y=wrap(c.y+.23*drive*scale*Math.sin(c.a),H)
 if(c.e<=1e-10){f[0][i]+=c.m+c.e;this.deaths++;continue}
 if(divide>.55&&c.m>=4&&c.e>=5&&this.cells.length+kids.length<2500)kids.push(this.split(c))
 alive.push(c)
 }
 this.cells=alive.concat(kids);if(++this.tick%5===0)this.sample()
 }
 total(){return this.fields.reduce((s,a)=>a.reduce((t,x)=>t+x,s),this.cells.reduce((s,c)=>s+c.e+c.m,this.heat))}
 hash(){
 let v=2166136261
 const add=(x:number)=>{v=Math.imul(v^x,16777619)}
 for(const a of this.fields)for(const x of new Uint8Array(a.buffer))add(x)
 for(const x of JSON.stringify([this.cfg,this.rng,this.tick,this.next,this.deaths,this.heat,this.cells]))add(x.charCodeAt(0))
 return (v>>>0).toString(16).padStart(8,'0')
 }
}
