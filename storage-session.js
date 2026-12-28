'use strict';
function createSessionAPI(PB){
  const {V1,V2}=PB,own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),clone=x=>JSON.parse(JSON.stringify(x));
  const need=(ok,msg)=>{if(!ok)throw Error(msg)};
  const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
  const slot=(s,id,i)=>s.program?.sessions.find(x=>x.id===id)?.exercises[i];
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
    return s;
  }
  function changeVariant(s,id,i,variant){
    normalize(s);const e=slot(s,id,i),k=id+'|'+i;
    need(e&&[e.name,...(e.alternatives||[])].includes(variant),'Alternativa no disponible');
    const old=s.choices[k]||e.name;if(old===variant)return;
    const logs={},loadTypes={};
    for(const key of Object.keys(s.logs).filter(x=>x.startsWith(k+'|'))){
      logs[key]=s.logs[key];loadTypes[key]=s.v2.loadTypes[key];delete s.logs[key];delete s.v2.loadTypes[key];
    }
    if(Object.keys(logs).length)s.v2.archives.push({slot:k,variant:old,logs,loadTypes});
    const idx=s.v2.archives.findIndex(x=>x.slot===k&&x.variant===variant);
    if(idx>=0){const a=s.v2.archives.splice(idx,1)[0];Object.assign(s.logs,a.logs);Object.assign(s.v2.loadTypes,a.loadTypes)}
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
      for(const [key,log] of Object.entries(s.logs))if(key.startsWith(k+'|'))result.push({key,session:x,variant:active,log,loadType:s.v2.loadTypes[key]});
    });
    for(const a of s.v2.archives){
      const id=a.slot.slice(0,a.slot.lastIndexOf('|')),x=s.program.sessions.find(y=>y.id===id);
      for(const [key,log] of Object.entries(a.logs))result.push({key,session:x,variant:a.variant,log,loadType:a.loadTypes[key]});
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
    need(Object.keys(s.v2).every(k=>['archives','loadTypes','legacyBaseline'].includes(k)),'V1 no representa todos los metadatos nuevos');
    const x=clone(s);delete x.v2;x.version=1;PB.validate(x);return x;
  }
  return {open,normalize,changeVariant,changeCount,records,markLog,portable,prepare,v1Export};
}
const PBSession=createSessionAPI(typeof PBStorage!=='undefined'?PBStorage:require('./storage.js'));
if(typeof module!=='undefined'&&module.exports)module.exports=PBSession;
