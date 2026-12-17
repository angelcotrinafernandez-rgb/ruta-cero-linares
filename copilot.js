'use strict';

function createCopilot({getRoute,getReturn,getLegSeconds,saveRoute,getProof,getFailure,complete,phoneControl,makeNode,arrive}) {
 const panel=document.getElementById('copilot');
 const el=id=>document.getElementById('copilot-'+id);
 const start=el('start'), launch=el('open'), arrival=el('arrive');
 const posKey='rutacero-copiloto-posicion-v1';
 let route=[], routeKey='', run=null, index=-1, utterance=null, voiceTimer;
 const time=new Intl.DateTimeFormat('es-ES',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Europe/Madrid'});
 const synth=window.speechSynthesis;
 const supported=Boolean(synth&&window.SpeechSynthesisUtterance);
 const voice=()=>{
  const local=synth?.getVoices().filter(v=>v.localService&&/^es(?:[-_]|$)/i.test(v.lang))??[];
  return local.find(v=>/^es[-_]ES$/i.test(v.lang))??local.find(v=>/^es$/i.test(v.lang))??local[0];
 };
 const noVoice='No hay voz local en español disponible. Puedes seguir las indicaciones en pantalla o instalar una en los ajustes del dispositivo y volver a pulsar Repetir indicación.';
 const speechError='La voz no se pudo reproducir. Revisa los ajustes de voz del dispositivo o sigue la indicación en pantalla.';
 const readRun=(key=routeKey,length=route.length)=>{
  try{
   const saved=JSON.parse(sessionStorage.getItem(posKey));
   if(saved?.route===key&&Number.isInteger(saved.index)&&saved.index>=0&&saved.index<=length&&Number.isFinite(saved.departure)&&Number.isInteger(saved.service)&&saved.service>=0&&saved.service<=30&&Array.isArray(saved.arrivals))return saved;
  }catch{/* No hay un recorrido guardado. */}
  return null;
 };
 function remember(){try{sessionStorage.setItem(posKey,JSON.stringify({...run,route:routeKey,index}));}catch{/* Sigue funcionando sin almacenamiento de sesión. */}}
 function schedule(){
  if(!run||!route[index])return '';
  const legs=Array.from({length:index+1},(_,i)=>getLegSeconds(i));
  if(!legs.every(n=>Number.isFinite(n)&&n>=0))return '';
  const eta=run.departure+(legs.reduce((a,b)=>a+b,0)+index*run.service*60)*1000;
  const arrived=run.arrivals[index];
  const comparison=Number.isFinite(arrived)?arrived:Date.now()+legs.at(-1)*1000;
  const offset=Math.trunc((comparison-eta)/60000), count=Math.abs(offset);
  const unit=count===1?'minuto':'minutos';
  el('eta').textContent=time.format(eta);
  el('pace').dataset.late=String(offset>0);
  el('pace').textContent=offset>0?`+${count} min de retraso`:offset<0?`${count} min de adelanto`:'Vas bien de tiempo';
  el('time-basis').textContent=Number.isFinite(arrived)?`Llegada marcada a las ${time.format(arrived)} · hora peninsular`:'Respecto al plan · hora peninsular';
  if(Number.isFinite(arrived))return offset>0?`Llegaste con ${count} ${unit} de retraso.`:offset<0?`Llegaste con ${count} ${unit} de adelanto.`:'Llegaste a tiempo.';
  return offset>0?`Llevas ${count} ${unit} de retraso respecto al plan.`:offset<0?`Vas bien de tiempo. Llevas ${count} ${unit} de adelanto.`:'Vas bien de tiempo.';
 }
 function stopSpeech(){
  clearTimeout(voiceTimer);
  if(utterance){utterance=null;synth.cancel();}
  el('speech').textContent='';
 }
 function speak(){
  stopSpeech();
  const timing=schedule();
  const p=route[index];if(!p||!panel.open||document.hidden)return;
  if(!supported){el('speech').textContent='Este navegador no admite la voz. Sigue las indicaciones en pantalla.';return;}
  const currentVoice=voice();if(!currentVoice){el('speech').textContent=noVoice;return;}
  const parcel=p.parcel?.replace(/[\p{L}\d]/gu,'$& ').replace(/[-_/]+/g,',').trim();
  const text=`${timing} Parada ${index+1} de ${route.length}. ${p.name}${p.unit?`, ${p.unit}`:''}, Linares. ${p.recipient?`Destinatario: ${p.recipient}.`:'Falta el destinatario.'} ${p.phone?`Teléfono de contacto: ${p.phone}.`:''} ${parcel?`Paquete: ${parcel}.`:'Falta el número de paquete.'} ${getProof(p.id)?'Albarán ya firmado.':getFailure(p)?`No entregada. ${getFailure(p).reason}.`:''}`;
  const say=new SpeechSynthesisUtterance(text);
  say.lang=currentVoice.lang;say.voice=currentVoice;say.rate=.92;
  utterance=say;
  const done=msg=>{if(utterance!==say)return;clearTimeout(voiceTimer);utterance=null;el('speech').textContent=msg;};
  say.onstart=()=>{if(utterance===say){clearTimeout(voiceTimer);el('speech').textContent='Reproduciendo indicación…';}};
  say.onend=()=>done('');
  say.onerror=()=>done(speechError);
  el('speech').textContent='Preparando la voz…';
  voiceTimer=setTimeout(()=>{if(utterance===say){stopSpeech();el('speech').textContent=speechError;}},4500);
  try{synth.speak(say);}catch{done(speechError);}
 }
 function render(){
  const p=route[index], end=index>=route.length;
  el('intro').hidden=index>=0;el('route').hidden=!p;el('finish').hidden=!end;
  if(end){
   const signed=route.filter(stop=>getProof(stop.id)).length, failed=route.filter(stop=>getFailure(stop)).length, pending=route.length-signed-failed;
   el('summary').textContent=`${signed} de ${route.length} entregas con albarán firmado.${failed?` ${failed} no entregada${failed===1?'':'s'}.`:''} ${pending===0?'No hay entregas pendientes.':pending===1?'Queda 1 entrega pendiente.':`Quedan ${pending} entregas pendientes.`}`;
   el('return').hidden=!getReturn();el('review').hidden=!pending;
   return;
  }
  if(!p)return;
  const signed=Boolean(getProof(p.id)), failed=getFailure(p), missing=!signed&&!complete(p);
  el('position').textContent=`PARADA ${String(index+1).padStart(2,'0')} / ${String(route.length).padStart(2,'0')}`;
  el('state').textContent=signed?'✓ Firmado':failed?'NO ENTREGADA · '+failed.reason:missing?'Faltan datos':'Pendiente de firma';
  el('state').dataset.state=signed?'signed':failed?'failed':missing?'missing':'pending';
  el('progress').max=route.length;el('progress').value=index+1;
  el('address').textContent=p.name;el('unit').textContent=[p.unit,'Linares, Jaén'].filter(Boolean).join(' · ');
  // Usa el punto del portal o el pin manual. Maps puede tomar la ubicación actual como origen.
  const directions=new URL('https://www.google.com/maps/dir/');
  directions.search=new URLSearchParams({api:'1',destination:`${p.lat},${p.lon}`,travelmode:'driving',dir_action:'navigate'});
  el('maps').href=directions.href;
  el('recipient').textContent=p.recipient||'Sin indicar';el('parcel').textContent=p.parcel||'Sin indicar';const phone=el('phone');phone.replaceChildren();if(p.phone){phone.append(makeNode('span','phone-number',p.phone),' ',phoneControl(p));}else phone.textContent='Sin indicar';
  arrival.textContent=signed?'He llegado · Ver albarán':failed&&!failed.assigned?'Ver no entrega':missing?'He llegado · Completar datos':'He llegado · Firmar albarán';
  el('next').replaceChildren(index+1<route.length?'Siguiente →':'Ver resumen →');
  schedule();
  el('prev').disabled=index===0;el('repeat').disabled=!supported;
 }
 function go(to){index=to;remember();render();if(route[index])speak();else{stopSpeech();(el('review').hidden?el('close'):el('review')).focus();}}
 function sync(){
  const points=getRoute();
  launch.disabled=!points.length;
  launch.title=points.length?'Abrir modo copiloto':'Calcula la ruta para abrir el modo copiloto';
  if(!panel.open)return;
  if(!points.length){stopSpeech();panel.close();return;}
  route=points;render();
 }
 function reset(){run=null;stopSpeech();if(panel.open)panel.close();try{sessionStorage.removeItem(posKey);}catch{/* Sin almacenamiento. */}}
 launch.addEventListener('click',()=>{
  route=getRoute();if(!route.length)return;
  routeKey=JSON.stringify(route.map(p=>p.id));index=-1;
  run=readRun();
  el('intro-title').textContent=run?'Retoma tu recorrido':'Tu ruta, parada a parada';
  el('service-label').hidden=Boolean(run);el('service').disabled=Boolean(run);
  start.textContent=run?'Continuar ruta':supported?'Iniciar guía por voz':'Iniciar guía';
  render();panel.showModal();start.focus();
 });
 el('settings').addEventListener('submit',e=>{e.preventDefault();if(!run){run={departure:Date.now(),service:el('service').valueAsNumber,arrivals:[]};saveRoute();}go(run.index??0);if(route[index])arrival.focus();});
 el('close').addEventListener('click',()=>{stopSpeech();panel.close();});
 panel.addEventListener('cancel',stopSpeech);
 panel.addEventListener('close',()=>{if(!panel.open)stopSpeech();});
 arrival.addEventListener('click',()=>{const p=route[index];if(p){stopSpeech();if(!Number.isFinite(run.arrivals[index])){run.arrivals[index]=Date.now();remember();}schedule();arrive(p,arrival);}});
 el('repeat').addEventListener('click',speak);
 el('next').addEventListener('click',()=>{if(index<route.length)go(index+1);});
 el('prev').addEventListener('click',()=>{if(index>0)go(index-1);});
 el('review').addEventListener('click',()=>{const i=route.findIndex(p=>!getProof(p.id)&&!getFailure(p));if(i!==-1){go(i);arrival.focus();}});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopSpeech();else if(panel.open)schedule();});
 if(supported)voice(); // Carga el catálogo de voces antes del primer gesto.
 function snapshot(){
  const points=getRoute(), saved=readRun(JSON.stringify(points.map(p=>p.id)),points.length);
  const proofs=points.map(p=>getProof(p.id));
  const signed=proofs.filter(Boolean).length, total=points.length;
  const index=saved?.index??-1, place=points[index]?.name;
  const at=Math.max(0,...(saved?.arrivals??[]).filter(Number.isFinite),...proofs.filter(Boolean).map(p=>Date.parse(p.at)));
  const status=!total?'unplanned':index<0?'pending':index>=total?(signed===total?'done':'review'):proofs[index]?'signed':Number.isFinite(saved.arrivals[index])?'arrived':'driving';
  return {index,place,at,status,signed,total};
 }
 return {sync,reset,snapshot};
}
