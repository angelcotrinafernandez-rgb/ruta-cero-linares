'use strict';
const $=id=>document.getElementById(id), ui={};
for(const id of ['reset','count','time','distance','saving','add','depot','loop','route-meta','stops','clear','optimize','status','map','fit','editor','editor-title','edit-form','close','search','matches','picked','edit-error','pin','save','pin-banner','pin-cancel'])ui[id]=$(id);
const key='rutacero-linares-v1', uid=()=>crypto.randomUUID?.() || Date.now().toString(36)+Math.random().toString(36).slice(2);
const point=(tuple,id)=>({id,name:tuple[0],lat:tuple[1],lon:tuple[2]});
const original=()=>({depot:point(PORTALS.d,'depot'),stops:PORTALS.s.map(x=>point(x,uid())),loop:false});
const coords=x=>[x.lat,x.lon];
const valid=x=>x&&typeof x.id==='string'&&typeof x.name==='string'&&Number.isFinite(x.lat)&&Number.isFinite(x.lon)&&x.lat>38.068&&x.lat<38.117&&x.lon>-3.665&&x.lon<-3.601;
let data=original(), result=null, selected=null, working=false, msg='', problem=false, editTarget=null, choice=null, pinning=false, ticket=0, storeError=false, resetPending=false;
try{const o=JSON.parse(localStorage.getItem(key)||'null');if(o&&valid(o.depot)&&Array.isArray(o.stops)&&o.stops.length<=40&&o.stops.every(valid)&&typeof o.loop==='boolean')data=o;}catch{storeError=true;}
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
  const size=matchMedia('(max-width:700px)').matches?27:32;const marker=L.marker(coords(p),{title:p.name,alt:p.name,riseOnHover:true,zIndexOffset:i===0?300:0,icon:L.divIcon({html,iconSize:[size,size],iconAnchor:[size/2,size/2],popupAnchor:[0,-15]})}).addTo(markers);marker.portalCoords=coords(p);
  const box=node('div','map-popup');box.append(node('small','',i===0?'SALIDA':result?'PARADA '+j:'PARADA SIN ORDENAR'),node('br'),node('strong','',p.name));const leg=result?.legs.find(x=>x.to===i&&i!==0);if(leg)box.append(node('br'),makeNav(leg,'Navegar este tramo',false));marker.bindPopup(box);marker.on('click',()=>{if(pinning){markPin(coords(p));return;}select(p.id,false);});markerMap.set(p.id,marker);
 });reposition();if(selected)select(selected,false);
}
function row(p,j,leg,back=false){const li=node('li',back?'return-row':'stop-row');li.dataset.id=back?'return':p.id;
 const label=node('div','label'), title=node('button','place',back?'Volver al punto de salida':p.name);title.type='button';title.addEventListener('click',()=>select(p.id)); const desc=back?p.name:leg?timeFormat(leg.sec)+' · '+number.format(leg.m/1000)+' km desde la anterior':'Linares, Jaén';label.append(title,node('small','sub',desc));li.append(node('span','dot '+(back?'start':'stop'),back?'S':result?j:'·'),label);
 const controls=node('div','row-controls');if(!back){controls.append(iconBtn('edit','Editar '+p.name,()=>openEditor(p.id)),iconBtn('delete','Borrar '+p.name,()=>{data.stops=data.stops.filter(o=>o.id!==p.id);changed('Parada borrada. Calcula de nuevo para actualizar la ruta.');}));}if(leg)controls.append(makeNav(leg,'Navegar a '+p.name,true));li.append(controls);return li;
}
function render(){const all=routes(), order=result?.order??all.map((_,i)=>i);
 ui.count.textContent=data.stops.length; ui.time.textContent=result?timeFormat(result.seconds):'···';ui.distance.textContent=result?number.format(result.meters/1000)+' km':'···';ui.saving.textContent=result?timeFormat(Math.max(0,result.baseline-result.seconds)):'···';
 ui['route-meta'].textContent=result?(result.exact?'ORDEN ÓPTIMO PARA LOS TIEMPOS ESTIMADOS':'ORDEN SUGERIDO · MÁS DE 20 PARADAS'):'ORDEN DE ENTRADA';
 ui.optimize.classList.toggle('working',working);ui.optimize.setAttribute('aria-busy',working);ui.optimize.disabled=working||!data.stops.length;
 ui.add.disabled=data.stops.length>=40;ui.clear.disabled=!data.stops.length;
 ui.loop.checked=data.loop;ui.status.textContent=msg+(storeError?' Los cambios no se guardarán al cerrar.':'');ui.status.classList.toggle('error',problem);
 const dr=node('div','depot-row'), dlabel=node('div','label'), dtitle=node('button','place',data.depot.name);dtitle.type='button';dtitle.addEventListener('click',()=>select('depot'));dlabel.append(dtitle,node('small','sub','Punto de salida · Linares, Jaén'));dr.append(node('span','dot start','S'),dlabel,iconBtn('edit','Editar punto de salida',()=>openEditor('depot')));ui.depot.replaceChildren(dr);
 const scroll=ui.stops.scrollTop;ui.stops.replaceChildren(...order.slice(1).map((i,j)=>row(all[i],j+1,result?.legs[j])));if(result&&data.loop)ui.stops.append(row(data.depot,0,result.legs.at(-1),true));if(!data.stops.length)ui.stops.append(node('li','empty','No hay paradas. Añade una dirección o carga el ejemplo.'));ui.stops.scrollTop=scroll;draw();
}
let worker;
function persist(){try{localStorage.setItem(key,JSON.stringify(data));}catch{storeError=true;}}
function changed(text){ticket++;working=false;result=null;selected=null;msg=text;problem=false;persist();render();}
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
function openEditor(id){if(!id&&data.stops.length>=40)return;editTarget=id;const p=id==='depot'?data.depot:data.stops.find(x=>x.id===id);ui['editor-title'].textContent=id==='depot'?'Editar punto de salida':id?'Editar dirección':'Añadir dirección';ui.search.value='';clearChoice();ui.matches.replaceChildren();ui['edit-error'].textContent='';if(p)setChoice([p.name,p.lat,p.lon],'catalog');ui.editor.showModal();ui.search.focus();ui.search.select();}
function markPin(coord){if(!pinning)return;unpin();const label=ui.search.value.trim()||'Punto '+coord.map(n=>n.toFixed(5)).join(', ');setChoice([label,...coord],'pin');ui.editor.showModal();ui.save.focus();}
function unpin(){pinning=false;ui['pin-banner'].hidden=true;ui.map.closest('.map-panel').classList.remove('pinning');}
ui.pin.addEventListener('click',()=>{pinning=true;ui.editor.close();ui['pin-banner'].hidden=false;ui.map.closest('.map-panel').classList.add('pinning');ui.map.scrollIntoView({block:'center'});});
ui['pin-cancel'].addEventListener('click',()=>{unpin();ui.editor.showModal();ui.search.focus();});
map.on('click',e=>markPin([e.latlng.lat,e.latlng.lng]));
ui['edit-form'].addEventListener('submit',e=>{e.preventDefault();if(!choice){ui['edit-error'].textContent='Elige una dirección de la lista o marca el punto en el mapa.';return;}const {kind,...p}=choice;if(!valid(p)){ui['edit-error'].textContent='Ese punto queda fuera de la cobertura de la demo. Elige una dirección de Linares.';return;}if(data.stops.some(x=>x.id!==editTarget&&same(x,p))){ui['edit-error'].textContent='Ya hay una parada en esa ubicación.';return;}if(editTarget==='depot')data.depot=p;else if(editTarget)data.stops=data.stops.map(x=>x.id===editTarget?p:x);else if(data.stops.length<40)data.stops.push(p);ui.editor.close();changed('Dirección guardada. Calcula de nuevo para actualizar la ruta.');fitRoute();});
ui.search.addEventListener('input',suggest);ui.close.addEventListener('click',()=>ui.editor.close()); ui.add.addEventListener('click',()=>openEditor(null));
ui.loop.addEventListener('change',()=>{data.loop=ui.loop.checked;changed('Opción de regreso actualizada. Calcula de nuevo para actualizar la ruta.');});
ui.reset.addEventListener('click',()=>{if(!resetPending){resetPending=true;ui.reset.textContent='Confirmar ejemplo';setTimeout(()=>{resetPending=false;ui.reset.textContent='↺  Cargar ejemplo';},4000);return;}resetPending=false;ui.reset.textContent='↺  Cargar ejemplo';data=original();changed('Ejemplo cargado.');calculate();});
ui.clear.addEventListener('click',()=>{data.stops=[];ui.clear.closest('details').open=false;changed('Se han borrado todas las paradas.');fitRoute();});
ui.optimize.addEventListener('click',calculate);ui.fit.addEventListener('click',fitRoute);
render();if(data.stops.length)calculate();else{msg='Añade una dirección para calcular la ruta.';render();fitRoute();}
const byAddr=new Map();
for(const [p,long,short] of addr)for(const k of new Set([long,short])){if(!byAddr.has(k))byAddr.set(k,[]);byAddr.get(k).push(p);}
const importing=$('import-editor'), fileInput=$('import-file'), reportImport=$('import-status'), importReview=$('import-review'), importApply=$('import-apply');
let queued=[],importTicket=0;
function clearImport(){++importTicket;queued=[];importReview.replaceChildren();importApply.disabled=true;reportImport.textContent='';fileInput.value='';}
$('import').addEventListener('click',()=>{clearImport();importing.showModal();});
$('import-close').addEventListener('click',()=>importing.close());
importing.addEventListener('close',clearImport);
fileInput.addEventListener('change',async()=>{const f=fileInput.files[0], t=++importTicket; queued=[];importReview.replaceChildren();importApply.disabled=true;reportImport.textContent='';if(!f)return;
 try{
  if(f.size>750000)throw Error('El archivo supera 750 KB. Reduce el número de filas y vuelve a intentarlo.');
  if(!/\.(xlsx|csv)$/i.test(f.name))throw Error('Usa un archivo .xlsx o .csv.');
  reportImport.textContent='Revisando las direcciones…';
  const bytes=new Uint8Array(await f.arrayBuffer());if(t!==importTicket)return;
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
  const wb=XLSX.read(bytes,{type:'array',sheets:0,sheetRows:102,cellHTML:false,cellFormula:false,raw:true});
  const rows=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,defval:'',raw:false,blankrows:false});
  if(!rows.length)throw Error('El archivo no tiene direcciones.');
  const head=rows[0].map(x=>normalize(String(x))), single=head.findIndex(x=>x==='direccion'||x==='direccion completa'||x==='address'), street=head.findIndex(x=>x==='calle'||x==='via'), num=head.findIndex(x=>['numero','portal','num','n'].includes(x));
  if(single<0&&(street<0||num<0))throw Error('La primera fila debe tener «Dirección» o las columnas «Calle» y «Número».');
  const incoming=rows.slice(1);if(incoming.length>100)throw Error('Importa hasta 100 filas por archivo; el plan admite 40 paradas.');
  let noMatch=0,dups=0,overflow=0;const pending=[];
  for(const row of incoming){const name=String(single>=0?row[single]??'':(row[street]??'')+' '+(row[num]??'')).trim();if(!name)continue;
    const k=normalize(name).replace(/\s+(?:23700\s+)?linares(?:\s+jaen)?$/,'').replace(/^av /,'avenida ');
    const hits=byAddr.get(k)||[];
    let label='';if(hits.length!==1){noMatch++;label='Sin coincidencia exacta';}
    else{const p=point(hits[0],uid());if([...data.stops,...pending].some(x=>same(x,p))){dups++;label='Duplicada';}else if(data.stops.length+pending.length>=40){overflow++;label='Fuera del límite de 40';}else pending.push(p);}
    if(label)importReview.append(node('li','',label+': '+name.slice(0,130)));
  }
  queued=pending;importApply.disabled=!pending.length;reportImport.textContent=`${pending.length} listas para añadir · ${noMatch} sin coincidencia exacta · ${dups} duplicadas${overflow?' · '+overflow+' fuera del límite':''}.`;
 }catch(e){if(t===importTicket)reportImport.textContent=e?.message||'No se pudo abrir el archivo.';}
});
importApply.addEventListener('click',()=>{const n=queued.length;if(!n||data.stops.length+n>40)return;data.stops.push(...queued);importing.close();changed(n+' direcciones añadidas. Calcula de nuevo para actualizar la ruta.');fitRoute();});
