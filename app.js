'use strict';
const $=id=>document.getElementById(id), ui={};
for(const id of ['reset','count','time','distance','saving','add','depot','loop','route-meta','stops','clear','optimize','status','map','fit','editor','editor-title','edit-form','close','search','matches','picked','edit-error','pin','save','pin-banner','pin-cancel'])ui[id]=$(id);
const key='rutacero-linares-v1', uid=()=>crypto.randomUUID?.() || Date.now().toString(36)+Math.random().toString(36).slice(2);
const point=(tuple,id)=>({id,name:tuple[0],lat:tuple[1],lon:tuple[2]});
const sampleNames=[
 ['Lucía Montalbán Ríos','Daniel Robles Vela','Nerea Salas Aguilera','Rubén Cazorla Ruiz','Alba Garrido Soria','Irene Roldán Lara','Javier Alcázar Mora','Paula Narváez Soler','Marcos León Aranda','Elena Baeza Marín','Adrián Segura León','Sara Espejo Rueda','Hugo Valdivia Prieto','Cristina Molina Rey','Álvaro Rivas Cruz','Marta Vera Campos','Diego Serrano Vidal','Noelia Peinado Alba','Carlos Cano Pardo','Ana Belén Prado Gil'],
 ['Clara Funes Mata','Sergio Galera Díaz','Lola Pedraza Gil','Andrés Arjona Solís','Blanca Oliva Mora','Laura Luque Parra','David Quesada Valle','Inés Rubio Soto','Pablo Ledesma Sierra','Celia Pastor Nieto','Raúl Rosales Rico','Julia Perales Luna','Mateo Moya Rivas','Silvia Estepa Leal','Nicolás Perea Arias','María José Luengo Sanz','Jorge Bravo Pino','Violeta Mora Román','Miriam Torres Cano','Iván Romero Sáez']
];
const sampleAddresses2=['Calle Canalejas, 1','Calle Cervantes, 10','Calle Hernan Cortes, 1','Calle Bailen Bloques, 1','Calle Baños, 1','Calle Menendez Pelayo, 1','Calle Marques De Linares, 1','Calle Alfonso De Churruca, 1','Calle Martinez De Ubeda, 1','Calle Navas De Tolosa, 1','Calle Isabel La Catolica, 1','Calle Granada, 1','Calle Anton De Jaen, 1','Calle Viriato, 1','Calle Cid Campeador, 1','Calle Velazquez, 11','Calle Murillo, 1','Calle Velarde, 1','Calle Santiago, 14','Calle Lope De Vega, 1'];
const units=[['2.º B','1.º A','Bajo A','3.º C','Casa','1.º B','4.º A','2.º A','Casa','3.º B','Bajo','2.º C','1.º D','3.º A','Casa','1.º A','2.º D','4.º B','Casa','Bajo B'],['1.º A','2.º B','Bajo A','3.º A','1.º C','2.º A','4.º B','Casa','1.º B','3.º A','2.º C','Casa','Bajo','2.º A','1.º D','3.º B','1.º A','2.º D','Bajo B','1.º B']];
function sampleMeta(set,i){const n=String(i+1).padStart(2,'0');return {recipient:sampleNames[set][i],unit:units[set][i],phone:`6${set}0 00 XX ${n}`,parcel:`RC-LIN-${set+1}${n}`,demo:true};}
function demoPhone(i){return `600 00 XX ${String(i+1).padStart(2,'0')}`;}
function phoneControl(p){const who=clean(p.recipient), fake=p.demo===true&&String(p.phone||'').includes('XX');if(p.phone&&!fake&&phoneOkay(p.phone)){const call=node('a','call-link','Llamar');call.href='tel:'+p.phone.replace(/[^+\d]/g,'');call.setAttribute('aria-label','Llamar a '+(who||'la persona destinataria')+' al '+p.phone);return call;}const call=node('button','call-link','Llamar');call.type='button';call.disabled=true;call.title='Teléfono ficticio o no válido: no se puede llamar';call.setAttribute('aria-label','Llamar no disponible para el teléfono de ejemplo '+(p.phone||''));return call;}
function phoneValue(p){const value=node('span','phone-actions');if(p.phone){value.append(node('span','phone-number',p.phone),' ',phoneControl(p));}else value.textContent='Sin indicar';return value;}
function contactLine(p){const info=node('span','contact'), who=clean(p.recipient);if(who){info.append(node('span','',who));if(p.phone)info.append(' · ');}if(p.phone)info.append(phoneValue(p));return info;}
function original(set=0){const tuples=set===0?PORTALS.s:sampleAddresses2.map(name=>PORTALS.a.find(p=>p[0]===name));return {depot:point(PORTALS.d,'depot'),stops:tuples.map((p,i)=>({...point(p,uid()),...sampleMeta(set,i)})),loop:false};}
const proofKey='rutacero-linares-albaranes-v2', proofDate=new Intl.DateTimeFormat('es-ES',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',timeZone:'Europe/Madrid',hourCycle:'h23'});
const clean=(v,len=90)=>typeof v==='string'?v.trim().slice(0,len):'';
const complete=p=>Boolean(clean(p.recipient)&&clean(p.unit)&&clean(p.parcel)&&phoneOkay(p.phone,p.demo));
function phoneOkay(s,demo=false){s=clean(s,28);return demo&&/^6[01]0 00 XX \d{2}$/.test(s)||/^\+?[\d ()-]+$/.test(s)&&/^\d{7,15}$/.test(s.replace(/\D/g,''));}
function address(p){return `${p.name}${p.unit?' · '+p.unit:''}, Linares (Jaén)`;}
const incidentReasons=['No estaba','Dirección incorrecta','Rechaza el paquete','Paquete dañado','No se pudo acceder','Falta la persona autorizada','Otro'];
let proofs=[],readProofsError=false;
function loadProofs(){try{const raw=JSON.parse(localStorage.getItem(proofKey)||'[]');if(!Array.isArray(raw))throw Error();proofs=raw.filter(p=>p&&typeof p.id==='string'&&typeof p.name==='string'&&typeof p.parcel==='string'&&Number.isFinite(Date.parse(p.at))&&typeof p.image==='string'&&p.image.length<=150000&&/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(p.image)&&(p.photo==null||typeof p.photo==='string'&&p.photo.length<=62000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(p.photo)));readProofsError=raw.length!==proofs.length;}catch{readProofsError=true;}}
loadProofs();parcelOps.setLegacySource(()=>proofs);
const getProof=id=>proofs.find(p=>p.id===id);
let restoreFocusId=null, restoreProofTrigger=null;
const coords=x=>[x.lat,x.lon];
const valid=x=>x&&typeof x.id==='string'&&typeof x.name==='string'&&Number.isFinite(x.lat)&&Number.isFinite(x.lon)&&x.lat>38.068&&x.lat<38.117&&x.lon>-3.665&&x.lon<-3.601;
let data=original(), result=null, selected=null, working=false, msg='', problem=false, editTarget=null, choice=null, pinning=false, ticket=0, storeError=false;
try{const o=JSON.parse(localStorage.getItem(key)||'null');if(o&&valid(o.depot)&&Array.isArray(o.stops)&&o.stops.length<=40&&o.stops.every(valid)&&typeof o.loop==='boolean'){data=o;if(o.stops.length===PORTALS.s.length&&o.stops.every((p,i)=>!p.recipient&&!p.parcel&&p.name===PORTALS.s[i][0]&&p.lat===PORTALS.s[i][1]&&p.lon===PORTALS.s[i][2]))data.stops=o.stops.map((p,i)=>({...p,...sampleMeta(0,i)}));}}catch{storeError=true;}
const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const streetType=/^(calle|avenida|av|plaza|paseo|travesia|pasaje|carretera|camino|glorieta|ronda) /;
const addr=PORTALS.a.map(x=>[x,normalize(x[0]),normalize(x[0]).replace(streetType,'')]);
const number=new Intl.NumberFormat('es-ES',{maximumFractionDigits:1});
const timeFormat=s=>s===0?'0 min':s<59.5?'< 1 min':s<3599.5?Math.round(s/60)+' min':Math.floor(Math.round(s/60)/60)+' h '+Math.round(s/60)%60+' min';
const fitBounds=[[38.073,-3.660],[38.113,-3.609]];
const map=L.map(ui.map,{preferCanvas:true,zoomSnap:.25,minZoom:12,maxZoom:18,maxBounds:[[38.045,-3.69],[38.14,-3.575]],maxBoundsViscosity:.8,zoomControl:true});
map.attributionControl.setPrefix(false);
map.attributionControl.addAttribution('<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a> · <a href="https://api-features.idee.es/collections/address" target="_blank" rel="noopener">CartoCiudad</a>');
map.fitBounds(fitBounds);
for(const [pane,z] of [['land',210],['build',220],['ways',230],['minor',231],['main',233],['routebase',250],['route',251],['features',450]]){map.createPane(pane).style.zIndex=z;}
const pane=(name,extra={})=>({pane:name,interactive:false,...extra});
const areaProps={building:['build','#d7ddd2','#ced8cb'],park:['land','#cddfc3','#b8d0b0'],water:['land','#c1dce0','#9fc8d1'],ped:['land','#e9e7d9','#e7e1d1']};
const buildings=L.layerGroup(), foots=L.layerGroup(), streetlabels=L.layerGroup();
for(const [className,path] of LINARES.p){const [layer,color,edge]=areaProps[className]; const x=L.polygon(path,pane(layer,{color:edge,weight:.6,fillColor:color,fillOpacity:.72}));if(className==='building')x.addTo(buildings);else x.addTo(map);}
const streetAt=new Set();
for(const [kind,path,name] of LINARES.m){const st={major:['main','#fcf4dc',4],mid:['minor','#fbf9ea',3],small:['ways','#fcfdf7',2],foot:['ways','#d1d7ca',1],rail:['ways','#a5a394',1.3],water:['ways','#abcbd0',2.5]}[kind];
 const x=L.polyline(path,pane(st[0],{color:st[1],weight:st[2],lineCap:'round',dashArray:kind==='rail'?'4 4':null})); if(kind==='foot')x.addTo(foots);else x.addTo(map);
 if(name&&['major','mid'].includes(kind)&&path.length>5&&!streetAt.has(name)){streetAt.add(name);const span=document.createElement('span');span.textContent=name;L.marker(path[Math.floor(path.length/2)],{pane:'features',interactive:false,icon:L.divIcon({html:span,className:'map-label',iconSize:[0,0]})}).addTo(streetlabels);}
}
for(const [label,lat,lon,type] of LINARES.l){const span=document.createElement('span');span.textContent=label;L.marker([lat,lon],{pane:'features',interactive:false,icon:L.divIcon({html:span,className:'map-label '+type,iconSize:[0,0]})}).addTo(type==='town'?map:streetlabels);}
function levels(){for(const [layer,min] of [[buildings,15],[foots,15],[streetlabels,16]]){if(map.getZoom()>=min){if(!map.hasLayer(layer))layer.addTo(map);}else if(map.hasLayer(layer))layer.remove();}}
map.on('zoomend',levels);levels();
const routeLayer=L.layerGroup().addTo(map), markers=L.layerGroup().addTo(map), leaderLayer=L.layerGroup().addTo(map), markerMap=new Map();
const fitRoute=()=>{const all=[data.depot,...data.stops];if(result)for(const x of result.legs)all.push(...x.path.map(p=>({lat:p[0],lon:p[1]})));const b=L.latLngBounds(all.map(coords));map.fitBounds(b.pad(.08),{padding:[28,28],maxZoom:16,animate:false});};
const routes=()=>[data.depot,...data.stops];
const same=(p,q)=>Math.hypot((p.lat-q.lat)*111200,(p.lon-q.lon)*87500)<2;
const icons={edit:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 20 4-.8L20 7a2.7 2.7 0 0 0-4-4L4 15zM14 5l5 5"/></svg>',delete:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M9 6V3h6v3m3 0-1 14H7L6 6m4 4v6m4-6v6"/></svg>',nav:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4 20-7zM22 2 11 13"/></svg>'};
function node(tag,cls,text){const x=document.createElement(tag);if(cls)x.className=cls;if(text!==undefined)x.textContent=text;return x;}
function iconBtn(cls,label,fn){const x=node('button','icon '+cls);x.type='button';x.innerHTML=icons[cls];x.title=label;x.setAttribute('aria-label',label);x.addEventListener('click',fn);return x;}
function navHref(leg){const all=routes(), a=all[leg.from],b=all[leg.to];const q=new URLSearchParams({api:'1',origin:coords(a).join(','),destination:coords(b).join(','),travelmode:'driving',dir_action:'navigate'});return 'https://www.google.com/maps/dir/?'+q;}
function makeNav(leg,label,icon){const x=node('a',icon?'icon nav':'',icon?undefined:label);if(icon)x.innerHTML=icons.nav;x.href=navHref(leg);x.target='_blank';x.rel='noopener noreferrer';x.title=label;x.setAttribute('aria-label',label);return x;}
function select(id,fly=true){selected=id;for(const [mid,m] of markerMap)m.getElement()?.firstElementChild?.classList.toggle('selected',mid===id);
 for(const li of ui.stops.querySelectorAll('[data-id]'))li.classList.toggle('active',li.dataset.id===id);
 const mark=markerMap.get(id);if(mark&&fly){map.setView(mark.portalCoords,Math.max(15,map.getZoom()),{animate:false});mark.openPopup();if(matchMedia('(max-width:700px)').matches)ui.map.scrollIntoView({block:'center'});}
}
function reposition(){
 leaderLayer.clearLayers();const taken=[], distance=matchMedia('(max-width:700px)').matches?28:33;
 for(const marker of markerMap.values()){
  const actual=map.latLngToLayerPoint(marker.portalCoords);let pos=actual;
  if(taken.some(x=>x.distanceTo(actual)<distance)){
   const options=[38,54,74].flatMap(r=>[0,45,90,135,180,225,270,315].map(a=>actual.add([Math.round(r*Math.cos(a*Math.PI/180)),Math.round(r*Math.sin(a*Math.PI/180))])));
   pos=options.find(p=>taken.every(x=>x.distanceTo(p)>=distance))||actual;
  }
  taken.push(pos);
  const shown=map.layerPointToLatLng(pos);marker.setLatLng(shown);
  if(pos!==actual){L.polyline([marker.portalCoords,shown],pane('route',{color:'#51675a',weight:1,opacity:.82})).addTo(leaderLayer);L.circleMarker(marker.portalCoords,pane('route',{radius:2,color:'#3e5c49',weight:1,fillOpacity:1})).addTo(leaderLayer);}
 }
}
map.on('zoomend resize',reposition);
function draw(){routeLayer.clearLayers();markers.clearLayers();markerMap.clear();const all=routes(), order=result?.order??all.map((_,i)=>i);
 if(result){for(const l of result.legs){const path=l.path;
  L.polyline(path,pane('routebase',{weight:9,color:'#f1fff2',opacity:.95})).addTo(routeLayer);
  L.polyline(path,pane('route',{weight:4.7,color:'#21825b',opacity:.97})).addTo(routeLayer);
  for(const [a,b] of [[coords(all[l.from]),path[0]],[coords(all[l.to]),path.at(-1)]])if(Math.hypot(a[0]-b[0],a[1]-b[1])>.00006)L.polyline([a,b],pane('routebase',{weight:2,dashArray:'3,5',color:'#687854',opacity:.9})).addTo(routeLayer);
 }}
 order.forEach((i,j)=>{const p=all[i], label=i===0?'S':result?String(j):'·';const html=node('div','map-pin '+(i===0?'start':result?'':'wait'),label);
  const failed=i!==0&&currentFailure(p);const markerLabel=i===0?'S':failed?'×':p.incident?'!':result?String(j):'·';const marked=node('div','map-pin '+(i===0?'start':result?'':'wait')+(failed?' not-delivered':p.incident?' incident':''),markerLabel);const size=matchMedia('(max-width:700px)').matches?27:32;const marker=L.marker(coords(p),{title:failed?`${p.name} · No entregada: ${failed.reason}`:p.incident?`${p.name} · Incidencia: ${p.incident.reason}`:p.name,alt:p.name,riseOnHover:true,zIndexOffset:i===0?300:0,icon:L.divIcon({html:marked,iconSize:[size,size],iconAnchor:[size/2,size/2],popupAnchor:[0,-15]})}).addTo(markers);marker.portalCoords=coords(p);
  const box=node('div','map-popup');box.append(node('small','',i===0?'SALIDA':result?'PARADA '+j:'PARADA SIN ORDENAR'),node('br'),node('strong','',p.name));if(i!==0&&(p.recipient||p.phone))box.append(contactLine(p));if(failed)box.append(node('strong','failure-badge','NO ENTREGADA · '+failed.reason));if(i!==0&&p.incident)box.append(node('strong','incident-badge','Incidencia: '+p.incident.reason));const leg=result?.legs.find(x=>x.to===i&&i!==0);if(leg)box.append(node('br'),makeNav(leg,'Navegar este tramo',false));if(i!==0){const actions=node('div','popup-actions');actions.append(deliveryButton(p));if(canReportFailure(p))actions.append(failureButton(p));box.append(actions);}marker.bindPopup(box);marker.on('click',()=>{if(pinning){markPin(coords(p));return;}select(p.id,false);});markerMap.set(p.id,marker);
 });reposition();if(selected)select(selected,false);
}
const currentFailure=p=>getProof(p.id)?null:parcelOps.failure(p);
const canReportFailure=p=>Boolean(p.parcel&&!getProof(p.id)&&(!currentFailure(p)||currentFailure(p).assigned));
function failureButton(p){const b=node('button','btn failure-btn','No se pudo entregar');b.type='button';b.addEventListener('click',()=>openFailure(p));return b;}
function deliveryButton(p){const signed=getProof(p.id),failed=currentFailure(p),missing=!signed&&!complete(p);const b=node('button','btn action-sign'+(signed?' signed':missing?' missing':''),signed?'✓ Ver albarán':failed&&!failed.assigned?'Ver no entrega':missing?'Completar datos':failed?'Firmar reintento':'Firmar albarán');b.type='button';b.addEventListener('click',()=>signed?openProof(signed,true):failed&&!failed.assigned?parcelOps.show(p.parcel):missing?openEditor(p.id,true):openProof(p,false));return b;}
function incidenceControls(p){const details=node('details','incident-controls'), summary=node('summary','',p.incident?'Actualizar incidencia':'Registrar incidencia');details.append(summary);const form=node('div','incident-form'), label=node('label',''), caption=node('span','', 'Motivo'), select=node('select');select.setAttribute('aria-label','Motivo de incidencia para '+p.name);const placeholder=node('option','','Elige un motivo');placeholder.value='';select.append(placeholder);for(const reason of incidentReasons){const option=node('option','',reason);option.value=reason;select.append(option);}select.value=p.incident?.reason||'';label.append(caption,select);const save=node('button','btn light','Marcar incidencia');save.type='button';save.disabled=!select.value;select.addEventListener('change',()=>{save.disabled=!select.value;});save.addEventListener('click',()=>{if(!select.value)return;data.stops=data.stops.map(x=>x.id===p.id?{...x,incident:{reason:select.value,at:new Date().toISOString()}}:x);persist();parcelOps.routeEvent(p,'incident',{note:select.value});msg='Incidencia enviada al panel central de esta pestaña.';problem=false;render();});form.append(label,save);if(p.incident){const clear=node('button','btn light','Quitar incidencia');clear.type='button';clear.addEventListener('click',()=>{data.stops=data.stops.map(x=>{if(x.id!==p.id)return x;const {incident,...rest}=x;return rest;});persist();parcelOps.routeEvent(p,'resolved');msg='Incidencia quitada.';problem=false;render();});form.append(clear);}details.append(form);return details;}
function row(p,j,leg,back=false){const li=node('li',back?'return-row':'stop-row');li.dataset.id=back?'return':p.id;
 const label=node('div','label'), title=node('button','place',back?'Volver al punto de salida':p.name);title.type='button';title.addEventListener('click',()=>select(p.id));
 label.append(title,node('small','sub',back?p.name:`${p.unit?p.unit+' · ':''}Linares, Jaén`));
 if(!back&&(p.recipient||p.phone))label.append(contactLine(p));const failed=!back&&currentFailure(p);if(failed){label.append(node('span','failure-badge','NO ENTREGADA · '+failed.reason));if(failed.assigned)label.append(node('small','sub','Reintento asignado a '+failed.assigned));}if(!back&&p.incident)label.append(node('span','incident-badge','Incidencia · '+p.incident.reason));
 if(leg&&!back)label.append(node('small','sub',timeFormat(leg.sec)+' · '+number.format(leg.m/1000)+' km desde la anterior'));
 li.append(node('span','dot '+(back?'start':'stop'),back?'S':result?j:'·'),label);
 const controls=node('div','row-controls');if(!back){if(!getProof(p.id)&&!failed)controls.append(iconBtn('edit','Editar '+p.name,()=>openEditor(p.id)));controls.append(iconBtn('delete','Quitar de la ruta: '+p.name,()=>{data.stops=data.stops.filter(o=>o.id!==p.id);changed('Parada quitada de la ruta. Los albaranes firmados se conservan.');}));}if(leg)controls.append(makeNav(leg,'Navegar a '+p.name,true));li.append(controls);
 if(!back){const actions=node('div','row-actions');actions.append(deliveryButton(p));if(canReportFailure(p))actions.append(failureButton(p));if(p.parcel)actions.append(node('span','parcel',p.parcel),parcelOps.routeButton(p));li.append(actions,incidenceControls(p));}return li;
}
function render(){const all=routes(), order=result?.order??all.map((_,i)=>i);
 $('history-count').textContent=proofs.length;ui.count.textContent=data.stops.length; ui.time.textContent=result?timeFormat(result.seconds):'···';ui.distance.textContent=result?number.format(result.meters/1000)+' km':'···';ui.saving.textContent=result?timeFormat(Math.max(0,result.baseline-result.seconds)):'···';
 ui['route-meta'].textContent=result?(result.exact?'ORDEN ÓPTIMO PARA LOS TIEMPOS ESTIMADOS':'ORDEN SUGERIDO · MÁS DE 20 PARADAS'):'ORDEN DE ENTRADA';
 ui.optimize.classList.toggle('working',working);ui.optimize.setAttribute('aria-busy',working);ui.optimize.disabled=working||!data.stops.length;
 ui.add.disabled=data.stops.length>=40;ui.clear.disabled=!data.stops.length;
 ui.loop.checked=data.loop;ui.status.textContent=msg+(storeError?' Los cambios no se guardarán al cerrar.':'');ui.status.classList.toggle('error',problem);
 const dr=node('div','depot-row'), dlabel=node('div','label'), dtitle=node('button','place',data.depot.name);dtitle.type='button';dtitle.addEventListener('click',()=>select('depot'));dlabel.append(dtitle,node('small','sub','Punto de salida · Linares, Jaén'));dr.append(node('span','dot start','S'),dlabel,iconBtn('edit','Editar punto de salida',()=>openEditor('depot')));ui.depot.replaceChildren(dr);
 const scroll=ui.stops.scrollTop;ui.stops.replaceChildren(...order.slice(1).map((i,j)=>row(all[i],j+1,result?.legs[j])));if(result&&data.loop)ui.stops.append(row(data.depot,0,result.legs.at(-1),true));if(!data.stops.length)ui.stops.append(node('li','empty','No hay paradas. Añade una dirección o carga el ejemplo.'));ui.stops.scrollTop=scroll;draw();copilot.sync();central.refresh();
}
let worker;
function persist(){try{localStorage.setItem(key,JSON.stringify(data));}catch{storeError=true;}}
function changed(text){copilot.reset();ticket++;working=false;result=null;selected=null;msg=text;problem=false;persist();render();}
function calculate(){if(!data.stops.length||working)return;
 msg='Calculando tiempos por carretera y orden de paradas…';problem=false;working=true;render();const id=++ticket;
 try{if(!worker){worker=new Worker('engine.js');worker.onmessage=({data:d})=>{if(d.ticket!==ticket)return;working=false;if(d.error){problem=true;msg=d.error;result=null;}else{result=d.result;msg='Ruta calculada. Pulsa una parada para verla o abre su tramo en Google Maps.';}render();if(result)fitRoute();};worker.onerror=()=>{working=false;result=null;problem=true;msg='No se pudo cargar el cálculo. Vuelve a intentarlo.';worker.terminate();worker=undefined;render();};}worker.postMessage({points:routes(),loop:data.loop,ticket:id});}catch{working=false;problem=true;msg='El navegador no pudo iniciar el cálculo. Abre la demo desde su enlace web.';render();}
}
function clearChoice(){choice=null;ui.picked.hidden=true;ui.picked.textContent='';}
function setChoice(x,kind){choice={...point(x,editTarget||uid()),kind};ui.search.value=x[0];ui.matches.replaceChildren();ui.picked.hidden=false;ui.picked.textContent=kind==='pin'?'Ubicación marcada en el mapa':x[0]+' · Linares, Jaén';ui['edit-error'].textContent='';}
function suggest(){clearChoice();ui.matches.replaceChildren();ui['edit-error'].textContent='';const q=normalize(ui.search.value).replace(/\s+(linares|jaen)(\s+jaen)?$/,'');if(q.length<3)return;
 const parts=q.replace(streetType,'').split(' ').filter(Boolean), final=parts.at(-1); const ranking=[];
 for(const [p,full,flat] of addr){if(parts.every(t=>flat.includes(t))){const num=flat.split(' ').at(-1);const score=full===q?1000:flat===q?900:(full.startsWith(q)||flat.startsWith(parts.join(' '))?30:0)+(num===final?60:0)-Math.abs(flat.length-q.length)*.9;ranking.push([p,score]);}}
 ranking.sort((a,b)=>b[1]-a[1]);for(const [p] of ranking.slice(0,8)){const b=node('button','',p[0]+' · Linares');b.type='button';b.addEventListener('click',()=>setChoice(p,'catalog'));ui.matches.append(b);}
 if(!ranking.length)ui['edit-error'].textContent='No encontramos esa dirección en el catálogo local. Puedes marcarla en el mapa.';
}
const fields={recipient:$('recipient'),unit:$('unit'),phone:$('phone'),parcel:$('parcel')};
function nextParcel(){return 'RC-'+uid().replace(/-/g,'').slice(0,10).toUpperCase();}
function openEditor(id,deliveryFirst=false){if(!id&&data.stops.length>=40)return;editTarget=id;const p=id==='depot'?data.depot:data.stops.find(x=>x.id===id);if(p&&getProof(p.id))return;ui['editor-title'].textContent=id==='depot'?'Editar punto de salida':id?'Editar entrega':'Añadir entrega';ui.search.value='';clearChoice();ui.matches.replaceChildren();ui['edit-error'].textContent='';if(p)setChoice([p.name,p.lat,p.lon],'catalog');$('delivery-fields').hidden=id==='depot';$('delivery-fields').disabled=id==='depot';for(const [k,input] of Object.entries(fields))input.value=p?.[k]||'';if(id!=='depot'&&!fields.parcel.value)fields.parcel.value=nextParcel();ui.editor.showModal();if(deliveryFirst)fields.recipient.focus();else{ui.search.focus();ui.search.select();}}
function markPin(coord){if(!pinning)return;unpin();const label=ui.search.value.trim()||'Punto '+coord.map(n=>n.toFixed(5)).join(', ');setChoice([label,...coord],'pin');ui.editor.showModal();ui.save.focus();}
function unpin(){pinning=false;ui['pin-banner'].hidden=true;ui.map.closest('.map-panel').classList.remove('pinning');}
ui.pin.addEventListener('click',()=>{pinning=true;ui.editor.close();ui['pin-banner'].hidden=false;ui.map.closest('.map-panel').classList.add('pinning');ui.map.scrollIntoView({block:'center'});});
ui['pin-cancel'].addEventListener('click',()=>{unpin();ui.editor.showModal();ui.search.focus();});
map.on('click',e=>markPin([e.latlng.lat,e.latlng.lng]));
ui['edit-form'].addEventListener('submit',e=>{e.preventDefault();const error=ui['edit-error'];if(!choice){error.textContent='Elige una dirección de la lista o marca el punto en el mapa.';return;}const {kind,...p}=choice;if(!valid(p)){error.textContent='Ese punto queda fuera de la cobertura de la demo. Elige una dirección de Linares.';return;}
 let keepOrder=false;
 if(editTarget==='depot'){if(data.stops.some(x=>same(x,p))){error.textContent='Ya hay una entrega en este punto de salida.';return;}data.depot=p;}
 else{const previous=data.stops.find(x=>x.id===editTarget);const meta={recipient:clean(fields.recipient.value),unit:clean(fields.unit.value,60),phone:clean(fields.phone.value,28),parcel:clean(fields.parcel.value,50),demo:previous?.demo===true};
  if(previous&&currentFailure(previous)&&meta.parcel!==previous.parcel){error.textContent='Conserva la referencia del paquete para mantener el historial del intento anterior.';return;}
   if(!meta.recipient||!meta.unit||!meta.parcel){error.textContent='Completa nombre, piso/puerta y número de paquete.';return;}
  if(!phoneOkay(meta.phone,meta.demo)){error.textContent='Introduce un teléfono válido, con o sin prefijo internacional.';fields.phone.focus();return;}
  if(data.stops.some(x=>x.id!==editTarget&&x.parcel?.toLowerCase()===meta.parcel.toLowerCase())){error.textContent='Ya hay otra entrega con ese número de paquete en la ruta.';fields.parcel.focus();return;}
  if(editTarget){keepOrder=Boolean(result&&previous&&previous.name===p.name&&previous.lat===p.lat&&previous.lon===p.lon);if(getProof(editTarget)){error.textContent='Esta entrega ya está firmada.';return;}data.stops=data.stops.map(x=>x.id===editTarget?{...p,...meta,...(previous?.incident?{incident:previous.incident}:{})}:x);}else if(data.stops.length<40)data.stops.push({...p,...meta});
 }ui.editor.close();
 if(keepOrder){persist();msg='Datos de entrega guardados.';problem=false;render();return;}
 changed(editTarget==='depot'?'Punto de salida guardado.':'Entrega guardada. Calcula de nuevo para actualizar la ruta.');fitRoute();});
ui.search.addEventListener('input',suggest);ui.close.addEventListener('click',()=>ui.editor.close()); ui.add.addEventListener('click',()=>openEditor(null));
ui.loop.addEventListener('change',()=>{data.loop=ui.loop.checked;changed('Opción de regreso actualizada. Calcula de nuevo para actualizar la ruta.');});
const samples=$('sample-editor');
ui.reset.addEventListener('click',()=>samples.showModal());$('sample-close').addEventListener('click',()=>samples.close());
function loadSample(i){samples.close();data=original(i);changed(`Ruta ${i===0?'01':'02'} cargada con 20 entregas ficticias.`);calculate();}
$('sample-one').addEventListener('click',()=>loadSample(0));$('sample-two').addEventListener('click',()=>loadSample(1));
ui.clear.addEventListener('click',()=>{data.stops=[];ui.clear.closest('details').open=false;changed('Se han borrado todas las paradas. Los albaranes firmados se conservan.');fitRoute();});
ui.optimize.addEventListener('click',calculate);ui.fit.addEventListener('click',fitRoute);
const byAddr=new Map();
for(const [p,long,short] of addr)for(const k of new Set([long,short])){if(!byAddr.has(k))byAddr.set(k,[]);byAddr.get(k).push(p);}
function portalMatches(name){const k=normalize(name).replace(/\s+(?:23700\s+)?linares(?:\s+jaen)?$/,'').replace(/^av /,'avenida ');return byAddr.get(k)||[];}
async function readDeliverySheet(f){
  if(f.size>750000)throw Error('El archivo supera 750 KB. Reduce el número de filas y vuelve a intentarlo.');
  if(!/\.(xlsx|csv)$/i.test(f.name))throw Error('Usa un archivo .xlsx o .csv.');
  const bytes=new Uint8Array(await f.arrayBuffer());
  if(/\.xlsx$/i.test(f.name)){
    // A small preview only. Refuse oversized ZIP directories before parsing.
    const view=new DataView(bytes.buffer);let end=-1;
    for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(view.getUint32(i,true)===0x06054b50 && i+22+view.getUint16(i+20,true)===bytes.length){end=i;break;}
    if(end<0)throw Error('No se ha podido abrir este Excel. Prueba con un CSV.');
    let offset=view.getUint32(end+16,true), expanded=0;const entries=view.getUint16(end+10,true);
    if(entries>120)throw Error('El Excel tiene demasiadas hojas o elementos. Usa solo la hoja de reparto.');
    for(let i=0;i<entries;i++){
      if(offset+46>bytes.length||view.getUint32(offset,true)!==0x02014b50)throw Error('El Excel no se puede leer.');
      expanded+=view.getUint32(offset+24,true);if(expanded>5000000)throw Error('El Excel es demasiado grande al abrirlo.');
      offset+=46+view.getUint16(offset+28,true)+view.getUint16(offset+30,true)+view.getUint16(offset+32,true);
    }
  }
  let payload=bytes, type='array';
  if(/\.csv$/i.test(f.name)){type='string';try{payload=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{payload=new TextDecoder('windows-1252').decode(bytes);}}
  const wb=XLSX.read(payload,{type,sheets:0,sheetRows:102,cellHTML:false,cellFormula:false,raw:true});
  return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,defval:'',raw:false,blankrows:false});
}
const importing=$('import-editor'), fileInput=$('import-file'), reportImport=$('import-status'), importReview=$('import-review'), importApply=$('import-apply');
let queued=[],importTicket=0;
function clearImport(){++importTicket;queued=[];importReview.replaceChildren();importApply.disabled=true;reportImport.textContent='';fileInput.value='';}
$('import').addEventListener('click',()=>{clearImport();importing.showModal();});
$('import-close').addEventListener('click',()=>importing.close());
importing.addEventListener('close',clearImport);
fileInput.addEventListener('change',async()=>{const f=fileInput.files[0], t=++importTicket; queued=[];importReview.replaceChildren();importApply.disabled=true;reportImport.textContent='';if(!f)return;
 try{
  reportImport.textContent='Revisando las direcciones…';
  const rows=await readDeliverySheet(f);if(t!==importTicket)return;
  if(!rows.length)throw Error('El archivo no tiene direcciones.');
  const head=rows[0].map(x=>normalize(String(x))), single=head.findIndex(x=>x==='direccion'||x==='direccion completa'||x==='address'), street=head.findIndex(x=>x==='calle'||x==='via'), num=head.findIndex(x=>['numero','portal','num','n'].includes(x));
  if(single<0&&(street<0||num<0))throw Error('La primera fila debe tener «Dirección» o las columnas «Calle» y «Número».');
  const columns={recipient:head.findIndex(x=>['destinatario','nombre','receptor','nombre del destinatario'].includes(x)),unit:head.findIndex(x=>['piso puerta','piso','unidad'].includes(x)),door:head.findIndex(x=>x==='puerta'),phone:head.findIndex(x=>['telefono','telefono de contacto','telefono destinatario','telefono del destinatario','telefono cliente','movil','celular'].includes(x)),parcel:head.findIndex(x=>['paquete','numero de paquete','numero paquete','referencia','envio'].includes(x))};
  const incoming=rows.slice(1);if(incoming.length>100)throw Error('Importa hasta 100 filas por archivo; el plan admite 40 paradas.');
  let noMatch=0,dups=0,overflow=0,partial=0;const pending=[];
  for(const row of incoming){const name=String(single>=0?row[single]??'':(row[street]??'')+' '+(row[num]??'')).trim();if(!name)continue;
    const hits=portalMatches(name);
    let label='';if(hits.length!==1){noMatch++;label='Sin coincidencia exacta';}
    else{const cell=(col,max)=>clean(String(row[col]??''),max);const unit=[cell(columns.unit,60),cell(columns.door,30)].filter(Boolean).join(' ').slice(0,60);const supplied=cell(columns.parcel,50), suppliedPhone=cell(columns.phone,28), demo=!suppliedPhone;const p={...point(hits[0],uid()),recipient:cell(columns.recipient,90),unit,phone:suppliedPhone||demoPhone(pending.length),parcel:supplied||nextParcel(),demo};if([...data.stops,...pending].some(x=>x.parcel?.toLowerCase()===p.parcel.toLowerCase()||!supplied&&same(x,p)&&clean(x.unit,60).toLowerCase()===p.unit.toLowerCase())){dups++;label='Duplicada';}else if(data.stops.length+pending.length>=40){overflow++;label='Fuera del límite de 40';}else{pending.push(p);if(!complete(p))partial++;}}
    if(label)importReview.append(node('li','',label+': '+name.slice(0,130)));
  }
  queued=pending;importApply.disabled=!pending.length;reportImport.textContent=`${pending.length} listas para añadir · ${noMatch} sin coincidencia exacta · ${dups} duplicadas${overflow?' · '+overflow+' fuera del límite':''}${partial?' · '+partial+' pendientes de completar antes de firmar':''}.`;
 }catch(e){if(t===importTicket)reportImport.textContent=e?.message||'No se pudo abrir el archivo.';}
});
importApply.addEventListener('click',()=>{const n=queued.length;if(!n||data.stops.length+n>40)return;data.stops.push(...queued);importing.close();changed(n+' direcciones añadidas. Calcula de nuevo para actualizar la ruta.');fitRoute();});

