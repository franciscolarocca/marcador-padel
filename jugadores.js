// ===== Perfiles de jugador, amigos, pasar partidos y "Mis estadísticas" =====
// Sin cuentas y sin servidores: todo queda en cada teléfono. Los datos viajan de pantalla a cámara
// (código QR) o como archivo (por WhatsApp, por ejemplo). El link que va dentro del QR y del archivo
// lleva el partido después del "#", y esa parte nunca sale del teléfono: el navegador no la manda a ningún lado.
(function(){
const $=id=>document.getElementById(id);
const M=()=>window.MP,ST=()=>window.Stats;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const toast=t=>M()&&M().toast(t);
const pct=(a,b)=>b?Math.round(100*a/b):0;
const BASE='https://franciscolarocca.github.io/marcador-padel/';
const PK='marcador-perfil',AK='marcador-amigos',PARTK='marcador-partes';
const rd=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}};
const wr=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};
const AB='abcdefghijkmnpqrstuvwxyz23456789';
const rid=n=>Array.from(crypto.getRandomValues(new Uint8Array(n||10)),b=>AB[b&31]).join('');
const okId=v=>typeof v==='string'&&/^[a-z0-9]{4,16}$/.test(v)?v:null;
const low=v=>String(v||'').trim().toLowerCase();
const appNueva=()=>!window.Android||typeof Android.shareFile==='function';

// ---------- Perfil y amigos ----------
// Perfil: nombre, apellido, apodo y foto. "name" es lo que se muestra en la cancha y se canta: el apodo si hay, si no el nombre.
// Los perfiles viejos solo tenían "name": se toma como nombre.
const cut=(v,n)=>String(v||'').trim().slice(0,n||18);
// Íconos para usar en lugar de la foto: "ícono.color" (entra en el QR del carnet, la foto no).
const ICOS=['🎾','🏓','🏆','🔥','⚡','⭐','👑','💪','😎','🤠','🥷','🤖','👽','💀','🦁','🐯','🐺','🦊','🐻','🐼','🐸','🦅','🦈','🐙','🦄','🐝','🚀','🍀','🌵','🌊','☀️','🌙','⚽','🏀','🎯','🧉','🍕','🎸','💎','🎩'];
const ICOL=['#c8ff2e','#ff8a3d','#45d4ff','#ff5a7a','#b07bff','#2fd27a','#ffd23f','#ffffff','#3a4560'];
const okIco=v=>{const m=typeof v==='string'&&v.match(/^(\d{1,2})\.(\d)$/);return m&&+m[1]<ICOS.length&&+m[2]<ICOL.length?v:''};
const okFoto=v=>typeof v==='string'&&v.length<80000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v)?v:'';
const me=()=>{const p=rd(PK,null);if(!p||!okId(p.id)||!p.name)return null;if(!p.nombre)p.nombre=p.name;return p};
function setMe(o){
  if(typeof o==='string')o={nombre:o};
  const nombre=cut(o.nombre,24),apodo=cut(o.apodo);if(!nombre&&!apodo)return null;
  const p=me()||{id:rid(10)};p.nombre=nombre||apodo;p.apellido=cut(o.apellido,30);p.apodo=apodo;p.name=cut(apodo||nombre);
  if('foto' in o)p.foto=okFoto(o.foto);if('ico' in o)p.ico=okIco(o.ico);wr(PK,p);return p;
}
const completo=x=>[x.nombre,x.apellido].filter(Boolean).join(' ');
// Para el QR: apodo o nombre, nombre y apellido, separados por "~" (los QR viejos traen solo el primero).
const enc1=v=>encodeURIComponent(v||'').replace(/~/g,'%7E');
const qrNom=p=>[p.name,p.nombre,p.apellido].map(enc1).concat(okIco(p.ico)?[p.ico]:[]).join('~');
const amigos=()=>rd(AK,[]).filter(a=>a&&okId(a.id)&&a.name);
function addAmigo(id,name,ext){
  id=okId(id);name=String(name||'').trim().slice(0,18);const p=me();
  if(!id||!name||(p&&p.id===id))return false;
  const a=amigos(),k=a.findIndex(x=>x.id===id),nb=ext&&cut(ext.nombre,24),ap=ext&&cut(ext.apellido,30);
  const ic=ext&&okIco(ext.ico);
  if(k>=0){a[k].name=name;if(nb){a[k].nombre=nb;a[k].apellido=ap}if(ext&&'ico' in ext)a[k].ico=ic;wr(AK,a);return false}
  const o={id,name,t:Date.now()};if(nb){o.nombre=nb;o.apellido=ap}if(ic)o.ico=ic;
  a.unshift(o);wr(AK,a.slice(0,300));return true;
}
const carnetUrl=p=>`${BASE}#j=${p.id}.${qrNom(p)}`;
// Código de amigo (para dictarlo o escribirlo cuando no se puede escanear): NOMBRE-XXXXX-XXXXX.
// El nombre va sin acentos ni espacios; lo que importa es el identificador del perfil, que es el mismo del carnet.
const sinAc=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const codigo=p=>{const n=sinAc(p.name).toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,12),i=p.id.toUpperCase(),h=Math.ceil(i.length/2);return(n?n+'-':'')+i.slice(0,h)+'-'+i.slice(h)};
function leerCodigo(t){
  const q=String(t||'').trim().split(/[\s\-_.·]+/).filter(Boolean);if(!q.length)return null;
  const ok=v=>okId(v)&&v.length>=8&&[...v].every(c=>AB.includes(c));
  // El identificador va partido en dos (XXXXX-XXXXX); también se acepta todo junto.
  let id=null,nom=[];const ult=q[q.length-1].toLowerCase(),dos=q.length>=2?(q[q.length-2]+ult).toLowerCase():'';
  if(dos&&ult.length<8&&ok(dos)){id=dos;nom=q.slice(0,-2)}else if(ok(ult)){id=ult;nom=q.slice(0,-1)}
  if(!id)return null;
  return{id,name:nom.map(w=>w.charAt(0).toUpperCase()+w.slice(1).toLowerCase()).join(' ').slice(0,18)};
}

// ---------- Partido <-> texto corto (para QR y archivo) ----------
const TBC={tb7:1,super:2,tbd:3},TBR=[0,'tb7','super','tbd'];
function slim(r){
  const t0=r.t0||((r.log||[])[0]||{}).t||Date.now();let pt=t0;const c=r.cfg;
  return{v:1,id:r.id,t0,t1:r.t1||0,c:{pl:c.players,pi:c.pids||null,co:c.col||null,a:c.adv,b:c.best,m:c.mini?1:0,d:c.dec,s:c.single?1:0},
    s:r.sets,g:r.g,p:r.p,tb:r.tb||0,w:r.win==null?-1:r.win,
    // Pausas (reloj parado): el total y cuánto hubo antes de cada punto, para que las duraciones den igual en el otro teléfono.
    // f: terminado sin ganador, r: ganado por abandono.
    pz:r.pz||0,z:(r.log||[]).map((e,i)=>e.z?[i,e.z]:null).filter(Boolean),f:r.fin?1:0,r:r.ret?1:0,mn:r.man||0,
    L:(r.log||[]).map(e=>{const dt=Math.max(0,Math.round(((e.t||pt)-pt)/1000));pt+=dt*1000;const o=e.o||[0,0];
      const a=[e.w,e.s,e.k||0,o[0],o[1],e.d||0,TBC[e.tb]||0,e.n,e.g[0],e.g[1],e.p[0],e.p[1],dt];if(e.x||e.a)a.push(e.x||0);if(e.a)a.push(e.f||0);return a})};
}
const n01=v=>v===1?1:0,int=v=>Math.max(0,Math.min(999,v|0)),
  // Segundos entre puntos: hasta 10 días (antes se cortaba en 999 s y, después de una pausa larga, todos los puntos siguientes quedaban corridos).
  seg=v=>Math.max(0,Math.min(864000,Math.round(+v||0))),ms=v=>Math.max(0,Math.min(864e6,Math.round(+v||0)));
