// Traces each country's outline into a grid holding exactly as many blocks as the page draws emoji.
// Run after extract.py. The USA grid is drawn by hand; it must be redrawn if the US emoji count changes.
import fs from 'fs';import * as t from 'topojson-client';import {geoAzimuthalEqualArea,geoArea,geoCentroid,geoDistance,geoPath,geoContains} from 'd3-geo';
import {createRequire} from 'module';const iso=createRequire(import.meta.url)('i18n-iso-countries');
const w=JSON.parse(fs.readFileSync(new URL('../node_modules/world-atlas/countries-10m.json',import.meta.url)));
const F=t.feature(w,w.objects.countries).features;
const polys=f=>f.geometry.type=='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;
const P={};for(const f of F){const n=f.properties.name;let c=n=='Kosovo'?'XKX':n=='Somaliland'?'SOM':n=='N. Cyprus'?'CYP':f.id&&iso.numericToAlpha3(f.id);if(c)(P[c]??=[]).push(...polys(f));}
const mk=c=>({type:'Polygon',coordinates:c});
const box=(c,x0,y0,x1,y1)=>{const o=[];P[c]=P[c].filter(p=>{const [x,y]=geoCentroid(mk(p));const k=x>x0&&x<x1&&y>y0&&y<y1;if(k)o.push(p);return !k});return o};
P.GUF=box('FRA',-55,1,-50,7);P.GLP=box('FRA',-62,15.7,-61,16.6);P.MTQ=box('FRA',-61.4,14.2,-60.7,15);P.REU=box('FRA',55,-22,56,-20);
const cr=box('RUS',32,44,36.7,46.5);console.log('crimea polys',cr.length,'UKR has',geoContains({type:'MultiPolygon',coordinates:P.UKR},[34.2,45.2]));P.UKR.push(...cr);
const rows=JSON.parse(fs.readFileSync(new URL('../data/capacity.json',import.meta.url))).rows;const by={};for(const r of rows)(by[r.iso3]??=[]).push(r);
const UNITS=[.01,.02,.05,.1,.2,.5,1,2,5,10,20,50,100];
const wide={MDV:400,NOR:.15,MYS:1,GNQ:1.2,CPV:2,COM:1.5,STP:3,FRO:1,JPN:.5,IDN:.6,PHL:.6,TTO:1,ATG:3,KNA:1,NZL:.5,SLB:1,VUT:1,FJI:1,SYC:.6,BHS:.6,TCA:1,VGB:1,VIR:3};
// join pieces of a mainland: add the best-covered gap cell, drop the least-covered edge cell
const bridge=b=>{for(let k=0;k<25;k++){const K=new Set(b.on.map(o=>o[1]+','+o[2])),n0=comps(K);if(n0<2)return;let pick;for(const o of b.C)if(!K.has(o[1]+','+o[2])){const n=comps(new Set([...K,o[1]+','+o[2]]));if(n<n0&&(!pick||n<pick[0]))pick=[n,o]}if(!pick||pick[1][0]<.12)return;const on=[...b.on,pick[1]];on.sort((a,c)=>a[0]-c[0]);const i=on.findIndex(o=>o!==pick[1]&&comps(new Set(on.filter(q=>q!==o).map(q=>q[1]+','+q[2])))<=pick[0]);if(i<0)return;on.splice(i,1);b.on=on}};
const comps=K=>{const T=new Set(K);let n=0;while(T.size){n++;const q=[T.values().next().value];T.delete(q[0]);while(q.length){const [x,y]=q.pop().split(',').map(Number);for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const k=(x+a)+','+(y+b);if(T.delete(k))q.push(k)}}}return n};
const out={},info={};
for(const [c,rs] of Object.entries(by)){
 const tot=rs.reduce((a,r)=>a+r.capacity_gw,0),u=UNITS.find(u=>tot/u<=150);
 const N=rs.reduce((a,r)=>a+Math.round(r.capacity_gw/u+1e-9),0);info[c]=[rs[0].country,rs[0].year,+tot.toFixed(2),u,N];
 if(c=='USA'){out[c]='.######............|###########......#.|############.#..##.|############.####..|#################..|#################..|.###############...|..##############...|....###########....|......######..#....|........##....#....'.split('|');continue}
 if(!P[c]){console.log('NO SHAPE',c);continue}
 let L=P[c].map(p=>({p,a:geoArea(mk(p)),v:p[0].filter((_,i)=>i%Math.ceil(p[0].length/60)==0)})).sort((a,b)=>b.a-a.a);
 const keep=[L.shift()];const diam=()=>{const v=keep.flatMap(k=>k.v).filter((_,i,a)=>i%Math.ceil(a.length/80)==0);let d=0;for(const a of v)for(const b of v)d=Math.max(d,geoDistance(a,b));return d};
 L=L.slice(0,150);for(let go=true;go;){go=false;const D=diam()*(wide[c]??.33);L=L.filter(l=>{if(keep.some(k=>k.v.some(a=>l.v.some(b=>geoDistance(a,b)<=D)))){keep.push(l);go=true;return false}return true})}
 const g={type:'MultiPolygon',coordinates:keep.map(k=>k.p)},[cx,cy]=geoCentroid(g);
 const pr=geoAzimuthalEqualArea().rotate([-cx,-cy]).precision(.1).fitSize([260,260],g);
 const rings=[];let r;const ctx={moveTo(x,y){rings.push(r=[[x,y]])},lineTo(x,y){r.push([x,y])},closePath(){},arc(){}};geoPath(pr,ctx)(g);
 const Q=262,m=new Uint8Array(Q*Q);for(let y=0;y<Q;y++){const xs=[];for(const R of rings)for(let i=0,j=R.length-1;i<R.length;j=i++){const [ax,ay]=R[i],[bx,by]=R[j];if((ay>y+.5)!=(by>y+.5))xs.push(ax+(y+.5-ay)*(bx-ax)/(by-ay))}xs.sort((a,b)=>a-b);for(let k=0;k+1<xs.length;k+=2)for(let x=Math.max(0,Math.ceil(xs[k]-.5));x<=xs[k+1]-.5&&x<Q;x++)m[y*Q+x]=1}
 if(!m.some(v=>v)||c=='KIR')for(const R of rings)for(const [x,y] of R)for(const [dx,dy] of [[0,0],[1,0],[0,1],[1,1]])m[Math.min(Q-1,y+dy|0)*Q+Math.min(Q-1,x+dx|0)]=1;
 const DR={MDV:5,BHS:9,CPV:9}[c];if(DR){const d=m.slice();for(let y=0;y<Q;y++)for(let x=0;x<Q;x++)if(d[y*Q+x])for(let a=-DR;a<=DR;a++)for(let b=-DR;b<=DR;b++)if(y+a>=0&&y+a<Q&&x+b>=0&&x+b<Q)m[(y+a)*Q+x+b]=1}
 const big=keep[0].a/keep.reduce((a,k)=>a+k.a,0)>.85;
 const I=new Float64Array((Q+1)*(Q+1));for(let y=0;y<Q;y++)for(let x=0;x<Q;x++)I[(y+1)*(Q+1)+x+1]=m[y*Q+x]+I[y*(Q+1)+x+1]+I[(y+1)*(Q+1)+x]-I[y*(Q+1)+x];
 const A=I[Q*(Q+1)+Q];if(!A){console.log('EMPTY',c);continue}
 const cl=v=>v<0?0:v>Q?Q:v|0,S=(x0,y0,x1,y1)=>I[cl(y1)*(Q+1)+cl(x1)]-I[cl(y0)*(Q+1)+cl(x1)]-I[cl(y1)*(Q+1)+cl(x0)]+I[cl(y0)*(Q+1)+cl(x0)];
 let best;const c0=Math.sqrt(A/N);
 for(const f of [.7,.75,.8,.85,.9,.94,.97,1,1.03,1.06,1.1,1.15,1.2,1.3,1.45])for(let ox=0;ox<8;ox++)for(let oy=0;oy<8;oy++){
  const s=c0*f,n=Math.ceil(Q/s)+1,C=[];for(let y=0;y<n;y++)for(let x=0;x<n;x++){const X=(x-ox/8)*s,Y=(y-oy/8)*s,v=S(Math.round(X),Math.round(Y),Math.round(X+s),Math.round(Y+s))/(s*s);if(v>.02)C.push([v,x,y])}
  if(C.length<N)continue;C.sort((a,b)=>b[0]-a[0]);const on=C.slice(0,N),inA=on.reduce((a,o)=>a+o[0],0);
  const K=new Set(on.map(o=>o[1]+','+o[2]));const iso1=on.filter(o=>![[1,0],[-1,0],[0,1],[0,-1]].some(d=>K.has((o[1]+d[0])+','+(o[2]+d[1])))).length;
  const e=((N-inA)*s*s+(A-inA*s*s))/A+(N>8?iso1*.012:0)+(big&&N>8?(comps(K)-1)*.03:0);
  if(!best||e<best.e)best={e,on,C}}
 if(best&&big&&N>8)bridge(best);
 if(!best){console.log('NOFIT',c,N);continue}
 const X=best.on.map(o=>o[1]),Y=best.on.map(o=>o[2]),x0=Math.min(...X),y0=Math.min(...Y),G=Array.from({length:Math.max(...Y)-y0+1},()=>Array(Math.max(...X)-x0+1).fill('.'));for(const o of best.on)G[o[2]-y0][o[1]-x0]='#';
 out[c]=G.map(r=>r.join(''));info[c].push(+best.e.toFixed(2))}
const trim=G=>{G=G.map(r=>[...r]);const X=G.flatMap(r=>r.flatMap((v,x)=>v=='#'?[x]:[])),a=Math.min(...X),b=Math.max(...X);G=G.map(r=>r.slice(a,b+1).join(''));while(!G[0].includes('#'))G.shift();while(!G.at(-1).includes('#'))G.pop();return G.join('|')};
fs.writeFileSync(new URL('../shapes.js',import.meta.url),'// Generated by scripts/shapes.mjs. Blocky outline of each country, with exactly as many blocks as the page draws emoji.\nwindow.CAP_SHAPES = '+JSON.stringify(Object.fromEntries(Object.entries(out).map(([k,v])=>[k,trim(v)]))).replaceAll('","','",\n"')+';\n');
for(const c in out)if(out[c].join('').split('#').length-1!=info[c][4])console.log('COUNT',c);
