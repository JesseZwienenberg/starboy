// Proef van de Starboy-motor: puur rekenen, geen beeld.
export const P=['vibora','diesel','zwemmer','smid','slaper','kok'];
export const BIG={
 gifstaart:'vibora',hek:'vibora',linkerkant:'vibora',geduld:'vibora',
 dieselen:'diesel',tweedeadem:'diesel',langelijn:'diesel',vliegwiel:'diesel',
 onderwater:'zwemmer',keerpunt:'zwemmer',stroomlijn:'zwemmer',getij:'zwemmer',
 aambeeld:'smid',gloeiend:'smid',eelt:'smid',balg:'smid',
 winterslaap:'slaper',droomlading:'slaper',diepenacht:'slaper',schemer:'slaper',
 voorraadkast:'kok',restjesdag:'kok',ontbijt:'kok',bouillon:'kok'};
// basis: opbrengst per tel [Kracht,Tempo,Adem,Focus], vermoeidheid per tel
const B={vibora:{o:[.3,1.7,0,2.7],m:4.6},diesel:{o:[0,4.2,.4,0],m:4.4},zwemmer:{o:[.4,.5,3.9,.4],m:4.2},smid:{o:[6.2,0,0,0],m:6.5},slaper:{o:[0,0,.2,1.3],m:.8},kok:{o:[.7,.7,.7,.7],m:3.1}};
export const D=(b,x)=>b.big.includes(x);
export function run(b,boss,trace){
 const has=x=>b.big.includes(x),sm=b.small||{}; // small: per onderdeel aantal gewone sterren
 let cap=14*(1+.03*(sm.cap||0)),R=100*(1+.02*(sm.res||0))*(has('diepenacht')?1.15:1),R0=R;
 const S=boss.leeg?[0,0,0,0]:[5,5,5,5];let rust=0,saved=0,slept=false,sec=false,idle=0,streak=0,insp=boss.leeg?0:1,extra=0,lost=[0,0,0,0];
 const f=b.parts.map(()=>0),up=b.parts.map(()=>0);let mode='gewoon',T=0;const tot=boss.fases.reduce((a,x)=>a+x.n,0);
 for(let i=0;i<boss.fases.length;i++){const fa=boss.fases[i];let eelt=has('eelt'),rested=false;let hold=0;
  for(let t=0;t<fa.n;t++,T++){
   const muur=boss.muur&&T/tot>=.7;let d=fa.d.map(x=>x*(boss.schaal||1));
   if(has('langelijn')&&fa.n>=10)d=d.map(x=>x*.82); if(has('ontbijt')&&i===0)d=[0,0,0,0];
   if(has('onderwater')&&t<3){const s=d.reduce((a,x)=>a+x,0);d=[0,0,s,0]}
   if(extra){const m=d.indexOf(Math.max(...d));d[m]+=extra;extra=0}
   mode='gewoon';for(const o of b.orders||[]){if(o.if==='laag'&&R<R0*.4||o.if==='moe'&&Math.max(...f)>60||o.if==='start'&&i<2||o.if==='slot'&&i>=boss.fases.length-2){mode=o.do;break}}
   const need=mode.length===1?+mode:-1;let link=null;const made=[0,0,0,0];
   for(let p=0;p<b.parts.length;p++){const k=b.parts[p],bs=B[k];
    let want=0;for(let c=0;c<4;c++)if(bs.o[c]>.6&&(S[c]<cap*.75||c===need))want=1; if(k==='slaper')want=1;
    let resting=!want||(mode==='sparen'&&f[p]>25)||(f[p]>=95);
    if(has('winterslaap')&&!resting===false&&f[p]>=95&&!slept){for(let q=0;q<f.length;q++)f[q]=0;slept=true;R=Math.min(R0,R+R0*.2);resting=false}
    if(resting){f[p]=Math.max(0,f[p]-(has('winterslaap')?0:boss.neemmee?4:8)*(link==='kalmte'?2:1));up[p]=0;idle++;if(k==='diesel')streak=0;rested=true;link=null;
      if(has('droomlading')&&k==='slaper'&&0)rust+=0;continue}
    up[p]++;
    let g=(1-.0065*f[p])*(1+.05*(sm[k]||0)),fm=bs.m*(1-.02*(sm.uith||0));
    if(p===0&&k==='vibora'&&has('linkerkant'))g*=1.4;
    if(p===b.parts.length-1)g*=1.15;
    if(!muur){if(link==='hitte'){g*=1.3;fm*=1.5}if(link==='ritme')fm*=.55;if(link==='zuurstof'){g*=1.12;fm*=.8}}
    if(link==='kalmte')fm*=.6;
    if(k==='diesel'){g*=.7+Math.min(.6,up[p]*.05);if(has('dieselen'))g*=1+.1*Math.min(streak,8);if(has('vliegwiel'))g*=1+f[p]/150}
    if(k==='smid'&&has('gloeiend')){g*=1+.05*Math.min(up[p],14);S[3]=Math.max(0,S[3]-.4)}
    if(k==='smid'&&has('balg')){g*=1.35;S[2]=Math.max(0,S[2]-1)}
    if(k==='zwemmer'&&has('getij'))g*=(T%8<4)?1.9:.5;
    if(k==='slaper'&&has('schemer'))g*=mode==='sparen'?2.4:1;
    if(boss.leeg&&insp<1&&bs.o[3]<=.6)g*=.12;
    if(muur&&boss.muur)fm*=1.35;
    let o=bs.o.map(x=>x*g);
    if(k==='vibora'){if(has('geduld')){const h=t%5===4;o=o.map(x=>h?x*6.2:x*.0)}if(has('gifstaart')&&up[p]%3===0){o=o.map(x=>x*2.2);}
      if(has('gifstaart')&&up[p]%3===0)S[3]=Math.max(0,S[3]-1.2)}
    if(link==='draai'){const s=o.reduce((a,x)=>a+x,0),m=d.indexOf(Math.max(...d));o[m]+=s*.3}
    if(link==='voeding'){let m=0;for(let c=0;c<4;c++)if(S[c]>S[m])m=c;const x=Math.min(1.5,S[m]*.2);const w=o.indexOf(Math.max(...o));S[m]-=x;o[w]+=x*1.25}
    if(k==='kok'){let m=0,n=0;for(let c=0;c<4;c++){if(S[c]-2.5*d[c]>S[m]-2.5*d[m])m=c;if(S[c]-2.5*d[c]<S[n]-2.5*d[n])n=c}const x=Math.min(has('restjesdag')?3.2:1.9,S[m]*.5);S[m]-=x;S[n]+=x*(has('restjesdag')?.85:.8);if(has('bouillon'))rust+=x*.35}
    if(k==='slaper'){rust+=1.1*g;if(has('droomlading')&&T%4===3)rust+=4;if(has('droomlading'))o=o.map(x=>x*.45)}
    if(k==='smid'&&has('aambeeld')){if(i<boss.fases.length-1){saved+=o[0]*.7;o[0]=0}else{o[0]+=saved/fa.n}}
    for(let c=0;c<4;c++)made[c]+=o[c];
    f[p]=Math.min(100,f[p]+fm);link={smid:'hitte',diesel:'ritme',zwemmer:'zuurstof',slaper:'kalmte',vibora:'draai',kok:'voeding'}[k];if(link==='hitte'&&muur)link=null}
   if(boss.leeg&&insp<1)insp+=made[3]/42;
   // rust verdelen over het moeste onderdeel
   if(has('keerpunt')){if(rust>=6){let m=f.indexOf(Math.max(...f));f[m]=Math.max(0,f[m]-rust*1.6*2.2);R=Math.min(R0,R+rust*.12);rust=0}}
   else if(rust>0){let m=f.indexOf(Math.max(...f));const u=Math.min(rust,3);f[m]=Math.max(0,f[m]-u*2.2);rust-=u}
   for(let c=0;c<4;c++)S[c]=S[c]+made[c];
   let tek=0;for(let c=0;c<4;c++){const s=Math.min(S[c],d[c]);S[c]-=s;let q=d[c]-s;if(q>.01&&c===1&&has('stroomlijn')){const a=Math.min(S[2],q);S[2]-=a;q-=a}tek+=q;lost[c]+=q}
   if(tek>.05){if(eelt){eelt=false;tek=0}if(has('hek')&&(T*7919%10)<3)tek*=.2;tek*=(boss.fout||1);if(has('tweedeadem')&&!sec&&R<R0*.25){sec=true;S[2]+=20;S[1]+=6}R-=tek*1.6}
   let over=0;for(let c=0;c<4;c++){if(S[c]>cap){over+=S[c]-cap;if(!has('voorraadkast'))S[c]=cap;else S[c]=Math.min(S[c],cap*1.35)}}
   if(boss.kaats&&over>.6)extra=Math.min(6,over*.9);
   if(trace)trace.push({T,i,R:+R.toFixed(1),S:S.map(x=>+x.toFixed(1)),f:f.map(Math.round),mode,tek:+tek.toFixed(2)});
   if(R<=0)return{win:false,ver:T/tot,R:0,lost};
  }
  if(!rested)streak++;else streak=0;
  if(!has('voorraadkast'))for(let c=0;c<4;c++)S[c]*=.7;
  if(!boss.neemmee)for(let p=0;p<f.length;p++)f[p]*=has('winterslaap')?1:.65;
 }
 return{win:true,ver:1,R:R/R0,lost}}
