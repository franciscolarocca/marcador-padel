// ===== Importar planilla: partidos de antes (Excel, CSV o pegados) al historial =====
// Se carga recién al tocar Historial → Importar planilla. Todo se lee en el dispositivo, sin librerías ni servidores.
// Cada partido queda con man (1 = con hora, 2 = solo el día, 3 = sin fecha), log vacío y, si está, el resultado de los sets.
(function(){
const $=id=>document.getElementById(id);
const M=()=>window.MP,ST=()=>window.Stats,J=()=>window.Jug;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nor=v=>String(v==null?'':v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();

// ---------- Leer el archivo: siempre termina en hojas [{n, f:[[celda,…],…]}] con las celdas como texto o número ----------
function deTexto(t){
  t=t.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n');
  // Separador: el que más aparece fuera de comillas en las primeras líneas (tab gana si hay: es lo que se copia de una planilla).
  const m=t.split('\n').slice(0,20).join('\n').replace(/"[^"]*"/g,''),c=s=>m.split(s).length-1;
  const sep=c('\t')?'\t':c(';')?';':',';
  const F=[];let f=[],v='',q=false;
  for(let i=0;i<t.length;i++){const x=t[i];
    if(q){if(x==='"'){if(t[i+1]==='"'){v+='"';i++}else q=false}else v+=x}
    else if(x==='"'&&!v)q=true;
    else if(x===sep){f.push(v.trim());v=''}
    else if(x==='\n'){f.push(v.trim());F.push(f);f=[];v=''}
    else v+=x}
  f.push(v.trim());F.push(f);
  return[{n:'',f:F}];
}
const aviso=t=>Object.assign(new Error(t),{aviso:t});
async function inflar(u){
  let d;try{d=new DecompressionStream('deflate-raw')}catch(e){throw aviso('Este navegador es viejo para leer Excel. Copiá las celdas y pegalas acá abajo.')}
  return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(d)).arrayBuffer());
}
// Un .xlsx es un zip con XML adentro: se lee el índice del final y se abre cada parte.
async function deXlsx(u){
  const d=new DataView(u.buffer,u.byteOffset,u.byteLength),dec=new TextDecoder();
  let e=u.length-22;while(e>=0&&d.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw new Error('zip');
  const Z={};let p=d.getUint32(e+16,true);
  for(let i=d.getUint16(e+10,true);i>0&&d.getUint32(p,true)===0x02014b50;i--){
    const nl=d.getUint16(p+28,true);Z[dec.decode(u.subarray(p+46,p+46+nl))]={m:d.getUint16(p+10,true),s:d.getUint32(p+20,true),o:d.getUint32(p+42,true)};
    p+=46+nl+d.getUint16(p+30,true)+d.getUint16(p+32,true)}
  const xml=async n=>{const x=Z[n];if(!x)return null;const a=x.o+30+d.getUint16(x.o+26,true)+d.getUint16(x.o+28,true),b=u.subarray(a,a+x.s);
    return new DOMParser().parseFromString(dec.decode(x.m?await inflar(b):b),'application/xml')};
  const T=(n,t)=>n?[...n.getElementsByTagNameNS('*',t)]:[];
  // Texto de una celda, sin la guía fonética (rPh).
  const txt=n=>T(n,'t').filter(x=>x.parentNode.localName!=='rPh').map(x=>x.textContent).join('');
  const wb=await xml('xl/workbook.xml');if(!wb)throw new Error('xlsx');
  const SS=T(await xml('xl/sharedStrings.xml'),'si').map(txt),R={};
  T(await xml('xl/_rels/workbook.xml.rels'),'Relationship').forEach(r=>{const t=r.getAttribute('Target');R[r.getAttribute('Id')]=t[0]==='/'?t.slice(1):'xl/'+t});
  const d04=T(wb,'workbookPr').some(x=>/^(1|true)$/.test(x.getAttribute('date1904')||'')),out=[];
  for(const h of T(wb,'sheet')){
    const x=await xml(R[h.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id')||h.getAttribute('r:id')]);if(!x)continue;
    const F=[];
    T(x,'row').forEach(r=>{const i=+r.getAttribute('r')-1,f=[];
      T(r,'c').forEach(c=>{const ref=(c.getAttribute('r')||'').replace(/\d/g,''),k=ref?[...ref].reduce((a,l)=>a*26+l.charCodeAt(0)-64,0)-1:f.length;if(k>200)return;
        const t=c.getAttribute('t'),v=(T(c,'v')[0]||{}).textContent;
        f[k]=t==='s'?(SS[+v]||'').trim():t==='inlineStr'?txt(c).trim():v==null||t==='e'?'':t==='str'||t==='b'||t==='d'?v.trim():+v});
      F[i>=0?i:F.length]=f});
    out.push({n:h.getAttribute('name')||'',f:Array.from(F,f=>Array.from(f||[],v=>v==null?'':v)),d04});
  }
  return out;
}
async function deArchivo(f){
  if(f.size>8e6)throw aviso('Ese archivo es muy grande');
  const u=new Uint8Array(await f.arrayBuffer());
  if(u[0]===0x50&&u[1]===0x4b)return deXlsx(u);
  if(u[0]===0xd0&&u[1]===0xcf)throw aviso('Es un Excel viejo (.xls). Guardalo como .xlsx, o copiá las celdas y pegalas acá.');
  let t;try{t=new TextDecoder('utf-8',{fatal:true}).decode(u)}catch(e){t=new TextDecoder('windows-1252').decode(u)}
  if(t.includes('\0'))throw aviso('Ese archivo no es una planilla');
  return deTexto(t);
}

// ---------- Entender cada celda ----------
const MES=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'],MEN={jan:0,apr:3,aug:7,set:8,dec:11};
const serial=v=>typeof v==='number'?v:/^\d{5}([.,]\d+)?$/.test(v)?+v.replace(',','.'):NaN;
// Fecha → {y,m,d,h,mi} (h null si no hay hora) o null. md: la columna viene como mes/día.
function leerFecha(v,md,d04,an){
  const n=serial(v);
  if(n>20000&&n<80000){const t=new Date(Math.round(((d04?n+1462:n)-25569)*1440)*60000),c=n%1>0;return{y:t.getUTCFullYear(),m:t.getUTCMonth(),d:t.getUTCDate(),h:c?t.getUTCHours():null,mi:t.getUTCMinutes()}}
  const s=nor(v);if(!s||typeof v==='number')return null;
  let y,m,d,x;
  if(x=s.match(/\b(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/)){y=+x[1];m=x[2]-1;d=+x[3]}
  else if(x=s.match(/\b(\d{1,2})[-\/.](\d{1,2})(?:[-\/.](\d{4}|\d{2}))?(?!\d)/)){d=+x[md?2:1];m=x[md?1:2]-1;y=x[3]}
  else if(x=s.match(/\b(\d{1,2})(?:\s+de\s+|[\s\-\/.]+)([a-z]{3,})\.?(?:(?:\s+del?\s+|[\s\-\/.,]+)(\d{4}|\d{2}))?(?!\d|:)/)){d=+x[1];const k=x[2].slice(0,3);m=MES.indexOf(k);if(m<0)m=k in MEN?MEN[k]:-1;y=x[3]}
  else return null;
  const sa=y==null;
  if(sa&&an)y=an;else if(sa){const h=new Date();y=h.getFullYear();if(new Date(y,m,d)>h)y--}else{y=+y;if(y<100)y+=2000}
  const t=new Date(y,m,d);if(m<0||t.getMonth()!==m||t.getDate()!==d||y<1970||y>2100)return null;
  return{y,m,d,sa,...leerHora(s.slice(x.index+x[0].length))};
}
function leerHora(v){
  if(typeof v==='number'&&v>=0&&v<1){const q=Math.round(v*1440);return{h:Math.floor(q/60)%24,mi:q%60}}
  const x=nor(v).match(/\b(\d{1,2})(?::|\.|h)(\d{2})\b(?::\d{2})?\s*([ap])?/);
  if(!x||+x[1]>23||+x[2]>59)return{h:null,mi:0};
  return{h:x[3]==='p'&&+x[1]<12?+x[1]+12:x[3]==='a'&&+x[1]===12?0:+x[1],mi:+x[2]};
}
// Resultado → [{g,t,w,sup}] visto por el que está anotado primero. solo: "2-1" en sets, que sirve nada más que para saber quién ganó.
function leerSets(v){
  const n=serial(v);
  // Excel convierte "6-4" en 6 de abril: se vuelve atrás.
  if(n>20000&&n<80000){const t=new Date((n-25569)*864e5);v=t.getUTCDate()+'-'+(t.getUTCMonth()+1)}
  const P=[],re=/(\d{1,2})\s*[-–—\/:]\s*(\d{1,2})(?:\s*\(\s*(\d{1,2})(?:\s*-\s*(\d{1,2}))?\s*\))?/g;let x;const s=String(v);
  while(x=re.exec(s))P.push([+x[1],+x[2],x[3]==null?null:x[4]==null?+x[3]:Math.min(+x[3],+x[4])]);
  if(!P.length){const q=s.trim().split(/[\s,;\/]+/);if(q[0]&&q.every(y=>/^[0-7][0-7]$/.test(y)))q.forEach(y=>P.push([+y[0],+y[1],null]))}
  if(!P.length||P.some(p=>p[0]===p[1]))return null;
  if(P.length===1&&Math.max(P[0][0],P[0][1])<=3)return{solo:P[0][0]>P[0][1]?0:1,sets:[]};
  const sets=P.map(([a,b,t])=>{const w=a>b?0:1;
    if(Math.max(a,b)>=10)return{g:[0,0],t:[a,b],w,sup:true};
    const l=t==null?null:w?[t,Math.max(7,t+2)]:[Math.max(7,t+2),t];return{g:[a,b],t:l,w,sup:false}});
  const g=[0,1].map(q=>sets.filter(z=>z.w===q).length);
  return{solo:g[0]===g[1]?null:g[0]>g[1]?0:1,sets};
}
const voltear=S=>S.map(x=>({g:[x.g[1],x.g[0]],t:x.t?[x.t[1],x.t[0]]:null,w:1-x.w,sup:x.sup}));
const partir=v=>String(v==null?'':v).split(/\s*(?:[\/,;+&|\n]|\s[-–—]\s|\s[yYeE]\s)\s*/).map(x=>x.replace(/\s+/g,' ').trim()).filter(Boolean);
const GP=v=>/^(g|gane|gano|ganad[oa]|ganamos|victoria|v|w|win|si|s)$/.test(v)?0:/^(p|perdi|perdio|perdid[oa]|perdimos|derrota|d|l|loss|no|n)$/.test(v)?1:null;

// ---------- Qué es cada columna ----------
const ROL=[['','No usar'],['fecha','Fecha'],['hora','Hora'],['gan','Ganadores'],['per','Perdedores'],['p1','Pareja 1'],['p2','Pareja 2'],['com','Mi compañero'],['riv','Rivales'],['res','Quién ganó'],['set','Resultado (sets)']];
function porTitulo(v){
  const s=nor(v);if(!s||s.length>40)return'';
  let x;
  if(/^(fecha|dia|date|cuando)\b/.test(s))return'fecha';if(/^hora/.test(s))return'hora';
  if(/perd|loser|derrotad/.test(s))return'per';if(/gan(o|e|a)|winner|vencedor/.test(s))return'gan';
  if(x=s.match(/(?:pareja|equipo|dupla|team)\s*(1|2|a|b|uno|dos)\b/))return/^(1|a|uno)$/.test(x[1])?'p1':'p2';
  if(/companer|partner|^mi pareja|^pareja$/.test(s))return'com';if(/rival|contrincante|oponente|contra/.test(s))return'riv';
  if(x=s.match(/^(?:jugador|j)\s*([1-4])$/))return'j'+x[1];
  if(/^set|score|marcador|tanteo|parcial|games?$/.test(s))return'set';if(/result|^g\/?p$|^w\/?l$/.test(s))return'res';
  return'';
}
function adivinar(f){
  const n=Math.max(0,...f.map(x=>x.length));let h=-1,mejor=0;
  f.slice(0,15).forEach((x,i)=>{const c=x.filter(v=>porTitulo(v)).length;if(c>mejor&&x.filter(v=>v!=='').length>=2){h=i;mejor=c}});
  const D=f.slice(h+1).filter(x=>x.some(v=>v!=='')),t=h>=0?f[h]:[];
  const col=k=>D.map(x=>x[k]).filter(v=>v!=null&&v!==''),may=(a,fn)=>a.length&&a.filter(fn).length>=a.length*.6;
  let rol=Array.from({length:n},(_,k)=>porTitulo(t[k]));
  const js=rol.filter(r=>/^j\d/.test(r)).length;
  rol=rol.map((r,k)=>{const a=col(k),m=r.match(/^j(\d)/);if(!a.length)return'';
    if(m)return js>2?(+m[1]<3?'p1':'p2'):+m[1]===1?'p1':'p2';
    if(r==='gan'||r==='res'||r==='set'){if(may(a,v=>GP(nor(v))!==null))return'res';if(may(a,v=>leerSets(v)))return'set'}
    if(!r&&h>=0&&!nor(t[k])&&k&&/^(gan|per|p1|p2|riv)$/.test(porTitulo(t[k-1]))&&may(a,v=>/[a-z]/i.test(v)))return porTitulo(t[k-1]);
    return r});
  // Sin títulos: por lo que hay adentro. De los nombres, la primera mitad gana y la segunda pierde (se ve y se cambia en pantalla).
  if(h<0){const q=[];rol=rol.map((_,k)=>{const a=col(k);if(!a.length)return'';if(may(a,v=>GP(nor(v))!==null))return'res';if(may(a,v=>leerSets(v)&&!leerFecha(v)))return'set';if(may(a,v=>leerFecha(v)))return'fecha';if(may(a,v=>/[a-z]{2}/i.test(v)))q.push(k);return''});
    if(q.length===1)rol[q[0]]='gan';else if(q.length===2||q.length===4)q.forEach((k,i)=>{rol[k]=i<q.length/2?'gan':'per'})}
  return{h,t,rol};
}

// ---------- Armar los partidos ----------
const hash=s=>{let a=0xdeadbeef,b=0x41c6ce57;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677)}
  a=Math.imul(a^a>>>16,2246822507)^Math.imul(b^b>>>13,3266489909);b=Math.imul(b^b>>>16,2246822507)^Math.imul(a^a>>>13,3266489909);return(4294967296*(2097151&b)+(a>>>0)).toString(36)};
let H=[],hj=0,A=null,yo=null,res=null;
const diaK=t=>{const d=new Date(t);return d.getFullYear()+'-'+d.getMonth()+'-'+d.getDate()};
function armar(){
  const f=H[hj].f,{h,rol}=A,ks=r=>rol.map((x,k)=>x===r?k:-1).filter(k=>k>=0),K={};ROL.forEach(([r])=>{K[r]=ks(r)});
  const hayL=(K.p1.length||K.com.length||K.riv.length)&&(K.p2.length||K.riv.length),pers=!K.p1.length&&hayL;
  const L0=pers?K.com:hayL?K.p1:K.gan,L1=hayL?K.p2.concat(K.riv):K.per,W=hayL?K.res.concat(K.gan):[];
  const nom=(x,q)=>q.length===1?partir(x[q[0]]):q.map(k=>String(x[k]==null?'':x[k]).replace(/\s+/g,' ').trim()).filter(Boolean);
  // Mes/día solo si algún valor lo demuestra (segundo número mayor que 12).
  const md=f.slice(h+1).some(x=>K.fecha.some(k=>{const m=String(x[k]).match(/^\s*(\d{1,2})[-\/.](\d{1,2})[-\/.]\d{2,4}/);return m&&+m[1]<13&&+m[2]>12}));
  const out=[],mal=[],vis={},ver=v=>{const k=nor(v);return vis[k]||(vis[k]=v.slice(0,18).trim())};
  // Solo está el ganador y son siempre las mismas dos parejas: la que no ganó, perdió.
  let duo=null;
  if(!hayL&&K.gan.length===1&&!K.per.length){const q={};f.forEach((x,i)=>{const v=x[K.gan[0]];if(i>h&&v!=null&&nor(v))q[nor(v)]=q[nor(v)]||String(v).trim().slice(0,18)});
    const v=Object.values(q);if(v.length===2)duo=v;
    else return{out,mal,pers,falta:v.length>2?`En la columna de ganadores hay ${v.length} nombres distintos (${esc(v.slice(0,6).join(', '))}${v.length>6?'…':''}). Si solo está anotado el ganador, tienen que ser siempre las mismas dos parejas.`:'En la columna de ganadores hay una sola pareja: falta saber contra quién jugó.'}}
  if(!duo&&!pers&&(!L0.length||!L1.length))return{out,mal,pers,falta:'Falta decir en qué columnas están los ganadores y los perdedores (o las dos parejas y quién ganó).'};
  f.forEach((x,i)=>{
    if(i<=h||!x.some(v=>v!==''))return;
    if(duo&&!nor(x[K.gan[0]]))return;
    let P=duo?duo.map(v=>[v]):[nom(x,L0),nom(x,L1)];if(!P[0].length&&!P[1].length)return;
    const no=m=>mal.push({i:i+1,m});
    if(pers)P[0]=[(yo&&yo.n)||'Yo'].concat(P[0]);
    if(!P[0].length||!P[1].length)return no('faltan jugadores');
    if(P.some(q=>q.length>2))return no('más de dos jugadores en una pareja');
    P=P.map(q=>q.map(ver));
    const tx=K.set.map(k=>leerSets(x[k])).filter(Boolean),S=tx.flatMap(z=>z.sets);
    let sg=null;if(S.length){const g=[0,1].map(q=>S.filter(z=>z.w===q).length);sg=g[0]===g[1]?null:g[0]>g[1]?0:1}else if(tx.length)sg=tx[0].solo;
    let w=duo?(nor(x[K.gan[0]])===nor(duo[0])?0:1):hayL?null:0;
    for(const k of W){const c=nor(x[k]);if(!c||w!==null)continue;
      const q=partir(x[k]).map(nor),en=[0,1].map(t=>q.length&&q.every(v=>P[t].some(p=>nor(p)===nor(v.slice(0,18)))));
      if(en[0]!==en[1])w=en[0]?0:1;else if(GP(c)!==null)w=GP(c);else{const m=c.match(/^(?:pareja|equipo|dupla|team)?\s*(1|2|a|b)$/);if(m)w=/1|a/.test(m[1])?0:1}}
    if(w===null&&!W.some(k=>nor(x[k])))w=sg;
    if(w===null)return no('no se entiende quién ganó');
    // El resultado puede estar anotado desde el que perdió: se da vuelta para que coincida con el ganador.
    const sets=sg!==null&&sg!==w?voltear(S):S;
    let F=null;for(const k of K.fecha)F=F||leerFecha(x[k],md,H[hj].d04,A.an);
    if(F&&F.h==null)for(const k of K.hora)if(x[k]!=='')Object.assign(F,leerHora(x[k]));
    out.push({i:i+1,P,w,sets,F});
  });
  // Orden dentro del mismo día: el de la planilla (si está de más nuevo a más viejo, al revés).
  const cf=out.filter(z=>z.F),dn=z=>+new Date(z.F.y,z.F.m,z.F.d),desc=cf.length>1&&dn(cf[0])>dn(cf[cf.length-1]);
  // Los que no tienen fecha quedan en su lugar de la planilla: justo después del partido anterior (o antes del primero con fecha).
  const cr=desc?out.slice().reverse():out,p1=cr.find(z=>z.F);let ant=p1?dn(p1)-432e5:+new Date(2000,0,1);
  cr.forEach((z,i)=>{const F=z.F,o=432e5+i*1000;if(F)ant=dn(z);
    z.t0=F&&F.h!=null?+new Date(F.y,F.m,F.d,F.h,F.mi):ant+o;z.man=F?(F.h!=null?1:2):3;
    if(F&&F.h!=null)ant=z.t0-432e5});
  return{out,mal,pers,duo,sa:out.some(z=>z.F&&z.F.sa)};
}
const miNombre=()=>{const p=J().me();return p?[p.name,p.nombre,[p.nombre,p.apellido].filter(Boolean).join(' '),p.apodo].map(nor).filter(Boolean):[]};
// Jugadores de cada pareja, cuando la planilla solo trae el nombre de la pareja. Se proponen los conocidos
// cuyo nombre empieza igual que una parte del nombre de la pareja (Fran → Nesfran); se ve y se corrige en pantalla.
function proponer(duo){
  const p=J().me(),C={};[p&&p.name].concat(J().amigos().map(a=>a.name),ST().histR().filter(r=>!r.man).flatMap(r=>r.cfg.players.flat())).forEach(v=>{v=String(v||'').trim();if(nor(v).length>2&&!C[nor(v)])C[nor(v)]=v});
  return duo.map(d=>{const q=Object.keys(C).filter(k=>nor(d).includes(k.slice(0,3))).sort((a,b)=>nor(d).indexOf(a.slice(0,3))-nor(d).indexOf(b.slice(0,3)));return q.length<3?[C[q[0]]||'',C[q[1]]||'']:['','']});
}
function calcular(){
  const R=armar(),N={};
  if(R.duo){if(!A.eq)A.eq=proponer(R.duo);R.out.forEach(z=>{z.K=z.P;z.P=z.P.map((q,t)=>{const v=A.eq[t].map(x=>x.trim()).filter(Boolean);return v.length?v:q})})}
  R.out.forEach(z=>z.P.flat().forEach(n=>{const k=nor(n);(N[k]=N[k]||{n,c:0}).c++}));
  R.N=Object.entries(N).map(([k,v])=>({k,...v})).sort((a,b)=>b.c-a.c);
  if(!R.pers&&(!yo||yo.auto||(yo.k&&!N[yo.k]))){const m=miNombre().find(k=>N[k]);yo=m?{k:m,n:N[m].n,auto:1}:null}
  // Identificador fijo según fecha y jugadores: cargar de nuevo la misma planilla no repite partidos.
  const hist=ST().histR(),ids=new Set(hist.map(r=>r.id)),rep={},app={},p=J().me();
  const eq=P=>P.map(q=>q.map(nor).sort().join('+')),clave=(d,P,w)=>{const e=eq(P);return d+'|'+e[w]+'>'+e[1-w]};
  hist.forEach(r=>{if(r.man||r.win==null)return;const k=clave(diaK(r.t0),r.cfg.players.map(q=>q.filter(Boolean)),r.win);app[k]=(app[k]||0)+1});
  R.nue=[];R.ya=0;R.jug=0;
  R.out.forEach(z=>{
    const P=R.pers?[['yo'].concat(z.P[0].slice(1)),z.P[1]]:z.K||z.P,k0=clave(z.F?diaK(z.t0):'-',P,z.w),n=rep[k0]=(rep[k0]||0)+1;
    z.id='h'+hash(k0+'|'+n);if(ids.has(z.id)){R.ya++;return}
    // El mismo partido ya jugado con el marcador (mismo día, parejas y ganador): queda ese, que tiene los puntos.
    const Q=p&&(R.pers||yo&&yo.k)?z.P.map((q,t)=>q.map((v,j)=>(R.pers?t===0&&j===0:nor(v)===yo.k)?p.name:v)):z.P,ka=z.F&&clave(diaK(z.t0),Q,z.w);
    if(ka&&app[ka]){app[ka]--;R.jug++;return}
    R.nue.push(z)});
  return res=R;
}
function registro(z,p,fr){
  const uso=new Set(),pl=z.P.map(q=>[q[0]||'',q[1]||'']),pi=[[null,null],[null,null]];let me=null;
  z.P.forEach((q,t)=>q.forEach((v,k)=>{if(!me&&(res.pers?t===0&&k===0:yo&&yo.k&&nor(v)===yo.k)){me=[t,k];if(p){pl[t][k]=p.name;pi[t][k]=p.id}}}));
  z.P.forEach((q,t)=>q.forEach((v,k)=>{if(me&&me[0]===t&&me[1]===k)return;const a=fr[nor(v)];if(a&&!uso.has(a.id)){uso.add(a.id);pl[t][k]=a.name;pi[t][k]=a.id}}));
  const single=!res.duo&&z.P.every(q=>q.length===1);
  return{id:z.id,t0:z.t0,t1:null,man:z.man,cfg:{single,names:pl.map(q=>q.filter(Boolean).join(' / ')),players:pl,pids:pi,col:null,adv:'star',best:3,mini:false,dec:z.sets.some(s=>s.sup)?'super':'set'},
    sets:z.sets,g:[0,0],p:[0,0],tb:null,win:z.w,log:[],...(me?{me}:yo?{me:false}:{})};
}
function guardar(){
  let p=J().me();if(!p&&yo&&yo.n)p=J().setMe(yo.n);
  // Amigos por nombre, solo si hay uno solo con ese nombre.
  const fr={},dos=new Set();J().amigos().forEach(a=>new Set([a.name,[a.nombre,a.apellido].filter(Boolean).join(' ')].map(nor).filter(Boolean)).forEach(k=>{if(fr[k])dos.add(k);fr[k]=a}));dos.forEach(k=>delete fr[k]);
  const nu=res.nue.map(z=>registro(z,p,fr)),a=ST().hist().concat(nu).sort((x,y)=>(y.t0||0)-(x.t0||0));
  if(a.filter(r=>r.man).length>3000){M().toast('Son demasiados partidos: entran hasta 3000');return}
  if(!ST().putHist(a,true)){M().toast('No hay lugar en el dispositivo para guardarlos');return}
  ST().verVistos(nu.map(r=>r.id));
  $('plSheet').hidden=true;ST().openHist();M().toast(`Listo: ${nu.length} partido${nu.length===1?'':'s'} al historial`);
}

// ---------- Pantallas ----------
document.head.insertAdjacentHTML('beforeend',`<style>
.plt{width:100%;box-sizing:border-box;min-height:110px;font:500 15px/1.4 Barlow,sans-serif;color:var(--ink);background:var(--chip);border:0;border-radius:12px;padding:12px;resize:vertical}
.plc{display:flex;align-items:center;gap:12px}.plc>div{flex:1;min-width:0;display:grid;gap:3px}.plc b{font:600 16px/1.2 Barlow,sans-serif}.plc small{font-size:13px;color:var(--mute);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pls{font:600 15px Barlow,sans-serif;color:var(--ink);background:var(--chip);border:0;border-radius:12px;padding:0 10px;min-height:44px;max-width:52%}.pls.w{width:100%;max-width:none}.pls option{color:#111;background:#fff}
.plm{margin:0;padding-left:18px;font-size:14px;line-height:1.5;color:var(--mute)}
#plSheet .card>button.b{padding-top:0;padding-bottom:0}
</style>`);
document.body.insertAdjacentHTML('beforeend','<input type="file" id="plFile" accept=".xlsx,.csv,.tsv,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden>');
let armado=0;
function open(){
  H=[];A=null;yo=null;res=null;const n=ST().histR().filter(r=>r.man).length;
  J().abrir('plSheet',`<section class="grp"><h3>Desde un archivo</h3><div class="card"><button class="b y" id="plEl">Elegir archivo</button><p class="hint">Excel (.xlsx) o CSV. En Google Sheets: Archivo → Descargar → Microsoft Excel.</p></div></section>
    <section class="grp"><h3>O pegando las celdas</h3><div class="card"><textarea class="plt" id="plTx" aria-label="Celdas copiadas de la planilla" placeholder="Copiá las celdas en la planilla, con los títulos, y pegalas acá"></textarea><button class="b" id="plPe">Seguir</button></div></section>
    <p class="hint">Un partido por fila. Alcanza con quién ganó y quién perdió; la fecha y el resultado se cargan si están. Antes de guardar vas a ver cómo queda.</p>
    ${n?`<section class="grp end"><button class="b danger" id="plBo">Quitar los ${n} partidos de planilla</button></section>`:''}`);
}
function empezar(h){
  H=h.filter(x=>x.f.some(f=>f.filter(v=>v!=='').length>1));
  if(!H.length){M().toast('No encontré partidos ahí');return}
  // Con varias hojas, se empieza por la que da más partidos.
  let m=-1,b=0;H.forEach((_,i)=>{hj=i;A=adivinar(H[i].f);const n=armar().out.length;if(n>m){m=n;b=i}});
  hj=b;A=adivinar(H[hj].f);yo=null;ver(true);
}
const ops=(a,v)=>a.map(([k,t])=>`<option value="${esc(k)}"${k===v?' selected':''}>${esc(t)}</option>`).join('');
function ver(ini){
  const R=calcular(),f=H[hj].f,y=$('plSheetB').scrollTop,pn=n=>`${n} partido${n===1?'':'s'}`;
  const cols=A.rol.map((r,k)=>{const ej=f.slice(A.h+1).map(x=>x[k]).filter(v=>v!=null&&v!=='');if(!ej.length)return'';
    const m=ej.slice(0,3).map(v=>{const d=r==='fecha'&&leerFecha(v,false,H[hj].d04);return d&&typeof v==='number'?`${d.d}/${d.m+1}/${d.y}`:v}).join(' · ');
    return`<div class="plc"><div><b>${esc(A.h>=0&&A.t[k]!==''&&A.t[k]!=null?A.t[k]:'Columna '+(k+1))}</b><small>${esc(m)}</small></div><select class="pls" data-k="${k}" aria-label="Qué hay en esta columna">${ops(ROL,r)}</select></div>`}).join('');
  const nota=[];
  if(R.ya)nota.push(`${pn(R.ya)} ya ${R.ya===1?'estaba cargado':'estaban cargados'} de antes: no se ${R.ya===1?'repite':'repiten'}.`);
  if(R.jug)nota.push(`${pn(R.jug)} ya ${R.jug===1?'está':'están'} en el historial, ${R.jug===1?'jugado':'jugados'} con el marcador el mismo día: ${R.jug===1?'queda ese':'quedan esos'}.`);
  const sf=R.nue.filter(z=>z.man===3).length;if(sf)nota.push(`${pn(sf)} sin fecha: ${sf===1?'queda':'quedan'} en el orden de la planilla.`);
  R.mal.slice(0,6).forEach(x=>nota.push(`Fila ${x.i}: ${x.m}. No se carga.`));if(R.mal.length>6)nota.push(`Y ${R.mal.length-6} filas más que no se pudieron leer.`);
  const p=J().me(),quien=R.pers?(p?'':`<section class="grp"><h3>¿Cómo te llamás?</h3><div class="card"><div class="pfn"><input id="plNo" maxlength="18" placeholder="Tu nombre" value="${esc(yo&&yo.n||'')}"></div><p class="hint">Se crea tu perfil con ese nombre.</p></div></section>`)
    :R.N.length?`<section class="grp"><h3>¿Cuál sos vos?</h3><div class="card"><select class="pls w" id="plYo" aria-label="Cuál sos vos">${ops([['','Ninguno / no estoy']].concat(R.N.map(x=>[x.k,`${x.n} (${x.c})`])),yo&&yo.k||'')}</select><p class="hint">Así estos partidos suman en Mis estadísticas.${p?'':' Se crea tu perfil con ese nombre.'}</p></div></section>`:'';
  const eq=R.duo?`<section class="grp"><h3>¿Quiénes son?</h3><div class="card">${R.duo.map((d,t)=>`<div class="pfl">${esc(d)}<div class="pfn">${[0,1].map(k=>`<input data-e="${t}${k}" maxlength="18" aria-label="Jugador ${k+1} de ${esc(d)}" placeholder="Jugador ${k+1}" value="${esc(A.eq[t][k])}">`).join('')}</div></div>`).join('')}<p class="hint">Con los nombres, los partidos suman para cada jugador. Si los dejás vacíos, queda solo el nombre de la pareja.</p></div></section>`:'';
  const hoyA=new Date().getFullYear(),an=R.sa?`<section class="grp"><h3>¿De qué año son?</h3><div class="card"><select class="pls w" id="plAn" aria-label="Año">${ops([['','El más reciente posible']].concat(Array.from({length:12},(_,i)=>[String(hoyA-i),String(hoyA-i)])),String(A.an||''))}</select><p class="hint">Las fechas de la planilla no tienen el año.</p></div></section>`:'';
  const prev=R.nue.slice().sort((a,b)=>b.t0-a.t0).slice(0,5);
  J().abrir('plSheet',`${H.length>1?`<section class="grp"><h3>Hoja</h3><div class="card"><select class="pls w" id="plHo" aria-label="Hoja">${ops(H.map((x,i)=>[String(i),x.n||'Hoja '+(i+1)]),String(hj))}</select></div></section>`:''}
    <section class="grp"><h3>Qué hay en cada columna</h3><div class="card">${cols}</div></section>${an}${eq}${quien}
    ${R.falta?`<p class="hint">${R.falta}</p>`:`<section class="grp"><h3>Así quedan${R.nue.length>5?'<span>los 5 más nuevos</span>':''}</h3><div class="hl">${prev.map(z=>{const q=R.pers&&(p||yo)?[[(p||yo).name||yo.n].concat(z.P[0].slice(1)),z.P[1]]:z.P;return`<div class="hit" style="cursor:default"><span class="hd">${esc(ST().fechaR(z))}${z.F&&z.F.y===hoyA?' '+hoyA:''}</span>${[0,1].map(t=>`<span class="hr ${z.w===t?'w':''}"><span>${esc(q[t].join(' / '))}</span>${z.sets.map(s=>`<b>${s.sup?s.t[t]:s.g[t]}</b>`).join('')}${z.w===t?'<b role="img" aria-label="ganador">🏆</b>':''}</span>`).join('')}</div>`}).join('')||'<p class="hint">No hay partidos nuevos para cargar.</p>'}</div></section>`}
    ${nota.length?`<ul class="plm">${nota.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:''}
    <section class="grp end"><button class="b y" id="plOk"${R.nue.length?'':' disabled'}>Cargar ${pn(R.nue.length)}</button><button class="b" id="plOt">Elegir otra planilla</button></section>`);
  if(!ini)$('plSheetB').scrollTop=y;
}
const leerlo=async p=>{try{empezar(await p)}catch(e){if(!(e&&e.aviso))console.error(e);M().toast(e&&e.aviso||'No se pudo leer la planilla')}};
$('plFile').addEventListener('change',e=>{const f=e.target.files&&e.target.files[0];if(f)leerlo(deArchivo(f))});
$('plSheetB').addEventListener('change',e=>{const x=e.target;
  if(x.dataset.k!=null){A.rol[+x.dataset.k]=x.value;A.eq=null}
  else if(x.id==='plHo'){hj=+x.value;A=adivinar(H[hj].f);yo=null}
  else if(x.id==='plYo'){const n=res.N.find(q=>q.k===x.value);yo=n?{k:n.k,n:n.n}:{k:'',n:''}}
  else if(x.id==='plAn')A.an=+x.value||null;
  else if(x.dataset.e)A.eq[+x.dataset.e[0]][+x.dataset.e[1]]=x.value;
  else if(x.id==='plNo')yo=x.value.trim()?{k:'',n:x.value.trim()}:null;
  else return;
  ver()});
$('plSheetB').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.id==='plEl'){if(!J().appNueva()){M().toast('Para abrir archivos hace falta la app nueva. Podés pegar las celdas.');return}$('plFile').value='';$('plFile').click()}
  else if(b.id==='plPe'){const t=$('plTx').value;if(!t.trim()){M().toast('Pegá las celdas primero');return}leerlo((async()=>deTexto(t))())}
  else if(b.id==='plOt')open();
  else if(b.id==='plOk'){if(res.pers&&!J().me()&&!(yo&&yo.n)){M().toast('Poné tu nombre');$('plNo').focus();return}guardar()}
  else if(b.id==='plBo'){if(Date.now()-armado>3000){armado=Date.now();b.textContent='¿Seguro? Tocá otra vez';return}armado=0;ST().putHist(ST().hist().filter(r=>!r.man));M().toast('Partidos de planilla quitados');open()}
});
window.Planilla={open,_t:{deTexto,deXlsx,leerFecha,leerSets,leerHora,partir}};
})();
