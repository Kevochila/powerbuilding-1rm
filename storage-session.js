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
    for(const [re,name] of [[/SQUAT/,'Smith Machine Squat'],[/PAUSE.*DEADLIFT/,'Smith Pause Deadlift'],[/PAUSE.*BENCH PRESS/,'Smith Pause Bench Press'],[/ROW/,'MTS Row'],[/LEG CURL|NORDIC HAM|GLUTE HAM/,'Seated Leg Curl'],[/TRICEPS|SKULL CRUSHER/,'Triceps Press'],[/PULL.UP|CHIN.UP/,'Assisted Pull-Up'],[/CALF/,'Dumbbell Calf Raise on Step'],[/DEADLIFT/,'Dumbbell Deadlift'],[/SQUAT/,'Pause Goblet Squat'],[/HANGING LEG RAISE|CRUNCH|V SIT.UP/,'Captain’s chair crunch'],[/BENCH PRESS/,'Dumbbell Bench Press'],[/FACE PULL/,'Seated Cable Face Pull']])if(re.test(n))a.push(name);
    const stored=[s.choices[id+'|'+i],...s.v2.archives.filter(x=>x.slot===id+'|'+i).map(x=>x.variant)],custom=s.v2.training.custom.find(x=>x.id===id&&x.i===i)?.names||[];
    // Keep legacy spellings, but avoid adding suggestions that duplicate them case-insensitively.
    const original=[...new Set([e.name,...(Array.isArray(e.alternatives)?e.alternatives:[]),...stored,...custom].filter(x=>typeof x==='string'&&x.length))];
    const suggestionKey=x=>canon(x).replace(/[’‘]/g,"'");return [...original,...a.filter(x=>!original.some(y=>suggestionKey(x)===suggestionKey(y)))];
  }
  function add(s,id,i,value){need(slot(s,id,i)&&clean(value),'Nombre de 1 a 100 caracteres');const v=value.trim().replace(/\s+/g,' '),match=options(s,id,i).find(x=>canon(x)===canon(v));if(match)return match;let a=s.v2.training.custom.find(x=>x.id===id&&x.i===i);if(!a){a={id,i,names:[]};s.v2.training.custom.push(a)}a.names.push(v);return v}
  function correct(s,id,i,to){const e=slot(s,id,i),k=id+'|'+i,from=s.choices[k]||e?.name;need(e&&options(s,id,i).includes(to)&&clean(from)&&clean(to),'Variante inválida');if(from===to)return;need(!s.v2.archives.some(a=>a.slot===k&&a.variant===to),'Destino con historial archivado: no se fusionarán datos');need(Object.keys(s.logs).some(x=>x.startsWith(k+'|')),'No hay series que corregir');s.v2.training.corrections.push({id,i,from,to,date:new Date().toISOString()});s.choices[k]=to}
  const empty=s=>Object.values(s.v2.training).every(x=>Array.isArray(x)&&x.length===0);
  return {normalize,enabled,setEnabled,target,setTarget,count,omitted,setOmitted,tally,options,add,correct,empty};
}
function createLoadAPI(){
 const modes={unknown:'Sin confirmar',bar_total:'Peso total de barra',fixed_bar:'Barra con peso fijo',plates_side:'Discos por lado',dumbbell_each:'Peso por mancuerna',machine_arm:'Peso por brazo de máquina',machine_selected:'Resistencia seleccionada',assisted:'Peso de asistencia',bodyweight_added:'Peso corporal + lastre'};
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x),num=x=>Number.isFinite(x)&&x>=0,need=(v,m)=>{if(!v)throw Error(m)};
 function context(c){
  need(obj(c)&&own(modes,c.mode)&&c.mode!=='unknown'&&typeof c.equipment==='string'&&c.equipment.trim()&&c.equipment.length<=100,'Selecciona tipo y equipo');
  const x={mode:c.mode,equipment:c.equipment.trim()};
  if(c.mode==='plates_side')need(num(c.barLb),'Confirma el peso efectivo de barra');
  if(['bar_total','plates_side'].includes(c.mode)&&c.barLb!=null){need(num(c.barLb),'Barra inválida');x.barLb=c.barLb}
  if(['dumbbell_each','machine_arm'].includes(c.mode)&&c.units!=null){need([1,2].includes(c.units),'Implementos inválidos');x.units=c.units}
  if(['assisted','bodyweight_added'].includes(c.mode)&&c.bodyLb!=null){need(Number.isFinite(c.bodyLb)&&c.bodyLb>0,'Peso corporal inválido');x.bodyLb=c.bodyLb}
  if(c.mode==='fixed_bar'){
   need(c.barLb==null&&c.units==null&&c.bodyLb==null,'Una barra de peso fijo no utiliza barra vacía, implementos ni peso corporal');
   if(c.availableLb!=null){
    need(Array.isArray(c.availableLb)&&c.availableLb.length>=1&&c.availableLb.length<=100&&c.availableLb.every(w=>Number.isFinite(w)&&w>0&&w<=10000),'Indica de 1 a 100 pesos disponibles positivos');
    const weights=[...c.availableLb].sort((a,b)=>a-b);need(weights.every((w,i)=>!i||w-weights[i-1]>1e-6),'Pesos disponibles duplicados');x.availableLb=weights;
   }
  }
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
  if(c.mode==='unknown'){t[k]='unknown';delete d[k];return}const x=context(c);if(x.mode==='fixed_bar')delete x.availableLb;t[k]=x.mode;d[k]=x;
 }
 function applyNew(s,k,v){const p=profile(s,v);if(p&&s.v2.loadTypes[k]==='unknown')confirm(s,k,v,p)}
 function describe(w,c){
  const r={label:modes[c?.mode||'unknown'],nominal:null,perSide:null};if(!c||c.mode==='unknown'||!num(w))return r;const x=context(c);
  if(x.mode==='bar_total'){r.nominal=w;if(x.barLb!=null&&w>=x.barLb)r.perSide=(w-x.barLb)/2}
  if(x.mode==='fixed_bar')r.nominal=w;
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
function createCoachAPI(slot,training,loads,records){
  const need=(ok,msg)=>{if(!ok)throw Error(msg)},obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x),num=x=>Number.isFinite(x)&&x>=0,copy=x=>JSON.parse(JSON.stringify(x)),date=x=>typeof x==='string'&&Number.isFinite(Date.parse(x));
  const modes=['bar_total','fixed_bar','plates_side','dumbbell_each','machine_arm','machine_selected'];
  const actualValid=(k,v)=>k==='weight'&&num(v)||k==='reps'&&Number.isInteger(v)&&v>=0&&v<=1000||k==='rpe'&&Number.isFinite(v)&&v>=1&&v<=10||k==='done'&&typeof v==='boolean'||k==='date'&&date(v);
  function validateContext(c){need(obj(c)&&loads.comparable(c,c),'Perfil de carga inválido');return c}
  function normalize(s){
    if(!Object.hasOwn(s.v2,'coach'))s.v2.coach={plans:[]};
    const c=s.v2.coach;need(obj(c)&&Array.isArray(c.plans),'Planes de calentamiento inválidos');
    for(const p of c.plans){
      need(obj(p)&&typeof p.sessionId==='string'&&Number.isInteger(p.exerciseIndex)&&slot(s,p.sessionId,p.exerciseIndex)&&typeof p.variant==='string'&&p.variant.length>0&&date(p.created)&&num(p.target)&&Number.isFinite(p.increment)&&p.increment>0&&['manual','hold','reduce','increase'].includes(p.source)&&Array.isArray(p.warmups)&&p.warmups.length<=20,'Plan inválido');
      validateContext(p.context);
      if(p.context.mode==='fixed_bar')need(p.target>0,'Objetivo de barra fija inválido');
      for(const w of p.warmups){
        need(obj(w)&&(w.weight===null||num(w.weight))&&Number.isInteger(w.reps)&&w.reps>=1&&w.reps<=100&&Number.isInteger(w.rest)&&w.rest>=0&&w.rest<=3600&&obj(w.actual),'Calentamiento inválido');
        if(p.context.mode==='fixed_bar')need((w.weight===null||w.weight>0)&&(!Object.hasOwn(w.actual,'weight')||w.actual.weight>0),'Peso de calentamiento de barra fija inválido');
        for(const [k,v] of Object.entries(w.actual))need(actualValid(k,v),'Dato de calentamiento inválido');
        if(w.actual.done)need(num(w.actual.weight)&&Number.isInteger(w.actual.reps)&&date(w.actual.date),'Calentamiento completado sin datos');
      }
    }
    return s;
  }
  function variant(s,id,i){return s.choices[id+'|'+i]||slot(s,id,i)?.name}
  function plans(s,id,i){return s.v2.coach.plans.map((p,index)=>({p,index})).filter(x=>x.p.sessionId===id&&x.p.exerciseIndex===i)}
  function current(s,id,i){const v=variant(s,id,i),c=loads.profile(s,v);return plans(s,id,i).filter(x=>x.p.variant===v&&loads.comparable(x.p.context,c)).at(-1)}
  function range(value){
    const m=String(value??'').trim().match(/^(\d+(?:\.\d+)?)\s*(?:[-–]\s*(\d+(?:\.\d+)?))?$/);
    if(!m)return null;const a=Number(m[1]),b=Number(m[2]??m[1]);return a>0&&b>=a?{min:a,max:b}:null;
  }
  function usable(c,w){return c&&modes.includes(c.mode)&&num(w)&&(c.mode!=='fixed_bar'||w>0)&&(c.mode!=='bar_total'||num(c.barLb)&&w>=c.barLb)&&(!['dumbbell_each','machine_arm'].includes(c.mode)||[1,2].includes(c.units))}
  function recommendation(s,id,i,increment,policy={}){
    const fail=reason=>({kind:'manual',weight:null,reason});
    const e=slot(s,id,i),v=variant(s,id,i),c=loads.profile(s,v);
    if(!e||!c||!Number.isFinite(increment)||increment<=0)return fail('Configura un perfil de equipo y un incremento válido.');
    if(!modes.includes(c.mode))return fail('Asistencia y lastre requieren decisión manual.');
    if(e.universal&&(e.universal.kind!=='single'||e.universal.measure!=='reps'||e.unilateral||e.universal.prescription.setOverrides||e.universal.prescription.effort?.kind!=='rpe'||v!==e.name||s.program.sessions.find(x=>x.id===id)?.kind==='test'))return fail('Prescripción universal compleja: carga manual, sin conversión automática.');
    if(s.done[id])return fail('Sesión ya finalizada: consulta o ajusta manualmente.');
    if(records(s).some(r=>r.session.id===id&&r.variant===v&&Object.keys(r.log).length))return fail('Ya registraste series efectivas de esta variante en la sesión: ajusta manualmente.');
    if(policy.noRecommendation)return fail(policy.recoveryReason||'Sesión de prueba o prescripción especial: sin recomendación automática.');
    const sessions=s.program.sessions,at=sessions.findIndex(x=>x.id===id),prior=new Set(sessions.slice(0,at).map(x=>x.id));
    const now=Number.isFinite(policy.now)?policy.now:Date.now();
    const rows=records(s).filter(r=>r.variant===v&&prior.has(r.session.id));
    if(!rows.length)return fail('Todavía no hay registros anteriores de esta variante.');
    // Never bypass a more recent, incompatible or incomplete exposure.
    const by=new Map();
    for(const r of rows){if(!by.has(r.session.id))by.set(r.session.id,[]);by.get(r.session.id).push(r)}
    const ordered=[...by].sort((a,b)=>sessions.findIndex(x=>x.id===b[0])-sessions.findIndex(x=>x.id===a[0]));
    const [source,history]=ordered[0],stamp=s.done[source];
    if(!date(stamp)||Date.parse(stamp)>now)return fail('La última sesión anterior no está finalizada o tiene fecha inválida.');
    if(e.universal&&history.some(r=>{const q=r.session.exercises[Number(r.key.split('|').at(-2))];return !q?.universal||q.name!==r.variant||q.universal.measure!=='reps'||q.unilateral||q.universal.kind!=='single'||q.universal.prescription.setOverrides||q.universal.prescription.effort?.kind!=='rpe'}))return fail('La exposición anterior no tiene una prescripción comparable.');
    if(history.some(r=>!r.log.done||!date(r.log.date)||Date.parse(r.log.date)>now||!usable(c,r.log.weight)||!loads.comparable(c,r.loadContext)))return fail('La última exposición tiene datos incompletos o equipo/tipo de carga no comparable.');
    const weights=history.map(r=>r.log.weight),w=Math.min(...weights),same=weights.every(x=>Math.abs(x-w)<1e-7);
    if(!usable(c,w)||w<=0&&c.mode!=='plates_side')return fail('Carga anterior no utilizable.');
    const t=training.target(s,id,i),reps=range(t.reps??e.reps),rpe=range(t.rpe??e.rpe);
    const adaptation=training.enabled(s,id),complete=history.every(r=>Number.isInteger(r.log.reps)&&r.log.reps>0&&Number.isFinite(r.log.rpe)&&r.log.rpe>=1&&r.log.rpe<=10);
    const hold=reason=>({kind:'hold',weight:w,reason,source,sets:history.length});
    const validTargets=!!reps&&!!rpe&&rpe.max<=10&&reps.max<=100&&Number.isInteger(reps.min)&&Number.isInteger(reps.max);
    const missed=history.some(r=>Number.isFinite(r.log.rpe)&&r.log.rpe>(validTargets?Math.min(rpe.max,8):8)||validTargets&&Number.isInteger(r.log.reps)&&r.log.reps<reps.min);
    // For bar total use a full increment; for per-side use the raw input increment.
    // Cap changes by nominal weight where defined, and also by raw weight otherwise.
    const baseline=loads.describe(w,c).nominal??w,fixed=c.mode==='fixed_bar',available=fixed?(c.availableLb||[]).slice().sort((a,b)=>a-b):[];
    const lower=fixed?available.filter(x=>x<w-1e-6).at(-1):w-increment,upper=fixed?available.find(x=>x>w+1e-6):w+increment;
    const delta=c.mode==='plates_side'?2*increment:['dumbbell_each','machine_arm'].includes(c.mode)?increment*c.units:increment;
    const down=fixed?w-lower:delta,up=fixed?upper-w:delta;
    if(fixed&&!available.some(x=>Math.abs(x-w)<=1e-6))return fail('Confirma los pesos disponibles del juego de barras fijas; la carga anterior no figura en la lista. Sin sugerencia automática.');
    if(missed){
      if(usable(c,lower)&&down<=baseline*.10+1e-8)return {kind:'reduce',weight:lower,source,sets:history.length,reason:'RPE alto o repeticiones por debajo del objetivo. Considera bajar un incremento.'};
      return fail('RPE alto o repeticiones insuficientes. Reduce manualmente; el incremento configurado no permite un ajuste pequeño.');
    }
    if(!complete||!validTargets)return hold('Faltan objetivos numéricos o RPE/repeticiones reales: mantener como referencia, sin aumento.');
    if(policy.noIncrease&&policy.recoveryReason)return hold(policy.recoveryReason+' Sin aumento de carga.');
    if(adaptation||policy.noIncrease||e.deload===true||s.program.sessions.find(x=>x.id===id)?.kind==='deload'||e.percent&&String(e.percent).trim().toUpperCase()!=='N/A'&&String(e.percent).trim()!=='—')return hold('Readaptación, descarga o prescripción porcentual: no se propone aumentar.');
    const previousSlots=new Set(history.map(r=>r.key.slice(0,r.key.lastIndexOf('|'))));
    const priorIndex=Number(history[0].key.split('|').at(-2)),priorActive=variant(s,source,priorIndex)===v;
    const priorRequired=priorActive&&previousSlots.size===1?training.tally(s,source,priorIndex).required:Infinity;
    if(!same||history.length<2||history.length<priorRequired||history.length<training.count(s,id,i)||history.some(r=>r.log.reps<reps.max||r.log.rpe>Math.min(rpe.min-1,7)))return hold('No hay margen suficiente en todas las series para proponer un aumento.');
    if(fixed&&upper===undefined)return hold('No hay una barra más pesada en la lista de pesos disponibles.');
    if(!usable(c,upper)||up>baseline*.05+1e-8)return hold(fixed?'La siguiente barra disponible supera el límite conservador del 5%. Mantén o decide manualmente.':'El incremento configurado supera el límite conservador del 5%.');
    return {kind:'increase',weight:upper,source,sets:history.length,reason:'Todas las series comparables alcanzaron las repeticiones altas con margen de RPE. Aumento opcional de un incremento (máximo 5%).'};
  }
  function ramp(target,c,increment,n){
    need(num(target)&&Number.isFinite(increment)&&increment>0&&Number.isInteger(n)&&n>=0&&n<=5,'Objetivo o número de calentamientos inválido');
    validateContext(c);if(!n||!usable(c,target))return [];
    if(target===0)return [];
    if(c.mode==='fixed_bar'&&!(c.availableLb||[]).some(w=>Math.abs(w-target)<=1e-6))return [];
    const bar=c.mode==='bar_total'?c.barLb:c.mode==='plates_side'?c.barLb:0;
    const total=c.mode==='plates_side'?bar+2*target:target;
    const fractions=n===1?[.65]:n===2?[.45,.75]:n===3?[.4,.6,.8]:n===4?[.35,.5,.65,.8]:[.3,.45,.6,.7,.8];
    const result=[];for(let j=0;j<n;j++){
      let raw=c.mode==='plates_side'?Math.max(0,(total*fractions[j]-bar)/2):c.mode==='bar_total'?bar+Math.max(0,total*fractions[j]-bar):total*fractions[j];
      const floor=c.mode==='bar_total'?bar:0;
      raw=c.mode==='fixed_bar'?(c.availableLb||[]).filter(w=>w<=raw+1e-6&&w<target-1e-6).sort((a,b)=>a-b).at(-1):floor+Math.floor((raw-floor+1e-9)/increment)*increment;
      if(!Number.isFinite(raw))continue;
      if(raw>=target-1e-8||raw<0||raw===0&&!['plates_side','bar_total'].includes(c.mode)||result.some(x=>Math.abs(x.weight-raw)<1e-8))continue;
      result.push({weight:raw,reps:j===0?8:j===n-1?3:5,rest:j===0?60:j===n-1?120:90,actual:{}});
    }
    return result;
  }
  function create(s,id,i,target,increment,n,rec){
    const v=variant(s,id,i),c=loads.profile(s,v);need(slot(s,id,i)&&c,'Configura el equipo primero');validateContext(c);
    need(num(target)&&Number.isFinite(increment)&&increment>0&&Number.isInteger(n)&&n>=0&&n<=5,'Objetivo inválido');
    need(c.mode!=='bar_total'||num(c.barLb)&&target>=c.barLb,'Confirma la barra y un total válido');
    need(c.mode!=='fixed_bar'||target>0,'La barra de peso fijo debe tener un peso total positivo');
    const source=rec&&rec.weight===target&&['hold','reduce','increase'].includes(rec.kind)?rec.kind:'manual';
    const p={sessionId:id,exerciseIndex:i,variant:v,context:copy(c),created:new Date().toISOString(),target,increment,source,warmups:ramp(target,c,increment,n)};
    // Append-only plans preserve previous warmups when a user regenerates or changes equipment.
    s.v2.coach.plans.push(p);return s.v2.coach.plans.length-1;
  }
  function addWarmup(s,index){
    const p=s.v2.coach.plans[index];need(p&&p.warmups.length<20,'Máximo de calentamientos alcanzado');p.warmups.push({weight:null,reps:5,rest:60,actual:{}});return p.warmups.length-1;
  }
  function editPlan(s,index,j,k,v){
    const p=s.v2.coach.plans[index],w=p?.warmups[j];need(w&&['weight','reps','rest'].includes(k),'Calentamiento inexistente');need(!Object.keys(w.actual).length,'El calentamiento ya tiene datos reales; crea un plan nuevo para cambiar la prescripción.');
    need(k==='weight'&&(v===null||num(v)&&(p.context.mode==='assisted'?v>=p.target:v<=p.target)&&(p.context.mode!=='bar_total'||v>=p.context.barLb)&&(p.context.mode!=='fixed_bar'||v>0))||k==='reps'&&Number.isInteger(v)&&v>=1&&v<=100||k==='rest'&&Number.isInteger(v)&&v>=0&&v<=3600,'Objetivo inválido: no más carga que el trabajo; en asistencia, no menos ayuda');w[k]=v;
  }
  function actual(s,index,j,k,v){
    const p=s.v2.coach.plans[index],w=p?.warmups[j];need(w&&['weight','reps','rpe','done'].includes(k),'Serie de calentamiento inexistente');const next={...w.actual};
    if(v===null){need(k!=='done','Estado inválido');delete next[k]}else{need(actualValid(k,v)&&(k!=='weight'||p.context.mode!=='fixed_bar'||v>0),'Dato real inválido');next[k]=v}
    if(k==='done'&&v)next.date=next.date||new Date().toISOString();
    if(next.done)need(num(next.weight)&&Number.isInteger(next.reps)&&date(next.date),'Registra peso y repeticiones reales antes de marcar completada.');
    w.actual=next;
  }
  const empty=s=>s.v2.coach.plans.length===0;
  return {normalize,plans,current,recommendation,ramp,create,addWarmup,editPlan,actual,empty};
}
function createRecoveryAPI(records){
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x),need=(v,m)=>{if(!v)throw Error(m)},copy=x=>JSON.parse(JSON.stringify(x));
 const finite=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
 const dayKey=(d=new Date())=>String(d.getFullYear()).padStart(4,'0')+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
 function validDay(x){if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x))return false;const t=new Date(x+'T12:00:00Z');return Number.isFinite(+t)&&t.toISOString().slice(0,10)===x}
 function shift(day,n){need(validDay(day)&&Number.isInteger(n),'Fecha inválida');const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
 const session=(s,id)=>s.program?.sessions.find(x=>x.id===id);
 const fields={sleep:v=>finite(v,0,24),energy:v=>Number.isInteger(v)&&finite(v,1,5),fatigue:v=>Number.isInteger(v)&&finite(v,1,5),soreness:v=>Number.isInteger(v)&&finite(v,0,5),pain:v=>typeof v==='boolean',cardioMinutes:v=>finite(v,0,1440),cardioCalories:v=>finite(v,0,10000),cardioType:v=>typeof v==='string'&&v.length<=100,rest:v=>typeof v==='boolean',note:v=>typeof v==='string'&&v.length<=1000};
 function validData(data){need(obj(data),'Registro diario inválido');for(const [k,v] of Object.entries(data))need(own(fields,k)&&fields[k](v),'Valor inválido: '+k);return data}
 function normalize(s){
  if(!own(s.v2,'recovery'))s.v2.recovery={days:[],schedule:[]};
  const r=s.v2.recovery;need(obj(r)&&Array.isArray(r.days)&&Array.isArray(r.schedule),'Calendario inválido');
  const days=new Set(),ids=new Set();
  for(const d of r.days){need(obj(d)&&validDay(d.day)&&!days.has(d.day),'Fecha diaria inválida o duplicada');days.add(d.day);validData(d.data)}
  for(const e of r.schedule){need(obj(e)&&typeof e.sessionId==='string'&&session(s,e.sessionId)&&!ids.has(e.sessionId)&&(e.day===null||validDay(e.day))&&Array.isArray(e.history)&&e.history.every(x=>x===null||validDay(x)),'Sesión programada inválida');ids.add(e.sessionId)}
  if(own(r,'active')){const a=r.active;need(obj(a)&&Object.keys(a).length===3&&session(s,a.sessionId)&&validDay(a.day)&&typeof a.startedAt==='string'&&Number.isFinite(Date.parse(a.startedAt)),'Inicio de entrenamiento inválido')}
  return s;
 }
 const daily=(s,day)=>s.v2.recovery.days.find(x=>x.day===day)?.data||{};
 function saveDay(s,day,data){need(validDay(day),'Fecha inválida');validData(data);const x=s.v2.recovery.days.find(x=>x.day===day);if(x)x.data=copy(data);else s.v2.recovery.days.push({day,data:copy(data)})}
 function schedule(s,id,day){
  need(session(s,id)&&(day===null||validDay(day)),'Fecha o sesión inválida');need(!s.done[id],'La sesión ya está finalizada; se conserva su planificación anterior.');
  let e=s.v2.recovery.schedule.find(x=>x.sessionId===id);if(!e){if(day===null)return;e={sessionId:id,day,history:[]};s.v2.recovery.schedule.push(e)}else if(e.day!==day){e.history.push(e.day);e.day=day}
 }
 function localStamp(stamp){const d=new Date(stamp);return Number.isFinite(+d)?dayKey(d):null}
 function events(s,day){
  need(validDay(day),'Fecha inválida');
  return {planned:s.v2.recovery.schedule.filter(x=>x.day===day).map(x=>({id:x.sessionId,completed:!!s.done[x.sessionId]})),completed:Object.entries(s.done).filter(([,t])=>localStamp(t)===day).map(([id])=>id),data:daily(s,day)};
 }
 // Explicit division labels only; mixed and unknown divisions remain conservative.
 function division(s,id){
  const q=session(s,id);if(!q)return null;
  const v=String(q.division||q.title||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();
  if(/^(UPPER|TREN SUPERIOR)(?:\s*(?:#?\s*\d+|[AB]))?$/.test(v))return 'upper';
  if(/^(LOWER|TREN INFERIOR)(?:\s*(?:#?\s*\d+|[AB]))?$/.test(v))return 'lower';
  return null;
 }
 function elapsed(s,variant,now=Date.now(),excludeId=null){
  let last=null,same=null,invalid=false;const latestIds=new Set();
  function add(stamp,match,id){const t=Date.parse(stamp);if(!Number.isFinite(t)||t>now){invalid=true;return}if(id===excludeId)return;if(last===null||t>last){last=t;latestIds.clear();latestIds.add(id)}else if(t===last)latestIds.add(id);if(match&&(same===null||t>same))same=t}
  for(const [id,t] of Object.entries(s.done))add(t,false,id);
  for(const r of records(s))if(r.log.done)add(r.log.date,r.variant===variant,r.session.id);
  return {hours:last===null?null:(now-last)/3600000,sameHours:same===null?null:(now-same)/3600000,invalid,lastSessionId:latestIds.size===1?[...latestIds][0]:null};
 }
 function policy(s,variant,now=Date.now(),day=dayKey(new Date(now)),sessionId=null){
  const d=daily(s,day),e=elapsed(s,variant,now,sessionId),reasons=[],info=[];
  let level='normal';
  const caution=x=>{if(level==='normal')level='caution';reasons.push(x)},manual=x=>{level='manual';reasons.push(x)};
  if(d.pain===true)manual('Dolor no habitual: evita entrenar el movimiento doloroso; si es intenso o persiste, busca valoración.');
  if(d.rest===true)caution('Día marcado como descanso de fuerza.');
  if(d.sleep!=null&&d.sleep<5)manual('Sueño muy corto: decide si conviene descansar o entrenar ligero.');
  else if(d.sleep!=null&&d.sleep<7)caution('Sueño inferior a 7 horas.');
  if(d.energy===1||d.fatigue===5||d.soreness===5)manual('Energía muy baja, fatiga o molestia muscular muy elevada.');
  else if(d.energy===2||d.fatigue===4||d.soreness===4)caution('Recuperación subjetiva limitada.');
  if(!['sleep','energy','fatigue','soreness','pain'].every(k=>own(d,k)))caution('Falta completar el registro de recuperación de hoy.');
  if(e.invalid)caution('Hay fechas de entrenamiento faltantes o futuras; no se estima un aumento.');
  const before=division(s,e.lastSessionId),current=division(s,sessionId),alternate=!!before&&!!current&&before!==current;
  if(e.hours!==null&&e.hours<24){
   if(e.hours<12)caution('Menos de 12 horas desde la actividad de fuerza anterior: precaución elevada.');
   else if(e.hours<20)caution('Menos de 20 horas desde la actividad de fuerza anterior: evaluación conservadora.');
   else if(alternate)info.push('Entre 20 y 24 horas, con divisiones superior/inferior diferentes: margen orientativo; se mantienen los demás controles.');
   else caution('Entre 20 y 24 horas desde la actividad de fuerza anterior; división igual o no identificada.');
  }
  if(e.sameHours!==null&&e.sameHours<24)manual('Menos de 24 horas desde series realizadas de esta variante.');
  else if(e.sameHours!==null&&e.sameHours<48)caution('Menos de 48 horas desde series realizadas de esta variante.');
  return {level,reasons,info,hours:e.hours,sameHours:e.sameHours,lastSessionId:e.lastSessionId,alternate,noIncrease:level!=='normal',noRecommendation:level==='manual'};
 }
 function active(s,now=Date.now()){const a=s.v2.recovery.active;return a&&session(s,a.sessionId)&&!s.done[a.sessionId]&&Date.parse(a.startedAt)<=now?a:null}
 function begin(s,id,day,now=Date.now()){
  need(session(s,id)&&!s.done[id]&&validDay(day)&&Number.isFinite(now),'Sesión no disponible para comenzar');
  const a=active(s,now);
  s.v2.recovery.active={sessionId:id,day,startedAt:a?.sessionId===id?a.startedAt:new Date(now).toISOString()};
 }
 function endSession(s,id){if(s.v2.recovery.active?.sessionId===id)delete s.v2.recovery.active}
 function startChoice(s,eligible,day=dayKey(),now=Date.now()){
  const inCycle=q=>!s.program?.cycleCount||q?.cycle===s.program.cycleCount;
  const pending=eligible.filter(q=>!s.done[q.id]&&inCycle(q)),a=active(s,now);
  if(a)return {session:session(s,a.sessionId),source:'active',ready:a.day===day};
  const date=t=>{const v=Date.parse(t);return Number.isFinite(v)&&v<=now?v:-Infinity};
  const lastDone=Math.max(-Infinity,...Object.values(s.done).map(date)),partials=new Map();
  const add=(id,t)=>{const stamp=date(t);if(!s.done[id]&&inCycle(session(s,id))&&stamp>lastDone)partials.set(id,Math.max(partials.get(id)??-Infinity,stamp))};
  for(const r of records(s))if(r.log.done)add(r.session.id,r.log.date);
  for(const p of s.v2.coach.plans)for(const w of p.warmups)if(w.actual.done)add(p.sessionId,w.actual.date);
  if(partials.size){const [id]=[...partials].sort((a,b)=>b[1]-a[1])[0];return {session:session(s,id),source:'partial',ready:false}}
  const planned=new Set(events(s,day).planned.filter(x=>!x.completed).map(x=>x.id));
  const scheduled=pending.find(q=>planned.has(q.id))||s.program?.sessions.find(q=>inCycle(q)&&planned.has(q.id)&&!s.done[q.id]&&(q.optional||q.week==='extra'));
  if(scheduled)return {session:scheduled,source:'scheduled',ready:false};
  return {session:pending[0]||null,source:'sequence',ready:false};
 }
 function empty(s){return !s.v2.recovery.days.length&&!s.v2.recovery.schedule.length&&!s.v2.recovery.active}
 return {normalize,dayKey,validDay,shift,daily,saveDay,schedule,events,elapsed,policy,division,active,begin,endSession,startChoice,empty};
}
function createStatsAPI(records,slot,training,loads){
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x),need=(x,m)=>{if(!x)throw Error(m)},finite=x=>Number.isFinite(x)&&x>=0,copy=x=>JSON.parse(JSON.stringify(x)),date=x=>typeof x==='string'&&Number.isFinite(Date.parse(x));
 const session=(s,id)=>s.program?.sessions.find(x=>x.id===id);
 function normalize(s){
  if(!own(s.v2,'stats'))s.v2.stats={notes:[],completion:[],measures:[]};
  const d=s.v2.stats;need(obj(d)&&Array.isArray(d.notes)&&Array.isArray(d.completion),'Estadísticas inválidas');if(!own(d,'measures'))d.measures=[];need(Array.isArray(d.measures),'Medidas inválidas');const measureKeys=new Set();for(const m of d.measures){need(obj(m)&&Number.isInteger(m.exerciseIndex)&&slot(s,m.sessionId,m.exerciseIndex)&&typeof m.variant==='string'&&m.variant.length>0&&['reps','seconds','per_side','unspecified'].includes(m.measure),'Medida inválida');const k=JSON.stringify([m.sessionId,m.exerciseIndex,m.variant]);need(!measureKeys.has(k),'Medida duplicada');measureKeys.add(k)}
  const keys=new Set(),ids=new Set();
  for(const n of d.notes){
   need(obj(n)&&typeof n.sessionId==='string'&&session(s,n.sessionId)&&(n.exerciseIndex===null&&n.variant===null||Number.isInteger(n.exerciseIndex)&&slot(s,n.sessionId,n.exerciseIndex)&&typeof n.variant==='string'&&n.variant.length>0)&&typeof n.text==='string'&&n.text.length<=2000&&date(n.updated),'Nota inválida');
   const k=JSON.stringify([n.sessionId,n.exerciseIndex,n.variant]);need(!keys.has(k),'Nota duplicada');keys.add(k);
  }
  for(const c of d.completion){
   need(obj(c)&&session(s,c.sessionId)&&own(s.done,c.sessionId)&&!ids.has(c.sessionId)&&c.date===s.done[c.sessionId]&&['done','required','omitted'].every(k=>Number.isInteger(c[k])&&c[k]>=0)&&c.done<=c.required,'Resumen de finalización inválido');ids.add(c.sessionId);
  }
  return s;
 }
 function note(s,id,i=null,v=null){return s.v2.stats.notes.find(n=>n.sessionId===id&&n.exerciseIndex===i&&n.variant===v)?.text||''}
 function saveNote(s,id,i,v,text){
  need(session(s,id)&&(i===null&&v===null||Number.isInteger(i)&&slot(s,id,i)&&typeof v==='string'&&v.length>0)&&typeof text==='string'&&text.length<=2000,'Nota o ejercicio inválido');
  const n={sessionId:id,exerciseIndex:i,variant:v,text,updated:new Date().toISOString()},p=s.v2.stats.notes.findIndex(x=>x.sessionId===id&&x.exerciseIndex===i&&x.variant===v);
  if(p>=0)s.v2.stats.notes[p]=n;else if(text)s.v2.stats.notes.push(n);
 }
 function tally(s,id){const x=session(s,id);need(x,'Sesión inexistente');let done=0,required=0,omitted=0;x.exercises.forEach((e,i)=>{const t=training.tally(s,id,i);done+=t.done;required+=t.required;omitted+=t.skipped});return {done,required,omitted}}
 function capture(s,id){need(own(s.done,id),'Sesión no finalizada');if(!s.v2.stats.completion.some(c=>c.sessionId===id))s.v2.stats.completion.push({sessionId:id,date:s.done[id],...tally(s,id)})}
 function adherence(s,eligible){
  need(Array.isArray(eligible)&&new Set(eligible).size===eligible.length&&eligible.every(id=>session(s,id)),'Sesiones elegibles inválidas');
  let finalized=0,done=0,required=0,omitted=0,reconstructed=0;
  for(const id of eligible)if(own(s.done,id)){finalized++;const fixed=s.v2.stats.completion.find(c=>c.sessionId===id),t=fixed||tally(s,id);if(!fixed)reconstructed++;done+=t.done;required+=t.required;omitted+=t.omitted}
  return {finalized,total:eligible.length,done,required,omitted,reconstructed,sessionRate:eligible.length?finalized/eligible.length:null,setRate:required?done/required:null};
 }
 function measure(s,r){
  const i=Number(r.key.split('|').at(-2)),e=r.session.exercises[i],m=s.v2.stats.measures.find(x=>x.sessionId===r.session.id&&x.exerciseIndex===i&&x.variant===r.variant);if(m)return m.measure;
  if(e?.universal)return r.variant===e.name?e.universal.measure:'unspecified';
  // Legacy reps/seconds shared one field. Only plain integer rep prescriptions are eligible.
  return /^\s*\d+\s*(?:[-–]\s*\d+\s*)?$/.test(String(e?.reps??''))&&!e?.unilateral&&r.variant===e?.name?'reps':'unspecified';
 }
 function setMeasure(s,id,i,v,m){need(slot(s,id,i)&&typeof v==='string'&&v.length>0&&['reps','seconds','per_side','unspecified'].includes(m),'Medida inválida');const x=s.v2.stats.measures.find(x=>x.sessionId===id&&x.exerciseIndex===i&&x.variant===v);if(x)x.measure=m;else s.v2.stats.measures.push({sessionId:id,exerciseIndex:i,variant:v,measure:m})}
 function contextKey(c){return JSON.stringify([c.mode,c.equipment,c.barLb??null,c.units??null,c.bodyLb??null])}
 function groups(s,variant,from=null,to=Date.now()){
  const result=new Map();let excluded=0;
  for(const r of records(s)){
   if(r.variant!==variant)continue;
   const l=r.log,c=r.loadContext,t=Date.parse(l.date);
   if(!l.done||!finite(l.weight)||!Number.isFinite(t)||t>to||from!==null&&t<from||!c||!loads.comparable(c,c)){excluded++;continue}
   if(c.mode==='fixed_bar'&&l.weight<=0||c.mode==='bar_total'&&(!finite(c.barLb)||l.weight<c.barLb)||c.mode==='assisted'&&c.bodyLb!=null&&l.weight>c.bodyLb){excluded++;continue}
   const m=measure(s,r),key=JSON.stringify([r.variant,contextKey(c),m]);if(!result.has(key))result.set(key,{key,variant:r.variant,context:copy(c),measure:m,rows:[]});
   const nominal=loads.describe(l.weight,c).nominal,load=['bar_total','plates_side','fixed_bar'].includes(c.mode)?nominal:l.weight;
   const reps=m==='reps'&&Number.isInteger(l.reps)&&l.reps>0?l.reps:null,rpe=Number.isFinite(l.rpe)&&l.rpe>=1&&l.rpe<=10?l.rpe:null;
   const volume=reps!==null&&nominal!==null&&['bar_total','plates_side','fixed_bar','dumbbell_each','machine_arm'].includes(c.mode)?nominal*reps:null;
   const e1rm=reps!==null&&reps<=6&&rpe!==null&&rpe>=9&&['bar_total','plates_side','fixed_bar'].includes(c.mode)&&nominal>0?nominal*(reps===1?1:1+reps/30):null;
   result.get(key).rows.push({key:r.key,sessionId:r.session.id,date:l.date,weight:l.weight,load,reps,rpe,volume:Number.isFinite(volume)?volume:null,e1rm:Number.isFinite(e1rm)?e1rm:null});
  }
  for(const g of result.values())g.rows.sort((a,b)=>Date.parse(a.date)-Date.parse(b.date)||a.key.localeCompare(b.key));
  return {groups:[...result.values()],excluded};
 }
 function summarize(g){
  const rows=g.rows,points=[],by=new Map();for(const r of rows){
   if(!by.has(r.sessionId))by.set(r.sessionId,[]);by.get(r.sessionId).push(r);
  }
  const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null,max=a=>a.length?Math.max(...a):null;
  const lower=g.context.mode==='assisted';
  const best=a=>a.length?(lower?Math.min(...a):Math.max(...a)):null;
  for(const [id,a] of by){
   const volumes=a.map(x=>x.volume).filter(x=>x!==null);
   points.push({id,date:a.at(-1).date,load:best(a.map(x=>x.load).filter(x=>x!==null)),reps:avg(a.map(x=>x.reps).filter(x=>x!==null)),rpe:avg(a.map(x=>x.rpe).filter(x=>x!==null)),volume:volumes.length?volumes.reduce((x,y)=>x+y,0):null,volumeSets:volumes.length,sets:a.length,e1rm:max(a.map(x=>x.e1rm).filter(x=>x!==null))});
  }
  points.sort((a,b)=>Date.parse(a.date)-Date.parse(b.date));
  const volumes=rows.map(x=>x.volume).filter(x=>x!==null),loads=rows.map(x=>x.load).filter(x=>x!==null);
  // Bodyweight and assistance are not strength PRs; selected machine resistance is only comparable on same machine.
  const pr=lower||g.context.mode==='bodyweight_added'?null:best(rows.filter(x=>x.reps!==null&&x.load>0).map(x=>x.load));
  return {points,sets:rows.length,pr,bestE1rm:max(rows.map(x=>x.e1rm).filter(x=>x!==null)),volume:volumes.length?volumes.reduce((x,y)=>x+y,0):null,volumeSets:volumes.length};
 }
 function csv(s){
  const header=['kind','program','session_id','session_title','exercise_index','variant','set_index','date','done','raw_weight_lb','load_mode','equipment','bar_lb','implement_count','body_lb','nominal_lb','reps_or_seconds','rpe','planned_weight_lb','planned_reps','rest_seconds','plan_index','note','measure'];
  const rows=[header],program=s.program?.title||s.program?.name||'';
  const ctx=c=>[c?.mode||'unknown',c?.equipment,c?.barLb,c?.units,c?.bodyLb];
  for(const r of records(s)){
   const [j,i]=r.key.split('|').slice(-2).reverse().map(Number),l=r.log,c=r.loadContext;
   rows.push(['effective',program,r.session.id,r.session.title,i,r.variant,j,l.date,l.done,l.weight,...ctx(c),loads.describe(l.weight,c).nominal,l.reps,l.rpe,null,null,null,null,null,measure(s,r)]);
  }
  for(const [pi,p] of s.v2.coach.plans.entries())for(const [j,w] of p.warmups.entries()){
   const a=w.actual;rows.push(['warmup',program,p.sessionId,session(s,p.sessionId)?.title,p.exerciseIndex,p.variant,j,a.date,a.done,a.weight,...ctx(p.context),loads.describe(a.weight,p.context).nominal,a.reps,a.rpe,w.weight,w.reps,w.rest,pi,null,'reps']);
  }
  for(const n of s.v2.stats.notes)rows.push(['note',program,n.sessionId,session(s,n.sessionId)?.title,n.exerciseIndex,n.variant,null,n.updated,...Array(14).fill(null),n.text]);
  const escape=v=>{let str=v==null?'':String(v);if(typeof v==='string'&&/^[\s\uFEFF]*[=+\-@]/.test(str)||typeof v==='string'&&/^[\t\r\n]/.test(str))str="'"+str;return '"'+str.replace(/"/g,'""')+'"'};
  return '\uFEFF'+rows.map(r=>header.map((_,i)=>escape(r[i])).join(',')).join('\r\n')+'\r\n';
 }
 return {normalize,note,saveNote,capture,adherence,groups,summarize,csv,measure,setMeasure,empty:s=>!s.v2.stats.notes.length&&!s.v2.stats.completion.length&&!s.v2.stats.measures.length};
}
function createProgramAPI(PB){
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x),copy=x=>JSON.parse(JSON.stringify(x)),bad=(p,m)=>{throw Error(p+': '+m)},need=(v,p,m)=>{if(!v)bad(p,m)};
 const str=(max=200)=>({type:'string',minLength:1,maxLength:max,pattern:'\\S'}),id={type:'string',pattern:'^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$'},int=(min,max)=>({type:'integer',minimum:min,maximum:max}),num=(min,max)=>({type:'number',minimum:min,maximum:max}),en=(...v)=>({enum:v}),bool={type:'boolean'},arr=(items,minItems,maxItems)=>({type:'array',items,minItems,maxItems}),o=(properties,required=[])=>({type:'object',properties,required,additionalProperties:false}),one=(...oneOf)=>({oneOf});
 const interval=x=>one(o({value:x},['value']),o({min:x,max:x},['min','max']));
 const effort=one(...['rpe','rir'].flatMap(k=>{const v=num(k==='rpe'?1:0,10);return [o({kind:en(k),value:v},['kind','value']),o({kind:en(k),min:v,max:v},['kind','min','max'])]}));
 const pct=one(o({value:num(1,200),liftRef:id},['value','liftRef']),o({min:num(1,200),max:num(1,200),liftRef:id},['min','max','liftRef']));
 const work={reps:interval(int(1,1000)),durationSeconds:interval(int(1,3600)),effort,percent1RM:pct,restSeconds:int(0,3600)};
 const prescription={...o({sets:one(int(1,20),o({min:int(1,20),max:int(1,20)},['min','max'])),...work,warmupSets:int(0,20),setOverrides:arr(o({set:int(1,20),...work,notes:str(2000)},['set']),1,20)},['sets']),oneOf:[{required:['reps']},{required:['durationSeconds']}]};
 const exercise=o({id,name:str(100),prescription,unilateral:bool,repBasis:en('total','per_side'),alternatives:arr(str(100),0,20),notes:str(4000),video:{type:'string',minLength:9,maxLength:2048,pattern:'^https://'}},['id','name','prescription']);
 const block=o({id,kind:en('single','superset','circuit'),rounds:int(1,20),restAfterRoundSeconds:int(0,3600),notes:str(2000),exercises:arr(exercise,1,40)},['id','kind','exercises']);
 const sess=o({id,title:str(),optional:bool,kind:en('normal','deload','test'),division:str(),notes:str(2000),blocks:arr(block,1,80)},['id','title','blocks']);
 const week=o({id,label:str(),kind:en('normal','deload'),sessions:arr(sess,0,100)},['id','sessions']);
 const schema={$schema:'https://json-schema.org/draft/2020-12/schema',title:'GymratZ program v1',...o({format:en('gymratz.program'),schemaVersion:{const:1},program:o({id,name:str(),description:str(4000),author:str(),objective:str(),repeatMode:en('finite','cycle'),weeks:arr(week,1,100)},['id','name','weeks'])},['format','schemaVersion','program'])};
 function structural(x,s,p){
  if(s.oneOf){let ok=0,errors=[];for(const t of s.oneOf){try{structural(x,t,p);ok++}catch(e){errors.push(e.message)}}need(ok===1,p,'Formato o valor inválido. '+(errors[0]||'Debe coincidir con una sola opción.'))}
  if(own(s,'const'))need(x===s.const,p,'Se requiere versión '+s.const);
  if(s.enum)need(s.enum.includes(x),p,'Valores permitidos: '+s.enum.join(', '));
  if(s.required){need(obj(x),p,'Se esperaba un objeto');for(const k of s.required)need(own(x,k),p+'.'+k,'Campo obligatorio ausente')}
  if(s.type==='object'){for(const k of Object.keys(x)){need(own(s.properties,k),p+'.'+k,'Campo no admitido');structural(x[k],s.properties[k],p+'.'+k)}}
  if(s.type==='array'){need(Array.isArray(x)&&x.length>=s.minItems&&x.length<=s.maxItems,p,'Lista de '+s.minItems+' a '+s.maxItems+' elementos requerida');x.forEach((v,i)=>structural(v,s.items,p+'['+i+']'))}
  if(s.type==='string'){need(typeof x==='string'&&(s.minLength===undefined||x.length>=s.minLength)&&(s.maxLength===undefined||x.length<=s.maxLength)&&(!s.pattern||new RegExp(s.pattern).test(x)),p,'Texto inválido o longitud fuera de rango')}
  if(s.type==='boolean')need(typeof x==='boolean',p,'Se esperaba true o false');
  if(s.type==='number'||s.type==='integer')need(Number.isFinite(x)&&(s.type!=='integer'||Number.isInteger(x))&&x>=s.minimum&&x<=s.maximum,p,'Número '+(s.type==='integer'?'entero ':'')+'entre '+s.minimum+' y '+s.maximum+' requerido');
 }
 const reserved=new Set(['__proto__','constructor','prototype',...Object.getOwnPropertyNames(Object.prototype)]);
 function safeName(n,p){need(!reserved.has(n.trim()),p,'Nombre o identificador reservado')}
 function guard(root){let count=0;function walk(x,p,d){need(d<=35&&++count<=200000,p,'Archivo demasiado complejo');if(x&&typeof x==='object'){for(const k of Object.keys(x)){need(!['__proto__','constructor','prototype'].includes(k),p+'.'+k,'Clave reservada');walk(x[k],p+'.'+k,d+1)}}else if(typeof x==='number')need(Number.isFinite(x),p,'Número no finito')}walk(root,'$',0)}
 function unique(set,v,p){safeName(v,p);need(!set.has(v),p,'Identificador duplicado: '+v);set.add(v)}
 function bounds(x,p){if(obj(x)&&own(x,'min'))need(x.min<=x.max,p,'El mínimo no puede superar el máximo')}
 function semantic(doc){
  const weeks=new Set(),sessions=new Set();let ns=0,ne=0;safeName(doc.program.id,'$.program.id');
  for(const [wi,w] of doc.program.weeks.entries()){
   const wp='$.program.weeks['+wi+']';unique(weeks,w.id,wp+'.id');
   for(const [si,s] of w.sessions.entries()){
    const sp=wp+'.sessions['+si+']';unique(sessions,s.id,sp+'.id');need(++ns<=300,sp,'Máximo 300 sesiones');const blocks=new Set(),exercises=new Set();let count=0;
    for(const [bi,b] of s.blocks.entries()){
     const bp=sp+'.blocks['+bi+']';unique(blocks,b.id,bp+'.id');need(b.kind==='single'?b.exercises.length===1:b.exercises.length>=2,bp+'.exercises','Individual: un ejercicio; grupo: dos o más');
     if(b.kind==='single')need(b.rounds===undefined&&b.restAfterRoundSeconds===undefined,bp,'Rondas solo para bloques agrupados');
     for(const [ei,e] of b.exercises.entries()){
      const ep=bp+'.exercises['+ei+']',p=e.prescription;unique(exercises,e.id,ep+'.id');safeName(e.name,ep+'.name');need(++ne<=5000&&++count<=80,ep,'Máximo 80 ejercicios por sesión y 5000 por programa');
      need(e.repBasis!=='per_side'||e.unilateral===true,ep+'.repBasis','Por lado requiere unilateral=true');if(e.unilateral)need(e.repBasis!==undefined,ep+'.repBasis','Indica total o por lado');
      for(const k of ['sets','reps','durationSeconds','effort','percent1RM'])bounds(p[k],ep+'.prescription.'+k);
      if(b.rounds!==undefined)need(typeof p.sets==='number'&&p.sets===b.rounds,ep+'.prescription.sets','Las series deben igualar las rondas explícitas');
      const seen=new Set(),minimum=typeof p.sets==='number'?p.sets:p.sets.min;
      for(const [j,x] of (p.setOverrides||[]).entries()){
       const op=ep+'.prescription.setOverrides['+j+']';need(!seen.has(x.set)&&x.set<=minimum,op+'.set','Serie duplicada o fuera del mínimo');seen.add(x.set);need(Object.keys(x).length>1,op,'Modificación vacía');need(!(x.reps&&p.durationSeconds)&&!(x.durationSeconds&&p.reps),op,'No se cambia la unidad de trabajo');for(const k of ['reps','durationSeconds','effort','percent1RM'])bounds(x[k],op+'.'+k);
      }
      const names=new Set([e.name.trim().toLowerCase()]);for(const n of e.alternatives||[]){safeName(n,ep+'.alternatives');const k=n.trim().toLowerCase();need(!names.has(k),ep+'.alternatives','Alternativa duplicada');names.add(k)}
      if(e.video){let u;try{u=new URL(e.video)}catch(err){bad(ep+'.video','URL inválida')}need(u.protocol==='https:'&&!u.username&&!u.password&&u.hostname,ep+'.video','HTTPS sin credenciales requerido')}
     }
    }
   }
  }
  need(ns>0,'$.program.weeks','Se requiere al menos una sesión');
  if(doc.program.repeatMode==='cycle')need(doc.program.weeks.some(w=>w.sessions.some(s=>!s.optional)),'$.program.repeatMode','Un ciclo requiere al menos una sesión obligatoria');
 }
 function validate(doc){guard(doc);structural(doc,schema,'$');semantic(doc);return doc}
 const range=x=>x===undefined?'N/A':typeof x==='number'?String(x):own(x,'value')?String(x.value):x.min+'-'+x.max;
 const effortText=x=>x?x.kind.toUpperCase()+' '+range(x):'Esfuerzo no indicado';
 function prescriptionText(p){return range(p.sets)+' series × '+(p.reps?range(p.reps)+' reps':range(p.durationSeconds)+' s')+(p.effort?' · '+effortText(p.effort):'')+(p.percent1RM?' · '+range(p.percent1RM)+'% 1RM ('+p.percent1RM.liftRef+')':'')+(p.restSeconds!==undefined?' · descanso '+p.restSeconds+' s':'')}
 function adaptTemplate(doc){validate(doc);const p=doc.program,sessions=[];
  for(const [wi,w] of p.weeks.entries())for(const [si,s] of w.sessions.entries()){
   const exercises=[];for(const b of s.blocks)for(const e of b.exercises){const q=e.prescription,measure=e.repBasis==='per_side'?'per_side':q.reps?'reps':'seconds';
    exercises.push({name:e.name,exerciseId:e.id,sets:range(q.sets),reps:q.reps?range(q.reps):range(q.durationSeconds)+' SEC',rpe:q.effort?.kind==='rpe'?range(q.effort):'N/A',percent:q.percent1RM?range(q.percent1RM)+'%':'N/A',warmup:q.warmupSets===undefined?'N/A':String(q.warmupSets),rest:q.restSeconds===undefined?'N/A':q.restSeconds+' SEC',note:e.notes||'',alternatives:copy(e.alternatives||[]),video:e.video||'',unilateral:!!e.unilateral,universal:{blockId:b.id,kind:b.kind,rounds:b.rounds??null,restAfterRoundSeconds:b.restAfterRoundSeconds??null,blockNotes:b.notes||'',measure,repBasis:e.repBasis||'total',prescription:copy(q)}});
   }
   sessions.push({id:s.id,week:'u:'+w.id,weekLabel:w.label||'Semana '+(wi+1),day:si+1,title:s.title,optional:!!s.optional,kind:s.kind==='test'?'test':s.kind==='deload'||w.kind==='deload'?'deload':'normal',division:s.division||'',notes:s.notes||'',exercises});
  }
  return {version:1,title:p.name,universalDocument:copy(doc),sessions};
 }
 const isUniversal=p=>!!p&&own(p,'universalDocument'),isCyclic=p=>isUniversal(p)&&p.universalDocument?.program?.repeatMode==='cycle';
 // '~' is forbidden in source IDs, so generated occurrences cannot collide with template IDs.
 const cycleId=(id,n)=>n===1?id:'~cycle~'+n+'~'+id;
 function occurrence(s,n){return {...copy(s),id:cycleId(s.id,n),cycle:n}}
 function cycleProgram(template,n,done={}){
  const required=template.sessions.filter(s=>!s.optional);
  need(Number.isSafeInteger(n)&&n>=1&&n<=Math.floor(Object.keys(done).length/required.length)+1,'Rutina guardada','Número de ciclos no justificado por el historial');
  const sessions=[];
  for(let k=1;k<=n;k++){
   if(k<n)need(required.every(s=>own(done,cycleId(s.id,k))),'Rutina guardada','Ciclo anterior sin finalizar');
   for(const s of template.sessions)sessions.push(occurrence(s,k));
  }
  return {...template,cycleCount:n,sessions};
 }
 function adapt(doc){const p=adaptTemplate(doc);return isCyclic(p)?cycleProgram(p,1):p}
 function validateStored(p,done={}){
  if(isUniversal(p)){
   const t=adaptTemplate(p.universalDocument),expected=isCyclic(t)?cycleProgram(t,p.cycleCount,done):t;
   need(PB.eq(p,expected),'Rutina guardada','Documento universal no coincide con la representación derivada');
  }return p
 }
 // Persist the template once; derived occurrence IDs are recreated deterministically on load.
 function compact(p){return isCyclic(p)?{...p,sessions:p.sessions.filter(s=>s.cycle===1)}:p}
 function expand(p,done={}){
  if(!isCyclic(p))return p;
  const t=adaptTemplate(p.universalDocument),first=cycleProgram(t,1);
  need(PB.eq(p,{...first,cycleCount:p.cycleCount}),'Rutina guardada','Plantilla cíclica compacta inválida');
  return cycleProgram(t,p.cycleCount,done);
 }
 function withMode(c,mode){
  need(c.kind==='universal'&&['finite','cycle'].includes(mode),'Importación','Modalidad no disponible');
  const d=copy(c.definition);if(mode==='finite'&&!own(d.program,'repeatMode'))return c;d.program.repeatMode=mode;return inspect(JSON.stringify(d));
 }
 function enableCycle(s){
  need(isUniversal(s.program)&&!isCyclic(s.program),'Programa','Solo un programa universal finito puede convertirse');
  const d=copy(s.program.universalDocument);d.program.repeatMode='cycle';const next=copy(s);next.program=adapt(d);return next;
 }
 function readyForCycle(s){return isCyclic(s.program)&&s.program.sessions.filter(q=>q.cycle===s.program.cycleCount&&!q.optional).every(q=>own(s.done,q.id))&&(!s.v2.recovery.active||own(s.done,s.v2.recovery.active.sessionId))}
 function advanceCycle(s){
  need(readyForCycle(s),'Programa','Finaliza el ciclo y cualquier entrenamiento en curso antes de continuar');
  const next=copy(s),t=adaptTemplate(s.program.universalDocument);next.program=cycleProgram(t,s.program.cycleCount+1,s.done);if(next.v2.recovery.active&&own(next.done,next.v2.recovery.active.sessionId))delete next.v2.recovery.active;next.selected=next.program.sessions.find(q=>q.cycle===next.program.cycleCount&&!q.optional).id;return next;
 }
 function legacy(p){guard(p);need(obj(p)&&p.version===1&&!own(p,'universalDocument'),'$','Formato antiguo no válido');need(!['logs','done','v2','rm','choices','selected','program'].some(k=>own(p,k)),'$','Parece un respaldo: usa Restaurar copia de seguridad');PB.validate({...PB.fresh(),program:p});for(const s of p.sessions){safeName(s.id,'Sesión '+s.id);need(!s.id.includes('|'),'Sesión '+s.id,'Identificador ambiguo; usa el respaldo original');for(const e of s.exercises){safeName(e.name,'Ejercicio '+e.name);if(Array.isArray(e.alternatives))for(const a of e.alternatives){need(typeof a==='string','Alternativas','Nombre inválido');safeName(a,'Alternativas')}}}return copy(p)}
 function inspect(raw){
  need(typeof raw==='string'&&raw.length<=2000000,'$','Archivo vacío o demasiado grande (máximo 2 MB de texto)');let d;try{d=JSON.parse(raw.replace(/^\uFEFF/,''))}catch(e){bad('$','JSON inválido. Revisa comillas, comas y llaves.')}
  need(obj(d),'$','Se esperaba un programa JSON');
  if(own(d,'format')||own(d,'schemaVersion')){need(d.format==='gymratz.program','$.format','Formato desconocido; se requiere gymratz.program');need(d.schemaVersion===1,'$.schemaVersion','Versión no compatible; se requiere 1');return {kind:'universal',program:adapt(d),definition:copy(d),warnings:['Superseries, circuitos y prescripciones variables se muestran y registran manualmente.','Los porcentajes y RIR no se convierten automáticamente en cargas.',d.program.repeatMode==='cycle'?'Ciclo repetible: cada nueva vuelta conserva el historial y requiere iniciar el siguiente ciclo.':'Programa finito: al completar las sesiones obligatorias no se repite automáticamente.']}}
  const p=legacy(d);return {kind:'legacy',program:p,definition:copy(p),warnings:['Formato antiguo: se conserva íntegro, sin reinterpretar reglas ni identificadores.']};
 }
 function eligible(p,option,deloadFirst){const a=p?.sessions||[];if(isUniversal(p))return a.filter(s=>!s.optional);const b=a.filter(s=>s.week!=='extra'&&(!['10A','10B'].includes(s.week)||s.week===option));return deloadFirst?[...b.filter(s=>s.week!=='11'&&s.week!==option),...b.filter(s=>s.week==='11'),...b.filter(s=>s.week===option)]:b}
 function summary(c){const p=c.program,d=p.universalDocument?.program,a=p.sessions;return {name:p.title||p.name||'Rutina antigua',author:d?.author||p.author||'',description:d?.description||'',objective:d?.objective||'',weeks:d?d.weeks.length:new Set(a.map(s=>s.week)).size,sessions:a.length,exercises:a.reduce((n,s)=>n+s.exercises.length,0),optional:a.filter(s=>d?s.optional:s.week==='extra').length,deload:a.filter(s=>d?s.kind==='deload':s.week==='11').length,groups:d?d.weeks.flatMap(w=>w.sessions).flatMap(s=>s.blocks).filter(b=>b.kind!=='single').length:0}}
 function canInstall(s){return s.program===null&&!['logs','done','choices','counts'].some(k=>Object.keys(s[k]).length)&&!s.v2.archives.length&&!s.v2.training.sessions.length&&!s.v2.training.custom.length&&!s.v2.training.corrections.length&&!s.v2.coach.plans.length&&!s.v2.recovery.schedule.length&&!s.v2.stats.notes.length&&!s.v2.stats.completion.length&&!s.v2.stats.measures.length}
 function install(s,c){need(canInstall(s),'Importación','Ya hay una rutina o historial. Espera a la biblioteca multiprograma; no se reemplazará nada');const p=c.kind==='universal'?adapt(c.definition):legacy(c.definition);need(PB.eq(p,c.program),'Importación','La vista previa cambió; vuelve a validar');const n=copy(s);n.program=p;n.selected=null;PB.validate(n);return n}
 return {schema:copy(schema),validate,adapt,validateStored,isUniversal,isCyclic,compact,expand,withMode,enableCycle,readyForCycle,advanceCycle,inspect,eligible,summary,canInstall,install,prescriptionText,effortText};
}
function createThemeAPI(){
 const defaults=Object.freeze({mode:'dark',accent:'#bb252f'}),presets=Object.freeze([['Rojo original','#bb252f'],['Azul','#2563eb'],['Verde','#16834a'],['Violeta','#8b5cf6'],['Rosa','#db2777'],['Naranja','#ea580c'],['Turquesa','#0891b2']].map(Object.freeze));
 const hex=x=>typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x);
 function validate(x){if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).length!==2||!['dark','light','system'].includes(x.mode)||!hex(x.accent))throw Error('Apariencia inválida: elige modo y color hexadecimal #RRGGBB');return {mode:x.mode,accent:x.accent.toLowerCase()}}
 function luminance(c){if(!hex(c))throw Error('Color inválido');const a=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*a[0]+.7152*a[1]+.0722*a[2]}
 function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
 function mix(a,b,t){return '#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('')}
 function palette(x,systemDark=true){
  const a=validate(x),mode=a.mode==='system'?(systemDark?'dark':'light'):a.mode,dark=mode==='dark';
  const t=dark?{bg:'#17171a',panel:'#232327',control:'#303035',nav:'#202024',timer:'#2c2c30',text:'#f6f6f7',muted:'#c1c1ca',line:'#8b8b96',track:'#45454c',success:'#a0dfb2',warning:'#ffcc91',error:'#ffb2b5'}:{bg:'#f5f5f7',panel:'#ffffff',control:'#f0f0f3',nav:'#ffffff',timer:'#f0f0f3',text:'#17171a',muted:'#52525b',line:'#767680',track:'#d4d4da',success:'#116532',warning:'#854500',error:'#9e1c29'};
  t.hero=mix(t.panel,a.accent,.10);const surfaces=[t.bg,t.panel,t.control,t.nav,t.timer,t.hero,t.track];
  function accessible(c,ratio){const end=dark?'#ffffff':'#000000';for(let i=0;i<=100;i++){const v=mix(c,end,i/100);if(surfaces.every(s=>contrast(v,s)>=ratio))return v}return end}
  t.accent=a.accent;t['on-accent']=contrast(a.accent,'#ffffff')>=contrast(a.accent,'#000000')?'#ffffff':'#000000';
  t['accent-text']=accessible(a.accent,4.5);t['chart-accent']=accessible(a.accent,3);t.focus=t['accent-text'];t['accent-border']=accessible(a.accent,3);
  t['on-accent-muted']=t['on-accent'];
  return {mode,tokens:t};
 }
 return Object.freeze({defaults,presets,hex,validate,luminance,contrast,palette});
}
function createLibraryAPI(PB,normalize,portable,v1Export,programs,theme){
 const {V1,V2}=PB,own=(x,k)=>Object.prototype.hasOwnProperty.call(x,k),obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x),clone=x=>JSON.parse(JSON.stringify(x)),need=(x,m)=>{if(!x)throw Error(m)},format='gymratz.library',date=x=>typeof x==='string'&&Number.isFinite(Date.parse(x));
 const prefs=s=>({unit:s.unit,round:s.round,bar:s.bar,smithBarLb:s.v2.equipment.smithBarLb});
 function split(s){const x=portable(s);x.program=programs.compact(x.program);for(const k of ['unit','round','bar'])delete x[k];delete x.v2.equipment.smithBarLb;return x}
 function join(x,p){const s=clone(x);s.program=programs.expand(s.program,s.done);s.unit=p.unit;s.round=p.round;s.bar=p.bar;s.v2.equipment.smithBarLb=p.smithBarLb;return normalize(s)}
 const blank=()=>normalize(PB.migrate(PB.fresh()));
 function newId(root){for(let i=0;i<20;i++){const id='p-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);if(!root.entries.some(x=>x.id===id))return id}throw Error('No se pudo asignar un identificador local único')}
 function validate(r){
  need(obj(r)&&r.format===format&&r.schemaVersion===1&&r.version===3,'Versión de biblioteca incompatible');
  need(Object.keys(r).every(k=>['format','schemaVersion','version','preferences','activeProgramId','entries','workspace','legacyBaseline'].includes(k)),'Campos desconocidos de biblioteca');
  const p=r.preferences;need(obj(p)&&Object.keys(p).every(k=>['unit','round','bar','smithBarLb','appearance'].includes(k))&&['lb','kg'].includes(p.unit)&&Number.isFinite(p.round)&&p.round>0&&Number.isFinite(p.bar)&&p.bar>0&&Number.isFinite(p.smithBarLb)&&p.smithBarLb>=0,'Preferencias de biblioteca inválidas');
  if(own(p,'appearance'))p.appearance=theme.validate(p.appearance);else p.appearance={...theme.defaults};
  need(Array.isArray(r.entries)&&r.entries.length<=100,'Biblioteca inválida (máximo 100 programas)');
  if(own(r,'legacyBaseline'))need(r.legacyBaseline===null||typeof r.legacyBaseline==='string','Referencia V1 inválida');
  function checkState(x,hasProgram){need(obj(x)&&obj(x.v2)&&obj(x.v2.equipment)&&!own(x,'unit')&&!own(x,'round')&&!own(x,'bar')&&!own(x.v2.equipment,'smithBarLb')&&!own(x.v2,'legacyBaseline'),'Estado de programa inválido o preferencias duplicadas');const s=join(x,p);need((s.program!==null)===hasProgram,'Programa o espacio sin rutina inválido');return s}
  checkState(r.workspace,false);const ids=new Set();
  for(const e of r.entries){need(obj(e)&&Object.keys(e).every(k=>['id','created','archived','state'].includes(k))&&typeof e.id==='string'&&/^p-[a-z0-9]+-[a-z0-9]+$/.test(e.id)&&!ids.has(e.id)&&date(e.created)&&(e.archived===null||date(e.archived)),'Entrada de biblioteca inválida o duplicada');ids.add(e.id);checkState(e.state,true)}
  need(r.activeProgramId===null||r.entries.some(e=>e.id===r.activeProgramId&&e.archived===null),'Programa activo inválido o archivado');return r
 }
 function migrate(s){s=normalize(clone(s));const p={...prefs(s),appearance:{...theme.defaults}},r={format,schemaVersion:1,version:3,preferences:p,activeProgramId:null,entries:[],workspace:split(s.program?blank():s)};
  if(s.program){const id=newId(r);r.entries.push({id,created:new Date().toISOString(),archived:null,state:split(s)});r.activeProgramId=id}
  validate(r);need(PB.eq(portable(active(r)),portable(s)),'La migración alteró el estado original');return r
 }
 function active(r){return join(r.activeProgramId===null?r.workspace:r.entries.find(e=>e.id===r.activeProgramId).state,r.preferences)}
 function pack(root,s){
  const r=clone(root);normalize(s);const prev=active(r);need(PB.eq(prev.program,s.program),'No se puede sustituir la definición activa durante el guardado');
  r.preferences={...r.preferences,...prefs(s)};const x=split(s);if(r.activeProgramId===null)r.workspace=x;else r.entries.find(e=>e.id===r.activeProgramId).state=x;
  return r
 }
 function prepare(raw){need(typeof raw==='string','Respaldo inválido');const x=JSON.parse(raw.replace(/^\uFEFF/,''));if(x?.format===format||x?.version===3){validate(x);const r=clone(x);delete r.legacyBaseline;return r}return migrate(normalize(PB.migrate(x)))}
 function exportRoot(r){const x=clone(r);delete x.legacyBaseline;return x}
 function oldExport(r){validate(r);need(PB.eq(r.preferences.appearance,theme.defaults),'V1 no conserva la apariencia personalizada; exporta la biblioteca completa');need(r.entries.length<=1&&!r.entries.some(e=>e.archived!==null)&&(!r.entries.length||r.activeProgramId===r.entries[0].id),'V1 no conserva toda la biblioteca');if(r.entries.length)need(PB.eq(r.workspace,split(blank())),'V1 no conserva los datos fuera del programa activo');return v1Export(active(r))}
 function add(root,c){
  const r=clone(root);need(r.entries.length<100,'Biblioteca llena: máximo 100 programas');
  const s=r.entries.length===0?join(r.workspace,r.preferences):join(split(blank()),r.preferences);
  // Candidate is independently revalidated by the stage 8 importer.
  const next=programs.install(s,c),id=newId(r);r.entries.push({id,created:new Date().toISOString(),archived:null,state:split(next)});
  if(root.entries.length===0)r.workspace=split(blank());
  r.activeProgramId=id;return validate(r)
 }
 function transformProgram(root,op){
  const r=clone(root),entry=r.entries.find(e=>e.id===r.activeProgramId);
  need(entry&&entry.archived===null,'Selecciona un programa activo');
  const before=join(entry.state,r.preferences),next=op(before);
  normalize(next);entry.state=split(next);return validate(r);
 }
 function choose(root,id){const r=clone(root),e=r.entries.find(x=>x.id===id);need(e&&e.archived===null,'Programa no disponible');r.activeProgramId=id;return r}
 function archive(root,id){const r=clone(root),e=r.entries.find(x=>x.id===id);need(e&&e.archived===null,'Programa no disponible');e.archived=new Date().toISOString();if(r.activeProgramId===id)r.activeProgramId=r.entries.find(x=>x.archived===null)?.id??null;return r}
 function restore(root,id){const r=clone(root),e=r.entries.find(x=>x.id===id);need(e&&e.archived!==null,'Programa no archivado');e.archived=null;if(r.activeProgramId===null)r.activeProgramId=id;return r}
 function list(r){return r.entries.map(e=>{const s=join(e.state,r.preferences),p=s.program,d=p.universalDocument?.program;return {id:e.id,name:p.title||p.name||'Rutina antigua',author:d?.author||p.author||'',archived:e.archived,active:e.id===r.activeProgramId,finished:Object.keys(s.done).length,total:programs.eligible(p,s.option,s.deloadFirst).length,selected:s.selected,records:Object.keys(s.logs).length+s.v2.archives.reduce((n,a)=>n+Object.keys(a.logs).length,0),cycle:programs.isCyclic(p)?p.cycleCount:null,canRepeat:programs.isUniversal(p)&&!programs.isCyclic(p)&&p.sessions.some(x=>!x.optional)}})}
 function open(storage){
  const legacy=storage.getItem(V1),existing=storage.getItem(V2);let expected=existing,root;
  function check(){need(storage.getItem(V1)===legacy&&storage.getItem(V2)===expected,'Otra instancia modificó los datos. No se sobrescribieron los cambios.')}
  function snapshot(){if(expected===null)return null;check();const key='powerbuilding-1rm-v2-recovery-'+new Date().toISOString()+'-'+Math.random().toString(36).slice(2);need(storage.getItem(key)===null,'Colisión de respaldo');storage.setItem(key,expected);need(storage.getItem(key)===expected,'No se pudo verificar la copia anterior');check();return key}
  function write(r){check();validate(r);r.legacyBaseline=legacy;const raw=JSON.stringify(r);check();storage.setItem(V2,raw);need(storage.getItem(V2)===raw&&storage.getItem(V1)===legacy,'No se pudo verificar el guardado');expected=raw;root=r}
  if(existing===null){const old=legacy===null?PB.fresh():JSON.parse(legacy);need(old.version===1,'Clave V1 incompatible');write(migrate(PB.migrate(old)))}
  else{
   const x=JSON.parse(existing);
   if(x?.format===format||x?.version===3){validate(x);need(own(x,'legacyBaseline')&&x.legacyBaseline===legacy,'V1 cambió o falta su referencia; conserva ambas copias');root=x}
   else{need(x.version===2&&obj(x.v2)&&own(x.v2,'legacyBaseline')&&x.v2.legacyBaseline===legacy,'V1 cambió o falta su referencia; conserva ambas copias');const r=migrate(x);snapshot();write(r)}
  }
  let state=active(root);
  function current(next){need(next===state,'El contexto del programa cambió; vuelve a abrir la sesión actual')}
  function save(next){current(next);write(pack(root,next));state=next;return true}
  function transition(next,op,id){current(next);const packed=pack(root,next),r=op(packed,id);write(r);state=active(root);return state}
  function replace(next){const r=next?.format===format?clone(next):migrate(next);validate(r);snapshot();write(r);state=active(root);return state}
  function setAppearance(next,a){current(next);const r=pack(root,next);r.preferences.appearance=theme.validate(a);write(r);return {...r.preferences.appearance}}
  return {get state(){return state},check,save,replace,appearance:()=>({...root.preferences.appearance}),setAppearance,add:(s,c)=>transition(s,add,c),enableCycle:s=>transition(s,r=>transformProgram(r,programs.enableCycle)),advanceCycle:s=>transition(s,r=>transformProgram(r,programs.advanceCycle)),choose:(s,id)=>transition(s,choose,id),archive:(s,id)=>transition(s,archive,id),restore:(s,id)=>transition(s,restore,id),list:()=>list(root),exportDraft:s=>{current(s);const r=pack(root,s);validate(r);return exportRoot(r)},export:s=>{current(s);check();return exportRoot(pack(root,s))},exportV1:s=>{current(s);check();return oldExport(pack(root,s))},activeId:()=>root.activeProgramId}
 }
 function recover(storage,raw,observed){
  const r=prepare(raw),legacy=storage.getItem(V1),existing=storage.getItem(V2);
  need(observed&&legacy===observed.v1&&existing===observed.v2,'El almacenamiento cambió desde la revisión; vuelve a abrir y exportar las copias');
  const check=()=>need(storage.getItem(V1)===legacy&&storage.getItem(V2)===existing,'El almacenamiento cambió durante la recuperación');
  r.legacyBaseline=legacy;validate(r);const next=JSON.stringify(r);
  // Preserve the current V2 byte for byte even if it cannot be parsed.
  check();
  if(existing!==null){const key='powerbuilding-1rm-v2-recovery-'+new Date().toISOString()+'-'+Math.random().toString(36).slice(2);need(storage.getItem(key)===null,'Colisión de respaldo');storage.setItem(key,existing);need(storage.getItem(key)===existing,'No se pudo verificar la copia anterior')}
  check();storage.setItem(V2,next);need(storage.getItem(V2)===next&&storage.getItem(V1)===legacy,'No se pudo verificar la recuperación');
  return exportRoot(r);
 }
 return {format,validate,migrate,prepare,active,add,choose,archive,restore,list,open,exportRoot,oldExport,recover};
}
function createSessionAPI(PB){
  const {V1,V2}=PB,own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),clone=x=>JSON.parse(JSON.stringify(x));
  const need=(ok,msg)=>{if(!ok)throw Error(msg)};
  const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
  const slot=(s,id,i)=>s.program?.sessions.find(x=>x.id===id)?.exercises[i];
  const training=trainingAPI(slot),loads=createLoadAPI(),coach=createCoachAPI(slot,training,loads,records),recovery=createRecoveryAPI(records),stats=createStatsAPI(records,slot,training,loads),programs=createProgramAPI(PB);
  function normalize(s){
    PB.validate(s); need(s.version===2,'Se requiere V2');programs.validateStored(s.program,s.done);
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
    return stats.normalize(recovery.normalize(coach.normalize(loads.normalize(training.normalize(s)))));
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
    const result=[],bySlot=new Map();
    for(const pair of Object.entries(s.logs)){const k=pair[0].slice(0,pair[0].lastIndexOf('|'));if(!bySlot.has(k))bySlot.set(k,[]);bySlot.get(k).push(pair)}
    for(const x of s.program?.sessions||[])x.exercises.forEach((e,i)=>{
      const k=x.id+'|'+i,active=s.choices[k]||e.name;
      for(const [key,log] of bySlot.get(k)||[])result.push({key,session:x,variant:active,log,loadType:s.v2.loadTypes[key],loadContext:s.v2.loadDetails[key]});
    });
    for(const a of s.v2.archives){
      const id=a.slot.slice(0,a.slot.lastIndexOf('|')),x=s.program.sessions.find(y=>y.id===id);
      for(const [key,log] of Object.entries(a.logs))result.push({key,session:x,variant:a.variant,log,loadType:a.loadTypes[key],loadContext:a.loadDetails[key]});
    }
    return result;
  }
  function markLog(s,key){if(!own(s.v2.loadTypes,key))s.v2.loadTypes[key]='unknown'}
  function portable(s){const x=clone(s);delete x.v2.legacyBaseline;return x}
  const theme=createThemeAPI(),library=createLibraryAPI(PB,normalize,portable,v1Export,programs,theme);
  const open=library.open;
  function prepare(raw){return normalize(PB.prepareRestore(raw))}
  function v1Export(s){
    normalize(s);need(!programs.isUniversal(s.program),'V1 no puede interpretar programas universales');need(s.v2.archives.length===0,'Hay variantes archivadas. V1 no puede representarlas; conserva el respaldo V2 y no reviertas todavía.');
    need(Object.values(s.v2.loadTypes).every(x=>x==='unknown'),'V1 no conserva los tipos de carga confirmados');
    need(Object.keys(s.v2).every(k=>['archives','loadTypes','legacyBaseline','training','equipment','loadDetails','coach','recovery','stats'].includes(k)),'V1 no representa todos los metadatos nuevos');
    need(stats.empty(s),'V1 no conserva notas o resúmenes de finalización');
    need(recovery.empty(s),'V1 no conserva el calendario o registros de recuperación');
    need(coach.empty(s),'V1 no conserva los calentamientos o planes aceptados');
    need(loads.empty(s),'V1 no conserva los perfiles o detalles de carga');
    need(training.empty(s),'V1 no puede conservar las adaptaciones o correcciones');
    const x=clone(s);delete x.v2;x.version=1;PB.validate(x);return x;
  }
  return {open,normalize,changeVariant,changeCount,records,markLog,portable,prepare,v1Export,training,loads,coach,recovery,stats,programs,library,theme};
}
const PBSession=createSessionAPI(typeof PBStorage!=='undefined'?PBStorage:require('./storage.js'));
if(typeof module!=='undefined'&&module.exports)module.exports=PBSession;
