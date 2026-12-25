import {run,BOSS,BIG,P} from './motor.mjs';
let s=1;const r=()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296},pick=a=>a[r()*a.length|0];
const SM=[...P,'cap','res','uith'],BG=Object.keys(BIG),DO=['0','1','2','3','sparen'],IF=['laag','moe','start','slot'];
const NB=+process.argv[2]||5,NS=+process.argv[3]||18;
const rnd=()=>{const p=[...P].sort(()=>r()-.5).slice(0,4);const pool=BG.filter(b=>p.includes(BIG[b]));const big=[];while(big.length<NB){const x=pick(pool);if(!big.includes(x))big.push(x)}
 const small={};const ks=[...p,'cap','res','uith'];for(let i=0;i<NS;i++){const k=pick(ks);small[k]=(small[k]||0)+1}
 return{parts:p,big,small,orders:[{if:pick(IF),do:pick(DO)},{if:pick(IF),do:pick(DO)}]}};
const mut=b=>{const n=structuredClone(b),x=r();if(x<.25){const i=r()*4|0,j=r()*4|0;[n.parts[i],n.parts[j]]=[n.parts[j],n.parts[i]]}
 else if(x<.35)return{...rnd(),orders:n.orders};
 else if(x<.6){const pool=BG.filter(q=>n.parts.includes(BIG[q])&&!n.big.includes(q));n.big[r()*NB|0]=pick(pool)}
 else if(x<.85){const ks=Object.keys(n.small).filter(k=>n.small[k]>0),k=pick(ks);n.small[k]--;const t=pick([...n.parts,'cap','res','uith']);n.small[t]=(n.small[t]||0)+1}
 else n.orders[r()*2|0]={if:pick(IF),do:pick(DO)};return n};
const score=(b,k)=>{const q=run(b,BOSS[k]);return q.win?1+q.R:q.ver};
for(const k in BOSS){const a=[];for(let q=0;q<80;q++){let b=rnd(),v=score(b,k),i=0,dicht=v;for(;i<3000&&v<=1;i++){const n=mut(b),x=score(n,k);if(x>=v){b=n;v=x}}a.push(i)}a.sort((x,y)=>x-y);console.log(k,'pogingen tot winst: 25%',a[20],'mediaan',a[40],'75%',a[60])}