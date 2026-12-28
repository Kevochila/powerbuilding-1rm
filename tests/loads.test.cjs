'use strict';
const PB=require('../storage.js'),API=require('../storage-session.js'),fs=require('node:fs'),path=require('node:path');
function tests(PB,API,app){
 const L=API.loads,results=[],check=(v,m)=>{if(!v)throw Error(m||'Assertion failed')},test=(n,f)=>{f();results.push(n)},reject=f=>{let ok=false;try{f()}catch(e){ok=true}check(ok,'Expected rejection')};
 const raw={...PB.fresh(),program:{version:1,sessions:[{id:'demo',week:'1',day:1,title:'Demo',exercises:[{name:'PAUSE BARBELL BENCH PRESS',sets:'3',alternatives:['Smith Pause Bench Press'],reps:'5',rpe:'7',percent:'75%'}]}]},selected:'demo',logs:{'demo|0|0':{weight:20,reps:5,done:true,date:'2020-01-01T00:00:00Z'},'demo|0|1':{reps:5,done:true}}};
 const make=()=>API.prepare(JSON.stringify(raw)),variant=raw.program.sessions[0].exercises[0].name,k='demo|0|0',smith={mode:'plates_side',equipment:'Smith A',barLb:25};
 test('Lossless V1 projection and unknown migration',()=>{const s=make();check(PB.eq(API.v1Export(s),raw)&&Object.values(s.v2.loadTypes).every(x=>x==='unknown')&&s.v2.equipment.smithBarLb===25)});
 test('Smith 25 + 20 per side = 65',()=>{const x=L.describe(20,smith);check(x.nominal===65&&x.perSide===20)});
 test('Total 65 with 25 bar = 20 per side',()=>check(L.describe(65,{mode:'bar_total',equipment:'Smith A',barLb:25}).perSide===20));
 test('Seven modes and no false machine totals',()=>{check(L.describe(25,{mode:'dumbbell_each',equipment:'DB',units:2}).nominal===50);check(L.describe(30,{mode:'machine_arm',equipment:'MTS A',units:2}).nominal===60);check(L.describe(55,{mode:'machine_selected',equipment:'Stack'}).nominal===null);check(L.describe(95,{mode:'assisted',equipment:'Assist',bodyLb:185}).nominal===90);check(L.describe(10,{mode:'bodyweight_added',equipment:'Pull-up',bodyLb:185}).nominal===195);check(L.describe(95,{mode:'assisted',equipment:'Assist'}).nominal===null);check(L.describe(200,{mode:'assisted',equipment:'Assist',bodyLb:185}).nominal===null)});
 test('Missing and unknown weight never converted',()=>check(L.describe(undefined,smith).nominal===null&&L.describe(20,null).nominal===null));
 test('Confirmation changes metadata only',()=>{const s=make();L.confirm(s,k,variant,smith);L.confirm(s,'demo|0|1',variant,{mode:'bodyweight_added',equipment:'Bar'});check(PB.eq(s.logs,raw.logs)&&s.v2.loadTypes[k]==='plates_side'&&!('weight'in s.logs['demo|0|1']));reject(()=>API.v1Export(s))});
 test('Historical snapshots independent of profiles',()=>{const s=make();L.confirm(s,k,variant,smith);L.setSmith(s,30);L.setProfile(s,variant,{...smith,barLb:30});check(L.describe(s.logs[k].weight,s.v2.loadDetails[k]).nominal===65&&L.profile(s,variant).barLb===30)});
 test('Explicit profile only applied to new record',()=>{const s=make();L.setProfile(s,variant,smith);s.logs['demo|0|2']={weight:10};API.markLog(s,'demo|0|2');L.applyNew(s,'demo|0|2',variant);check(s.v2.loadTypes['demo|0|2']==='plates_side'&&s.v2.loadTypes[k]==='unknown')});
 test('Removing a profile does not change historical contexts',()=>{const s=make();L.setProfile(s,variant,smith);L.confirm(s,k,variant,smith);L.setProfile(s,variant,{mode:'unknown'});check(!L.profile(s,variant)&&s.v2.loadDetails[k].barLb===25&&PB.eq(s.logs,raw.logs))});
 test('Archived metadata preserved and editable',()=>{const s=make();L.confirm(s,k,variant,smith);API.changeVariant(s,'demo',0,'Smith Pause Bench Press');check(s.v2.archives[0].loadDetails[k].barLb===25);L.confirm(s,k,variant,{...smith,barLb:30});API.changeVariant(s,'demo',0,variant);check(s.v2.loadDetails[k].barLb===30&&PB.eq(s.logs,raw.logs))});
 test('Backup roundtrip and reversible confirmation',()=>{const s=make();L.confirm(s,k,variant,smith);const p=API.portable(s);check(PB.eq(API.prepare(JSON.stringify(p)),p));L.confirm(s,k,variant,{mode:'unknown'});check(PB.eq(API.v1Export(s),raw))});
 test('Invalid details rejected',()=>{const s=make();reject(()=>L.confirm(s,k,variant,{mode:'plates_side',equipment:'Smith'}));check(s.v2.loadTypes[k]==='unknown');L.confirm(s,k,variant,smith);delete s.v2.loadDetails[k];reject(()=>API.normalize(s))});
 test('Comparability respects context',()=>check(L.comparable(smith,{...smith})&&!L.comparable(smith,{...smith,barLb:30})&&!L.comparable(smith,{...smith,equipment:'Smith B'})&&!L.comparable(smith,{mode:'bar_total',equipment:'Smith A',barLb:25})&&!L.comparable(null,smith)));
 test('Plate decomposition and unattainable target',()=>{const a=L.plates(65,25,[45,35,25,10,5,2.5]),b=L.plates(66,25,[10,5,2.5]);check(a.perSide===20&&a.achieved===65&&a.items[0].count===2&&b.achieved===65&&b.remainder===.5);reject(()=>L.plates(20,25,[5]))});
 test('Unit conversion stable',()=>{const f=2.2046226218;check(Math.abs(L.describe(20/f*f,{...smith,barLb:25/f*f}).nominal-65)<1e-9)});
 function launch(){
   const map=new Map([[PB.V1,JSON.stringify(raw)]]),m={getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>map.set(k,v)},nodes=new Map(),events={},alerts=[];
   const node=id=>{if(!nodes.has(id))nodes.set(id,{innerHTML:'',textContent:'',value:'',scrollIntoView(){}});return nodes.get(id)};
   const doc={getElementById:id=>['nav','status','app'].includes(id)||/^(profile|record|load-row)-/.test(id)?node(id):null,addEventListener:(n,f)=>events[n]=f};
   new Function('PBStorage','PBSession','localStorage','document','window','navigator','setInterval','confirm','alert',app)(PB,API,m,doc,{addEventListener(){},scrollTo(){}},{},()=>{},()=>true,x=>alerts.push(x));
   const click=dataset=>events.click({target:{closest:()=>({dataset})}}),input=(dataset,value)=>events.input({target:{dataset,value,type:'number'}});
   function form(prefix){for(const [id,value] of Object.entries({mode:'plates_side',equipment:'Smith A',bar:'25',units:'',body:''}))node(prefix+'-'+id).value=value}
   return {node,click,input,form,alerts,state:()=>API.open(m).state};
 }
 test('App saves profile and classifies new weight only',()=>{const x=launch();x.click({nav:'routine'});x.form('profile-0');x.click({saveprofile:'0'});x.input({log:'0|2|weight'},'20');const s=x.state();check(s.v2.loadTypes['demo|0|2']==='plates_side'&&s.v2.loadTypes[k]==='unknown'&&s.logs[k].weight===20&&x.node('load-row-0-2').innerHTML.includes('Total nominal: 65 lb'))});
 test('App history confirmation retains numbers',()=>{const x=launch();x.click({nav:'history'});check(x.node('app').innerHTML.includes('Peso no registrado'));x.form('record-1');x.click({confirmload:'1'});const s=x.state();check(s.v2.loadTypes[k]==='plates_side'&&PB.eq(s.logs,raw.logs)&&x.node('app').innerHTML.includes('Total nominal: 65 lb'))});
 return results;
}
const results=tests(PB,API,fs.readFileSync(path.join(__dirname,'../app.js'),'utf8'));for(const name of results)console.log('PASS '+name);console.log(results.length+' passed');
