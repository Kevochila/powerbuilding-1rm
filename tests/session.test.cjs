'use strict';
const PB=require('../storage.js'),API=require('../storage-session.js'),fs=require('node:fs'),path=require('node:path');
function tests(PB,API,real,appSource){
  const {V1,V2}=PB,clone=x=>JSON.parse(JSON.stringify(x)),check=(v,m)=>{if(!v)throw Error(m||'Assertion failed')},results=[];
  const test=(n,f)=>{f();results.push(n)},reject=f=>{let ok=false;try{f()}catch(e){ok=true}check(ok,'Expected rejection')};
  const mem=(values={})=>{const m=new Map(Object.entries(values));return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i],get length(){return m.size}}};
  const fixture={...PB.fresh(),program:{version:1,sessions:[{id:'demo',week:'1',day:1,title:'Demo',exercises:[{name:'Original',sets:'2-3',alternatives:['Variant'],reps:'5',rpe:'7',percent:'N/A',warmup:'1',rest:'1 MIN'}]}]},selected:'demo',logs:{'demo|0|0':{weight:50,reps:5,rpe:6,done:true,date:'2020-01-01T00:00:00Z'},'demo|0|2':{weight:55,reps:4}},done:{demo:'2020-01-01T01:00:00Z'}};
  const raw=JSON.stringify(fixture);
  test('Boot preserves V1 and all V1 fields',()=>{const m=mem({[V1]:raw}),o=API.open(m);check(m.getItem(V1)===raw);check(PB.eq(API.v1Export(o.state),fixture));check(PB.eq(API.open(m).state,o.state))});
  test('Variant switch archives every series and original identifiers',()=>{const x=API.open(mem({[V1]:raw})).state;API.changeVariant(x,'demo',0,'Variant');check(Object.keys(x.logs).length===0);check(PB.eq(x.v2.archives[0].logs,fixture.logs));check(API.records(x).length===2)});
  test('Switch back restores active records and keeps alternate history',()=>{const x=API.open(mem({[V1]:raw})).state;API.changeVariant(x,'demo',0,'Variant');x.logs['demo|0|0']={weight:20};API.markLog(x,'demo|0|0');API.changeVariant(x,'demo',0,'Original');check(PB.eq(x.logs,fixture.logs));check(API.records(x).length===3);check(x.v2.archives[0].logs['demo|0|0'].weight===20)});
  test('Reduce and increase series without deleting hidden records',()=>{const x=API.open(mem({[V1]:raw})).state;API.changeCount(x,'demo',0,2);check(PB.eq(x.logs,fixture.logs));API.changeCount(x,'demo',0,3);check(PB.eq(x.logs,fixture.logs))});
  test('New log gets unknown load type and survives reopen',()=>{const m=mem({[V1]:raw}),o=API.open(m);o.state.logs['demo|0|1']={reps:3};API.markLog(o.state,'demo|0|1');o.save(o.state);check(API.open(m).state.logs['demo|0|1'].reps===3)});
  test('Stale V2 writer rejected',()=>{const m=mem({[V1]:raw}),a=API.open(m),b=API.open(m);a.state.timer=10;a.save(a.state);reject(()=>b.save(b.state));check(API.open(m).state.timer===10)});
  test('V1 edits block V2 save and reload',()=>{const m=mem({[V1]:raw}),o=API.open(m),r=clone(fixture);r.timer=10;m.setItem(V1,JSON.stringify(r));reject(()=>o.save(o.state));reject(()=>API.open(m));check(m.getItem(V1)===JSON.stringify(r))});
  test('Corrupt V2 is not replaced by V1',()=>{const m=mem({[V1]:raw,[V2]:'{'});reject(()=>API.open(m));check(m.getItem(V2)==='{')});
  test('Restore preserves pre-restore raw snapshot',()=>{const m=mem({[V1]:raw}),o=API.open(m),before=m.getItem(V2),x=API.prepare(JSON.stringify(PB.fresh()));o.replace(x);check([...Array(m.length)].some((_,i)=>m.key(i).includes('-recovery-')&&m.getItem(m.key(i))===before));check(m.getItem(V1)===raw);check(API.open(m).state.program===null)});
  test('Quota failure during snapshot blocks replacement',()=>{const m=mem({[V1]:raw}),o=API.open(m),before=m.getItem(V2),set=m.setItem;m.setItem=(k,v)=>{if(k.includes('-recovery-'))throw Error('quota');set(k,v)};reject(()=>o.replace(API.prepare(JSON.stringify(PB.fresh()))));check(m.getItem(V2)===before)});
  test('Portable V2 restoration keeps archived variants',()=>{const o=API.open(mem({[V1]:raw}));API.changeVariant(o.state,'demo',0,'Variant');const p=API.portable(o.state);check(!('legacyBaseline'in p.v2));check(PB.eq(API.prepare(JSON.stringify(p)),p));reject(()=>API.v1Export(o.state))});
  test('Corrupt archive rejected',()=>{const x=API.open(mem({[V1]:raw})).state;API.changeVariant(x,'demo',0,'Variant');x.v2.archives[0].logs['missing|0|0']={};reject(()=>API.normalize(x))});
  test('Malformed restore leaves current state untouched',()=>{const m=mem({[V1]:raw});API.open(m);const before=m.getItem(V2);reject(()=>API.prepare('{}'));check(m.getItem(V2)===before)});
  if(appSource){
    function launch(m){
      const nodes=new Map(),events={};const node=id=>{if(!nodes.has(id))nodes.set(id,{innerHTML:'',textContent:'',value:'',scrollIntoView(){}});return nodes.get(id)};
      const doc={getElementById:id=>['nav','status','app'].includes(id)?node(id):null,addEventListener:(n,f)=>events[n]=f};
      const win={addEventListener(){},scrollTo(){}};
      new Function('PBStorage','PBSession','localStorage','document','window','navigator','setInterval','confirm','alert',appSource)(PB,API,m,doc,win,{},()=>{},()=>true,()=>{});
      return {node,events};
    }
    test('Actual app boot renders migrated home',()=>{const m=mem({[V1]:raw}),x=launch(m);check(x.node('app').innerHTML.includes('Programa completado'));check(m.getItem(V1)===raw)});
    test('Actual app boot blocks corrupt storage',()=>{const m=mem({[V1]:'{'}),x=launch(m);check(x.node('app').innerHTML.includes('Guardado protegido'));check(m.getItem(V2)===null)});
    test('Actual app change event preserves hidden series',()=>{const m=mem({[V1]:raw}),x=launch(m);x.events.change({target:{dataset:{count:'0'},value:'1'}});check(PB.eq(API.open(m).state.logs,fixture.logs))});
    test('Actual app change event archives variants',()=>{const m=mem({[V1]:raw}),x=launch(m);x.events.change({target:{dataset:{choice:'0'},value:'Variant'}});check(PB.eq(API.open(m).state.v2.archives[0].logs,fixture.logs))});
    test('Actual app input event persists numeric value',()=>{const m=mem({[V1]:raw}),x=launch(m);x.events.input({target:{dataset:{log:'0|1|weight'},type:'number',value:'62.5'}});check(API.open(m).state.logs['demo|0|1'].weight===62.5)});
  }
  if(real){
    test('Private backup: complete V1 round-trip',()=>{const m=mem({[V1]:JSON.stringify(real)}),o=API.open(m);check(PB.eq(API.v1Export(o.state),real));check(PB.eq(API.open(m).state,o.state))});
    test('Private backup: variant change and return retain all records',()=>{const x=API.open(mem({[V1]:JSON.stringify(real)})).state;const s=x.program.sessions.find(s=>s.id==='1-3'),old=x.choices['1-3|0'];API.changeVariant(x,s.id,0,s.exercises[0].name);check(API.records(x).length===Object.keys(real.logs).length);API.changeVariant(x,s.id,0,old);check(PB.eq(x.logs,real.logs));check(PB.eq(x.done,real.done))});
    test('Private backup: next selected session unchanged',()=>{const x=API.open(mem({[V1]:JSON.stringify(real)})).state;check(x.selected===real.selected&&PB.eq(x.program,real.program)&&PB.eq(x.choices,real.choices))});
  }
  return results;
}
const real=process.argv[2]?JSON.parse(fs.readFileSync(process.argv[2],'utf8')):null;
const results=tests(PB,API,real,fs.readFileSync(path.join(__dirname,'../app.js'),'utf8'));for(const name of results)console.log('PASS '+name);console.log(results.length+' passed');