function fat(o){
  if(!o||o.v!==1||!Array.isArray(o.L)||!o.id)throw new Error('formato');
  const c=o.c||{},pl=[0,1].map(t=>[0,1].map(k=>String(((c.pl||[])[t]||[])[k]||'').slice(0,18)));
  const pi=[0,1].map(t=>[0,1].map(k=>okId(((c.pi||[])[t]||[])[k])));
  const col=Array.isArray(c.co)&&c.co.every(v=>/^#[0-9a-f]{6}$/i.test(v))?c.co.slice(0,2):null;
  let pt=+o.t0||Date.now();
  const sets=(o.s||[]).map(x=>({g:[int(x.g&&x.g[0]),int(x.g&&x.g[1])],t:x.t?[int(x.t[0]),int(x.t[1])]:null,w:n01(x.w),sup:!!x.sup}));
  const Z=new Map((Array.isArray(o.z)?o.z:[]).filter(x=>Array.isArray(x)).map(x=>[x[0]|0,ms(x[1])]));
  return{id:String(o.id).slice(0,24),t0:+o.t0||Date.now(),t1:+o.t1||null,...(o.pz?{pz:ms(o.pz)}:{}),...(o.f===1?{fin:1}:{}),...(o.r===1&&(o.w===0||o.w===1)?{ret:1}:{}),...([1,2,3].includes(o.mn)?{man:o.mn}:{}),
    cfg:{single:c.s===1,names:[0,1].map(t=>pl[t].filter(Boolean).join(' / ')||(c.s===1?'Jugador ':'Pareja ')+(t+1)),players:pl,pids:pi,col,adv:['star','oro','ilim'].includes(c.a)?c.a:'star',best:c.b===5?5:3,mini:!!c.m,dec:['set','largo','tbd','super'].includes(c.d)?c.d:'set'},
    sets,g:[int((o.g||[])[0]),int((o.g||[])[1])],p:[int((o.p||[])[0]),int((o.p||[])[1])],tb:TBR[TBC[o.tb]||0]||null,win:o.w===0||o.w===1?o.w:null,
    log:o.L.map((a,i)=>{pt+=seg(a[12])*1000;const e={w:n01(a[0]),s:n01(a[1]),k:n01(a[2]),o:[int(a[3]),int(a[4])],d:n01(a[5]),tb:TBR[a[6]]||0,n:int(a[7]),g:[int(a[8]),int(a[9])],p:[int(a[10]),int(a[11])],t:pt};
      if(typeof a[13]==='string'&&/^[we][01]$/.test(a[13]))e.x=a[13];if(a.length>14){e.a=1;e.f=Math.min(2,int(a[14]))}if(Z.get(i))e.z=Z.get(i);return e})};
}
const b64={enc(u){let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')},
  dec(s){s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u}};
const canZ=typeof CompressionStream==='function'&&typeof DecompressionStream==='function';
async function pipe(u,T){return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(T)).arrayBuffer())}
// Formato 'x' (desde 0.2.6.9), para que un partido entero entre en un solo QR: los datos generales van en JSON
// y los puntos en columnas binarias, cada valor guardado como diferencia con el punto anterior (casi todo da 0)
// y comprimido. Se siguen leyendo los formatos viejos 'z' y 'j'.
const XF=['w0','w1','e0','e1'],zz=v=>v>=0?2*v:-2*v-1,unz=v=>v&1?-(v+1)/2:v/2;
function packX(o){
  const S=o.s.map(x=>[x.g[0],x.g[1],x.t?x.t[0]:-1,x.t?x.t[1]:-1,x.w,x.sup?1:0]),c=o.c;
  const H=JSON.stringify([o.id,o.t0,o.t1?o.t1-o.t0:0,c.pl,c.pi,c.co,c.a,c.b,c.m,c.d,S,o.g,o.p,TBC[o.tb]||0,o.w,o.pz||0,o.z||[],o.f||0,o.r||0,c.s||0,o.mn||0]);
  const b=[],vi=v=>{v=Math.max(0,Math.round(v));while(v>127){b.push(v&127|128);v=Math.floor(v/128)}b.push(v)};
  const L=o.L;vi(L.length);
  const fl=a=>a[0]|a[1]<<1|a[2]<<2|a[5]<<3|a[6]<<4|(XF.indexOf(a[13])+1)<<7|(a.length>14?Math.min(2,a[14])+1:0)<<10;
  let F=0;L.forEach(a=>{const f=fl(a);vi(f^F);F=f});
  [3,4,7,8,9].forEach(k=>L.forEach((a,i)=>vi(zz(a[k]-(i?L[i-1][k]:0)))));
  [10,11].forEach((k,t)=>L.forEach((a,i)=>vi(zz(a[k]-(i?L[i-1][k]+(L[i-1][0]===t?1:0):0)))));
  L.forEach(a=>vi(a[12]));
  const h=new TextEncoder().encode(H),u=new Uint8Array(h.length+1+b.length);u.set(h);u.set(b,h.length+1);return u;
}
function unpackX(u){
  const z0=u.indexOf(0);if(z0<0)throw new Error('formato');
  const H=JSON.parse(new TextDecoder().decode(u.subarray(0,z0)));let i=z0+1;
  const rv=()=>{let v=0,m=1,x;do{if(i>=u.length)throw new Error('formato');x=u[i++];v+=(x&127)*m;m*=128}while(x&128);return v};
  const n=rv();if(n>5000)throw new Error('formato');
  const L=Array.from({length:n},()=>new Array(13).fill(0)),FL=[];
  let F=0;for(let j=0;j<n;j++){F^=rv();FL.push(F);const a=L[j];a[0]=F&1;a[1]=F>>1&1;a[2]=F>>2&1;a[5]=F>>3&1;a[6]=F>>4&7}
  [3,4,7,8,9].forEach(k=>L.forEach((a,j)=>{a[k]=unz(rv())+(j?L[j-1][k]:0)}));
  [10,11].forEach((k,t)=>L.forEach((a,j)=>{a[k]=unz(rv())+(j?L[j-1][k]+(L[j-1][0]===t?1:0):0)}));
  L.forEach((a,j)=>{a[12]=rv();const x=FL[j]>>7&7,f=FL[j]>>10&3;if(x||f)a.push(XF[x-1]||0);if(f)a.push(f-1)});
  const[id,t0,dt1,pl,pi,co,ca,cb,cm,cd,S,g,p,tb,w,pz,z,f,r,cs,mn]=H;
  return{v:1,id,t0,t1:dt1?t0+dt1:0,c:{pl,pi,co,a:ca,b:cb,m:cm,d:cd,s:cs||0},s:(S||[]).map(x=>({g:[x[0],x[1]],t:x[2]>=0?[x[2],x[3]]:null,w:x[4],sup:!!x[5]})),g,p,tb:TBR[tb]||0,w,pz:pz||0,z:z||[],f:f||0,r:r||0,mn:mn||0,L};
}
async function encode(r){
  const o=slim(r);
  if(canZ)try{return'x'+b64.enc(await pipe(packX(o),new CompressionStream('deflate')))}catch(e){}
  return'j'+b64.enc(new TextEncoder().encode(JSON.stringify(o)));
}
async function decode(s){
  if((s[0]==='z'||s[0]==='x')&&!canZ)throw new Error('viejo');
  const u=b64.dec(s.slice(1)),j=s[0]!=='j'?await pipe(u,new DecompressionStream('deflate')):u;
  return fat(s[0]==='x'?unpackX(j):JSON.parse(new TextDecoder().decode(j)));
}
// Cada código QR lleva como mucho CH letras del partido; si no entra en uno, se arman varios que pasan solos.
// Hasta 1250 letras el código queda en versión 27 o menos, que el lector lee bien desde otra pantalla.
const CH=1250;
const linkP=(i,n,key,d)=>`${BASE}#p=${i}.${n}.${key}.${d}`;
function trozos(d,key){const n=Math.max(1,Math.ceil(d.length/CH));return Array.from({length:n},(_,i)=>linkP(i+1,n,key,d.slice(i*CH,(i+1)*CH)))}
function leer(t){
  t=String(t||'');let m=t.match(/#p=(\d{1,2})\.(\d{1,2})\.([a-z0-9]{3,12})\.([A-Za-z0-9_-]+)/);
  if(m&&+m[1]>=1&&+m[1]<=+m[2])return{k:'p',i:+m[1],n:+m[2],key:m[3],d:m[4]};
  m=t.match(/#r=([zj][A-Za-z0-9_-]+)/);if(m)return{k:'r',d:m[1]};
  m=t.match(/#([jy])=([a-z0-9]{4,16})\.([^\s#&]+)/);
  if(m){const f=m[3].split('~').map(v=>{try{return decodeURIComponent(v).trim()}catch(e){return''}});const n=cut(f[0]);
    // El apodo no viaja aparte: si lo que se muestra no es el nombre, es el apodo.
    const nb=cut(f[1]||'',24);
    return n?{k:m[1],id:m[2],name:n,ext:{nombre:nb,apellido:cut(f[2]||'',30),apodo:nb&&n!==cut(nb)?n:'',ico:okIco(f[3])}}:null}
  return null;
}
// Junta las partes de un partido que vino en varios códigos (pueden llegar en cualquier orden).
function parte(x){
  const P=rd(PARTK,{});Object.keys(P).forEach(k=>{if(Date.now()-(P[k].t||0)>864e5)delete P[k]});
  const o=P[x.key]||(P[x.key]={n:x.n,d:{},t:0});o.d[x.i]=x.d;o.t=Date.now();
  const have=Object.keys(o.d).length;
  if(have>=o.n){delete P[x.key];wr(PARTK,P);return{all:Array.from({length:o.n},(_,i)=>o.d[i+1]).join('')}}
  wr(PARTK,P);return{have,n:o.n,faltan:Array.from({length:o.n},(_,i)=>i+1).filter(i=>!o.d[i])};
}

// ---------- Librería de QR (se carga recién cuando hace falta) ----------
let qrP=null;
const needQR=()=>qrP||(qrP=new Promise((ok,ko)=>{if(window.qrcode&&window.jsQR)return ok();const s=document.createElement('script');s.src='qr.js';s.onload=ok;s.onerror=()=>{qrP=null;ko(new Error('qr'))};document.head.appendChild(s)}));
function qrCanvas(text,px){
  // El lector (jsQR) no lee los códigos de versión 23: en ese caso se usa la 24, apenas más grande.
  let q=qrcode(0,'L');q.addData(text,'Byte');q.make();
  if(q.getModuleCount()===109){q=qrcode(24,'L');q.addData(text,'Byte');q.make()}
  const n=q.getModuleCount(),m=3,s=Math.max(2,Math.floor(px/(n+m*2))),c=document.createElement('canvas');
  c.width=c.height=s*(n+m*2);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.fillStyle='#000';
  for(let r=0;r<n;r++)for(let k=0;k<n;k++)if(q.isDark(r,k))x.fillRect((k+m)*s,(r+m)*s,s,s);
  c.className='qrc';return c;
}

// ---------- Hojas a pantalla completa ----------
const IC={back:'<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  pass:'<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="2"/><rect x="14" y="3" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="2"/><rect x="3" y="14" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M14 14h3v3h-3zM18 18h3v3h-3zM18 14h3M14 18v3" fill="none" stroke="currentColor" stroke-width="2"/></svg>'};
const hoja=(id,t,acts)=>`<div class="sheet" id="${id}" hidden><div class="aj x" role="dialog" aria-labelledby="${id}T"><div class="ajHead"><div class="ht"><button class="ib" data-back aria-label="Volver">${IC.back}</button><h2 id="${id}T">${t}</h2></div>${acts||''}</div><div class="ajBody" id="${id}B"></div></div></div>`;
document.head.insertAdjacentHTML('beforeend',`<style>
#jgSheet,#pfSheet,#amSheet,#meSheet,#qrSheet,#scSheet,#imSheet,#plSheet{background:none;padding:0!important}
.pfRow{display:flex!important;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}.pfRow .b{min-height:42px;border-radius:999px;padding:0 16px}
#sheet .card>#jgOpen{border:0;border-radius:999px;min-height:46px;padding:0 16px;background:var(--chip);color:var(--ink);font-weight:700;line-height:1.15}#sheet .card>#jgOpen:active{background:var(--edge)}
.jgp{gap:10px!important}.jgp>*+*{border-top:0!important;padding-top:0!important}
.jgp h4{margin:0;font:700 15px/1 "Barlow Condensed",sans-serif;letter-spacing:.12em;text-transform:uppercase;color:var(--mute);border-left:4px solid var(--pc);padding-left:8px}
.slot{display:flex;align-items:center;gap:8px;background:var(--chip);border-radius:12px;padding:4px 6px 4px 12px;border:2px solid transparent}
.slot.on{border-color:var(--ball)}
.slot input{flex:1;min-width:0;font:600 17px Barlow,sans-serif;color:var(--ink);background:none;border:0;padding:9px 0;outline:0}
.slot .lk{font-style:normal;font-size:12px;font-weight:700;color:#13240a;background:var(--ball);border-radius:999px;padding:3px 8px;white-space:nowrap}
.slot .cl{all:unset;cursor:pointer;width:34px;height:34px;display:grid;place-items:center;border-radius:50%;color:var(--mute);font-size:20px}
.chips{display:flex;flex-wrap:wrap;gap:8px}
.chips button{font:600 15px/1 Barlow,sans-serif;min-height:40px;padding:0 15px;border-radius:999px;border:0;background:var(--chip);color:var(--ink);cursor:pointer}
.chips button.me{background:var(--ball);color:#13240a}
.chips button.sc{background:none;box-shadow:inset 0 0 0 1.5px var(--edge)}
.chips button:active{transform:scale(.96)}
.qrw{display:grid;justify-items:center;gap:10px;text-align:center}
.qrw .qrc{width:100%;max-width:min(560px,62vh);height:auto;image-rendering:pixelated;border-radius:14px;background:#fff}
.qrw b.big{font:800 30px/1.05 "Barlow Condensed",sans-serif;text-transform:uppercase}
.qpg{display:flex;gap:8px;align-items:center;justify-content:center}.qpg span{font:700 16px/1 "Barlow Condensed";min-width:120px}
.qpg .b{min-height:40px;border-radius:999px;padding:0 16px}
.scw{position:relative;width:100%;max-width:640px;margin:0 auto;aspect-ratio:3/4;max-height:62vh;background:#000;border-radius:16px;overflow:hidden}
.scw video{width:100%;height:100%;object-fit:cover;display:block}
.scw i{position:absolute;inset:15%;border:3px solid var(--ball);border-radius:18px;box-shadow:0 0 0 999px rgba(0,0,0,.35)}
.scm{text-align:center;font:600 16px/1.35 Barlow,sans-serif;margin:0}
.who4{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.who4 button{min-height:52px;border-radius:12px;border:2px solid transparent;background:var(--chip);color:var(--ink);font:600 16px/1.15 Barlow,sans-serif;cursor:pointer;padding:4px 8px}
.who4 button small{display:block;font-size:12px;color:var(--mute);font-weight:500}
.who4 button.on{border-color:var(--ball);background:color-mix(in srgb,var(--ball) 18%,transparent)}
.who4 button.no{grid-column:1/-1;min-height:42px}
.kp{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px}
.kp div{background:var(--chip);border-radius:14px;padding:12px;display:grid;gap:3px}
.kp b{font:800 30px/1 "Barlow Condensed";font-variant-numeric:tabular-nums}.kp span{font-size:13px;color:var(--mute)}
.rach{display:flex;gap:5px;flex-wrap:wrap}.rach i{width:26px;height:26px;border-radius:7px;display:grid;place-items:center;font:800 14px/1 "Barlow Condensed";font-style:normal;background:#2fd27a;color:#06240f}.rach i.l{background:#ff6b6b;color:#2a0606}
.amg{display:flex;align-items:center;gap:10px}.amg span{flex:1;font:600 16px Barlow,sans-serif;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.amv{flex:1;min-width:0;display:flex;align-items:center;gap:10px;background:none;border:0;padding:4px 0;color:inherit;text-align:left;cursor:pointer;font:inherit}.amv span{display:flex;flex-direction:column}.amv small{font:500 13px Barlow,sans-serif;opacity:.65;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.amv i{font-style:normal;font-size:22px;opacity:.4;padding:0 4px}
.amg .b{min-height:36px;border-radius:999px;padding:0 12px;font-size:14px}
.pfn{display:flex;gap:8px}.pfn input{flex:1;min-width:0;font:600 17px Barlow,sans-serif;color:var(--ink);background:var(--chip);border:0;border-radius:12px;padding:12px}
.pfn .b{border-radius:12px}
.done .two #dPass{grid-column:1/-1}
.ava{width:52px;height:52px;border-radius:50%;overflow:hidden;background:var(--chip);display:grid;place-items:center;flex:none}
.ava img{width:100%;height:100%;object-fit:cover;display:block}.ava span{font:800 24px/1 "Barlow Condensed";color:var(--mute)}
.ava.big{width:96px;height:96px}.ava.big span{font-size:44px}
.pff{display:flex;align-items:center;gap:14px}.pff .two{flex:1}
.cdg{font:800 30px/1.1 "Barlow Condensed",sans-serif;letter-spacing:.04em;text-align:center;padding:12px;border-radius:12px;background:var(--chip);user-select:all;word-break:break-all;margin-bottom:10px}
.amcf{display:grid;gap:10px;margin-top:10px}
.pfl{display:grid;gap:6px;font:600 14px/1.2 Barlow,sans-serif;color:var(--mute)}.pfl small{font-weight:400;font-size:12px}
.pfl input{font:600 17px Barlow,sans-serif;color:var(--ink);background:var(--chip);border:0;border-radius:12px;padding:12px;width:100%}
.mh{display:flex;align-items:center;gap:12px;min-width:0}
.ava .ico{width:100%;height:100%;display:grid;place-items:center;font-style:normal;font-size:28px;line-height:1}.ava.big .ico{font-size:54px}
.ava.sm{width:36px;height:36px}.ava.sm .ico{font-size:20px}.ava.sm span{font-size:17px}
.ava.xs{width:26px;height:26px;display:inline-grid;vertical-align:middle;margin:-4px 7px -4px -8px}.ava.xs .ico{font-size:15px}.ava.xs span{font-size:13px}.ava.xs img{border-radius:50%}
.chips button{display:inline-flex;align-items:center}
.icw{display:grid;gap:10px}
.icg{display:grid;grid-template-columns:repeat(auto-fill,minmax(44px,1fr));gap:6px}
.icg button{aspect-ratio:1;border:0;border-radius:50%;font-size:24px;line-height:1;cursor:pointer;display:grid;place-items:center;padding:0;opacity:.85}
.icg button.on{outline:3px solid var(--ink);outline-offset:2px;opacity:1}
.icc{display:flex;flex-wrap:wrap;gap:8px}.icc button{width:32px;height:32px;border-radius:50%;border:2px solid var(--edge);cursor:pointer;padding:0}
.icc button.on{outline:3px solid var(--ink);outline-offset:2px}
/* Pantallas grandes (compu, tablet acostada): ancho cómodo y botones de tamaño normal */
#pfSheet .ajHead,#pfSheet .ajBody,#amSheet .ajHead,#amSheet .ajBody,#jgSheet .ajHead,#jgSheet .ajBody,#imSheet .ajHead,#imSheet .ajBody,#qrSheet .ajHead,#qrSheet .ajBody,#scSheet .ajHead,#scSheet .ajBody,#plSheet .ajHead,#plSheet .ajBody{max-width:680px}
#meSheet .ajHead,#meSheet .ajBody{max-width:1040px}
#jgSheet .sg2{grid-template-columns:1fr}
@media(min-width:760px) and (orientation:landscape){#jgSheet .ajHead,#jgSheet .ajBody{max-width:1040px}#jgSheet .sg2{grid-template-columns:1fr 1fr}}
#pfSheet .card>button.b,#amSheet .card>button.b,#imSheet .card>button.b,#meSheet .card>button.b,#qrSheet .card>button.b,#jgSheet .card>button.b{padding-top:0;padding-bottom:0;margin-top:2px}
#pfSheet .card>button.b.y,#amSheet .card>button.b.y,#imSheet .card>button.b.y,#meSheet .card>button.b.y,#qrSheet .card>button.b.y{border-top-color:var(--ball)}
.pff .two{display:flex;flex-wrap:wrap;gap:8px;flex:0 1 auto}.pff .two .b{padding:0 18px;min-height:44px;border-radius:999px}
#pfSheet .grp.end .b,#meSheet .grp.end .b,#imSheet .grp.end .b{min-height:50px}
@media(min-width:760px){#jgSheet .grp.end,#imSheet .grp.end{justify-items:center}#jgSheet .grp.end .b,#imSheet .grp.end .b{width:100%;max-width:420px}}
</style>`);
document.body.insertAdjacentHTML('beforeend',hoja('jgSheet','¿Quién juega?')+hoja('pfSheet','Mi perfil')+hoja('amSheet','Amigos')+hoja('meSheet','Mis estadísticas')+hoja('qrSheet','Pasar a los jugadores')+hoja('scSheet','Escanear código')+hoja('imSheet','Recibir partido')+hoja('plSheet','Importar planilla')+
  '<input type="file" id="rxFile" accept=".txt,text/plain" hidden>');
const SH=['jgSheet','pfSheet','amSheet','meSheet','qrSheet','scSheet','imSheet','plSheet'];
// Cada hoja recuerda desde dónde se abrió, para volver ahí con la flecha.
const prev={};
function abrir(id,body){
  const vis=[...document.querySelectorAll('.sheet:not([hidden])')].map(e=>e.id).filter(k=>k!==id);
  if(!(id in prev)||$(id).hidden)prev[id]=vis.find(k=>k!=='scSheet'&&k!=='qrSheet')||null;
  vis.forEach(k=>{$(k).hidden=true});
  if(body!=null)$(id+'B').innerHTML=body;
  $(id).hidden=false;$(id+'B').scrollTop=0;
}
function volver(id){
  $(id).hidden=true;const p=prev[id];delete prev[id];
  if(!p)return;
  if(p==='meSheet')statsDe(meAm);else if(p==='pfSheet')openPerfil();else if(p==='amSheet')openAmigos();else if(p==='jgSheet')openJug();else if(p==='hiSheet')window.Stats.openHist();else if($(p))$(p).hidden=false;
}
SH.forEach(id=>{$(id).addEventListener('click',e=>{if(e.target.closest('[data-back]'))volver(id)})});

// ---------- ¿Quién juega? (los 4 lugares) ----------
let act=[0,0],slots=null;
function leerSlots(){const c=M().S.cfg;return[0,1].map(t=>[0,1].map(k=>({n:(c.players[t]||[])[k]||'',id:okId(((c.pids||[])[t]||[])[k])})))}
const aplicar=()=>M().setSlots(slots.map(p=>p.map(x=>x.n)),slots.map(p=>p.map(x=>x.n?x.id:null)));
function drawJug(){
  const p=me(),en=new Set(slots.flat().map(x=>x.id).filter(Boolean)),usados=new Set(slots.flat().map(x=>low(x.n)).filter(Boolean));
  const gente=(p?[{id:p.id,name:p.name,me:1}]:[]).concat(amigos()).filter(a=>!en.has(a.id));
  const col=t=>(M().S.cfg.col&&M().S.cfg.col[t])||['#ff8a3d','#45d4ff'][t];
  const sg=!!M().S.cfg.single;
  $('jgSheetB').innerHTML=`<div class="seg" id="jgModo" role="group" aria-label="Dobles o singles"><button data-v="2" class="${sg?'':'on'}">Dobles · 2 contra 2</button><button data-v="1" class="${sg?'on':''}">Singles · 1 contra 1</button></div><div class="sg2">${[0,1].map(t=>`<div class="card jgp" style="--pc:${col(t)}"><h4>${sg?'Jugador':'Pareja'} ${t+1}</h4>${(sg?[0]:[0,1]).map(k=>{const x=slots[t][k];return`<div class="slot ${act[0]===t&&act[1]===k?'on':''}" data-t="${t}" data-k="${k}"><input value="${esc(x.n)}" maxlength="18" placeholder="${sg?'Nombre':'Jugador '+(k+1)}" autocomplete="off" aria-label="${sg?'Jugador '+(t+1):`Pareja ${t+1}, jugador ${k+1}`}">${x.id&&x.n?`<i class="lk">${p&&x.id===p.id?'Vos':'Perfil'}</i>`:''}${x.n?'<button class="cl" aria-label="Vaciar">×</button>':''}</div>`}).join('')}</div>`).join('')}</div>
  <section class="grp"><h3>Para el lugar marcado</h3><div class="card"><div class="chips" id="jgChips">${gente.map(a=>`<button data-id="${a.id}" class="${a.me?'me':''}" ${usados.has(low(a.name))&&!a.me?'':''}><i class="ava xs">${avaP(a.me?me():a)}</i>${a.me?'Yo · ':''}${esc(a.name)}</button>`).join('')}<button class="sc" data-scan>📷 Escanear carnet</button>${p?'':'<button class="sc" data-pf>＋ Crear mi perfil</button>'}</div>
  <p class="hint">Tocá un lugar y después la persona. Si alguien no tiene la app, escribí su nombre: el partido queda igual y después se lo podés pasar.</p></div></section>
  <section class="grp end"><button class="b y" data-back>Listo</button></section>`;
}
function openJug(){slots=leerSlots();const e=slots.flat().findIndex((x,i)=>!x.n&&!(M().S.cfg.single&&i&1));act=e>=0?[e>>1,e&1]:[0,0];abrir('jgSheet');drawJug()}
function siguiente(){const e=slots.flat().findIndex((x,i)=>!x.n&&!(M().S.cfg.single&&i&1));if(e>=0)act=[e>>1,e&1]}
function poner(t,k,x){
  // Si esa persona ya estaba en otro lugar, se mueve.
  slots.forEach((p,a)=>p.forEach((y,b)=>{if((a!==t||b!==k)&&y.n&&((x.id&&y.id===x.id)||low(y.n)===low(x.n)))p[b]={n:'',id:null}}));
  slots[t][k]=x;aplicar();siguiente();drawJug();
}
$('jgSheetB').addEventListener('click',e=>{
  const md=e.target.closest('#jgModo button');if(md){M().setSingle(md.dataset.v==='1');slots=leerSlots();if(M().S.cfg.single&&act[1])act=[act[0],0];drawJug();return}
  const s=e.target.closest('.slot'),b=e.target.closest('button');
  if(s&&b&&b.classList.contains('cl')){const t=+s.dataset.t,k=+s.dataset.k;slots[t][k]={n:'',id:null};act=[t,k];aplicar();drawJug();return}
  if(s){act=[+s.dataset.t,+s.dataset.k];document.querySelectorAll('#jgSheet .slot').forEach(x=>x.classList.toggle('on',x===s));return}
  if(!b)return;
  if(b.hasAttribute('data-scan')){openScan('Escaneá el carnet',txt=>{const x=leer(txt);if(!x||x.k!=='j'){scanMsg('Ese no es un carnet de jugador. Probá con otro.');return false}addAmigo(x.id,x.name,x.ext);poner(act[0],act[1],{n:x.name,id:x.id});toast(x.name+' en la Pareja '+(act[0]+1));return true});return}
  if(b.hasAttribute('data-pf')){openPerfil();return}
  if(b.dataset.id){const p=me(),a=p&&p.id===b.dataset.id?p:amigos().find(x=>x.id===b.dataset.id);if(a)poner(act[0],act[1],{n:a.name,id:a.id})}
});
$('jgSheetB').addEventListener('input',e=>{
  const s=e.target.closest('.slot');if(!s)return;const t=+s.dataset.t,k=+s.dataset.k,v=e.target.value.trim();
  const o=slots[t][k];slots[t][k]={n:v,id:o.id&&low(o.n)===low(v)?o.id:null};act=[t,k];aplicar();
  s.querySelector('.lk')&&!slots[t][k].id&&s.querySelector('.lk').remove();
});
// Si se cambia un nombre a mano en Ajustes, deja de estar unido al perfil.
[0,1].forEach(t=>[0,1].forEach(k=>{const el=$('j'+t+k);if(el)el.addEventListener('input',()=>{const c=M().S.cfg;if(c.pids&&c.pids[t][k]){c.pids[t][k]=null;M().save()}})}));

// ---------- Mi perfil: carnet QR y amigos ----------
function openPerfil(){
  const p=me(),a=amigos();
  let h='';
  const f=p?p.foto||'':fotoNueva,ic=p?okIco(p.ico):icoNuevo,[ii,cc]=(ic||'-1.0').split('.').map(Number);
  const datos=`<div class="pff"><div class="ava big" id="pfAva">${ava(f,p?p.name:'',ic)}</div><div class="two"><button class="b" id="pfFoto">${f?'Cambiar foto':'Poner foto'}</button>${f||ic?'<button class="b" id="pfFotoX">Quitar</button>':''}</div></div>
    <div class="icw"><span class="pfl">O elegí un ícono${f?' <small>(reemplaza la foto)</small>':''}</span><div class="icg" id="pfIcos">${ICOS.map((e,i)=>`<button data-ico="${i}" class="${!f&&i===ii?'on':''}" style="background:${ICOL[ii>=0?cc:8]}" aria-label="Ícono ${e}">${e}</button>`).join('')}</div>
    <div class="icc" id="pfCols">${ICOL.map((c,i)=>`<button data-col="${i}" class="${i===cc&&ii>=0?'on':''}" style="background:${c}" aria-label="Color ${i+1}"></button>`).join('')}</div></div>
    <label class="pfl">Nombre<input id="pfNom" maxlength="24" value="${esc(p?p.nombre:'')}" autocomplete="given-name"></label>
    <label class="pfl">Apellido<input id="pfApe" maxlength="30" value="${esc(p?p.apellido||'':'')}" autocomplete="family-name"></label>
    <label class="pfl">Apodo <small>(opcional: si lo ponés, es el que aparece en la cancha y en la voz)</small><input id="pfApo" maxlength="18" value="${esc(p?p.apodo||'':'')}" autocomplete="nickname"></label>`;
  if(!p)h+=`<section class="grp"><h3>Tus datos</h3><div class="card">${datos}<button class="b y" id="pfSave">Crear mi perfil</button>
    <p class="hint">Con tus datos se arma tu carnet: un código QR para que quien anota te agregue al partido. No hay cuenta ni contraseña y nada sale del teléfono.</p></div></section>`;
  else h+=`<section class="grp"><h3>Mi carnet</h3><div class="card"><div class="qrw"><div class="ava big">${avaP(p)}</div><b class="big">${esc(p.name)}</b>${completo(p)&&completo(p)!==p.name?`<span class="hint">${esc(completo(p))}</span>`:''}<div id="pfQr" class="qrw"><p class="hint">Preparando el código…</p></div>
    <p class="hint">Mostrale este código a quien anota: te pone en el partido y al terminar te lo pasa. También sirve para que otro te agregue a sus amigos. El ícono va en el código; la foto no entra y viaja con “Pasar mi historial”.</p></div></div></section>
    <section class="grp"><h3>Mi código de amigo</h3><div class="card"><div class="cdg" id="pfCod">${esc(codigo(p))}</div><div class="two"><button class="b y" id="pfMandar">Mandar mi código</button><button class="b" id="pfCopiar">Copiar</button></div>
    <p class="hint">Para cuando no te pueden escanear el carnet, por ejemplo si están lejos. Tu amigo lo escribe en Amigos → Agregar con código, o abre lo que le mandaste con el Marcador.</p></div></section>
    <section class="grp"><h3>Mis datos</h3><div class="card">${datos}<button class="b y" id="pfSave">Guardar cambios</button></div></section>`;
  h+=`<section class="grp"><h3>Acciones</h3><div class="card"><div class="two"><button class="b y" id="pfMe">Mis estadísticas</button><button class="b" id="pfScan">Escanear código</button></div><button class="b" id="pfRx">Recibir partido de un archivo</button></div></section>`;
  if(p)h+=`<section class="grp"><h3>Mis otros dispositivos</h3><div class="card"><div class="two"><button class="b" id="pfYo">Mostrar mi perfil en QR</button><button class="b" id="pfBk">Pasar mi historial (archivo)</button></div><div id="pfYoQr" class="qrw" hidden></div>
    <p class="hint">Para tener tu perfil también en la tablet o en la compu: abrí el marcador ahí, andá a Ajustes → Recibir partido y escaneá este código, o abrí el archivo. El archivo lleva tu perfil, tus amigos y todos los partidos, y se suma a lo que ya haya sin repetir. No se sincroniza solo: cuando quieras ponerlos al día, lo pasás de nuevo.</p></div></section>`;
  h+=`<section class="grp"><h3>Amigos <span>${a.length}</span></h3><div class="card"><button class="b" id="pfAm">${a.length?'Ver mis amigos':'Agregar amigos'}</button></div></section>`;
  abrir('pfSheet',h);
  if(p)needQR().then(()=>{const b=$('pfQr');if(b)b.replaceChildren(qrCanvas(carnetUrl(p),720))}).catch(()=>{const b=$('pfQr');if(b)b.innerHTML='<p class="hint">No se pudo armar el código. Abrí la app con internet una vez para que lo guarde.</p>'});
}
// ---------- Amigos: su propia pantalla ----------
function openAmigos(){
  const a=amigos();
  const lista=a.length?a.map(x=>{const L=partidosDe(x),A=sumar(L);return`<div class="amg"><button class="amv" data-ver="${x.id}"><div class="ava sm">${avaP(x)}</div><span>${esc(x.name)}<small>${A.pj?`${A.pj} jugado${A.pj===1?'':'s'} · ${pct(A.pg,A.pj)}% ganados`:L.length?'Sin partidos terminados':'Sin partidos todavía'}</small></span><i>›</i></button><button class="b danger" data-del="${x.id}">Quitar</button></div>`}).join(''):'<p class="hint">Todavía no hay amigos. Se suman solos al escanear su carnet o al recibir un partido que jugaron con vos.</p>';
  abrir('amSheet',`<section class="grp"><h3>Tus amigos <span>${a.length}</span></h3><div class="card">${lista}${a.length?'<p class="hint">Tocá un amigo para ver sus estadísticas. Se cuentan los partidos de este teléfono donde jugó.</p>':''}</div></section>
    <section class="grp"><h3>Agregar</h3><div class="card"><button class="b y" id="amScan">📷 Escanear el carnet de un amigo</button><button class="b" id="amCod">⌨️ Agregar con código</button>
    <div id="amCodF" class="amcf" hidden><label class="pfl">Código de tu amigo<input id="amCodIn" maxlength="40" placeholder="JUAN-K7Q3X-9M2AB" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>
    <label class="pfl">Nombre<input id="amCodNom" maxlength="18" autocomplete="off"></label><p class="hint" id="amCodMsg"></p><button class="b y" id="amCodOk">Agregar</button></div>
    <p class="hint">El carnet y el código están en Mi perfil del teléfono de tu amigo. También se suman solos cuando recibís un partido que jugaron con vos.</p></div></section>`);
}
$('amSheetB').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.ver){openAmigo(b.dataset.ver);return}
  if(b.id==='amScan'){openScan('Escaneá el carnet',txt=>{const x=leer(txt);if(!x||x.k!=='j'){scanMsg('Ese no es un carnet de jugador. Probá con otro.');return false}
    const p=me();if(p&&p.id===x.id){scanMsg('Ese es tu propio carnet. Escaneá el de tu amigo.');return false}
    const nuevo=addAmigo(x.id,x.name,x.ext);toast(nuevo?'Listo, '+x.name+' está en tus amigos':x.name+' ya estaba en tus amigos');const de=prev.amSheet;openAmigos();prev.amSheet=de;return true});return}
  if(b.id==='amCod'){const f=$('amCodF');f.hidden=!f.hidden;if(!f.hidden){nomTocado=false;$('amCodIn').focus()}return}
  if(b.id==='amCodOk'){agregarCodigo();return}
  if(b.dataset.del&&dos(b,'a'+b.dataset.del,'¿Seguro?')){wr(AK,amigos().filter(x=>x.id!==b.dataset.del));openAmigos()}
});
// Mientras se escribe el código, el nombre que trae se pone solo (se puede cambiar).
let nomTocado=false;
$('amSheetB').addEventListener('input',e=>{
  if(e.target.id==='amCodNom'){nomTocado=!!e.target.value.trim();return}
  if(e.target.id!=='amCodIn')return;$('amCodMsg').textContent='';
  if(!nomTocado){const x=leerCodigo(e.target.value);$('amCodNom').value=x?x.name:''}
});
$('amSheetB').addEventListener('keydown',e=>{if(e.key==='Enter'&&/^amCod(In|Nom)$/.test(e.target.id))agregarCodigo()});
function agregarCodigo(){
  const msg=t=>{$('amCodMsg').textContent=t},v=$('amCodIn').value;
  if(!v.trim()){msg('Escribí el código de tu amigo.');$('amCodIn').focus();return}
  const t=leer(v);if(t&&t.k==='j'){agregarDe(t.id,t.name,t.ext,msg);return} // pegaron el link del carnet
  const x=leerCodigo(v);if(!x){msg('Ese código no está bien. Fijate que tenga las dos partes de letras y números, por ejemplo JUAN-K7Q3X-9M2AB.');return}
  const n=$('amCodNom').value.trim()||x.name;if(!n){msg('Poné el nombre de tu amigo.');$('amCodNom').focus();return}
  agregarDe(x.id,n,null,msg);
}
function agregarDe(id,name,ext,msg){
  const p=me();if(p&&p.id===id){msg('Ese es tu propio código. Poné el de tu amigo.');return}
  const nuevo=addAmigo(id,name,ext);nomTocado=false;toast(nuevo?'Listo, '+name+' está en tus amigos':name+' ya estaba en tus amigos');const de=prev.amSheet;openAmigos();prev.amSheet=de;
}
function copiar(t){
  const ok=()=>toast('Código copiado'),viejo=()=>{const a=document.createElement('textarea');a.value=t;a.style.cssText='position:fixed;opacity:0';document.body.appendChild(a);a.select();let r=false;try{r=document.execCommand('copy')}catch(e){}a.remove();r?ok():toast('No se pudo copiar. Dictalo o mandalo.')};
  try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(ok,viejo);return}}catch(e){}viejo();
}
async function mandarCodigo(){
  const p=me();if(!p)return;const c=codigo(p);
  const txt=`Sumame como amigo en el Marcador de pádel. Mi código es ${c}\n\nEn el Marcador: Amigos → Agregar con código. O abrí este link:\n${carnetUrl(p)}\n`;
  // En la app de Android va como archivo (lo abre con el Marcador); en el navegador, como mensaje.
  if(window.Android){compartirTxt(txt,`amigo-${sinAc(p.name).replace(/[^A-Za-z0-9]/g,'')||'padel'}.txt`);return}
  try{if(navigator.share){await navigator.share({text:txt});return}}catch(e){if(e&&e.name==='AbortError')return}
  copiar(txt);
}
let armed='',armT=0;
const dos=(b,k,txt)=>{if(armed===k&&Date.now()-armT<3000){armed='';return true}armed=k;armT=Date.now();const o=b.textContent;b.textContent=txt;setTimeout(()=>{if(b.isConnected)b.textContent=o},3000);return false};
$('pfSheetB').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.id==='pfFoto'){$('fotoIn').value='';$('fotoIn').click();return}
  if(b.id==='pfFotoX'){if(me())setMe(Object.assign({},me(),{foto:'',ico:''}));fotoNueva='';icoNuevo='';reabrir();return}
  if(b.dataset.ico!=null||b.dataset.col!=null){
    const cur=me()?okIco(me().ico):icoNuevo,[i0,c0]=(cur||'0.0').split('.').map(Number);
    const v=(b.dataset.ico!=null?+b.dataset.ico:i0)+'.'+(b.dataset.col!=null?+b.dataset.col:(cur?c0:0));
    if(me())setMe(Object.assign({},me(),{ico:v,foto:''}));else{icoNuevo=v;fotoNueva=''}
    reabrir();return}
  if(b.id==='pfSave'){const o={nombre:$('pfNom').value,apellido:$('pfApe').value,apodo:$('pfApo').value};if(!o.nombre.trim()){toast('Poné tu nombre');$('pfNom').focus();return}
    const viejo=me();if(!viejo){o.foto=fotoNueva;o.ico=icoNuevo}const p=setMe(o);fotoNueva='';icoNuevo='';
    // Si ya estaba en el partido con su perfil, se actualiza el nombre.
    const c=M().S.cfg;if(viejo&&c.pids)c.pids.forEach((q,t)=>q.forEach((id,k)=>{if(id===p.id)c.players[t][k]=p.name}));if(viejo)M().setSlots(c.players,c.pids);
    toast(viejo?'Datos guardados':'Listo, ya tenés tu carnet');syncAj();openPerfil();return}
  if(b.id==='pfMe'){openMe();return}
  if(b.id==='pfAm'){openAmigos();return}
  if(b.id==='pfScan'){scanGeneral();return}
  if(b.id==='pfRx'){pedirArchivo();return}
  if(b.id==='pfYo'){const box=$('pfYoQr');box.hidden=!box.hidden;if(!box.hidden)needQR().then(()=>{box.replaceChildren(qrCanvas(`${BASE}#y=${me().id}.${qrNom(me())}`,720));box.insertAdjacentHTML('beforeend','<p class="hint">Este código es solo para tus dispositivos: quien lo escanee queda con tu perfil. Para que te agreguen a un partido, usá el carnet de arriba.</p>')}).catch(()=>toast('No se pudo armar el código'));return}
  if(b.id==='pfBk'){respaldoOut();return}
  if(b.id==='pfMandar'){mandarCodigo();return}
  if(b.id==='pfCopiar'){copiar(codigo(me()));return}
});
$('pfSheetB').addEventListener('keydown',e=>{if(e.key==='Enter'&&/^pf(Nom|Ape|Apo)$/.test(e.target.id))$('pfSave').click()});
// Foto de perfil: se recorta cuadrada y se achica (unos pocos KB) para guardarla en el teléfono.
let fotoNueva='';
const ava=(f,n,ic)=>{if(f)return`<img src="${f}" alt="">`;const m=okIco(ic);if(m){const[i,c]=m.split('.').map(Number);return`<i class="ico" style="background:${ICOL[c]}">${ICOS[i]}</i>`}return`<span>${esc((n||'?').trim().charAt(0).toUpperCase()||'?')}</span>`};
const avaP=x=>ava(okFoto(x.foto),x.name,x.ico);
let icoNuevo='';
function achicar(file){return new Promise((ok,ko)=>{const u=URL.createObjectURL(file),im=new Image();
  im.onload=()=>{const S=192,k=Math.min(im.naturalWidth,im.naturalHeight),c=document.createElement('canvas');c.width=c.height=S;const x=c.getContext('2d');
    x.drawImage(im,(im.naturalWidth-k)/2,(im.naturalHeight-k)/2,k,k,0,0,S,S);URL.revokeObjectURL(u);ok(c.toDataURL('image/jpeg',.8))};
  im.onerror=()=>{URL.revokeObjectURL(u);ko()};im.src=u})}
