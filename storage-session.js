'use strict';
function trainingAPI(slot){
  const need=(ok,msg)=>{if(!ok)throw Error(msg)},obj=x=>x&&typeof x==='object'&&!Array.isArray(x),clean=x=>typeof x==='string'&&x.trim().length>0&&x.trim().length<=100,canon=x=>x.trim().toLowerCase().replace(/\s+/g,' ');
  const exists=(s,id)=>s.program?.sessions.some(x=>x.id===id);
  const valid=(k,v)=>k==='sets'&&Number.isInteger(v)&&v>=0&&v<=20||k==='reps'&&Number.isInteger(v)&&v>=1&&v<=100||k==='rpe'&&Number.isFinite(v)&&v>=1&&v<=10||k==='weight'&&Number.isFinite(v)&&v>=0;
  function normalize(s){
    if(!Object.hasOwn(s.v2,'training'))s.v2.training={sessions:[],custom:[],corrections:[]};
    const t=s.v2.training;need(obj(t)&&Array.isArray(t.sessions)&&Array.isArray(t.custom)&&Array.isArray(t.corrections),'Configuración de entrenamiento inválida');
    const ids=new Set(),keys=new Set();
    for(const p of t.sessions){
      need(obj(p)&&exists(s,p.id)&&!ids.has(p.id)&&typeof p.enabled==='boolean'&&Array.isArray(p.targets),'Sesión adaptada inválida');ids.add(p.id);
      const indices=new Set();
      for(const x of p.targets){
        need(obj(x)&&Number.isInteger(x.i)&&slot(s,p.id,x.i)&&!indices.has(x.i)&&obj(x.target)&&Array.isArray(x.omitted),'Objetivo inválido');indices.add(x.i);
        for(const [k,v] of Object.entries(x.target))need(valid(k,v),'Valor de objetivo inválido');
        need(new Set(x.omitted).size===x.omitted.length&&x.omitted.every(j=>Number.isInteger(j)&&j>=0&&j<20),'Omisiones inválidas');
      }
    }
    for(const a of t.custom){need(obj(a)&&Number.isInteger(a.i)&&slot(s,a.id,a.i)&&Array.isArray(a.names)&&a.names.every(clean),'Alternativas inválidas');const k=JSON.stringify([a.id,a.i]);need(!keys.has(k)&&new Set(a.names.map(canon)).size===a.names.length,'Alternativas duplicadas');keys.add(k)}
    for(const c of t.corrections)need(obj(c)&&Number.isInteger(c.i)&&slot(s,c.id,c.i)&&clean(c.from)&&clean(c.to)&&typeof c.date==='string'&&Number.isFinite(Date.parse(c.date)),'Corrección inválida');
    return s;
  }
  function config(s,id,create=false){let p=s.v2.training.sessions.find(x=>x.id===id);if(!p&&create){need(exists(s,id),'Sesión inexistente');p={id,enabled:false,targets:[]};s.v2.training.sessions.push(p)}return p}
  function entry(s,id,i,create=false){const p=config(s,id,create);let x=p?.targets.find(y=>y.i===i);if(!x&&create){need(slot(s,id,i),'Ejercicio inexistente');x={i,target:{},omitted:[]};p.targets.push(x)}return x}
  const enabled=(s,id)=>config(s,id)?.enabled===true;
  function setEnabled(s,id,v){need(typeof v==='boolean','Modo inválido');config(s,id,true).enabled=v}
  function setTarget(s,id,i,k,v){need(enabled(s,id)&&slot(s,id,i),'Activa la readaptación');need(['sets','reps','rpe','weight'].includes(k)&&(v===null||valid(k,v)),'Objetivo fuera de rango');const x=entry(s,id,i,true);if(v===null)delete x.target[k];else x.target[k]=v}
  const target=(s,id,i)=>enabled(s,id)?entry(s,id,i)?.target||{}:{};
  const count=(s,id,i)=>target(s,id,i).sets??(s.counts[id+'|'+i]||Number(String(slot(s,id,i).sets).split('-')[0]));
  const hasLog=(s,id,i,j)=>Object.keys(s.logs[id+'|'+i+'|'+j]||{}).length>0;
  const omitted=(s,id,i,j)=>enabled(s,id)&&!!entry(s,id,i)?.omitted.includes(j)&&!hasLog(s,id,i,j);
  function setOmitted(s,id,i,j,v){need(enabled(s,id)&&Number.isInteger(j)&&j>=0&&j<count(s,id,i)&&typeof v==='boolean','Omisión inválida');need(!v||!hasLog(s,id,i,j),'La serie contiene datos y no se puede omitir');const x=entry(s,id,i,true);x.omitted=x.omitted.filter(n=>n!==j);if(v)x.omitted.push(j)}
  function tally(s,id,i){const planned=count(s,id,i);let done=0,skipped=0;for(let j=0;j<planned;j++){if(omitted(s,id,i,j))skipped++;else if(s.logs[id+'|'+i+'|'+j]?.done)done++}const hidden=Object.keys(s.logs).filter(k=>k.startsWith(id+'|'+i+'|')&&Number(k.slice(k.lastIndexOf('|')+1))>=planned).length;return {planned,done,skipped,required:planned-skipped,hidden}}
  function options(s,id,i){
    const e=slot(s,id,i);if(!e)return [];const n=e.name.toUpperCase(),a=[];
    for(const [re,name] of [[/SQUAT/,'Smith Machine Squat'],[/PAUSE.*DEADLIFT/,'Smith Pause Deadlift'],[/PAUSE.*BENCH PRESS/,'Smith Pause Bench Press'],[/ROW/,'MTS Row'],[/LEG CURL|NORDIC HAM|GLUTE HAM/,'Seated Leg Curl'],[/TRICEPS|SKULL CRUSHER/,'Triceps Press'],[/PULL.UP|CHIN.UP/,'Assisted Pull-Up'],[/CALF/,'Dumbbell Calf Raise on Step'],[/BENCH PRESS/,'Dumbbell Bench Press'],[/FACE PULL/,'Seated Cable Face Pull']])if(re.test(n))a.push(name);
    const stored=[s.choices[id+'|'+i],...s.v2.archives.filter(x=>x.slot===id+'|'+i).map(x=>x.variant)],custom=s.v2.training.custom.find(x=>x.id===id&&x.i===i)?.names||[];
    // Keep legacy spellings, but avoid adding suggestions that duplicate them case-insensitively.
    const original=[...new Set([e.name,...(Array.isArray(e.alternatives)?e.alternatives:[]),...stored,...custom].filter(x=>typeof x==='string'&&x.length))];
    return [...original,...a.filter(x=>!original.some(y=>canon(x)===canon(y)))];
  }
  function add(s,id,i,value){need(slot(s,id,i)&&clean(value),'Nombre de 1 a 100 caracteres');const v=value.trim().replace(/\s+/g,' '),match=options(s,id,i).find(x=>canon(x)===canon(v));if(match)return match;let a=s.v2.training.custom.find(x=>x.id===id&&x.i===i);if(!a){a={id,i,names:[]};s.v2.training.custom.push(a)}a.names.push(v);return v}
  function correct(s,id,i,to){const e=slot(s,id,i),k=id+'|'+i,from=s.choices[k]||e?.name;need(e&&options(s,id,i).includes(to)&&clean(from)&&clean(to),'Variante inválida');if(from===to)return;need(!s.v2.archives.some(a=>a.slot===k&&a.variant===to),'Destino con historial archivado: no se fusionarán datos');need(Object.keys(s.logs).some(x=>x.startsWith(k+'|')),'No hay series que corregir');s.v2.training.corrections.push({id,i,from,to,date:new Date().toISOString()});s.choices[k]=to}
  const empty=s=>Object.values(s.v2.training).every(x=>Array.isArray(x)&&x.length===0);
  return {normalize,enabled,setEnabled,target,setTarget,count,omitted,setOmitted,tally,options,add,correct,empty};
}
function createLoadAPI(){
 const modes={unknown:'Sin confirmar',bar_total:'Peso total de barra',plates_side:'Discos por lado',dumbbell_each:'Peso por mancuerna',machine_arm:'Peso por brazo de máquina',machine_selected:'Resistencia seleccionada',assisted:'Peso de asistencia',bodyweight_added:'Peso corporal + lastre'};
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x),num=x=>Number.isFinite(x)&&x>=0,need=(v,m)=>{if(!v)throw Error(m)};
 function context(c){
  need(obj(c)&&own(modes,c.mode)&&c.mode!=='unknown'&&typeof c.equipment==='string'&&c.equipment.trim()&&c.equipment.length<=100,'Selecciona tipo y equipo');
  const x={mode:c.mode,equipment:c.equipment.trim()};
  if(c.mode==='plates_side')need(num(c.barLb),'Confirma el peso efectivo de barra');
  if(['bar_total','plates_side'].includes(c.mode)&&c.barLb!=null){need(num(c.barLb),'Barra inválida');x.barLb=c.barLb}
  if(['dumbbell_each','machine_arm'].includes(c.mode)&&c.units!=null){need([1,2].includes(c.units),'Implementos inválidos');x.units=c.units}
  if(['assisted','bodyweight_added'].includes(c.mode)&&c.bodyLb!=null){need(Number.isFinite(c.bodyLb)&&c.bodyLb>0,'Peso corporal inválido');x.bodyLb=c.bodyLb}
  return x;
 }
 function normalize(s){
  if(!own(s.v2,'equipment'))s.v2.equipment={smithBarLb:25,profiles:[]};
  const e=s.v2.equipment;need(obj(e)&&num(e.smithBarLb)&&Array.isArray(e.profiles),'Equipo inválido');
  const seen=new Set();for(const p of e.profiles){need(obj(p)&&typeof p.variant==='string'&&p.variant.length&&!seen.has(p.variant),'Perfil inválido');seen.add(p.variant);context(p.context)}
  function validate(logs,types,details){need(obj(details),'Detalles inválidos');for(const [k,t] of Object.entries(types)){need(own(modes,t),'Tipo inválido');if(t==='unknown')need(!own(details,k),'Detalle contradictorio');else{need(own(details,k)&&details[k].mode===t,'Falta contexto');context(details[k])}}for(const k of Object.keys(details))need(own(logs,k)&&own(types,k),'Detalle huérfano')}
  if(!own(s.v2,'loadDetails'))s.v2.loadDetails={};validate(s.logs,s.v2.loadTypes,s.v2.loadDetails);
  for(const a of s.v2.archives){if(!own(a,'loadDetails'))a.loadDetails={};validate(a.logs,a.loadTypes,a.loadDetails)}return s;
 }
 function setSmith(s,v){need(num(v),'Barra inválida');s.v2.equipment.smithBarLb=v}
 const profile=(s,v)=>s.v2.equipment.profiles.find(p=>p.variant===v)?.context;
 function setProfile(s,v,c){need(typeof v==='string'&&v.length,'Variante inválida');if(c.mode==='unknown'){s.v2.equipment.profiles=s.v2.equipment.profiles.filter(p=>p.variant!==v);return null}const x=context(c),p=s.v2.equipment.profiles.find(p=>p.variant===v);if(p)p.context=x;else s.v2.equipment.profiles.push({variant:v,context:x});return x}
 function confirm(s,k,v,c){
  const slot=k.slice(0,k.lastIndexOf('|')),pos=slot.lastIndexOf('|'),id=slot.slice(0,pos),i=Number(slot.slice(pos+1)),e=s.program?.sessions.find(x=>x.id===id)?.exercises[i];
  need(e,'Serie inexistente');let t,d;
  if((s.choices[slot]||e.name)===v&&own(s.logs,k)){t=s.v2.loadTypes;d=s.v2.loadDetails}
  else{const a=s.v2.archives.find(a=>a.slot===slot&&a.variant===v&&own(a.logs,k));need(a,'Registro inexistente');t=a.loadTypes;d=a.loadDetails}
  if(c.mode==='unknown'){t[k]='unknown';delete d[k];return}const x=context(c);t[k]=x.mode;d[k]=x;
 }
 function applyNew(s,k,v){const p=profile(s,v);if(p&&s.v2.loadTypes[k]==='unknown')confirm(s,k,v,p)}
 function describe(w,c){
  const r={label:modes[c?.mode||'unknown'],nominal:null,perSide:null};if(!c||c.mode==='unknown'||!num(w))return r;const x=context(c);
  if(x.mode==='bar_total'){r.nominal=w;if(x.barLb!=null&&w>=x.barLb)r.perSide=(w-x.barLb)/2}
  if(x.mode==='plates_side'){r.nominal=x.barLb+2*w;r.perSide=w}
  if(['dumbbell_each','machine_arm'].includes(x.mode)&&x.units!=null)r.nominal=w*x.units;
  if(x.mode==='bodyweight_added'&&x.bodyLb!=null)r.nominal=x.bodyLb+w;
  if(x.mode==='assisted'&&x.bodyLb!=null&&w<=x.bodyLb)r.nominal=x.bodyLb-w;
  if(!Number.isFinite(r.nominal))r.nominal=null;return r;
 }
 function plates(total,bar,sizes){
  need(num(total)&&num(bar)&&total>=bar&&Array.isArray(sizes)&&sizes.length&&sizes.every(x=>Number.isFinite(x)&&x>0),'Total o discos inválidos');
  let remaining=(total-bar)/2;const items=[];for(const x of [...new Set(sizes)].sort((a,b)=>b-a)){const n=Math.floor((remaining+1e-9)/x);if(n){items.push({size:x,count:n});remaining-=n*x}}
  return {perSide:(total-bar)/2,items,achieved:total-2*Math.max(0,remaining),remainder:Math.max(0,remaining)};
 }
 const comparable=(a,b)=>!!a&&!!b&&a.mode!=='unknown'&&b.mode!=='unknown'&&['mode','equipment','barLb','bodyLb','units'].every(k=>context(a)[k]===context(b)[k]);
 const empty=s=>s.v2.equipment.smithBarLb===25&&!s.v2.equipment.profiles.length&&!Object.keys(s.v2.loadDetails).length;
 return {modes,normalize,setSmith,profile,setProfile,confirm,applyNew,describe,plates,comparable,empty};
}
function createSessionAPI(PB){
  const {V1,V2}=PB,own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),clone=x=>JSON.parse(JSON.stringify(x));
  const need=(ok,msg)=>{if(!ok)throw Error(msg)};
  const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
  const slot=(s,id,i)=>s.program?.sessions.find(x=>x.id===id)?.exercises[i];
  const training=trainingAPI(slot),loads=createLoadAPI();
  function normalize(s){
    PB.validate(s); need(s.version===2,'Se requiere V2');
    if(!own(s.v2,'archives'))s.v2.archives=[];
    need(Array.isArray(s.v2.archives),'Archivo de variantes inválido');
    const seen=new Set();
    for(const a of s.v2.archives){
      need(object(a)&&typeof a.slot==='string'&&typeof a.variant==='string'&&a.variant.length&&object(a.logs)&&object(a.loadTypes),'Variante archivada inválida');
      const parts=a.slot.split('|'),i=parts.pop(),id=parts.join('|'),e=slot(s,id,Number(i));
      need(/^(0|[1-9]\d*)$/.test(i)&&e,'Ejercicio archivado inexistente');
      const active=s.choices[a.slot]||e.name;
      const ident=JSON.stringify([a.slot,a.variant]);
      need(a.variant!==active&&!seen.has(ident),'Variante duplicada o activa en archivo');seen.add(ident);
      for(const k of Object.keys(a.logs))need(k.startsWith(a.slot+'|')&&/^(0|[1-9]\d*)$/.test(k.slice(a.slot.length+1)),'Clave archivada inválida');
      // Reuse the V1/V2 validator for the archived records, without recursion.
      PB.validate({...s,logs:a.logs,v2:{loadTypes:a.loadTypes}});
    }
    return loads.normalize(training.normalize(s));
  }
  function changeVariant(s,id,i,variant){
    normalize(s);const e=slot(s,id,i),k=id+'|'+i;
    need(e&&training.options(s,id,i).includes(variant),'Alternativa no disponible');
    const old=s.choices[k]||e.name;if(old===variant)return;
    const logs={},loadTypes={},loadDetails={};
    for(const key of Object.keys(s.logs).filter(x=>x.startsWith(k+'|'))){
      logs[key]=s.logs[key];loadTypes[key]=s.v2.loadTypes[key];if(own(s.v2.loadDetails,key)){loadDetails[key]=s.v2.loadDetails[key];delete s.v2.loadDetails[key]}delete s.logs[key];delete s.v2.loadTypes[key];
    }
    if(Object.keys(logs).length)s.v2.archives.push({slot:k,variant:old,logs,loadTypes,loadDetails});
    const idx=s.v2.archives.findIndex(x=>x.slot===k&&x.variant===variant);
    if(idx>=0){const a=s.v2.archives.splice(idx,1)[0];Object.assign(s.logs,a.logs);Object.assign(s.v2.loadTypes,a.loadTypes);Object.assign(s.v2.loadDetails,a.loadDetails)}
    s.choices[k]=variant;normalize(s);
  }
  function changeCount(s,id,i,n){
    need(slot(s,id,i)&&Number.isInteger(n)&&n>=1&&n<=20,'Número de series inválido');
    s.counts[id+'|'+i]=n; // Never delete hidden series.
  }
  function records(s){
    const result=[];
    for(const x of s.program?.sessions||[])x.exercises.forEach((e,i)=>{
      const k=x.id+'|'+i,active=s.choices[k]||e.name;
      for(const [key,log] of Object.entries(s.logs))if(key.startsWith(k+'|'))result.push({key,session:x,variant:active,log,loadType:s.v2.loadTypes[key],loadContext:s.v2.loadDetails[key]});
    });
    for(const a of s.v2.archives){
      const id=a.slot.slice(0,a.slot.lastIndexOf('|')),x=s.program.sessions.find(y=>y.id===id);
      for(const [key,log] of Object.entries(a.logs))result.push({key,session:x,variant:a.variant,log,loadType:a.loadTypes[key],loadContext:a.loadDetails[key]});
    }
    return result;
  }
  function markLog(s,key){if(!own(s.v2.loadTypes,key))s.v2.loadTypes[key]='unknown'}
  function portable(s){const x=clone(s);delete x.v2.legacyBaseline;return x}
  function open(storage){
    const legacy=storage.getItem(V1),existing=storage.getItem(V2);
    let state,expected=existing;
    if(existing===null){
      state=normalize(PB.migrate(legacy===null?PB.fresh():JSON.parse(legacy)));
      state.v2.legacyBaseline=legacy;
      const raw=JSON.stringify(state);
      need(storage.getItem(V1)===legacy&&storage.getItem(V2)===null,'Cambios concurrentes durante la migración');
      storage.setItem(V2,raw);need(storage.getItem(V2)===raw&&storage.getItem(V1)===legacy,'No se pudo verificar la migración');expected=raw;
    }else{
      state=normalize(JSON.parse(existing));
      need(own(state.v2,'legacyBaseline')&&state.v2.legacyBaseline===legacy,'V1 cambió o falta su referencia; conserva ambas copias y revisa el conflicto');
    }
    function check(){need(storage.getItem(V1)===legacy&&storage.getItem(V2)===expected,'Otra instancia modificó los datos. No se sobrescribieron los cambios.')}
    function save(next){
      check();normalize(next);next.v2.legacyBaseline=legacy;
      const raw=JSON.stringify(next);storage.setItem(V2,raw);
      need(storage.getItem(V2)===raw&&storage.getItem(V1)===legacy,'No se pudo verificar el guardado');expected=raw;return true;
    }
    function snapshot(){
      check();const key='powerbuilding-1rm-v2-recovery-'+new Date().toISOString()+'-'+Math.random().toString(36).slice(2);
      need(storage.getItem(key)===null,'Colisión de respaldo');storage.setItem(key,expected);
      need(storage.getItem(key)===expected,'No se pudo verificar el respaldo previo');check();return key;
    }
    function replace(next){normalize(next);snapshot();save(next);return next}
    return {state,check,save,replace};
  }
  function prepare(raw){return normalize(PB.prepareRestore(raw))}
  function v1Export(s){
    normalize(s);need(s.v2.archives.length===0,'Hay variantes archivadas. V1 no puede representarlas; conserva el respaldo V2 y no reviertas todavía.');
    need(Object.values(s.v2.loadTypes).every(x=>x==='unknown'),'V1 no conserva los tipos de carga confirmados');
    need(Object.keys(s.v2).every(k=>['archives','loadTypes','legacyBaseline','training','equipment','loadDetails'].includes(k)),'V1 no representa todos los metadatos nuevos');
    need(loads.empty(s),'V1 no conserva los perfiles o detalles de carga');
    need(training.empty(s),'V1 no puede conservar las adaptaciones o correcciones');
    const x=clone(s);delete x.v2;x.version=1;PB.validate(x);return x;
  }
  return {open,normalize,changeVariant,changeCount,records,markLog,portable,prepare,v1Export,training,loads};
}
const PBSession=createSessionAPI(typeof PBStorage!=='undefined'?PBStorage:require('./storage.js'));
if(typeof module!=='undefined'&&module.exports)module.exports=PBSession;
