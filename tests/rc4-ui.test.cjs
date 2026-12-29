'use strict';
const PB=require('../storage.js'),API=require('../storage-session.js'),fs=require('node:fs'),path=require('node:path');
function uiTests(PB,API,app,html){
 const assert=(x,m)=>{if(!x)throw Error(m)},results=[],test=(n,f)=>{f();results.push(n)};
 const mem=new Map(),storage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)},nodes=new Map(),events={},node=id=>{if(!nodes.has(id))nodes.set(id,{innerHTML:'',textContent:'',value:'',hidden:false});return nodes.get(id)};
 const doc={getElementById:node,addEventListener:(k,v)=>events[k]=v};
 const ui=new Function('PBStorage','PBSession','localStorage','document','window','navigator','setInterval','confirm','alert',app+'\nreturn {loadVisibility,loadFields,readLoad,updateLoadFields,loadHint};')(PB,API,storage,doc,{addEventListener(){},scrollTo(){}},{},()=>{},()=>true,()=>{});
 const before=storage.getItem(PB.V2);
 test('All load types show only relevant fields',()=>{for(const [mode,expected] of Object.entries({unknown:[],bar_total:['bar'],plates_side:['bar'],dumbbell_each:['units'],machine_arm:['units'],machine_selected:[],assisted:['body'],bodyweight_added:['body']})){const v=ui.loadVisibility(mode);assert(Object.keys(v).filter(k=>v[k]).join()===expected.join(),mode);const markup=ui.loadFields('p',{mode,equipment:'Demo'},'Demo');for(const k of Object.keys(v))assert(markup.includes('id="p-group-'+k+'"'+(v[k]?'>':' hidden>')),k);assert(ui.loadHint(mode).length>20,mode)}});
 test('Switching load type updates visibility without saving or losing drafts',()=>{node('p-bar').value='45';events.change({target:{dataset:{loadprefix:'p'},value:'dumbbell_each'}});assert(node('p-group-bar').hidden&&!node('p-group-units').hidden&&node('p-group-body').hidden,'visibility');assert(node('p-bar').value==='45'&&storage.getItem(PB.V2)===before,'storage')});
 test('Irrelevant values excluded from saved context',()=>{for(const [k,v] of Object.entries({mode:'dumbbell_each',equipment:'Demo',bar:'45',units:'2',body:'180'}))node('p-'+k).value=v;const p=ui.readLoad('p');assert(p.barLb===null&&p.bodyLb===null&&p.units===2,'context');node('p-mode').value='plates_side';const b=ui.readLoad('p');assert(b.barLb===45&&b.units===null&&b.bodyLb===null,'context')});
 test('Date control constrained to container and has associated label',()=>{assert(html.includes('input[type=date]{display:block;box-sizing:border-box;width:100%;max-width:100%;min-width:0;')&&app.includes('for="calendar-date"'),'date sizing')});
 test('Recovery reasons rendered only once when recommendation repeats them',()=>{assert(app.includes("rec.reason.startsWith(joined)?rec.reason.slice(joined.length).trim():rec.reason")&&app.includes("(reason?'<p>'+esc(reason)+'</p>':'')"),'duplicate prevention')});
 return results;
}
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');for(const t of uiTests(PB,API,read('app.js'),read('index.html')))console.log('PASS '+t);