document.body.insertAdjacentHTML('beforeend','<input type="file" id="fotoIn" accept="image/*" hidden>');
$('fotoIn').addEventListener('change',async e=>{const f=e.target.files&&e.target.files[0];if(!f)return;
  let d='';try{d=await achicar(f)}catch(x){toast('No se pudo abrir esa imagen');return}
  if(me())setMe(Object.assign({},me(),{foto:d,ico:''}));else{fotoNueva=d;icoNuevo=''}
  reabrir();toast('Foto lista')});
// Redibuja Mi perfil sin perder lo que ya estaba escrito ni el lugar de la pantalla.
function reabrir(){const keep=['pfNom','pfApe','pfApo'].map(i=>$(i)&&$(i).value),y=$('pfSheetB').scrollTop;openPerfil();['pfNom','pfApe','pfApo'].forEach((i,k)=>{if($(i)&&keep[k]!=null)$(i).value=keep[k]});$('pfSheetB').scrollTop=y}

// ---------- Pasar el partido: QR (uno o varios) y archivo ----------
let qL=[],qI=0,qT=0,qAuto=true,qRec=null,qData='',qKey='';
async function openPass(r){
  if(!r||!(r.log||[]).length){toast('Todavía no hay puntos para pasar');return}
  qRec=r;clearInterval(qT);
  abrir('qrSheet',`<div class="card"><div class="qrw"><p class="hint">${esc(r.cfg.names[0])} vs ${esc(r.cfg.names[1])} · ${esc(ST().scoreTxt(r,' '))}</p><div id="qBox" class="qrw"><p class="hint">Preparando el código…</p></div><div class="qpg" id="qPg" hidden><button class="b" id="qPrev" aria-label="Anterior">◀</button><span id="qN"></span><button class="b" id="qNext" aria-label="Siguiente">▶</button></div></div>
    <p class="hint">Cada jugador abre el Marcador en su teléfono, va a Ajustes → Recibir partido → Escanear y apunta a la pantalla. Si no tiene la app, con la cámara del teléfono también anda: se abre el marcador en el navegador y guarda el partido ahí.</p></div>
    <section class="grp"><h3>Si alguien ya se fue</h3><div class="card"><button class="b y" id="qFile">Mandar como archivo (WhatsApp)</button><p class="hint">Le llega un archivo: lo abre con el Marcador, o desde Recibir partido → Abrir archivo. Adentro también va un link que abre el marcador.</p></div></section>`);
  try{await needQR();qData=await encode(r)}catch(e){$('qBox').innerHTML='<p class="hint">No se pudo armar el código. Probá con “Mandar como archivo”.</p>';return}
  qKey=rid(5);qL=trozos(qData,qKey);qI=0;qAuto=true;dibQ();
  if(qL.length>1)qT=setInterval(()=>{if($('qrSheet').hidden){clearInterval(qT);return}if(qAuto){qI=(qI+1)%qL.length;dibQ()}},1500);
}
function dibQ(){
  const box=$('qBox');if(!box)return;
  box.replaceChildren(qrCanvas(qL[qI],900));
  $('qPg').hidden=qL.length<2;$('qN').textContent=`Código ${qI+1} de ${qL.length}`+(qAuto?' · pasan solos':'');
}
$('qrSheetB').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.id==='qPrev'||b.id==='qNext'){qAuto=false;qI=(qI+(b.id==='qNext'?1:qL.length-1))%qL.length;dibQ();return}
  if(b.id==='qFile')mandarArchivo();
});
const fch=t=>{const d=new Date(t),z=v=>String(v).padStart(2,'0');return`${d.getFullYear()}-${z(d.getMonth()+1)}-${z(d.getDate())}`};
async function mandarArchivo(){
  const r=qRec;if(!r)return;
  if(!qData)try{qData=await encode(r)}catch(e){toast('No se pudo armar el archivo');return}
  const txt=`Partido de pádel: ${r.cfg.names[0]} vs ${r.cfg.names[1]} (${ST().scoreTxt(r,' ')})\n\nPara guardarlo: abrí este archivo con el Marcador de pádel, o en el Marcador andá a Ajustes → Recibir partido → Abrir archivo. Si no tenés la app, tocá este link y se abre en el navegador:\n\n${linkP(1,1,qKey||rid(5),qData)}\n`;
  compartirTxt(txt,`partido-padel-${fch(r.t0)}.txt`);
}
async function compartirTxt(txt,name){
  if(window.Android){
    if(typeof Android.shareFile==='function'){try{Android.shareFile(txt,name)}catch(e){toast('No se pudo compartir')}}
    else toast('Para mandar el archivo hace falta la app nueva (0.2.6). Mientras, pasalo con el código QR.');
    return;
  }
  const f=new File([txt],name,{type:'text/plain'});
  try{if(matchMedia('(pointer:coarse)').matches&&navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:name});return}}catch(e){if(e&&e.name==='AbortError')return}
  const u=URL.createObjectURL(f),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);toast('Archivo descargado');
}

