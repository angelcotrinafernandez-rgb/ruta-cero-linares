'use strict';
self.postMessage && importScripts('map-data.js');
const {v:V,e:E,r:R}=typeof self !== 'undefined' ? self.LINARES : globalThis.LINARES;
const OUT=Array.from({length:V.length},()=>[]), rules=new Map();
E.forEach(([a],i)=>OUT[a].push(i));
for(const [via,from,to,type] of R){const key=via+':'+from;if(!rules.has(key))rules.set(key,[]);rules.get(key).push([to,type]);}
const ALLOWED=E.map(([from,at,mm,ss,way])=>{
  const reg=rules.get(at+':'+way)||[], only=reg.filter(x=>x[1].startsWith('only_'));
  return OUT[at].filter(i=>{
    const [_,to,__,___,toWay]=E[i], reverse=to===from;
    if(only.length&&!only.some(([w,t])=>w===toWay&&(t==='only_u_turn'?reverse:!reverse)))return false;
    return !reg.some(([w,t])=>w===toWay&&t.startsWith('no_')&&(t==='no_u_turn'?reverse:t==='no_straight_on'? !reverse:true));
  });
});
function delta(a,b){return Math.hypot((a[0]-b[0])*111200,(a[1]-b[1])*87500);}
function snap(p){let id=-1,dist=Infinity;for(let i=0;i<V.length;i++){if(!OUT[i].length)continue;const d=delta(V[i],p);if(d<dist){dist=d;id=i;}} return {id,dist};}
class Queue{
  constructor(){this.a=[];}
  push(item){const a=this.a;let i=a.length;a.push(item);while(i){const p=(i-1)>>1;if(a[p][0]<=item[0])break;a[i]=a[p];i=p;}a[i]=item;}
  pop(){const a=this.a,ret=a[0],end=a.pop();if(a.length){let i=0;while(i*2+1<a.length){let j=i*2+1;if(j+1<a.length&&a[j+1][0]<a[j][0])j++;if(a[j][0]>=end[0])break;a[i]=a[j];i=j;}a[i]=end;}return ret;}
}
function shortest(src,dest){const costs=new Float64Array(E.length).fill(Infinity), prev=new Int32Array(E.length).fill(-1), pq=new Queue(), result=new Map([[src,{cost:0,tail:-1}]]), remaining=new Set(dest);remaining.delete(src);
  for(const i of OUT[src]){costs[i]=E[i][3];pq.push([costs[i],i]);}
  while(pq.a.length&&remaining.size){const [time,ix]=pq.pop();if(time!==costs[ix])continue;const [from,at]=E[ix];if(remaining.delete(at))result.set(at,{cost:time,tail:ix});
    for(const ni of ALLOWED[ix]){const turn=E[ni][1]===from?10:E[ni][4]!==E[ix][4]?1.5:0;const newtime=time+E[ni][3]+turn;if(newtime<costs[ni]){costs[ni]=newtime;prev[ni]=ix;pq.push([newtime,ni]);}}
  }
  function trace(to){const r=result.get(to);if(!r)throw Error('No se encontró un recorrido en coche entre dos paradas.');let ix=r.tail,m=0,path=[V[to]];while(ix!==-1){m+=E[ix][2];path.push(V[E[ix][0]]);ix=prev[ix];}return {sec:r.cost,m,path:path.reverse()};}
  return {result,trace};
}
function exact(m,loop){const n=m.length-1,size=1<<n,full=size-1;
 const dp=new Float32Array(size*n).fill(Infinity), p=new Int8Array(size*n).fill(-1);
 for(let j=0;j<n;j++)dp[(1<<j)*n+j]=m[0][j+1];
 for(let mask=1;mask<size;mask++){
    let seen=mask,rest=full^mask;
    while(seen){const jb=seen&-seen,j=31-Math.clz32(jb);seen^=jb;const val=dp[mask*n+j]; let bits=rest;const row=m[j+1];
      while(bits){const kb=bits&-bits,k=31-Math.clz32(kb);bits^=kb;const ix=(mask|kb)*n+k,c=val+row[k+1];if(c<dp[ix]){dp[ix]=c;p[ix]=j;}}
    }
 }
 let end=-1, best=Infinity;for(let j=0;j<n;j++){const c=dp[full*n+j]+(loop?m[j+1][0]:0);if(c<best){end=j;best=c;}}
 if(end<0)throw Error('No hay un itinerario completo.'); const order=[];let mask=full;while(end>=0){order.push(end+1);const next=p[mask*n+end];mask^=1<<end;end=next;}return [0,...order.reverse()];
}
function total(order,m,loop){let s=0;for(let i=1;i<order.length;i++)s+=m[order[i-1]][order[i]];return s+(loop?m[order.at(-1)][0]:0);}
function heuristic(m,loop){const n=m.length;let best=Array.from({length:n},(_,i)=>i), score=total(best,m,loop);
 for(let forced=1;forced<n;forced++){let a=[0,forced],set=new Set(best.filter(x=>x!==0&&x!==forced));while(set.size){let pick=-1,low=Infinity;for(const i of set)if(m[a.at(-1)][i]<low){low=m[a.at(-1)][i];pick=i;}a.push(pick);set.delete(pick);}let c=total(a,m,loop);if(c<score){score=c;best=a;}}
 for(let sweep=0;sweep<10;sweep++){let changed=false;for(let i=1;i<n;i++)for(let j=i+1;j<n;j++){
  const a=best.slice();a.splice(i,j-i+1,...a.slice(i,j+1).reverse());const c=total(a,m,loop);if(c+0.001<score){changed=true;score=c;best=a;}
 }if(!changed)break;}return best;
}
function solve(points,loop){const s=points.map(x=>snap([x.lat,x.lon]));const far=s.findIndex(x=>x.dist>150);if(far>=0)throw Error('No encontramos una calle transitable cerca de '+points[far].name+'. Edita su ubicación.');
 const ids=s.map(x=>x.id), table=ids.map(x=>shortest(x,ids)), m=table.map((row,i)=>ids.map((id,j)=>row.result.get(id)?.cost??Infinity));
 if(m.some(r=>r.some(x=>!Number.isFinite(x)))){const p=m[0].findIndex((x,j)=>!Number.isFinite(x)||!Number.isFinite(m[j][0]));throw Error('No hay acceso en coche a todas las direcciones'+(p>0?' ('+points[p].name+')':'')+'. Edita la parada o elige un punto próximo a una calle.');}
 const order=points.length<=21?exact(m,loop):heuristic(m,loop), path=loop?[...order,0]:order; const legs=path.slice(1).map((j,i)=>({from:path[i],to:j,...table[path[i]].trace(ids[j])}));
 return {order,legs,seconds:legs.reduce((t,l)=>t+l.sec,0),meters:legs.reduce((t,l)=>t+l.m,0),baseline:total(points.map((_,i)=>i),m,loop),exact:points.length<=21};
}
self.onmessage=({data:{points,loop,ticket}})=>{try{self.postMessage({ticket,result:solve(points,loop)});}catch(e){self.postMessage({ticket,error:e.message});}};
