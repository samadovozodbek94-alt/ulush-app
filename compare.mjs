import {settle} from './core.mjs';
import {dates} from './stats.mjs';
for(let m of ['month','week','year','custom'])console.log(m,dates(m,'2024-02-29','2024-03-02'))
function optimum(v){
 const s=new Array(1<<v.length).fill(0),g=s.slice()
 for(let a=1;a<s.length;a++){
 const b=a&-a;s[a]=s[a^b]+v[Math.log2(b)]
 for(let k=a;k;k&=k-1)g[a]=Math.max(g[a],g[a^(k&-k)])
 if(!s[a])g[a]++
 }
 return v.length-g.at(-1)
}
let seed=5;const rnd=()=> (seed=seed*16807%2147483647)
for(let n=5;n<=10;n++){
for(let i=0;i<500;i++){
const v=Array.from({length:n-1},()=>rnd()%101-50);v.push(-v.reduce((a,b)=>a+b))
if(settle(v).length!==optimum(v))throw Error(v)
}}
console.log('passed 3000')