// ---------- Escanear (cámara) ----------
let stream=null,scT=0,scCb=null,det=null,ultimo='',ocupado=false;
const cv=document.createElement('canvas');let cx=null;
const scanMsg=t=>{const e=$('scMsg');if(e)e.textContent=t};
async function openScan(titulo,cb){
  scCb=cb;ultimo='';$('scSheetT').textContent=titulo||'Escanear código';
  abrir('scSheet',`<div class="scw"><video id="scVid" muted playsinline autoplay></video><i></i></div><p class="scm" id="scMsg">Abriendo la cámara…</p>
    <section class="grp end"><button class="b" id="scFile">Abrir archivo en lugar de escanear</button></section>`);
  if(!appNueva()){scanMsg('Para usar la cámara hace falta la app nueva (0.2.6). Se baja desde Ajustes, abajo de todo. Mientras, abrí el marcador en Chrome.');return}
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){scanMsg('Este navegador no deja usar la cámara. Probá con Chrome, o recibí el partido como archivo.');return}
  try{await needQR()}catch(e){scanMsg('No se pudo cargar el lector. Abrí la app con internet una vez para que lo guarde.');return}
  try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}},audio:false})}
  catch(e){scanMsg('No hay permiso para usar la cámara. Dalo desde los permisos de la app o del navegador y volvé a probar.');return}
  if($('scSheet').hidden){parar();return}
  const v=$('scVid');v.srcObject=stream;try{await v.play()}catch(e){}
  det=null;if('BarcodeDetector' in window)try{det=new BarcodeDetector({formats:['qr_code']})}catch(e){det=null}
  scanMsg('Apuntá al código. Si son varios, dejá la cámara quieta: se leen solos.');loop();
}
function loop(){
  clearTimeout(scT);if(!stream)return;
  scT=setTimeout(async()=>{
    const v=$('scVid');let txt=null;
    if(v&&v.readyState>=2&&!ocupado){ocupado=true;
      try{
        if(det){const r=await det.detect(v);if(r&&r[0])txt=r[0].rawValue}
        else{const w=v.videoWidth,h=v.videoHeight,k=Math.min(1,960/Math.max(w,h));cv.width=Math.round(w*k);cv.height=Math.round(h*k);cx=cx||cv.getContext('2d',{willReadFrequently:true});
          cx.drawImage(v,0,0,cv.width,cv.height);const q=jsQR(cx.getImageData(0,0,cv.width,cv.height).data,cv.width,cv.height,{inversionAttempts:'attemptBoth'});if(q)txt=q.data}
      }catch(e){det=null}
      ocupado=false;
      if(txt&&txt!==ultimo){ultimo=txt;try{navigator.vibrate&&navigator.vibrate(30)}catch(e){}
        let r=false;try{r=await scCb(txt)}catch(e){r=false}
        if(r===true){parar();if(!$('scSheet').hidden)$('scSheet').hidden=true;return}}
    }
    loop();
  },det?150:90);
}
function parar(){clearTimeout(scT);if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}const v=$('scVid');if(v)v.srcObject=null}
// Al cerrar la hoja (flecha, botón atrás de Android) se apaga la cámara.
new MutationObserver(()=>{if($('scSheet').hidden)parar()}).observe($('scSheet'),{attributes:true,attributeFilter:['hidden']});
$('scSheetB').addEventListener('click',e=>{if(e.target.id==='scFile'){$('scSheet').hidden=true;pedirArchivo()}});
// Escáner general: carnet (agrega amigo) o partido (uno o varios códigos).
function scanGeneral(){openScan('Escanear código',async txt=>{
  const x=leer(txt);
  if(!x){scanMsg('Ese código no es del Marcador. Probá con otro.');return false}
  if(x.k==='j'){const nuevo=addAmigo(x.id,x.name,x.ext);toast(nuevo?'Listo, '+x.name+' está en tus amigos':x.name+' ya estaba en tus amigos');return true}
  if(x.k==='y'){setTimeout(()=>pedirAdoptar(x),0);return true}
  if(x.k==='r'){setTimeout(()=>respaldoIn(x.d),0);return true}
  const g=parte(x);
  if(!g.all){scanMsg(`Leído ${g.have} de ${g.n}. Faltan: ${g.faltan.join(', ')}. Dejá la cámara apuntando.`);return false}
  return await recibir(g.all);
})}

