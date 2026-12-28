'use strict';
// Original geometric artwork; deterministic indexed PNG generator, no external packages.
function makeBrand(){
 const G=[[465,330],[322,330],[230,422],[230,578],[322,670],[490,670],[490,475],[375,475],[375,540],[420,540],[420,600],[350,600],[300,550],[300,450],[350,400],[465,400]],Z=[[525,330],[770,330],[770,393],[620,600],[770,600],[770,670],[525,670],[525,607],[675,400],[525,400]];
 const colors=[[23,23,26],[246,246,247],[224,68,76]],hex=a=>'#'+a.map(v=>v.toString(16).padStart(2,'0')).join('');
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000"><title>GymratZ — GZ</title><rect width="1000" height="1000" fill="'+hex(colors[0])+'"/><polygon points="'+G.map(p=>p.join(',')).join(' ')+'" fill="'+hex(colors[1])+'"/><polygon points="'+Z.map(p=>p.join(',')).join(' ')+'" fill="'+hex(colors[2])+'"/></svg>\n';
 function inside(poly,x,y){let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [a,b]=poly[i],[c,d]=poly[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit}return hit}
 const u32=n=>[(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255],ascii=s=>Array.from(s,c=>c.charCodeAt(0));
 const crc=a=>{let c=0xffffffff;for(const b of a){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0};
 function chunk(type,data){const a=ascii(type).concat(data);return u32(data.length).concat(a,u32(crc(a)))}
 function deflate(raw,stride){
  let out=[0x78,0x01],buf=0,bits=0;
  function put(n,k){buf|=n<<bits;bits+=k;while(bits>=8){out.push(buf&255);buf>>>=8;bits-=8}}
  function rev(n,k){let a=0;for(let i=0;i<k;i++)a=a*2+((n>>i)&1);return a}
  function sym(n){if(n<=143)put(rev(0x30+n,8),8);else if(n<=255)put(rev(0x190+n-144,9),9);else if(n<=279)put(rev(n-256,7),7);else put(rev(0xc0+n-280,8),8)}
  const lb=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258],le=[0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0],db=[1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577],de=db.map((_,i)=>i<4?0:Math.floor(i/2)-1);
  function match(n,d){let i=lb.length-1;while(lb[i]>n)i--;sym(257+i);put(n-lb[i],le[i]);i=db.length-1;while(db[i]>d)i--;put(rev(i,5),5);put(d-db[i],de[i])}
  put(1,1);put(1,2);
  for(let i=0;i<raw.length;){let best=0,dist=0;for(const d of [1,stride]){if(i<d)continue;let n=0;while(n<258&&i+n<raw.length&&raw[i+n]===raw[i+n-d])n++;if(n>best){best=n;dist=d}}if(best>=3){match(best,dist);i+=best}else{sym(raw[i]);i++}}
  sym(256);if(bits)out.push(buf&255);let a=1,b=0;for(const v of raw){a=(a+v)%65521;b=(b+a)%65521}return out.concat(u32((b<<16)|a));
 }
 function png(size){
  const raw=[],palette=colors[0].slice();for(const c of colors.slice(1))for(let j=1;j<=16;j++)for(let k=0;k<3;k++)palette.push(Math.round(colors[0][k]+(c[k]-colors[0][k])*j/16));
  for(let y=0;y<size;y++){raw.push(0);for(let x=0;x<size;x++){let g=0,z=0;for(let sy=0;sy<4;sy++)for(let sx=0;sx<4;sx++){const px=(x+(sx+.5)/4)*1000/size,py=(y+(sy+.5)/4)*1000/size;if(inside(G,px,py))g++;else if(inside(Z,px,py))z++}raw.push(g||z&&16+z||0)}}
  return [137,80,78,71,13,10,26,10].concat(chunk('IHDR',u32(size).concat(u32(size),[8,3,0,0,0])),chunk('PLTE',palette),chunk('IDAT',deflate(raw,size+1)),chunk('IEND',[]));
 }
 return {svg,png};
}
const fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..'),brand=makeBrand();fs.writeFileSync(path.join(root,'logo.svg'),brand.svg);for(const [name,size] of [['icon-192.png',192],['icon-512.png',512],['apple-touch-icon.png',180]])fs.writeFileSync(path.join(root,name),Buffer.from(brand.png(size)));