const proofDialog=$('proof-editor'), historyDialog=$('history-editor'), canvas=$('signature'), ink=canvas.getContext('2d');
const failureDialog=$('failure-editor'),failureForm=$('failure-form');let failureTarget=null;
for(const reason of parcelOps.failureReasons)$('failure-reason').add(new Option(reason));
for(const driver of [parcelOps.routeDriver,...parcelOps.drivers])$('failure-driver').add(new Option(driver));
function openFailure(p){if(!canReportFailure(p))return;failureTarget=p.id;failureForm.reset();$('failure-ref').textContent=`${p.parcel} · ${p.name}`;const previous=currentFailure(p);if(previous?.assigned)$('failure-driver').value=previous.assigned;$('failure-error').textContent='';failureDialog.showModal();$('failure-reason').focus();}
$('failure-close').addEventListener('click',()=>failureDialog.close());
failureForm.addEventListener('submit',e=>{e.preventDefault();const p=data.stops.find(x=>x.id===failureTarget);loadProofs();const reason=$('failure-reason').value,who=$('failure-driver').value;if(!p||!canReportFailure(p)||!reason){$('failure-error').textContent='La parada ya no se puede cerrar con este resultado.';return;}if(!parcelOps.routeEvent(p,'failed',{reason,who})){ $('failure-error').textContent='No se pudo guardar la no entrega en este navegador.';return;}failureDialog.close();if(proofDialog.open)proofDialog.close();msg=`No entregada: ${p.parcel} · ${reason}. Reintento sin asignar.`;problem=false;render();[...ui.stops.children].find(li=>li.dataset.id===p.id)?.querySelector('.action-sign')?.focus({preventScroll:true});});
$('proof-failure').addEventListener('click',()=>{if(currentProof)openFailure(currentProof);});
let currentProof=null, activePointer=null, lastPoint=null, origin=null, hasStroke=false, hasInk=false, fromHistory=false;
function addDetail(label,value,wide=false){const item=node('div',wide?'wide':'');const dd=node('dd','');if(value&&typeof value==='object'&&value.nodeType)dd.append(value);else dd.textContent=value;item.append(node('dt','',label),dd);$('proof-details').append(item);}
const photoInput=$('proof-photo-input'), photoPreviewWrap=$('proof-photo-preview-wrap'), photoPreview=$('proof-photo-preview'), photoStatus=$('proof-photo-status');let currentPhoto=null;
function showPhoto(data){currentPhoto=data||null;photoPreviewWrap.hidden=!currentPhoto;if(currentPhoto)photoPreview.src=currentPhoto;else photoPreview.removeAttribute('src');$('proof-photo-remove').hidden=!currentPhoto;}
async function encodeProofPhoto(file){if(!file.type.startsWith('image/'))throw Error('Elige una imagen.');if(file.size>12000000)throw Error('La imagen supera 12 MB.');const url=URL.createObjectURL(file);try{const image=new Image();await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(Error('No se pudo abrir la imagen.'));image.src=url;});let w=image.naturalWidth,h=image.naturalHeight,scale=Math.min(1,1280/Math.max(w,h));w=Math.max(1,Math.round(w*scale));h=Math.max(1,Math.round(h*scale));const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');for(let resize=0;resize<7;resize++){canvas.width=w;canvas.height=h;ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.drawImage(image,0,0,w,h);for(const quality of [.78,.66,.54,.42]){const data=canvas.toDataURL('image/jpeg',quality);if(data.length<=62000)return data;}w=Math.max(1,Math.round(w*.78));h=Math.max(1,Math.round(h*.78));}throw Error('No se pudo reducir la foto al tamaño permitido.');}finally{URL.revokeObjectURL(url);}}
function proofScreen(p,signed){
 currentProof=p;$('proof-title').textContent=signed?'Albarán firmado':'Firmar albarán';$('proof-state').textContent=signed?'✓ ENTREGA REGISTRADA':'PENDIENTE DE FIRMA';$('proof-state').classList.toggle('done',signed);photoInput.value='';photoStatus.textContent='';showPhoto(signed?p.photo:null);
 $('proof-details').replaceChildren();addDetail('Número de paquete',p.parcel);addDetail('Destinatario',p.recipient);addDetail('Dirección de entrega',address(p),true);addDetail('Teléfono de contacto',phoneValue(p));
 $('proof-alternate').hidden=signed||!canReportFailure(p);$('signature-editor').hidden=signed;$('signature-receipt').hidden=!signed;
 const stamped=$('proof-signed-at');
 if(signed){stamped.dateTime=p.at;stamped.textContent=proofDate.format(new Date(p.at));$('signed-image').src=p.image;$('proof-photo-signed').hidden=!p.photo;$('proof-photo-empty').hidden=Boolean(p.photo);if(p.photo)$('proof-photo-signed').src=p.photo;else $('proof-photo-signed').removeAttribute('src');}
 else{stamped.removeAttribute('datetime');stamped.textContent='';$('signed-image').removeAttribute('src');$('proof-photo-signed').hidden=true;$('proof-photo-empty').hidden=true;$('proof-photo-signed').removeAttribute('src');erase();}
}
function openProof(p,signed,fromList=false,trigger=null){fromHistory=fromList;restoreProofTrigger=trigger;restoreFocusId=fromList?null:p.id;proofScreen(p,signed);proofDialog.showModal();}
function buttons(){ $('signature-clear').disabled=!hasInk;$('proof-save').disabled=!hasStroke||activePointer!==null; }
function erase(){if(ink)ink.clearRect(0,0,canvas.width,canvas.height);activePointer=null;lastPoint=null;origin=null;hasStroke=false;hasInk=false;buttons();$('proof-error').textContent='';}
function position(e){const r=canvas.getBoundingClientRect();return [Math.max(0,Math.min(canvas.width,(e.clientX-r.left-canvas.clientLeft)/canvas.clientWidth*canvas.width)),Math.max(0,Math.min(canvas.height,(e.clientY-r.top-canvas.clientTop)/canvas.clientHeight*canvas.height))];}
canvas.addEventListener('pointerdown',e=>{if(!ink||activePointer!==null||e.button!==0)return;e.preventDefault();canvas.setPointerCapture(e.pointerId);activePointer=e.pointerId;lastPoint=origin=position(e);buttons();});
canvas.addEventListener('pointermove',e=>{if(!ink||e.pointerId!==activePointer)return;const p=position(e);if(p[0]===lastPoint[0]&&p[1]===lastPoint[1])return;
 ink.strokeStyle='#163c2f';ink.lineWidth=6;ink.lineJoin=ink.lineCap='round';ink.beginPath();ink.moveTo(...lastPoint);ink.lineTo(...p);ink.stroke();lastPoint=p;hasInk=true;if(Math.hypot(p[0]-origin[0],p[1]-origin[1])>=14)hasStroke=true;buttons();});
