import {World,defaults,diffuse,N,brain} from '../src/sims/genesis/core.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
test('seeded hash including hidden states',()=>{
 const run=seed=>{let w=new World({...defaults,seed});for(let i=0;i<120;i++)w.step();return w.hash()}
 assert.equal(run(42),run(42));assert.notEqual(run(42),run(43))
})
test('inheritance and mutation',()=>{
 for(const mutation of [0,1]){
 let w=new World({...defaults,mutation}),p=w.cells[0],b=w.split(p)
 assert.equal(p.id,b.parent);assert.equal(p.root,b.root);assert.equal(b.gen,1)
 assert.notEqual(p.g,b.g);assert.notEqual(p.h,b.h)
 assert.equal(p.g.every((x,i)=>x===b.g[i]),mutation===0)
 assert.equal(b.m+p.m,2);assert.equal(b.e+p.e,6)
 }})
test('ledger over births and deaths',()=>{
 let w=new World(),t=w.total()
 for(let i=0;i<400;i++){w.step();assert.ok(Math.abs(w.total()-t)<1e-6)}
 assert.ok(w.next>500&&w.deaths>0);console.log(w.tick,w.cells.length,w.next,w.deaths,w.hash())
})
test('wraparound diffusion',()=>{
 let a=new Float64Array(N),b=a.slice();a[0]=1;diffuse(a,b,.125)
 assert.equal(b[99],.125);assert.equal(b[N-100],.125);assert.equal(b[0],.5);assert.equal(b.reduce((x,y)=>x+y),1)
})
test('bounded actions and stores',()=>{
 let w=new World()
 for(let i=0;i<150;i++){w.step();for(const c of w.cells){
 assert.ok(c.out.every((v,j)=>v>=(j<2?-1:0)&&v<=1))
 assert.ok(c.e>=0&&c.e<=10.000001&&c.m<=6.000001&&c.m>0)
 }for(const f of w.fields)assert.ok(f.every(x=>x>=0))}
})
