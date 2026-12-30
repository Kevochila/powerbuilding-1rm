'use strict';
function createStorageAPI() {
  'use strict';
  const V1='powerbuilding-1rm-v1', V2='powerbuilding-1rm-v2';
  const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const obj=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
  const copy=o=>JSON.parse(JSON.stringify(o));
  const require=(condition,message)=>{if(!condition)throw new Error(message)};
  const eq=(a,b)=>{
    if(a===b)return true;
    if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
    const keys=Object.keys(a);
    return keys.length===Object.keys(b).length&&keys.every(k=>own(b,k)&&eq(a[k],b[k]));
  };
  const positive=n=>Number.isFinite(n)&&n>0;
  const date=s=>typeof s==='string'&&Number.isFinite(Date.parse(s));
  const fresh=()=>({version:1,unit:'lb',round:5,bar:45,option:'10A',deloadFirst:false,rm:{},logs:{},done:{},choices:{},counts:{},videos:{},program:null,selected:null,timer:0});
  function validate(s){
    require(obj(s)&&(s.version===1||s.version===2),'Versión de respaldo incompatible');
    for(const k of Object.keys(fresh()))require(own(s,k),'Campo obligatorio ausente: '+k);
    for(const k of ['rm','logs','done','choices','counts','videos'])require(obj(s[k]),'Mapa inválido: '+k);
    require(['lb','kg'].includes(s.unit)&&positive(s.round)&&positive(s.bar),'Unidades o equipo inválidos');
    require(['10A','10B'].includes(s.option)&&typeof s.deloadFirst==='boolean'&&Number.isFinite(s.timer)&&s.timer>=0,'Preferencias inválidas');
    const sessions=new Map();
    if(s.program!==null){
      const p=s.program;
      require(obj(p)&&p.version===1&&Array.isArray(p.sessions)&&p.sessions.length>0&&(p.sessions.length<=300||p.universalDocument?.program?.repeatMode==='cycle'&&Number.isSafeInteger(p.cycleCount)&&p.cycleCount>1&&p.cycleCount<=Object.keys(s.done).length+1&&p.sessions.length<=300*p.cycleCount),'Rutina inválida');
      for(const x of p.sessions){
        require(obj(x)&&typeof x.id==='string'&&x.id.length>0&&!sessions.has(x.id)&&typeof x.week==='string'&&typeof x.title==='string'&&Array.isArray(x.exercises)&&x.exercises.length>0,'Sesión inválida o duplicada');
        sessions.set(x.id,x);
        for(const e of x.exercises){
          const range=String(e?.sets).split('-').map(Number);
          require(obj(e)&&typeof e.name==='string'&&/^\d+(?:-\d+)?$/.test(String(e.sets))&&range.every(n=>n>=1&&n<=20)&&(range.length===1||range[0]<=range[1]),'Prescripción inválida');
        }
      }
    }
    function exerciseKey(key,isSet){
      const parts=key.split('|');
      const j=isSet?parts.pop():null, i=parts.pop(), id=parts.join('|');
      const x=sessions.get(id);
      require(x&&/^(0|[1-9]\d*)$/.test(i||'')&&Number(i)<x.exercises.length,'Referencia de ejercicio inválida: '+key);
      if(isSet)require(/^(0|[1-9]\d*)$/.test(j||'')&&Number(j)<20,'Referencia de serie inválida: '+key);
      return x.exercises[Number(i)];
    }
    for(const [k,l] of Object.entries(s.logs)){
      exerciseKey(k,true);
      require(obj(l),'Registro inválido: '+k);
      if(own(l,'weight'))require(Number.isFinite(l.weight)&&l.weight>=0,'Peso inválido: '+k);
      if(own(l,'reps'))require(Number.isInteger(l.reps)&&l.reps>=0,'Repeticiones inválidas: '+k);
      if(own(l,'rpe'))require(Number.isFinite(l.rpe)&&l.rpe>=1&&l.rpe<=10,'RPE inválido: '+k);
      if(own(l,'done'))require(typeof l.done==='boolean','Estado de serie inválido: '+k);
      if(own(l,'date'))require(date(l.date),'Fecha inválida: '+k);
    }
    for(const [k,v] of Object.entries(s.done))require(sessions.has(k)&&date(v),'Sesión finalizada inválida: '+k);
    for(const [k,v] of Object.entries(s.choices)){exerciseKey(k,false);require(typeof v==='string','Alternativa inválida: '+k)}
    for(const [k,v] of Object.entries(s.counts)){exerciseKey(k,false);require(Number.isInteger(v)&&v>=1&&v<=20,'Número de series inválido: '+k)}
    for(const v of Object.values(s.rm))require(positive(v),'1RM inválido');
    for(const v of Object.values(s.videos))require(typeof v==='string','Video inválido');
    require(s.selected===null||sessions.has(s.selected),'Sesión seleccionada inválida');
    if(s.version===2){
      require(obj(s.v2)&&obj(s.v2.loadTypes),'Metadatos V2 inválidos');
      for(const k of Object.keys(s.logs))require(own(s.v2.loadTypes,k)&&typeof s.v2.loadTypes[k]==='string','Tipo de carga ausente: '+k);
      for(const k of Object.keys(s.v2.loadTypes))require(own(s.logs,k),'Tipo de carga sin registro: '+k);
    }
    return s;
  }
  function migrate(input){
    validate(input);
    if(input.version===2)return copy(input);
    require(!own(input,'v2'),'Colisión de campos V2; revisión manual necesaria');
    const next={...copy(input),version:2,v2:{loadTypes:Object.fromEntries(Object.keys(input.logs).map(k=>[k,'unknown']))}};
    validate(next);
    const projection=copy(next);delete projection.v2;projection.version=1;
    require(eq(input,projection),'La migración alteró datos originales');
    return next;
  }
  function initialize(storage){
    // A damaged V2 is never replaced with an older backup.
    const current=storage.getItem(V2);
    if(current!==null){
      const state=JSON.parse(current);
      require(state.version===2,'Clave V2 con versión incorrecta');
      return copy(validate(state));
    }
    const legacy=storage.getItem(V1);
    const input=legacy===null?fresh():JSON.parse(legacy);
    require(input.version===1,'Clave V1 con versión incorrecta');
    const candidate=migrate(input),raw=JSON.stringify(candidate);
    require(storage.getItem(V2)===null&&storage.getItem(V1)===legacy,'Cambió el almacenamiento durante la migración; vuelve a abrir la aplicación');
    storage.setItem(V2,raw);
    require(storage.getItem(V2)===raw&&storage.getItem(V1)===legacy,'No fue posible verificar la escritura');
    return candidate;
  }
  function prepareRestore(raw){
    require(typeof raw==='string','Respaldo inválido');
    return migrate(JSON.parse(raw));
  }
  return Object.freeze({V1,V2,fresh,validate,migrate,initialize,prepareRestore,eq});
}
const PBStorage = createStorageAPI();
if (typeof module !== 'undefined' && module.exports) module.exports = PBStorage;