// ---------- Recibir un partido ----------
async function recibir(data){
  let r;
  try{r=await decode(data)}catch(e){
    const m=e&&e.message==='viejo'?'Este navegador es viejo para leer el partido. Actualizá Chrome y volvé a probar.':'No se pudo leer el partido. Probá de nuevo.';
    if(!$('scSheet').hidden)scanMsg(m);else toast(m);return false}
  setTimeout(()=>openImport(r),0);return true;
}
async function recibirTexto(t,origen){
  const x=leer(t);
  if(!x){toast(origen==='archivo'?'Ese archivo no tiene un partido del Marcador':'Ese link no es del Marcador');return}
  if(x.k==='j'){const nuevo=addAmigo(x.id,x.name,x.ext);toast(nuevo?'Listo, '+x.name+' está en tus amigos':x.name+' ya estaba en tus amigos');return}
  if(x.k==='y'){pedirAdoptar(x);return}
  if(x.k==='r'){respaldoIn(x.d);return}
  const g=parte(x);
  if(g.all){await recibir(g.all);return}
  // Llegó solo uno de varios códigos (escaneado con la cámara del teléfono): se siguen leyendo acá.
  scanGeneral();scanMsg(`Leído ${g.have} de ${g.n}. Apuntá a la pantalla del que anotó para leer los que faltan.`);
}
let imR=null,imSel=null;
function quienSoy(r,p){
  if(!p)return null;
  const pi=r.cfg.pids||[];for(let t=0;t<2;t++)for(let k=0;k<2;k++)if(pi[t]&&pi[t][k]===p.id)return[t,k];
  if(Array.isArray(r.me))return r.me;
  if(r.me===false)return null;
  let f=null,c=0;const n=low(p.name);
  r.cfg.players.forEach((q,t)=>q.forEach((v,k)=>{if(n&&low(v)===n){f=[t,k];c++}}));
  return c===1?f:null;
}
function openImport(r){
  imR=r;const p=me(),ya=ST().histR().find(x=>x.id===r.id);
  imSel=quienSoy(ya||r,p);if(!imSel&&ya&&ya.me===false)imSel='no';
  drawImport(!!ya);
}
function drawImport(ya){
  const r=imR,p=me(),pl=r.cfg.players;
  abrir('imSheet',`<div class="card hit" style="cursor:default"><span class="hd">${esc(ST().fechaR(r))}${r.win==null?'<em>Sin terminar</em>':''}${ya?'<em class="rc">Ya lo tenías</em>':''}</span>${[0,1].map(t=>`<span class="hr ${r.win===t?'w':''}"><i class="dot t${t}"></i><span>${esc(r.cfg.names[t])}</span>${r.sets.map(x=>`<b>${x.sup?x.t[t]:x.g[t]}</b>`).join('')}</span>`).join('')}</div>
    <section class="grp"><h3>¿Cuál sos vos?</h3><div class="card"><div class="who4">${[0,1].map(t=>[0,1].map(k=>`<button data-t="${t}" data-k="${k}" class="${Array.isArray(imSel)&&imSel[0]===t&&imSel[1]===k?'on':''}" ${pl[t][k]?'':'disabled'}>${esc(pl[t][k]||'Sin nombre')}<small>Pareja ${t+1}</small></button>`).join('')).join('')}<button class="no ${imSel==='no'?'on':''}" data-no>No jugué, lo guardo igual</button></div>
    ${p?'':'<p class="hint">Todavía no pusiste tu nombre: queda el del lugar que elijas, y desde ahí se arma tu perfil.</p>'}</div></section>
    <section class="grp end"><button class="b y" id="imOk">Guardar en mi historial</button></section>`);
  paint();
}
function paint(){const el=$('imSheet');[0,1].forEach(t=>el.style.setProperty('--c'+t,(imR.cfg.col&&imR.cfg.col[t])||['#ff8a3d','#45d4ff'][t]))}
$('imSheetB').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.t!=null){imSel=[+b.dataset.t,+b.dataset.k];document.querySelectorAll('#imSheet .who4 button').forEach(x=>x.classList.toggle('on',x===b));return}
  if(b.hasAttribute('data-no')){imSel='no';document.querySelectorAll('#imSheet .who4 button').forEach(x=>x.classList.toggle('on',x===b));return}
  if(b.id!=='imOk')return;
  if(!imSel){toast('Elegí cuál sos, o “No jugué”');return}
  let p=me();const a=ST().hist(),k=a.findIndex(x=>x.id===imR.id);
  // Si ya lo tenía pero llega más completo (antes sin terminar, ahora terminado, o con más puntos), se queda con el nuevo.
  const mas=(n,v)=>(n.win!=null&&v.win==null)||(n.win!=null)===(v.win!=null)&&(n.log||[]).length>(v.log||[]).length;
  const r=k<0?Object.assign(imR,{imp:Date.now()}):mas(imR,a[k])?Object.assign(imR,{imp:a[k].imp||Date.now(),me:a[k].me,cfg:Object.assign(imR.cfg,{pids:imR.cfg.pids.map((q,t)=>q.map((v,j)=>v||((a[k].cfg.pids||[])[t]||[])[j]||null))})}):a[k];
  if(imSel==='no')r.me=false;
  else{
    const[t,j]=imSel;if(!p)p=setMe(r.cfg.players[t][j]);
    r.me=[t,j];r.cfg.pids=r.cfg.pids||[[null,null],[null,null]];
    if(!r.cfg.pids[t][j])r.cfg.pids[t][j]=p.id;
  }
  // Los demás jugadores con perfil pasan a la lista de amigos.
  let nuevos=0;r.cfg.pids.forEach((q,t)=>q.forEach((id,j)=>{if(id&&r.cfg.players[t][j]&&addAmigo(id,r.cfg.players[t][j]))nuevos++}));
  if(k>=0)a[k]=r;else{a.push(r);a.sort((x,y)=>(y.t0||0)-(x.t0||0))}
  if(!ST().putHist(a)){toast('No hay lugar en el teléfono para guardar el partido');return}
  syncAj();toast('Partido guardado'+(nuevos?` · ${nuevos} amigo${nuevos>1?'s':''} nuevo${nuevos>1?'s':''}`:''));
  prev.meSheet=null;$('imSheet').hidden=true;delete prev.imSheet;openMe();
});
function pedirArchivo(){if(window.Android&&!appNueva()){toast('Para abrir archivos hace falta la app nueva (0.2.6)');return}$('rxFile').value='';$('rxFile').click()}
$('rxFile').addEventListener('change',async e=>{const f=e.target.files&&e.target.files[0];if(!f)return;if(f.size>3e6){toast('Ese archivo es muy grande');return}try{await recibirTexto(await f.text(),'archivo')}catch(x){toast('No se pudo leer el archivo')}});

