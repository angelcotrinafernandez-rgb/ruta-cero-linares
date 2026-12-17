'use strict';

function centralStreet(address){return address.replace(/,\s*[^,]+$/,'').trim();}

function setupCentral({snapshot,readDeliverySheet,portalMatches,normalize,streetCatalog}) {
 const byId=id=>document.getElementById('central-'+id);
 const dialog=document.getElementById('central');
 const labels={driving:'En camino',arrived:'En parada',signed:'Albarán firmado',done:'Ruta finalizada',pending:'Por iniciar',unplanned:'Sin ruta calculada',idle:'Sin paquetes asignados',review:'Pendientes de firma'};
 const fleet=[
  {name:'Irene Roldán',route:'RC-21',zone:'Oeste',streets:['Calle Mina Del Mimbre'],towns:['Guarromán'],total:14,index:5,signed:5,status:'driving',places:['Calle Santiago, 14','Calle Cervantes, 10','Calle Viriato, 1']},
  {name:'Diego Serrano',route:'RC-22',zone:'Centro',streets:['Calle Doctor Fleming'],towns:['Jabalquinto'],total:12,index:7,signed:7,status:'arrived',places:['Calle Canalejas, 1','Calle Velarde, 1','Calle Baños, 1']},
  {name:'Clara Funes',route:'RC-23',zone:'Este',streets:['Calle Irlanda'],towns:['Bailén'],total:10,index:10,signed:10,status:'done',places:['Calle Granada, 1']}
 ];
 const zones=['Oeste','Centro','Este'], settingsKey='rutacero-central-reglas-v1';
 let step=0, importTicket=0, queued=null;
 try{
  const saved=JSON.parse(sessionStorage.getItem(settingsKey));
  if(Array.isArray(saved)&&saved.length===fleet.length&&saved.every(p=>p&&(zones.includes(p.zone)||p.zone==='')&&['streets','towns'].every(key=>Array.isArray(p[key])&&p[key].length<=100&&p[key].every(v=>typeof v==='string'&&v.length<=140))))saved.forEach(({zone,streets,towns},i)=>Object.assign(fleet[i],{zone,streets,towns}));
 }catch{/* Sin almacenamiento de sesión. */}
 const fileInput=byId('file'), progressText=byId('import-status'), preview=byId('import-preview');
 const stamp=new Intl.DateTimeFormat('es-ES',{hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23',timeZone:'Europe/Madrid'});
 const make=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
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
  const location=make('div','central-stop');location.append(make('span','copilot-label','PARADA'),make('strong','',p.index>=0&&p.total?stop:'Sin iniciar'),make('small','',p.place||(p.groups?'No hay paradas en esta zona':p.total?'Sin parada registrada':'Calcula una ruta para empezar')));
  const score=make('div','central-score'), count=make('div','central-score-count');count.append(make('span','',p.groups?'Paquetes firmados':'Entregas firmadas'),make('strong','',p.total?`${p.signed} / ${p.total}`:'Sin ruta'));
  const progress=make('progress');progress.max=p.total||1;progress.value=p.signed;progress.setAttribute('aria-label',`Entregas firmadas de ${p.name}`);score.append(count,progress);
  cell.append(top,location,score);
  if(p.groups?.length){
   const details=make('details','central-assignment');details.open=p.expanded;
   details.append(make('summary','',`Ver ${p.total} ${p.total===1?'paquete asignado':'paquetes asignados'}`));
   const list=make('ol');
   p.groups.forEach(g=>{const row=make('li');row.append(make('strong','',g.place),make('small','',g.parcels.join(', ')));list.append(row);});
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
  byId('advance').disabled=fleet.every(p=>!p.total||p.status==='done');
 }
 for(const p of fleet)p.firstIndex=p.index;
 byId('advance').addEventListener('click',()=>{
  const active=fleet.filter(p=>p.total&&p.status!=='done');if(!active.length)return;
  const p=active[step%active.length];step++;
  if(p.status==='driving')p.status='arrived';
  else if(p.status==='arrived'){p.signed+=p.groups?.[p.index]?.parcels.length??1;p.status='signed';}
  else{p.index++;p.status=p.index===(p.groups?.length??p.total)?'done':'driving';}
  render();byId('event').textContent=`Movimiento simulado ${step}: ${p.name} · ${labels[p.status]}.`;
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
   const parcel=find('paquete','numero de paquete','numero paquete','referencia','envio'), address=find('direccion','direccion completa','address'), street=find('calle','via'), number=find('numero','portal','num','n'), townCol=find('localidad','pueblo','municipio','ciudad');
   if(parcel<0||(address<0&&(street<0||number<0)))throw Error('La primera fila debe tener «Paquete» y «Dirección» (o «Calle» y «Número»).');
   const incoming=rows.slice(1);if(!incoming.length)throw Error('El archivo no tiene paquetes.');
   if(incoming.length>100)throw Error('El límite de la demo es de 100 filas por archivo.');
   const drafts=fleet.map(()=>new Map()), seen=new Set(), issues=[];
   incoming.forEach((row,i)=>{
    const value=key=>String(row[key]??'').trim();
    const id=value(parcel), name=address>=0?value(address):`${value(street)} ${value(number)}`.trim();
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
    if(!draft.has(key))draft.set(key,{place:local?place:`${place} · ${town} (sin verificar)`,parcels:[]});
    draft.get(key).parcels.push(id);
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
   Object.assign(fleet[i],{groups,total,index:total?0:-1,signed:0,status:total?'driving':'idle',expanded:false});
  });
  step=0;render();clearPreview();fileInput.value='';
  byId('event').textContent=`Reparto aplicado: ${count} ${count===1?'paquete asignado':'paquetes asignados'} por zona. Ya puedes simular la entrega.`;
  progressText.textContent='Reparto aplicado a la flota simulada.';
  byId('import').open=false;byId('advance').focus();
 });
 byId('open').addEventListener('click',()=>{render();dialog.showModal();});
 byId('close').addEventListener('click',()=>dialog.close());
 return {refresh(){if(dialog.open)render();}};
}
