'use strict';

function centralStreet(address){return address.replace(/,\s*[^,]+$/,'').trim();}
function centralDemoPhone(i){return `600 00 XX ${String(i+1).padStart(2,'0')}`;}
function centralPhoneOkay(phone){const s=String(phone||'').trim();return /^\+?[\d ()-]+$/.test(s)&&s.replace(/\D/g,'').length>=7&&s.replace(/\D/g,'').length<=15;}
function centralPhoneLine(make,phone,source='Teléfono de ejemplo'){const line=make('span','central-phone');line.append(make('span','',`${source}: ${phone}`));if(centralPhoneOkay(phone)){const call=make('a','central-call','Llamar');call.href='tel:'+String(phone).replace(/[^+\d]/g,'');call.setAttribute('aria-label',`Llamar al ${phone}`);line.append(' ',call);}else{const call=make('button','central-call','Llamar');call.type='button';call.disabled=true;call.title='Teléfono ficticio o no válido: no se puede llamar';call.setAttribute('aria-label',`Llamar no disponible para el teléfono de ejemplo ${phone}`);line.append(' ',call);}return line;}

function setupCentral({snapshot,readDeliverySheet,portalMatches,normalize,streetCatalog,getIncidents}) {
 const byId=id=>document.getElementById('central-'+id);
 const dialog=document.getElementById('central');
 const labels={driving:'En camino',arrived:'En parada',signed:'Albarán firmado',done:'Ruta finalizada',pending:'Por iniciar',unplanned:'Sin ruta calculada',idle:'Sin paquetes asignados',review:'Pendientes de firma'};
 const fleet=[
  {name:'Irene Roldán',route:'RC-21',zone:'Oeste',streets:['Calle Mina Del Mimbre'],towns:['Guarromán'],total:14,index:5,signed:5,status:'driving',elapsedMinutes:138,places:['Calle Santiago, 14','Calle Cervantes, 10','Calle Viriato, 1']},
  {name:'Diego Serrano',route:'RC-22',zone:'Centro',streets:['Calle Doctor Fleming'],towns:['Jabalquinto'],total:12,index:7,signed:7,status:'arrived',elapsedMinutes:184,places:['Calle Canalejas, 1','Calle Velarde, 1','Calle Baños, 1']},
  {name:'Clara Funes',route:'RC-23',zone:'Este',streets:['Calle Irlanda'],towns:['Bailén'],total:10,index:10,signed:10,status:'done',elapsedMinutes:110,places:['Calle Granada, 1']}
 ];
 const zones=['Oeste','Centro','Este'], settingsKey='rutacero-central-reglas-v1';
 let step=0, importTicket=0, queued=null, driverMap=null, mapMarkers=[], mapRoutes=[], mapFilter=byId('map-filter');
 try{
  const saved=JSON.parse(sessionStorage.getItem(settingsKey));
  if(Array.isArray(saved)&&saved.length===fleet.length&&saved.every(p=>p&&(zones.includes(p.zone)||p.zone==='')&&['streets','towns'].every(key=>Array.isArray(p[key])&&p[key].length<=100&&p[key].every(v=>typeof v==='string'&&v.length<=140))))saved.forEach(({zone,streets,towns},i)=>Object.assign(fleet[i],{zone,streets,towns}));
 }catch{/* Sin almacenamiento de sesión. */}
 const fileInput=byId('file'), progressText=byId('import-status'), preview=byId('import-preview');
 const stamp=new Intl.DateTimeFormat('es-ES',{hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23',timeZone:'Europe/Madrid'});
 const make=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
 const driverColors=['#24734d','#226ca8','#9a568d'];
 const fallbackPoints=[[38.095,-3.637],[38.096,-3.632],[38.092,-3.628]];
 function pointFor(p,index=p.index){if(p.groups?.length){const g=p.groups[Math.max(0,Math.min(index,p.groups.length-1))];if(Number.isFinite(g?.lat)&&Number.isFinite(g?.lon))return [g.lat,g.lon];}const place=p.places?.[Math.max(0,index-p.firstIndex)%p.places.length];const hits=place?portalMatches(place):[];return hits.length===1&&Number.isFinite(hits[0][1])&&Number.isFinite(hits[0][2])?[hits[0][1],hits[0][2]]:fallbackPoints[fleet.indexOf(p)]||fallbackPoints[0];}
 function routeFor(p){if(p.groups?.length){return p.groups.map(g=>Number.isFinite(g.lat)&&Number.isFinite(g.lon)?[g.lat,g.lon]:null).filter(Boolean);}return (p.places||[]).map(name=>portalMatches(name)).filter(h=>h.length===1).map(h=>[h[0][1],h[0][2]]);}
 function initDriverMap(){if(driverMap)return;driverMap=L.map(byId('driver-map'),{zoomControl:true,attributionControl:false,scrollWheelZoom:false}).setView([38.094,-3.637],13);for(const [kind,path] of (LINARES?.p||[])){const styles={building:{color:'#ccd5c8',weight:.5,fillColor:'#d7ddd2',fillOpacity:.72},park:{color:'#b8d0b0',weight:.6,fillColor:'#cddfc3',fillOpacity:.7},water:{color:'#9fc8d1',weight:1,fillColor:'#c1dce0',fillOpacity:.8},ped:{color:'#e7e1d1',weight:.4,fillColor:'#e9e7d9',fillOpacity:.7}};L.polygon(path,styles[kind]||styles.building).addTo(driverMap);}const lineColors={major:'#eadfbe',mid:'#f9f6e9',small:'#fcfdf7',foot:'#d1d7ca',rail:'#a5a394',water:'#abcbd0'};for(const [kind,path] of (LINARES?.m||[]))L.polyline(path,{color:lineColors[kind]||'#f7f8f2',weight:kind==='major'?4:kind==='mid'?3:2,dashArray:kind==='rail'?'4 4':null}).addTo(driverMap);fleet.forEach((p,i)=>{p.position=pointFor(p);const points=routeFor(p), color=driverColors[i],route=L.polyline(points.length>1?points:[p.position],{color,weight:4,opacity:.68,dashArray:'7 6'}).addTo(driverMap);const pin=make('span','central-driver-marker'),dot=make('span','central-driver-dot'),tag=make('span','central-driver-name',p.name),labelOffset=[[-58,-31],[58,-31],[0,-35]][i];pin.style.setProperty('--driver-color',color);tag.style.setProperty('--label-x',labelOffset[0]+'px');tag.style.setProperty('--label-y',labelOffset[1]+'px');pin.append(dot,tag);const marker=L.marker(p.position,{icon:L.divIcon({html:pin,className:'central-driver-icon',iconSize:[18,18],iconAnchor:[9,9]}),title:p.name}).addTo(driverMap);marker.bindPopup('');mapRoutes.push(route);mapMarkers.push(marker);});applyMapFilter();requestAnimationFrame(()=>driverMap.invalidateSize());}
 function applyMapFilter(){if(!driverMap)return;const selected=mapFilter.value;mapMarkers.forEach((m,i)=>{const visible=selected==='all'||selected===String(i);if(visible&&!driverMap.hasLayer(m))m.addTo(driverMap);if(!visible&&driverMap.hasLayer(m))driverMap.removeLayer(m);if(visible&&!driverMap.hasLayer(mapRoutes[i]))mapRoutes[i].addTo(driverMap);if(!visible&&driverMap.hasLayer(mapRoutes[i]))driverMap.removeLayer(mapRoutes[i]);});const visible=selected==='all'?fleet.map(p=>p.position):[fleet[Number(selected)]?.position].filter(Boolean);if(visible.length)driverMap.fitBounds(L.latLngBounds(visible),{padding:[25,25],maxZoom:selected==='all'?14:15,animate:false});}
 function updateDriverMap(){if(!driverMap)return;fleet.forEach((p,i)=>{const pos=p.position||pointFor(p);mapMarkers[i].setLatLng(pos);mapMarkers[i].setPopupContent(`<strong>${p.name}</strong><br>${labels[p.status]} · parada ${Math.max(1,p.index+1)}`);});}
 function animateDriver(p,to){const i=fleet.indexOf(p),marker=mapMarkers[i],from=[...p.position],start=performance.now(),duration=1400;p.moving=true;const step=now=>{const t=Math.min(1,(now-start)/duration),eased=t*t*(3-2*t),pos=[from[0]+(to[0]-from[0])*eased,from[1]+(to[1]-from[1])*eased];p.position=pos;marker.setLatLng(pos);if(t<1)requestAnimationFrame(step);else{p.position=to;p.moving=false;render();}};requestAnimationFrame(step);}
 function minuteText(value){const mins=Math.max(0,Math.round(value||0));return `${Math.floor(mins/60)} h ${String(mins%60).padStart(2,'0')} min`;}
 function driverForIncident(x){return ownerFor({street:centralStreet(x.name||''),town:'Linares',zone:Number.isFinite(x.lon)?zoneAt(x.lon):''});}
 function renderIncidentFeed(){const items=getIncidents?.()||[],list=byId('incidents-list'),empty=byId('incidents-empty');list.replaceChildren(...items.map(x=>{const li=make('li','central-incident-item'),idx=driverForIncident(x),driver=idx>=0?fleet[idx].name:'Sin asignar';li.append(make('strong','',x.name),make('span','incident-badge','Incidencia · '+x.reason),make('small','',`${x.parcel||'Sin paquete'} · ${driver}`));return li;}));empty.hidden=items.length>0;}
 function renderSummary(){const box=byId('summary-content'),items=getIncidents?.()||[],counts=fleet.map((p,i)=>items.filter(x=>driverForIncident(x)===i).length);const table=make('table','central-summary-table'),thead=make('thead'),hr=make('tr');for(const title of ['Repartidor','Entregados','Incidencias','Tiempo de ruta (simulado)'])hr.append(make('th','',title));thead.append(hr);const body=make('tbody');fleet.forEach((p,i)=>{const tr=make('tr');tr.append(make('th','',p.name),make('td','',`${p.signed} / ${p.total}`),make('td','',String(counts[i])),make('td','',minuteText(p.elapsedMinutes)));body.append(tr);});table.append(thead,body);box.replaceChildren(table);}
 function card(p){
  const cell=make('li','central-person');
  const top=make('div','central-person-head'), who=make('div','central-who');
  const initials=p.name.split(' ').slice(0,2).map(x=>x[0]).join('');
  const avatar=make('span','central-avatar',initials);avatar.setAttribute('aria-hidden','true');
  const title=make('div');title.append(make('h4','',p.name),make('small','central-code',p.streets?`${p.route} · ${p.zone?'Linares '+p.zone:'Sin zona fija'}`:p.route));
  who.append(avatar,title);
  const badge=make('span','central-badge',labels[p.status]);badge.dataset.state=p.status;top.append(who,badge);
  const stopTotal=p.groups?.length??p.total;
  const stop=p.index<stopTotal?`${p.index+1} / ${stopTotal}`:'Fin de ruta';
  const location=make('div','central-stop');location.append(make('span','copilot-label','PARADA'),make('strong','',p.index>=0&&p.total?stop:'Sin iniciar'),make('small','',p.place||(p.groups?'No hay paradas en esta zona':p.total?'Sin parada registrada':'Calcula una ruta para empezar')));const current=p.groups?.[p.index];const currentContacts=current?.contacts?.length?current.contacts:[{phone:centralDemoPhone(Math.max(0,p.index)),demo:true}];if(p.total)currentContacts.forEach(c=>location.append(centralPhoneLine(make,c.phone,c.demo?'Teléfono de ejemplo':'Teléfono destinatario')));
  const score=make('div','central-score'), count=make('div','central-score-count');count.append(make('span','',p.groups?'Paquetes firmados':'Entregas firmadas'),make('strong','',p.total?`${p.signed} / ${p.total}`:'Sin ruta'));
  const progress=make('progress');progress.max=p.total||1;progress.value=p.signed;progress.setAttribute('aria-label',`Entregas firmadas de ${p.name}`);score.append(count,progress);
  cell.append(top,location,score);
  if(p.groups?.length){
   const details=make('details','central-assignment');details.open=p.expanded;
   details.append(make('summary','',`Ver ${p.total} ${p.total===1?'paquete asignado':'paquetes asignados'}`));
   const list=make('ol');
   p.groups.forEach(g=>{const row=make('li');row.append(make('strong','',g.place),make('small','',g.parcels.join(', ')));(g.contacts||[]).forEach(c=>row.append(centralPhoneLine(make,c.phone,c.demo?'Teléfono de ejemplo':'Teléfono destinatario')));list.append(row);});
   details.append(list);cell.append(details);
   details.addEventListener('toggle',()=>{p.setExpanded(details.open);});
  }
  return cell;
 }
 function render(){
  byId('fleet').replaceChildren(...fleet.map(p=>card({...p,setExpanded:open=>{p.expanded=open;},place:p.groups?p.groups[p.index]?.place??p.groups.at(-1)?.place:p.index<p.total?p.places[(p.index-p.firstIndex)%p.places.length]:p.places.at(-1)})));
  const signed=fleet.reduce((n,p)=>n+p.signed,0), total=fleet.reduce((n,p)=>n+p.total,0);
  byId('running').textContent=fleet.filter(p=>p.total&&p.status!=='done').length;
  byId('signed').textContent=`${signed} / ${total}`;
  byId('finished').textContent=fleet.filter(p=>p.status==='done').length;
  const local=snapshot();
  byId('local').replaceChildren(card({...local,name:'Ruta de este navegador',route:local.at?`Último registro: ${stamp.format(local.at)} · hora peninsular`:'Solo en este navegador'}));
  byId('advance').disabled=fleet.every(p=>!p.total||p.status==='done')||fleet.some(p=>p.moving);
  updateDriverMap();renderIncidentFeed();renderSummary();
 }
 for(const p of fleet)p.firstIndex=p.index;
 byId('advance').addEventListener('click',()=>{
  const active=fleet.filter(p=>p.total&&p.status!=='done');if(!active.length)return;
  const p=active[step%active.length], from=[...(p.position||pointFor(p))];step++;let destination=null;
  if(p.status==='driving'){p.status='arrived';p.elapsedMinutes+=4;}
  else if(p.status==='arrived'){p.signed+=p.groups?.[p.index]?.parcels.length??1;p.status='signed';p.elapsedMinutes+=5;}
  else{p.index++;p.status=p.index===(p.groups?.length??p.total)?'done':'driving';p.elapsedMinutes+=6;if(p.status!=='done'){p.position=from;destination=pointFor(p);}}
  render();if(destination)animateDriver(p,destination);byId('event').textContent=`Movimiento simulado ${step}: ${p.name} · ${labels[p.status]}.`;
 });
 function ruleField(tag,label,id){const field=make('label','central-rule-field'), input=make(tag);input.id=id;field.append(make('span','',label),input);return [field,input];}
 const forms=fleet.map((p,i)=>{
  const row=make('fieldset','central-rule'), title=make('legend','',p.name);
  const [zoneField,zone]=ruleField('select','Zona en Linares',`central-rule-zone-${i}`);
  for(const z of ['',...zones]){const option=make('option','',z||'Sin zona fija');option.value=z;zone.append(option);}zone.value=p.zone;
  const [streetField,streets]=ruleField('textarea','Calles de Linares',`central-rule-streets-${i}`);
  const [townField,towns]=ruleField('textarea','Pueblos o localidades',`central-rule-towns-${i}`);
  streets.placeholder='Ej.: Calle Santiago';towns.placeholder='Ej.: Bailén';
  streets.value=p.streets.join('\n');towns.value=p.towns.join('\n');
  for(const field of [streets,towns]){field.rows=2;field.maxLength=8000;}
  row.append(title,zoneField,streetField,townField);byId('rule-fields').append(row);
  return {zone,streets,towns};
 });
 byId('rules-form').addEventListener('submit',e=>{
  e.preventDefault();const feedback=byId('rules-status');feedback.dataset.error='true';
  const split=fields=>[...new Map(fields.split(/[;\n]+/).map(x=>x.trim()).filter(Boolean).map(x=>[normalize(x),x])).values()];
  const edited=forms.map(f=>({zone:f.zone.value,streets:split(f.streets.value),towns:split(f.towns.value)}));
  for(const [key,kind] of [['streets','La calle'],['towns','La localidad'],['zone','La zona']]){
   const assigned=new Map();
   for(const [i,p] of edited.entries()){
    const list=Array.isArray(p[key])?p[key]:p[key]?[p[key]]:[];
    if(list.length>100||list.some(v=>v.length>140||!normalize(v))){feedback.textContent=`Revisa los nombres en la ficha de ${fleet[i].name}.`;return;}
    for(const value of list){const k=normalize(value);
     if(key==='streets'&&!streetCatalog.has(k)){feedback.textContent=`No encontramos «${value}» en el callejero de Linares. Escribe la calle sin el número de portal.`;return;}
     if(assigned.has(k)){feedback.textContent=`${kind} «${value}» no puede asignarse a ${assigned.get(k)} y a ${fleet[i].name} a la vez.`;return;}
     assigned.set(k,fleet[i].name);
    }
   }
  }
  edited.forEach((p,i)=>Object.assign(fleet[i],p));
  try{sessionStorage.setItem(settingsKey,JSON.stringify(edited));}catch{/* Funciona durante esta visita. */}
  render();feedback.dataset.error='false';feedback.textContent='Reglas guardadas en esta pestaña. El reparto ya aplicado no cambia.';
  if(fileInput.files[0])reviewFile();
 });
 function zoneAt(lon){return lon< -3.640?'Oeste':lon< -3.625?'Centro':'Este';}
 function ownerFor({street,town,zone}){
  const streetKey=normalize(street), townKey=normalize(town);
  const byStreet=streetKey?fleet.findIndex(p=>p.streets.some(s=>normalize(s)===streetKey)):-1;
  if(byStreet>=0)return byStreet;
  const byTown=townKey?fleet.findIndex(p=>p.towns.some(t=>normalize(t)===townKey)):-1;
  return byTown>=0?byTown:zone?fleet.findIndex(p=>p.zone===zone):-1;
 }
 function clearPreview(){queued=null;preview.replaceChildren();preview.hidden=true;byId('import-issues').replaceChildren();byId('import-errors').hidden=true;byId('import-errors').open=false;byId('apply').disabled=true;}
 async function reviewFile(){
  const f=fileInput.files[0], tick=++importTicket;clearPreview();
  progressText.textContent=f?'Leyendo el archivo…':'No se ha seleccionado ningún archivo.';if(!f)return;
  try{
   const rows=await readDeliverySheet(f);if(tick!==importTicket)return;
   if(!rows.length)throw Error('El archivo está vacío.');
   const head=rows[0].map(v=>normalize(String(v)));
   const find=(...names)=>head.findIndex(n=>names.includes(n));
   const parcel=find('paquete','numero de paquete','numero paquete','referencia','envio'), address=find('direccion','direccion completa','address'), street=find('calle','via'), number=find('numero','portal','num','n'), townCol=find('localidad','pueblo','municipio','ciudad'), phoneCol=find('telefono','telefono de contacto','telefono destinatario','telefono del destinatario','telefono cliente','movil','celular');
   if(parcel<0||(address<0&&(street<0||number<0)))throw Error('La primera fila debe tener «Paquete» y «Dirección» (o «Calle» y «Número»).');
   const incoming=rows.slice(1);if(!incoming.length)throw Error('El archivo no tiene paquetes.');
   if(incoming.length>100)throw Error('El límite de la demo es de 100 filas por archivo.');
   const drafts=fleet.map(()=>new Map()), seen=new Set(), issues=[];
   incoming.forEach((row,i)=>{
    const value=key=>String(row[key]??'').trim();
    const id=value(parcel), name=address>=0?value(address):`${value(street)} ${value(number)}`.trim(), suppliedPhone=value(phoneCol), phone=suppliedPhone||centralDemoPhone(seen.size), demo=!suppliedPhone;
    const town=value(townCol)||'Linares';
    const local=normalize(town)==='linares';
    const hits=local&&name?portalMatches(name):[];
    const unique=id.toLocaleLowerCase('es');
    let reason='';
    if(!id||id.length>80)reason='Referencia ausente o de más de 80 caracteres';
    else if(seen.has(unique))reason='Referencia repetida';
    else if(local&&hits.length!==1)reason='Portal sin coincidencia exacta en Linares';
    else if(!local&&(!name||name.length>140||town.length>140||!normalize(town)))reason='Falta una dirección o localidad válida';
    const [place,lat,lon]=hits[0]||[name];
    const owner=reason?-1:ownerFor({street:local?centralStreet(place):'',town,zone:local?zoneAt(lon):''});
    if(!reason&&owner<0)reason='Sin repartidor para la calle, la zona o la localidad';
    if(reason){issues.push(`Registro ${i+1}${id?' · '+id.slice(0,80):''}: ${reason}`);return;}
    seen.add(unique);
    const key=local?`${place}|${lat},${lon}`:`${normalize(place)}|${normalize(town)}`, draft=drafts[owner];
    if(!draft.has(key))draft.set(key,{place:local?place:`${place} · ${town} (sin verificar)`,lat:local?lat:null,lon:local?lon:null,parcels:[],contacts:[]});
    draft.get(key).parcels.push(id);draft.get(key).contacts.push({parcel:id,phone,demo});
   });
   const plans=drafts.map(d=>[...d.values()]);
   preview.replaceChildren(...plans.map((groups,i)=>{
    const li=make('li'), total=groups.reduce((n,g)=>n+g.parcels.length,0);
    li.append(make('strong','',fleet[i].name),make('small','',`${total} ${total===1?'paquete':'paquetes'} · ${groups.length} ${groups.length===1?'parada':'paradas'}`));return li;
   }));preview.hidden=false;
   if(issues.length){byId('import-issues').replaceChildren(...issues.map(text=>make('li','',text)));byId('import-errors').hidden=false;}
   progressText.textContent=`${f.name.slice(0,100)} · ${seen.size} de ${incoming.length} paquetes asignables${issues.length?' · '+issues.length+' filas sin asignar':''}.`;
   if(seen.size){queued={plans,count:seen.size};byId('apply').disabled=false;}
  }catch(e){if(tick===importTicket)progressText.textContent=e?.message||'No se pudo abrir el archivo.';}
 }
 fileInput.addEventListener('change',reviewFile);
 byId('apply').addEventListener('click',()=>{
  if(!queued)return;
  const {plans,count}=queued;
  plans.forEach((groups,i)=>{
   const total=groups.reduce((n,g)=>n+g.parcels.length,0);
   Object.assign(fleet[i],{groups,total,index:total?0:-1,signed:0,status:total?'driving':'idle',elapsedMinutes:0,expanded:false,position:total?pointFor({...fleet[i],groups,index:0},0):fleet[i].position});
  });
  step=0;render();clearPreview();fileInput.value='';
  byId('event').textContent=`Reparto aplicado: ${count} ${count===1?'paquete asignado':'paquetes asignados'} por zona. Ya puedes simular la entrega.`;
  progressText.textContent='Reparto aplicado a la flota simulada.';
  byId('import').open=false;byId('advance').focus();
 });
 byId('summary-open').addEventListener('click',()=>{const summary=byId('day-summary');summary.hidden=!summary.hidden;byId('summary-open').setAttribute('aria-expanded',String(!summary.hidden));if(!summary.hidden)renderSummary();});
 mapFilter.addEventListener('change',applyMapFilter);
 byId('open').addEventListener('click',()=>{render();dialog.showModal();parcelOps.paint();requestAnimationFrame(()=>{initDriverMap();driverMap.invalidateSize();applyMapFilter();});});
 byId('close').addEventListener('click',()=>dialog.close());
 return {refresh(){if(dialog.open)render();}};
}