const F=(n,...d)=>({n,d});
export const BOSS={
 muur:{schaal:3.15,muur:true,fases:[F(8,0,3.4,.6,0),F(8,0,3.4,1,0),F(10,0,3.8,1,0),F(8,1.6,2.6,1,0),F(10,0,3.8,1.4,0),F(8,0,3.4,1.2,1),F(8,1,3,1.6,1.4),F(10,0,3.4,1.8,1.6)]},
 acht:{schaal:2.34,neemmee:true,fases:[F(6,0,1.5,4,0),F(6,5,1,0,0),F(6,5,1,0,0),F(6,1,3,1.5,0),F(6,0,1,4.5,0),F(6,4.5,2,0,0),F(6,3.5,2.5,0,.5),F(6,1.5,0,0,5)]},
 tennis:{schaal:3.17,kaats:true,fout:1.6,fases:[F(8,0,2,0,2.2),F(8,0,2,.6,2.2),F(8,1,2,0,2.2),F(8,0,2,.8,2.4),F(8,1,2.2,0,2.4),F(8,1,2,.6,2.6),F(8,0,2.6,.6,2.8)]},
 leeg:{schaal:3.11,leeg:true,fases:[F(8,0,0,0,1),F(8,0,0,0,2.2),F(8,0,1.4,0,3),F(8,2.4,1.4,0,2),F(8,3,0,1.2,2.2),F(8,2,2.6,0,1.6),F(8,2,2,1,3)]}};