// ---------- El mismo perfil en varios dispositivos ----------
// Quedarse con el perfil de otro dispositivo (mismo id). Los partidos que ya tenía este, pasan al perfil nuevo.
function adoptar(id,name,ext){
  const old=me();
  if(old&&old.id!==id){const a=ST().hist();a.forEach(r=>{(r.cfg.pids||[]).forEach(q=>q.forEach((v,k)=>{if(v===old.id)q[k]=id}))});ST().putHist(a)}
  const e=ext||{};wr(PK,{id,name,nombre:cut(e.nombre,24)||name,apellido:cut(e.apellido,30),apodo:cut(e.apodo),foto:okFoto(e.foto)||(old?old.foto||'':''),ico:okIco(e.ico)||(old?okIco(old.ico):'')});wr(AK,amigos().filter(x=>x.id!==id));
  const c=M().S.cfg;if(old&&c.pids){c.pids.forEach(q=>q.forEach((v,k)=>{if(v===old.id)q[k]=id}));M().setSlots(c.players,c.pids)}
  syncAj();
}
function pedirAdoptar(x){
  const p=me();
  if(p&&p.id===x.id){adoptar(x.id,x.name,x.ext);toast('Perfil actualizado');openPerfil();return}
  if(!p){adoptar(x.id,x.name,x.ext);toast('Listo: este dispositivo ahora es de '+x.name);openPerfil();return}
  abrir('imSheet',`<section class="grp"><h3>Perfil de otro dispositivo</h3><div class="card"><p class="ft">¿Usar el perfil de ${esc(x.name)} en este dispositivo?</p>
    <p class="hint">Hoy acá está el perfil de ${esc(p.name)}. Si son la misma persona, quedan unidos: los partidos de los dos se cuentan juntos en Mis estadísticas. Si es otra persona, mejor agregalo como amigo.</p>
    <div class="two"><button class="b y" id="adSi">Sí, soy yo</button><button class="b" id="adAm">Agregar como amigo</button></div></div></section>`);
  $('adSi').onclick=()=>{adoptar(x.id,x.name,x.ext);toast('Perfil unido');$('imSheet').hidden=true;openPerfil()};
  $('adAm').onclick=()=>{addAmigo(x.id,x.name,x.ext);toast('Listo, '+x.name+' está en tus amigos');$('imSheet').hidden=true};
}
// Copia del historial (también sirve sin perfil): un archivo con todo, para guardar o pasar a otro dispositivo.
async function respaldoOut(){
  const p=me(),a=ST().histR();if(!a.length&&!p){toast('Todavía no hay partidos para copiar');return}
  const o={v:1,yo:p||null,am:amigos(),h:a.map(r=>Object.assign(slim(r),{me:r.me===false?0:Array.isArray(r.me)?r.me:null,imp:r.imp||0}))};
  const j=new TextEncoder().encode(JSON.stringify(o));let d='j'+b64.enc(j);
  if(canZ)try{d='z'+b64.enc(await pipe(j,new CompressionStream('deflate')))}catch(e){}
  const nm=p?p.name.normalize('NFD').replace(/[^A-Za-z0-9]+/g,'-').replace(/^-|-$/g,''):'';
  compartirTxt(`Copia del historial del Marcador de pádel${p?' de '+p.name:''}: ${a.length} partido${a.length===1?'':'s'} (${ST().fecha(Date.now())}).\n\nPara recuperarlo o pasarlo a otro dispositivo: abrí este archivo con el Marcador, o en el Marcador andá a Historial → Recuperar una copia (o Ajustes → Recibir partido → Abrir archivo).\n\n${BASE}#r=${d}\n`,`marcador-historial${nm?'-'+nm:''}-${fch(Date.now())}.txt`);
}
async function respaldoIn(d){
  let o;
  try{if(d[0]==='z'&&!canZ)throw 0;const u=b64.dec(d.slice(1)),j=d[0]==='z'?await pipe(u,new DecompressionStream('deflate')):u;o=JSON.parse(new TextDecoder().decode(j));if(!o||o.v!==1||!Array.isArray(o.h))throw 0}
  catch(e){toast('No se pudo leer el historial');return}
  const yo=o.yo&&okId(o.yo.id)&&o.yo.name?{id:o.yo.id,name:cut(o.yo.name),ext:{nombre:o.yo.nombre,apellido:o.yo.apellido,apodo:o.yo.apodo,foto:o.yo.foto,ico:o.yo.ico}}:null;
  const p=me();
  if(yo&&p&&p.id!==yo.id&&!o.ok){
    abrir('imSheet',`<section class="grp"><h3>Historial de otro dispositivo</h3><div class="card"><p class="ft">Es el historial de ${esc(yo.name)}. ¿Sos vos?</p>
      <p class="hint">Si decís que sí, este dispositivo queda con ese perfil y se suman tus partidos de los dos lados. Si no, se guardan los partidos igual, pero tu perfil no cambia.</p>
      <div class="two"><button class="b y" id="rbSi">Sí, soy yo</button><button class="b" id="rbNo">No, solo los partidos</button></div></div></section>`);
    $('rbSi').onclick=()=>{o.ok=1;respaldoAplicar(o,yo)};$('rbNo').onclick=()=>{o.ok=1;respaldoAplicar(o,null)};return}
  respaldoAplicar(o,yo);
}
function respaldoAplicar(o,yo){
  if(yo)adoptar(yo.id,yo.name,yo.ext);
  (o.am||[]).forEach(x=>x&&addAmigo(x.id,x.name,x));
  const a=ST().hist(),ids=new Map(a.map((r,i)=>[r.id,i]));let nuevos=0;
  o.h.forEach(z=>{let r;try{r=fat(z)}catch(e){return}
    if(Array.isArray(z.me)&&z.me.length===2)r.me=[n01(z.me[0]),n01(z.me[1])];else if(z.me===0)r.me=false;if(z.imp)r.imp=+z.imp||Date.now();
    if(ids.has(r.id)){const i=ids.get(r.id),x=a[i];if(x.me==null&&r.me!=null)x.me=r.me;
      // El de la copia está más completo (terminado, o con más puntos): reemplaza al que había.
      if((r.win!=null&&x.win==null)||((r.win!=null)===(x.win!=null)&&r.log.length>(x.log||[]).length)){if(r.me==null)r.me=x.me;if(!r.imp&&x.imp)r.imp=x.imp;a[i]=r;nuevos++}
      return}
    a.push(r);ids.set(r.id,a.length-1);nuevos++});
  a.sort((x,y)=>(y.t0||0)-(x.t0||0));
  if(!ST().putHist(a)){toast('No hay lugar en el dispositivo para todo el historial');return}
  syncAj();toast(nuevos?`Listo: ${nuevos} partido${nuevos===1?'':'s'} nuevo${nuevos===1?'':'s'}`:'Ya tenías todos esos partidos');
  const enHist=!$('hiSheet').hidden;
  [...document.querySelectorAll('.sheet:not([hidden])')].forEach(x=>x.hidden=true);if(enHist||!me())ST().openHist();else openMe();
}

