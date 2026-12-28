'use strict';
const api = require('../storage.js');
function runTests(api, real) {
  const {V1,V2,fresh,migrate,initialize,prepareRestore,eq}=api;
  const tests=[];
  const check=(v,m='assertion failed')=>{if(!v)throw Error(m)};
  const test=(name,fn)=>{fn();tests.push(name)};
  const throws=fn=>{let failed=false;try{fn()}catch(e){failed=true}check(failed,'expected rejection')};
  const clone=x=>JSON.parse(JSON.stringify(x));
  const fixture={...fresh(),program:{version:1,sessions:[{id:'demo',week:'1',title:'Synthetic',exercises:[{name:'Example',sets:'3',alternatives:['Variant']}]}]},selected:'demo',logs:{'demo|0|0':{weight:42,reps:4,rpe:6,done:true,date:'2020-01-01T00:00:00.000Z'},'demo|0|1':{reps:8,done:true},'demo|0|2':{weight:17,reps:3}},choices:{'demo|0':'Variant'},counts:{'demo|0':2},rm:{bench:100},done:{demo:'2020-01-01T00:01:00.000Z'},videos:{Example:'https://youtu.be/example'},custom:{keep:true}};
  const storage=(initial={},fail=false)=>{const map=new Map(Object.entries(initial));return {getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>{if(fail)throw Error('quota');map.set(k,v)}}};
  const projection=x=>{const p=clone(x);delete p.v2;p.version=1;return p};
  test('Preserve every original field and key',()=>check(eq(fixture,projection(migrate(fixture)))));
  test('Migration does not mutate input',()=>{const before=JSON.stringify(fixture);migrate(fixture);check(JSON.stringify(fixture)===before)});
  test('Unknown loads and missing fields preserved',()=>{const x=migrate(fixture);check(Object.values(x.v2.loadTypes).every(v=>v==='unknown'));check(!('weight' in x.logs['demo|0|1']));check(!('done' in x.logs['demo|0|2']))});
  test('Idempotence',()=>{const x=migrate(fixture);check(eq(x,migrate(x)))});
  test('Initialize leaves V1 byte-identical',()=>{const raw=JSON.stringify(fixture,null,2),s=storage({[V1]:raw});check(eq(initialize(s),migrate(fixture)));check(s.getItem(V1)===raw)});
  test('Existing V2 wins and newer records survive reload',()=>{const s=storage({[V1]:JSON.stringify(fixture)}),x=initialize(s);x.logs['demo|0|0'].weight=49;s.setItem(V2,JSON.stringify(x));check(eq(initialize(s),x))});
  test('Reject malformed V1 without overwriting',()=>{const s=storage({[V1]:'{'});throws(()=>initialize(s));check(s.getItem(V1)==='{'&&s.getItem(V2)===null)});
  test('Reject malformed V2 without fallback',()=>{const s=storage({[V1]:JSON.stringify(fixture),[V2]:'{'});throws(()=>initialize(s));check(s.getItem(V2)==='{')});
  test('Quota failure leaves V1 intact',()=>{const raw=JSON.stringify(fixture),s=storage({[V1]:raw},true);throws(()=>initialize(s));check(s.getItem(V1)===raw&&s.getItem(V2)===null)});
  test('Restore preparation V1 and V2 round trip',()=>{const x=prepareRestore(JSON.stringify(fixture));check(eq(x,prepareRestore(JSON.stringify(x))))});
  test('Reject incomplete or unsupported backup',()=>{throws(()=>prepareRestore('{}'));throws(()=>prepareRestore(JSON.stringify({...fixture,version:3})))});
  test('Reject orphan and duplicate session',()=>{const x=clone(fixture);x.logs['missing|0|0']={};throws(()=>migrate(x));const y=clone(fixture);y.program.sessions.push(y.program.sessions[0]);throws(()=>migrate(y))});
  test('Fresh install',()=>{const s=storage();check(eq(initialize(s),migrate(fresh())));check(s.getItem(V1)===null)});
  if(real){
    test('Private backup: complete field equality',()=>check(eq(real,projection(migrate(real)))));
    test('Private backup: idempotence and restore',()=>{const x=migrate(real);check(eq(x,migrate(x))&&eq(x,prepareRestore(JSON.stringify(x))))});
    test('Private backup: original storage untouched',()=>{const raw=JSON.stringify(real),s=storage({[V1]:raw});initialize(s);check(s.getItem(V1)===raw)});
  }
  return tests;
}
const real = process.argv[2] ? JSON.parse(require('node:fs').readFileSync(process.argv[2], 'utf8')) : null;
const results = runTests(api, real);
for (const name of results) console.log('PASS '+name);
console.log(results.length+' tests passed');
