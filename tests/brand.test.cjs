'use strict';
const PB=require('../storage.js'),API=require('../storage-session.js'),fs=require('node:fs'),path=require('node:path');
async function tests(PB,API,app,html,sw,manifest,oldManifest,svg,icons,resources){
 const results=[],assert=(x,m)=>{if(!x)throw Error(m||'Assertion failed')},test=(n,f)=>{try{f();results.push(n)}catch(e){throw Error(n+': '+e.message)}};
 const read32=(a,i)=>((a[i]*0x1000000)+(a[i+1]<<16)+(a[i+2]<<8)+a[i+3])>>>0;
 const crc=a=>{let c=-1;for(const v of a){c^=v;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^-1)>>>0};
 // Independent decoder for the fixed-Huffman zlib streams emitted by the artwork generator.
 function inflate(a){
  assert(a[0]===0x78&&((a[0]*256+a[1])%31===0),'zlib header');let bit=16;
  const get=k=>{let x=0;for(let i=0;i<k;i++,bit++){assert(bit<(a.length-4)*8,'Unexpected stream end');x|=((a[bit>>3]>>(bit&7))&1)<<i}return x};
  const readCode=()=>{let c=0;for(let n=1;n<=9;n++){c=c*2+get(1);if(n===7&&c<=23)return 256+c;if(n===8){if(c>=48&&c<=191)return c-48;if(c>=192&&c<=199)return 280+c-192}if(n===9&&c>=400&&c<=511)return 144+c-400}throw Error('Invalid fixed code')};
  assert(get(1)===1&&get(2)===1,'Expected one fixed block');const out=[];
  while(true){const sym=readCode();if(sym===256)break;if(sym<256){out.push(sym);continue}
   const idx=sym-257;assert(idx>=0&&idx<=28,'Invalid length');let len;if(idx<8)len=idx+3;else if(idx===28)len=258;else{const ex=Math.floor((idx-4)/4),base=3+((4+(idx%4))<<ex);len=base+get(ex)}
   let dc=0;for(let i=0;i<5;i++)dc=dc*2+get(1);assert(dc<30,'Distance code');let d;if(dc<4)d=dc+1;else{const n=Math.floor(dc/2)-1;d=((2+(dc&1))<<n)+1+get(n)}
   assert(d>0&&d<=out.length,'Distance out of range');for(let i=0;i<len;i++)out.push(out[out.length-d]);assert(out.length<300000,'Inflated too large');
  }
  let x=1,y=0;for(const v of out){x=(x+v)%65521;y=(y+x)%65521}assert(((y<<16)|x)>>>0===read32(a,a.length-4),'Adler32 mismatch');return out
 }
 function png(a,size){
  assert([...a.slice(0,8)].join(',')==='137,80,78,71,13,10,26,10','PNG signature');let i=8,palette,compressed=[],header,end=false;
  while(i<a.length){const n=read32(a,i),type=String.fromCharCode(...a.slice(i+4,i+8)),data=a.slice(i+8,i+8+n);assert(i+n+12<=a.length&&crc(a.slice(i+4,i+8+n))===read32(a,i+8+n),'Chunk CRC '+type);if(type==='IHDR')header=data;if(type==='PLTE')palette=data;if(type==='IDAT')compressed.push(...data);if(type==='IEND')end=true;i+=n+12}
  assert(end&&header&&palette&&read32(header,0)===size&&read32(header,4)===size&&header[8]===8&&header[9]===3,'PNG dimensions/type');
  const pixels=inflate(compressed);assert(pixels.length===(size+1)*size,'Scanline length');let white=0,red=0;
  for(let y=0;y<size;y++){assert(pixels[y*(size+1)]===0,'Filter');for(let x=0;x<size;x++){const p=pixels[y*(size+1)+x+1];assert(p<palette.length/3,'Palette index');if(p){const dx=(x+.5)/size-.5,dy=(y+.5)/size-.5;assert(Math.hypot(dx,dy)<=.40,'Foreground outside maskable safe circle');if(p===16)white++;if(p===32)red++}}}
  assert(white>size*size*.02&&red>size*size*.02,'Monogram pixels missing');
 }
 test('Technical manifest identity unchanged from previous version',()=>{for(const k of ['id','start_url','scope','display','lang'])assert(manifest[k]===oldManifest[k],k);assert(manifest.name==='GymratZ'&&manifest.short_name==='GymratZ'&&manifest.icons.every(x=>x.purpose.includes('maskable')));assert(manifest.icons.map(x=>x.src).join(',')===oldManifest.icons.map(x=>x.src).join(','))});
 test('New header, title, Apple metadata and original SVG',()=>{assert(html.includes('<title>GymratZ · Train. Track. Evolve.</title>')&&html.includes('name="apple-mobile-web-app-title" content="GymratZ"')&&html.includes('href="apple-touch-icon.png"')&&html.includes('src="logo.svg"')&&svg.includes('<polygon')&&!svg.includes('<script')&&!svg.includes('href='))});
 for(const [name,size] of [['icon-192.png',192],['icon-512.png',512],['apple-touch-icon.png',180]])test('Decode '+name+' and validate opaque artwork/safe zone',()=>png(icons[name],size));
 test('Offline cache contains every asset and both JSON resources',()=>{const files=JSON.parse(sw.match(/const FILES=(.*);/)[1].replace(/'/g,'"'));assert(files.length===11&&new Set(files).size===files.length);for(const f of files)assert(resources.includes(f.slice(2)),f);for(const f of ['logo.svg','apple-touch-icon.png','docs/schema/gymratz-program-v1.schema.json','docs/examples/program-v1.example.json'])assert(files.includes('./'+f));assert(!/skipWaiting\s*\(|\.claim\s*\(|caches\.delete\s*\(/.test(sw));assert(sw.includes("powerbuilding-app-v2-dev11b"))});
 test('Cached JSON example passes live validator and schema matches',()=>{assert(PB.eq(JSON.parse(resources.schema),API.programs.schema)&&API.programs.inspect(resources.example).kind==='universal')});
 const raw={...PB.fresh(),program:{version:1,title:'Demo',sessions:[{id:'s1',week:'1',day:1,title:'Demo',exercises:[{name:'Demo',sets:'1'}]}]},selected:'s1',logs:{'s1|0|0':{weight:25,reps:5}}};
 function launch({bad=false,clipboard=null}={}){
  const m=new Map([[PB.V1,JSON.stringify(raw)]]);if(bad)m.set(PB.V2,'broken');const mem={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)},nodes=new Map(),ev={},alerts=[],node=id=>{if(!nodes.has(id))nodes.set(id,{innerHTML:'',textContent:'',value:'',focus(){this.focused=true},select(){this.selected=true},scrollIntoView(){}});return nodes.get(id)};
  const dom={getElementById:id=>['nav','status','app','help-prompt','help-copy-status'].includes(id)?node(id):null,addEventListener:(k,f)=>ev[k]=f};
  new Function('PBStorage','PBSession','localStorage','document','window','navigator','setInterval','confirm','alert',app)(PB,API,mem,dom,{addEventListener(){},scrollTo(){}},clipboard?{clipboard}:{},()=>{},()=>true,x=>alerts.push(x));return {mem,node,alerts,click:dataset=>ev.click({target:{closest:()=>({dataset})}})}
 }
 test('Help accessible from home/settings and all nine topics render',()=>{const x=launch(),before=x.mem.getItem(PB.V2);assert(x.node('app').innerHTML.includes('Ayuda y primeros pasos'));x.click({nav:'settings'});assert(x.node('app').innerHTML.includes('Guía de GymratZ'));x.click({action:'help'});const h=x.node('app').innerHTML;for(const t of ['Instalar en iPhone','Instalar en Android','Convertir una rutina a JSON','Importar o crear un programa','Personalizar apariencia','Configurar equipo y unidades','Registrar el primer entrenamiento','Respaldos y cambio de dispositivo','Actualización y problemas'])assert(h.includes(t),t);assert(h.includes('no desinstales ni borres datos')&&h.includes('no lee PDF')&&h.includes('reemplaza toda la biblioteca')&&h.includes('schemaVersion 1'));x.click({action:'help-back'});assert(x.node('app').innerHTML.includes('<h1>Ajustes</h1>')&&x.mem.getItem(PB.V2)===before)});
 test('Help route works with protected storage and hides editing actions',()=>{const x=launch({bad:true});assert(x.node('app').innerHTML.includes('Guardado protegido'));x.click({action:'help'});assert(x.node('app').innerHTML.includes('Ayuda de GymratZ')&&!x.node('app').innerHTML.includes('data-action="library"'));x.click({action:'help-back'});assert(x.node('app').innerHTML.includes('Guardado protegido')&&x.mem.getItem(PB.V2)==='broken')});
 test('Copy fallback selects text without writing to storage',()=>{const x=launch(),before=x.mem.getItem(PB.V2);x.click({action:'help'});x.click({action:'help-copy'});assert(x.node('help-prompt').selected&&x.node('help-copy-status').textContent.includes('manualmente')&&x.mem.getItem(PB.V2)===before)});
 let copied='';const x=launch({clipboard:{writeText:async s=>{copied=s}}});x.click({action:'help'});x.click({action:'help-copy'});await Promise.resolve();assert(copied.includes('gymratz.program')&&x.node('help-copy-status').textContent.includes('copiadas'));results.push('Clipboard success copies conversion prompt');
 test('Help shortcuts preserve selected program and history',()=>{const x=launch(),before=x.mem.getItem(PB.V2);x.click({action:'help'});x.click({action:'library'});assert(x.node('app').innerHTML.includes('Mi biblioteca'));x.click({action:'help'});x.click({action:'appearance'});assert(x.node('app').innerHTML.includes('<h1>Apariencia</h1>'));x.click({action:'theme-cancel'});assert(x.mem.getItem(PB.V2)===before)});
 return results;
}
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),sw=read('sw.js'),manifest=JSON.parse(read('manifest.webmanifest')),oldManifest={id:'./',start_url:'./',scope:'./',display:'standalone',lang:'es-MX',icons:[{src:'icon-192.png'},{src:'icon-512.png'}]},resources=JSON.parse(sw.match(/const FILES=(.*);/)[1].replace(/'/g,'"')).map(p=>p.slice(2)).filter(p=>fs.existsSync(path.join(root,p))),icons={};for(const n of ['icon-192.png','icon-512.png','apple-touch-icon.png'])icons[n]=fs.readFileSync(path.join(root,n));resources.schema=read('docs/schema/gymratz-program-v1.schema.json');resources.example=read('docs/examples/program-v1.example.json');tests(PB,API,read('app.js'),read('index.html'),sw,manifest,oldManifest,read('logo.svg'),icons,resources).then(r=>{for(const n of r)console.log('PASS '+n);console.log(r.length+' passed')}).catch(e=>{console.error(e);process.exitCode=1});