// ---------- Mis estadísticas ----------
function deAmigo(r,x,p){
  const pi=r.cfg.pids||[];for(let t=0;t<2;t++)for(let k=0;k<2;k++)if(pi[t]&&pi[t][k]===x.id)return[t,k];
  const yo=quienSoy(r,p),n=low(x.name);let f=null,c=0;
  r.cfg.players.forEach((q,t)=>q.forEach((v,k)=>{if(n&&low(v)===n&&!(yo&&yo[0]===t&&yo[1]===k)&&!(pi[t]&&pi[t][k])){f=[t,k];c++}}));
  return c===1?f:null;
}
function partidosDe(x){const p=me();return ST().histR().map(r=>{const w=deAmigo(r,x,p);return w?{r,t:w[0],k:w[1]}:null}).filter(Boolean)}
// Lo que jugó un amigo conmigo: de compañeros y de rivales (solo partidos terminados).
function conmigo(L){const p=me(),o={jp:0,jg:0,cp:0,cg:0};L.forEach(({r,t,k})=>{if(r.win==null)return;const y=quienSoy(r,p);if(!y||(y[0]===t&&y[1]===k))return;
  if(y[0]===t){o.jp++;if(r.win===t)o.jg++}else{o.cp++;if(r.win===y[0])o.cg++}});return o}
function misPartidos(){const p=me();if(!p)return[];return ST().histR().map(r=>{const w=quienSoy(r,p);return w?{r,t:w[0],k:w[1]}:null}).filter(Boolean)}
function sumar(L){
  const A={pj:0,pg:0,sin:0,sets:[0,0],gw:[0,0],pts:[0,0],srvP:0,srvW:0,sg:0,sgW:0,tbP:0,tbW:0,dP:0,dW:0,bpP:0,bpW:0,bsP:0,bsW:0,brk:0,marks:0,win:0,ue:0,fP:0,f1:0,df:0,res:[],comp:{},riv:{}};
  const per=(o,r,t,k,gano)=>{const n=(r.cfg.players[t]||[])[k];if(!n)return;const id=((r.cfg.pids||[])[t]||[])[k],key=id?'i:'+id:'n:'+low(n);const x=o[key]||(o[key]={n,pj:0,pg:0});x.pj++;if(gano)x.pg++};
  L.forEach(({r,t,k})=>{
    const s1=M().solo(r.cfg),s=ST().calc(r),P=s.P[t][s1?0:k],u=1-t;
    if(r.win==null)A.sin++;else{A.pj++;const g=r.win===t;if(g)A.pg++;A.res.push(g);if(!s1)per(A.comp,r,t,1-k,g);per(A.riv,r,u,0,g);per(A.riv,r,u,1,g)}
    r.sets.forEach(x=>A.sets[x.w===t?0:1]++);
    A.gw[0]+=s.gw[t];A.gw[1]+=s.gw[u];A.pts[0]+=s.pts[t];A.pts[1]+=s.pts[u];
    A.srvP+=P.srvP;A.srvW+=P.srvW;A.sg+=P.sg;A.sgW+=P.sgW;
    A.tbP+=s.tbP;A.tbW+=s.tbW[t];A.dP+=s.dP;A.dW+=s.dW[t];
    A.bpP+=s.bpP[t];A.bpW+=s.bpW[t];A.bsP+=s.bpP[u];A.bsW+=s.bpP[u]-s.bpW[u];A.brk+=s.brk[t];
    if(s.marks){A.marks++;A.win+=P.win;A.ue+=P.ue}
    if(P.fP){A.fP+=P.fP;A.f1+=P.f1;A.df+=P.df}
  });
  return A;
}
const fr=(w,p)=>p?`${w}/${p}`:'–';
const kp=(v,l)=>`<div><b>${v}</b><span>${l}</span></div>`;
const fila=(l,w,p,extra)=>`<div class="pr"><b>${p?pct(w,p)+'%':'–'}</b><span>${l}${p?` <small>${fr(w,p)}</small>`:''}${extra||''}</span></div>`;
function tabla(o,tit){const v=Object.values(o).sort((a,b)=>b.pj-a.pj||b.pg-a.pg);if(!v.length)return'';
  return`<section class="grp"><h3>${tit}</h3><div class="card tw"><table class="pt"><thead><tr><th>Jugador</th><th>Jugados</th><th>Ganados</th><th>%</th></tr></thead><tbody>${v.map(x=>`<tr><td>${esc(x.n)}</td><td>${x.pj}</td><td>${x.pg}</td><td>${pct(x.pg,x.pj)}%</td></tr>`).join('')}</tbody></table></div></section>`}
