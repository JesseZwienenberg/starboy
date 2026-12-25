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
const N=30000,sch=[1,1.5,2,2.5,3];
const rs=Array.from({length:N},rnd);const winners={};
for(const k in BOSS){console.log('\n== '+k);const line=[];for(const z of sch){BOSS[k].schaal=z;line.push(z+':'+(100*rs.filter(b=>run(b,BOSS[k]).win).length/N).toFixed(1)+'%')}console.log('willekeurig wint',line.join('  '));
 let doel=null;for(const z of sch){BOSS[k].schaal=z;const w=rs.filter(b=>run(b,BOSS[k]).win).length/N;if(w<.01&&!doel){doel=z}}
 const lo=()=>{let a=.4,c=6;for(let i=0;i<14;i++){const m=(a+c)/2;BOSS[k].schaal=m;const w=rs.filter(b=>run(b,BOSS[k]).win).length/N;w>.005?a=m:c=m}return(a+c)/2};
 BOSS[k].schaal=lo();const w=rs.filter(b=>run(b,BOSS[k]).win);winners[k]=w;console.log('schaal waarbij 0,5% wint:',BOSS[k].schaal.toFixed(2),'winnaars',w.length);
 const cnt=(g)=>{const c={};for(const b of w)for(const x of g(b))c[x]=(c[x]||0)+1;return Object.entries(c).sort((a,b)=>b[1]-a[1]).map(([x,n])=>x+' '+Math.round(100*n/w.length)).join(', ')};
 console.log('onderdelen',cnt(b=>b.parts));console.log('sets',cnt(b=>[[...b.parts].sort().join('+')]).split(', ').slice(0,8).join(' | '));console.log('grote',cnt(b=>b.big));
 // klimmen
 const tops=[];for(let q=0;q<16;q++){let b=rnd(),v=score(b,k);for(let i=0;i<500;i++){const n=mut(b),x=score(n,k);if(x>=v){b=n;v=x}}tops.push([v,b])}tops.sort((a,b)=>b[0]-a[0]);
 console.log('klimmen: win',tops.filter(x=>x[0]>1).length+'/16','top',tops.slice(0,2).map(x=>x[0].toFixed(2)+' '+x[1].parts.join('>')+' ['+x[1].big.join(',')+']').join('\n   '));}
console.log('\n== overlap');for(const a in winners)console.log(a,Object.keys(winners).map(c=>c+' '+Math.round(100*winners[a].filter(b=>run(b,BOSS[c]).win).length/winners[a].length)+'%').join('  '));
console.log('wint van alle vier:',rs.filter(b=>Object.values(BOSS).every(x=>run(b,x).win)).length,'van',N);
let best=0;for(let q=0;q<14;q++){let b=rnd(),g=x=>Object.keys(BOSS).reduce((a,k)=>a+Math.min(1,score(x,k)),0),v=g(b);for(let i=0;i<1000;i++){const n=mut(b),x=g(n);if(x>=v){b=n;v=x}}if(v>=4)best++}console.log('gezocht op één build voor alles:',best+'/14 gelukt');