function endStroke(e){if(e.pointerId!==activePointer)return;activePointer=null;lastPoint=origin=null;buttons();}
for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,endStroke);
$('signature-clear').addEventListener('click',erase);
photoInput.addEventListener('change',async()=>{const file=photoInput.files?.[0];if(!file)return;photoStatus.textContent='Preparando la foto…';try{const encoded=await encodeProofPhoto(file);showPhoto(encoded);photoStatus.textContent='Foto lista. Se guardará en este albarán.';}catch(error){showPhoto(null);photoStatus.textContent=error?.message||'No se pudo preparar la foto.';photoInput.value='';}});
$('proof-photo-remove').addEventListener('click',()=>{showPhoto(null);photoInput.value='';photoStatus.textContent='Foto quitada.';});
$('proof-save').addEventListener('click',()=>{const p=currentProof;if(!p||!hasStroke||activePointer!==null||!complete(p))return;if(currentFailure(p)&&!currentFailure(p).assigned){$('proof-error').textContent='Esta parada está cerrada como no entregada. Asigna un reintento desde central.';return;}loadProofs();if(readProofsError){$('proof-error').textContent='No se pudo leer el historial. No se ha guardado el albarán.';return;}
 const existing=getProof(p.id);if(existing){proofScreen(existing,true);render();return;}
 try{const image=canvas.toDataURL('image/png');if(image.length>150000)throw Error();const signed={id:p.id,name:p.name,unit:p.unit,recipient:p.recipient,phone:p.phone,parcel:p.parcel,demo:p.demo===true,at:new Date().toISOString(),image};
  const saved={...signed,photo:currentPhoto||null},next=[saved,...proofs];localStorage.setItem(proofKey,JSON.stringify(next));proofs=next;const logged=parcelOps.routeEvent(p,'delivered',{at:saved.at,image:saved.image,photo:saved.photo,note:'Firma de '+saved.recipient});proofScreen(saved,true);msg='Entrega registrada: '+saved.parcel+'.'+(logged?'':' El expediente local no se ha actualizado.');problem=false;render();$('proof-close').focus();
 }catch{$('proof-error').textContent='No se pudo guardar el albarán en este navegador. No se ha registrado la entrega.';}
});
$('proof-close').addEventListener('click',()=>proofDialog.close());
proofDialog.addEventListener('close',()=>{if(proofDialog.open)return;currentProof=null;erase();const returnList=fromHistory, focus=restoreFocusId, trigger=restoreProofTrigger;fromHistory=false;restoreFocusId=null;restoreProofTrigger=null;if(returnList)openHistory();else if(trigger?.isConnected&&trigger.closest('dialog')?.open)trigger.focus({preventScroll:true});else if(focus)[...ui.stops.children].find(li=>li.dataset.id===focus)?.querySelector('.action-sign')?.focus({preventScroll:true});});
$('proof-print').addEventListener('click',()=>{document.body.classList.add('print-proof');try{window.print();}finally{document.body.classList.remove('print-proof');}});
function renderHistory(){const list=$('history-list');list.replaceChildren();if(readProofsError)list.append(node('li','unavailable','Parte del historial no se pudo leer en este navegador.'));if(!proofs.length&&!readProofsError)list.append(node('li','unavailable','Aún no hay albaranes firmados. Abre una entrega para registrar el primero.'));for(const p of proofs){const li=node('li'), btn=node('button','');btn.type='button';btn.append(node('strong','',p.parcel+' · '+p.recipient),node('small','',proofDate.format(new Date(p.at))),node('small','',address(p)));btn.addEventListener('click',()=>{historyDialog.close();openProof(p,true,true);});li.append(btn);list.append(li);}}
function openHistory(){renderHistory();historyDialog.showModal();}
$('history').addEventListener('click',openHistory);$('history-close').addEventListener('click',()=>historyDialog.close());
window.addEventListener('storage',e=>{if(e.key===proofKey||e.key===null){loadProofs();render();if(historyDialog.open)renderHistory();parcelOps.paint();}else if(e.key===parcelOps.storageKey){render();}});
const copilot=createCopilot({
 getRoute:()=>!working&&result?result.order.slice(1).map(i=>routes()[i]):[],
 getReturn:()=>data.loop,
 getLegSeconds:i=>result?.legs[i]?.sec,
 saveRoute:persist,
 getProof, getFailure:currentFailure, complete, phoneControl, makeNode:node,
 arrive(p,button){const signed=getProof(p.id),failed=currentFailure(p);if(failed&&!failed.assigned){parcelOps.show(p.parcel);return;}if(!signed)parcelOps.routeEvent(p,'arrived');if(signed)openProof(signed,true,false,button);else if(complete(p))openProof(p,false,false,button);else openEditor(p.id,true);}
});
parcelOps.onChange(()=>{if(!proofDialog.open&&!failureDialog.open)render();});
const central=setupCentral({snapshot:copilot.snapshot,readDeliverySheet,portalMatches,normalize,streetCatalog:new Set(PORTALS.a.map(p=>normalize(centralStreet(p[0])))),getIncidents:()=>data.stops.filter(p=>p.incident).map(p=>({name:p.name,lat:p.lat,lon:p.lon,parcel:p.parcel,reason:p.incident.reason,at:p.incident.at}))});
render();if(data.stops.length)calculate();else{msg='Añade una dirección para calcular la ruta.';render();fitRoute();}