function openMe(){statsDe(null)}
function openAmigo(id){const x=amigos().find(a=>a.id===id);if(x)statsDe(x)}
function statsDe(am){
  meAm=am;$('meSheetT').textContent=am?am.name:'Mis estadísticas';const p=am||me();
  if(!am&&!p){abrir('meSheet',`<section class="grp"><h3>Primero, tu perfil</h3><div class="card"><button class="b y" id="meSave">Crear mi perfil</button><p class="hint">Así la app sabe cuál sos en cada partido y suma tus números, juegues con quien juegues.</p></div></section>`);return}
  const L=am?partidosDe(am):misPartidos(),A=sumar(L),T=(y,e)=>am?e:y;
  let h=`<div class="card sum2"><div class="mh"><div class="ava">${avaP(p)}</div><div class="snm"><div class="sn w">${esc(p.name)}</div>${completo(p)&&completo(p)!==p.name?`<p class="meta">${esc(completo(p))}</p>`:''}<p class="meta">${L.length} partido${L.length===1?'':'s'}${A.sin?` (${A.sin} sin terminar)`:''} ${am?'':` · ${amigos().length} amigo${amigos().length===1?'':'s'}`}</p></div></div>${am?'':'<button class="b" id="meCarnet" style="border-radius:999px;min-height:42px">Mi carnet</button>'}</div>`;
  if(am&&me()&&L.length){const c=conmigo(L);h+=`<section class="grp"><h3>Con vos</h3><div class="card"><div class="kp">${kp(c.jp?c.jg+' de '+c.jp:'–','Ganados juntos')}${kp(c.cp?(c.cp-c.cg)+' de '+c.cp:'–','Te ganó en contra')}</div></div></section>`}
  if(!L.length&&am){h+=`<p class="hint">Todavía no hay partidos de ${esc(am.name)} en este teléfono. Se cuentan los que anotes con su nombre o su carnet en la cancha, y los que te pasen.</p>`;abrir('meSheet',h);return}
  if(!L.length){h+=`<p class="hint">Todavía no hay partidos tuyos. Aparecen los que anotes en este teléfono con tu nombre en la cancha, y los que te pasen con el código QR o por archivo.</p>
    <section class="grp end"><div class="two"><button class="b y" id="meScan">Escanear un partido</button><button class="b" id="meFile">Abrir archivo</button></div></section>`;abrir('meSheet',h);return}
  h+=`<section class="grp"><h3>Resultados</h3><div class="card"><div class="kp">${kp(A.pj,'Jugados')}${kp(A.pg,'Ganados')}${kp(A.pj-A.pg,'Perdidos')}${kp(A.pj?pct(A.pg,A.pj)+'%':'–','De victorias')}</div>
    ${A.res.length?`<div><span class="hint">Últimos partidos (el más nuevo a la derecha)</span><div class="rach">${A.res.slice(0,12).reverse().map(g=>`<i class="${g?'':'l'}">${g?'G':'P'}</i>`).join('')}</div></div>`:''}</div></section>`;
  h+='<div class="sg2">';
  h+=`<section class="grp"><h3>${T('Tu saque','Su saque')}</h3><div class="card pc">${fila('Juegos de saque ganados',A.sgW,A.sg)}${fila(T('Puntos ganados con tu saque','Puntos ganados con su saque'),A.srvW,A.srvP)}${A.fP?fila('Primeros saques adentro',A.f1,A.fP,` · ${A.df} doble${A.df===1?'':'s'} falta${A.df===1?'':'s'}`):''}<p class="hint">Cuenta solo los juegos en los que ${T('sacaste vos','sacó')}.</p></div></section>`;
  h+=`<section class="grp"><h3>${L.every(x=>M().solo(x.r.cfg))?T('En tus partidos','En sus partidos'):L.some(x=>M().solo(x.r.cfg))?T('Con tu pareja o solo','Con su pareja o solo'):T('Con tu pareja de ese día','Con su pareja de ese día')}</h3><div class="card pc">${fila('Sets ganados',A.sets[0],A.sets[0]+A.sets[1])}${fila('Juegos ganados',A.gw[0],A.gw[0]+A.gw[1])}${fila('Puntos ganados',A.pts[0],A.pts[0]+A.pts[1])}${fila('Break points convertidos',A.bpW,A.bpP,` · ${A.brk} quiebre${A.brk===1?'':'s'}`)}${fila('Break points salvados',A.bsW,A.bsP)}</div></section>`;
  h+=`<section class="grp"><h3>Bajo presión</h3><div class="card pc">${fila('Tie-breaks ganados',A.tbW,A.tbP)}${fila('Puntos de oro y star points ganados',A.dW,A.dP)}</div></section>`;
  if(A.marks)h+=`<section class="grp"><h3>Con anotador</h3><div class="card pc"><div class="pr"><b>${A.win}</b><span>Winners</span></div><div class="pr"><b>${A.ue}</b><span>Errores no forzados</span></div><p class="hint">De ${A.marks} partido${A.marks===1?'':'s'} con la opción “Hay un anotador”.</p></div></section>`;
  h+='</div>';
  h+=tabla(A.comp,'Con cada compañero')+tabla(A.riv,'Contra cada rival');
  h+=`<section class="grp"><h3>${T('Mis partidos','Sus partidos')} (${L.length})</h3><div class="hl">${L.map(({r,t},i)=>`<button class="hit" data-i="${i}"><span class="hd">${esc(ST().fechaR(r))}${r.win==null?'<em>Sin terminar</em>':r.win===t?'<em class="rc">Ganado</em>':'<em>Perdido</em>'}</span>${[t,1-t].map(q=>`<span class="hr ${r.win===q?'w':''}"><span>${esc(r.cfg.names[q])}</span>${r.sets.map(x=>`<b>${x.sup?x.t[q]:x.g[q]}</b>`).join('')}</span>`).join('')}</button>`).join('')}</div></section>`;
  h+=`<section class="grp end">${am?'':'<div class="two"><button class="b" id="meScan">Escanear un partido</button><button class="b" id="meFile">Abrir archivo</button></div>'}<p class="hint">Se cuentan los partidos de este teléfono donde ${T('estás vos','jugó '+esc(p.name))}. Ganados y perdidos, solo los terminados.</p></section>`;
  abrir('meSheet',h);meL=L;
}
let meL=[],meAm=null;
$('meSheetB').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.id==='meSave'){openPerfil();return}
  if(b.id==='meCarnet'){openPerfil();return}
  if(b.id==='meScan'){scanGeneral();return}
  if(b.id==='meFile'){pedirArchivo();return}
  if(b.classList.contains('hit')){const x=meL[+b.dataset.i];if(x){$('meSheet').hidden=true;ST().openStats(x.r,true,meAm?(a=>()=>statsDe(a))(meAm):openMe)}}
});

// ---------- Botones en Ajustes, al terminar y en Estadísticas ----------
function syncAj(){try{if(window.Inicio&&!$('home').hidden)window.Inicio.draw()}catch(e){}}
$('jgOpen').onclick=openJug;
$('open').addEventListener('click',syncAj);
$('dPass').onclick=()=>openPass(ST().recNow());
const acts=document.querySelector('#stSheet .acts');
if(acts){acts.insertAdjacentHTML('afterbegin',`<button class="ib" id="stPass" aria-label="Pasar a los jugadores" title="Pasar a los jugadores">${IC.pass}</button>`);$('stPass').onclick=()=>openPass(ST().cur)}

// ---------- Lo que llega de afuera: link con #, archivo abierto con la app ----------
function revisar(){
  const h=location.hash;
  if(/^#[pjyr]=/.test(h)){try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}setTimeout(()=>recibirTexto(h,'link'),400)}
  if(window.Android&&typeof Android.pendingImport==='function'){let t='';try{t=Android.pendingImport()}catch(e){}if(t)setTimeout(()=>recibirTexto(t,'archivo'),400)}
}
window.revisarRecibido=revisar;
addEventListener('hashchange',revisar);
if(document.readyState==='complete')revisar();else addEventListener('load',revisar);

// Para la pantalla de inicio: tu perfil, tus números y los íconos de cada jugador.
function resumen(){const p=me(),L=p?misPartidos():[],A=sumar(L);let racha=0;for(const g of A.res){if(!g)break;racha++}
  // Racha actual con signo (+3 = tres ganados seguidos, -2 = dos perdidos), la mejor racha y el compañero de más partidos.
  let rs=0;for(const g of A.res){if(rs===0)rs=g?1:-1;else if((rs>0)===g)rs+=g?1:-1;else break}
  let mejor=0,c=0;for(const g of A.res){c=g?c+1:0;if(c>mejor)mejor=c}
  const comp=Object.values(A.comp).sort((a,b)=>b.pj-a.pj||b.pg-a.pg)[0]||null;
  return{p,amigos:amigos().length,pj:A.pj,pg:A.pg,res:A.res,racha,rs,mejor,sets:A.sets,comp}}
// Importar planilla: se carga recién cuando se usa (planilla.js).
let plP=null;
function planilla(){(plP||(plP=new Promise((ok,ko)=>{const s=document.createElement('script');s.src='planilla.js';s.onload=ok;s.onerror=()=>{plP=null;ko()};document.head.appendChild(s)})))
  .then(()=>window.Planilla.open(),()=>toast('No se pudo abrir. Probá con internet.'))}
function avaDe(id){if(!id)return null;const p=me();if(p&&p.id===id)return avaP(p);const a=amigos().find(x=>x.id===id);return a?avaP(a):null}
window.Jug={resumen,planilla,abrir,me,setMe,amigos,appNueva,copia:respaldoOut,recuperar:pedirArchivo,avaDe,ava:avaP,yo:r=>quienSoy(r,me()),afterNew:()=>{if(me()||amigos().length)openJug()},openJug,openMe,openPerfil,openAmigos,openAmigo,openPass,encode,decode,leer,trozos,parte,_slim:slim,_fat:fat};
})();
