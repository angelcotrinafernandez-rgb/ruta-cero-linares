'use strict';

function setupCentral(snapshot) {
 const byId=id=>document.getElementById('central-'+id);
 const dialog=document.getElementById('central');
 const labels={driving:'En camino',arrived:'En parada',signed:'Albarán firmado',done:'Ruta finalizada',pending:'Por iniciar',unplanned:'Sin ruta calculada',review:'Pendientes de firma'};
 const fleet=[
  {name:'Irene Roldán',route:'RC-21',total:14,index:5,signed:5,status:'driving',places:['Calle Santiago, 14','Calle Cervantes, 10','Calle Viriato, 1']},
  {name:'Diego Serrano',route:'RC-22',total:12,index:7,signed:7,status:'arrived',places:['Calle Canalejas, 1','Calle Velarde, 1','Calle Baños, 1']},
  {name:'Clara Funes',route:'RC-23',total:10,index:10,signed:10,status:'done',places:['Calle Granada, 1']}
 ];
 let step=0;
 const stamp=new Intl.DateTimeFormat('es-ES',{hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23',timeZone:'Europe/Madrid'});
 const make=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
 function card(p){
  const cell=make('li','central-person');
  const top=make('div','central-person-head'), who=make('div','central-who');
  const initials=p.name.split(' ').slice(0,2).map(x=>x[0]).join('');
  const avatar=make('span','central-avatar',initials);avatar.setAttribute('aria-hidden','true');
  const title=make('div');title.append(make('h4','',p.name),make('small','central-code',p.route));
  who.append(avatar,title);
  const badge=make('span','central-badge',labels[p.status]);badge.dataset.state=p.status;top.append(who,badge);
  const stop=p.index<p.total?`${p.index+1} / ${p.total}`:'Fin de ruta';
  const location=make('div','central-stop');location.append(make('span','copilot-label','PARADA'),make('strong','',p.index>=0&&p.total?stop:'Sin iniciar'),make('small','',p.place||(p.total?'Sin parada registrada':'Calcula una ruta para empezar')));
  const score=make('div','central-score'), count=make('div','central-score-count');count.append(make('span','','Entregas firmadas'),make('strong','',p.total?`${p.signed} / ${p.total}`:'Sin ruta'));
  const progress=make('progress');progress.max=p.total||1;progress.value=p.signed;progress.setAttribute('aria-label',`Entregas firmadas de ${p.name}`);score.append(count,progress);
  cell.append(top,location,score);return cell;
 }
 function render(){
  byId('fleet').replaceChildren(...fleet.map(p=>card({...p,place:p.index<p.total?p.places[(p.index-p.firstIndex)%p.places.length]:p.places.at(-1)})));
  const signed=fleet.reduce((n,p)=>n+p.signed,0), total=fleet.reduce((n,p)=>n+p.total,0);
  byId('running').textContent=fleet.filter(p=>p.status!=='done').length;
  byId('signed').textContent=`${signed} / ${total}`;
  byId('finished').textContent=fleet.filter(p=>p.status==='done').length;
  const local=snapshot();
  byId('local').replaceChildren(card({...local,name:'Ruta de este navegador',route:local.at?`Último registro: ${stamp.format(local.at)} · hora peninsular`:'Solo en este navegador'}));
  byId('advance').disabled=fleet.every(p=>p.status==='done');
 }
 for(const p of fleet)p.firstIndex=p.index;
 byId('advance').addEventListener('click',()=>{
  const active=fleet.filter(p=>p.status!=='done');if(!active.length)return;
  const p=active[step%active.length];step++;
  if(p.status==='driving')p.status='arrived';
  else if(p.status==='arrived'){p.signed++;p.status='signed';}
  else{p.index++;p.status=p.index===p.total?'done':'driving';}
  render();byId('event').textContent=`Movimiento simulado ${step}: ${p.name} · ${labels[p.status]}.`;
 });
 byId('open').addEventListener('click',()=>{render();dialog.showModal();});
 byId('close').addEventListener('click',()=>dialog.close());
 return {refresh(){if(dialog.open)render();}};
}
